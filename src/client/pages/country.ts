import { follow } from '../lib/shelf';
import { path } from '../../i18n';
import { file } from '../country';
import { load, type Ev, type Ransom, type Series, type Spotlight, type Summary } from '../lib/data';
import { $, h } from '../lib/dom';
import { detail } from '../lib/events';
import { timeline } from '../scenes';
import { ago, lang, t, place, quiet } from '../lib/fmt';
export default async function (app: HTMLElement) {
  const [S, { events: E }, SE, R, { places }] = await Promise.all([
      load<Summary>('summary.json'),
      load<{ events: Ev[] }>('events.json'),
      load<Series>('series.json'),
      load<Ransom>('ransomware.json'),
      load<{ places: Record<string, Spotlight> }>('places.json'),
    ]),
    cc = app.dataset.cc!;
  $('#stamp')!.textContent = t('updated', { t: ago(S.at) });
  const el = file(cc, { S, E, SE, R, P: places[cc] }, { close: () => {}, open: detail });
  el.querySelector('.head')?.remove();
  el.querySelector('.go')?.remove();
  app.replaceChildren(
    el,
    h(
      'p',
      { class: 'more sec' },
      follow('cc', cc, place(cc)),
      h('a', { class: 'btn', href: `${path(lang)}?c=${cc}` }, t('c_on')),
      quiet(cc) ? null : h('a', { class: 'btn', href: `${path(lang, 'ransomware')}?p=365&c=${cc}` }, t('r_victims')),
      h('a', { class: 'btn', href: `${path(lang, 'ips')}?c=${cc}` }, t('ips')),
    ),
  );
  // Nothing to draw where attacks are not published.
  if (!quiet(cc))
    void timeline(
      E.filter((e) => e.cc === cc),
      detail,
      true,
    );
}
