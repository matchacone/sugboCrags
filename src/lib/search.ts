import { GRADE_CHART } from '../data';

/**
 * The one text search behind Routes, the Crags tab, both pickers and My log (SPEC §5.10).
 * Pure and offline: text is normalized once per item, so a keystroke only compares strings.
 */

const DIACRITICS = /[̀-ͯ]/g;
const APOSTROPHES = /['‘’`]/g;
// Punctuation and symbols become spaces. "+" stays (6a+); "." is handled below (5.10a).
const PUNCTUATION = /[\s!-*,\-/:-@[-_{-~ -¿ -⁯←-⯿]+/g;
const LOOSE_DOTS = /(^|[^0-9])\.+|\.+(?![0-9])/g;

/** "Piñatubo’s 6a+ / 5.10c" -> "pinatubos 6a+ 5.10c". */
export function normalizeText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(DIACRITICS, '')
    .toLowerCase()
    .replace(APOSTROPHES, '')
    .replace(PUNCTUATION, ' ')
    .replace(LOOSE_DOTS, '$1 ')
    .replace(/ +/g, ' ')
    .trim();
}

const toWords = (text: string): string[] => (text ? text.split(' ') : []);
export const queryWords = (query: string): string[] => toWords(normalizeText(query));

/** Every word of the query appears somewhere in the text, in any order, accents and case aside. */
export function matchesText(query: string, ...text: (string | undefined)[]): boolean {
  const words = queryWords(query);
  if (!words.length) return true;
  const haystack = normalizeText(text.filter(Boolean).join(' '));
  return words.every((word) => haystack.includes(word));
}

interface GradeWords {
  fr: string[];
  yds: string[];
  /** UIAA and Australian grades are short ("VI", "18"), so only a whole one counts. */
  whole: string[];
}

const chartRows = new Map<string, { yds: string; uiaa: string; aus: string }>([
  ...GRADE_CHART.rows.map((r) => [r.fr, r] as const),
  ...Object.entries(GRADE_CHART.specialGrades),
]);

function gradeWords(gradeFr: string | undefined): GradeWords {
  const row = gradeFr ? chartRows.get(gradeFr) : undefined;
  const digits = (text: string | undefined) => toWords(normalizeText(text ?? '')).filter((w) => /\d/.test(w));
  return {
    fr: toWords(normalizeText(gradeFr ?? '')),
    yds: digits(row?.yds),
    whole: row ? [...toWords(normalizeText(row.uiaa)), ...digits(row.aus)] : [],
  };
}

/** A French grade written in all four systems, for matchesText(). */
export function gradeText(gradeFr: string | undefined): string {
  const row = gradeFr ? chartRows.get(gradeFr) : undefined;
  return [gradeFr, row?.yds, row?.uiaa, row?.aus].filter(Boolean).join(' ');
}

export interface SearchFields {
  /** Name first, then other names it goes by. */
  names: string[];
  gradeFr?: string;
  /** Crag, sector, town, province, region. */
  places?: (string | undefined)[];
  /** Anything else worth finding: description, first ascent. */
  text?: (string | undefined)[];
}

interface Entry<T> {
  item: T;
  names: string[];
  nameWords: string[];
  grade: GradeWords;
  places: string;
  text: string;
}

export interface SearchResult<T> {
  items: T[];
  /** Nothing matched as typed; these are the closest names. */
  similar: boolean;
}

const NO_MATCH = -1;

/** Lower is better; NO_MATCH when the word is nowhere in the item. */
function scoreWord(word: string, e: Entry<unknown>): number {
  if (e.nameWords.some((w) => w.startsWith(word))) return 0;
  if (e.grade.fr.includes(word) || e.grade.yds.includes(word) || e.grade.whole.includes(word)) return 1;
  if (e.grade.fr.some((g) => g.startsWith(word))) return 2;
  // "5" alone is a French grade; a YDS one starts at "5.".
  if (word.includes('.') && e.grade.yds.some((g) => g.startsWith(word))) return 2;
  if (e.names.some((n) => n.includes(word))) return 2;
  if (e.places.includes(word)) return 3;
  if (e.text.includes(word)) return 6;
  return NO_MATCH;
}

/** True when `a` becomes `b` in at most `max` typed-letter slips (wrong, missing, extra or swapped). */
export function withinSlips(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let best = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) best = Math.min(best, before[j - 2]! + 1);
      row.push(best);
    }
    if (Math.min(...row) > max) return false;
    before = prev;
    prev = row;
  }
  return prev[b.length]! <= max;
}

/** Short words and grades have to be typed right: one slip in "6a" is another grade. */
const slipsAllowed = (word: string) => (/\d/.test(word) || word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

/** True when `word` could be a mistyped `known`, finished or not. */
function isSlipOf(word: string, known: string, slips: number): boolean {
  // People rarely miss both of the first two letters, and this skips nearly every comparison.
  if (known[0] !== word[0] && known[1] !== word[0] && known[0] !== word[1]) return false;
  return withinSlips(word, known, slips) || (known.length > word.length && withinSlips(word, known.slice(0, word.length), slips));
}

/** Build once per list, then call with whatever has been typed. Equal matches keep the list's order. */
export function createSearch<T>(items: readonly T[], fieldsOf: (item: T) => SearchFields) {
  const entries: Entry<T>[] = items.map((item) => {
    const { names, gradeFr, places, text } = fieldsOf(item);
    const cleanNames = names.map(normalizeText);
    const cleanPlaces = normalizeText((places ?? []).filter(Boolean).join(' '));
    return {
      item,
      names: cleanNames,
      nameWords: cleanNames.flatMap(toWords),
      grade: gradeWords(gradeFr),
      places: cleanPlaces,
      text: normalizeText((text ?? []).filter(Boolean).join(' ')),
    };
  });

  // Each distinct name or place word, with the items that use it: typos are checked once per word,
  // not once per item. Built on the first typo.
  let vocabulary: Map<string, number[]> | null = null;
  const itemsUsing = () => {
    if (vocabulary) return vocabulary;
    vocabulary = new Map();
    for (const [i, e] of entries.entries()) {
      for (const w of new Set([...e.nameWords, ...toWords(e.places)])) {
        const users = vocabulary.get(w);
        if (users) users.push(i);
        else vocabulary.set(w, [i]);
      }
    }
    return vocabulary;
  };
  const similarTo = (words: string[]): T[] => {
    let hits = new Set(entries.keys());
    for (const word of words) {
      const slips = slipsAllowed(word);
      const next = new Set<number>();
      if (slips) {
        for (const [known, users] of itemsUsing()) if (isSlipOf(word, known, slips)) for (const i of users) next.add(i);
      }
      // Keep exact matches in every field, even when another word needs a suggestion.
      hits = new Set([...hits].filter((i) => next.has(i) || scoreWord(word, entries[i]!) !== NO_MATCH));
      if (!hits.size) return [];
    }
    return [...hits].sort((a, b) => a - b).map((i) => items[i]!);
  };

  return (query: string): SearchResult<T> => {
    const phrase = normalizeText(query);
    const words = toWords(phrase);
    if (!words.length) return { items: [...items], similar: false };

    const found: { item: T; score: number }[] = [];
    for (const e of entries) {
      let score = e.names.includes(phrase) ? -20 : e.names.some((n) => n.startsWith(phrase)) ? -10 : 0;
      for (const word of words) {
        const s = scoreWord(word, e);
        if (s === NO_MATCH) {
          score = Number.NaN;
          break;
        }
        score += s;
      }
      if (!Number.isNaN(score)) found.push({ item: e.item, score });
    }
    if (found.length) return { items: found.sort((a, b) => a.score - b.score).map((f) => f.item), similar: false };

    const similar = similarTo(words);
    return { items: similar, similar: similar.length > 0 };
  };
}
