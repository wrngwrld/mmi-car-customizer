// The page in other languages. The page itself stays English: what it shows is looked up by its English words in
// js/lang/, also what the scripts put there later. What is not found stays as it is. Values that the code reads back
// (values, data-v, ids), file names, code and the build log are never touched.

import { APP } from './car.js';
import * as de from './lang/de.js';
import * as fr from './lang/fr.js';
import * as pl from './lang/pl.js';

const LANGS = { en: null, de, pl, fr };
const SKIP = 'script,style,pre,code,textarea,[translate="no"]';
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
const kept = localStorage.getItem('a4carmenu.lang') || (navigator.language || '').slice(0, 2).toLowerCase();
// in the apps the page is behind their own controls, which read its English (app/Shared/native.js)
let lang = !APP && LANGS.hasOwnProperty(kept) ? kept : 'en';

/** one line of the page in the chosen language: as a whole, by a pattern, or sentence by sentence */
export function translate(s) {
  const dict = LANGS[lang];
  if (!dict) return s;
  if (dict.words.hasOwnProperty(s)) return dict.words[s];
  for (const [pattern, to] of dict.patterns) {
    if (pattern.test(s)) return s.replace(pattern, typeof to === 'string' ? to : (all, ...groups) => to(translate, ...groups));
  }
  const sentences = s.replace(/([.?!…]) (?=[A-Z])/g, '$1\n').split('\n');
  return sentences.length > 1 ? sentences.map(translate).join(' ') : s;
}

// each text node's and attribute's English, and what has been put there instead
const texts = new WeakMap(), attributes = new WeakMap();

/** now: what is there. Returns what belongs there, and remembers its English in was */
function said(map, key, now) {
  const was = map.get(key), en = was && was.out === now ? was.en : now, line = en.trim().replace(/\s+/g, ' ');
  const to = line && translate(line), out = to === line ? en : en.match(/^\s*/)[0] + to + en.match(/\s*$/)[0];
  map.set(key, { en, out });
  return out;
}

function text(node) {
  const parent = node.parentElement;
  // an option without a value of its own has its text as its value
  if (!parent || parent.closest(SKIP) || (parent.tagName === 'OPTION' && !parent.hasAttribute('value'))) return;
  const out = said(texts, node, node.nodeValue);
  if (out !== node.nodeValue) node.nodeValue = out;        // only a change: the observer sees this one too
}

function attribute(element, name) {
  const now = element.getAttribute(name);
  if (now === null || element.closest(SKIP)) return;
  if (!attributes.has(element)) attributes.set(element, new Map());
  const out = said(attributes.get(element), name, now);
  if (out !== now) element.setAttribute(name, out);
}

function walk(node) {
  if (node.nodeType === Node.TEXT_NODE) text(node);
  if (node.nodeType !== Node.ELEMENT_NODE || node.matches(SKIP)) return;
  for (const name of ATTRS) attribute(node, name);
  for (const child of node.childNodes) walk(child);
}

function choose(to) {
  lang = to;
  document.documentElement.lang = lang;
  walk(document.documentElement);
}

const chooser = document.getElementById('lang');
chooser.hidden = APP;
chooser.value = lang;
chooser.onchange = () => { localStorage.setItem('a4carmenu.lang', chooser.value); choose(chooser.value); };

if (!APP) {
  for (const name of ['alert', 'confirm']) { const ask = window[name].bind(window); window[name] = (m) => ask(translate(String(m))); }
  new MutationObserver((changes) => {
    for (const c of changes) {
      if (c.type === 'characterData') text(c.target);
      else if (c.type === 'attributes') attribute(c.target, c.attributeName);
      else for (const node of c.addedNodes) walk(node);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  choose(lang);
}
