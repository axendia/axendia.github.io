// Tests fonctionnels v1.2 (Mes 4 essentiels, vérificateur, prompteur, relance 30 jours).
// Prérequis : serveur lancé. Usage : node tools/test-v12.mjs [url] [dossier-captures]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] || 'http://localhost:8765/';
const outDir = process.argv[3];
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9335, prof = mkdtempSync(join(tmpdir(), 'axv12-'));
const proc = spawn(chrome, [`--remote-debugging-port=${port}`, '--headless=new', `--user-data-dir=${prof}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tg; for (let i = 0; i < 50 && !tg; i++) { try { tg = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); } }
const ws = new WebSocket(tg.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); const erreurs = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') erreurs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') erreurs.push(m.params.args.map((a) => a.value || a.description).join(' '));
  if (pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return 'ERREUR: ' + r.result.exceptionDetails.exception?.description; return r.result?.result?.value; };
const shot = async (n) => { if (!outDir) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(outDir, n), Buffer.from(r.result.data, 'base64')); };
const res = []; const check = (n, ok, d = '') => { res.push(ok); console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${n}${d ? ' — ' + d : ''}`); };
const clic = (sel) => ev(`(function(){var b=document.querySelector(${JSON.stringify(sel)}); if(!b) return false; b.click(); return true;})()`);
const fermerInvite = () => ev(`(function(){var b=document.getElementById('ax-later'); if(b && document.getElementById('ax-sheet').classList.contains('show')) b.click();})()`);

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
// Profil de test (données locales du navigateur de test uniquement)
await send('Page.navigate', { url: url + 'manifest.json' }); await sleep(800);
await ev(`localStorage.setItem('axendia-start-v1', JSON.stringify({consent:true, profil:{prenom:'Awa',nom:'Test',activite:'Awa Beauté',secteur:'',produit:'Savon',pays:'225',tel:'0708091011',ville:'Abidjan',logo:''}, act:{slogan:'',description:'',cible:'',argument:'',offre:'',existe:false}, fb:{lien:''}, produits:[], clients:[], defi:{}, compteurs:{affiches:0}, cree:Date.now()}))`);
await send('Page.navigate', { url: url + '#/accueil' }); await ev(`new Promise(r => { const t0 = Date.now(); (function w(){ if (/Mes 4 essentiels|Mon défi/.test(document.body.innerText) || Date.now() - t0 > 10000) r(); else setTimeout(w, 200); })(); })`); await sleep(1300); await fermerInvite();
check('Accueil : tuile « Mes 4 essentiels » présente', await ev(`!!document.querySelector('a[href="#/essentiels"]') || /Mes 4 essentiels/.test(document.body.innerText)`), await ev(`location.href + ' | ' + ((document.querySelector('h1,h2,h3')||{}).textContent||'') + ' | stockage: ' + (localStorage.getItem('axendia-start-v1')||'vide').slice(0,40)`));
await shot('v12-1-accueil.png');

await send('Page.navigate', { url: url + '#/essentiels' }); await sleep(1200); await fermerInvite();
const essInfo = await ev(`({titre: (document.querySelector('.card h3')||{}).textContent, prix: (document.querySelector('.price')||{}).textContent, puces: document.querySelectorAll('[data-esel]').length, statuts: document.querySelectorAll('[id^=e-st]').length})`);
check('Mes 4 essentiels : page affichée (4 produits + routine)', essInfo.puces === 5 && /Aloe Lips/.test(essInfo.titre), JSON.stringify(essInfo));
await shot('v12-2-essentiels.png');
for (const sel of ['bright', 'shield', 'savon', 'routine']) {
  await clic(`[data-esel="${sel}"]`); await sleep(300);
  const t = await ev(`(document.querySelector('.card h3')||{}).textContent`);
  check(`Essentiel « ${sel} » s'affiche`, !!t && !/undefined/.test(t), t);
}
await clic('[data-esel="lips"]'); await sleep(300);
await clic('[data-eton="tu"]'); await sleep(300);
check('Message au client : passage au tutoiement', await ev(`/t'en garde/.test(document.getElementById('e-msg').value || document.getElementById('e-msg').textContent)`));
const a1 = await ev(`document.getElementById('e-acc').textContent`); await clic('#e-acc-autre'); await sleep(200);
const a2 = await ev(`document.getElementById('e-acc').textContent`);
check('Accroche : « Une autre » change le texte', a1 !== a2, `${a1} → ${a2}`);

await clic('#pr-go'); await sleep(300);
check('Prompteur : s\'ouvre', await ev(`!!document.getElementById('pr')`));
await clic('#pr-start'); await sleep(4500);
check('Prompteur : plan 1 sans parole (montrer le produit)', /montre le produit/.test(await ev(`document.getElementById('pr-s').textContent`)));
await sleep(3000);
const prTxt = await ev(`document.getElementById('pr-s').textContent`);
check('Prompteur : affiche le plan 2 avec la phrase à dire', /harmattan/i.test(prTxt), prTxt);
await shot('v12-3-prompteur.png');
await clic('#pr-x'); await sleep(200);
check('Prompteur : se ferme', await ev(`!document.getElementById('pr')`));

await clic('[data-esel="routine"]'); await sleep(300); await clic('[data-essadd="routine"]'); await sleep(300);
check('Routine : les 4 produits ajoutés à la boutique', await ev(`JSON.parse(localStorage.getItem('axendia-start-v1')).produits.length`) === 4);
await clic('#cat-add');
await send('Page.navigate', { url: url + '#/boutique' }); await sleep(800);
await clic('#cat-add'); await sleep(300);
check('Boutique : « Ajouter les 4 essentiels » sans doublon', await ev(`JSON.parse(localStorage.getItem('axendia-start-v1')).produits.length`) === 4);
await clic('#b-gen'); await sleep(800);
const lien = await ev(`(document.querySelector('#b-res input, #b-res textarea, #b-res a')||{}).value || (document.querySelector('#b-res a')||{}).href || ''`);
check('Boutique : lien public généré', /#shop=/.test(lien), (lien || '').slice(0, 60) + '…');

await send('Page.navigate', { url: url + '#/essentiels' }); await sleep(800);
await clic('[data-esel="lips"]'); await sleep(300); await clic('#e-aff'); await sleep(1000);
const aff = await ev(`({hash: location.hash, titre: (document.getElementById('af-titre')||{}).value, puces: document.querySelectorAll('[data-acc]').length})`);
check('Affiche : ouverte avec l\'accroche et les accroches prêtes', aff.hash === '#/affiches' && !!aff.titre && aff.puces >= 5, JSON.stringify(aff));
await ev(`(function(){var f=document.getElementById('af-titre'); f.value='Ce savon guérit l\\'acné, résultat garanti'; f.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(300);
const warn = await ev(`document.getElementById('af-warn').textContent`);
check('Vérificateur : signale « guérir », « garanti », « acné »', /guérir/.test(warn) && /garanti/.test(warn) && /acné/.test(warn), warn);
await shot('v12-4-verificateur.png');

await send('Page.navigate', { url: url + '#/clients' }); await sleep(800);
await ev(`(function(){document.getElementById('c-nom').value='Fatou'; document.getElementById('c-prod').value='Baume à lèvres Aloe Lips (4,25 g)'; var s=document.getElementById('c-st'); s.value=[...s.options].map(o=>o.value).find(v=>/confirm/i.test(v))||s.value;})()`);
await clic('#c-add'); await sleep(400);
const cl = await ev(`JSON.parse(localStorage.getItem('axendia-start-v1')).clients[0]`);
const j30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
check('Clients : montant prérempli 3 500 F et rappel à 30 jours', cl && cl.montant === 3500 && cl.relance === j30, JSON.stringify(cl));

await send('Page.navigate', { url: url + '#/parametres' }); await sleep(800);
check('Paramètres : version 1.2 affichée', await ev(`/version 1\\.2/.test(document.body.innerText)`));
check('Bouton d\'installation toujours présent', await ev(`getComputedStyle(document.getElementById('ax-bar')).display === 'block'`));
check('Aucune erreur JavaScript', erreurs.length === 0, erreurs.join(' | '));

ws.close(); proc.kill(); await sleep(400); try { rmSync(prof, { recursive: true, force: true }); } catch {}
const ko = res.filter((x) => !x).length;
console.log(`\n${res.length - ko}/${res.length} vérifications réussies.`);
process.exit(ko ? 1 : 0);
