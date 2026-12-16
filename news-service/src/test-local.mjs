import { buildDigest, fetchSection, SECTIONS } from './api/_news-lib.js';
import fs from 'node:fs';
const model = process.argv[2] || 'grok-4.7', only = process.argv[3];
const t = Date.now();
if (only) { const r = await fetchSection(SECTIONS.find((s) => s.key === only), { apiKey: process.env.XAI_API_KEY, model }); console.log(JSON.stringify(r, null, 1)); }
else { const { digest, report } = await buildDigest({ apiKey: process.env.XAI_API_KEY, model }); fs.writeFileSync('sample-digest.json', JSON.stringify(digest, null, 1)); console.log(report, (Date.now() - t) / 1000); }
