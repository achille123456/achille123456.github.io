/** "3 documented [flaw|flaws]": the form that fits the last number before it. French keeps the singular up to two, excluded. */
export const agree = (s: string, fr: boolean) =>
  s
    .replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, one: string, many: string, at: number) => {
      const n = s
          .slice(0, at)
          .match(/\d(?:[\d\s\u00a0\u202f.,]*\d)?/g)
          ?.at(-1),
        x = Number((n ?? '2').replace(/\D/g, ''));
      return (fr ? x < 2 : x === 1) ? one : many;
    })
    .replace(/…\./g, '…');
