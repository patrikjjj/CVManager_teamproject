export const cvAccentOptions = [
  { value: 'blue', label: 'Blue' },
  { value: 'green', label: 'Green' },
  { value: 'red', label: 'Red' },
  { value: 'mono', label: 'Black & white' }
] as const;

export type CvAccent = typeof cvAccentOptions[number]['value'];

const DEFAULT_CV_ACCENT: CvAccent = 'blue';
const STORAGE_PREFIX = 'cv-manager-cv-accent:';

export function isCvAccent(value: string): value is CvAccent {
  return cvAccentOptions.some((option) => option.value === value);
}

export function getStoredCvAccent(cvId: string | number): CvAccent {
  try {
    const value = localStorage.getItem(`${STORAGE_PREFIX}${cvId}`);
    return value && isCvAccent(value) ? value : DEFAULT_CV_ACCENT;
  } catch {
    return DEFAULT_CV_ACCENT;
  }
}

export function saveStoredCvAccent(cvId: string | number, accent: CvAccent) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${cvId}`, accent);
  } catch {
    // Non-critical preference; ignore storage failures.
  }
}
