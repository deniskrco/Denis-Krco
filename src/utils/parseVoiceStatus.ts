import type { SpotStatus } from '../types/parking';

export interface VoiceParseResult {
  status: SpotStatus;
  confidenceLabel: string;
  cleanedNote: string;
}

export function parseSerbianVoiceStatus(transcript: string): VoiceParseResult {
  const cleanedNote = transcript.trim();
  const normalized = cleanedNote.toLowerCase();

  if (['polic', 'patrol', 'radar'].some((kw) => normalized.includes(kw))) {
    return {
      status: 'police',
      confidenceLabel: 'Policija',
      cleanedNote,
    };
  }

  if (
    ['radov', 'raskopan', 'asfalt', 'put', 'roadwork', 'construction'].some((kw) =>
      normalized.includes(kw)
    )
  ) {
    return {
      status: 'roadworks',
      confidenceLabel: 'Radovi na putu',
      cleanedNote,
    };
  }

  if (
    ['ne parkir', 'ulaz', 'garaz', 'garaž', 'do not park', 'driveway', 'no parking'].some((kw) =>
      normalized.includes(kw)
    )
  ) {
    return {
      status: 'do_not_park',
      confidenceLabel: 'Ne parkiraj / Ulaz',
      cleanedNote,
    };
  }

  if (
    ['zauzet', 'pauk', 'nema mest', 'taken', 'occupied', 'full'].some((kw) =>
      normalized.includes(kw)
    )
  ) {
    return {
      status: 'taken',
      confidenceLabel: 'Zauzeto',
      cleanedNote,
    };
  }

  if (['uvek slobod', 'besplat', 'always free', 'free parking', 'permanent'].some((kw) => normalized.includes(kw))) {
    return {
      status: 'always_free',
      confidenceLabel: 'Besplatan parking',
      cleanedNote,
    };
  }

  return {
    status: 'free_now',
    confidenceLabel: 'Slobodno mesto',
    cleanedNote,
  };
}
