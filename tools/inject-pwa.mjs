// Ajoute manifest + service worker au fichier HTML v1 SANS toucher à sa logique.
// Usage : node tools/inject-pwa.mjs chemin/vers/AXENDIA_IA_START_v1.html
// Résultat : docs/index.html (dossier publié par GitHub Pages). Idempotent (marqueurs PWA-START/END).
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) { console.error('Usage : node tools/inject-pwa.mjs <fichier-v1.html>'); process.exit(1); }

let html = await readFile(src, 'utf8');
html = html.replace(/<!-- PWA-START -->[\s\S]*?<!-- PWA-END -->\s*/g, '');

const head = `<!-- PWA-START -->
<link rel="manifest" href="manifest.json">
<meta name="theme-color" content="#0B3A26">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="AXENDIA">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/icon-192.png">
<!-- PWA-END -->
`;
const body = `<!-- PWA-START -->
<script>
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('SW', e); });
  });
}
</script>
<!-- PWA-END -->
`;

if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) {
  console.error('Balises </head> ou </body> introuvables : injection manuelle nécessaire.');
  process.exit(1);
}
// Retire d'éventuelles balises déjà présentes en double.
html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '')
           .replace(/<meta[^>]+name=["']theme-color["'][^>]*>\s*/gi, '');
html = html.replace(/<\/head>/i, head + '</head>').replace(/<\/body>(?![\s\S]*<\/body>)/i, body + '</body>');

await writeFile(join(root, 'docs', 'index.html'), html, 'utf8');
console.log('docs/index.html écrit (' + Buffer.byteLength(html) + ' octets).');
