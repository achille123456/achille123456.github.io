import type { Lang } from '../../i18n';
/** Which of the forms fits a number: two in English and in French, four in Arabic (one, two, three to ten, more). */
const form = (x: number, l: Lang) => {
  if (l !== 'ar') return (l === 'fr' ? x < 2 : x === 1) ? 0 : 1;
  const r = x % 100;
  return x === 1 ? 0 : x === 2 ? 1 : r > 2 && r < 11 ? 2 : 3;
};
/** "3 documented [flaw|flaws]": the form that fits the last number before it. French keeps the singular up to two, excluded. */
export const agree = (s: string, l: Lang) =>
  s
    .replace(/\[([^[\]|]*(?:\|[^[\]|]*)+)\]/g, (_, all: string, at: number) => {
      const n = s
          .slice(0, at)
          .match(/\d(?:[\d\s\u00a0\u202f.,]*\d)?/g)
          ?.at(-1),
        forms = all.split('|');
      return forms[Math.min(forms.length - 1, form(Number((n ?? '2').replace(/\D/g, '')), l))];
    })
    .replace(/…\./g, '…');
