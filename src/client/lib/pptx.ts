/**
 * A PowerPoint file (.pptx) written in the page: a ZIP of XML files, with text, tables and bars made of real shapes that stay
 * editable. No library, nothing sent anywhere. Everything that comes from outside goes through `x()`.
 */
export type Slide = { title: string; note?: string } & (
  | { points: string[] }
  | { tiles: [label: string, value: string, sub: string | null, color: string][] }
  | { bars: [name: string, value: number][]; color: string }
  | { head: string[]; wide: number[]; rows: { cells: string[]; url?: string | null }[] }
);
export interface Deck {
  title: string;
  sub: string;
  foot: string;
  lang: string;
  slides: Slide[];
}
const EMU = 12700,
  W = 960,
  H = 540;
/** Text fit for XML: the five signs, and none of the control characters that XML forbids. */
export const x = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const e = (n: number) => Math.round(n * EMU);

// ── zip, without compression ──────────────────────────────────────────────
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function zip(files: [name: string, text: string][], kind = 'presentationml.presentation') {
  const enc = new TextEncoder(),
    out: Uint8Array[] = [],
    dir: Uint8Array[] = [];
  let at = 0;
  const words = (...l: [n: number, size: 2 | 4][]) => {
    const b = new Uint8Array(l.reduce((a, [, s]) => a + s, 0)),
      v = new DataView(b.buffer);
    let i = 0;
    for (const [n, s] of l) (s === 2 ? v.setUint16(i, n, true) : v.setUint32(i, n, true), (i += s));
    return b;
  };
  const push = (l: Uint8Array[], ...b: Uint8Array[]) => l.push(...b);
  for (const [name, text] of files) {
    const n = enc.encode(name),
      d = enc.encode(text),
      c = crc(d),
      // 0x21: the first of January 1980, the oldest date a ZIP can hold.
      both: [number, 2 | 4][] = [
        [20, 2],
        [0x800, 2],
        [0, 2],
        [0, 2],
        [0x21, 2],
        [c, 4],
        [d.length, 4],
        [d.length, 4],
        [n.length, 2],
        [0, 2],
      ],
      h = words([0x04034b50, 4], ...both);
    push(out, h, n, d);
    push(dir, words([0x02014b50, 4], [20, 2], ...both, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), n);
    at += h.length + n.length + d.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0);
  return new Blob(
    [
      ...out,
      ...dir,
      words([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]),
    ] as BlobPart[],
    { type: `application/vnd.openxmlformats-officedocument.${kind}` },
  );
}

// ── shapes ────────────────────────────────────────────────────────────────
export const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  NS =
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"',
  REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  EMPTY =
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>',
  INK = 'EDF2EE',
  SOFT = 'BAC9BF',
  GREEN = '2FD08A';
const fill = (c: string) => `<a:solidFill><a:srgbClr val="${c.replace('#', '').toUpperCase()}"/></a:solidFill>`;
type Style = { size?: number; color?: string; bold?: boolean; link?: string };
function draw(lang: string) {
  /** In Arabic the whole slide is laid out from the right. */
  const rtl = lang.startsWith('ar');
  let id = 1;
  const links: string[] = [];
  const run = (s: string, { size = 16, color = INK, bold, link }: Style = {}) => {
    let click = '';
    if (link && /^https?:\/\//.test(link)) {
      links.push(link);
      click = `<a:hlinkClick r:id="rId${links.length + 1}"/>`;
    }
    return `<a:r><a:rPr lang="${lang}" sz="${size * 100}"${bold ? ' b="1"' : ''} dirty="0">${fill(color)}${click}</a:rPr><a:t>${x(s)}</a:t></a:r>`;
  };
  const box = (X: number, Y: number, w: number, h: number) =>
    `<a:xfrm><a:off x="${e(rtl ? W - X - w : X)}" y="${e(Y)}"/><a:ext cx="${e(w)}" cy="${e(h)}"/></a:xfrm>`;
  const shape = (X: number, Y: number, w: number, h: number, color: string) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="Shape ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${box(X, Y, w, h)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fill(color)}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
  const text = (
    X: number,
    Y: number,
    w: number,
    h: number,
    paras: string[],
    { right = false, middle = false, gap = 0, place = '' } = {},
  ) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${++id}" name="${place ? 'Title' : 'Text'} ${id}"/><p:cNvSpPr${place ? '' : ' txBox="1"'}/><p:nvPr>${place}</p:nvPr></p:nvSpPr><p:spPr>${box(X, Y, w, h)}${place ? '' : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>'}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${middle ? 'ctr' : 't'}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paras
      .map(
        (t) =>
          `<a:p><a:pPr${right !== rtl ? ' algn="r"' : ''}${rtl ? ' rtl="1"' : ''}><a:spcAft><a:spcPts val="${gap * 100}"/></a:spcAft></a:pPr>${t}</a:p>`,
      )
      .join('')}</p:txBody></p:sp>`;
  const grid = (head: string[], wide: number[], rows: { cells: string[]; url?: string | null }[]) => {
    const all = wide.reduce((a, b) => a + b, 0),
      ws = wide.map((w) => (w / all) * 864),
      h = 27;
    const td = (t: string, back: string) =>
      `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p>${rtl ? '<a:pPr algn="r" rtl="1"/>' : ''}${t}</a:p></a:txBody><a:tcPr marL="72000" marR="72000" marT="36000" marB="36000" anchor="ctr">${['L', 'R', 'T', 'B'].map((k) => `<a:ln${k} w="6350">${fill('17432F')}</a:ln${k}>`).join('')}${fill(back)}</a:tcPr></a:tc>`;
    // About five points and a half per letter at this size: a longer text would push the table off the slide.
    const fit = (s: string, i: number) => cut(s, Math.floor((ws[i] - 11) / 5.6));
    return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${++id}" name="Table ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${e(48)}" y="${e(118)}"/><a:ext cx="${e(864)}" cy="${e(h * (rows.length + 1))}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr${rtl ? ' rtl="1"' : ''} firstRow="1"/><a:tblGrid>${ws.map((w) => `<a:gridCol w="${e(w)}"/>`).join('')}</a:tblGrid><a:tr h="${e(h)}">${head.map((t, i) => td(run(fit(t, i), { size: 11, bold: true }), '0A3323')).join('')}</a:tr>${rows
      .map(
        (r, n) =>
          `<a:tr h="${e(h)}">${r.cells.map((t, i) => td(run(fit(t, i), { size: 11, link: i === 0 ? (r.url ?? undefined) : undefined }), n % 2 ? '04130C' : '051A11')).join('')}</a:tr>`,
      )
      .join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
  };
  return { run, shape, text, grid, links, rtl };
}
const TITLE = '<p:ph type="title"/>',
  ROWS = 13;
function page(s: Slide, d: Deck, n: number, of: number) {
  const g = draw(d.lang);
  let body = '';
  if ('points' in s)
    body = g.text(
      48,
      124,
      864,
      356,
      s.points.map((t) => g.run(t, { size: s.points.length > 6 ? 14 : 17 })),
      { gap: 11 },
    );
  else if ('tiles' in s) {
    const w = (864 - 16 * (s.tiles.length - 1)) / s.tiles.length;
    body = s.tiles
      .map(([label, value, sub, color], i) => {
        const X = 48 + i * (w + 16);
        return (
          g.shape(X, 150, w, 190, '051A11') +
          g.shape(X, 150, w, 4, color) +
          g.text(X + 14, 168, w - 28, 44, [g.run(label, { size: 13, color: SOFT })]) +
          g.text(X + 14, 218, w - 28, 60, [g.run(value, { size: 40, bold: true })]) +
          (sub ? g.text(X + 14, 288, w - 28, 40, [g.run(sub, { size: 12, color: SOFT })]) : '')
        );
      })
      .join('');
  } else if ('bars' in s) {
    const top = Math.max(...s.bars.map((b) => b[1]), 1),
      h = Math.min(34, 350 / s.bars.length);
    body = s.bars
      .map(([name, v], i) => {
        const Y = 126 + i * h;
        return (
          g.text(48, Y, 270, h - 6, [g.run(cut(name, 40), { size: 13 })], { middle: true }) +
          g.shape(330, Y + 2, Math.max(2, (v / top) * 510), h - 10, s.color) +
          g.text(846, Y, 66, h - 6, [g.run(v.toLocaleString(d.lang), { size: 13, bold: true })], {
            right: true,
            middle: true,
          })
        );
      })
      .join('');
  } else body = g.grid(s.head, s.wide, s.rows);
  return {
    links: g.links,
    xml: wrap(
      g.text(48, 34, 864, 40, [g.run(s.title, { size: 26, bold: true })], { middle: true, place: TITLE }) +
        flag(g, 48, 80) +
        (s.note ? g.text(48, 91, 864, 22, [g.run(s.note, { size: 11, color: SOFT })]) : '') +
        body +
        g.text(48, 508, 700, 16, [g.run(d.foot, { size: 10, color: SOFT })]) +
        g.text(812, 508, 100, 16, [g.run(`${n} / ${of}`, { size: 10, color: SOFT })], { right: true }),
    ),
  };
}
/** Green stays on the left, as on the flag, whatever the direction of the text. */
const flag = ({ shape, rtl }: ReturnType<typeof draw>, X: number, Y: number) =>
  (rtl ? ['#D21034', '#FFFFFF', '#0A8A50'] : ['#0A8A50', '#FFFFFF', '#D21034'])
    .map((c, i) => shape(X + i * 30, Y, 30, 3, c))
    .join('');
const wrap = (l: string) =>
  `${HEAD}<p:sld ${NS}><p:cSld><p:spTree>${EMPTY}${l}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
export const rels = (l: [type: string, target: string, out?: boolean][]) =>
  `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l
    .map(
      ([t, u, out], i) =>
        `<Relationship Id="rId${i + 1}" Type="${t.includes('/') ? t : `${REL}/${t}`}" Target="${x(u)}"${out ? ' TargetMode="External"' : ''}/>`,
    )
    .join('')}</Relationships>`;

export function pptx(d: Deck) {
  // A long table goes on over several slides, three at most: the whole list is in the CSV file.
  const slides = d.slides.flatMap((s) =>
    'rows' in s && s.rows.length > ROWS
      ? Array.from({ length: Math.min(3, Math.ceil(s.rows.length / ROWS)) }, (_, i) => ({
          ...s,
          title: i ? `${s.title} (${i + 1})` : s.title,
          rows: s.rows.slice(i * ROWS, (i + 1) * ROWS),
        }))
      : [s],
  );
  const g = draw(d.lang),
    of = slides.length + 1,
    cover = wrap(
      g.shape(0, 0, W, 6, '#0A8A50') +
        g.text(72, 150, 800, 26, [g.run('TELLURION', { size: 16, bold: true, color: GREEN })]) +
        g.text(72, 184, 816, 120, [g.run(d.title, { size: 36, bold: true })], { place: TITLE }) +
        flag(g, 72, 318) +
        g.text(72, 336, 816, 60, [g.run(d.sub, { size: 15, color: SOFT })]) +
        g.text(72, 490, 816, 18, [g.run(d.foot, { size: 11, color: SOFT })]),
    ),
    all = [{ xml: cover, links: [] as string[] }, ...slides.map((s, i) => page(s, d, i + 2, of))];
  const type = (part: string, t: string) =>
    `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`;
  const font = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>',
    sc = (n: string, c: string) => `<a:${n}><a:srgbClr val="${c}"/></a:${n}>`,
    ln = '<a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>',
    solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>',
    fx = '<a:effectStyle><a:effectLst/></a:effectStyle>',
    level = (n: number) => `<a:lvl${n}pPr><a:defRPr sz="1800">${fill(INK)}</a:defRPr></a:lvl${n}pPr>`,
    levels = Array.from({ length: 9 }, (_, i) => level(i + 1)).join('');
  return zip([
    [
      '[Content_Types].xml',
      `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('ppt/presentation.xml', 'presentationml.presentation.main')}${type('ppt/slideMasters/slideMaster1.xml', 'presentationml.slideMaster')}${type('ppt/slideLayouts/slideLayout1.xml', 'presentationml.slideLayout')}${type('ppt/theme/theme1.xml', 'theme')}${all.map((_, i) => type(`ppt/slides/slide${i + 1}.xml`, 'presentationml.slide')).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
    ],
    [
      '_rels/.rels',
      rels([
        ['officeDocument', 'ppt/presentation.xml'],
        ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'],
      ]),
    ],
    [
      'docProps/core.xml',
      `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(d.title)}</dc:title><dc:creator>Tellurion</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
    ],
    [
      'ppt/presentation.xml',
      `${HEAD}<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${all.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${e(W)}" cy="${e(H)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
    ],
    [
      'ppt/_rels/presentation.xml.rels',
      rels([
        ['slideMaster', 'slideMasters/slideMaster1.xml'],
        ['theme', 'theme/theme1.xml'],
        ...all.map((_, i) => ['slide', `slides/slide${i + 1}.xml`] as [string, string]),
      ]),
    ],
    [
      'ppt/slideMasters/slideMaster1.xml',
      `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr>${fill('020805')}<a:effectLst/></p:bgPr></p:bg><p:spTree>${EMPTY}</p:spTree></p:cSld><p:clrMap bg1="dk1" tx1="lt1" bg2="dk2" tx2="lt2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${level(1)}</p:titleStyle><p:bodyStyle>${levels}</p:bodyStyle><p:otherStyle>${levels}</p:otherStyle></p:txStyles></p:sldMaster>`,
    ],
    [
      'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      rels([
        ['slideLayout', '../slideLayouts/slideLayout1.xml'],
        ['theme', '../theme/theme1.xml'],
      ]),
    ],
    [
      'ppt/slideLayouts/slideLayout1.xml',
      `${HEAD}<p:sldLayout ${NS} type="titleOnly" preserve="1"><p:cSld name="Tellurion"><p:spTree>${EMPTY}<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${TITLE}</p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${e(48)}" y="${e(34)}"/><a:ext cx="${e(864)}" cy="${e(40)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="${d.lang}"/></a:p></p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
    ],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([['slideMaster', '../slideMasters/slideMaster1.xml']])],
    [
      'ppt/theme/theme1.xml',
      `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Tellurion"><a:themeElements><a:clrScheme name="Tellurion">${sc('dk1', '020805')}${sc('lt1', INK)}${sc('dk2', '051A11')}${sc('lt2', SOFT)}${sc('accent1', GREEN)}${sc('accent2', 'FF4F5A')}${sc('accent3', 'E3B341')}${sc('accent4', '8B6CF0')}${sc('accent5', 'F0862A')}${sc('accent6', 'D6409F')}${sc('hlink', '4FE0A0')}${sc('folHlink', '4FE0A0')}</a:clrScheme><a:fontScheme name="Tellurion"><a:majorFont>${font}</a:majorFont><a:minorFont>${font}</a:minorFont></a:fontScheme><a:fmtScheme name="Tellurion"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${ln.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${fx.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
    ],
    ...all.flatMap((s, i): [string, string][] => [
      [`ppt/slides/slide${i + 1}.xml`, s.xml],
      [
        `ppt/slides/_rels/slide${i + 1}.xml.rels`,
        rels([
          ['slideLayout', '../slideLayouts/slideLayout1.xml'],
          ...s.links.map((u) => ['hyperlink', u, true] as [string, string, boolean]),
        ]),
      ],
    ]),
  ]);
}
