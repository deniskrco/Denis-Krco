export const MY_PLATES_STORAGE_KEY = 'parkingsabac_my_plates';
export const MAX_SAVED_PLATES = 3;
export const PLATES_CHANGED_EVENT = 'parkingsabac:plates-changed';

const SERBIAN_CYRILLIC_TO_LATIN: Record<string, string> = {
  А: 'A',
  Б: 'B',
  В: 'V',
  Г: 'G',
  Д: 'D',
  Ђ: 'DJ',
  Е: 'E',
  Ж: 'Z',
  З: 'Z',
  И: 'I',
  Ј: 'J',
  К: 'K',
  Л: 'L',
  Љ: 'LJ',
  М: 'M',
  Н: 'N',
  Њ: 'NJ',
  О: 'O',
  П: 'P',
  Р: 'R',
  С: 'S',
  Т: 'T',
  Ћ: 'C',
  У: 'U',
  Ф: 'F',
  Х: 'H',
  Ц: 'C',
  Ч: 'C',
  Џ: 'DZ',
  Ш: 'S',
};

/**
 * Normalizes a license plate string so Serbian Cyrillic/Latin characters,
 * diacritics, spaces, dashes, dots, slashes, and casing differences all produce
 * the exact same uppercase ASCII alphanumeric string.
 * Example: "ŠA-123-AB", "ŠA 123 AB", "ША-123-АБ", and "ŠA123AB" -> "SA123AB".
 */
export function normalizePlate(input: string): string {
  if (!input) return '';

  const upper = input.trim().normalize('NFC').toUpperCase();

  let transliterated = '';
  for (const ch of upper) {
    transliterated += SERBIAN_CYRILLIC_TO_LATIN[ch] ?? ch;
  }

  return transliterated
    .replace(/Đ/g, 'DJ')
    .replace(/Š/g, 'S')
    .replace(/Č/g, 'C')
    .replace(/Ć/g, 'C')
    .replace(/Ž/g, 'Z')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

async function sha256Hex(rawInput: string): Promise<string> {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable in this browser context.');
  }

  const encoded = new TextEncoder().encode(rawInput);
  const digestBuffer = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digestBuffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Computes a 64-character lowercase hexadecimal SHA-256 digest of the
 * normalized license plate using the native browser Web Crypto API.
 */
export async function hashPlate(plate: string): Promise<string> {
  const normalized = normalizePlate(plate);
  if (!normalized) {
    throw new Error('Empty license plate cannot be hashed.');
  }

  return sha256Hex(normalized);
}

/**
 * Computes an owner-proof SHA-256 digest from the locally stored plate:
 * SHA-256(normalizePlate(plate) + ":owner_proof_v1").
 * Never exposed in public queries; used only to prove ownership via RPC.
 */
export async function hashOwnerProof(plate: string): Promise<string> {
  const normalized = normalizePlate(plate);
  if (!normalized) {
    throw new Error('Empty license plate cannot be hashed for owner proof.');
  }

  return sha256Hex(`${normalized}:owner_proof_v1`);
}

function notifyPlatesChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(PLATES_CHANGED_EVENT));
  } catch {
    // Ignore event dispatch issues
  }
}

function writeSavedPlates(plates: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MY_PLATES_STORAGE_KEY, JSON.stringify(plates));
  } catch {
    // Ignore storage quota issues
  }
  notifyPlatesChanged();
}

export function getSavedPlates(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MY_PLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      const normalized = normalizePlate(String(item ?? ''));
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        result.push(normalized);
      }
      if (result.length >= MAX_SAVED_PLATES) break;
    }
    return result;
  } catch {
    return [];
  }
}

export function savePlate(plate: string): string[] {
  const normalized = normalizePlate(plate);
  const current = getSavedPlates();
  if (!normalized) return current;
  if (current.includes(normalized)) return current;
  if (current.length >= MAX_SAVED_PLATES) return current;

  const next = [...current, normalized];
  writeSavedPlates(next);
  return next;
}

export function removePlate(plate: string): string[] {
  const normalized = normalizePlate(plate);
  const current = getSavedPlates();
  if (!normalized) return current;

  const next = current.filter((p) => p !== normalized);
  if (next.length === current.length) return current;

  writeSavedPlates(next);
  return next;
}
