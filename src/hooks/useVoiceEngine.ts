import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface UseVoiceEngineOptions {
  elevenLabsConfigured: boolean;
  voiceMuted: boolean;
  wakeWordEnabled: boolean;
  onTranscriptFinal: (text: string) => void;
}

export function useVoiceEngine({
  elevenLabsConfigured,
  voiceMuted,
  wakeWordEnabled,
  onTranscriptFinal,
}: UseVoiceEngineOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceBackend, setVoiceBackend] = useState<"elevenlabs" | "browser">(
    elevenLabsConfigured ? "elevenlabs" : "browser"
  );
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number>(0);
  const micStreamRef = useRef<MediaStream | null>(null);
  const onFinalRef = useRef(onTranscriptFinal);
  onFinalRef.current = onTranscriptFinal;
  const wakeRef = useRef(wakeWordEnabled);
  wakeRef.current = wakeWordEnabled;

  useEffect(() => {
    setVoiceBackend(elevenLabsConfigured ? "elevenlabs" : "browser");
  }, [elevenLabsConfigured]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  const ensureAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const stopMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setAudioLevel(0);
  }, []);

  const stopMicStream = useCallback(() => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, []);

  const startAnalyserLoop = useCallback(
    (analyser: AnalyserNode) => {
      stopMeter();
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        const bins = Math.min(48, data.length);
        for (let i = 0; i < bins; i++) sum += data[i];
        const norm = Math.min(1, sum / (bins * 140));
        setAudioLevel(norm);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [stopMeter]
  );

  const stopSpeaking = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch {
        // already stopped
      }
      currentSourceRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    stopMeter();
  }, [stopMeter]);

  const speakWithBrowserFallback = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 0.86;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /daniel|george|david|mark|google uk english male/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith("en"));
      if (preferred) utter.voice = preferred;

      let pulseTimer = 0;
      utter.onstart = () => {
        setVoiceBackend("browser");
        setIsSpeaking(true);
        pulseTimer = window.setInterval(() => {
          setAudioLevel(0.25 + Math.random() * 0.45);
        }, 90);
      };
      const finish = () => {
        if (pulseTimer) clearInterval(pulseTimer);
        setIsSpeaking(false);
        setAudioLevel(0);
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    },
    []
  );

  const speak = useCallback(
    async (text: string) => {
      if (voiceMuted || !text.trim()) return;
      stopSpeaking();

      if (elevenLabsConfigured) {
        try {
          setIsSpeaking(true);
          const resp = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });

          if (!resp.ok) {
            throw new Error(`TTS HTTP ${resp.status}`);
          }

          const arrBuf = await resp.arrayBuffer();
          const ctx = ensureAudioCtx();
          const audioBuf = await ctx.decodeAudioData(arrBuf);
          const source = ctx.createBufferSource();
          source.buffer = audioBuf;

          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          analyser.connect(ctx.destination);

          currentSourceRef.current = source;
          setVoiceBackend("elevenlabs");
          startAnalyserLoop(analyser);

          source.onended = () => {
            if (currentSourceRef.current === source) {
              currentSourceRef.current = null;
              setIsSpeaking(false);
              stopMeter();
            }
          };
          source.start(0);
          return;
        } catch {
          setIsSpeaking(false);
          stopMeter();
        }
      }

      speakWithBrowserFallback(text);
    },
    [
      elevenLabsConfigured,
      ensureAudioCtx,
      speakWithBrowserFallback,
      startAnalyserLoop,
      stopMeter,
      stopSpeaking,
      voiceMuted,
    ]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    stopMicStream();
    stopMeter();
    setIsListening(false);
    setInterimText("");
  }, [stopMeter, stopMicStream]);

  const startListening = useCallback(
    async (continuous = false) => {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!SpeechRec) {
        setVoiceError("Voice input requires Chrome or Edge.");
        return;
      }

      setVoiceError("");
      stopSpeaking();
      stopListening();

      const rec = new SpeechRec();
      rec.continuous = continuous || wakeRef.current;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (event) => {
        let interim = "";
        let finalStr = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalStr += piece + " ";
          } else {
            interim += piece;
          }
        }
        setInterimText(interim.trim());

        const cleanFinal = finalStr.trim();
        if (cleanFinal) {
          if (wakeRef.current) {
            const wakeMatch = cleanFinal.match(/\b(?:ultron|altron|ultra)\b[,:\s]*(.*)/i);
            if (wakeMatch) {
              const command = wakeMatch[1].trim();
              if (command) {
                setInterimText("");
                onFinalRef.current(command);
              }
            }
          } else {
            setInterimText("");
            stopListening();
            onFinalRef.current(cleanFinal);
          }
        }
      };

      rec.onerror = (ev) => {
        const errCode = ev?.error || "speech-error";
        if (errCode !== "no-speech" && errCode !== "aborted") {
          setVoiceError(`Mic/Speech error: ${errCode}`);
        }
        if (!wakeRef.current) {
          stopListening();
        }
      };

      rec.onend = () => {
        if (wakeRef.current && recognitionRef.current === rec) {
          try {
            rec.start();
          } catch {
            stopListening();
          }
        } else {
          stopListening();
        }
      };

      recognitionRef.current = rec;
      setIsListening(true);
      try {
        rec.start();
      } catch (err) {
        setVoiceError(err instanceof Error ? err.message : "Could not start microphone");
        stopListening();
        return;
      }

      // Attach optional mic visualizer asynchronously so SpeechRecognition starts synchronously on click
      navigator.mediaDevices
        ?.getUserMedia({ audio: true })
        .then((stream) => {
          if (recognitionRef.current !== rec) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          micStreamRef.current = stream;
          const ctx = ensureAudioCtx();
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          src.connect(analyser);
          startAnalyserLoop(analyser);
        })
        .catch(() => {
          // visualizer optional
        });
    },
    [ensureAudioCtx, startAnalyserLoop, stopListening, stopSpeaking]
  );

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    isListening,
    isSpeaking,
    interimText,
    voiceError,
    audioLevel,
    voiceBackend,
    speechSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
