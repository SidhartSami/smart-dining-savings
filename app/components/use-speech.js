'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function cleanSpeechText(text) {
  return String(text ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\bRs\.?\s*/g, 'Rupees ')
    .replace(/(\d+(?:\.\d+)?)\s*km\b/gi, '$1 kilometers')
    .replace(/[·|]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickPreferredVoice(voices) {
  if (!Array.isArray(voices) || !voices.length) return null;
  const english = voices.filter((voice) => /^en[-_]/i.test(voice.lang));
  if (!english.length) return voices[0];
  return (
    english.find((voice) => /natural|neural|google us|samantha|aria|jenny/i.test(voice.name)) ||
    english.find((voice) => voice.localService) ||
    english[0]
  );
}

export function useSpeech() {
  const [sttSupported, setSttSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [speakingId, setSpeakingId] = useState(null);

  const recognitionRef = useRef(null);
  const voicesRef = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    setSttSupported(Boolean(SpeechRecognitionCtor));

    const hasTts = Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function');
    setTtsSupported(hasTts);

    if (hasTts) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices() || [];
      };
      loadVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
        window.speechSynthesis.cancel();
        recognitionRef.current?.abort?.();
      };
    }

    return () => {
      recognitionRef.current?.abort?.();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const speak = useCallback(
    (text, id = 'reply') => {
      if (typeof window === 'undefined' || !window.speechSynthesis) return false;
      const cleaned = cleanSpeechText(text);
      if (!cleaned) return false;

      if (speakingId === id && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setSpeakingId(null);
        return false;
      }

      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(cleaned);
      const voice = pickPreferredVoice(voicesRef.current.length ? voicesRef.current : window.speechSynthesis.getVoices());
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || 'en-US';
      utterance.rate = 1.02;
      utterance.pitch = 1.0;

      utterance.onstart = () => setSpeakingId(id);
      utterance.onend = () => setSpeakingId((current) => (current === id ? null : current));
      utterance.onerror = () => setSpeakingId((current) => (current === id ? null : current));

      setSpeakingId(id);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [speakingId],
  );

  const stopListening = useCallback(() => {
    const active = recognitionRef.current;
    if (active) {
      try {
        active.stop();
      } catch {
        active.abort?.();
      }
    }
    setListening(false);
    setInterim('');
  }, []);

  const startListening = useCallback(
    ({ onTranscript, onFinal } = {}) => {
      if (typeof window === 'undefined') return false;
      const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionCtor) {
        setSpeechError('Voice input is not available in this browser.');
        return false;
      }

      stopSpeaking();
      setSpeechError('');
      setInterim('');

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }

      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalTranscript = '';

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let interimPart = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0]?.transcript ?? '';
          if (event.results[i].isFinal) {
            finalTranscript += `${piece} `;
          } else {
            interimPart += piece;
          }
        }
        const combined = `${finalTranscript}${interimPart}`.trim();
        setInterim(interimPart.trim());
        if (combined) onTranscript?.(combined);
      };

      recognition.onerror = (event) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setSpeechError('Microphone access was blocked. Allow microphone permission to speak.');
        } else if (code === 'no-speech') {
          setSpeechError('No speech heard. Tap the microphone and try again.');
        } else if (code !== 'aborted') {
          setSpeechError('Voice capture stopped unexpectedly. Try again.');
        }
        setListening(false);
        setInterim('');
      };

      recognition.onend = () => {
        setListening(false);
        setInterim('');
        const cleaned = finalTranscript.trim();
        if (cleaned) onFinal?.(cleaned);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        return true;
      } catch {
        setSpeechError('Could not start microphone capture.');
        setListening(false);
        return false;
      }
    },
    [stopSpeaking],
  );

  return {
    sttSupported,
    ttsSupported,
    listening,
    interim,
    speechError,
    clearSpeechError: () => setSpeechError(''),
    isSpeaking: Boolean(speakingId),
    speakingId,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
