// Test automatique PWA (Chrome headless + protocole DevTools, sans dépendance).
// Prérequis : serveur lancé (node tools/serve.mjs 8765).
// Usage : node tools/test-pwa.mjs [url] [chemin-chrome]
// Vérifie : manifest installable (erreurs d'installabilité), service worker actif,
// mise en cache, rechargement HORS LIGNE avec route #/accueil et #shop=…
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] || 'http://localhost:8765/';
const chrome = process.argv[3] || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = mkdtempSync(join(tmpdir(), 'axpwa-'));
const port = 9333;
const proc = spawn(chrome, [`--remote-debugging-port=${port}`, '--headless=new', `--user-data-dir=${profile}`,
  '--no-first-run', '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let targets;
for (let i = 0; i < 50 && !targets; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${name}${detail ? ' — ' + detail : ''}`); };

await send('Page.enable'); await send('Network.enable');
await send('Page.navigate', { url: url + '#/accueil' }); await sleep(2500);

const inst = await send('Page.getInstallabilityErrors');
const errs = inst.result?.installabilityErrors || [];
check('Manifest installable (aucune erreur)', errs.length === 0, errs.map((e) => e.errorId).join(', '));
const man = await send('Page.getAppManifest');
check('Manifest lu sans erreur', man.result && !(man.result.errors || []).length && /AXENDIA IA START/.test(man.result.data || ''));

const sw = await evalJs(`navigator.serviceWorker.ready.then(r => r.active.state === 'activated' ? 'activated' : new Promise(ok => r.active.addEventListener('statechange', e => ok(e.target.state))))`);
check('Service worker actif', sw === 'activated', String(sw));
await evalJs(`new Promise(r => navigator.serviceWorker.controller ? r() : navigator.serviceWorker.addEventListener('controllerchange', r))`);
// Recharger une fois pour que la page soit contrôlée par le SW.
await send('Page.reload'); await sleep(1500);
const cached = await evalJs(`caches.keys().then(k => caches.open(k[0]).then(c => c.keys())).then(r => r.map(x => new URL(x.url).pathname))`);
check('Fichiers en cache', Array.isArray(cached) && cached.some((p) => p.endsWith('/index.html')) && cached.some((p) => p.endsWith('icon-512.png')), JSON.stringify(cached));

await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
for (const hash of ['#/accueil', '#shop=TEST']) {
  await send('Page.navigate', { url: url + hash }); await sleep(1500);
  const title = await evalJs('document.title');
  const h = await evalJs('location.hash');
  check(`Hors ligne : ouverture de ${hash}`, title.startsWith('AXENDIA IA START') && h === hash, `titre="${title}"`);
}
await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

ws.close(); proc.kill(); await sleep(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
const ko = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - ko}/${results.length} vérifications réussies.`);
process.exit(ko ? 1 : 0);
