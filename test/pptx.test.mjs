import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32 } from 'node:zlib';
import { docx } from '../src/client/lib/docx.ts';
import { pharma } from '../src/client/lib/pharma.ts';
import { pptx } from '../src/client/lib/pptx.ts';
import { sheet } from '../src/client/lib/sheet.ts';

/** Reads back a ZIP without compression, checking every size and checksum. */
async function open(blob) {
  const b = Buffer.from(await blob.arrayBuffer()),
    end = b.length - 22,
    out = {};
  assert.equal(b.readUInt32LE(end), 0x06054b50);
  let at = b.readUInt32LE(end + 16);
  for (let i = 0; i < b.readUInt16LE(end + 10); i++) {
    assert.equal(b.readUInt32LE(at), 0x02014b50);
    const size = b.readUInt32LE(at + 24),
      n = b.readUInt16LE(at + 28),
      from = b.readUInt32LE(at + 42),
      name = b.toString('utf8', at + 46, at + 46 + n),
      data = b.subarray(from + 30 + n, from + 30 + n + size);
    assert.equal(b.toString('utf8', from + 30, from + 30 + n), name);
    assert.equal(crc32(data), b.readUInt32LE(at + 16), name);
    out[name] = data.toString('utf8');
    at += 46 + n;
  }
  assert.equal(at, end);
  return out;
}
const deck = (slides) => ({ title: 'T', sub: 'S', foot: 'F', lang: 'fr', slides });

test('a presentation holds every part it names', async () => {
  const f = await open(
    pptx(
      deck([
        { title: 'A', points: ['one', 'deux é'] },
        {
          title: 'B',
          bars: [
            ['x', 3],
            ['y', 0],
          ],
          color: '#ff4f5a',
        },
        { title: 'C', tiles: [['a', '1', null, '#ff4f5a']] },
        {
          title: 'D',
          head: ['a'],
          wide: [1],
          rows: Array.from({ length: 60 }, () => ({ cells: ['v'], url: 'https://a.example/?a=1&b=2' })),
        },
      ]),
    ),
  );
  for (const [, part] of f['[Content_Types].xml'].matchAll(/PartName="\/([^"]+)"/g)) assert.ok(f[part], part);
  // One cover, three slides, and a long table cut at three slides.
  assert.equal(Object.keys(f).filter((n) => /slides\/slide\d+\.xml$/.test(n)).length, 7);
  for (const [name, x] of Object.entries(f)) {
    // Every tag that opens closes.
    const stack = [];
    for (const [, close, tag, self] of x.replace(/<\?.*?\?>/, '').matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g))
      if (close) assert.equal(stack.pop(), tag, name);
      else if (!self) stack.push(tag);
    assert.deepEqual(stack, [], name);
    for (const [, id] of x.matchAll(/r:id="(rId\d+)"/g))
      assert.match(f[name.replace(/([^/]+)$/, '_rels/$1.rels')], new RegExp(`Id="${id}"`), `${name} ${id}`);
  }
});
test('hostile text stays text, and only web addresses become links', async () => {
  const f = await open(
      pptx(
        deck([
          { title: '</a:t><script>', points: ['a\u0000b\u0008 & "c"', '\ud800 alone'] },
          {
            title: 'L',
            head: ['a'],
            wide: [1],
            rows: [
              { cells: ['x'], url: 'javascript:alert(1)' },
              { cells: ['y'], url: 'https://ok.example/"><x' },
            ],
          },
        ]),
      ),
    ),
    all = Object.values(f).join('');
  assert.doesNotMatch(all, /<script/i);
  assert.doesNotMatch(all, /javascript:/);
  assert.doesNotMatch(all, /[\u0000-\u0008]/);
  assert.doesNotMatch(all, /ok\.example\/"/);
  assert.match(all, /&#60;\/a:t&#62;/);
});

const EVERY = [
  { title: 'A', points: ['one', 'deux é'] },
  {
    title: 'B',
    note: 'n',
    bars: [
      ['x', 3],
      ['y', 0],
    ],
    color: '#ff4f5a',
  },
  { title: 'C', tiles: [['a', '1', null, '#ff4f5a']] },
  { title: 'D', head: ['a', 'b'], wide: [2, 1], rows: [{ cells: ['v', 'z'], url: 'https://a.example/?a=1&b=2' }] },
];
const HOSTILE = [
  {
    title: '</w:t></w:p><script>alert(1)</script>',
    note: '"><img src=x onerror=alert(1)>',
    points: ['a\u0000b\u0008 & "c"', '\ud800 alone'],
  },
  { title: 'B', bars: [['<b>x</b>', 3]], color: 'red;background:url(https://evil.example)' },
  { title: 'C', tiles: [['<i>', '<u>', '<s>', '"><script>']] },
  {
    title: 'L',
    head: ['<h>'],
    wide: [1],
    rows: [
      { cells: ['x'], url: 'javascript:alert(1)' },
      { cells: ['y'], url: 'https://ok.example/"><x' },
    ],
  },
];
test('a Word file holds every part it names, and its tags close', async () => {
  const f = await open(docx(deck(EVERY)));
  for (const [, part] of f['[Content_Types].xml'].matchAll(/PartName="\/([^"]+)"/g)) assert.ok(f[part], part);
  for (const [name, x] of Object.entries(f)) {
    const stack = [];
    for (const [, close, tag, self] of x.replace(/<\?.*?\?>/, '').matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g))
      if (close) assert.equal(stack.pop(), tag, name);
      else if (!self) stack.push(tag);
    assert.deepEqual(stack, [], name);
  }
  for (const [, id] of f['word/document.xml'].matchAll(/r:id="(rId\d+)"/g))
    assert.match(f['word/_rels/document.xml.rels'], new RegExp(`Id="${id}"`));
  assert.match(f['word/_rels/document.xml.rels'], /a\.example\/\?a=1&#38;b=2" TargetMode="External"/);
});
test('hostile text stays text in Word and HTML files, and only web addresses become links', async () => {
  const w = Object.values(await open(docx(deck(HOSTILE)))).join(''),
    p = sheet({ ...deck(HOSTILE), title: '</title><script>1</script>' }, '<script>2</script>');
  for (const all of [w, p]) {
    assert.doesNotMatch(all, /<script|<img|<b>x|javascript:|ok\.example\/"|evil\.example/i);
    assert.doesNotMatch(all, /[\u0000-\u0008]/);
  }
  // The page forbids itself every script and every download.
  assert.match(p, /default-src 'none'; style-src 'unsafe-inline'/);
  assert.equal(p.match(/<a /g).length, 1);
});
test('drug makers are told by their name; pharmacies and test laboratories stay out', () => {
  for (const n of [
    'Sagent Pharmaceuticals',
    'glenmarkpharma.com',
    'Synmosa Biopharma',
    'BRC Biotechnology',
    'Cytek Biosciences',
    'KUKJE PHARM CO.,LTD',
    'Anbogen Therapeutics Inc.',
  ])
    assert.ok(pharma(n, null, 'Healthcare'), n);
  for (const n of [
    'Northeast Pharmacy Service',
    'Drake Precision Dental Laboratory',
    'Dolby Laboratories',
    'Stonehenge Therapeutic Community',
    'Farmacia Central',
  ])
    assert.ok(!pharma(n, null, 'Healthcare'), n);
  assert.ok(!pharma('Pharma Logistics Software', null, 'Technology'));
});
