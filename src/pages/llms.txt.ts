import type { APIContext } from 'astro';
import { dict, MODULES, path, type Key } from '../i18n';
export function GET({ site }: APIContext) {
  const t = dict('en');
  return new Response(
    `# Tellurion, ${t('brand')}\n\n> ${t('d_map')}\n\nFigures come from public sources named beside each of them. Ransomware claims are statements by criminals, not confirmed attacks.\n\n## Pages\n\n${MODULES.map((m) => `- [${t(`t_${m}` as Key)}](${new URL(path('en', m), site)}): ${t(`d_${m}` as Key)}`).join('\n')}\n`,
  );
}
