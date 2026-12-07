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
<style>
#ax-bar{position:fixed;left:0;right:0;bottom:0;z-index:15;background:#0B3A26;padding:10px 14px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -2px 10px rgba(0,0,0,.18);display:none}
#ax-bar button{display:block;width:100%;max-width:612px;margin:0 auto;border:0;border-radius:12px;background:#D9A82B;color:#0B3A26;font:700 16px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:13px 10px;cursor:pointer}
html.ax-bar #ax-bar{display:block}
html.ax-bar .toast{bottom:84px}
body.public #ax-bar,body.public #ax-sheet{display:none!important}
#ax-sheet{position:fixed;inset:0;z-index:30;background:rgba(11,58,38,.55);display:none;align-items:flex-end;justify-content:center}
#ax-sheet.show{display:flex}
#ax-sheet .ax-box{background:#fff;color:#15301F;width:100%;max-width:640px;border-radius:20px 20px 0 0;padding:22px 18px calc(18px + env(safe-area-inset-bottom));font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
#ax-sheet .ax-h{display:flex;align-items:center;gap:12px;margin:0 0 8px}
#ax-sheet .ax-logo{flex:none;width:48px;height:48px;border-radius:50%;background:#D9A82B;color:#0B3A26;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:18px}
#ax-sheet h2{margin:0;font-size:19px;color:#0B3A26}
#ax-sheet p{margin:6px 0 14px;color:#5A6B60}
#ax-sheet ol{margin:0 0 14px;padding-left:22px}#ax-sheet li{margin:0 0 6px}
#ax-sheet .ax-ok{display:block;width:100%;border:0;border-radius:12px;background:#0B3A26;color:#fff;font-weight:700;font-size:16px;font-family:inherit;padding:14px;margin:0 0 8px;cursor:pointer}
#ax-sheet .ax-later{display:block;width:100%;border:1px solid #E2DDCD;border-radius:12px;background:#fff;color:#15301F;font-weight:600;font-size:15px;font-family:inherit;padding:12px;cursor:pointer}
</style>
<div id="ax-bar"><button type="button" id="ax-bar-btn">📲 Installer l'application</button></div>
<div id="ax-sheet" role="dialog" aria-modal="true" aria-labelledby="ax-sheet-t"><div class="ax-box">
  <div class="ax-h"><div class="ax-logo">AX</div><h2 id="ax-sheet-t">Installe AXENDIA IA START</h2></div>
  <div id="ax-sheet-c"></div>
</div></div>
<script>
(function () {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('SW', e); });
    });
  }
  // Bouton d'installation : proposé à chaque ouverture et toujours présent en bas de page,
  // sauf dans l'application déjà installée et sur les boutiques publiques (#shop=…).
  var differe = null;
  var sheet = document.getElementById('ax-sheet'), contenu = document.getElementById('ax-sheet-c');
  function installee() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function majBarre() {
    document.documentElement.classList.toggle('ax-bar', !installee());
  }
  function fermer() { sheet.classList.remove('show'); }
  function proposer() {
    contenu.innerHTML = '<p>Ajoute l\\'application sur l\\'écran d\\'accueil de ton téléphone : tu l\\'ouvres en un geste, comme WhatsApp, même sans connexion.</p>' +
      '<button type="button" class="ax-ok" id="ax-go">📲 Installer maintenant</button>' +
      '<button type="button" class="ax-later" id="ax-later">Plus tard</button>';
    document.getElementById('ax-go').onclick = installer;
    document.getElementById('ax-later').onclick = fermer;
    sheet.classList.add('show');
  }
  function consignes() {
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    contenu.innerHTML = (ios
      ? '<ol><li>Ouvre ce lien dans <b>Safari</b>.</li><li>Appuie sur <b>Partager</b> (le carré avec une flèche vers le haut).</li><li>Choisis <b>« Sur l\\'écran d\\'accueil »</b>, puis <b>Ajouter</b>.</li></ol>'
      : '<ol><li>Appuie sur les <b>trois points ⋮</b> en haut à droite de Chrome.</li><li>Choisis <b>« Installer l\\'application »</b> ou <b>« Ajouter à l\\'écran d\\'accueil »</b>.</li><li>Confirme avec <b>Installer</b>.</li></ol>') +
      '<p>Si l\\'icône <b>AX</b> est déjà sur ton écran d\\'accueil, l\\'application est installée : ouvre-la depuis là.</p>' +
      '<button type="button" class="ax-ok" id="ax-later">J\\'ai compris</button>';
    document.getElementById('ax-later').onclick = fermer;
    sheet.classList.add('show');
  }
  function installer() {
    if (differe) {
      var p = differe; differe = null; fermer();
      p.prompt();
      p.userChoice.then(function (r) { if (r.outcome !== 'accepted') consignes(); }, function () {});
    } else {
      consignes();
    }
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); differe = e; });
  window.addEventListener('appinstalled', function () { differe = null; fermer(); majBarre(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) fermer(); });
  document.getElementById('ax-bar-btn').onclick = installer;
  majBarre();
  if (!installee() && !/(^#?|[#&])shop=/.test(location.hash)) {
    // Laisse à Chrome le temps d'annoncer s'il peut installer directement.
    setTimeout(proposer, 1200);
  }
})();
</script>
<!-- PWA-END -->
`;

if (!/<\/head>/i.test(html) || !/<\/body>/i.test(html)) {
  console.error('Balises </head> ou </body> introuvables : injection manuelle nécessaire.');
  process.exit(1);
}
// Retire d'éventuelles balises déjà présentes en double.
html = html.replace(/<link[^>]+rel=["']manifest["'][^>]*>\s*/gi, '')
           .replace(/<meta[^>]+name=["']theme-color["'][^>]*>\s*/gi, '')
           .replace(/<meta[^>]+name=["']apple-mobile-web-app-(capable|title)["'][^>]*>\s*/gi, '');
html = html.replace(/<\/head>/i, head + '</head>').replace(/<\/body>(?![\s\S]*<\/body>)/i, body + '</body>');

await writeFile(join(root, 'docs', 'index.html'), html, 'utf8');
console.log('docs/index.html écrit (' + Buffer.byteLength(html) + ' octets).');
