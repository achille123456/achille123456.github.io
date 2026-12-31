/**
 * Names made to look like others. The same comparison counts the brands imitated in the public list, checks the domain a
 * reader types, and looks for imitations of a name they protect. It says why two names look alike, never that a site is guilty.
 */
/** [shown, sector, words, own domains] */
export const BRANDS = [
  [
    'Microsoft',
    'tech',
    ['microsoft', 'office365', 'outlook', 'onedrive', 'sharepoint', 'hotmail'],
    ['microsoft.com', 'office.com', 'outlook.com', 'live.com', 'sharepoint.com'],
  ],
  ['Apple', 'tech', ['apple', 'icloud', 'appleid', 'itunes'], ['apple.com', 'icloud.com']],
  ['Google', 'tech', ['google', 'gmail'], ['google.com', 'gmail.com', 'googleusercontent.com', 'googleapis.com']],
  [
    'Amazon',
    'shop',
    ['amazon', 'amazn'],
    ['amazon.com', 'amazonaws.com', 'amazon.fr', 'amazon.de', 'amazon.co.jp', 'amazon.co.uk'],
  ],
  [
    'Facebook, Instagram, Meta',
    'social',
    ['facebook', 'instagram', 'meta', 'fbook'],
    ['facebook.com', 'instagram.com', 'meta.com'],
  ],
  ['WhatsApp', 'social', ['whatsapp'], ['whatsapp.com']],
  ['Telegram', 'social', ['telegram'], ['telegram.org', 't.me']],
  ['LinkedIn', 'social', ['linkedin'], ['linkedin.com']],
  ['TikTok', 'social', ['tiktok'], ['tiktok.com']],
  ['Roblox', 'games', ['roblox'], ['roblox.com']],
  ['Steam', 'games', ['steam', 'steamcommunity'], ['steampowered.com', 'steamcommunity.com']],
  ['Netflix', 'media', ['netflix'], ['netflix.com']],
  ['Spotify', 'media', ['spotify'], ['spotify.com']],
  ['Disney+', 'media', ['disneyplus', 'disney'], ['disneyplus.com', 'disney.com']],
  ['PayPal', 'bank', ['paypal'], ['paypal.com']],
  ['Visa, Mastercard', 'bank', ['visa', 'mastercard'], ['visa.com', 'mastercard.com']],
  ['American Express', 'bank', ['americanexpress', 'amex'], ['americanexpress.com']],
  ['Chase', 'bank', ['chase'], ['chase.com']],
  ['Bank of America', 'bank', ['bankofamerica', 'bofa'], ['bankofamerica.com']],
  ['Wells Fargo', 'bank', ['wellsfargo'], ['wellsfargo.com']],
  ['HSBC', 'bank', ['hsbc'], ['hsbc.com', 'hsbc.co.uk']],
  ['Santander', 'bank', ['santander'], ['santander.com', 'santander.co.uk']],
  ['BNP Paribas', 'bank', ['bnpparibas', 'bnp'], ['bnpparibas.com', 'bnpparibas.net']],
  ['Crédit Agricole', 'bank', ['creditagricole'], ['credit-agricole.fr', 'credit-agricole.com']],
  ['Société Générale', 'bank', ['societegenerale', 'socgen'], ['societegenerale.com', 'societegenerale.fr']],
  ['La Banque Postale', 'bank', ['labanquepostale', 'banquepostale'], ['labanquepostale.fr']],
  ['ING', 'bank', ['ing'], ['ing.com', 'ing.nl', 'ing.de']],
  ['Revolut', 'bank', ['revolut'], ['revolut.com']],
  ['Stripe', 'bank', ['stripe'], ['stripe.com']],
  ['JCB, VPass, Rakuten Card', 'bank', ['jcb', 'vpass', 'rakuten'], ['jcb.co.jp', 'rakuten.co.jp', 'smbc-card.com']],
  ['Coinbase', 'crypto', ['coinbase'], ['coinbase.com']],
  ['MetaMask', 'crypto', ['metamask', 'metamsk'], ['metamask.io']],
  ['Ledger', 'crypto', ['ledger'], ['ledger.com']],
  ['Trezor', 'crypto', ['trezor'], ['trezor.io']],
  ['Binance', 'crypto', ['binance'], ['binance.com']],
  ['Trust Wallet', 'crypto', ['trustwallet'], ['trustwallet.com']],
  ['Kraken', 'crypto', ['kraken'], ['kraken.com']],
  ['Uniswap, PancakeSwap', 'crypto', ['uniswap', 'pancakeswap'], ['uniswap.org', 'pancakeswap.finance']],
  ['imToken, TokenPocket', 'crypto', ['imtoken', 'tokenpocket'], ['token.im', 'tokenpocket.pro']],
  ['OpenSea', 'crypto', ['opensea'], ['opensea.io']],
  ['USPS', 'post', ['usps'], ['usps.com']],
  ['DHL', 'post', ['dhl'], ['dhl.com', 'dhl.de']],
  ['FedEx', 'post', ['fedex'], ['fedex.com']],
  ['UPS', 'post', ['ups'], ['ups.com']],
  [
    'La Poste, Chronopost, Colissimo',
    'post',
    ['laposte', 'chronopost', 'colissimo'],
    ['laposte.fr', 'laposte.net', 'chronopost.fr'],
  ],
  ['Royal Mail, Evri', 'post', ['royalmail', 'evri'], ['royalmail.com', 'evri.com']],
  ['Correos', 'post', ['correos'], ['correos.es']],
  ['Australia Post', 'post', ['auspost'], ['auspost.com.au']],
  ['Algérie Poste, BaridiMob', 'post', ['algerieposte', 'baridimob', 'baridi', 'edahabia', 'eccp'], ['poste.dz']],
  [
    'Djezzy, Mobilis, Ooredoo',
    'telecom',
    ['djezzy', 'mobilis', 'ooredoo'],
    ['djezzy.dz', 'mobilis.dz', 'ooredoo.dz', 'ooredoo.com'],
  ],
  ['Algérie Télécom', 'telecom', ['algerietelecom', 'idoom'], ['algerietelecom.dz']],
  ['AT&T', 'telecom', ['att'], ['att.com', 'att.net']],
  ['Verizon', 'telecom', ['verizon'], ['verizon.com']],
  ['Orange', 'telecom', ['orange'], ['orange.fr', 'orange.com']],
  [
    'Free, SFR, Bouygues',
    'telecom',
    ['sfr', 'freemobile', 'bouyguestelecom'],
    ['free.fr', 'sfr.fr', 'bouyguestelecom.fr'],
  ],
  ['Vodafone', 'telecom', ['vodafone'], ['vodafone.com', 'vodafone.co.uk', 'vodafone.de']],
  ['Impôts, taxes (France)', 'gov', ['impots', 'impotsgouv', 'antai', 'amendes'], ['impots.gouv.fr', 'gouv.fr']],
  ['Ameli, Assurance Maladie', 'gov', ['ameli', 'assurancemaladie', 'cartevitale'], ['ameli.fr']],
  ['HMRC, GOV.UK', 'gov', ['hmrc', 'govuk'], ['gov.uk']],
  ['IRS', 'gov', ['irs'], ['irs.gov']],
  [
    'Toll roads (E-ZPass…)',
    'gov',
    ['ezpass', 'ezdrive', 'sunpass', 'fastrak', 'txtag'],
    ['e-zpassny.com', 'sunpass.com'],
  ],
  ['eBay', 'shop', ['ebay'], ['ebay.com', 'ebay.co.uk', 'ebay.de']],
  ['AliExpress, Alibaba', 'shop', ['aliexpress', 'alibaba'], ['aliexpress.com', 'alibaba.com']],
  ['Leboncoin', 'shop', ['leboncoin'], ['leboncoin.fr']],
  ['Ouedkniss', 'shop', ['ouedkniss'], ['ouedkniss.com']],
  ['Booking.com, Airbnb', 'travel', ['booking', 'airbnb'], ['booking.com', 'airbnb.com']],
  ['Adobe, DocuSign', 'tech', ['adobe', 'docusign'], ['adobe.com', 'docusign.com', 'docusign.net']],
  ['Dropbox, WeTransfer', 'tech', ['dropbox', 'wetransfer'], ['dropbox.com', 'wetransfer.com']],
  ['Yahoo, AOL', 'tech', ['yahoo', 'aol'], ['yahoo.com', 'aol.com', 'yahoo.co.jp']],
  ['Okta', 'tech', ['okta'], ['okta.com']],
  ['GitHub', 'tech', ['github'], ['github.com', 'github.io']],
  ['OpenAI, ChatGPT', 'tech', ['openai', 'chatgpt'], ['openai.com', 'chatgpt.com']],
];
/** Addresses anyone can open for free: the owner of the domain is not the author of the page. */
export const HOSTS =
  '000webhostapp.com weebly.com weeblysite.com wixsite.com wixstudio.com netlify.app vercel.app pages.dev workers.dev r2.dev github.io gitbook.io web.app firebaseapp.com blogspot.com wordpress.com webflow.io framer.app framer.website glitch.me herokuapp.com onrender.com surge.sh repl.co replit.app myshopify.com square.site godaddysites.com duckdns.org ngrok.io ngrok-free.app trycloudflare.com azurewebsites.net windows.net amazonaws.com cloudfront.net appspot.com run.app googleapis.com typedream.app carrd.co mystrikingly.com jimdosite.com ukit.me yolasite.com blob.core.windows.net fly.dev lovable.app'.split(
    ' ',
  );
const DIGIT = { 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
/** The letters an eye would read: digits used as letters, rn for m, vv for w. */
export const seen = (s) =>
  s
    .replace(/[013457-9]/g, (c) => DIGIT[c])
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
/** One letter added, removed, changed or swapped with its neighbour. */
export function near(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i),
    y = b.slice(i);
  return (
    x.slice(1) === y.slice(1) ||
    x.slice(1) === y ||
    x === y.slice(1) ||
    (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
}
export const own = (d, l) => l.some((o) => d === o || d.endsWith(`.${o}`));
/** A name typed by a reader, or part of a domain: letters and digits only, without accents. */
export const plain = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\d]/g, '');
/**
 * Why a domain looks like a name: 'word' when the name stands alone in it, 'inside' when it is part of a longer word,
 * 'eyes' when digits or joined letters imitate it, 'near' when one letter other than the first differs. A short name must stand alone.
 */
export function alike(domain, name) {
  const n = plain(name);
  if (n.length < 3) return null;
  // Without the ending: "ing" would be found in every ".ing" domain.
  const body = domain.slice(0, domain.lastIndexOf('.')),
    words = body.split(/[.-]/),
    joined = body.split('.').map((x) => x.replace(/-/g, ''));
  if (words.includes(n) || joined.includes(n)) return 'word';
  if (n.length < 5) return null;
  if (joined.some((w) => w.includes(n))) return 'inside';
  const e = seen(n);
  if (words.some((w) => w.length >= n.length && w !== n && seen(w).includes(e))) return 'eyes';
  if (n.length > 5 && words.some((w) => w[0] === n[0] && near(w, n))) return 'near';
  return null;
}
const best = (m, n) => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
/** Figures on the whole list; worked out only when the list was read again. */
export function figures(list) {
  const word = new Map(),
    long = [],
    n = BRANDS.map(() => 0),
    some = BRANDS.map(() => []),
    tld = new Map(),
    host = new Map(),
    bait = new Map(),
    BAIT = new Set(
      'login signin account secure security verify verification update support help billing pay payment wallet auth bank card online service customer confirm unlock claim airdrop bonus gift refund track tracking delivery parcel tax connect app web mail webmail'.split(
        ' ',
      ),
    ),
    free = new Set(HOSTS);
  BRANDS.forEach(([, , w], i) => {
    for (const x of w) {
      word.set(x, i);
      if (x.length > 5) long.push([x, i]);
    }
  });
  for (const d of list) {
    const p = d.split('.'),
      two = p.slice(-2).join('.'),
      three = p.slice(-4).join('.');
    tld.set(p.at(-1), (tld.get(p.at(-1)) ?? 0) + 1);
    const f = free.has(two) ? two : free.has(three) ? three : null;
    if (f) host.set(f, (host.get(f) ?? 0) + 1);
    const body = d.slice(0, d.lastIndexOf('.')),
      words = body.split(/[.-]/),
      hit = new Set();
    for (const w of words) {
      if (word.has(w)) hit.add(word.get(w));
      if (BAIT.has(w)) bait.set(w, (bait.get(w) ?? 0) + 1);
    }
    const flat = body.replace(/-/g, '');
    for (const [x, i] of long) if (!hit.has(i) && flat.includes(x)) hit.add(i);
    // MetaMask is not Meta.
    if (flat.includes('metamask')) hit.delete(word.get('meta'));
    for (const i of hit)
      if (!own(d, BRANDS[i][3])) {
        n[i]++;
        if (some[i].length < 6 && d.length < 60) some[i].push(d);
      }
  }
  return {
    brands: BRANDS.map(([name, sector], i) => [name, sector, n[i], some[i]])
      .filter((b) => b[2])
      .sort((a, b) => b[2] - a[2]),
    tld: best(tld, 15),
    host: best(host, 15),
    bait: best(bait, 15),
  };
}
