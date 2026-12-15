import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { narrate } from "@/lib/vanirx.functions";
import { MAX_NARRATION_LENGTH, type LanguageCode } from "@/lib/vanirx";

export type NarrationStatus = "idle" | "loading" | "playing" | "paused";
export const SPEECH_RATES = [0.85, 1, 1.15] as const;

// A zero-length clip: playing it inside the tap lets phones start the real audio
// later, once it has been prepared.
const SILENT_CLIP = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const MAX_CACHED_CLIPS = 12;

/**
 * Reads text aloud with a natural AI voice. Each text is prepared once and then
 * replayed from memory; if the voice cannot be prepared, the device's own voice is used.
 */
export function useNarration() {
  const narrateFn = useServerFn(narrate);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [status, setStatus] = useState<NarrationStatus>("idle");
  const [rate, setRateState] = useState<number>(1);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef(new Map<string, string>());
  const tokenRef = useRef(0);
  const rateRef = useRef(1);
  const deviceVoiceRef = useRef(false);

  const reset = useCallback(() => {
    setActiveId(null);
    setStatus("idle");
  }, []);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    audioRef.current?.pause();
    if (deviceVoiceRef.current && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    deviceVoiceRef.current = false;
    reset();
  }, [reset]);

  useEffect(() => {
    return () => {
      tokenRef.current += 1;
      audioRef.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const speakWithDeviceVoice = (token: number, text: string, languageCode: LanguageCode) => {
    if (!("speechSynthesis" in window)) {
      reset();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode;
    utterance.rate = 0.92 * rateRef.current;
    const prefix = languageCode.slice(0, 2).toLowerCase();
    const voices = window.speechSynthesis
      .getVoices()
      .filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const voice =
      voices.find((v) => /natural|neural|google/i.test(v.name)) ??
      voices.find((v) => v.lang.toLowerCase() === languageCode.toLowerCase()) ??
      voices[0];
    if (voice) utterance.voice = voice;
    const finish = () => {
      if (tokenRef.current !== token) return;
      deviceVoiceRef.current = false;
      reset();
    };
    utterance.onstart = () => {
      if (tokenRef.current === token) setStatus("playing");
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    deviceVoiceRef.current = true;
    window.speechSynthesis.speak(utterance);
  };

  const play = async (id: string, rawText: string, languageCode: LanguageCode) => {
    const text = rawText.trim().slice(0, MAX_NARRATION_LENGTH);
    if (!text) return;
    stop();
    const token = tokenRef.current;
    setActiveId(id);
    setStatus("loading");

    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.addEventListener("ended", () => {
        if (audioRef.current?.src === SILENT_CLIP) return;
        reset();
      });
      audioRef.current = audio;
    }

    const key = `${languageCode}|${text}`;
    const cache = cacheRef.current;
    let clip = cache.get(key);
    if (!clip) {
      audio.src = SILENT_CLIP;
      audio.play().catch(() => undefined);
      try {
        const result = await narrateFn({ data: { languageCode, text } });
        if (result.ok) {
          clip = `data:${result.mimeType};base64,${result.audioBase64}`;
          if (cache.size >= MAX_CACHED_CLIPS) {
            const oldest = cache.keys().next().value;
            if (oldest !== undefined) cache.delete(oldest);
          }
          cache.set(key, clip);
        }
      } catch {
        clip = undefined;
      }
      if (tokenRef.current !== token) return;
    }

    if (!clip) {
      speakWithDeviceVoice(token, text, languageCode);
      return;
    }

    try {
      audio.src = clip;
      audio.playbackRate = rateRef.current;
      await audio.play();
      // The browser resets the speed when a new clip loads.
      audio.playbackRate = rateRef.current;
      if (tokenRef.current === token) setStatus("playing");
    } catch {
      if (tokenRef.current === token) reset();
    }
  };

  /** Starts this text, or pauses / resumes it when it is the one already active. */
  const toggle = (id: string, text: string, languageCode: LanguageCode) => {
    if (activeId !== id || status === "idle") {
      void play(id, text, languageCode);
      return;
    }
    if (status === "loading") {
      stop();
    } else if (status === "playing") {
      if (deviceVoiceRef.current) window.speechSynthesis.pause();
      else audioRef.current?.pause();
      setStatus("paused");
    } else {
      if (deviceVoiceRef.current) {
        window.speechSynthesis.resume();
        setStatus("playing");
      } else {
        const token = tokenRef.current;
        audioRef.current
          ?.play()
          .then(() => {
            if (tokenRef.current === token) setStatus("playing");
          })
          .catch(() => {
            if (tokenRef.current === token) reset();
          });
      }
    }
  };

  const restart = (id: string, text: string, languageCode: LanguageCode) => {
    void play(id, text, languageCode);
  };

  const cycleRate = () => {
    const index = SPEECH_RATES.findIndex((r) => r === rateRef.current);
    const next = SPEECH_RATES[(index + 1) % SPEECH_RATES.length] ?? 1;
    rateRef.current = next;
    setRateState(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return { activeId, status, rate, toggle, restart, stop, cycleRate };
}

export type Narration = ReturnType<typeof useNarration>;
