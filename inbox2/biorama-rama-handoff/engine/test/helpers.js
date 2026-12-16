import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const BOWL = fileURLToPath(new URL('../../bowl/', import.meta.url));

export const SAMPLE = {
  '{{OWNER_NAME}}': 'Kai',
  '{{OWNER_TAGLINE}}': 'Fruit, cats and loud music',
  '{{OWNER_BIO}}': 'I grow berries on the side of a volcano.',
  '{{BOWL_DOMAIN}}': 'kai.space',
  '{{BOWL_PUBLIC_KEY}}': 'ed25519:kai-public-key',
  '{{CREATED_DATE}}': '2026-10-13T09:00:00-10:00'
};

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// The bowl template with the six placeholders filled in, as the claim flow would.
export function bowlFiles() {
  const files = {};
  for (const full of walk(BOWL)) {
    let text = readFileSync(full, 'utf8');
    for (const [k, v] of Object.entries(SAMPLE)) text = text.split(k).join(v);
    files[relative(BOWL, full).split('\\').join('/')] = text;
  }
  return files;
}

export function texts(result) { return result.messages.map((m) => m.text).join(' | '); }
export function types(result) { return result.messages.map((m) => m.type); }
export function first(result, type) { return result.messages.find((m) => m.type === type); }

export function fixedClock(iso = '2026-10-13T12:00:00-10:00') {
  let t = Date.parse(iso);
  return () => new Date((t += 1000));
}
