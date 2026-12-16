// Rama answers questions about Biorama from agent/neighborhood.md, a file in the
// owner's own bowl. No hidden knowledge: change the file and the answer changes.
//
// Each "## Question" section has an "Asked about:" line of words that point to it.
// The best-matching section's text is the answer, word for word.

export function parseKnowledge(text) {
  const sections = [];
  const parts = String(text || '').split(/^## /m).slice(1);
  for (const part of parts) {
    const lines = part.split('\n');
    const question = lines.shift().trim();
    const keyLine = lines.findIndex((l) => /^Asked about:/i.test(l));
    if (keyLine === -1) continue;
    const keys = lines[keyLine].replace(/^Asked about:\s*/i, '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
    const answer = lines.filter((_, i) => i !== keyLine).join('\n').replace(/\*\*/g, '').trim().replace(/\n(?!\n)/g, ' ').replace(/ {2,}/g, ' ');
    if (answer) sections.push({ question, keys, answer });
  }
  return sections;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function looksLikeQuestion(text) {
  const t = String(text || '').trim().toLowerCase();
  return /\?\s*$/.test(t) || /^(how|what|what's|whats|why|where|when|who|can|could|do|does|is|are|will|would|should|tell me about|explain)\b/.test(t);
}

// Returns { question, answer, score } or null.
export function findAnswer(text, sections) {
  const low = ` ${String(text || '').toLowerCase()} `;
  let best = null;
  for (const s of sections) {
    let score = 0;
    for (const k of s.keys) {
      if (new RegExp(`(^|[^a-z0-9])${escape(k)}([^a-z0-9]|$)`).test(low)) score += k.includes(' ') ? 2 : 1;
    }
    if (score && (!best || score > best.score)) best = { question: s.question, answer: s.answer, score };
  }
  return best;
}
