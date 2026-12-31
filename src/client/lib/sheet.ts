/**
 * The same report as one web page that opens without a connection: no script, no picture fetched, and a policy inside the
 * file that forbids both. Everything that comes from outside goes through `x()`.
 */
import { x, type Deck, type Slide } from './pptx.ts';

const CSS = `:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#020805;color:#edf2ee;font:16px/1.55 system-ui,sans-serif}
main{max-width:1040px;margin:auto;padding:40px 22px 60px}h1{font-size:34px;line-height:1.15;margin:6px 0 12px}h2{font-size:22px;margin:44px 0 6px;color:#4fe0a0}
.k{font-weight:700;letter-spacing:.08em;color:#2fd08a}.n{color:#bac9bf;font-size:14px;margin:0 0 14px}.f{height:4px;width:120px;margin:18px 0;background:linear-gradient(90deg,#0a8a50 33.3%,#fff 33.3% 66.6%,#d21034 66.6%)}
.t{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}.t div{padding:16px;border:1px solid #17432f;border-top:4px solid var(--c);border-radius:10px;background:#051a11}.t b{display:block;font-size:34px;line-height:1.2}.t small,.t span{color:#bac9bf}
.w{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:start;vertical-align:top;padding:8px 10px;border-bottom:1px solid #17432f}th{color:#bac9bf}a{color:#4fe0a0;overflow-wrap:anywhere}
.b td:nth-child(2){width:55%;vertical-align:middle}.b i{display:block;height:14px;border-radius:0 4px 4px 0;background:var(--c);min-width:2px}.b td:last-child{text-align:end;font-weight:700}li{margin:6px 0}footer{margin-top:50px;color:#bac9bf;font-size:13px}
@media print{:root{color-scheme:light}body{background:#fff;color:#111}h2,a,.k{color:#006233}.t div{background:#f1f6f3}.n,.t small,.t span,th,footer{color:#444}h2{break-after:avoid}tr,.t div{break-inside:avoid}.b i{print-color-adjust:exact;-webkit-print-color-adjust:exact}}`;
const color = (c: string) => (/^#[\da-f]{3,8}$/i.test(c) ? c : '#2fd08a');
const link = (s: string, u?: string | null) =>
  u && /^https?:\/\//.test(u) ? `<a href="${x(u)}" rel="noopener noreferrer nofollow">${x(s)}</a>` : x(s);
function part(s: Slide, lang: string) {
  const top = `<h2>${x(s.title)}</h2>${s.note ? `<p class="n">${x(s.note)}</p>` : ''}`;
  if ('points' in s) return `${top}<ul>${s.points.map((p) => `<li>${x(p)}</li>`).join('')}</ul>`;
  if ('tiles' in s)
    return `${top}<div class="t">${s.tiles.map(([l, v, y, c]) => `<div style="--c:${color(c)}"><span>${x(l)}</span><b>${x(v)}</b>${y ? `<small>${x(y)}</small>` : ''}</div>`).join('')}</div>`;
  if ('bars' in s) {
    const max = Math.max(...s.bars.map((b) => b[1]), 1);
    return `${top}<div class="w"><table class="b" style="--c:${color(s.color)}"><tbody>${s.bars.map(([n, v]) => `<tr><td>${x(n)}</td><td><i style="width:${((v / max) * 100).toFixed(1)}%"></i></td><td>${v.toLocaleString(lang)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  return `${top}<div class="w"><table><thead><tr>${s.head.map((t) => `<th scope="col">${x(t)}</th>`).join('')}</tr></thead><tbody>${s.rows.map((r) => `<tr>${r.cells.map((t, i) => `<td>${i ? x(t) : link(t, r.url)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export const sheet = (d: Deck, note = '') =>
  `<!doctype html>
<html lang="${x(d.lang)}"${d.lang.startsWith('ar') ? ' dir="rtl"' : ''}>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${x(d.title)}</title>
<style>${CSS}</style>
</head>
<body>
<main>
<p class="k">TELLURION</p>
<h1>${x(d.title)}</h1>
<p class="n">${x(d.sub)}</p>
<div class="f"></div>
${d.slides.map((s) => part(s, d.lang)).join('\n')}
<footer>${x(d.foot)}${note ? `<br>${x(note)}` : ''}</footer>
</main>
</body>
</html>
`;
