/**
 * Background music, low, on every page. Browsers keep a page silent until the reader touches it: the music comes in
 * with the first click or key, and the button of the header stops it for good. An original piece, served from here.
 */
import { $ } from './lib/dom';
import { t } from './lib/fmt';
import { likes, prefer } from './lib/prefs';

const FILE = '/sound/signal.mp3',
  /** Length of the piece, in seconds. Some browsers leave the silence that MP3 adds at both ends. */
  LONG = 62.950816,
  LOW = 0.13,
  AT = 'tl-music';
export function music() {
  const b = $('#sound');
  if (!b || !('AudioContext' in window)) return b?.remove();
  let ctx: AudioContext | null = null,
    vol: GainNode | null = null,
    on = false,
    from = 0,
    t0 = 0,
    /** The last change of level: from, to, when, for how long. Not every browser tells where a change stands. */
    ramp = [0, 0, 0, 1],
    left: AbortController | null = null;
  // A page that closes refuses what it was asked a moment before: nothing to say about it.
  const calm = (p?: Promise<void>) => void p?.catch(() => {});
  const now = () => (ctx ? (from + ctx.currentTime - t0) % LONG : from),
    show = () => {
      b.setAttribute('aria-pressed', String(on));
      b.title = t(on ? 'snd_off' : 'snd_on');
    },
    fade = (to: number, s: number) => {
      if (!ctx || !vol) return;
      const [a, b, at, d] = ramp,
        level = a + (b - a) * Math.min(1, (ctx.currentTime - at) / d);
      ramp = [level, to, ctx.currentTime, s];
      vol.gain.cancelScheduledValues(ctx.currentTime);
      vol.gain.setValueAtTime(level, ctx.currentTime);
      vol.gain.linearRampToValueAtTime(to, ctx.currentTime + s);
    };
  async function start(asked: boolean) {
    if (on) return;
    ctx ??= new AudioContext();
    // Whether sound is allowed is only known a moment later. If it is not, the next touch will do.
    if (!asked && ctx.state !== 'running') {
      ctx.addEventListener('statechange', () => ctx?.state === 'running' && void start(true), { once: true });
      return;
    }
    on = true;
    show();
    try {
      await ctx.resume();
      if (!vol) {
        const sound = await ctx.decodeAudioData(
            await (await fetch(FILE, { signal: (left = new AbortController()).signal })).arrayBuffer(),
          ),
          one = ctx.createBufferSource(),
          lead = sound.duration > LONG + 0.01 ? 0.025 : 0;
        vol = ctx.createGain();
        vol.gain.value = 0;
        one.buffer = sound;
        one.loop = true;
        one.loopStart = lead;
        one.loopEnd = lead + LONG;
        one.connect(vol).connect(ctx.destination);
        t0 = ctx.currentTime;
        one.start(0, lead + from);
      }
      if (on) fade(LOW, 2.5);
      else await ctx.suspend();
    } catch {
      on = false;
      show();
    }
  }
  function stop() {
    on = false;
    show();
    fade(0, 0.25);
    setTimeout(() => !on && calm(ctx?.suspend()), 300);
  }
  const FIRST = ['click', 'keydown', 'touchend'] as const,
    first = (e: Event) => {
      // Escape and the modifier keys do not count as a touch for browsers.
      if (e instanceof KeyboardEvent && /^(Escape|Control|Shift|Alt|Meta)$/.test(e.key)) return;
      FIRST.forEach((k) => removeEventListener(k, first, true));
      if (!b.contains(e.target as Node)) void start(true);
    };
  b.addEventListener('click', () => {
    prefer('music', on ? '0' : '1');
    if (on) stop();
    else void start(true);
  });
  // Silent in a hidden tab, and while the reader is inside a video.
  const rest = (quiet: boolean) => on && ctx && calm(quiet ? ctx.suspend() : ctx.resume());
  document.addEventListener('visibilitychange', () => rest(document.hidden));
  addEventListener('blur', () => rest(document.activeElement?.tagName === 'IFRAME'));
  addEventListener('focus', () => rest(false));
  // The next page goes on from where this one stops.
  addEventListener('pagehide', () => {
    left?.abort();
    try {
      if (on) sessionStorage.setItem(AT, now().toFixed(2));
      else sessionStorage.removeItem(AT);
    } catch {}
  });
  show();
  const said = likes('music'),
    thrift = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (said === '0' || (thrift && said !== '1')) return;
  let was: string | null = null;
  try {
    was = sessionStorage.getItem(AT);
  } catch {}
  FIRST.forEach((k) => addEventListener(k, first, true));
  if (was === null) return;
  from = Number(was) % LONG || 0;
  void start(false);
}
