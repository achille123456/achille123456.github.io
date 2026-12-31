/**
 * A Word file (.docx) written in the page, from the same content as the slides: headings, lists, tables with their links,
 * and bars. No library, nothing sent anywhere. Everything that comes from outside goes through `x()`.
 */
import { HEAD, rels, x, zip, type Deck, type Slide } from './pptx.ts';

const NS =
    'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
  // A4 with margins of two centimetres, in twentieths of a point.
  WIDE = 9638,
  GREEN = '006233',
  RED = 'D21034',
  SOFT = '52635A',
  /** The whole list is in the CSV file. */
  ROWS = 60;
/** Letters written from right to left: the word processor must be told so. */
const ARABIC = /[\u0600-\u06ff]/;
const size = (n: number) => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`;
const shade = (c: string) =>
  `<w:shd w:val="clear" w:color="auto" w:fill="${/^#?[\da-f]{6}$/i.test(c) ? c.replace('#', '').toUpperCase() : '2FD08A'}"/>`;
const run = (s: string, o: { bold?: boolean; color?: string; size?: number } = {}) =>
  `<w:r><w:rPr>${o.bold ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.size ? size(o.size * 2) : ''}${ARABIC.test(s) ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${x(s)}</w:t></w:r>`;
const para = (inner: string, style = '', more = '') =>
  `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${more}</w:pPr>${inner}</w:p>`;
const line = (c: string) => `w:val="single" w:sz="4" w:space="0" w:color="${c}"`;

export function docx(d: Deck) {
  const links: string[] = [],
    rtl = d.lang.startsWith('ar');
  const link = (s: string, url?: string | null) => {
    if (!url || !/^https?:\/\//.test(url)) return run(s, { size: 9 });
    links.push(url);
    return `<w:hyperlink r:id="rId${links.length + 3}"><w:r><w:rPr><w:color w:val="${GREEN}"/><w:sz w:val="18"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${x(s)}</w:t></w:r></w:hyperlink>`;
  };
  const table = (wide: number[], rows: string[][], head: boolean, back?: (r: number, c: number) => string) => {
    const all = wide.reduce((a, b) => a + b, 0),
      ws = wide.map((n) => Math.round((n / all) * WIDE));
    return `<w:tbl><w:tblPr>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${WIDE}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => `<w:${k} ${line('C9D6CE')}/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map((n) => `<w:gridCol w:w="${n}"/>`).join('')}</w:tblGrid>${rows
      .map(
        (r, i) =>
          `<w:tr><w:trPr><w:cantSplit/>${head && !i ? '<w:tblHeader/>' : ''}</w:trPr>${r.map((c, j) => `<w:tc><w:tcPr><w:tcW w:w="${ws[j]}" w:type="dxa"/>${back?.(i, j) ?? ''}</w:tcPr>${c}</w:tc>`).join('')}</w:tr>`,
      )
      .join('')}</w:tbl>${para('')}`;
  };
  const cell = (s: string, bold = false) => para(run(s, { size: 9, bold }), 'Cell');
  const part = (s: Slide) => {
    const top =
      para(run(s.title), 'Heading1') + (s.note ? para(run(s.note, { color: SOFT, size: 9 }), '', '<w:keepNext/>') : '');
    if ('points' in s)
      return (
        top +
        s.points.map((p) => para(run(p), '', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')).join('')
      );
    if ('tiles' in s)
      return (
        top +
        table(
          s.tiles.map(() => 1),
          [
            s.tiles.map(
              ([label, value, sub]) =>
                para(run(label, { size: 9, color: SOFT }), 'Cell') +
                para(run(value, { size: 20, bold: true }), 'Cell') +
                para(run(sub ?? '', { size: 8, color: SOFT }), 'Cell'),
            ),
          ],
          false,
          () => shade('F1F6F3'),
        )
      );
    if ('bars' in s) {
      const max = Math.max(...s.bars.map((b) => b[1]), 1),
        all = WIDE * 0.55 - 180;
      return (
        top +
        table(
          [35, 55, 10],
          s.bars.map(([name, v]) => [
            cell(name),
            // A line of text whose background is the bar: it keeps its place in every word processor.
            v
              ? para(
                  run(' ', { size: 7 }),
                  'Cell',
                  `${shade(s.color)}<w:ind w:right="${Math.round(all * (1 - v / max))}"/>`,
                )
              : para('', 'Cell'),
            para(run(v.toLocaleString(d.lang), { size: 9, bold: true }), 'Cell', '<w:jc w:val="right"/>'),
          ]),
          false,
        )
      );
    }
    return (
      top +
      table(
        s.wide,
        [
          s.head.map((t) => cell(t, true)),
          ...s.rows.slice(0, ROWS).map((r) => r.cells.map((t, i) => (i ? cell(t) : para(link(t, r.url), 'Cell')))),
        ],
        true,
        (r) => (r ? '' : shade('DDEBE3')),
      )
    );
  };
  const body = [
    para(run('TELLURION', { bold: true, color: GREEN, size: 11 })),
    para(run(d.title), 'Title'),
    para(
      run(d.sub, { color: SOFT }),
      '',
      `<w:pBdr><w:bottom ${line(RED).replace('sz="4"', 'sz="12"').replace('space="0"', 'space="8"')}/></w:pBdr>`,
    ),
    ...d.slides.map(part),
  ].join('');
  const doc = `${HEAD}<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const type = (part: string, t: string) =>
      `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${t}+xml"/>`,
    style = (id: string, name: string, p: string, r: string, next = '') =>
      `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>${next ? `<w:next w:val="${next}"/>` : ''}<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`,
    lang = { fr: 'fr-FR', en: 'en-GB' }[d.lang] ?? d.lang;
  return zip(
    [
      [
        '[Content_Types].xml',
        `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('word/document.xml', 'document.main')}${type('word/styles.xml', 'styles')}${type('word/numbering.xml', 'numbering')}${type('word/footer1.xml', 'footer')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
      ],
      [
        '_rels/.rels',
        rels([
          ['officeDocument', 'word/document.xml'],
          [
            'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties',
            'docProps/core.xml',
          ],
        ]),
      ],
      [
        'docProps/core.xml',
        `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(d.title)}</dc:title><dc:creator>Tellurion</dc:creator><dc:language>${lang}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`,
      ],
      ['word/document.xml', doc],
      [
        'word/_rels/document.xml.rels',
        rels([
          ['styles', 'styles.xml'],
          ['numbering', 'numbering.xml'],
          ['footer', 'footer1.xml'],
          ...links.map((u) => ['hyperlink', u, true] as [string, string, boolean]),
        ]),
      ],
      [
        'word/styles.xml',
        `${HEAD}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${size(22)}<w:lang w:val="${lang}"${rtl ? ` w:bidi="${lang}"` : ''}/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>${rtl ? '<w:pPr><w:bidi/></w:pPr>' : ''}</w:style>${style('Title', 'Title', '<w:spacing w:before="60" w:after="80"/>', `<w:b/><w:bCs/>${size(44)}`, 'Normal')}${style('Heading1', 'heading 1', '<w:keepNext/><w:spacing w:before="320" w:after="100"/><w:outlineLvl w:val="0"/>', `<w:b/><w:bCs/><w:color w:val="${GREEN}"/>${size(28)}`, 'Normal')}${style('Cell', 'Cell', '<w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/>', '')}</w:styles>`,
      ],
      [
        'word/numbering.xml',
        `${HEAD}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="260"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
      ],
      [
        'word/footer1.xml',
        `${HEAD}<w:ftr ${NS}><w:p>${run(`${d.foot}   `, { size: 8, color: SOFT })}<w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
      ],
    ],
    'wordprocessingml.document',
  );
}
