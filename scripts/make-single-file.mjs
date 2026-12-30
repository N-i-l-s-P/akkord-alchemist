// Bundle dist/ into one runnable HTML file for quick listening tests.
// Usage: npm run build && node scripts/make-single-file.mjs [outfile]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] || '../your_files/akkord-alchemist-test.html';
let html = readFileSync('dist/index.html', 'utf8');
const assets = readdirSync('dist/assets');
const js = assets.find(f => f.endsWith('.js'));
const css = assets.find(f => f.endsWith('.css'));
if (!js || !css) throw new Error('dist/assets incomplete - run npm run build first');
const jsText = readFileSync(join('dist/assets', js), 'utf8');
const cssText = readFileSync(join('dist/assets', css), 'utf8');
if (jsText.includes('</script')) throw new Error('bundle contains </script, cannot inline safely');
const logo = 'data:image/svg+xml,' + encodeURIComponent(readFileSync('dist/logo.svg', 'utf8'));
html = html
  .replace(/<script type="module"[^>]*src="\/assets\/[^"]+"><\/script>/,
    () => `<script type="module">\n${jsText}\n</script>`)
  .replace(/<link rel="stylesheet"[^>]*href="\/assets\/[^"]+">/,
    () => `<style>\n${cssText}\n</style>`)
  .replaceAll('/logo.svg', logo);
if (html.includes('/assets/')) throw new Error('external asset reference left in single file');
writeFileSync(out, html);
console.log(out, Math.round(html.length / 1024), 'kB');
