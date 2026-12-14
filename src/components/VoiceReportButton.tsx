import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { parseSerbianVoiceStatus, type VoiceParseResult } from '../utils/parseVoiceStatus';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike | undefined;
}

interface SpeechRecognitionEventLike extends Event {
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((ev: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface VoiceReportButtonProps {
  onVoiceParsed: (result: VoiceParseResult) => void;
}

export const VoiceReportButton: React.FC<VoiceReportButtonProps> = ({ onVoiceParsed }) => {
  const [isSupported] = useState(() => getSpeechRecognitionConstructor() !== null);
  const [isListening, setIsListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [matchedLabel, setMatchedLabel] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onVoiceParsedRef = useRef(onVoiceParsed);
  onVoiceParsedRef.current = onVoiceParsed;

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  if (!isSupported) {
    return null;
  }

  const handleToggle = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) return;

    setVoiceError(null);
    const recognition = new RecognitionCtor();
    recognition.lang = 'sr-RS';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
      if (!transcript) {
        setVoiceError('Nije prepoznat govor, pokušaj ponovo.');
        return;
      }
      const parsed = parseSerbianVoiceStatus(transcript);
      setLastTranscript(parsed.cleanedNote);
      setMatchedLabel(parsed.confidenceLabel);
      onVoiceParsedRef.current(parsed);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setVoiceError('Dozvola za mikrofon je odbijena.');
      } else if (event.error === 'no-speech') {
        setVoiceError('Nije prepoznat govor, pokušaj ponovo.');
      } else {
        setVoiceError('Greška pri glasovnom prepoznavanju.');
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Mikrofon nije dostupan.');
    }
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={isListening}
        className={`flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer ${
          isListening
            ? 'border-red-500 bg-red-50 text-red-700 animate-pulse ring-2 ring-red-500/20'
            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
        }`}
      >
        {isListening ? (
          <>
            <MicOff className="h-4 w-4 text-red-600 shrink-0" aria-hidden="true" />
            <span>Slušam... reci status</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>Glasovni unos</span>
          </>
        )}
      </button>

      {lastTranscript && (
        <p className="text-[11px] leading-snug text-slate-600">
          Čuto: <span className="font-semibold text-slate-900">&ldquo;{lastTranscript}&rdquo;</span>
          {matchedLabel ? (
            <span className="text-slate-500"> · {matchedLabel}</span>
          ) : null}
        </p>
      )}

      {voiceError && (
        <p role="status" className="text-[11px] font-medium text-rose-700">
          {voiceError}
        </p>
      )}
    </div>
  );
};
