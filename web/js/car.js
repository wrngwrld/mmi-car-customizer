// The customizer opened from the MMI over the car's Wi-Fi (wifi_card/): the originals come from the SD card in the car,
// and the finished look goes back to it, where the installer takes over.

import { MODELS } from './models.js';
import { choose, newer } from './versions.js';
import { originalsFrom, sha256 } from './pack.js';
import { strFromU8, unzipSync } from '../vendor/fflate.js';

/** opened from the MMI? */
export const IN_CAR = typeof location !== 'undefined' && new URLSearchParams(location.search).has('car');

/** the page inside the Android app (app/android): it says so in the browser's name */
const ANDROID = typeof document !== 'undefined' && / MMI-App$/.test(navigator.userAgent);
/** the page inside one of the apps: it has all of itself on the phone, and what else belongs on a card (data/card.json). ?app: for tests */
export const APP = typeof location !== 'undefined' && (location.protocol === 'mmi:' || ANDROID || new URLSearchParams(location.search).has('app'));

// The apps cannot download from the page's own address (a picture from the MMI, a log), and Android's not out of the page's memory either: so the page gets the file itself. The iPhone takes it out of
// its memory, Android is given it and asks where to put it
if (APP) document.addEventListener('click', async (e) => {
  const a = e.target.closest?.('a[download]'); if (!a?.href || (!ANDROID && a.href.startsWith('blob:'))) return;
  e.preventDefault(); const name = a.download, from = a.href;
  try {
    const got = await fetch(from); if (!got.ok) throw new Error(`The file did not arrive (${got.status})`); const body = await got.blob();
    if (ANDROID) { await fetch('/app/save/' + encodeURIComponent(name), { method: 'POST', body }); return; }
    const to = Object.assign(document.createElement('a'), { href: URL.createObjectURL(body), download: name }); document.body.append(to); to.click(); to.remove(); setTimeout(() => URL.revokeObjectURL(to.href), 60000);
  } catch (x) { alert(x.message); }
}, true);

/** started again on the MMI, the script has a new PIN and does not know this page any more: back to where the PIN is entered.
 *  Asks every few seconds while the page is to be seen, and at once when one comes back to it */
export function watchPin() {
  let asking = false, timer = 0;
  const look = async () => {
    if (asking) return;
    asking = true; clearTimeout(timer);
    if (document.visibilityState === 'visible') {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 10000);
      try { if ((await fetch('/version', { cache: 'no-store', signal: stop.signal })).status === 403) location.replace('/'); } catch { /* no answer: out of reach, or it is busy */ }
      clearTimeout(t);
    }
    asking = false; timer = setTimeout(look, 5000);
  };
  document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
  look();
}

/** one of the originals from the card (Uint8Array), or null if it is not there. name: with its ending; progress(0..1) */
export async function original(name, progress = () => {}) {
  const r = await fetch('/original/' + name);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 403 ? 'the MMI asks for the PIN again' : `${name}: error ${r.status}`);
  const all = +r.headers.get('Content-Length'), out = new Uint8Array(all), from = r.body.getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await from.read();
    if (done) break;
    if (n + value.length > all) throw new Error(name + ': more than expected');
    out.set(value, n);
    n += value.length;
    progress(n / all);
  }
  if (n !== all) throw new Error(name + ' did not arrive whole');
  return out;
}

/** sends the look and starts the installer. files: [[name, bytes, sha256]]; left: names of the files that belong to another mod
 *  and stay; from: "NAME:SHA256 ...", as for customScript in pack.js; progress(sent, all) in bytes */
export async function install(car, files, left, from, progress) {
  const news = APP ? await cardNews().catch(() => null) : null, card = news?.latest && news.along ? await ownFiles().catch(() => []) : [];
  const size = card.reduce((n, [, b]) => n + b.length, 0), all = files.reduce((n, [, b]) => n + b.length, size);
  let sent = 0;
  // the app is newer than the card: the card's update goes along. If it does not arrive, the look is installed all the same
  if (card.length) try { await send(news.latest, card, () => {}, '/update/keep', (n) => progress(n, all)); } catch (e) { console.warn(e.message); }
  sent = size;
  for (const [name, bytes, sha] of files) {
    let answer;
    for (let attempt = 0; answer !== sha; attempt++) {                       // the MMI answers with the checksum of what arrived
      if (attempt === 3) throw new Error(`${name} did not arrive (${answer}). Nothing was installed.`);
      answer = await put('/look/' + name, bytes, (n) => progress(sent + n, all)).catch((e) => e.message);
    }
    sent += bytes.length;
  }
  const has = (name) => (files.some(([n]) => n === name) ? 1 : 0);
  await order('/install', `car=${car}&boot=${has('boot.canim')}&menu=${has('menu_background.mod.png')}&own=${has('own_menus.pack')}${left.length ? '&left=' + left.join(',') : ''}${from ? '&from=' + from.split(' ').join(',') : ''}`);
}
export const restore = (car) => order('/restore', `car=${car}`);

async function order(path, body) {
  const r = await fetch(path, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' } });
  if (!r.ok) throw new Error(`the MMI says: ${await r.text()}`);
}

function put(path, bytes, progress) {            // XMLHttpRequest: fetch does not tell how much is sent
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('PUT', path);
    x.timeout = 180000;
    x.upload.onprogress = (e) => progress(e.loaded);
    x.onload = () => (x.status === 200 ? ok(x.responseText) : no(new Error(x.responseText || 'error ' + x.status)));
    x.onerror = () => no(new Error('no connection'));
    x.ontimeout = () => no(new Error('too slow'));
    x.send(bytes);
  });
}

const REPO = 'wrngwrld/mmi-car-customizer';

export const cardVersion = () => fetch('/version').then((r) => (r.ok ? r.text() : '')).then((t) => t.trim()).catch(() => '');

/** {online, card, latest}: is there a newer release than the one on the card? latest: its version, or null. betas: test versions count too */
export async function findUpdate(betas) {
  const card = await cardVersion();
  for (let attempt = 0; attempt < 3; attempt++) {                          // the internet in a car comes and goes
    if (attempt) await new Promise((ok) => setTimeout(ok, 5000));
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 10000);
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { cache: 'no-store', signal: stop.signal });
      if (!r.ok) continue;
      return { online: true, card, latest: choose(await r.json(), card, betas) };
    } catch { /* once more */ } finally { clearTimeout(t); }
  }
  return { online: false, card, latest: null };
}

/** the phone downloads a release's files from GitHub and sends them to the card. progress(text) */
export async function update(version, progress) {
  const get = async (path) => {
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${version}/${path}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${path}: not found in ${version}`);
    return new Uint8Array(await r.arrayBuffer());
  };
  const list = new TextDecoder().decode(await get('wifi_card/files.txt')).split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split(' '));
  const files = [];
  for (const [from, to] of list) { progress(`Downloading ${files.length + 1} of ${list.length}`); files.push([to, await get(from)]); }
  await send(version, files, progress);
}

/** a release's a4carmenu-wifi-card-VERSION.zip, downloaded before: {version, files: [[place in mod/, bytes]]}. For garages without internet */
export function readCard(zip) {
  let all;
  try { all = unzipSync(zip, { filter: (f) => /(^|\/)(mod|Launcher)\//.test(f.name) && !/(^|\/)(__MACOSX\/|\._|\.DS_Store)|\/$/.test(f.name) && f.originalSize < 4e6 }); } catch { throw new Error('This is not a whole zip file. Download it again.'); }
  const names = Object.keys(all), at = names.find((n) => /(^|\/)mod\/a4carmenu\/VERSION$/.test(n)), root = at && at.slice(0, -'a4carmenu/VERSION'.length);
  const text = (n) => (all[root + n] ? strFromU8(all[root + n]).trim() : '');
  if (!at || text('a4carmenu/MODE') !== 'wifi') throw new Error('This is not the Wi-Fi card. The right file is called a4carmenu-wifi-card-… .zip.');
  const files = names.filter((n) => n.startsWith(root)).map((n) => [n.slice(root.length), all[n]]).filter(([to]) => !/^a4carmenu\/(MODE|VERSION)$/.test(to));
  for (const n of ['custom.sh', 'command.sh', 'a4carmenu/server.py', 'a4carmenu/update.sh', 'a4carmenu/web/index.html']) if (!files.some(([to]) => to === n)) throw new Error(`${n} is missing in this file. Download it again.`);
  return { version: text('a4carmenu/VERSION'), files };
}

/**
 * A look that was built on a computer ("Build package" in the customizer, the SD card zip), to send to the MMI from the Tools page
 * without drawing anything on the phone. -> {car, files: [[name, bytes, sha256]], left: names it leaves out, another mod's, from} for install()
 */
export async function readLook(zip) {
  let all;
  try { all = unzipSync(zip, { filter: (f) => /(^|\/)mod\/a4carmenu\/[^/]+$/.test(f.name) && !/(^|\/)(__MACOSX\/|\._|\.DS_Store)/.test(f.name) && f.originalSize < 4e7 }); } catch { throw new Error('This file is not a zip that the customizer made.'); }
  const mine = Object.entries(all).map(([n, b]) => [n.slice(n.lastIndexOf('/') + 1), b]).filter(([n]) => /\.mod\.kzb$|^(boot\.canim|menu_background\.mod\.png|own_menus\.pack)$/.test(n));
  const cars = mine.map(([n]) => (n.match(/^CARMENU_(AU\d{3})\.mod\.kzb$/) || [])[1]).filter((id) => MODELS[id]);          // the other names can be another car's: the allroad's parking aid is the Avant's
  const strange = mine.some(([n]) => n.endsWith('.kzb') && !MODELS[cars[0]]?.files.includes(n.slice(0, -'.mod.kzb'.length)));
  if (cars.length !== 1 || strange) throw new Error('This zip has no finished look in it. Take the one from "Build package" on the customizer\'s page.');
  if (!mine.some(([n]) => n === `MAINWIZARD_${cars[0]}.mod.kzb`)) throw new Error('This zip is missing the car menu or the main menu.');
  const left = MODELS[cars[0]].files.filter((n) => !mine.some(([m]) => m === n + '.mod.kzb'));
  const was = Object.fromEntries(Object.entries(all).filter(([n]) => n.endsWith('.orig.kzb')).map(([n, b]) => [n.slice(n.lastIndexOf('/') + 1, -'.orig.kzb'.length), b]));          // the originals it was made from are in it
  return { car: cars[0], left, from: await originalsFrom(MODELS[cars[0]], was), files: await Promise.all(mine.map(async ([n, b]) => [n, b, await sha256(b)])) };
}

// ---- the app brings the card's next version along
const WITH_LOOK = 'v1.9-beta23';                                             // since then a card takes its update together with a look
let own;
export const ownCard = () => (own ??= fetch('data/card.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
/** the version of this page: on the card the card's, else what it was published with */
export const pageVersion = async () => (IN_CAR && !APP ? cardVersion() : (await ownCard())?.version || '');
/** {card, mine, latest, along}: the versions of the card and of this app; latest: the app's, if the card is older; along: the card can take it together with a look */
export async function cardNews() {
  const [card, mine] = await Promise.all([cardVersion(), ownCard()]), v = mine?.version || '';
  return { card, mine: v, latest: card && newer(v, card) ? v : null, along: !newer(WITH_LOOK, card) };
}
async function ownFiles() {
  const { files, scripts } = await ownCard();
  return [...Object.entries(scripts).map(([to, text]) => [to, new TextEncoder().encode(text)]), ...await Promise.all(files.map(async ([from, to]) => {
    const r = await fetch(from); if (!r.ok) throw new Error(`${from} is missing in the app`); return [to, new Uint8Array(await r.arrayBuffer())];
  }))];
}
/** only the card's update, out of the app */
export const updateFromApp = async (progress) => send((await ownCard()).version, await ownFiles(), progress);

/** sends a version to the card and has it put in place, or keeps it for the look that follows (/update/keep). files: [[place in mod/, bytes]]; bytes(sent) */
export async function send(version, files, progress, where = '/update', bytesSent = () => {}) {
  let before = 0;
  for (const [i, [to, bytes]] of files.entries()) {
    progress(`Sending ${i + 1} of ${files.length} to the MMI`);
    const sha = await sha256(bytes);
    let answer;
    for (let attempt = 0; answer !== sha; attempt++) {
      if (attempt === 3) throw new Error(`${to} did not arrive (${answer}). The card is unchanged.`);
      answer = await put('/update/' + i, bytes, (n) => bytesSent(before + n)).catch((e) => e.message);
    }
    before += bytes.length;
  }
  await order(where, [version, ...files.map(([to], i) => `${i} ${to}`)].join('\n'));
}
