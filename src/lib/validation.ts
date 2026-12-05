import { ApiError } from './api-client';

export type FieldErrors = Record<string, string>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidEmail(val: string): boolean {
  return EMAIL_REGEX.test(val.trim());
}

export function isValidPhone(val: string): boolean {
  const digits = val.replace(/[\s+\-()]/g, '');
  return digits.length >= 6 && digits.length <= 20 && /^[0-9]+$/.test(digits);
}

export function isValidIsoDate(val: string): boolean {
  return DATE_REGEX.test(val.trim());
}

export function parseTimeMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(trimmed);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    else if (meridiem === 'PM' && hours !== 12) hours += 12;
  } else if (hours < 0 || hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
}

export function toInputTime24(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const mins = parseTimeMinutes(trimmed);
  if (mins === null) return '';
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function extractApiFieldErrors(err: unknown): {
  message: string;
  fieldErrors: FieldErrors;
} {
  if (err instanceof ApiError) {
    return {
      message: err.message,
      fieldErrors: err.fieldErrors ?? {},
    };
  }
  if (err instanceof Error) {
    return { message: err.message, fieldErrors: {} };
  }
  return { message: 'An unexpected error occurred.', fieldErrors: {} };
}

export function focusFirstInvalidField(errors: FieldErrors, form?: HTMLFormElement | null): void {
  const firstKey = Object.keys(errors)[0];
  if (!firstKey || !form) return;
  const el = form.querySelector<HTMLElement>(
    `[name="${firstKey}"], [id="${firstKey}"], [data-field="${firstKey}"]`
  );
  if (el) {
    el.focus();
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}
