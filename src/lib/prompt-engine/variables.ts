import type { VariableSyntaxDiagnostic } from "@/types/prompt";

// Поддержка переменных {{переменная}} и методических плейсхолдеров [укажи предмет]
export const CURLY_VARIABLE_REGEX =
  /\{\{\s*([a-zA-Zа-яА-ЯёЁ0-9_]+)\s*\}\}/g;

// Квадратные скобки: минимум 2 символа, содержат хотя бы одну букву, не Markdown-ссылка [...](...)
export const BRACKET_PLACEHOLDER_REGEX =
  /\[([a-zA-Zа-яА-ЯёЁ0-9_ ,.\-–—/]{2,60})\](?!\()/g;

const ANY_DOUBLE_BRACES_REGEX = /\{\{([\s\S]*?)\}\}/g;
const VALID_CURLY_NAME_REGEX = /^[a-zA-Zа-яА-ЯёЁ0-9_]+$/;
const HAS_LETTER_REGEX = /[a-zA-Zа-яА-ЯёЁ]/;

export interface PromptSegment {
  type: "text" | "variable";
  content: string;
  name?: string;
}

function normalizeBracketName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

function isValidBracketContent(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return false;
  if (!HAS_LETTER_REGEX.test(trimmed)) return false;
  if (/^(x|todo|blocker|nit)$/i.test(trimmed)) return false;
  return true;
}

interface MatchSpan {
  start: number;
  end: number;
  raw: string;
  name: string;
}

function findVariableSpans(text: string): MatchSpan[] {
  if (!text) return [];
  const spans: MatchSpan[] = [];

  const curly = new RegExp(CURLY_VARIABLE_REGEX.source, "g");
  let match: RegExpExecArray | null;
  while ((match = curly.exec(text)) !== null) {
    const name = match[1]?.trim();
    if (name) {
      spans.push({
        start: match.index,
        end: match.index + match[0].length,
        raw: match[0],
        name,
      });
    }
  }

  const bracket = new RegExp(BRACKET_PLACEHOLDER_REGEX.source, "g");
  while ((match = bracket.exec(text)) !== null) {
    const inner = match[1] ?? "";
    if (!isValidBracketContent(inner)) continue;

    const start = match.index;
    const end = match.index + match[0].length;
    const overlaps = spans.some(
      (s) => !(end <= s.start || start >= s.end),
    );
    if (!overlaps) {
      spans.push({
        start,
        end,
        raw: match[0],
        name: normalizeBracketName(inner),
      });
    }
  }

  spans.sort((a, b) => a.start - b.start);
  return spans;
}

/**
 * Извлекает уникальные имена переменных из {{...}} и [...] в порядке первого появления.
 */
export function extractVariables(text: string): string[] {
  const spans = findVariableSpans(text);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const span of spans) {
    if (!seen.has(span.name)) {
      seen.add(span.name);
      result.push(span.name);
    }
  }

  return result;
}

/**
 * Извлекает переменные из всех полей конструктора и итогового текста запроса.
 */
export function extractVariablesFromPrompt(
  blocks: Record<string, string | boolean | undefined>,
  compiledPrompt?: string,
): string[] {
  const combined = [
    ...Object.values(blocks).filter(
      (v): v is string => typeof v === "string" && v.length > 0,
    ),
    compiledPrompt ?? "",
  ].join("\n");

  return extractVariables(combined);
}

/**
 * Подставляет значения в шаблон (поддерживает и {{переменная}}, и [плейсхолдер]).
 */
export function interpolateVariables(
  text: string,
  values: Record<string, string>,
  options: { keepUnfilled?: boolean } = {},
): string {
  if (!text) return "";
  const keepUnfilled = options.keepUnfilled ?? true;
  const spans = findVariableSpans(text);
  if (spans.length === 0) return text;

  let out = "";
  let cursor = 0;

  for (const span of spans) {
    out += text.slice(cursor, span.start);
    const replacement = values[span.name];
    if (replacement !== undefined && replacement.trim().length > 0) {
      out += replacement;
    } else {
      out += keepUnfilled ? span.raw : "";
    }
    cursor = span.end;
  }

  out += text.slice(cursor);
  return out;
}

/**
 * Разбивает текст на сегменты обычного текста и переменных для безопасной подсветки в UI.
 */
export function splitPromptSegments(text: string): PromptSegment[] {
  if (!text) return [];
  const spans = findVariableSpans(text);
  if (spans.length === 0) {
    return [{ type: "text", content: text }];
  }

  const segments: PromptSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({
        type: "text",
        content: text.slice(cursor, span.start),
      });
    }
    segments.push({
      type: "variable",
      content: span.raw,
      name: span.name,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({
      type: "text",
      content: text.slice(cursor),
    });
  }

  return segments;
}

/**
 * Проверяет корректность синтаксиса переменных для детерминированного скоринга.
 */
export function diagnoseVariableSyntax(text: string): VariableSyntaxDiagnostic {
  if (!text) {
    return {
      validVariables: [],
      unclosedCount: 0,
      emptyBracesCount: 0,
      hasSyntaxIssues: false,
    };
  }

  const validVariables = extractVariables(text);
  let emptyBracesCount = 0;
  let invalidContentCount = 0;

  const stripped = text.replace(ANY_DOUBLE_BRACES_REGEX, (_full, inner: string) => {
    const trimmed = inner.trim();
    if (trimmed.length === 0) {
      emptyBracesCount += 1;
    } else if (!VALID_CURLY_NAME_REGEX.test(trimmed)) {
      invalidContentCount += 1;
    }
    return " ";
  });

  const openMatches = stripped.match(/\{\{/g) ?? [];
  const closeMatches = stripped.match(/\}\}/g) ?? [];
  const unclosedCount =
    openMatches.length + closeMatches.length + invalidContentCount;

  return {
    validVariables,
    unclosedCount,
    emptyBracesCount,
    hasSyntaxIssues: unclosedCount > 0 || emptyBracesCount > 0,
  };
}
