import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32 } from 'node:zlib';
import { pptx } from '../src/client/lib/pptx.ts';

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
