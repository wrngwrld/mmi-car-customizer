// SD card package: the repo's installer (sd_package/mod) with this build's checksums, as a zip.
import { strToU8, zipSync } from '../vendor/fflate.js';
import { sha256js } from './sha256.js';

export async function sha256(bytes) {
  if (!globalThis.crypto?.subtle) return sha256js(bytes);          // an http page
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** "NAME:SHA256 ..." of the originals that are Audi's other version of a file (model.also): the installer lets a look only onto an MMI that has the
 *  same version. '' for the usual firmware */
export async function originalsFrom(model, originals) {
  const from = [];
  for (const [n, sha] of Object.entries(model.also || {})) if (originals[n] && await sha256(originals[n]) === sha) from.push(`${n}:${sha}`);
  return from.join(' ');
}

/**
 * custom.sh for this build: CAR (AU492 ...) and MSHA of every file replaced; the repo's own MSHA goes to OLD, so the package
 * also installs over the repo's version. from: "NAME:SHA256 ...", the originals that are not the usual firmware's (originalsFrom).
 * Everything else (checks, backup, rollback) stays as it is.
 */
export function customScript(template, car, shas, summary, bootSha = '', menuSha = '', ownSha = '', from = '') {
  let s = template;
  if (!/\nCAR=AU492\n/.test(s)) throw new Error('custom.sh: no CAR');
  s = s.replace(/\nCAR=AU492\n/, `\nCAR=${car}\n`);
  for (const name of Object.keys(shas)) {
    const re = new RegExp(`(${name}\\) OSHA=[0-9a-f]{64}\\n\\s+MSHA=)([0-9a-f]{64}|)(?= ;;)`);
    const m = s.match(re);
    if (!m) throw new Error('custom.sh: no MSHA for ' + name);
    const repoSha = m[2];
    s = s.replace(re, `$1${shas[name]}`);
    const old = new RegExp(`(\\n\\s+${name}\\) OLD=")`);
    if (!old.test(s)) throw new Error('custom.sh: no OLD for ' + name);
    if (repoSha) s = s.replace(old, `$1${repoSha} `);
  }
  if (bootSha) {
    if (!/\nBSHA=\n/.test(s)) throw new Error('custom.sh: no BSHA');
    s = s.replace(/\nBSHA=\n/, `\nBSHA=${bootSha}\n`);
  }
  if (menuSha) {
    if (!/\nMENUSHA=\n/.test(s)) throw new Error('custom.sh: no MENUSHA');
    s = s.replace(/\nMENUSHA=\n/, `\nMENUSHA=${menuSha}\n`);
  }
  if (ownSha) {
    if (!/\nOWNSHA=\n/.test(s)) throw new Error('custom.sh: no OWNSHA');
    s = s.replace(/\nOWNSHA=\n/, `\nOWNSHA=${ownSha}\n`);
  }
  if (from) {
    if (!/\nMADEFROM= /.test(s)) throw new Error('custom.sh: no MADEFROM');
    s = s.replace(/\nMADEFROM= +/, `\nMADEFROM="${from}"   `);
  }
  const head = '#!/bin/sh\n';
  if (!s.startsWith(head)) throw new Error('custom.sh: unexpected start');
  return head + `# Made with the a4carmenu customizer: ${summary}\n` + s.slice(head.length);
}

/** zip with mod/ (command.sh, custom.sh, a4carmenu/...) ready to copy onto the M.I.B. card */
export function makeZip({ commandSh, customSh, sha256Py, originals, built, optionsJson, boot = null, menu = null, own = null }) {
  const files = {
    'mod/command.sh': [strToU8(commandSh), { level: 6 }],
    'mod/custom.sh': [strToU8(customSh), { level: 6 }],
    'mod/a4carmenu/MODE': [strToU8('install\n'), { level: 0 }],
    'mod/a4carmenu/sha256.py': [strToU8(sha256Py), { level: 6 }],
    'mod/a4carmenu/options.json': [strToU8(optionsJson), { level: 6 }],
  };
  for (const n of Object.keys(built)) {
    files[`mod/a4carmenu/${n}.orig.kzb`] = [originals[n], { level: 0 }];
    files[`mod/a4carmenu/${n}.mod.kzb`] = [built[n], { level: 0 }];
  }
  if (boot) files['mod/a4carmenu/boot.canim'] = [boot, { level: 0 }];
  if (own) files['mod/a4carmenu/own_menus.pack'] = [own, { level: 0 }];
  if (menu) {
    files['mod/a4carmenu/menu_background.orig.png'] = [originals.menu_background, { level: 0 }];
    files['mod/a4carmenu/menu_background.mod.png'] = [menu, { level: 0 }];
  }
  return zipSync(files);
}
