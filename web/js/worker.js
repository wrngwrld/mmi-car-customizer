// What takes long, off the page's thread, so that the page answers while it is calculated: checksums, the chosen wheels for
// the preview (which the graphics card paints), and building the files. (On the MMI's page Safari runs JavaScript without
// its compiler, many times slower than elsewhere.)
import { baseCar, bodyTexture, bootFile, buildFile, menuFile, ownMenuPart, ownMenuPictures, paintRegions } from './build.js';
import { LETTERS, PAGES, menusPack, unpackFiles } from './menus.js';
import { MODELS } from './models.js';
import { sha256 } from './pack.js';

const originals = {};
let wheels, fixed;

/** the meshes with the chosen wheels and bumpers, the body texture with them, and what its texels are */
function prepare({ car, opts }) {
  const carmenu = originals['CARMENU_' + car], base = baseCar(carmenu, MODELS[car], opts, (id) => originals['CARMENU_' + id], wheels);
  self.postMessage({ ready: car, tires: base.car.mesh('Tires'), glas: base.car.mesh('Glas'), exterior: base.car.mesh('Exterior'), ...(opts.glassRoof ? { interior: base.car.mesh('Interior') } : {}), body: bodyTexture(base.car, base.atlas || undefined, opts), region: paintRegions(base.car) });
}

/** one of buildParts: a file of the car, 'boot', 'background' (of Audi's menus) or a letter: one design of the own menus */
async function task({ car, opts, name }) {
  const model = MODELS[car], log = (text) => self.postMessage({ log: text });
  if (LETTERS.includes(name) || name === PAGES) return ownMenuPart(originals, model, wheels, opts, name);
  if (name === 'boot') { log('boot animation'); return bootFile(originals, model, wheels, opts); }
  if (name === 'background') return menuFile(originals, opts);
  return buildFile(originals, model, wheels, opts, name, log);
}

/** looks from a test version, wherever it runs: the MMI keeps what the car says about its lamps, for the log on the card (OwnLights) */
const TEST = { 'record.txt': new TextEncoder().encode('1\n') };
/** values from an OBD adapter: the menus wait for the app on a phone (OwnObd) */
const OBD = { 'obd.txt': new TextEncoder().encode('auto\n') };
/** the engine speed at which the shift lights flash (OwnGauges) */
const lights = (rpm) => (rpm >= 2000 && rpm <= 9500 ? { 'shift.txt': new TextEncoder().encode(`${Math.round(rpm)}\n`) } : {});
/** the finished parts of the own menus as one file */
const pack = ({ parts, design, screen, test, obd, shift }) => menusPack(parts, design, { ...unpackFiles(fixed), ...(test ? TEST : {}), ...(obd ? OBD : {}), ...lights(shift) }, screen);

self.onmessage = async ({ data: m }) => {
  try {
    if (m.wheels) wheels = m.wheels;
    if (m.sport) Object.assign(wheels.sport, m.sport);
    if (m.menus) fixed = m.menus;
    if (m.add) Object.assign(originals, m.add);
    if (m.hash) self.postMessage({ hashed: m.id, sha: await sha256(m.hash) });
    if (m.prepare) prepare(m.prepare);
    if (m.design) self.postMessage({ designed: m.design, ...ownMenuPictures(originals, MODELS[m.design.car], wheels, m.design.opts) });
    if (m.task) self.postMessage({ done: m.task.name, result: await task(m.task) });
    if (m.pack) self.postMessage({ done: 'pack', result: pack(m.pack) });
  } catch (err) {
    self.postMessage({ error: String(err && err.message ? err.message : err), of: m.task || m.pack ? 'build' : m.design ? 'design' : 'preview' });
  }
};
