import { LOCALE, path, sector, type Key } from '../../i18n';
import {
  load,
  watch,
  type Ev,
  type Group,
  type Period,
  type Ransom,
  type Series,
  type Spotlight,
  type Summary,
  type Win,
  moment,
} from '../lib/data';
import { $, calm, fill, h, resized } from '../lib/dom';
import { alert, detail, dialog, groupName, typeTag } from '../lib/events';
import { ago, dayShort, HUE, lang, num, roll, place, quiet, t } from '../lib/fmt';
import { likes, prefer } from '../lib/prefs';
import { change, spark } from '../../lib/spark';
import { board } from '../board';
import { Stage, spot, type LayerId } from '../stage';
import { file } from '../country';
import { desk } from '../desk';
import { sift } from '../sift';
import { hideTip, showTip } from '../lib/charts';
import { Volley } from '../volley';

const hit = $('#hit')!,
  st = new Stage($<HTMLCanvasElement>('#gl')!, hit, likes('view') !== 'globe'),
  side = $('#side')!,
  stream = $('#stream')!;
document.body.classList.toggle('nogl', !st.globe.ok);
if (!st.globe.ok) hit.replaceWith(h('p', { class: 'nogl-t' }, t('nogl')));
let first = true;
try {
  first = !sessionStorage.getItem('seen');
  sessionStorage.setItem('seen', '1');
} catch {}
st.open(first);
document.querySelectorAll<HTMLElement>('.tiles b, .slim b:not([data-k="sector"])').forEach((b) => roll(b, calm));

let S: Summary,
  E: Ev[] = [],
  SE: Series,
  R: Ransom,
  P: Record<string, Spotlight> = {},
  papers: Period[] = [];
const old = [...side.childNodes],
  HOURS: Record<Win, number> = { h1: 1, d1: 24, d7: 168, d30: 720 },
  SPAN = { h1: 'p_h1', d1: 'p_1', d7: 'p_7', d30: 'p_30' } as const;

// ── figures ──
const IPS = [
  'blocklist',
  'dshield',
  'ipsum',
  'c2intel',
  'phishdb',
  'feodo',
  'tweetfeed',
  'threatfox',
  'urlhaus',
  'abuseipdb',
];
/** What each figure is made of: the reader gets its definition and when it was last read. */
const FROM: Record<string, string[]> = {
  inc7: ['rpress'],
  claims1: ['rlive'],
  kev7: ['kev'],
  critical7: ['nvd'],
  ips: IPS,
  groups30: ['rlive'],
  camps30: ['talos', 'unit42', 'eset', 'attack'],
  sector: ['rlive'],
};
document.querySelectorAll<HTMLElement>('[data-kpi]').forEach((b) =>
  b.addEventListener('click', () => {
    const id = b.dataset.kpi!;
    dialog(
      t(`q_${id}` as Key),
      h('p', null, t(`q_${id}_i` as Key)),
      h(
        'p',
        { class: 'note' },
        t('q_read', {
          t: ago(
            (S?.srcs ?? [])
              .filter(([x]) => FROM[id].includes(x))
              .map((x) => x[2] ?? '')
              .sort()
              .at(-1) || S!.at,
          ),
        }),
      ),
    );
  }),
);
function figures(s: Summary) {
  const k = s.kpi,
    set = (id: string, v: string | number) => {
      const b = $(`[data-k="${id}"]`);
      if (b && b.textContent !== String(v)) {
        b.textContent = String(v);
        if (!calm && b.dataset.live) b.animate([{ opacity: 0.2 }, { opacity: 1 }], 600);
        b.dataset.live = '1';
      }
    };
  const sub = (id: string, n: number) => ($(`[data-s="${id}"]`)!.textContent = t(`q_${id}_s` as Key, { n: num(n) }));
  // The curve of each card, and its change from one week to the next when there is a week to compare with.
  const p = s.pulse;
  if (p)
    for (const [id, y, a, b] of [
      ['inc7', p.inc, 0, null],
      ['claims1', p.claims, k.claims7, p.before.claims],
      ['kev7', p.kev, k.kev7, p.before.kev],
      ['critical7', p.crit, k.critical7, p.before.crit],
      ['ips', p.ips, k.ips, p.before.ips],
    ] as const) {
      const c = $(`[data-k="${id}"]`)!.closest('li')!,
        { line, area } = spark([...y]),
        d = change(a, b),
        em = $(`[data-d="${id}"]`)!;
      c.querySelector('.a')!.setAttribute('d', area);
      c.querySelectorAll('.l, .g').forEach((x) => x.setAttribute('d', line));
      em.hidden = d === null;
      if (d === null) continue;
      em.textContent = `${d > 0 ? '↑ +' : d < 0 ? '↓ −' : '= '}${Math.abs(d)} %`;
      em.title = t('vs7', { a: num(a), b: num(b!) });
    }
  for (const id of ['inc7', 'claims1', 'kev7', 'critical7', 'ips', 'groups30', 'camps30'] as const) set(id, num(k[id]));
  if (s.sectors30[0]) {
    set('sector', sector(lang, s.sectors30[0][0]));
    sub('sector', s.sectors30[0][1]);
  }
  sub('inc7', k.incidents30);
  sub('claims1', k.claims7);
  sub('kev7', k.kev30);
  sub('groups30', k.groups7);
  sub('camps30', k.camps);
  sub('ips', IPS.filter((x) => (s.srcs ?? []).some(([y]) => y === x)).length);
  // Traffic between two countries: the layer only exists on the day its source answers.
  if ((s.flows.web?.length || s.flows.ddos?.length) && !$('.layers .flow')) {
    const li = $('.layers .scan')!.cloneNode(true) as HTMLElement,
      box = $<HTMLInputElement>('input', li)!;
    li.className = 'flow';
    box.value = 'flow';
    $('span', li)!.replaceChildren(t('l_flow'), h('small', { 'data-sub': 'flow' }, t('l_flow_s')));
    $('.info', li)!.dataset.info = 'flow';
    $('.layers ul')!.append(li);
    layer(li);
  }
}
// ── alerts ──
const open = (e: Ev) => {
  if (e.cc && !matchMedia('(max-width: 900px)').matches) st.go(spot.get(e.cc)?.lat ?? 0, spot.get(e.cc)?.lon ?? 0, 1.7);
  if (e.cc) st.ping(e.cc, e.type === 'incident' ? 'incident' : 'ransom');
  detail(e);
};
/** Room for every kind: serious flaws alone, dozens a day, would push the rest out. */
const ROOM: Record<Ev['type'], number> = {
  ransom: 24,
  incident: 10,
  kev: 5,
  cve: 4,
  advisory: 6,
  report: 4,
  apt: 5,
  malware: 4,
  ot: 5,
  pkg: 3,
  c2: 4,
};
function latest(l: Ev[]) {
  const seen: Record<string, number> = {},
    kept = l.filter((e) => (e.type !== 'ransom' || e.who) && (seen[e.type] = (seen[e.type] ?? 0) + 1) <= ROOM[e.type]);
  const [who, what] = [
      kept.filter((e) => e.type === 'ransom' || e.type === 'incident'),
      kept.filter((e) => e.type !== 'ransom' && e.type !== 'incident'),
    ],
    out: Ev[] = [];
  while (who.length || what.length) out.push(...who.splice(0, 2), ...what.splice(0, 1));
  return out;
}
const list = () => {
  const since = moment() - HOURS[st.win] * 36e5,
    pool = E.filter((e) => Date.parse(e.type === 'c2' || e.type === 'cve' ? e.seen : e.pub) >= since);
  let l = latest(pool);
  if (chosen.on()) l = pool.filter(chosen.fits).slice(0, 60);
  fill(stream, l.length ? l.map((e, i) => alert(e, open, i)) : h('li', { class: 'wait' }, t('stream_none')));
};
const chosen = sift($<HTMLFormElement>('#sifts')!, $('#sift')!, () => E, list);
// ── what was just published, written in the corner while the ring widens over its country ──
/** What a record is worth: who says so, and how much it weighs. */
const worth = (e: Ev) => `${t(`ss_${e.status}`)} · ${t('f_conf').toLowerCase()} ${e.conf}/100`;
const flash = $('#flash')!;
let gone = 0;
function tag(e: Ev) {
  fill(
    flash,
    h('i'),
    h(
      'p',
      null,
      h('span', null, typeTag(e), place(e.cc!)),
      h('b', null, e.who!),
      h(
        'small',
        null,
        [e.type === 'ransom' ? t('claim_by', { g: groupName(e.g!) }) : null, ago(e.pub)].filter(Boolean).join(' · '),
      ),
      h('small', null, worth(e)),
    ),
  );
  flash.className = `flash ${e.type} on`;
  clearTimeout(gone);
  gone = window.setTimeout(() => flash.classList.remove('on'), 3400);
}
// ── the missiles: each one plays again a record of the chosen period ──
const volley = new Volley(
  st,
  () => ({ S, E, since: moment() - HOURS[st.win] * 36e5 }),
  ({ e }) => !st.picked && !playing && tag(e),
);

// ── country ──
function pick(cc: string | null, move = true) {
  st.select(cc, move);
  where(cc === 'DZ');
  hideTip();
  flash.classList.remove('on');
  document.body.classList.toggle('picked', !!cc);
  if (!cc) {
    side.replaceChildren(...old);
    return;
  }
  side.replaceChildren(
    file(
      cc,
      { S, E, SE, R, P: P[cc] },
      {
        close: () => {
          pick(null);
          hit.focus();
        },
        open,
      },
    ),
  );
  side.scrollTop = 0;
}
st.onpick = (cc) => S && SE && R && pick(cc === st.picked ? null : cc);
st.onhover = (cc, x, y) => {
  if (!cc || !S) return hideTip();
  const p = S.countries[cc] ?? {},
    w = S.windows[st.win].cc[cc] ?? {};
  showTip(
    x,
    y - 6,
    place(cc),
    ...(quiet(cc)
      ? []
      : ([
          [`${t('l_ransom')}, ${t(SPAN[st.win])}`, num(w.rw ?? 0), HUE.ransom],
          [`${t('l_press')}, ${t(SPAN[st.win])}`, num(w.inc ?? 0), HUE.incident],
        ] as [string, string, string][])),
    [t('l_attack'), num(p.a ?? 0), HUE.attack],
    [t('l_c2'), num(p.c2 ?? 0), HUE.c2],
    [t('l_phish'), num(p.ph ?? 0), HUE.phish],
    [t('l_vuln'), num(p.vx ?? 0), HUE.kev],
    ...(quiet(cc) ? [] : ([[t('l_ot'), num(p.ot30 ?? 0), HUE.ot]] as [string, string, string][])),
    ...recent(cc),
  );
};
/** The latest record about a country: what, when, from whom, and what it is worth. */
function recent(cc: string): Parameters<typeof showTip>[2][] {
  const e = E.find((x) => x.cc === cc && (x.type === 'ransom' || x.type === 'incident'));
  return e
    ? [
        t('ml_last', { k: t(`e_${e.type}`).toLowerCase(), d: ago(e.pub) }),
        [worth(e), e.src === 'rpress' ? t('ml_press') : t('ml_crew', { g: groupName(e.g!) })],
        [t('ml_go'), ''],
      ]
    : [];
}
// ── the same figures as a list, for whoever does not see the map or prefers to read ──
const aslist = $<HTMLDetailsElement>('#aslist')!;
function table() {
  if (!aslist.open || !S) return;
  const w = S.windows[st.win].cc,
    cols = [
      ['ml_claims', (c: string) => w[c]?.rw, HUE.ransom],
      ['l_press', (c: string) => w[c]?.inc, HUE.incident],
      ['ml_mach', (c: string) => S!.countries[c]?.a, HUE.attack],
      ['l_c2', (c: string) => S!.countries[c]?.c2, HUE.c2],
      ['l_phish', (c: string) => S!.countries[c]?.ph, HUE.phish],
    ] as const,
    rows = Object.keys(S.countries)
      .map((c) => [c, ...cols.map(([, f]) => f(c) ?? 0)] as [string, ...number[]])
      .filter((r) => r.slice(1).some(Boolean))
      .sort((a, b) => b[1] - a[1] || b[2] - a[2] || b[3] - a[3] || place(a[0]).localeCompare(place(b[0]), lang));
  fill(
    $('.tb', aslist)!,
    h(
      'table',
      null,
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, t('f_country')),
          ...cols.map(([k]) => h('th', { scope: 'col', class: 'r' }, t(k))),
        ),
      ),
      h(
        'tbody',
        null,
        rows.map(([c, ...n]) =>
          h(
            'tr',
            null,
            h(
              'th',
              { scope: 'row' },
              h('button', { type: 'button', class: 'link', on: { click: () => R && SE && pick(c) } }, place(c)),
            ),
            ...n.map((x) => h('td', { class: 'r' }, x ? num(x) : '–')),
          ),
        ),
      ),
    ),
  );
}
aslist.addEventListener('toggle', table);
// ── controls ──
/** The chosen period, written under each layer it applies to. */
function period(w: Win) {
  st.period(w);
  document
    .querySelectorAll<HTMLElement>('[data-win]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.win === w)));
  const say = (id: string, s: string) => ($(`[data-sub="${id}"]`)!.textContent = s);
  say('ransom', t('l_ransom_w', { p: t(SPAN[w]) }));
  say('press', t('l_press_w', { p: t(SPAN[w]) }));
  say(
    'attack',
    `${t('l_attack_w', { p: t(w === 'h1' ? 'p_h1' : 'p_1') })}${w === 'd7' || w === 'd30' ? ` (${t('l_keep')})` : ''}`,
  );
  volley.reset();
  table();
  if (S && !st.picked) list();
}
document
  .querySelectorAll<HTMLElement>('[data-win]')
  .forEach((b) => b.addEventListener('click', () => period(b.dataset.win as Win)));
const where = (dz: boolean) =>
  document
    .querySelectorAll<HTMLElement>('[data-go]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.go === (dz ? 'dz' : 'world'))));
document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.go === 'dz') return S && SE && R && pick('DZ');
    pick(null);
    if (b.dataset.go === 'maghreb') st.go(31, 3, 2.6);
    else st.world();
    document.querySelectorAll<HTMLElement>('[data-go]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }),
);
function layer(li: HTMLElement) {
  const box = $<HTMLInputElement>('input', li)!,
    id = box.value as LayerId;
  st.on[id] = box.checked;
  box.addEventListener('change', () => {
    st.toggle(id, box.checked);
    volley.reset();
  });
  $('.info', li)!.addEventListener('click', () =>
    dialog(t(`l_${id}`), h('p', null, id === 'flow' ? t('l_flow_on') : t(`l_${id}_i`))),
  );
}
document.querySelectorAll<HTMLElement>('.layers li').forEach(layer);
document
  .querySelectorAll<HTMLElement>('[data-z]')
  .forEach((b) => b.addEventListener('click', () => st.zoom(Number(b.dataset.z))));
$('#home')!.addEventListener('click', () => {
  pick(null);
  st.world();
});
const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
$('#spin')!.addEventListener('click', (e) => press(e.currentTarget as HTMLElement, (st.spin = !st.spin)));
press($('#spin')!, st.spin);
function shape(flat: boolean) {
  press($('#shape')!, !flat);
  $('#spin')!.hidden = flat;
}
shape(st.isFlat);
$('#shape')!.addEventListener('click', () => {
  const flat = !st.isFlat;
  st.shape(flat);
  shape(flat);
  prefer('view', flat ? 'flat' : 'globe');
});
$('#photo')!.addEventListener('click', (e) => {
  st.globe.mono = st.globe.mono ? 0 : 1;
  press(e.currentTarget as HTMLElement, !st.globe.mono);
  st.touch();
});

// ── replay of the year ──
const scrub = $<HTMLInputElement>('#scrub')!,
  cv = $<HTMLCanvasElement>('#bars')!,
  day = $('#day')!,
  play = $('#play')!;
let playing = false,
  sound = false,
  audio: AudioContext | null = null,
  lastStep = 0;
function drawBars() {
  if (!SE) return;
  const w = cv.clientWidth,
    H = cv.clientHeight,
    k = Math.min(2, devicePixelRatio),
    x = cv.getContext('2d')!,
    m = Math.max(...SE.ransom),
    at = Number(scrub.value),
    step = w / SE.ransom.length;
  if (!w) return;
  cv.width = w * k;
  cv.height = H * k;
  x.scale(k, k);
  SE.ransom.forEach((v, i) => {
    x.fillStyle = i <= at ? '#e5484d' : '#e5484d55';
    const b = (v / m) * (H - 3);
    x.fillRect(i * step, H - b, Math.max(0.8, step - 0.7), b);
  });
  x.fillStyle = '#eff2f0';
  x.fillRect(Math.min(w - 2, at * step), 0, 2, H);
}
/** One soft note per day: the busier the day, the higher the note. Nothing plays unless asked. */
function note(k: number) {
  if (!sound) return;
  audio ??= new AudioContext();
  const o = audio.createOscillator(),
    g = audio.createGain(),
    n = audio.currentTime;
  o.type = 'sine';
  o.frequency.value = 160 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24][Math.min(10, Math.round(k * 10))] / 12);
  g.gain.setValueAtTime(0, n);
  g.gain.linearRampToValueAtTime(0.05 + 0.08 * k, n + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, n + 0.5);
  o.connect(g).connect(audio.destination);
  o.start(n);
  o.stop(n + 0.52);
}
function seek(i: number, live = false) {
  scrub.value = String(i);
  st.replay(SE, live ? null : i);
  document.body.classList.toggle('past', !live);
  const d = SE.days[i];
  day.textContent = live
    ? t('replay_s')
    : t('replay_day', { d: `${dayShort(d)} ${d.slice(0, 4)}`, n: num(SE.ransom[i]) });
  scrub.setAttribute('aria-valuetext', day.textContent);
  drawBars();
}
function run(on: boolean) {
  playing = on;
  press(play, on);
  play.querySelector('span')!.textContent = on ? t('pause') : t('replay');
  play.querySelector('path')!.setAttribute('d', on ? 'M4 2.500h3v11H4zM9.500 2.500h3v11h-3z' : 'M4 2.500v11l9-5.500z');
}
play.addEventListener('click', () => {
  if (!SE) return;
  if (!playing && Number(scrub.value) >= SE.days.length - 1) {
    pick(null);
    st.world();
    seek(0);
  }
  run(!playing);
});
scrub.addEventListener(
  'input',
  () => SE && (run(false), seek(Number(scrub.value), Number(scrub.value) >= SE.days.length - 1)),
);
$('#snd')!.addEventListener('click', (e) => {
  press(e.currentTarget as HTMLElement, (sound = !sound));
  if (sound) note(0.5);
});
st.onframe = (now) => {
  volley.step(now);
  if (!playing || now - lastStep < (calm ? 260 : 105)) return;
  lastStep = now;
  const i = Number(scrub.value) + 1;
  if (i >= SE.days.length) {
    run(false);
    return seek(SE.days.length - 1, true);
  }
  seek(i);
  const top = Object.entries(SE.geo[SE.days[i]] ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  top.forEach(([cc]) => st.ping(cc));
  note(SE.ransom[i] / Math.max(...SE.ransom));
};
resized(cv, drawBars);

// ── the briefing ──
type Step = { text: string; go: () => void; href: string };
const talk = $('#talk')!;
let steps: Step[] = [],
  at = 0,
  timer = 0,
  voice = false;
function script(groups: Group[]): Step[] {
  const k = S.kpi,
    l: Step[] = [],
    fly =
      (cc: string, z = 1.8) =>
      () => {
        const c = spot.get(cc);
        if (c) {
          st.go(c.lat, c.lon, z);
          st.ping(cc);
        }
      },
    best = (f: 'c2') => Object.entries(S.countries).sort((a, b) => (b[1][f] ?? 0) - (a[1][f] ?? 0))[0];
  if (k.obs24 && Date.now() - Date.parse(k.obsSince!) > 20 * 36e5)
    l.push({
      text: t('b_1', { n: num(k.obs24), l: t(`lv_${S.level ?? 'green'}`).toLowerCase() }),
      go: () => st.world(),
      href: path(lang, 'analytics'),
    });
  if (S.top30[0])
    l.push({
      text: t('b_2', { c: place(S.top30[0][0]), n: num(S.top30[0][1]), m: num(k.claims30) }),
      go: fly(S.top30[0][0]),
      href: path(lang, 'ransomware'),
    });
  const g = groups[0];
  if (g?.cc[0])
    l.push({
      text: t('b_3', { g: groupName(g.g), n: num(g.n30), c: place(g.cc[0][0]) }),
      go: fly(g.cc[0][0] === S.top30[0]?.[0] && g.cc[1] ? g.cc[1][0] : g.cc[0][0], 1.5),
      href: path(lang, 'ransomware'),
    });
  const p = E.find((e) => e.type === 'incident' && e.cc && e.who);
  if (p)
    l.push({
      text: t('b_4', { d: ago(p.at), w: p.who!, c: place(p.cc!) }),
      go: fly(p.cc!, 2.6),
      href: path(lang, 'incidents'),
    });
  const v = E.find((e) => e.type === 'kev');
  if (v)
    l.push({
      text: t('b_5', { v: v.title!.replace(' · ', ', '), d: ago(v.pub) }),
      go: () => st.world(),
      href: path(lang, 'vulns'),
    });
  const c = best('c2');
  if (c?.[1].c2)
    l.push({
      text: t('b_6', { c: place(c[0]), n: num(c[1].c2!), m: num(k.c2) }),
      go: fly(c[0]),
      href: path(lang, 'ioc'),
    });
  return l;
}
const hush = () => {
  clearTimeout(timer);
  if ('speechSynthesis' in window) speechSynthesis.cancel();
};
function end() {
  hush();
  talk.hidden = true;
  document.body.classList.remove('talking');
  $('#brief')!.focus({ preventScroll: true });
}
function tell(i: number) {
  hush();
  if (i >= steps.length) return end();
  at = Math.max(0, i);
  const s = steps[at];
  s.go();
  const b = (label: string, f: () => void, x: Record<string, unknown> = {}) =>
    h('button', { type: 'button', class: 'mini', on: { click: f }, ...x }, label);
  fill(
    talk,
    h('p', { class: 'n' }, `${at + 1} / ${steps.length}`),
    h('p', { class: 'say' }, s.text),
    h('div', { class: 'bar' }, h('i', { style: { 'animation-duration': `${hold(s)}ms` } })),
    h(
      'div',
      { class: 'btns' },
      b(t('brief_prev'), () => tell(at - 1), { disabled: at === 0 }),
      b(t('brief_next'), () => tell(at + 1)),
      b(
        t('brief_voice'),
        () => {
          voice = !voice;
          tell(at);
        },
        { 'aria-pressed': String(voice), hidden: !('speechSynthesis' in window) },
      ),
      h('a', { href: s.href }, t('details')),
      b(t('close'), end),
    ),
  );
  const next = () => (timer = window.setTimeout(() => tell(at + 1), 500));
  if (voice) {
    const u = new SpeechSynthesisUtterance(s.text);
    u.lang = LOCALE[lang];
    u.onend = next;
    speechSynthesis.speak(u);
  } else timer = window.setTimeout(() => tell(at + 1), hold(s));
}
const hold = (s: Step) => 2600 + s.text.length * 48;
$('#brief')!.addEventListener('click', async () => {
  if (!S || !R) return;
  if (SE) {
    run(false);
    seek(SE.days.length - 1, true);
  }
  pick(null);
  steps = script(R.groups);
  talk.hidden = false;
  document.body.classList.add('talking');
  tell(0);
});
addEventListener('keydown', (e) => e.key === 'Escape' && !talk.hidden && end());

// ── start ──
async function start() {
  try {
    [S, { events: E }] = await Promise.all([load<Summary>('summary.json'), load<{ events: Ev[] }>('events.json')]);
  } catch {
    return fill(
      stream,
      h(
        'li',
        { class: 'wait' },
        t('failed'),
        h('button', { type: 'button', class: 'mini', on: { click: start } }, t('retry')),
      ),
    );
  }
  figures(S);
  st.data(S);
  period(st.win);
  [SE, R, { places: P }] = await Promise.all([
    load<Series>('series.json'),
    load<Ransom>('ransomware.json'),
    load<{ places: Record<string, Spotlight> }>('places.json'),
  ]);
  scrub.max = String(SE.days.length - 1);
  scrub.value = scrub.max;
  drawBars();
  void desk($('#desk')!, S, E, detail);
  papers = (await load<{ list: Period[] }>('reports.json').catch(() => ({ list: [] }))).list;
  board(S, R, papers);
  const ask = new URLSearchParams(location.search).get('c');
  if (ask && spot.has(ask)) pick(ask);
}
void start();
watch<Summary>('summary.json', async (s) => {
  const before = new Set(E.map((e) => e.id));
  S = s;
  E = (await load<{ events: Ev[] }>('events.json', { fresh: true })).events;
  figures(S);
  st.data(S);
  volley.reset();
  if (!st.picked) list();
  void desk($('#desk')!, S, E, detail);
  if (R) board(S, R, papers);
  for (const e of E.filter((x) => !before.has(x.id) && x.cc).slice(0, 12))
    st.ping(e.cc!, e.type === 'incident' ? 'incident' : 'ransom');
});
