import type { FieldError } from '../common/app-exception';

export const LETTER_FIELDS = ['name', 'type', 'from', 'to', 'days'] as const;
export type LetterField = (typeof LETTER_FIELDS)[number];
export type LetterValues = Partial<Record<LetterField, string | null | undefined>>;

const PLACEHOLDER = /\{\{\s*([A-Za-z_]\w*)\s*\}\}/g;
const OPEN_BRACES = '{{';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '{': '&#123;',
  '}': '&#125;',
};

/** Raised when a letter cannot be produced; `fields` names each placeholder at fault. */
export class LetterRenderError extends Error {
  constructor(
    message: string,
    readonly fields: FieldError[],
  ) {
    super(message);
  }
}

/** Escapes HTML and braces, so a value can never inject markup or a `{{...}}` placeholder. */
export function escapeLetterValue(value: string): string {
  return value.replace(/[&<>"'{}]/g, (char) => HTML_ESCAPES[char]);
}

function isFilled(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function placeholdersOf(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER)].map((match) => match[1]);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

function failIfInvalid(template: string, values: LetterValues): void {
  const names = unique(placeholdersOf(template));
  const unknown = names.filter((name) => !(LETTER_FIELDS as readonly string[]).includes(name));
  if (unknown.length > 0) {
    throw new LetterRenderError(
      'The letter template has an unknown placeholder',
      unknown.map((field) => ({ field, message: 'Unknown placeholder in the template' })),
    );
  }
  const missing = names.filter((name) => !isFilled(values[name as LetterField]));
  if (missing.length > 0) {
    throw new LetterRenderError(
      'The letter cannot be produced because a value is missing',
      missing.map((field) => ({ field, message: 'No value for this placeholder' })),
    );
  }
}

/**
 * Strict single-pass renderer: every placeholder must be known and have a value, values are
 * HTML-escaped and never re-read as placeholders, and the result never contains `{{`.
 */
export function renderLetter(template: string, values: LetterValues): string {
  failIfInvalid(template, values);
  const output = template.replace(PLACEHOLDER, (_whole, name: string) =>
    escapeLetterValue(values[name as LetterField] as string),
  );
  if (output.includes(OPEN_BRACES)) {
    throw new LetterRenderError('The letter still contains a placeholder', [
      { field: 'template', message: 'Unresolved placeholder in the letter' },
    ]);
  }
  return output;
}
