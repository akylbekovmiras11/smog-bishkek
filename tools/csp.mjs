// Добавляет в готовые страницы политику безопасности (CSP): браузер выполняет только скрипты этого сайта и читает данные только из ветки smog-data.
// GitHub Pages не умеет отдавать свои заголовки, поэтому политика записана в самой странице. Запуск: node tools/csp.mjs out
import { createHash } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'out', files = globSync('**/*.html', { cwd: dir });
if (!files.length) throw new Error(`В папке ${dir} нет страниц`);
for (const f of files) {
  const html = readFileSync(join(dir, f), 'utf8'), at = /<meta charSet="utf-8"\/>/i;
  if (!at.test(html) || html.includes('Content-Security-Policy')) throw new Error(`${f}: некуда вставить политику или она уже есть`);
  const hashes = new Set([...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`));
  const csp = ["default-src 'none'", `script-src 'self' ${[...hashes].join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' https://raw.githubusercontent.com/akylbekovmiras11/smog-bishkek/", "frame-src 'self'", "worker-src 'self' blob:", "base-uri 'none'", "form-action 'self'"].join('; ');
  writeFileSync(join(dir, f), html.replace(at, m => `${m}<meta http-equiv="Content-Security-Policy" content="${csp}"/><meta name="referrer" content="strict-origin-when-cross-origin"/>`));
}
console.log(`Политика безопасности добавлена, страниц: ${files.length}`);
