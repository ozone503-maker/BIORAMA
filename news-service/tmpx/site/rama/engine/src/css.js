// Small, careful edits to theme.css.
// Rama changes :root color variables in place and keeps his other rules inside one
// clearly marked block at the bottom, so the owner can see (and delete) exactly
// what he added.

const START = '/* rama:start (Rama keeps his additions here. Edit or delete freely.) */';
const END = '/* rama:end */';

export function getVar(css, name) {
  const m = css.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`));
  return m ? m[1].trim() : null;
}

export function setVar(css, name, value) {
  const re = new RegExp(`(--${name}\\s*:\\s*)([^;]+)(;)`);
  if (re.test(css)) return css.replace(re, `$1${value}$3`);
  return css.replace(/:root\s*\{/, `:root {\n  --${name}: ${value};`);
}

function readBlock(css) {
  const s = css.indexOf(START);
  const e = css.indexOf(END);
  if (s === -1 || e === -1 || e < s) return { before: css.replace(/\s*$/, '\n'), rules: [] };
  const inner = css.slice(s + START.length, e);
  const rules = [];
  const re = /([^{}]+)\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(inner))) {
    const selector = m[1].trim();
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const i = d.indexOf(':');
      return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
    });
    rules.push({ selector, decls });
  }
  return { before: css.slice(0, s).replace(/\s*$/, '\n'), after: css.slice(e + END.length), rules };
}

function writeBlock(parts) {
  const body = parts.rules
    .filter((r) => r.decls.length)
    .map((r) => `${r.selector} { ${r.decls.map(([p, v]) => `${p}: ${v};`).join(' ')} }`)
    .join('\n');
  const after = (parts.after || '').replace(/^\s*/, '');
  return `${parts.before}\n${START}\n${body}\n${END}\n${after}`.replace(/\n{3,}/g, '\n\n');
}

// value null removes the declaration.
export function setRule(css, selector, prop, value) {
  const parts = readBlock(css);
  let rule = parts.rules.find((r) => r.selector === selector);
  if (!rule) { rule = { selector, decls: [] }; parts.rules.push(rule); }
  rule.decls = rule.decls.filter(([p]) => p !== prop);
  if (value !== null) rule.decls.push([prop, value]);
  return writeBlock(parts);
}

export function getRule(css, selector, prop) {
  const rule = readBlock(css).rules.find((r) => r.selector === selector);
  const d = rule && rule.decls.find(([p]) => p === prop);
  return d ? d[1] : null;
}

// ---- color math ----

export function hexToHsl(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let hue = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue *= 60;
  }
  return [hue, s, l];
}

export function hslToHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

export function shade(hex, deltaL) {
  if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(hex || '')) return hex;
  const [h, s, l] = hexToHsl(hex);
  return hslToHex(h, s, Math.max(0.02, Math.min(0.97, l + deltaL)));
}

export const COLOR_NAMES = {
  teal: '#008080', amber: '#fcae4c', gold: '#e6b422', orange: '#f28c28', red: '#d64545',
  pink: '#ff6fa8', purple: '#8e5bd9', lavender: '#b9a3e3', blue: '#3a7bd5', navy: '#1b2a4a',
  green: '#3fa34d', mint: '#7fd8b4', black: '#0b0b0b', white: '#fafafa', cream: '#f5efe4',
  brown: '#7a4e2d', coral: '#ff7f61', yellow: '#f5d142', gray: '#8a8a8a', grey: '#8a8a8a'
};
