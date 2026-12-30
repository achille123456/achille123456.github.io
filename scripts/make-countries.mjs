// Builds what the globe needs to know about countries (run once with `npm run assets`; the results are committed):
//   public/data/countries.png   one grey level per country, for colouring them and for knowing which one was clicked
//   src/data/countries.json     [code, latitude, longitude, half-size in degrees][]; the grey level is the position + 1
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as topo from 'topojson-client';
import sharp from 'sharp';
const NUM = {
  100: 'BG',
  104: 'MM',
  108: 'BI',
  112: 'BY',
  116: 'KH',
  120: 'CM',
  124: 'CA',
  132: 'CV',
  136: 'KY',
  140: 'CF',
  144: 'LK',
  148: 'TD',
  152: 'CL',
  156: 'CN',
  158: 'TW',
  162: 'CX',
  166: 'CC',
  170: 'CO',
  174: 'KM',
  175: 'YT',
  178: 'CG',
  180: 'CD',
  184: 'CK',
  188: 'CR',
  191: 'HR',
  192: 'CU',
  196: 'CY',
  203: 'CZ',
  204: 'BJ',
  208: 'DK',
  212: 'DM',
  214: 'DO',
  218: 'EC',
  222: 'SV',
  226: 'GQ',
  231: 'ET',
  232: 'ER',
  233: 'EE',
  234: 'FO',
  238: 'FK',
  239: 'GS',
  242: 'FJ',
  246: 'FI',
  248: 'AX',
  250: 'FR',
  254: 'GF',
  258: 'PF',
  260: 'TF',
  262: 'DJ',
  266: 'GA',
  268: 'GE',
  270: 'GM',
  275: 'PS',
  276: 'DE',
  288: 'GH',
  292: 'GI',
  296: 'KI',
  300: 'GR',
  304: 'GL',
  308: 'GD',
  312: 'GP',
  316: 'GU',
  320: 'GT',
  324: 'GN',
  328: 'GY',
  332: 'HT',
  334: 'HM',
  336: 'VA',
  340: 'HN',
  344: 'HK',
  348: 'HU',
  352: 'IS',
  356: 'IN',
  360: 'ID',
  364: 'IR',
  368: 'IQ',
  372: 'IE',
  376: 'IL',
  380: 'IT',
  384: 'CI',
  388: 'JM',
  392: 'JP',
  398: 'KZ',
  400: 'JO',
  404: 'KE',
  408: 'KP',
  410: 'KR',
  414: 'KW',
  417: 'KG',
  418: 'LA',
  422: 'LB',
  426: 'LS',
  428: 'LV',
  430: 'LR',
  434: 'LY',
  438: 'LI',
  440: 'LT',
  442: 'LU',
  446: 'MO',
  450: 'MG',
  454: 'MW',
  458: 'MY',
  462: 'MV',
  466: 'ML',
  470: 'MT',
  474: 'MQ',
  478: 'MR',
  480: 'MU',
  484: 'MX',
  492: 'MC',
  496: 'MN',
  498: 'MD',
  499: 'ME',
  500: 'MS',
  504: 'MA',
  508: 'MZ',
  512: 'OM',
  516: 'NA',
  520: 'NR',
  524: 'NP',
  528: 'NL',
  531: 'CW',
  533: 'AW',
  534: 'SX',
  535: 'BQ',
  540: 'NC',
  548: 'VU',
  554: 'NZ',
  558: 'NI',
  562: 'NE',
  566: 'NG',
  570: 'NU',
  574: 'NF',
  578: 'NO',
  580: 'MP',
  581: 'UM',
  583: 'FM',
  584: 'MH',
  585: 'PW',
  586: 'PK',
  591: 'PA',
  598: 'PG',
  600: 'PY',
  604: 'PE',
  608: 'PH',
  612: 'PN',
  616: 'PL',
  620: 'PT',
  624: 'GW',
  626: 'TL',
  630: 'PR',
  634: 'QA',
  638: 'RE',
  642: 'RO',
  643: 'RU',
  646: 'RW',
  652: 'BL',
  654: 'SH',
  659: 'KN',
  660: 'AI',
  662: 'LC',
  663: 'MF',
  666: 'PM',
  670: 'VC',
  674: 'SM',
  678: 'ST',
  682: 'SA',
  686: 'SN',
  688: 'RS',
  690: 'SC',
  694: 'SL',
  702: 'SG',
  703: 'SK',
  704: 'VN',
  705: 'SI',
  706: 'SO',
  710: 'ZA',
  716: 'ZW',
  724: 'ES',
  728: 'SS',
  729: 'SD',
  732: 'EH',
  740: 'SR',
  744: 'SJ',
  748: 'SZ',
  752: 'SE',
  756: 'CH',
  760: 'SY',
  762: 'TJ',
  764: 'TH',
  768: 'TG',
  772: 'TK',
  776: 'TO',
  780: 'TT',
  784: 'AE',
  788: 'TN',
  792: 'TR',
  795: 'TM',
  796: 'TC',
  798: 'TV',
  800: 'UG',
  804: 'UA',
  807: 'MK',
  818: 'EG',
  826: 'GB',
  831: 'GG',
  832: 'JE',
  833: 'IM',
  834: 'TZ',
  840: 'US',
  850: 'VI',
  854: 'BF',
  858: 'UY',
  860: 'UZ',
  862: 'VE',
  876: 'WF',
  882: 'WS',
  887: 'YE',
  894: 'ZM',
  983: 'XK',
  '004': 'AF',
  '008': 'AL',
  '012': 'DZ',
  '016': 'AS',
  '020': 'AD',
  '024': 'AO',
  '010': 'AQ',
  '028': 'AG',
  '032': 'AR',
  '051': 'AM',
  '036': 'AU',
  '040': 'AT',
  '031': 'AZ',
  '044': 'BS',
  '048': 'BH',
  '050': 'BD',
  '052': 'BB',
  '056': 'BE',
  '084': 'BZ',
  '060': 'BM',
  '064': 'BT',
  '068': 'BO',
  '070': 'BA',
  '072': 'BW',
  '074': 'BV',
  '076': 'BR',
  '086': 'IO',
  '096': 'BN',
  '090': 'SB',
  '092': 'VG',
};
const world = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('world-atlas/countries-50m.json')));
const W = 4096,
  H = 2048,
  X = (l) => ((l + 180) / 360) * W,
  Y = (l) => ((90 - l) / 180) * H;
const list = [],
  shapes = [];
const area = (r) =>
  Math.abs(
    r.reduce((s, [x, y], i) => {
      const [a, b] = r[(i + 1) % r.length];
      return s + x * b - a * y;
    }, 0) / 2,
  );
/** Rings that cross the date line are cut into two copies, each clipped by the edge of the map. */
const unwrap = (r) => {
  let o = 0;
  return r.map(([x, y], i) => {
    if (i) {
      const d = x - r[i - 1][0];
      if (d > 180) o -= 360;
      if (d < -180) o += 360;
    }
    return [x + o, y];
  });
};
for (const f of topo.feature(world, world.objects.countries).features) {
  const cc = NUM[f.id] ?? { Kosovo: 'XK' }[f.properties.name];
  if (!cc || cc === 'AQ') continue;
  const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) =>
    p.map(unwrap),
  );
  const big = polys.map((p) => p[0]).sort((a, b) => area(b) - area(a))[0],
    xs = big.map((p) => p[0]),
    ys = big.map((p) => p[1]);
  // Centroid of the largest part: Alaska or French Guiana must not pull the marker into the sea.
  let A = 0,
    cx = 0,
    cy = 0;
  big.forEach(([x, y], i) => {
    const [a, b] = big[(i + 1) % big.length],
      q = x * b - a * y;
    A += q;
    cx += (x + a) * q;
    cy += (y + b) * q;
  });
  const lon = ((cx / (3 * A) + 540) % 360) - 180,
    lat = cy / (3 * A);
  list.push([
    cc,
    +lat.toFixed(2),
    +lon.toFixed(2),
    +Math.max(
      0.5,
      (Math.max(...ys) - Math.min(...ys)) / 2,
      ((Math.max(...xs) - Math.min(...xs)) / 2) * Math.cos((lat * Math.PI) / 180),
    ).toFixed(1),
  ]);
  const n = list.length,
    d = (o) =>
      polys
        .map((p) =>
          p.map((r) => 'M' + r.map(([x, y]) => `${X(x + o).toFixed(1)} ${Y(y).toFixed(1)}`).join('L') + 'Z').join(''),
        )
        .join('');
  shapes.push([area(big), [-360, 0, 360].map((o) => `<path fill="rgb(${n},${n},${n})" d="${d(o)}"/>`).join('')]);
}
if (list.length > 254) throw new Error('too many countries for one byte');
// The smallest last, so that an enclave is never painted over by its neighbour.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" shape-rendering="crispEdges" fill-rule="evenodd"><rect width="100%" height="100%" fill="#000"/>${shapes
  .sort((a, b) => b[0] - a[0])
  .map((s) => s[1])
  .join('')}</svg>`;
await sharp(Buffer.from(svg), { unlimited: true })
  .toColourspace('b-w')
  .png({ compressionLevel: 9, palette: false })
  .toFile('public/data/countries.png');
writeFileSync('src/data/countries.json', JSON.stringify(list));
console.log(list.length, 'countries');
