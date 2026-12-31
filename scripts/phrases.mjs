/** Every sentence written in English in the code of the site: what a translation has to cover. */
import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
const text = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);
/** [file, key, English, French] for each pair of the dictionaries: the shared one, `words({…})` and `L(…)`. */
export function phrases() {
  const out = [];
  for (const file of globSync('src/**/*.{ts,astro}').sort()) {
    if (file.startsWith('src/world/i18n/')) continue;
    let code = readFileSync(file, 'utf8');
    if (file.endsWith('.astro')) {
      if (!code.includes('const L = (')) continue;
      // The page of an .astro file is not TypeScript: its calls are read one by one.
      const lit = String.raw`'((?:[^'\\]|\\.)*)'`;
      for (const m of code.matchAll(new RegExp(String.raw`\bL\(${lit}, ${lit}\)`, 'g')))
        out.push([file, 'L', m[1].replace(/\\(.)/g, '$1'), m[2].replace(/\\(.)/g, '$1')]);
      continue;
    }
    const tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
    const pairs = (o) => {
      for (const p of o.properties) {
        const l = p.initializer;
        if (!l || !ts.isArrayLiteralExpression(l)) continue;
        const [en, fr] = l.elements.map(text);
        if (en != null && fr != null) out.push([file, p.name.text, en, fr]);
        else throw new Error(`${file}: ${p.name?.text} is not a plain pair`);
      }
    };
    const visit = (n) => {
      if (
        ts.isCallExpression(n) &&
        n.expression.getText() === 'words' &&
        n.arguments[0] &&
        ts.isObjectLiteralExpression(n.arguments[0])
      )
        pairs(n.arguments[0]);
      if (file === 'src/i18n/index.ts' && ts.isVariableDeclaration(n) && n.name.getText() === 'T')
        pairs(ts.isSatisfiesExpression(n.initializer) ? n.initializer.expression : n.initializer);
      ts.forEachChild(n, visit);
    };
    visit(tree);
  }
  return out;
}
