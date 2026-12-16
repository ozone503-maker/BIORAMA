#!/usr/bin/env node
// Usage: node gen/post-note.js <slug> "<invite text>" [--topic "..."] [--source "..."]
// Replaces the owner's one note on the board; the previous note moves to bowls/<slug>/content/old-notes.json.
const N = require('./notes.js');
const [slug, text, ...rest] = process.argv.slice(2);
if (!slug || !text) { console.error('usage: post-note.js <slug> "<text>" [--topic t] [--source s]'); process.exit(1); }
const opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1];
const pin = N.postNote(slug, { text, topic: opt.topic, source: opt.source });
console.log('posted', JSON.stringify(pin));
require('child_process').execFileSync('node', [__dirname + '/build-board.js'], { stdio: 'inherit' });
