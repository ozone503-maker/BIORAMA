// Builds widget/rama.js: one self-contained file, no imports, no dependencies.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const knowledge = readFileSync(at('../src/knowledge.js'), 'utf8').replace(/^export /gm, '');
const notes = readFileSync(at('../../bowl/agent/neighborhood.md'), 'utf8');
const src = readFileSync(at('../../widget/src/widget.js'), 'utf8');
const body = src
  .replace('/* __KNOWLEDGE_JS__ */', knowledge)
  .replace("/* __NOTES__ */ ''", JSON.stringify(notes));
// One outer function so nothing in here becomes a global on the host page.
const out = `/*! Rama for Biorama. Drop-in: <script src="rama.js" defer></script> */\n(function () {\n'use strict';\nconst __script = document.currentScript;\n${body.replace('const script = document.currentScript ||', 'const script = __script ||')}\n})();\n`;
// ASCII only, so it reads right even when a server forgets to say it's UTF-8.
const ascii = out.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
writeFileSync(at('../../widget/rama.js'), ascii);
writeFileSync(at('../../bowl/rama.js'), ascii); // every bowl ships its own copy, owner-controlled
const sri = 'sha384-' + createHash('sha384').update(ascii).digest('base64');
writeFileSync(at('../../widget/rama.js.sri.txt'), sri + '\n');
console.log(`widget/rama.js ${ascii.length} bytes, ${sri}`);
