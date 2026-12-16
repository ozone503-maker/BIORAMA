// ModelPlanner: open-ended requests ("write a post about my garden in my voice")
// go to a language model. The model's instructions are the bowl's own agent/
// files, read fresh for every job. Nothing else is added except the facts of the
// request (the owner's message and the current state of the files Rama may edit).
// No hidden system prompt: if a behavior matters, it lives in agent/.
//
// The model only proposes. Its changes go through the same gate as everything else.
//
// Not exercised live in this package: there was no API key in the build session.
// The tests cover the request shape and the parsing with a fake transport.

const AGENT_FILES = ['agent/persona.md', 'agent/standing-orders.md', 'agent/takes.md', 'agent/sources.md', 'agent/taste.md', 'agent/boundaries.md', 'agent/neighborhood.md'];

export class ModelPlanner {
  // provider: 'anthropic' | 'openai-compatible' (xAI/Grok, OpenAI and others speak this)
  constructor({ provider = 'anthropic', apiKey, model, baseUrl, fetchImpl = globalThis.fetch, fallback = null }) {
    Object.assign(this, { provider, apiKey, model, baseUrl, fetchImpl, fallback });
  }

  async plan(text, ctx) {
    // Everyday requests the scripted rules handle well don't need to spend a model call.
    if (this.fallback) {
      const quick = await this.fallback.plan(text, ctx);
      if (quick.type !== 'clarify') return quick;
    }
    const instructions = [];
    for (const p of AGENT_FILES) {
      const body = await ctx.read(p);
      if (body) instructions.push(`=== ${p} ===\n${body}`);
    }
    const posts = (await ctx.posts()).map((p) => ({ id: p.id, title: p.title, shared: p.shared, path: p.path }));
    const state = {
      'theme.css': await ctx.read('theme.css'),
      'content/profile.json': await ctx.read('content/profile.json'),
      'board-pin.json': await ctx.read('board-pin.json'),
      posts,
      last_change: ctx.lastRamaChange ? ctx.lastRamaChange.summary : null,
      now: ctx.now().toISOString()
    };
    const user = `The owner said:\n${text}\n\nCurrent state of the bowl:\n${JSON.stringify(state, null, 2)}`;
    const raw = await this.call(instructions.join('\n\n'), user);
    return parseModelPlan(raw);
  }

  async call(system, user) {
    if (this.provider === 'anthropic') {
      const res = await this.fetchImpl(`${this.baseUrl || 'https://api.anthropic.com'}/v1/messages`, {
        method: 'POST',
        headers: { 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: this.model, max_tokens: 4000, system, messages: [{ role: 'user', content: user }] })
      });
      if (!res.ok) throw new Error(`Model call failed (${res.status})`);
      const data = await res.json();
      return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: this.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] })
    });
    if (!res.ok) throw new Error(`Model call failed (${res.status})`);
    const data = await res.json();
    return data.choices[0].message.content;
  }
}

// The model answers with one JSON object (format described in agent/standing-orders.md).
export function parseModelPlan(raw) {
  const m = String(raw || '').match(/\{[\s\S]*\}/);
  if (!m) return { type: 'clarify', text: "I didn't follow that one. Can you say it another way?" };
  let obj;
  try { obj = JSON.parse(m[0]); } catch { return { type: 'clarify', text: "I didn't follow that one. Can you say it another way?" }; }
  if (obj.type === 'change' && Array.isArray(obj.changes) && obj.changes.length) {
    return {
      type: 'change',
      kinds: Array.isArray(obj.kinds) ? obj.kinds : [],
      summary: String(obj.summary || 'Make a change to your bowl.'),
      changes: obj.changes.map((c) => ({ path: String(c.path), content: c.content === null ? null : String(c.content), plain: String(c.plain || '') }))
    };
  }
  if (obj.type === 'reply' || obj.type === 'clarify') return { type: obj.type, text: String(obj.text || '') };
  return { type: 'clarify', text: "I didn't follow that one. Can you say it another way?" };
}
