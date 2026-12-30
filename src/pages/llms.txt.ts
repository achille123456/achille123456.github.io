import type { APIRoute } from 'astro';
import { D, LANGS, NAMES, TOPICS, path } from '../i18n';
export const GET: APIRoute = ({ site }) => {
  const abs = (p: string) => new URL(p, site).href,
    d = D.en;
  return new Response(
    `# Tellurion\n\n> ${d.home.desc}\n\n${d.about.p.join(' ')}\n\n## Live pages\n\n${TOPICS.map((t) => `- [${d.topics[t].name}](${abs(path('en', t))}): ${d.topics[t].desc}`).join('\n')}\n- [${d.about.name}](${abs(path('en', 'about'))}): ${d.about.desc}\n\n## Data sources and refresh rate\n\n${d.about.rows.map((r) => `- ${r[0]}: ${r[1]} (${r[2]})`).join('\n')}\n\n## Languages\n\n${LANGS.map((l) => `- [${NAMES[l]}](${abs(path(l))})`).join('\n')}\n`,
    { headers: { 'content-type': 'text/plain; charset=utf-8' } },
  );
};
