// Claim flow, TEST MODE: turns step 3 of claim.html into a real (test) checkout when /api/claim says the flow is on.
// When the flow is off (no BIORAMA_CLAIM_MODE=test on the deployment) this does nothing and the page keeps its email button.
(function () {
  var KEY = 'biorama-claim-test';
  var API = '/api/claim?action=';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'cls') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  // multi-line text without innerHTML: lines become text + <br>
  function lines(tag, arr, cls) { var e = el(tag, cls ? { cls: cls } : {}); arr.forEach(function (t, i) { if (i) e.appendChild(el('br')); e.appendChild(typeof t === 'string' ? document.createTextNode(t) : t); }); return e; }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function api(action, opts) {
    return fetch(API + action, opts).then(function (r) { return r.json().then(function (j) { if (!r.ok) { var err = new Error(j.error || 'That did not work'); err.data = j; throw err; } return j; }); });
  }
  function post(action, body) { return api(action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }

  var cfg = null, claim = null;
  var box = $('claimbox');
  if (!box) return;

  api('config').then(function (c) {
    cfg = c;
    if (c.mode !== 'test') return;
    setup();
    resume();
  }).catch(function () { /* flow stays off */ });

  function setup() {
    var step3 = box.closest('section');
    // swap the email button for the test checkout
    step3.querySelectorAll('.bio-cta,[data-email-only]').forEach(function (n) { n.hidden = true; n.style.display = 'none'; });
    var nextBtn = step3.querySelector('.btn.next'); if (nextBtn) { nextBtn.hidden = true; nextBtn.textContent = 'Next'; }
    box.hidden = false;
    var payHint = cfg.payments === 'stripe-test'
      ? ['Pay with Stripe\'s test card 4242 4242 4242 4242', 'Any future date, any CVC, any ZIP']
      : ['You\'ll see a pretend checkout', 'No card needed'];
    box.appendChild(lines('div', ['Test mode', 'No real charge, and no real domain is bought'].concat(cfg.problem ? [cfg.problem] : []), 'note'));
    box.appendChild(el('div', { cls: 'bubble', text: 'Pick your bowl\'s name. It becomes your .space address' }));
    var nameIn = el('input', { id: 'cname', placeholder: 'yourname', autocomplete: 'off', inputmode: 'url', 'aria-label': 'Bowl name' });
    var out = el('p', { id: 'cname-out', 'aria-live': 'polite' });
    var ownerIn = el('input', { id: 'cowner', placeholder: 'your name', autocomplete: 'given-name', 'aria-label': 'Your name' });
    var go = el('button', { cls: 'btn', id: 'cgo', disabled: 'disabled', text: 'Claim it' });
    var msg = el('p', { cls: 'dim', id: 'cmsg', 'aria-live': 'polite' });
    box.appendChild(nameIn); box.appendChild(out);
    box.appendChild(el('div', { cls: 'bubble', text: 'And what should Rama call you?' }));
    box.appendChild(ownerIn);
    box.appendChild(el('p', {}, [go]));
    box.appendChild(lines('p', payHint, 'dim'));
    box.appendChild(msg);
    var s = saved(); var dom = $('dom');
    nameIn.value = (s && s.name) || (dom && dom.value) || '';
    var t = null, seq = 0, ok = false;
    function check() {
      clearTimeout(t); ok = false; go.disabled = true;
      var v = nameIn.value.trim().toLowerCase().replace(/\.space$/, '');
      go.textContent = v ? 'Claim ' + v + '.space for $99 (test)' : 'Claim it';
      if (!v) { out.textContent = ''; return; }
      out.textContent = 'Checking ' + v + '.space';
      var my = ++seq;
      t = setTimeout(function () {
        api('check&name=' + encodeURIComponent(v)).then(function (r) {
          if (my !== seq) return;
          var mine = s && s.name === r.name && s.id; // my own held name from a cancelled checkout
          ok = r.available || !!mine;
          out.textContent = ok ? r.domain + ' is free' : r.reason;
          go.disabled = !ok;
        }).catch(function (e) { if (my === seq) out.textContent = e.message; });
      }, 300);
    }
    nameIn.addEventListener('input', check); check();
    go.onclick = function () {
      if (!ok) return;
      go.disabled = true; msg.textContent = 'Opening the test checkout';
      var v = nameIn.value.trim().toLowerCase().replace(/\.space$/, '');
      var prev = saved();
      post('start', { name: v, owner_name: ownerIn.value.trim(), id: prev && prev.name === v ? prev.id : undefined }).then(function (r) {
        save({ name: r.name, id: r.id });
        location.href = r.checkout_url;
      }).catch(function (e) { go.disabled = false; msg.textContent = e.message; });
    };
  }

  function resume() {
    var q = new URLSearchParams(location.search);
    var s = saved();
    var bowl = (q.get('bowl') || '').toLowerCase();
    if (q.get('cancelled')) { var cm = $('cmsg'); cm.textContent = ''; cm.appendChild(lines('span', ['Checkout cancelled, nothing was charged', 'Your name is held for 30 minutes'])); return; }
    var paid = q.get('paid');
    var p;
    if (paid) p = post('confirm', { session_id: paid });
    else if (s && s.id && (!bowl || bowl === s.name)) p = api('status&name=' + encodeURIComponent(s.name) + '&id=' + encodeURIComponent(s.id));
    else return;
    p.then(function (r) { claim = r.claim; if (claim.status === 'paid') showPaid(); })
     .catch(function (e) { if (paid) $('cmsg').textContent = e.message; });
  }

  function showPaid() {
    var d = claim.details || {};
    // step 3: done
    var step3 = box.closest('section');
    box.innerHTML = '';
    box.appendChild(lines('div', ['Paid in test mode', claim.domain + ' is yours for this test', 'Nothing was charged'], 'note'));
    var again = el('button', { cls: 'btn ghost', text: 'Test another name' });
    again.onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} location.href = 'claim?step=3'; };
    box.appendChild(el('p', {}, [again]));
    var n3 = step3.querySelector('.btn.next'); if (n3) n3.hidden = false;
    // step 4: the name is settled
    var dom = $('dom');
    if (dom) { dom.value = claim.name; dom.readOnly = true; dom.dispatchEvent(new Event('input')); }
    var nm = $('nm'); if (nm && !nm.value && d.owner_name) { nm.value = d.owner_name; nm.dispatchEvent(new Event('input')); }
    var step4 = dom && dom.closest('section');
    if (step4 && !$('claimdeed')) {
      var reg = claim.registration || {};
      var deed = lines('div', [el('strong', { text: claim.domain + ' is held in your name' }), 'Registered in test mode by a simulated registry, nothing bought', 'Registrant: ' + (reg.registrant || 'you'), 'First year ' + (reg.first_year || 'included'), 'Renewal is ' + (reg.renewal || 'about $22 a year')], 'note');
      deed.id = 'claimdeed';
      dom.insertAdjacentElement('afterend', deed);
    }
    // step 6: Build it also rebuilds the hosted test bowl with the owner's words
    var build = $('build');
    if (build && !build._claim) {
      build._claim = true;
      build.addEventListener('click', function () {
        var s = saved(); if (!s) return;
        post('details', { name: claim.name, id: s.id, owner_name: ($('nm') || {}).value, tagline: ($('tag') || {}).value, bio: ($('bio') || {}).value, feel: ($('feel') || {}).value })
          .then(function (r) { claim = r.claim; showResult(); }).catch(function (e) { showResult(e.message); });
      });
    }
    showResult();
  }

  function showResult(err) {
    var pv = $('pv'); if (!pv) return;
    var step7 = pv.closest('section');
    var old = $('claimresult'); if (old) old.remove();
    var reg = claim.registration || {};
    var link = el('a', { href: claim.bowl.url, target: '_blank', rel: 'noopener', text: location.host + claim.bowl.url });
    var res = el('div', { cls: 'card', id: 'claimresult' }, [
      el('h3', { style: 'margin-top:.2em' }, [el('span', { cls: 'nw', text: 'Your test bowl' }), ' ', el('span', { cls: 'nw', text: 'is live' })]),
      lines('p', ['Domain: ' + claim.domain + ' (simulated, nothing bought)', 'Would point at Vercel: ' + (reg.dns || []).map(function (r) { return r.type + ' ' + r.name + ' ' + r.value; }).join(', ')]),
      lines('p', ['See it here: ', link]),
      lines('p', ['Repo and hosting in your own GitHub and Vercel are skipped in test mode', 'Download the bowl below to set those up yourself'], 'dim'),
    ]);
    if (err) res.appendChild(el('p', { cls: 'dim', text: err }));
    var dl = el('button', { cls: 'btn', text: 'Download my test bowl (.zip)' });
    dl.onclick = function () {
      fetch(claim.bowl.url.replace(/^\/test-bowls\/([^/]+)\/$/, '/api/test-bowl?name=$1&file=__all')).then(function (r) { return r.json(); })
        .then(function (j) { if (window.zipBowl) zipBowl(j.files, claim.name + '-space-bowl'); });
    };
    res.appendChild(el('p', {}, [dl]));
    var note = step7.querySelector('.note'); if (note) note.hidden = true;
    if (note) step7.insertBefore(res, note); else step7.appendChild(res);
  }
})();
