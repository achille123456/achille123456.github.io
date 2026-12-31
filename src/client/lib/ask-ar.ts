/**
 * A question in Arabic, put into the few words that `ask.ts` knows. Names in Latin letters go through untouched, and a
 * word with no equivalent is dropped: what is left is understood, or the Copilot says that it is not.
 */
/** One spelling: no vowel signs, one alef, one final ya, one final ta. */
export const bare = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660));
/** Longest expressions first. */
const SAY: [string, string][] = (
  [
    ['يوم الصفر', 'zero day'],
    ['اليوم الصفر', 'zero day'],
    ['الويب المظلم', 'dark web'],
    ['سلسله التوريد', 'supply chain'],
    ['خوادم التحكم', 'c2'],
    ['خادم التحكم', 'c2'],
    ['الانظمه الصناعيه', 'scada'],
    ['انظمه صناعيه', 'scada'],
    ['شمال افريقيا', 'north africa'],
    ['المغرب العربي', 'maghreb'],
    ['المغرب الكبير', 'maghreb'],
    ['الشرق الاوسط', 'middle east'],
    ['امريكا الشماليه', 'north america'],
    ['امريكا اللاتينيه', 'latin america'],
    ['امريكا الجنوبيه', 'south america'],
    ['اسيا والمحيط الهادئ', 'asia pacific'],
    ['جهات التهديد', 'actors'],
    ['جهه تهديد', 'actor'],
    ['البرمجيات الخبيثه', 'malware'],
    ['برمجيات خبيثه', 'malware'],
    ['برمجيه خبيثه', 'malware'],
    ['برامج خبيثه', 'malware'],
    ['برمجيات الفديه', 'ransomware'],
    ['برامج الفديه', 'ransomware'],
    ['ما الجديد', 'what s new'],
    ['القطاع العام', 'public sector'],
    ['الولايات المتحده', 'usa'],
    ['في الاول', 'first'],
    ['هذا الشهر', 'this month'],
    ['هذا الاسبوع', 'this week'],
    ['هذه السنه', 'this year'],
    ['هذا العام', 'this year'],
    ['شبكات الاجهزه المخترقه', 'botnet'],
  ] as [string, string][]
).sort((a, b) => b[0].length - a[0].length);
/** Beginnings of words, once the article and the small words stuck to them are removed. */
const STEM: [RegExp, string][] = [
  [/^(فديه|ابتزاز)/, 'ransomware'],
  [/^(ادعاء|ضحيه|ضحايا)/, 'claims'],
  [/^(تسريب|مسرب|تسرب)/, 'leaks'],
  [/^(تصيد|احتيال)/, 'phishing'],
  [/^(ثغره|ثغرات)/, 'flaws'],
  [/^(استغلال|مستغل)/, 'exploited'],
  [/^(حزمه|حزم)$/, 'packages'],
  [/^تجسس/, 'espionage'],
  [/^فيروس/, 'virus'],
  [/^(خبر|اخبار|صحاف|مقال)/, 'news'],
  [/^(هجوم|هجمات|هجمه|حادث|حوادث|اختراق)/, 'attacks'],
  [/^(قارن|مقارنه|الفرق|فرق)/, 'compare'],
  [/^(تسلسل|تاريخ|تطور|اتجاه)/, 'timeline'],
  [/^(تصحيح|نصحح|اصحح|تصحح|يصحح|تحديث|اولويه)/, 'to patch'],
  [/^(اولا|بدايه)$/, 'first'],
  [/^(حمايه|احمي|نحمي|احتمي|نحتمي|دفاع|ادافع|كشف|اكتشف|حد)$/, 'protect'],
  [/^(اكثر|ابرز|ترتيب|اقوي|اخطر)/, 'most'],
  [/^كم$/, 'how many'],
  [/^(عدد)$/, 'number of'],
  [/^(لخص|ملخص|موجز|ايجاز|وضع|حصيله|خلاصه)/, 'summary'],
  [/^(مجموعه|مجموعات|عصابه|عصابات)/, 'groups'],
  [/^(نشط|نشاط)/, 'active'],
  [/^(دوله|دول|بلد|بلدان)$/, 'countries'],
  [/^(قطاع|قطاعات)$/, 'sectors'],
  [/^(مورد|موردون|موردين|منتج|منتجات)$/, 'vendors'],
  [/^(تقنيه|تقنيات|تكتيك)/, 'techniques'],
  [/^(ساعه|ساعات)$/, 'hours'],
  [/^(امس|يومي)$/, 'today'],
  [/^(يوم|يوما|ايام)$/, 'days'],
  [/^(اسبوع|اسابيع)/, 'week'],
  [/^(شهر|شهرا|اشهر|شهور)$/, 'months'],
  [/^(سنه|عام|سنوات)$/, 'year'],
  [/^(فصل)$/, 'quarter'],
  [/^(حديث|اخير|احدث|اخر)/, 'latest'],
  [/^(صحه|مستشفي|مستشفيات)/, 'health'],
  [/^(دواء|ادويه|دوائيه)/, 'pharma'],
  [/^(جيش|جيوش|عسكري)/, 'military'],
  [/^(طاقه|نفط|غاز|كهرباء)/, 'energy'],
  [/^(بنك|بنوك|مصرف|مصارف|ماليه|تامين)/, 'finance'],
  [/^(اتصالات)/, 'telecom'],
  [/^(صناعه|مصنع|مصانع)/, 'industry'],
  [/^(حكومه|حكومي|وزاره|وزارات|اداره|ادارات)/, 'government'],
  [/^(نقل|مطار|مطارات|طيران)$/, 'transport'],
  [/^(تعليم|جامعه|جامعات|مدرسه|مدارس)/, 'education'],
  [/^(تجاره|تجزئه)/, 'retail'],
  [/^افريقي/, 'africa'],
  [/^(اوروبا|اوروبي)/, 'europe'],
  [/^(اسيا|اسيوي)/, 'asia'],
];
/** `lands` holds the Arabic name of each country with the name to put in its place. */
export function fromArabic(text: string, lands: [arabic: string, name: string][]) {
  if (!/[\u0600-\u06ff]/.test(text)) return text;
  let q = ` ${bare(text.slice(0, 300)).replace(/[؟،؛«»"!?:()]/g, ' ')} `;
  const put = (from: string, to: string) => {
    const stuck = from.startsWith('ال') ? `(?:[وفبك]?${from}|و?لل${from.slice(2)})` : `[وفبكل]{0,2}${from}`;
    q = q.replace(new RegExp(` ${stuck}(?= )`, 'g'), ` ${to}`);
  };
  for (const [a, b] of SAY) put(a, b);
  for (const [a, b] of lands
    .map(([a, b]) => [bare(a).replace(/[^\p{L}\d ]/gu, ''), b] as const)
    .sort((x, y) => y[0].length - x[0].length))
    if (a.length > 2) put(a, b);
  return q
    .trim()
    .split(/\s+/)
    .map((x) => {
      if (!/[\u0600-\u06ff]/.test(x)) return x;
      if (x === 'اليوم') return 'today';
      const forms = [x, x.replace(/^[وف]?(?:[بك]?ال|لل)/, ''), x.replace(/^[وفبلك]/, '')];
      for (const f of forms) {
        const hit = STEM.find(([r]) => r.test(f));
        if (hit) return hit[1];
      }
      return '';
    })
    .filter(Boolean)
    .join(' ');
}
