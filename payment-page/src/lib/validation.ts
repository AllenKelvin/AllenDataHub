/** Form validation helpers for the sign-up pages. */

export const USERNAME_RULE = '3 to 20 letters, numbers or underscores';

export function validUsername(v: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(v.trim());
}

export function validEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
}

/**
 * Ghana mobile numbers: 9 digits after +233, starting with 2 or 5 (for example 24 412 3456).
 * Accepts "0244123456", "244123456", "+233 24 412 3456". Returns "+233244123456" or null.
 */
export function normalizeGhanaPhone(v: string): string | null {
  const digits = v.replace(/[\s\-()]/g, '');
  const m = digits.match(/^(?:\+233|233|0)?([25]\d{8})$/);
  return m ? `+233${m[1]}` : null;
}

/** "+233244123456" becomes "+233 24 *** **56" for display. */
export function maskGhanaPhone(e164: string): string {
  const d = e164.replace(/^\+233/, '');
  if (d.length < 9) return e164;
  return `+233 ${d.slice(0, 2)} *** **${d.slice(-2)}`;
}

export type StrengthLevel = 0 | 1 | 2 | 3;

export type PasswordChecks = { length: boolean; mixedCase: boolean; number: boolean; symbol: boolean };

/**
 * Three levels: 1 = Weak, 2 = Medium, 3 = Strong (0 = nothing typed yet).
 * Weak: shorter than 8 characters, or fewer than 3 of the 4 checks. Medium: 3 checks. Strong: all 4.
 */
export function passwordStrength(pw: string): { level: StrengthLevel; label: 'Weak' | 'Medium' | 'Strong' | ''; checks: PasswordChecks } {
  const checks: PasswordChecks = {
    length: pw.length >= 8,
    mixedCase: /[a-z]/.test(pw) && /[A-Z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
  };
  if (!pw) return { level: 0, label: '', checks };
  const passed = Object.values(checks).filter(Boolean).length;
  if (!checks.length || passed <= 2) return { level: 1, label: 'Weak', checks };
  if (passed === 3) return { level: 2, label: 'Medium', checks };
  return { level: 3, label: 'Strong', checks };
}

/** Types "gha123456789" or "GHA-123456789-0" into the official format GHA-000000000-0 as the user types. */
export function formatGhanaCard(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw.length <= 3 && 'GHA'.startsWith(raw)) return raw;
  const digits = (raw.startsWith('GHA') ? raw.slice(3) : raw).replace(/\D/g, '').slice(0, 10);
  return digits.length > 9 ? `GHA-${digits.slice(0, 9)}-${digits.slice(9)}` : `GHA-${digits}`;
}

export function validGhanaCard(v: string): boolean {
  return /^GHA-\d{9}-\d$/.test(v);
}

export function validStudentId(v: string): boolean {
  return /^[A-Za-z0-9\/\-]{5,20}$/.test(v.trim());
}
