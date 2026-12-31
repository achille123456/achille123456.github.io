import { arabic } from '../../i18n/ar';
import { agree } from './agree';
import { lang } from './fmt';
/** The words of one page, kept with its code: they are only fetched with it. English first, then French; Arabic is apart. */
export const words = <K extends string>(T: Record<K, readonly [string, string]>) => {
  const say = (k: K, v?: Record<string, string | number>) => {
    const s =
      lang === 'fr'
        ? T[k][1].replace(/ ([:;!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0')
        : lang === 'ar'
          ? arabic(k, T[k][0])
          : T[k][0];
    return v
      ? agree(
          s.replace(/\{(\w+)\}/g, (m, n) => String(v[n] ?? m)),
          lang,
        )
      : s;
  };
  return Object.assign(say, { has: (k: string): k is K => Object.hasOwn(T, k) });
};
