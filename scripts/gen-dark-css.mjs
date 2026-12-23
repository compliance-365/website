#!/usr/bin/env node
/* Builds public/assets/dark.css (the hand-written src/styles/dark.css plus the generated twins): the dark-mode twin of every light
 * colour the site's own stylesheets set.
 *
 * Why generated: the light pages hard-code hundreds of cream, white and
 * ink colours across ~45 <style> blocks. Listing them by hand would go
 * stale the first time someone adds a card. This reads every <style>
 * block under src/ and, for each rule that sets a light background, a dark
 * text colour or a light border, writes the same selector again with a
 * dark-mode value, inside @media (prefers-color-scheme: dark).
 *
 * Run automatically before `npm run build` (prebuild) and committed, so
 * `astro dev` and the tests see it too. Needs postcss, which Astro already
 * installs.  node scripts/gen-dark-css.mjs
 */
import postcss from 'postcss';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'public/assets/dark.css');
const SKIP_FILES = new Set(['src/styles/dark.css', 'src/styles/print.css']);

function walk(dir, acc = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(astro|css)$/.test(f)) acc.push(p);
  }
  return acc;
}

/* ── colour helpers ── */
function parseColor(s) {
  s = s.trim().toLowerCase();
  if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  let m = s.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
  }
  m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    if (v.length < 3 || v.some(Number.isNaN)) return null;
    return { r: v[0], g: v[1], b: v[2], a: v[3] === undefined ? 1 : v[3] };
  }
  return null;
}
const lum = ({ r, g, b }) => {
  const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
function hueOf({ r, g, b }) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return { h: 0, chroma: 0 };
  let h;
  if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  h = Math.round(h * 60); if (h < 0) h += 360;
  return { h, chroma: d };
}
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b/g;

const GROUND = { page: '#121110', raised: '#171513', card: '#1E1C1A', track: '#2A2724' };
const LINE = 'rgba(250,247,241,.14)';

function mapBackground(raw) {
  const c = parseColor(raw);
  if (!c || c.a < 0.85) return raw;
  const L = lum(c);
  if (L < 0.55) return raw;
  const { h, chroma } = hueOf(c);
  if (chroma >= 12 && (h < 15 || h > 60)) return `hsla(${h},70%,60%,.12)`; // status tints keep their hue
  if (L >= 0.93) return GROUND.card;
  if (L >= 0.8) return GROUND.raised;
  return GROUND.track;
}
function mapText(raw) {
  const c = parseColor(raw);
  if (c && c.a < 0.85 && c.a > 0 && lum(c) < 0.05) return `rgba(250,247,241,${c.a})`; // translucent ink
  if (!c || c.a < 0.85) return raw;
  const L = lum(c);
  if (L > 0.3) return raw;
  const { h, chroma } = hueOf(c);
  if (chroma >= 50) {
    if (h >= 5 && h <= 40) return '#F0A97F'; // brand orange as text
    if (h >= 80 && h <= 170) return '#86EFAC'; // green
    if (h < 5 || h >= 330) return '#FCA5A5'; // red
    if (h > 40 && h < 80) return '#FCD34D'; // amber
    if (h >= 190 && h <= 260) return '#93C5FD'; // blue
  }
  if (L < 0.12) return L < 0.06 ? '#FAF7F1' : '#C9C4B9';
  return '#A8A398';
}
function mapLine(raw) {
  const c = parseColor(raw);
  if (!c || c.a < 0.85) return raw;
  return lum(c) >= 0.55 ? LINE : raw;
}
const mapAll = (value, fn) => value.replace(COLOR_RE, (m) => fn(m));

/* Selectors inside dark containers set their own colours on purpose. */
const DARK_CTX = /\.(band-dark|on-dark|hero-dk|svc-hero|svc-final-cta|final-cta|footer|dossier|announce|site-header)\b/;

function transformDecls(rule) {
  const out = [];
  let hasBg = false;
  const darkCtx = DARK_CTX.test(rule.selector);
  let brightFill = false;
  rule.walkDecls(/^background(-color)?$/i, (d) => {
    for (const m of d.value.match(COLOR_RE) || []) { const c = parseColor(m); if (c && c.a >= 0.85) { const L = lum(c); if (L >= 0.25 && L < 0.55) brightFill = true; } }
  });
  rule.walkDecls((d) => {
    const p = d.prop.toLowerCase();
    if (d.value.includes('var(') && !/#|rgb|white/.test(d.value)) return;
    if (p.startsWith('--')) {
      const fn = /(^--(bg|card|surface|track|panel)|-(bg|card|surface|track|panel|bg2)$|line2)/.test(p) ? mapBackground
        : /(line|rule|border|hair)/.test(p) ? mapLine
        : /(fg|ink|text|soft|muted|slate|dim|body|head|faint|eyebrow|link|num)/.test(p) ? mapText : null;
      if (!fn) return;
      const v = mapAll(d.value, fn);
      if (v !== d.value) out.push({ prop: d.prop, value: v, changed: true, important: d.important });
      return;
    }
    if (p === 'background' || p === 'background-color') {
      hasBg = true;
      if (/url\(/.test(d.value)) return;
      const v = mapAll(d.value, mapBackground);
      out.push({ prop: d.prop, value: v, changed: v !== d.value, important: d.important });
    } else if ((p === 'fill' || p === 'stroke') && !brightFill) {
      const v = mapAll(d.value, mapText);
      if (v !== d.value) out.push({ prop: d.prop, value: v, changed: true, important: d.important });
    } else if (p === 'color' && !brightFill) {
      /* Inside a dark container the colours are already right; they are
         restated unchanged so they keep beating the generic mapping. */
      /* White text is always meant for a coloured fill (orange chips, dots,
         buttons). Restate it so it beats the grey a plainer base rule gets. */
      const pc = parseColor(d.value.trim());
      if (!darkCtx && pc && pc.a >= 0.85 && lum(pc) >= 0.85) { out.push({ prop: d.prop, value: d.value, changed: false, important: d.important }); hasBg = true; return; }
      const v = darkCtx ? d.value : mapAll(d.value, mapText);
      if (darkCtx || v !== d.value) { out.push({ prop: d.prop, value: v, changed: v !== d.value, important: d.important }); if (darkCtx) hasBg = true; }
    } else if (/^border(-(top|right|bottom|left))?(-color)?$/.test(p) || p === 'outline-color') {
      const v = mapAll(d.value, mapLine);
      if (v !== d.value) out.push({ prop: d.prop, value: v, changed: true, important: d.important });
    }
  });
  return { out, hasBg };
}

const SKIP_AT = /^(keyframes|-webkit-keyframes|font-face|supports)$/;
const blocks = [];
for (const file of [...walk(join(ROOT, 'src')), join(ROOT, 'public/assets/brand.css')]) {
  const rel = relative(ROOT, file);
  if (SKIP_FILES.has(rel)) continue;
  const src = readFileSync(file, 'utf8');
  const styles = file.endsWith('.css') ? [src] : [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  for (const css of styles) {
    let root;
    try { root = postcss.parse(css); } catch { continue; }
    root.walkRules((rule) => {
      if (rule.parent && rule.parent.type === 'atrule' && SKIP_AT.test(rule.parent.name)) return;
      const wraps = [];
      for (let p = rule.parent; p && p.type === 'atrule'; p = p.parent) {
        if (p.name === 'media' && /print|prefers-color-scheme/.test(p.params)) return;
        if (p.name === 'media') wraps.unshift(p.params);
      }
      const { out, hasBg } = transformDecls(rule);
      if (!out.some((d) => d.changed) && !(hasBg && out.length)) return;
      const sels = rule.selectors
        .map((s) => s.replace(/:global\(([^)]*)\)/g, '$1').trim())
        .filter((s) => s && !/^(html|body|:root)$/.test(s) && !/^@/.test(s))
        .map((s) => (/^(html|:root)\b/.test(s) ? s.replace(/^html/, ':root:not(#d)') : `:root:not(#d) ${s}`));
      if (!sels.length) return;
      const body = out.map((d) => `${d.prop}:${d.value}${d.important ? ' !important' : ''}`).join(';');
      let text = `${sels.join(',')}{${body}}`;
      for (const w of wraps.reverse()) text = `@media ${w}{${text}}`;
      blocks.push(text);
    });
  }
}

const header = `/* GENERATED by scripts/gen-dark-css.mjs from src/styles/dark.css and the site's stylesheets.
   Edit src/styles/dark.css, not this file. Loaded only when the device is set to dark. */\n`;
const hand = readFileSync(join(ROOT, 'src/styles/dark.css'), 'utf8');
writeFileSync(OUT, `${header}${hand}\n@media (prefers-color-scheme: dark){\n${[...new Set(blocks)].join('\n')}\n}\n`);
console.log(`gen-dark-css: ${new Set(blocks).size} rules -> ${relative(ROOT, OUT)}`);
