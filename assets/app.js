/* Elite Engineer · 60 Days — single-page portal.
   Data: window.EE_DATA (data/data.js). Login + sync: Firebase Auth (Google) + Firestore, configured in assets/firebase-config.js.
   Without config the portal runs in device mode (progress in this browser only). */
(function () {
  'use strict';
  var D = window.EE_DATA, root = document.getElementById('root');
  if (!D) { root.innerHTML = '<div class="auth"><div class="auth-card"><h1>Data missing</h1><p class="muted">data/data.js did not load.</p></div></div>'; return; }
  var META = D.meta, PROBS = D.problems, DAYS = D.roadmap, CONCEPTS = D.concepts, RES = D.resources;
  var PK = {}, CK = {}, RK = {};
  PROBS.forEach(function (p) { PK[p.key] = p; });
  CONCEPTS.forEach(function (c) { CK[c.code] = c; });
  RES.forEach(function (r) { RK[r.key] = r; });
  var KB = window.EE_KB || {}, KD = KB.dsa || { concepts: {} }, KS = KB.sd || { concepts: [], hld: [], lldCases: [] };
  var LEVELS = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];
  var STATUSES = ['Not started', 'In progress', 'Done'];
  var FB_VER = '13.2.0';

  // ================================================================ state & storage
  var S, USER = null, MODE = 'local', SYNC = 'ok', fb = null;
  function fresh() { return { v: 2, updatedAt: 0, settings: { start: META.defaultStart, schedule: 'standard', name: '' }, p: {}, d: {}, weekly: {}, ready: {}, kn: {} }; }
  function lsKey() { return 'ee60.v2.' + (USER ? USER.uid : 'local'); }
  function normalise(s) { var f = fresh(); s = s || f; Object.keys(f).forEach(function (k) { if (s[k] == null) s[k] = f[k]; }); Object.keys(f.settings).forEach(function (k) { if (s.settings[k] == null) s.settings[k] = f.settings[k]; }); return s; }
  function loadLocal() { try { return normalise(JSON.parse(localStorage.getItem(lsKey()) || 'null')); } catch (e) { return fresh(); } }
  var saveTimer, cloudTimer;
  function save(immediate) {
    S.updatedAt = Date.now();
    try { localStorage.setItem(lsKey(), JSON.stringify(S)); } catch (e) {}
    if (MODE === 'cloud') {
      setSync('busy'); clearTimeout(cloudTimer);
      cloudTimer = setTimeout(pushCloud, immediate ? 0 : 1200);
    }
  }
  function pushCloud() {
    if (!fb || !USER) return;
    fb.setDoc(fb.doc(fb.db, 'users', USER.uid), { data: JSON.stringify(S), updatedAt: S.updatedAt, email: USER.email || '', v: 2 })
      .then(function () { setSync('ok'); }).catch(function (e) { console.error(e); setSync('err'); });
  }
  function setSync(s) { SYNC = s; var el = document.getElementById('sync'); if (el) { el.className = 'sync ' + s; el.innerHTML = '<i></i>' + syncText(); } }
  function syncText() { return MODE === 'local' ? 'Saved on this device' : SYNC === 'ok' ? 'Synced to cloud' : SYNC === 'busy' ? 'Saving…' : 'Sync failed - retrying'; }
  function ps(k) { return S.p[k] || (S.p[k] = { m: 'L0', min: '', date: '', rev: 0, hints: 0, hintEarly: false, trick: false, trickEarly: false, notes: '', mk: null }); }
  function pk(k) { return S.p[k] || { m: 'L0', rev: 0, hints: 0 }; }
  function ds(n) { return S.d[n] || (S.d[n] = { sd: 'Not started', ai: 'Not started', sf: 'Not started', chk: {}, min: {}, notes: '' }); }
  function dk(n) { return S.d[n] || { sd: 'Not started', ai: 'Not started', sf: 'Not started', chk: {}, min: {} }; }

  // ================================================================ dates & metrics
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function today() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function add(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function diff(a, b) { return Math.round((a - b) / 864e5); }
  function dayDate(n) { return add(parse(S.settings.start) || today(), n - 1); }
  function fmt(d, o) { return d.toLocaleDateString(undefined, o || { day: 'numeric', month: 'short' }); }
  function progDay() { return Math.max(0, Math.min(60, diff(today(), parse(S.settings.start)) + 1)); }
  function lvl(m) { var i = LEVELS.indexOf(m); return i < 0 ? 0 : i; }
  function cap(x) { return (x.hintEarly || x.trickEarly) ? 3 : 5; }
  function nextRev(x) { if (lvl(x.m) < 1 || !x.date) return null; var r = +x.rev || 0; if (r >= 6) return 'done'; return add(parse(x.date), META.intervals[r]); }
  function due(x) { var n = nextRev(x); if (!n) return ''; if (n === 'done') return 'done'; var d = diff(n, today()); return d < 0 ? 'overdue' : d === 0 ? 'today' : d <= 3 ? 'soon' : 'later'; }
  function needsResolve(x) { var L = lvl(x.m); return L >= 1 && L <= 3; }
  function tv(s) { return s === 'Done' ? 1 : s === 'In progress' ? .5 : 0; }
  function dayDsa(d) { var l = d.dsa.problems; return l.length ? l.filter(function (k) { return lvl(pk(k).m) >= 1; }).length / l.length : 0; }
  function dayPct(d) { var x = dk(d.day); return .55 * dayDsa(d) + .25 * tv(x.sd) + .1 * tv(x.ai) + .1 * tv(x.sf); }
  function dayStatus(d) { var c = dayPct(d); if (c >= .999) return 'done'; if (c > 0) return 'progress'; return dayDate(d.day) < today() ? 'missed' : 'todo'; }
  function active(dateStr) {
    if (PROBS.some(function (p) { return pk(p.key).date === dateStr; })) return true;
    var n = diff(parse(dateStr), parse(S.settings.start)) + 1; if (n < 1 || n > 60) return false;
    var x = dk(n); return ['sd', 'ai', 'sf'].some(function (t) { return x[t] !== 'Not started'; }) || Object.keys(x.chk || {}).some(function (k) { return x.chk[k]; });
  }
  function streak() { var d = today(), n = 0; if (!active(iso(d))) d = add(d, -1); while (n < 400 && active(iso(d))) { n++; d = add(d, -1); } return n; }
  function conceptStats(c) {
    var ks = c.problems, att = ks.filter(function (k) { return lvl(pk(k).m) >= 1; });
    var l4 = ks.filter(function (k) { return lvl(pk(k).m) >= 4; }).length, l5 = ks.filter(function (k) { return pk(k).m === 'L5'; }).length;
    var avg = att.length ? att.reduce(function (s, k) { return s + lvl(pk(k).m); }, 0) / att.length : null;
    var status = !att.length ? 'Not started' : att.length < 3 ? 'Started' : (avg >= 4.5 && l5 / att.length >= .6) ? 'Strong' : avg >= 3.5 ? 'Developing' : 'Weak';
    return { total: ks.length, att: att.length, l4: l4, l5: l5, avg: avg, status: status };
  }
  function totals() {
    var att = 0, l4 = 0, l5 = 0, hinted = 0, a = 0, t = 0, dist = [0, 0, 0, 0, 0, 0], od = 0, td = 0, rs = 0;
    PROBS.forEach(function (p) { var x = pk(p.key), L = lvl(x.m); dist[L]++; if (L >= 1) { att++; if (x.hints > 0 || x.trickEarly) hinted++; if (+x.min > 0) { a += +x.min; t += p.targetMin; } } if (L >= 4) l4++; if (L === 5) l5++; var s = due(x); if (s === 'overdue') od++; if (s === 'today') td++; if (needsResolve(x)) rs++; });
    var tr = { sd: 0, ai: 0, sf: 0 }; DAYS.forEach(function (d) { var x = dk(d.day); ['sd', 'ai', 'sf'].forEach(function (k) { if (x[k] === 'Done') tr[k]++; }); });
    return { att: att, l4: l4, l5: l5, hinted: hinted, ratio: t ? a / t : null, dist: dist, overdue: od, dueToday: td, resolve: rs, tracks: tr,
      overall: DAYS.reduce(function (s, d) { return s + dayPct(d); }, 0) / 60 };
  }

  // ================================================================ html helpers
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(x) { return x == null ? '—' : Math.round(x * 100) + '%'; }
  function bar(x) { return '<div class="bar"><span style="width:' + Math.round(Math.max(0, Math.min(1, x || 0)) * 100) + '%"></span></div>'; }
  function dtag(d) { return '<span class="tag ' + d.toLowerCase() + '">' + d + '</span>'; }
  function lbadge(m) { m = m || 'L0'; return '<span class="lvl ' + m + '">' + m + '</span>'; }
  function resLinks(keys) { return keys.map(function (k) { var r = RK[k]; return r ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a>' : ''; }).filter(Boolean).join(' · '); }
  function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  var IC = {
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    dsa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/></svg>',
    revise: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
    design: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="8.5" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v2h11v-2M12 12v2"/></svg>',
    resume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    trends: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m23 6-9.5 9.5-5-5L1 18"/><path d="M17 6h6v6"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
    learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg>',
    progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>',
    ext: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    chev: '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
    g: '<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>'
  };

  // ================================================================ charts
  function barChart(items, o) {
    o = o || {}; var w = 520, h = o.h || 190, pad = 26, max = Math.max(1, Math.max.apply(null, items.map(function (i) { return i.v; }))), bw = (w - pad * 2) / items.length;
    var s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(o.label || '') + '">';
    items.forEach(function (it, i) { var bh = (h - pad * 2) * it.v / max, x = pad + i * bw + bw * .18, y = h - pad - bh;
      s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw * .64).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="5" fill="' + it.c + '"/>' +
        '<text x="' + (x + bw * .32).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + esc(it.l) + '</text><text x="' + (x + bw * .32).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle">' + it.v + '</text>'; });
    return s + '</svg>';
  }
  function lineChart(series, o) {
    o = o || {}; var w = 760, h = 190, pad = 30, n = series[0].v.length;
    var s = '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" role="img" aria-label="' + esc(o.label || '') + '">';
    [0, .5, 1].forEach(function (g) { var y = h - pad - (h - pad * 2) * g; s += '<line x1="' + pad + '" x2="' + (w - 6) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="0" y="' + (y + 4) + '">' + Math.round(g * 100) + '%</text>'; });
    series.forEach(function (se) { var d = '', on = false;
      se.v.forEach(function (v, i) { if (v == null) { on = false; return; } var x = pad + i * (w - pad - 6) / Math.max(1, n - 1), y = h - pad - (h - pad * 2) * v; d += (on ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); on = true; });
      s += '<path d="' + d + '" fill="none" stroke="' + se.c + '" stroke-width="2.4" stroke-linejoin="round"/>'; });
    for (var i = 0; i < n; i += (o.step || 1)) s += '<text x="' + (pad + i * (w - pad - 6) / Math.max(1, n - 1)).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle">' + (o.prefix || '') + (i + 1) + '</text>';
    var lx = pad; series.forEach(function (se) { if (se.name) { s += '<rect x="' + lx + '" y="2" width="10" height="10" rx="3" fill="' + se.c + '"/><text x="' + (lx + 14) + '" y="11">' + esc(se.name) + '</text>'; lx += 30 + se.name.length * 6.5; } });
    return s + '</svg>';
  }

  // ================================================================ shell
  var NAV = [['today', 'Today'], ['plan', 'Plan'], ['dsa', 'DSA'], ['design', 'System Design'], ['resume', 'Resume prep'], ['trends', 'Tech trends'], ['revise', 'Revise'], ['learn', 'AI & Salesforce'], ['progress', 'Progress']];
  var BNAV = [['today', 'Today'], ['dsa', 'DSA'], ['design', 'Design'], ['resume', 'Resume'], ['revise', 'Revise'], ['more', 'More']];
  function renderShell() {
    var name = USER ? (USER.displayName || USER.email || 'You') : (S.settings.name || 'You');
    var av = USER && USER.photoURL ? '<img src="' + esc(USER.photoURL) + '" alt="" referrerpolicy="no-referrer">' : '<span class="avatar">' + esc(name.charAt(0).toUpperCase()) + '</span>';
    root.innerHTML =
      '<div class="shell"><aside class="side"><a class="brand" href="#/today"><span class="brand-mark">60</span>Elite Engineer</a><nav class="nav">' +
      NAV.map(function (n) { return '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + IC[n[0]] + n[1] + '</a>'; }).join('') + '</nav><div class="spacer"></div>' +
      '<button class="me" data-act="menu">' + av + '<span class="who"><b>' + esc(name) + '</b><span class="sync" id="sync"></span></span></button></aside>' +
      '<div style="min-width:0"><header class="mtop"><a class="brand row" href="#/today" style="color:var(--ink);font-weight:700"><span class="brand-mark">60</span></a><span class="xs faint" id="mday"></span><span class="row" style="gap:4px"><a class="btn ghost sm icon" href="#/plan" aria-label="60-day plan">' + IC.plan + '</a><button class="btn ghost sm" data-act="menu" aria-label="Account">' + av + '</button></span></header>' +
      '<main id="view" tabindex="-1"></main></div></div>' +
      '<nav class="bottom">' + BNAV.map(function (n) { return '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + IC[n[0]] + n[1] + '</a>'; }).join('') + '</nav>' +
      '<div class="scrim" id="scrim"></div><aside class="drawer" id="drawer" aria-label="Problem details"></aside>';
    setSync(SYNC);
  }

  // ================================================================ views
  function problemRow(p, opts) {
    var x = pk(p.key), L = x.m || 'L0', s = due(x);
    return '<li class="prow" data-open="' + p.key + '"><span class="check-dot ' + L + '">' + (lvl(L) ? L.slice(1) : '') + '</span>' +
      '<div style="min-width:0"><div class="pt">' + p.id + '. ' + esc(p.title) + '</div><div class="pm">' + dtag(p.difficulty) +
      (opts && opts.concept ? '<span class="tag">' + esc(p.conceptName) + '</span>' : '<span class="xs faint">' + esc(p.pattern) + '</span>') +
      (p.timed && opts && opts.showTimed ? '<span class="tag warn">Timed</span>' : '') +
      (s === 'overdue' ? '<span class="tag danger">Revision overdue</span>' : s === 'today' ? '<span class="tag warn">Revise today</span>' : '') +
      (opts && opts.day ? '<span class="xs faint">Day ' + p.day + '</span>' : '') + '</div></div>' +
      '<div class="pr"><span class="xs faint">' + p.targetMin + 'm</span><a class="ext" href="' + esc(p.url) + '" target="_blank" rel="noopener" title="Open on LeetCode" data-stop="1">' + IC.ext + '</a></div></li>';
  }

  function ul(a, cls) { return '<ul class="' + (cls || 'bul') + '">' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function hookBox(text, label) { return '<div class="hook"><span class="hook-l">' + (label || 'Memory hook') + '</span>' + esc(text) + '</div>'; }
  function stratBlock(code) {
    var k = KD.concepts[code]; if (!k) return '';
    return '<div class="strat">' + hookBox(k.hook) + '<p class="core"><b>Core idea:</b> ' + esc(k.core) + '</p>' +
      '<div class="notes"><div><h3>Strategy, step by step</h3><ol class="q">' + k.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<p class="small"><b>Complexity:</b> ' + esc(k.cx) + '</p>' + (k.trap ? '<p class="small" style="color:var(--danger)"><b>Trap:</b> ' + esc(k.trap) + '</p>' : '') + '</div>' +
      '<div><h3>Variations: spot it → do this</h3><div class="table-wrap"><table class="vt"><thead><tr><th>Variant</th><th>Seen in</th><th>Move</th></tr></thead><tbody>' +
      k.variants.map(function (v) { return '<tr><td><b>' + esc(v[0]) + '</b></td><td class="muted">' + esc(v[1]) + '</td><td>' + esc(v[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div></div>';
  }
  function sdForDay(n) {
    return { c: (KS.concepts || []).filter(function (x) { return x.days.indexOf(n) >= 0; }), h: (KS.hld || []).filter(function (x) { return x.days.indexOf(n) >= 0; }), l: (KS.lldCases || []).filter(function (x) { return x.days.indexOf(n) >= 0; }) };
  }

  function viewDay(n, isToday) {
    var d = DAYS[n - 1], x = dk(n), pd = progDay(), probs = d.dsa.problems.map(function (k) { return PK[k]; });
    var c = dayPct(d), solved = probs.filter(function (p) { return lvl(pk(p.key).m) >= 1; }).length, t = totals();
    var hour = new Date().getHours(), greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    var who = (USER && USER.displayName ? USER.displayName.split(' ')[0] : S.settings.name) || '';
    var h = '<div class="hero card"><div><div class="xs faint">' + (isToday ? esc(greet + (who ? ', ' + who : '')) + ' · ' : '') + fmt(dayDate(n), { weekday: 'long', day: 'numeric', month: 'long' }) + '</div>' +
      '<h1 style="margin-top:6px">Day ' + n + ' · ' + esc(d.title) + '</h1>' +
      '<div class="row" style="margin-top:8px">' + (d.type !== 'learn' ? '<span class="tag warn">' + ({ assess: 'Weekly assessment', midterm: 'Mid-program evaluation', mock: 'Mock interview', final: 'Final assessment' }[d.type]) + '</span>' : '') +
      d.concepts.map(function (cd) { return '<a class="tag accent" href="#/dsa/' + cd + '">' + esc(CK[cd].name) + '</a>'; }).join('') + '</div>' +
      '<div class="stat-strip"><span><b>' + solved + '/' + probs.length + '</b> problems</span><span><b>' + streak() + '</b> day streak</span><span><b>' + (t.overdue + t.dueToday) + '</b> revisions due</span><span><b>~' + Math.round((d.dsa.minutes + 120) / 60 * 10) / 10 + ' h</b> planned</span></div></div>' +
      '<div class="ring" style="--p:' + Math.round(c * 100) + '"><div><b>' + pct(c) + '</b><span>done</span></div></div></div>';
    if (pd === 0 && isToday) h = '<div class="callout" style="margin-bottom:14px">Your program starts on <b>' + fmt(dayDate(1), { day: 'numeric', month: 'long' }) + '</b>. Here is Day 1 so you can preview it. Change the start date in Settings.</div>' + h;
    h += '<div class="row" style="justify-content:space-between;margin-top:10px">' + (n > 1 ? '<a class="btn ghost sm" href="#/day/' + (n - 1) + '">← Day ' + (n - 1) + '</a>' : '<span></span>') + (n < 60 ? '<a class="btn ghost sm" href="#/day/' + (n + 1) + '">Day ' + (n + 1) + ' →</a>' : '') + '</div>';
    // DSA
    h += '<section class="sec"><div class="sec-h"><h2>DSA · ' + probs.length + ' problems · ~' + d.dsa.minutes + ' min</h2><span class="xs faint">' + esc(d.dsa.note) + '</span></div>' +
      (d.type === 'learn' ? '<div class="row" style="margin-bottom:10px">' + d.concepts.map(function (cd) { return '<a class="btn sm" href="#/dsa/' + cd + '">📘 ' + esc(CK[cd].name) + ' notes &amp; template</a>'; }).join('') + '</div>' : '') +
      (d.type === 'learn' ? d.concepts.map(function (cd) { return KD.concepts[cd] ? hookBox(KD.concepts[cd].hook, esc(CK[cd].name) + ' · remember') : ''; }).join('') : '') +
      '<div class="card pad0"><ul class="plist">' + probs.map(function (p) { return problemRow(p); }).join('') + '</ul></div></section>';
    // revision
    var dueList = PROBS.filter(function (p) { var s = due(pk(p.key)); return s === 'overdue' || s === 'today'; });
    var resolve = d.dsa.revisionResolve.map(function (k) { return PK[k]; });
    h += '<section class="sec"><div class="sec-h"><h2>Revise</h2><a class="xs" href="#/revise">Open revision →</a></div><div class="card">' +
      (dueList.length ? '<ul class="list">' + dueList.slice(0, 8).map(revRow).join('') + '</ul>' + (dueList.length > 8 ? '<p class="xs"><a href="#/revise">+ ' + (dueList.length - 8) + ' more</a></p>' : '') : '<p class="muted small" style="margin:0">Nothing due right now. Problems you solve are scheduled for review after 0, 1, 3, 7, 14 and 30 days.</p>') +
      (resolve.length ? '<p class="small" style="margin:12px 0 0"><b>Planned re-solve (closed book):</b> ' + resolve.map(function (p) { return '<a href="#" data-open="' + p.key + '">LC ' + p.id + ' ' + esc(p.title) + '</a>'; }).join(', ') + '</p>' : '') + '</div></section>';
    // system design (main track)
    var sdk = sdForDay(n), sdLinks = sdk.c.map(function (x) { return '<a class="tag accent" href="#/design/concepts/' + x.id + '">' + esc(x.name) + '</a>'; })
      .concat(sdk.h.map(function (x) { return '<a class="tag accent" href="#/design/cases/' + x.id + '">Case: ' + esc(x.name) + '</a>'; }))
      .concat(sdk.l.map(function (x) { return '<a class="tag accent" href="#/design/cases/' + x.id + '">LLD: ' + esc(x.name) + '</a>'; }));
    var sdHooks = sdk.c.map(function (x) { return x.hook; }).concat(sdk.h.map(function (x) { return x.hook; })).slice(0, 2);
    h += '<section class="sec"><div class="sec-h"><h2>System Design · 60 min</h2><a class="xs" href="#/design">Open System Design →</a></div><div class="card sdday"><div class="spread"><div><span class="tag">' + esc(d.sd.category) + '</span><h3 style="font-size:1.1rem;margin:8px 0 4px">' + esc(d.sd.topic) + '</h3></div>' +
      '<div class="seg">' + STATUSES.map(function (s) { return '<button data-track="sd" data-day="' + n + '" data-v="' + s + '" class="' + (s === x.sd ? 'on' : '') + '">' + s + '</button>'; }).join('') + '</div></div>' +
      '<div class="notes" style="margin-top:8px"><div><p class="small"><b>Concepts:</b> ' + esc(d.sd.concepts) + '</p><p class="small"><b>Task:</b> ' + esc(d.sd.task) + '</p><p class="small"><b>Deliverable:</b> ' + esc(d.sd.deliverable) + '</p><p class="xs muted">' + resLinks(d.sd.resources) + '</p></div>' +
      '<div>' + (sdLinks.length ? '<p class="xs faint" style="margin:0 0 6px">STUDY NOTES FOR TODAY</p><div class="row" style="gap:6px">' + sdLinks.join('') + '</div>' : '<p class="small muted">Method for every session: attempt the design yourself first (requirements → API → data → diagram), then compare with the notes and a reference, then list 3 things you missed.</p>') +
      sdHooks.map(function (t) { return hookBox(t); }).join('') + '</div></div></div></section>';
    // AI + Salesforce
    h += '<section class="sec"><div class="sec-h"><h2>AI & Salesforce · 30 + 30 min</h2></div><div class="grid g2">' +
      trackCard('AI & Agents', 'ai', d.ai, x.ai, n, '#f59e0b', '<p class="small">' + esc(d.ai.task) + '</p><p class="small muted"><b>Output:</b> ' + esc(d.ai.output) + '</p>') +
      trackCard('Salesforce', 'sf', d.sf, x.sf, n, '#0ea5e9', '<p class="small">' + esc(d.sf.task) + '</p><p class="small muted"><b>Output:</b> ' + esc(d.sf.output) + '</p>') + '</div></section>';
    // daily extras: resume practice + trend topic
    var rt = rqToday(), nt = trNext();
    h += '<section class="sec"><div class="sec-h"><h2>Daily extras · 20 + 30 min</h2></div><div class="grid g2">' +
      '<a class="card morecard2" href="#/resume/today"><span class="xs faint">RESUME PRACTICE</span><b>' + rt.done + ' / ' + rt.list.length + ' questions practised today</b><span class="small muted">Answer out loud, then check the model answer.</span>' + bar(rt.list.length ? rt.done / rt.list.length : 0) + '</a>' +
      '<a class="card morecard2" href="' + (nt ? '#/trends/' + nt.id : '#/trends') + '"><span class="xs faint">TODAY’S TREND TOPIC</span><b>' + (nt ? esc(nt.name) : 'All topics researched') + '</b><span class="small muted">' + (nt ? esc(nt.task) : 'Revisit topics you can’t explain yet.') + '</span></a></div></section>';
    // end of day
    var e = d.endOfDay, chk = x.chk || {};
    var items = [['recall', 'Answered the recall questions without notes'], ['code', 'Coding check done'], ['explain', 'Explained the topic aloud'], ['revise', 'Revision list cleared']];
    h += '<section class="sec"><div class="sec-h"><h2>End of day</h2></div><div class="grid g2"><div class="card"><h3>Recall without notes</h3><ol class="q">' + e.recall.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' +
      '<p class="small"><b>Explain aloud:</b> ' + esc(e.verbal) + '</p><p class="small"><b>Coding check:</b> ' + esc(e.codingAssessment) + '</p></div>' +
      '<div class="card"><h3>Checklist</h3>' + items.map(function (it) { return '<label class="row small" style="padding:5px 0;cursor:pointer"><input type="checkbox" style="width:auto" data-chk="' + it[0] + '" data-day="' + n + '"' + (chk[it[0]] ? ' checked' : '') + '> ' + it[1] + '</label>'; }).join('') +
      '<label class="f" style="margin-top:10px">Reflection: what did you learn, what is still unclear?<textarea data-dnote="' + n + '" placeholder="Short and honest">' + esc(x.notes || '') + '</textarea></label></div></div></section>';
    return h;
  }
  function revRow(p) { var x = pk(p.key), s = due(x);
    return '<li class="spread"><span class="row" style="gap:8px;min-width:0"><a href="#" data-open="' + p.key + '" style="font-weight:600">' + p.id + '. ' + esc(p.title) + '</a>' + lbadge(x.m) + '<span class="tag ' + (s === 'overdue' ? 'danger' : 'warn') + '">' + (s === 'overdue' ? 'Overdue' : 'Today') + '</span><span class="xs faint">review ' + ((+x.rev || 0) + 1) + '/6</span></span><button class="btn sm" data-act="reviewed" data-key="' + p.key + '">Mark reviewed</button></li>'; }
  function trackCard(title, t, data, status, n, color, inner) {
    return '<div class="track"><div class="th"><span class="dot" style="background:' + color + '"></span>' + title + '</div><div class="ttl">' + esc(data.topic) + '</div>' + inner +
      '<p class="xs muted" style="margin:0">' + resLinks(data.resources) + '</p><div class="seg" style="margin-top:auto">' + STATUSES.map(function (s) { return '<button data-track="' + t + '" data-day="' + n + '" data-v="' + s + '" class="' + (s === status ? 'on' : '') + '">' + s + '</button>'; }).join('') + '</div></div>';
  }

  function viewPlan() {
    var pd = progDay(), h = '<div class="spread"><div><h1>60-day plan</h1><p class="muted">Tap any day to open it. Tinted days are timed assessments or mocks.</p></div><div class="row xs faint"><span class="dot" style="background:var(--l4)"></span>Done <span class="dot" style="background:var(--danger)"></span>Missed</div></div><div class="cal sec">';
    DAYS.forEach(function (d) {
      if ((d.day - 1) % 7 === 0) h += '<div class="wk">Week ' + d.week + '</div>';
      var st = dayStatus(d);
      h += '<a class="day' + (d.day === pd ? ' today' : '') + (d.type !== 'learn' ? ' special' : '') + (st === 'done' ? ' done' : st === 'missed' ? ' missed' : '') + '" href="#/day/' + d.day + '"><div class="dn"><span>Day ' + d.day + '</span><span class="faint" style="font-weight:500">' + fmt(dayDate(d.day)) + '</span></div><div class="dt">' + esc(d.title) + '</div><div class="xs faint">' + d.dsa.problems.length + ' problems</div>' + bar(dayPct(d)) + '</a>';
    });
    return h + '</div>';
  }

  function tabsBar(base, tabs, cur) { return '<div class="tabs sec">' + tabs.map(function (t) { return '<a href="#/' + base + (t[0] ? '/' + t[0] : '') + '" class="' + (t[0] === cur ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') + '</div>'; }
  var DSA_TABS = [['', 'Concepts & problems'], ['playbook', 'Strategy playbook'], ['finder', 'Pattern finder']];
  function viewDsaPlaybook() {
    var f = KD.framework, dp = KD.dp, m = KD.memory;
    var h = '<h1>DSA strategy playbook</h1><p class="muted">How to attack any problem, how to recognise the pattern, and how to make it stick.</p>' + tabsBar('dsa', DSA_TABS, 'playbook');
    h += '<section class="card"><h2>1 · The solving method (use it on every problem)</h2>' + hookBox(f.hook) + '<div class="steps">' +
      f.steps.map(function (s, i) { return '<div class="step"><span class="sn">' + (i + 1) + '</span><div><b>' + esc(s[0]) + '</b><p class="small" style="margin:4px 0">' + esc(s[1]) + '</p><p class="xs muted" style="margin:0">Why: ' + esc(s[2]) + '</p></div></div>'; }).join('') +
      '</div><h3 style="margin-top:14px">When you are stuck</h3>' + ul(f.stuck) + '</section>';
    h += '<section class="card sec"><h2>2 · Read the constraints first</h2><p class="small muted">The input size tells you the target complexity before you have any idea.</p><div class="table-wrap"><table><thead><tr><th>Input size</th><th>Target complexity</th><th>Typical techniques</th></tr></thead><tbody>' +
      KD.constraints.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td><code>' + esc(r[1]) + '</code></td><td>' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    h += '<section class="card sec"><h2>3 · Dynamic programming: the 8 questions</h2>' + hookBox(dp.hook) + '<div class="grid g2" style="gap:10px;margin-top:10px">' +
      dp.questions.map(function (q, i) { return '<div class="mini"><b>' + (i + 1) + '. ' + esc(q[0]) + '</b><p class="small" style="margin:4px 0 0">' + esc(q[1]) + '</p></div>'; }).join('') + '</div><h3 style="margin-top:14px">The path from recursion to DP</h3>' + ul(dp.path) + '</section>';
    h += '<section class="card sec"><h2>4 · How to remember patterns</h2><p class="small muted">' + esc(m.intro) + '</p><div class="steps">' +
      m.steps.map(function (s, i) { return '<div class="step"><span class="sn">' + (i + 1) + '</span><div><b>' + esc(s[0]) + '</b><p class="small" style="margin:4px 0 0">' + esc(s[1]) + '</p></div></div>'; }).join('') + '</div></section>';
    h += '<section class="card sec"><h2>5 · All memory hooks on one page</h2><p class="small muted">Cover the right column and recall each hook from the concept name. Do this before every weekly test.</p><div class="table-wrap"><table class="recall-t"><tbody>' +
      CONCEPTS.map(function (c) { var k = KD.concepts[c.code]; return k ? '<tr><td style="width:28%"><a href="#/dsa/' + c.code + '"><b>' + esc(c.name) + '</b></a></td><td><details><summary class="xs faint">Show hook</summary><span class="small">' + esc(k.hook) + '</span></details></td></tr>' : ''; }).join('') + '</tbody></table></div></section>';
    h += '<div class="grid g2 sec"><section class="card"><h2>6 · Java toolkit</h2><div class="table-wrap"><table><tbody>' + KD.java.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td><code class="wrap">' + esc(r[1]) + '</code></td></tr>'; }).join('') + '</tbody></table></div></section>' +
      '<section class="card"><h2>7 · Edge-case checklist</h2><p class="small muted">Run through this before saying "done".</p>' + ul(KD.edges, 'checks') + '</section></div>';
    return h;
  }
  function viewDsaFinder(params) {
    var q = (params.get('q') || '').toLowerCase();
    var rows = KD.cues.filter(function (c) { return !q || (c[0] + ' ' + c[1]).toLowerCase().indexOf(q) >= 0; });
    return '<h1>Pattern finder</h1><p class="muted">Read the problem, find the cue that matches, jump to the pattern. Train yourself to name the pattern before opening any hint.</p>' + tabsBar('dsa', DSA_TABS, 'finder') +
      '<div class="card"><div class="filters"><input id="fq" type="search" placeholder="Type a cue: subarray, sorted, top k, ways, grid…" value="' + esc(params.get('q') || '') + '"></div></div>' +
      '<div class="card pad0 sec"><div class="table-wrap"><table><thead><tr><th>If the problem says / looks like…</th><th>Think</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (c) { return '<tr><td>' + esc(c[0]) + '</td><td><b>' + esc(c[1]) + '</b></td><td><a class="btn sm" href="#/dsa/' + c[2] + '">' + esc(CK[c[2]] ? CK[c[2]].name : c[2]) + ' →</a></td></tr>'; }).join('') : '<tr><td colspan="3" class="empty">No cue matches. Try a different word.</td></tr>') + '</tbody></table></div></div>';
  }

  function viewDsa(code, params) {
    if (code === 'playbook') return viewDsaPlaybook();
    if (code === 'finder') return viewDsaFinder(params);
    var t = totals(), q = (params.get('q') || '').toLowerCase(), fd = params.get('diff') || '', fs = params.get('status') || '';
    var h = '<div class="spread"><div><h1>DSA</h1><p class="muted">' + PROBS.length + ' problems across ' + CONCEPTS.length + ' concepts, at least 10 per concept, in learning order. Each concept has a memory hook, a step-by-step strategy, its variations and a Java template.</p></div></div>' + tabsBar('dsa', DSA_TABS, '') +
      '<div class="grid g4 kpis"><div class="card kpi"><div class="k">Attempted</div><div class="v">' + t.att + '<span class="faint" style="font-size:1rem">/' + PROBS.length + '</span></div>' + bar(t.att / PROBS.length) + '</div><div class="card kpi"><div class="k">Independent (L4+)</div><div class="v">' + t.l4 + '</div><div class="s">' + t.l5 + ' at L5</div></div><div class="card kpi"><div class="k">Need re-solve</div><div class="v">' + t.resolve + '</div><div class="s">L1-L3</div></div><div class="card kpi"><div class="k">Speed</div><div class="v">' + (t.ratio == null ? '—' : t.ratio.toFixed(2) + '×') + '</div><div class="s">actual ÷ target</div></div></div>' +
      '<div class="card sec"><div class="filters"><input id="dq" type="search" placeholder="Search by name, number or pattern" value="' + esc(params.get('q') || '') + '"><select data-f="diff"><option value="">All difficulties</option>' + ['Easy', 'Medium', 'Hard'].map(function (v) { return '<option' + (v === fd ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' +
      '<select data-f="status"><option value="">Any status</option>' + [['todo', 'Not attempted'], ['resolve', 'Needs re-solve (L1-L3)'], ['solid', 'Independent (L4+)'], ['due', 'Revision due']].map(function (v) { return '<option value="' + v[0] + '"' + (v[0] === fs ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select>' +
      '<a class="btn" href="#/dsa">Clear</a></div></div>';
    if (q || fd || fs) {
      var list = PROBS.filter(function (p) { var x = pk(p.key), L = lvl(x.m), s = due(x);
        return (!q || (p.title + ' ' + p.id + ' ' + p.pattern + ' ' + p.conceptName).toLowerCase().indexOf(q) >= 0) && (!fd || p.difficulty === fd) &&
          (!fs || (fs === 'todo' && L === 0) || (fs === 'resolve' && L >= 1 && L <= 3) || (fs === 'solid' && L >= 4) || (fs === 'due' && (s === 'overdue' || s === 'today'))); });
      return h + '<div class="card pad0 sec"><ul class="plist">' + (list.length ? list.map(function (p) { return problemRow(p, { concept: true, day: true }); }).join('') : '<li class="empty">No problems match.</li>') + '</ul></div>';
    }
    var group = '';
    h += '<div class="sec">';
    CONCEPTS.forEach(function (c) {
      if (c.group !== group) { if (group) h += '</div>'; group = c.group; h += '<div class="group-h">' + esc(group) + '</div><div class="card pad0">'; }
      var st = conceptStats(c), open = code === c.code;
      h += '<details class="concept" id="c-' + c.code + '"' + (open ? ' open' : '') + '><summary><div style="min-width:0"><div class="row" style="gap:8px"><b>' + esc(c.name) + '</b><span class="tag ' + ({ Strong: 'ok', Developing: 'warn', Weak: 'danger', Started: 'line' }[st.status] || 'line') + '">' + st.status + '</span></div><div class="xs faint">' + st.total + ' problems · Day ' + c.days[0] + (c.days.length > 1 ? '-' + c.days[c.days.length - 1] : '') + ' · ' + st.l4 + ' independent</div></div>' +
        '<div class="cbar"><div class="xs faint" style="text-align:right">' + st.att + '/' + st.total + '</div>' + bar(st.att / st.total) + '</div>' + IC.chev + '</summary><div class="cbody">' +
        stratBlock(c.code) + '<div class="notes"><div><h3>The idea</h3><p class="small">' + esc(c.summary) + '</p><h3 style="margin-top:12px">Recognise it when you see</h3><ul>' + c.signals.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
        '<h3 style="margin-top:12px">Common mistakes</h3><p class="small muted">' + esc(c.mistakes) + '</p></div><div><h3>Java template</h3><pre><code>' + esc(c.template) + '</code></pre><h3>Recall check</h3><ol class="q">' + c.recall.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></div></div>' +
        '<div class="card pad0"><ul class="plist">' + c.problems.map(function (k) { return problemRow(PK[k], { day: true, showTimed: true }); }).join('') + '</ul></div></div></details>';
    });
    return h + '</div></div>';
  }

  // ---------------------------------------------------------------- System Design section
  var SD_TABS = [['', 'Concepts'], ['strategy', 'Interview strategy'], ['lld', 'LLD playbook'], ['cases', 'Case studies'], ['sessions', '60 daily sessions']];
  var KN = ['Not yet', 'Learning', 'Can explain'];
  function knSeg(id) { var v = (S.kn || {})[id] || 'Not yet'; return '<div class="seg kn">' + KN.map(function (k) { return '<button data-kn="' + id + '" data-v="' + k + '" class="' + (k === v ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div>'; }
  function knTag(id) { var v = (S.kn || {})[id]; return v === 'Can explain' ? '<span class="tag ok">Can explain</span>' : v === 'Learning' ? '<span class="tag warn">Learning</span>' : ''; }
  function dayLinks(days) { return days.map(function (d) { return '<a href="#/day/' + d + '">Day ' + d + '</a>'; }).join(', '); }
  function sdConcept(c, open) {
    return '<details class="concept nb" id="sd-' + c.id + '"' + (open ? ' open' : '') + '><summary><div style="min-width:0"><div class="row" style="gap:8px"><b>' + esc(c.name) + '</b>' + knTag(c.id) + '</div><div class="xs faint">' + esc(c.hook) + '</div></div>' + IC.chev + '</summary><div class="cbody">' +
      '<p class="lead">' + esc(c.what) + '</p><div class="notes"><div><h3>How it works</h3>' + ul(c.how) + '</div><div><h3>Use it when</h3><p class="small">' + esc(c.when) + '</p>' +
      '<div class="grid g2" style="gap:10px"><div class="mini ok"><b class="xs">GAINS</b>' + ul(c.pros) + '</div><div class="mini bad"><b class="xs">COSTS</b>' + ul(c.cons) + '</div></div>' +
      '<div class="say"><span class="hook-l">Say it in the interview</span>“' + esc(c.say) + '”</div>' + hookBox(c.hook) + '</div></div>' +
      '<div class="spread" style="margin-top:12px"><span class="xs faint">Scheduled: ' + dayLinks(c.days) + '</span>' + knSeg(c.id) + '</div></div></details>';
  }
  function sdCase(c, open, lld) {
    var top = lld ? '<p class="small"><b>Design it yourself first:</b> requirements → entities → class diagram → interfaces → patterns → core code → one extension. Then open the reference.</p>' :
      '<div class="notes"><div><h3>Functional requirements</h3>' + ul(c.fr) + '<h3>Non-functional</h3>' + ul(c.nfr) + '</div><div><h3>Back-of-envelope</h3><p class="small">' + esc(c.est) + '</p><p class="small muted">Set a 45-minute timer and design it yourself with the R-E-A-D-H-D-W framework before opening the reference below.</p></div></div>';
    var ref = lld ?
      '<div class="table-wrap"><table><tbody><tr><td style="width:22%"><b>Entities</b></td><td>' + esc(c.entities) + '</td></tr><tr><td><b>Patterns</b></td><td>' + esc(c.patterns) + '</td></tr><tr><td><b>Core logic</b></td><td>' + esc(c.logic) + '</td></tr><tr><td><b>Concurrency</b></td><td>' + esc(c.concurrency) + '</td></tr><tr><td><b>Extensions to expect</b></td><td>' + esc(c.ext) + '</td></tr></tbody></table></div>' :
      '<h3>Core components</h3>' + ul(c.components) + '<h3>Key decisions & trade-offs</h3><div class="table-wrap"><table><tbody>' + c.decisions.map(function (d) { return '<tr><td style="width:24%"><b>' + esc(d[0]) + '</b></td><td>' + esc(d[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="notes"><div><h3>Deep dives to prepare</h3>' + ul(c.deep) + '</div><div><h3>Failure scenarios</h3>' + ul(c.fail) + '</div></div>' + hookBox(c.hook);
    return '<details class="concept nb" id="case-' + c.id + '"' + (open ? ' open' : '') + '><summary><div style="min-width:0"><div class="row" style="gap:8px"><b>' + esc(c.name) + '</b><span class="tag">' + (lld ? 'LLD' : 'HLD') + '</span>' + knTag('case-' + c.id) + '</div><div class="xs faint">Scheduled: Day ' + c.days.join(', ') + '</div></div>' + IC.chev + '</summary><div class="cbody">' + top +
      '<details class="ref"><summary>Reference notes: open after your attempt</summary><div style="padding-top:10px">' + ref + '</div></details>' +
      '<div class="spread" style="margin-top:12px"><span class="xs faint">' + dayLinks(c.days) + '</span>' + knSeg('case-' + c.id) + '</div></div></details>';
  }
  function viewDesign(tab, sub) {
    tab = tab || ''; if (tab === 'concepts') tab = '';
    var known = Object.keys(S.kn || {}).filter(function (k) { return S.kn[k] === 'Can explain'; }).length, total = KS.concepts.length + KS.hld.length + KS.lldCases.length;
    var done = DAYS.filter(function (d) { return dk(d.day).sd === 'Done'; }).length;
    var h = '<h1>System Design</h1><p class="muted">Concepts, the interview method, object-oriented design and case studies. Mark each item when you can explain it without notes.</p>' +
      '<div class="grid g3 kpis"><div class="card kpi"><div class="k">Can explain</div><div class="v">' + known + '<span class="faint" style="font-size:1rem">/' + total + '</span></div>' + bar(known / total) + '</div><div class="card kpi"><div class="k">Daily sessions done</div><div class="v">' + done + '<span class="faint" style="font-size:1rem">/60</span></div>' + bar(done / 60) + '</div><div class="card kpi"><div class="k">Library</div><div class="v" style="font-size:1.2rem">' + KS.concepts.length + ' concepts</div><div class="s">' + KS.hld.length + ' HLD + ' + KS.lldCases.length + ' LLD case studies</div></div></div>' +
      tabsBar('design', SD_TABS, tab);
    if (tab === '') {
      KS.groups.forEach(function (g) { h += '<div class="group-h">' + esc(g) + '</div><div class="card pad0">' + KS.concepts.filter(function (c) { return c.group === g; }).map(function (c) { return sdConcept(c, c.id === sub); }).join('') + '</div>'; });
      return h;
    }
    if (tab === 'strategy') {
      var f = KS.framework, e = KS.estimation;
      h += '<section class="card"><h2>The 45-minute HLD interview</h2>' + hookBox(f.hook) + '<div class="steps">' + f.steps.map(function (s, i) { return '<div class="step"><span class="sn">' + (i + 1) + '</span><div><div class="row" style="gap:8px"><b>' + esc(s[0]) + '</b><span class="tag line">' + esc(s[1]) + '</span></div><p class="small" style="margin:4px 0">' + esc(s[2]) + '</p><p class="xs muted" style="margin:0"><i>' + esc(s[3]) + '</i></p></div></div>'; }).join('') + '</div><h3 style="margin-top:14px">Communication rules</h3>' + ul(f.tips) + '</section>';
      h += '<section class="card sec"><h2>Back-of-the-envelope estimation</h2>' + hookBox(e.hook) + '<div class="notes" style="margin-top:10px"><div><h3>Method</h3><ol class="q">' + e.method.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol><h3>Worked example</h3><p class="small">' + esc(e.example) + '</p><h3>Powers of two</h3><div class="table-wrap"><table><tbody>' + e.powers.map(function (r) { return '<tr><td><code>' + r[0] + '</code></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
        '<div><h3>Latency ladder</h3><div class="table-wrap"><table><tbody>' + e.latency.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td><b>' + esc(r[1]) + '</b></td></tr>'; }).join('') + '</tbody></table></div><p class="xs muted">' + esc(e.latencyNote) + '</p><h3>Typical sizes</h3><div class="table-wrap"><table><tbody>' + e.sizes.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td><b>' + esc(r[1]) + '</b></td></tr>'; }).join('') + '</tbody></table></div></div></div></section>';
      h += '<section class="card sec"><h2>The scaling ladder</h2><p class="small muted">Grow a design one step at a time, and only when a number forces you to.</p><div class="ladder">' + KS.ladder.map(function (r) { return '<div class="rung"><b>' + esc(r[0]) + '</b><span class="small muted">' + esc(r[1]) + '</span></div>'; }).join('') + '</div></section>';
      return h;
    }
    if (tab === 'lld') {
      var L = KS.lld;
      h += '<section class="card"><h2>How to run an LLD / OOD round</h2>' + hookBox(L.hook) + '<div class="steps">' + L.steps.map(function (s, i) { return '<div class="step"><span class="sn">' + (i + 1) + '</span><div><b>' + esc(s[0]) + '</b><p class="small" style="margin:4px 0 0">' + esc(s[1]) + '</p></div></div>'; }).join('') + '</div><h3 style="margin-top:14px">Tips</h3>' + ul(L.tips) + '</section>';
      h += '<section class="card sec"><h2>SOLID</h2><div class="table-wrap"><table><thead><tr><th></th><th>Principle</th><th>Meaning</th><th>Example</th><th>Remember</th></tr></thead><tbody>' + L.solid.map(function (r) { return '<tr><td><span class="brand-mark">' + r[0] + '</span></td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) + '</td><td class="muted">' + esc(r[3]) + '</td><td><b>' + esc(r[4]) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<h3 style="margin-top:14px">Other principles</h3><div class="grid g3" style="gap:10px">' + L.principles.map(function (r) { return '<div class="mini"><b>' + esc(r[0]) + '</b><p class="small" style="margin:4px 0 0">' + esc(r[1]) + '</p></div>'; }).join('') + '</div></section>';
      h += '<section class="card sec"><h2>Design patterns that show up in interviews</h2>' + hookBox(L.patternHook) + ['Creational', 'Structural', 'Behavioural'].map(function (g) {
        return '<h3 style="margin-top:14px">' + g + '</h3><div class="table-wrap"><table><thead><tr><th>Pattern</th><th>Intent</th><th>Use it for</th><th>Picture it as</th></tr></thead><tbody>' + L.patterns.filter(function (p) { return p[0] === g; }).map(function (p) { return '<tr><td><b>' + esc(p[1]) + '</b></td><td>' + esc(p[2]) + (p[4] ? '<div class="xs" style="color:var(--danger)">' + esc(p[4]) + '</div>' : '') + '</td><td class="muted">' + esc(p[3]) + '</td><td>' + esc(p[5]) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }).join('') + '</section>';
      h += '<section class="card sec"><h2>Concurrency in LLD</h2>' + ul(L.concurrency) + '</section>';
      return h;
    }
    if (tab === 'cases') {
      h += '<div class="callout small">Practice method: read the requirements, set a timer, design on paper first, then open the reference notes and write down 3 things you missed. Mark "Can explain" only when you can present it in 45 minutes without notes.</div>';
      h += '<div class="group-h">High-level design (' + KS.hld.length + ')</div><div class="card pad0">' + KS.hld.map(function (c) { return sdCase(c, c.id === sub, false); }).join('') + '</div>';
      h += '<div class="group-h">Low-level design in Java (' + KS.lldCases.length + ')</div><div class="card pad0">' + KS.lldCases.map(function (c) { return sdCase(c, c.id === sub, true); }).join('') + '</div>';
      return h;
    }
    h += '<div class="card pad0">';
    DAYS.forEach(function (d) { var s = d.sd, st = dk(d.day).sd;
      h += '<details class="concept"><summary><div style="min-width:0"><div class="row" style="gap:8px"><span class="xs faint">Day ' + d.day + '</span><b>' + esc(s.topic) + '</b><span class="tag">' + esc(s.category) + '</span></div></div><div class="cbar"><span class="tag ' + (st === 'Done' ? 'ok' : st === 'In progress' ? 'warn' : 'line') + '">' + st + '</span></div>' + IC.chev + '</summary><div class="cbody small">' +
        '<p><b>Concepts:</b> ' + esc(s.concepts) + '</p><p><b>Task:</b> ' + esc(s.task) + '</p><p><b>Deliverable:</b> ' + esc(s.deliverable) + '</p><p class="muted">' + resLinks(s.resources) + '</p>' +
        '<div class="seg">' + STATUSES.map(function (v) { return '<button data-track="sd" data-day="' + d.day + '" data-v="' + v + '" class="' + (v === st ? 'on' : '') + '">' + v + '</button>'; }).join('') + '</div></div></details>'; });
    return h + '</div>';
  }

  // ---------------------------------------------------------------- Resume prep
  var KR = KB.resume || { cats: [], analysis: {} }, KT = KB.trends || { topics: [] };
  var RQ = []; (KR.cats || []).forEach(function (c) { c.items.forEach(function (it, i) { RQ.push({ id: c.id + '-' + (i + 1), cat: c.id, catName: c.name, lv: it[0], q: it[1], a: it[2], chk: it[3] || '', code: it[4] || '' }); }); });
  var RQK = {}; RQ.forEach(function (q) { RQK[q.id] = q; });
  var LVN = { B: 'Basic', D: 'Deep', S: 'Senior probe' }, RS = ['New', 'Practising', 'Confident'];
  function rq(id) { S.rq = S.rq || {}; return S.rq[id] || (S.rq[id] = { s: 'New', last: '', note: '' }); }
  function rqk(id) { return (S.rq || {})[id] || { s: 'New', last: '', note: '' }; }
  function rqDue(id) { var x = rqk(id); if (!x.last) return true; var age = diff(today(), parse(x.last)); return x.s === 'Confident' ? age >= 7 : age >= 1; }
  function rqToday() {
    var due = RQ.filter(function (q) { return rqDue(q.id); });
    var reviewedToday = RQ.filter(function (q) { return rqk(q.id).last === iso(today()); });
    var pick = [], seen = {}, byCat = {};
    due.forEach(function (q) { (byCat[q.cat] = byCat[q.cat] || []).push(q); });
    var cats = Object.keys(byCat), i = 0;
    while (pick.length < Math.max(0, 12 - reviewedToday.length) && cats.some(function (c) { return byCat[c].length; })) { var c = cats[i++ % cats.length]; if (byCat[c].length) pick.push(byCat[c].shift()); }
    return { list: reviewedToday.concat(pick), done: reviewedToday.length };
  }
  function rqItem(q, open) {
    var x = rqk(q.id);
    return '<details class="concept nb qa" id="rq-' + q.id + '"' + (open ? ' open' : '') + '><summary><div style="min-width:0"><div class="qq">' + esc(q.q) + '</div><div class="row" style="gap:6px;margin-top:4px"><span class="tag ' + (q.lv === 'S' ? 'danger' : q.lv === 'D' ? 'warn' : 'line') + '">' + LVN[q.lv] + '</span><span class="xs faint">' + esc(q.catName) + '</span>' + (x.s !== 'New' ? '<span class="tag ' + (x.s === 'Confident' ? 'ok' : 'accent') + '">' + x.s + '</span>' : '') + '</div></div>' + IC.chev + '</summary><div class="cbody">' +
      '<details class="ref"><summary>Show model answer</summary><div class="ans">' + esc(q.a) + '</div>' + (q.code ? '<pre><code>' + esc(q.code) + '</code></pre>' : '') + (q.chk ? '<p class="xs muted" style="margin:6px 0 0"><b>What they are checking:</b> ' + esc(q.chk) + '</p>' : '') + '</details>' +
      '<label class="f" style="margin-top:10px">Your answer in your own words (with your real numbers)<textarea data-rnote="' + q.id + '" placeholder="Say it out loud first, then write the key points here">' + esc(x.note) + '</textarea></label>' +
      '<div class="spread" style="margin-top:10px"><span class="xs faint">' + (x.last ? 'Last practised ' + fmt(parse(x.last), { day: 'numeric', month: 'short' }) : 'Not practised yet') + '</span><div class="seg kn">' + RS.map(function (s) { return '<button data-rq="' + q.id + '" data-v="' + s + '" class="' + (s === x.s ? 'on' : '') + '">' + s + '</button>'; }).join('') + '</div></div></div></details>';
  }
  var RES_TABS = [['', 'Analysis'], ['today', "Today's practice"], ['bank', 'Question bank']];
  function viewResume(tab, params) {
    tab = tab || ''; var A = KR.analysis || {};
    var conf = RQ.filter(function (q) { return rqk(q.id).s === 'Confident'; }).length, prac = RQ.filter(function (q) { return rqk(q.id).s === 'Practising'; }).length;
    var h = '<h1>Resume prep</h1><p class="muted">Every line of your resume, analysed the way a senior interviewer reads it, plus ' + RQ.length + ' questions with model answers. ' + esc(KR.source || '') + '</p>' +
      '<div class="grid g3 kpis"><div class="card kpi"><div class="k">Confident</div><div class="v">' + conf + '<span class="faint" style="font-size:1rem">/' + RQ.length + '</span></div>' + bar(conf / RQ.length) + '</div><div class="card kpi"><div class="k">Practising</div><div class="v">' + prac + '</div><div class="s">answered at least once, not yet solid</div></div><div class="card kpi"><div class="k">Due today</div><div class="v">' + rqToday().list.length + '</div><div class="s">12 a day, spread across topics</div></div></div>' +
      tabsBar('resume', RES_TABS, tab);
    if (tab === '') {
      h += '<div class="callout small">' + esc(KR.note) + '</div>';
      h += '<section class="card sec"><h2>Senior reviewer’s verdict</h2><p class="lead" style="margin-top:6px">' + esc(A.verdict) + '</p><div class="table-wrap"><table><tbody>' + (A.scores || []).map(function (r) { return '<tr><td style="width:24%"><b>' + esc(r[0]) + '</b></td><td style="width:14%"><span class="tag ' + ({ Strong: 'ok', Good: 'accent', Risky: 'danger', Weak: 'danger' }[r[1]] || 'warn') + '">' + esc(r[1]) + '</span></td><td>' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
      h += '<div class="grid g2 sec"><section class="card"><h2>Strengths to lead with</h2>' + ul(A.strengths || []) + '</section><section class="card"><h2>How interviewers will probe you (usual order)</h2><ol class="q">' + (A.order || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></section></div>';
      h += '<section class="card sec"><h2>Risky claims: what they’ll ask and what to do</h2><div class="table-wrap"><table><thead><tr><th>Claim</th><th>What you’ll be asked</th><th>Action</th></tr></thead><tbody>' + (A.risks || []).map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td class="muted">' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
      h += '<section class="card sec"><h2>Fix these on the resume</h2><div class="table-wrap"><table><tbody>' + (A.fixes || []).map(function (r) { return '<tr><td style="width:16%"><span class="tag">' + esc(r[0]) + '</span></td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
      h += '<section class="card sec"><h2>Bullet rewrites (fill in your numbers)</h2>' + (A.rewrites || []).map(function (r) { return '<div class="rw"><b>' + esc(r[0]) + '</b><div class="before"><span class="hook-l">Now</span>' + esc(r[1]) + '</div><div class="after"><span class="hook-l">Stronger</span>' + esc(r[2]) + '</div></div>'; }).join('') + '</section>';
      h += '<section class="card sec"><h2>Your 60-90 second introduction</h2><div class="say" style="font-style:normal">' + esc(A.pitch) + '</div>' + ul(A.pitchNotes || []) + '</section>';
      return h;
    }
    if (tab === 'today') {
      var t = rqToday();
      h += '<div class="callout small">Daily routine (20-30 min): read the question, answer OUT LOUD without looking, then open the model answer, note what you missed in your own words, and set the status. Confident questions come back after 7 days; the rest come back tomorrow.</div>';
      h += '<div class="spread sec"><h2>' + t.done + ' of ' + t.list.length + ' practised today</h2></div>' + bar(t.list.length ? t.done / t.list.length : 0);
      h += '<div class="card pad0 sec">' + (t.list.length ? t.list.map(function (q) { return rqItem(q, false); }).join('') : '<div class="empty">Nothing due. Every question is either confident (back in 7 days) or done today.</div>') + '</div>';
      return h;
    }
    var fq = (params.get('q') || '').toLowerCase(), fc = params.get('cat') || '', fl = params.get('lv') || '', fs = params.get('st') || '';
    h += '<div class="card"><div class="filters"><input id="rqq" type="search" placeholder="Search questions or answers" value="' + esc(params.get('q') || '') + '">' +
      '<select data-rf="cat"><option value="">All topics</option>' + KR.cats.map(function (c) { return '<option value="' + c.id + '"' + (c.id === fc ? ' selected' : '') + '>' + esc(c.name) + ' (' + c.items.length + ')</option>'; }).join('') + '</select>' +
      '<select data-rf="lv"><option value="">All levels</option>' + Object.keys(LVN).map(function (k) { return '<option value="' + k + '"' + (k === fl ? ' selected' : '') + '>' + LVN[k] + '</option>'; }).join('') + '</select>' +
      '<select data-rf="st"><option value="">Any status</option>' + RS.map(function (s) { return '<option' + (s === fs ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><a class="btn" href="#/resume/bank">Clear</a></div></div>';
    var list = RQ.filter(function (q) { return (!fq || (q.q + ' ' + q.a).toLowerCase().indexOf(fq) >= 0) && (!fc || q.cat === fc) && (!fl || q.lv === fl) && (!fs || rqk(q.id).s === fs); });
    var cur = ''; h += '<p class="xs faint sec">' + list.length + ' questions</p>';
    list.forEach(function (q) { if (q.cat !== cur) { if (cur) h += '</div>'; cur = q.cat; h += '<div class="group-h">' + esc(q.catName) + '</div><div class="card pad0">'; } h += rqItem(q, false); });
    if (cur) h += '</div>'; else h += '<div class="card empty">No questions match.</div>';
    return h;
  }

  // ---------------------------------------------------------------- Tech trends
  var TS_ = ['Not started', 'Researched', 'Can explain'];
  function tr(id) { S.tr = S.tr || {}; return S.tr[id] || (S.tr[id] = { s: 'Not started', note: '', date: '' }); }
  function trk(id) { return (S.tr || {})[id] || { s: 'Not started', note: '', date: '' }; }
  function trNext() { for (var i = 0; i < KT.topics.length; i++) if (trk(KT.topics[i].id).s === 'Not started') return KT.topics[i]; return null; }
  function viewTrends(sub, params) {
    var ft = params.get('tier') || '', done = KT.topics.filter(function (t) { return trk(t.id).s !== 'Not started'; }).length, next = trNext();
    var h = '<h1>Tech trends</h1><p class="muted">What to learn as a 2026 fresher, based on current hiring reports. Research one topic a day, in order. Researched ' + esc(KT.asOf) + '.</p>' +
      '<div class="grid g3 kpis"><div class="card kpi"><div class="k">Researched</div><div class="v">' + done + '<span class="faint" style="font-size:1rem">/' + KT.topics.length + '</span></div>' + bar(done / KT.topics.length) + '</div><div class="card kpi"><div class="k">Can explain</div><div class="v">' + KT.topics.filter(function (t) { return trk(t.id).s === 'Can explain'; }).length + '</div></div><div class="card kpi"><div class="k">Today’s topic</div><div class="v" style="font-size:1.05rem">' + (next ? '<a href="#/trends/' + next.id + '">' + esc(next.name) + '</a>' : 'All done') + '</div></div></div>';
    h += '<details class="card sec"' + (sub ? '' : ' open') + '><summary style="cursor:pointer"><h2 style="display:inline">What the hiring market says right now</h2></summary>' + ul(KT.summary) + '<h3 style="margin-top:10px">Sources</h3><ul class="bul">' + KT.sources.map(function (s) { return '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener">' + esc(s[0]) + '</a> <span class="faint">· ' + esc(s[2]) + '</span></li>'; }).join('') + '</ul><h3 style="margin-top:10px">How to research a topic</h3><ol class="q">' + KT.method.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ol></details>';
    h += '<div class="tabs sec"><a href="#/trends" class="' + (!ft ? 'on' : '') + '">All</a>' + KT.tiers.map(function (t) { return '<a href="#/trends?tier=' + t[0] + '" class="' + (ft === t[0] ? 'on' : '') + '" title="' + esc(t[1]) + '">' + esc(t[0]) + ' · ' + esc(t[1].split(':')[0].split(' for')[0]) + '</a>'; }).join('') + '</div>';
    KT.tiers.forEach(function (tier) {
      if (ft && ft !== tier[0]) return;
      var ts = KT.topics.filter(function (t) { return t.tier === tier[0]; });
      h += '<div class="group-h">' + esc(tier[0] + ' · ' + tier[1]) + '</div><div class="card pad0">';
      ts.forEach(function (t) {
        var x = trk(t.id), n = KT.topics.indexOf(t) + 1;
        h += '<details class="concept nb" id="tr-' + t.id + '"' + (sub === t.id ? ' open' : '') + '><summary><div style="min-width:0"><div class="row" style="gap:8px"><span class="xs faint">#' + n + '</span><b>' + esc(t.name) + '</b><span class="tag">' + esc(t.area) + '</span>' + (x.s !== 'Not started' ? '<span class="tag ' + (x.s === 'Can explain' ? 'ok' : 'accent') + '">' + x.s + '</span>' : '') + (next && next.id === t.id ? '<span class="tag warn">Today</span>' : '') + '</div><div class="xs faint">' + esc(t.why) + '</div></div>' + IC.chev + '</summary><div class="cbody">' +
          '<div class="notes"><div><h3>What to learn</h3>' + ul(t.learn) + '<h3>Research questions to answer</h3><ol class="q">' + t.research.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></div><div><h3>Hands-on task</h3><p class="small">' + esc(t.task) + '</p><h3>Start here</h3><ul class="bul">' + t.res.map(function (r) { return '<li><a href="' + esc(r[1]) + '" target="_blank" rel="noopener">' + esc(r[0]) + '</a></li>'; }).join('') + '</ul></div></div>' +
          '<label class="f">Your research notes (answers to the questions, in your words)<textarea data-tnote="' + t.id + '" placeholder="What I learnt, with dates of anything new">' + esc(x.note) + '</textarea></label>' +
          '<div class="spread" style="margin-top:10px"><span class="xs faint">' + (x.date ? 'Updated ' + fmt(parse(x.date), { day: 'numeric', month: 'short' }) : '') + '</span><div class="seg kn">' + TS_.map(function (s) { return '<button data-tr="' + t.id + '" data-v="' + s + '" class="' + (s === x.s ? 'on' : '') + '">' + s + '</button>'; }).join('') + '</div></div></div></details>';
      });
      h += '</div>';
    });
    return h;
  }
  function viewMore() {
    return '<h1>All sections</h1><div class="grid g2 sec">' + NAV.map(function (n) { return '<a class="card morecard" href="#/' + n[0] + '">' + IC[n[0]] + '<b>' + n[1] + '</b></a>'; }).join('') + '<a class="card morecard" href="#/settings">' + IC.plan + '<b>Settings &amp; data</b></a></div>';
  }

  function viewRevise() {
    var g = { overdue: [], today: [], soon: [] };
    PROBS.forEach(function (p) { var s = due(pk(p.key)); if (g[s]) g[s].push(p); });
    var backlog = PROBS.filter(function (p) { return needsResolve(pk(p.key)); });
    var mistakes = PROBS.filter(function (p) { var m = pk(p.key).mk; return m && (m.reason || m.wrong || m.insight); });
    var h = '<h1>Revise</h1><p class="muted">Spaced repetition after 0, 1, 3, 7, 14 and 30 days. A review = re-derive the approach and complexity aloud, or re-code it closed-book. Clear overdue items before new problems.</p>' +
      '<div class="grid g4 kpis"><div class="card kpi"><div class="k">Overdue</div><div class="v" style="color:var(--danger)">' + g.overdue.length + '</div></div><div class="card kpi"><div class="k">Due today</div><div class="v">' + g.today.length + '</div></div><div class="card kpi"><div class="k">Next 3 days</div><div class="v">' + g.soon.length + '</div></div><div class="card kpi"><div class="k">Re-solve backlog</div><div class="v">' + backlog.length + '</div></div></div>';
    h += '<section class="sec"><div class="sec-h"><h2>Due now</h2></div><div class="card">' + ((g.overdue.length + g.today.length) ? '<ul class="list">' + g.overdue.concat(g.today).map(revRow).join('') + '</ul>' : '<p class="muted small" style="margin:0">All clear.</p>') + '</div></section>';
    h += '<section class="sec"><div class="sec-h"><h2>Re-solve backlog <span class="faint small">(solved with help - redo closed-book)</span></h2></div><div class="card pad0"><ul class="plist">' + (backlog.length ? backlog.map(function (p) { return problemRow(p, { concept: true }); }).join('') : '<li class="empty">Empty - nice.</li>') + '</ul></div></section>';
    h += '<section class="sec"><div class="sec-h"><h2>Mistake log</h2><span class="xs faint">Add entries from any problem’s panel</span></div><div class="card pad0">' + (mistakes.length ? '<div class="table-wrap"><table><thead><tr><th>Problem</th><th>Why it failed</th><th>Wrong assumption</th><th>Correct insight</th><th>Level</th></tr></thead><tbody>' +
      mistakes.map(function (p) { var x = pk(p.key); return '<tr><td><a href="#" data-open="' + p.key + '">' + p.id + '. ' + esc(p.title) + '</a><div class="xs faint">' + esc(p.conceptName) + '</div></td><td>' + esc(x.mk.reason) + '</td><td>' + esc(x.mk.wrong) + '</td><td>' + esc(x.mk.insight) + '</td><td>' + lbadge(x.m) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">No mistakes logged yet. When a problem ends at L1-L3, open it and fill in “What went wrong”.</div>') + '</div></section>';
    return h;
  }

  function viewLearn(tab) {
    tab = tab || 'ai';
    var tabs = [['ai', 'AI & Agents'], ['sf', 'Salesforce'], ['res', 'Resources']];
    var h = '<h1>AI & Salesforce</h1><p class="muted">Two 30-minute daily tracks. System Design has its own section.</p><div class="tabs sec">' + tabs.map(function (t) { return '<a href="#/learn/' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') + '</div>';
    if (tab === 'res') {
      ['DSA', 'System Design', 'AI', 'Salesforce', 'Career'].forEach(function (tr) {
        var l = RES.filter(function (r) { return r.track === tr; });
        h += '<div class="card" style="margin-bottom:14px"><h2 style="margin-bottom:6px">' + tr + '</h2><ul class="list">' + l.map(function (r) { return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener" style="font-weight:600">' + esc(r.title) + '</a><div class="xs muted">' + esc(r.note) + '</div></li>'; }).join('') + '</ul></div>';
      });
      return h;
    }
    var intro = { ai: 'Foundations → LLM apps → RAG → tool-calling agents → MCP server and client → multi-step workflows → evaluated, observable agents → dated trend reviews. Python by default; free local models via Ollama work. MCP sessions follow the 2026-07-28 spec (stateless, no initialize handshake).',
      sf: 'Advanced track: trigger frameworks, async Apex, events, integrations, security and sharing, LWC, data modelling, DevOps and architecture case studies. Salesforce AMTS interviews test DSA, OOP and CS fundamentals, so this track builds project depth and helps for Salesforce-ecosystem roles.' }[tab];
    var done = DAYS.filter(function (d) { return dk(d.day)[tab] === 'Done'; }).length;
    h += '<div class="card"><p class="small muted" style="margin-top:0">' + esc(intro) + '</p><div class="spread small"><b>' + done + ' / 60 sessions done</b><span>' + pct(done / 60) + '</span></div>' + bar(done / 60) + '</div>';
    h += '<div class="card pad0 sec">';
    DAYS.forEach(function (d) { var s = d[tab], st = dk(d.day)[tab];
      h += '<details class="concept"><summary><div style="min-width:0"><div class="row" style="gap:8px"><span class="xs faint">Day ' + d.day + '</span><b>' + esc(s.topic) + '</b>' + (s.category ? '<span class="tag">' + esc(s.category) + '</span>' : '') + '</div></div><div class="cbar"><span class="tag ' + (st === 'Done' ? 'ok' : st === 'In progress' ? 'warn' : 'line') + '">' + st + '</span></div>' + IC.chev + '</summary><div class="cbody small">' +
        (s.concepts ? '<p><b>Concepts:</b> ' + esc(s.concepts) + '</p>' : '') + '<p><b>Task:</b> ' + esc(s.task) + '</p><p><b>Output:</b> ' + esc(s.deliverable || s.output) + '</p><p class="muted">' + resLinks(s.resources) + '</p>' +
        '<div class="seg">' + STATUSES.map(function (v) { return '<button data-track="' + tab + '" data-day="' + d.day + '" data-v="' + v + '" class="' + (v === st ? 'on' : '') + '">' + v + '</button>'; }).join('') + '</div></div></details>'; });
    return h + '</div>';
  }

  function viewProgress(tab) {
    tab = tab || 'overview';
    var t = totals(), pd = progDay();
    var tabs = [['overview', 'Overview'], ['concepts', 'Concepts'], ['weekly', 'Weekly review'], ['readiness', 'Interview readiness']];
    var h = '<h1>Progress</h1><p class="muted">Computed only from what you log. No logs, no numbers.</p><div class="tabs sec">' + tabs.map(function (x) { return '<a href="#/progress/' + x[0] + '" class="' + (x[0] === tab ? 'on' : '') + '">' + x[1] + '</a>'; }).join('') + '</div>';
    if (tab === 'overview') {
      h += '<div class="grid g4 kpis"><div class="card kpi"><div class="k">Program</div><div class="v">Day ' + pd + '</div><div class="s">' + (60 - pd) + ' days left</div></div><div class="card kpi"><div class="k">Overall</div><div class="v">' + pct(t.overall) + '</div>' + bar(t.overall) + '</div><div class="card kpi"><div class="k">Streak</div><div class="v">' + streak() + '</div><div class="s">days in a row</div></div><div class="card kpi"><div class="k">Hint-assisted</div><div class="v">' + t.hinted + '</div><div class="s">of ' + t.att + ' attempted</div></div></div>';
      h += '<div class="grid g2 sec"><div class="card"><h2>Activity</h2><p class="xs faint">One square per program day, coloured by completion.</p><div class="heat">' + DAYS.map(function (d) { var c = dayPct(d); return '<a href="#/day/' + d.day + '" title="Day ' + d.day + ' · ' + pct(c) + '" data-l="' + (c === 0 ? 0 : c < .3 ? 1 : c < .6 ? 2 : c < .99 ? 3 : 4) + '" class="' + (d.day === pd ? 'today' : '') + '"></a>'; }).join('') + '</div></div>' +
        '<div class="card"><h2>Mastery of attempted problems</h2><p class="xs faint">' + t.dist[0] + ' not yet attempted. Only L5 counts as strong.</p>' + (t.att ? barChart(t.dist.slice(1).map(function (v, i) { return { l: LEVELS[i + 1], v: v, c: 'var(--l' + (i + 1) + ')' }; }), { label: 'mastery' }) : '<div class="empty">Log your first problem to see this.</div>') + '</div></div>';
      h += '<div class="card sec"><h2>Tracks</h2>' + [['DSA problems attempted', t.att / PROBS.length], ['System Design', t.tracks.sd / 60], ['AI & Agents', t.tracks.ai / 60], ['Salesforce', t.tracks.sf / 60]].map(function (r) { return '<div style="margin:12px 0"><div class="spread small"><span>' + r[0] + '</span><b>' + pct(r[1]) + '</b></div>' + bar(r[1]) + '</div>'; }).join('') + '</div>';
      h += '<div class="card sec"><h2>Daily completion</h2>' + lineChart([{ v: DAYS.map(function (d) { return d.day <= Math.max(pd, 1) ? dayPct(d) : null; }), c: 'var(--accent)' }], { step: 7, label: 'daily completion' }) + '</div>';
      return h;
    }
    if (tab === 'concepts') {
      var stats = CONCEPTS.map(function (c) { return { c: c, s: conceptStats(c) }; });
      var weak = stats.filter(function (x) { return x.s.att >= 3; }).sort(function (a, b) { return a.s.avg - b.s.avg; }).slice(0, 3);
      h += '<div class="callout small">' + (weak.length ? '<b>Weakest by evidence:</b> ' + weak.map(function (x) { return esc(x.c.name) + ' (avg ' + x.s.avg.toFixed(1) + ')'; }).join(' · ') + '. Re-solve their L1-L3 problems first.' : 'Weak-area analysis appears once a concept has 3+ attempted problems.') + '</div>';
      h += '<div class="card pad0 sec"><div class="table-wrap"><table><thead><tr><th>Concept</th><th>Attempted</th><th>L4+</th><th>L5</th><th>Avg level</th><th style="width:22%">Progress</th><th>Status</th></tr></thead><tbody>' +
        stats.map(function (x) { return '<tr><td><a href="#/dsa/' + x.c.code + '">' + esc(x.c.name) + '</a><div class="xs faint">' + esc(x.c.group) + '</div></td><td>' + x.s.att + '/' + x.s.total + '</td><td>' + x.s.l4 + '</td><td>' + x.s.l5 + '</td><td>' + (x.s.avg == null ? '—' : x.s.avg.toFixed(2)) + '</td><td>' + bar(x.s.l4 / x.s.total) + '</td><td><span class="tag ' + ({ Strong: 'ok', Developing: 'warn', Weak: 'danger' }[x.s.status] || 'line') + '">' + x.s.status + '</span></td></tr>'; }).join('') + '</tbody></table></div></div>';
      return h + '<p class="xs faint">Strong = average level ≥ 4.5 and ≥ 60% of attempted at L5. Developing = average ≥ 3.5.</p>';
    }
    if (tab === 'weekly') {
      var ser = [[], []];
      for (var w = 1; w <= 9; w++) { var m = weekM(w); ser[0].push(m.rate); ser[1].push(m.cons); }
      h += '<div class="card"><h2>Trend</h2>' + lineChart([{ name: 'Independent rate', v: ser[0], c: 'var(--accent)' }, { name: 'Consistency', v: ser[1], c: '#f59e0b' }], { prefix: 'W', label: 'weekly trend' }) + '</div><div class="grid g3 sec">';
      for (w = 1; w <= 9; w++) { var mm = weekM(w), x = S.weekly[w] || {};
        h += '<div class="card"><div class="spread"><h2>Week ' + w + '</h2><span class="xs faint">Day ' + mm.d1 + '-' + mm.d2 + '</span></div><p class="xs muted">Independent ' + pct(mm.rate) + ' · speed ' + (mm.ratio == null ? '—' : mm.ratio.toFixed(2) + '×') + ' · consistency ' + pct(mm.cons) + '</p><div class="grid g2" style="gap:8px">' +
          [['test', 'Timed test /10'], ['pattern', 'Pattern recog. /5'], ['sd', 'System Design /5'], ['ai', 'AI /5'], ['sf', 'Salesforce /5'], ['ret', 'Re-solve /10']].map(function (f) { return '<label class="f">' + f[1] + '<input type="number" min="0" max="10" data-week="' + w + '" data-wf="' + f[0] + '" value="' + esc(x[f[0]] == null ? '' : x[f[0]]) + '"></label>'; }).join('') + '</div>' +
          '<label class="f" style="margin-top:8px">Weakest 3 areas &amp; next week’s plan<textarea data-week="' + w + '" data-wf="notes">' + esc(x.notes || '') + '</textarea></label></div>'; }
      return h + '</div><p class="xs faint">Rubric: 1 can’t start · 2 partial with hints · 3 correct but slow/unclear · 4 correct, on time, clear · 5 also handles follow-ups.</p>';
    }
    // readiness
    var r = S.ready || {};
    h += '<div class="callout small">No invented percentages. Each criterion shows your evidence against a coaching target (not a company rule). Meeting every target never guarantees an offer.</div>' +
      '<div class="card sec"><h2>Your manual evidence</h2><div class="grid g4" style="gap:10px;margin-top:10px">' + [['star', 'STAR stories written'], ['mocks', 'Coding mocks passed'], ['sql', 'SQL / DBMS test /10'], ['oop', 'Java / OOP quiz /10']].map(function (f) { return '<label class="f">' + f[1] + '<input type="number" min="0" data-ready="' + f[0] + '" value="' + esc(r[f[0]] == null ? '' : r[f[0]]) + '"></label>'; }).join('') + '</div></div><div class="grid g2 sec">' +
      readiness().map(function (role) { var met = 0, rows = role.c.map(function (c) { var v = c[1], ok = v == null ? null : (c[3] === '<=' ? v <= c[2] : v >= c[2]); if (ok) met++;
        return '<tr><td>' + esc(c[0]) + '</td><td>' + (v == null ? '—' : c[4] ? pct(v) : (Math.round(v * 100) / 100)) + '</td><td class="faint">' + c[3] + ' ' + (c[4] ? pct(c[2]) : c[2]) + '</td><td>' + (ok == null ? '<span class="tag line">No data</span>' : ok ? '<span class="tag ok">Met</span>' : '<span class="tag danger">Not yet</span>') + '</td></tr>'; }).join('');
        return '<div class="card"><div class="spread"><h2>' + esc(role.n) + '</h2><span class="tag accent">' + met + ' of ' + role.c.length + '</span></div><p class="xs muted">' + esc(role.e) + '</p><div class="table-wrap"><table><tbody>' + rows + '</tbody></table></div></div>'; }).join('') + '</div>';
    return h;
  }
  function weekM(w) {
    var probs = PROBS.filter(function (p) { return Math.floor((p.day - 1) / 7) + 1 === w; }), att = probs.filter(function (p) { return lvl(pk(p.key).m) >= 1; });
    var a = 0, t = 0; att.forEach(function (p) { var m = +pk(p.key).min; if (m > 0) { a += m; t += p.targetMin; } });
    var d1 = (w - 1) * 7 + 1, d2 = Math.min(w * 7, 60), act = 0; for (var i = d1; i <= d2; i++) if (active(iso(dayDate(i)))) act++;
    return { rate: att.length ? att.filter(function (p) { return lvl(pk(p.key).m) >= 4; }).length / att.length : null, ratio: t ? a / t : null, cons: act / (d2 - d1 + 1), d1: d1, d2: d2 };
  }
  function readiness() {
    var r = S.ready || {}, t = totals(), num = function (k) { return r[k] == null || r[k] === '' ? null : +r[k]; };
    var med = PROBS.filter(function (p) { return p.difficulty === 'Medium' && lvl(pk(p.key).m) >= 1; });
    var medRate = med.length ? med.filter(function (p) { return lvl(pk(p.key).m) >= 4; }).length / med.length : null;
    var hard = PROBS.filter(function (p) { return p.difficulty === 'Hard' && lvl(pk(p.key).m) >= 4; }).length;
    var strong = CONCEPTS.filter(function (c) { return conceptStats(c).status === 'Strong'; }).length;
    var cAvg = function (code) { return conceptStats(CK[code]).avg; };
    var dpAvg = (function () { var v = ['D1', 'D2', 'DK', 'DL', 'DSTR', 'DM', 'DA'].map(cAvg).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; })();
    var kn = S.kn || {}, can = function (pre) { return Object.keys(kn).filter(function (k) { return kn[k] === 'Can explain' && (pre ? k.indexOf(pre) === 0 : k.indexOf('case-') !== 0); }).length; };
    var lldIds = (KS.lldCases || []).map(function (c) { return 'case-' + c.id; }), lldCan = lldIds.filter(function (k) { return kn[k] === 'Can explain'; }).length, hldCan = can('case-') - lldCan;
    var sdc = function (cat) { return DAYS.filter(function (d) { return d.sd.category === cat && dk(d.day).sd === 'Done'; }).length; };
    return [
      { n: 'Amazon SDE-1', e: 'Anecdotal, medium confidence (2022-2026 candidate reports): online assessment, then ~3 rounds mixing DSA, object-oriented design and Leadership Principles.', c: [['Medium problems attempted', med.length, 70, '>='], ['Medium solved at L4+', medRate, .7, '>=', 1], ['Hard problems at L4+', hard, 12, '>='], ['Speed (actual ÷ target)', t.ratio, 1, '<='], ['Strong concepts', strong, 10, '>='], ['STAR stories', num('star'), 12, '>='], ['LLD case studies you can explain', lldCan, 6, '>=']] },
      { n: 'Salesforce AMTS', e: 'Anecdotal, medium confidence (LeetCode Discuss 2026, Glassdoor): 3-question coding test; Medium DSA (arrays, strings, heaps, graphs); LRU/LFU with OOP; DBMS indexing, OS, OOP.', c: [['Medium solved at L4+', medRate, .65, '>=', 1], ['Medium problems attempted', med.length, 60, '>='], ['Java / OOP quiz', num('oop'), 8, '>='], ['LLD sessions done', sdc('LLD'), 8, '>='], ['LLD case studies you can explain', lldCan, 5, '>='], ['SQL / DBMS test', num('sql'), 7, '>='], ['Coding mocks passed', num('mocks'), 3, '>=']] },
      { n: 'Infosys SP / DSE', e: 'Secondary sources, medium-low confidence: 3-hour, 3-problem coding round, then a technical interview. Reported pay ~₹9.5 LPA (SP) and ~₹6.25 LPA (DSE), below your ₹20 LPA target.', c: [['Hard problems at L4+', hard, 15, '>='], ['DP concepts average level', dpAvg, 3.5, '>='], ['Graphs average level', cAvg('GB'), 3.5, '>='], ['Speed (actual ÷ target)', t.ratio, 1, '<='], ['SQL / DBMS test', num('sql'), 7, '>=']] },
      { n: 'Product companies (general)', e: 'Medium confidence: DSA + CS fundamentals + LLD are standard; HLD is lighter at entry level.', c: [['L5 problems', t.l5, 100, '>='], ['Strong concepts', strong, 16, '>='], ['HLD sessions done', sdc('HLD'), 12, '>='], ['SD concepts you can explain', can(''), 18, '>='], ['HLD case studies you can explain', hldCan, 8, '>='], ['CS fundamentals sessions', sdc('CS'), 5, '>='], ['Design mocks done', sdc('Mock'), 8, '>='], ['Coding mocks passed', num('mocks'), 4, '>=']] }
    ];
  }

  function viewSettings() {
    var s = S.settings;
    return '<h1>Settings</h1><div class="grid g2 sec"><div class="card"><h2>Plan</h2><div class="grid" style="gap:12px;margin-top:12px">' +
      '<label class="f">Day 1 date<input type="date" id="sStart" value="' + esc(s.start) + '"></label>' +
      (USER ? '' : '<label class="f">Your name<input id="sName" value="' + esc(s.name || '') + '" placeholder="Shown on the Today page"></label>') +
      '<label class="f">Theme<select id="sTheme">' + [['', 'Match system'], ['light', 'Light'], ['dark', 'Dark']].map(function (x) { var cur = localStorage.getItem('ee60.theme') || ''; return '<option value="' + x[0] + '"' + (x[0] === cur ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div></div>' +
      '<div class="card"><h2>Account</h2>' + (USER ? '<p class="small">Signed in as <b>' + esc(USER.email || USER.displayName) + '</b>. Progress syncs to your private cloud document and follows you to any device.</p><button class="btn" data-act="signout">Sign out</button>' :
        '<p class="small">Device mode: progress is stored only in this browser. ' + (cloudConfigured() ? '<button class="btn sm pri" data-act="gologin">Sign in with Google</button>' : 'Set up Google sign-in (see README) to sync across devices.') + '</p>') +
      '<h2 style="margin-top:18px">Your data</h2><p class="small muted">Backups include problems, levels, notes, mistakes, track status and weekly scores.</p><div class="row"><button class="btn" data-act="export">Download backup</button><label class="btn" style="cursor:pointer">Restore backup<input type="file" id="sImport" accept=".json" hidden></label><button class="btn" data-act="csv">Export CSV</button></div>' +
      '<p style="margin-top:16px"><button class="btn danger sm" data-act="reset">Reset all progress</button></p></div></div>' +
      '<div class="card sec"><h2>How to use this daily</h2><ol class="q"><li>Open <b>Today</b>. Read the concept notes, then solve the problems in order on LeetCode (↗).</li><li>After each problem, tap it and set your level honestly. Opening a hint first caps it at L3.</li><li>Clear <b>Revise</b> items, then do the three track sessions and mark them.</li><li>End of day: recall questions without notes, coding check, short reflection.</li><li>Every 7th day: timed test. Fill <b>Progress → Weekly review</b> and send me your weakest areas to re-plan.</li></ol></div>';
  }

  // ================================================================ problem drawer
  var openKey = null;
  function drawerHtml(k) {
    var p = PK[k], x = pk(k), L = lvl(x.m), shown = x.hints || 0, cp = cap(x), n = nextRev(x);
    var names = ['Key observation', 'Data structure or pattern', 'Direction of optimisation', 'Pseudocode'];
    var h = '<div class="dh"><div class="spread"><span class="xs faint">' + esc(p.conceptName) + ' · Day ' + p.day + (p.timed ? ' · Timed' : '') + '</span><button class="btn ghost sm" data-act="close" aria-label="Close">✕</button></div>' +
      '<h2 style="font-size:1.2rem;margin-top:6px">' + p.id + '. ' + esc(p.title) + '</h2><div class="row" style="margin-top:8px">' + dtag(p.difficulty) + '<span class="tag">' + esc(p.pattern) + '</span><span class="tag line">⏱ ' + p.targetMin + ' min</span></div>' +
      '<div class="row" style="margin-top:12px"><a class="btn pri" href="' + esc(p.url) + '" target="_blank" rel="noopener">Solve on LeetCode ' + IC.ext + '</a>' + (L >= 1 || shown >= 4 ? '<a class="btn" href="' + esc(p.editorial) + '" target="_blank" rel="noopener">Editorial</a>' : '') + '</div></div><div class="db">';
    h += '<div class="blk"><h3>Goal</h3><p style="margin:0">' + esc(p.objective) + '</p><p class="small muted" style="margin:6px 0 0"><b>Know first:</b> ' + esc(p.prereq) + '</p></div>' +
      '<div class="blk"><h3>Recognition clue</h3><p style="margin:0">' + esc(p.clue) + '</p></div>' +
      '<div class="blk"><h3>Method</h3><p class="small muted" style="margin:0">Restate input/output and constraints → brute force + its complexity → name the repeated work → pick the pattern → code → test edge cases → state time and space.' + (/^D/.test(p.concept) ? ' <b>DP:</b> state, meaning of dp, choices, transition, base cases, fill order, space, complexity.' : '') + '</p></div>';
    h += '<div class="blk"><h3>Hints (' + shown + '/4)</h3>';
    for (var i = 0; i < 4; i++) {
      if (i < shown) h += '<div class="hint"><b>' + (i + 1) + ' · ' + names[i] + ':</b> ' + esc(p.hints[i]) + '</div>';
      else if (i === shown) h += '<button class="reveal" data-act="hint" data-key="' + k + '">Reveal hint ' + (i + 1) + ': ' + names[i] + (L < 4 && !x.hintEarly ? ' <span class="faint">(caps this problem at L3)</span>' : '') + '</button>';
    }
    h += '</div><div class="blk"><h3>Key idea &amp; complexity</h3>' + (x.trick ? '<div class="hint"><b>Key idea:</b> ' + esc(p.trick) + '<br><b>Target:</b> <code>' + esc(p.time) + '</code> time · <code>' + esc(p.space) + '</code> space<br><b>Common mistake:</b> ' + esc(p.mistake) + '</div>' :
      '<button class="reveal" data-act="trick" data-key="' + k + '">Show the key idea, target complexity and common mistake' + (L < 1 ? ' <span class="faint">(after you attempt)</span>' : '') + '</button>') +
      '<p class="small" style="margin-top:10px"><b>Next:</b> <a href="' + esc(p.variation.url) + '" target="_blank" rel="noopener">LC ' + p.variation.id + ' ' + esc(p.variation.title) + '</a> <span class="faint">(variation)</span></p></div>';
    h += '<div class="blk" style="border-top:1px solid var(--line);padding-top:16px"><h3>Your result</h3><div class="seg lv">' + LEVELS.map(function (lv, i) { return '<button data-lv="' + lv + '" data-key="' + k + '" data-v="' + lv + '" class="' + (lv === x.m ? 'on' : '') + '"' + (i > cp ? ' disabled title="Capped at L3: a hint or the key idea was opened before solving"' : '') + '>' + lv + '</button>'; }).join('') + '</div>' +
      '<div class="lvl-help">' + esc(META.masteryLevels[x.m || 'L0']) + (cp < 5 ? ' · capped at L3 (help used before solving). Re-solve cold later to earn L4/L5.' : '') + '</div>' +
      '<div class="grid g3" style="gap:10px;margin-top:12px"><label class="f">Time taken (min)<input type="number" min="0" max="600" data-pf="min" data-key="' + k + '" value="' + esc(x.min) + '"></label><label class="f">Date solved<input type="date" data-pf="date" data-key="' + k + '" value="' + esc(x.date) + '"></label><label class="f">Reviews done<input type="number" min="0" max="6" data-pf="rev" data-key="' + k + '" value="' + esc(x.rev || 0) + '"></label></div>' +
      '<p class="xs faint" style="margin:8px 0 0">Next review: <b>' + (n === 'done' ? 'complete' : n ? fmt(n, { weekday: 'short', day: 'numeric', month: 'short' }) : 'after you log a level') + '</b>' + (x.hints ? ' · hints used: ' + x.hints : '') + '</p>' +
      '<label class="f" style="margin-top:12px">Notes (approach, edge cases)<textarea data-pf="notes" data-key="' + k + '">' + esc(x.notes) + '</textarea></label></div>';
    if (L >= 1 && L <= 3 || (x.mk && (x.mk.reason || x.mk.wrong))) {
      var mk = x.mk || {};
      h += '<div class="blk" style="border-top:1px solid var(--line);padding-top:16px"><h3>What went wrong (mistake log)</h3><label class="f">Reason<select data-mk="reason" data-key="' + k + '"><option value=""></option>' + ['Did not recognise the pattern', 'Wrong approach', 'Missed an edge case', 'Implementation bug', 'Complexity too high', 'Ran out of time', 'Concept gap'].map(function (r) { return '<option' + (r === mk.reason ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></label>' +
        '<label class="f" style="margin-top:8px">Wrong assumption<textarea data-mk="wrong" data-key="' + k + '">' + esc(mk.wrong || '') + '</textarea></label><label class="f" style="margin-top:8px">Correct insight<textarea data-mk="insight" data-key="' + k + '">' + esc(mk.insight || '') + '</textarea></label></div>';
    }
    return h + '</div>';
  }
  function openDrawer(k) { openKey = k; var dr = document.getElementById('drawer'); dr.innerHTML = drawerHtml(k); dr.classList.add('on'); document.getElementById('scrim').classList.add('on'); }
  function refreshDrawer() { if (openKey) { var dr = document.getElementById('drawer'), y = dr.querySelector('.db') ? dr.querySelector('.db').scrollTop : 0; dr.innerHTML = drawerHtml(openKey); var db = dr.querySelector('.db'); if (db) db.scrollTop = y; } }
  function closeDrawer() { openKey = null; document.getElementById('drawer').classList.remove('on'); document.getElementById('scrim').classList.remove('on'); render(true); }

  // ================================================================ events
  function setLevel(k, v) {
    var x = ps(k); if (lvl(v) > cap(x)) { toast('Capped at L3 - help was used before solving.'); return; }
    x.m = v; if (lvl(v) >= 1 && !x.date) x.date = iso(today()); if (lvl(v) === 0) { x.date = ''; x.rev = 0; }
    save(); refreshDrawer();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act],[data-open],[data-track],[data-lv],[data-kn],[data-rq],[data-tr]');
    if (e.target.closest('[data-stop]')) return;
    if (!a) { if (e.target.id === 'scrim') closeDrawer(); var m = document.querySelector('.menu'); if (m && !e.target.closest('.menu')) m.remove(); return; }
    if (a.dataset.open) { e.preventDefault(); openDrawer(a.dataset.open); return; }
    if (a.dataset.lv) { setLevel(a.dataset.key, a.dataset.lv); return; }
    if (a.dataset.rq) { var rx = rq(a.dataset.rq); rx.s = a.dataset.v; rx.last = iso(today()); save(); render(true); var el2 = document.getElementById('rq-' + a.dataset.rq); if (el2) el2.open = true; return; }
    if (a.dataset.tr) { var tx = tr(a.dataset.tr); tx.s = a.dataset.v; tx.date = iso(today()); save(); render(true); var el3 = document.getElementById('tr-' + a.dataset.tr); if (el3) el3.open = true; return; }
    if (a.dataset.kn) { S.kn = S.kn || {}; S.kn[a.dataset.kn] = a.dataset.v; save(); render(true); return; }
    if (a.dataset.track) { ds(a.dataset.day)[a.dataset.track] = a.dataset.v; save(); render(true); return; }
    var act = a.dataset.act, k = a.dataset.key, x;
    if (act === 'close') return closeDrawer();
    if (act === 'hint') { x = ps(k); if (lvl(x.m) < 4) x.hintEarly = true; x.hints = Math.min(4, (x.hints || 0) + 1); save(); refreshDrawer(); return; }
    if (act === 'trick') { x = ps(k); if (lvl(x.m) < 1) { if (!confirm('This shows the core idea. Reveal before attempting? It caps this problem at L3.')) return; x.trickEarly = true; } x.trick = true; save(); refreshDrawer(); return; }
    if (act === 'reviewed') { x = ps(k); x.rev = Math.min(6, (+x.rev || 0) + 1); save(); render(true); toast('Review logged · next one scheduled'); return; }
    if (act === 'menu') { showMenu(a); return; }
    if (act === 'signout') { if (fb) fb.signOut(fb.auth).then(function () { location.reload(); }); return; }
    if (act === 'gologin') { localStorage.removeItem('ee60.mode'); location.reload(); return; }
    if (act === 'export') { dl('elite-engineer-backup-' + iso(today()) + '.json', JSON.stringify(S, null, 1), 'application/json'); return; }
    if (act === 'csv') { exportCsv(); return; }
    if (act === 'reset') { if (confirm('Erase ALL progress? Download a backup first.') && confirm('This cannot be undone. Erase?')) { S = fresh(); save(true); render(); toast('Progress reset'); } return; }
  });
  function showMenu(btn) {
    var old = document.querySelector('.menu'); if (old) { old.remove(); return; }
    var r = btn.getBoundingClientRect(), m = document.createElement('div'); m.className = 'menu';
    m.innerHTML = (USER ? '<div class="xs faint" style="padding:8px 12px">' + esc(USER.email || '') + '</div>' : '<div class="xs faint" style="padding:8px 12px">Device mode</div>') + '<a href="#/settings">Settings &amp; data</a><button data-act="theme">Toggle dark mode</button>' + (USER ? '<button data-act="signout">Sign out</button>' : (cloudConfigured() ? '<button data-act="gologin">Sign in with Google</button>' : ''));
    document.body.appendChild(m);
    var top = r.top > window.innerHeight / 2 ? r.top - m.offsetHeight - 6 : r.bottom + 6; m.style.top = Math.max(8, top) + 'px'; m.style.left = Math.min(window.innerWidth - m.offsetWidth - 8, Math.max(8, r.left)) + 'px';
    m.addEventListener('click', function (e) { var b = e.target.closest('[data-act="theme"]'); if (b) { var dark = (document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'; var t = dark ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', t); localStorage.setItem('ee60.theme', t); } setTimeout(function () { m.remove(); }, 0); });
  }
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.pf && t.dataset.pf !== 'notes') { var x = ps(t.dataset.key), f = t.dataset.pf;
      x[f] = f === 'rev' ? Math.max(0, Math.min(6, parseInt(t.value, 10) || 0)) : f === 'min' ? (t.value === '' ? '' : Math.max(0, parseInt(t.value, 10) || 0)) : t.value; save(); refreshDrawer(); return; }
    if (t.dataset.mk) { var y = ps(t.dataset.key); y.mk = y.mk || {}; y.mk[t.dataset.mk] = t.value; save(); return; }
    if (t.dataset.chk) { ds(t.dataset.day).chk[t.dataset.chk] = t.checked; save(); return; }
    if (t.dataset.week) { var w = S.weekly[t.dataset.week] = S.weekly[t.dataset.week] || {}; w[t.dataset.wf] = t.type === 'number' ? (t.value === '' ? null : +t.value) : t.value; save(); return; }
    if (t.dataset.ready) { S.ready[t.dataset.ready] = t.value === '' ? null : +t.value; save(); render(true); return; }
    if (t.dataset.rf) { var rp = params(); if (t.value) rp.set(t.dataset.rf, t.value); else rp.delete(t.dataset.rf); location.hash = '#/resume/bank?' + rp.toString(); return; }
    if (t.dataset.f) { var p = params(); if (t.value) p.set(t.dataset.f, t.value); else p.delete(t.dataset.f); location.hash = '#/dsa?' + p.toString(); return; }
    if (t.id === 'sStart' && parse(t.value)) { S.settings.start = t.value; save(); toast('Start date saved'); return; }
    if (t.id === 'sName') { S.settings.name = t.value; save(); return; }
    if (t.id === 'sTheme') { if (t.value) { document.documentElement.setAttribute('data-theme', t.value); localStorage.setItem('ee60.theme', t.value); } else { document.documentElement.removeAttribute('data-theme'); localStorage.removeItem('ee60.theme'); } return; }
    if (t.id === 'sImport' && t.files[0]) { var rd = new FileReader(); rd.onload = function () { try { var o = JSON.parse(rd.result); if (!o || !o.p || !o.settings) throw 0; if (!confirm('Replace all progress with this backup?')) return; S = normalise(o); save(true); render(); toast('Backup restored'); } catch (err) { toast('Not a valid backup file'); } }; rd.readAsText(t.files[0]); t.value = ''; }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t.dataset.pf === 'notes') { ps(t.dataset.key).notes = t.value; clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
    if (t.dataset.dnote) { ds(t.dataset.dnote).notes = t.value; clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
    if (t.dataset.mk && t.tagName === 'TEXTAREA') { var y = ps(t.dataset.key); y.mk = y.mk || {}; y.mk[t.dataset.mk] = t.value; clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
    if (t.dataset.rnote) { var rx = rq(t.dataset.rnote); rx.note = t.value; clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
    if (t.dataset.tnote) { var tx = tr(t.dataset.tnote); tx.note = t.value; tx.date = iso(today()); clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
    if (t.id === 'rqq') { clearTimeout(t._t); t._t = setTimeout(function () { var p = params(); if (t.value) p.set('q', t.value); else p.delete('q'); history.replaceState(null, '', '#/resume/bank?' + p.toString()); render(true); var el = document.getElementById('rqq'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 250); }
    if (t.id === 'fq') { clearTimeout(t._t); t._t = setTimeout(function () { history.replaceState(null, '', '#/dsa/finder' + (t.value ? '?q=' + encodeURIComponent(t.value) : '')); render(true); var el = document.getElementById('fq'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 200); }
    if (t.id === 'dq') { clearTimeout(t._t); t._t = setTimeout(function () { var p = params(); if (t.value) p.set('q', t.value); else p.delete('q'); history.replaceState(null, '', '#/dsa?' + p.toString()); render(true); var el = document.getElementById('dq'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 220); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openKey) closeDrawer(); });
  function dl(name, text, type) { var b = new Blob([text], { type: type }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400); }
  function exportCsv() {
    var cell = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [['day', 'id', 'title', 'concept', 'difficulty', 'level', 'minutes', 'dateSolved', 'reviews', 'hints', 'notes']];
    PROBS.forEach(function (p) { var x = pk(p.key); rows.push([p.day, p.id, p.title, p.conceptName, p.difficulty, x.m || 'L0', x.min || '', x.date || '', x.rev || 0, x.hints || 0, x.notes || '']); });
    dl('progress-' + iso(today()) + '.csv', rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n'), 'text/csv');
  }

  // ================================================================ router
  function params() { var h = location.hash, i = h.indexOf('?'); return new URLSearchParams(i >= 0 ? h.slice(i + 1) : ''); }
  function render(keep) {
    var view = document.getElementById('view'); if (!view) return;
    var y = window.scrollY, path = location.hash.replace(/^#\/?/, '').split('?')[0].split('/'), r = path[0] || 'today', html, nav = r;
    if (r === 'today') { var pd = progDay(); html = viewDay(pd || 1, true); }
    else if (r === 'day') { var n = Math.max(1, Math.min(60, parseInt(path[1], 10) || 1)); html = viewDay(n, n === progDay()); nav = 'plan'; }
    else if (r === 'plan') html = viewPlan();
    else if (r === 'dsa') html = viewDsa(path[1], params());
    else if (r === 'revise') html = viewRevise();
    else if (r === 'design') html = viewDesign(path[1], path[2]);
    else if (r === 'resume') html = viewResume(path[1], params());
    else if (r === 'trends') html = viewTrends(path[1], params());
    else if (r === 'more') { html = viewMore(); nav = 'more'; }
    else if (r === 'learn') { if (path[1] === 'sd') { location.hash = '#/design/sessions'; return; } html = viewLearn(path[1]); }
    else if (r === 'progress') html = viewProgress(path[1]);
    else if (r === 'settings') { html = viewSettings(); nav = ''; }
    else { location.hash = '#/today'; return; }
    view.innerHTML = html;
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.dataset.nav === nav); });
    var md = document.getElementById('mday'); if (md) md.textContent = progDay() ? 'Day ' + progDay() + ' of 60' : 'Starts ' + fmt(dayDate(1));
    if (keep) window.scrollTo(0, y); else window.scrollTo(0, 0);
    var target = r === 'trends' && path[1] ? document.getElementById('tr-' + path[1]) : r === 'design' && path[2] ? document.getElementById((path[1] === 'cases' ? 'case-' : 'sd-') + path[2]) : null;
    if (target && !keep) setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
    if (r === 'dsa' && path[1] && !keep) { var el = document.getElementById('c-' + path[1]); if (el) setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); }
    document.title = ({ today: 'Today', day: 'Day ' + path[1], plan: 'Plan', dsa: 'DSA', revise: 'Revise', learn: 'AI & Salesforce', design: 'System Design', resume: 'Resume prep', trends: 'Tech trends', more: 'All sections', progress: 'Progress', settings: 'Settings' }[r] || '') + ' · Elite Engineer';
  }
  window.addEventListener('hashchange', function () { if (openKey) { openKey = null; document.getElementById('drawer').classList.remove('on'); document.getElementById('scrim').classList.remove('on'); } render(false); });

  // ================================================================ auth & boot
  function cloudConfigured() { var c = window.EE_FIREBASE_CONFIG; return !!(c && c.apiKey && c.projectId); }
  function startApp() { renderShell(); render(false); }
  function authScreen(content) { root.innerHTML = '<div class="auth"><div class="auth-card"><div class="brand-mark lg">60</div>' + content + '</div></div>'; }
  function showLogin(err) {
    authScreen('<h1>Elite Engineer · 60 Days</h1><p class="muted">Sign in to track your DSA, System Design, AI and Salesforce progress across all your devices.</p>' +
      '<button class="gbtn" id="gsign">' + IC.g + 'Continue with Google</button>' + (err ? '<p class="small" style="color:var(--danger);margin-top:12px">' + esc(err) + '</p>' : '') +
      '<p class="xs faint" style="margin-top:16px">Your progress is stored in your own private document. <a href="#" id="local">Use without login on this device</a></p>');
    document.getElementById('gsign').onclick = signIn;
    document.getElementById('local').onclick = function (e) { e.preventDefault(); localStorage.setItem('ee60.mode', 'local'); bootLocal(); };
  }
  function showSetup() {
    authScreen('<h1>Elite Engineer · 60 Days</h1><p class="muted">Google sign-in isn’t switched on yet.</p><ol><li>Create a free Firebase project and enable <b>Google</b> sign-in.</li><li>Create a Firestore database and paste the rules from <code>firestore.rules</code>.</li><li>Paste your web config into <code>assets/firebase-config.js</code>.</li></ol><p class="small muted">Full steps are in the README. Until then you can use the portal on this device:</p>' +
      '<button class="gbtn" id="local">Continue on this device</button>');
    document.getElementById('local').onclick = function () { localStorage.setItem('ee60.mode', 'local'); bootLocal(); };
  }
  function bootLocal() { MODE = 'local'; USER = null; S = loadLocal(); startApp(); }
  function signIn() {
    var btn = document.getElementById('gsign'); if (btn) { btn.disabled = true; btn.lastChild.textContent = 'Opening Google…'; }
    var prov = new fb.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
    fb.signInWithPopup(fb.auth, prov).catch(function (e) {
      if (/popup-blocked|operation-not-supported|cancelled-popup/.test(e.code || '')) return fb.signInWithRedirect(fb.auth, prov);
      showLogin(e.code === 'auth/unauthorized-domain' ? 'This website address is not authorised in Firebase. Add it under Authentication → Settings → Authorized domains.' : e.code === 'auth/popup-closed-by-user' ? '' : (e.message || 'Sign-in failed'));
    });
  }
  function bootCloud() {
    var base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]).then(function (m) {
      var app = m[0].initializeApp(window.EE_FIREBASE_CONFIG), auth = m[1].getAuth(app), db = m[2].getFirestore(app);
      fb = { auth: auth, db: db, GoogleAuthProvider: m[1].GoogleAuthProvider, signInWithPopup: m[1].signInWithPopup, signInWithRedirect: m[1].signInWithRedirect, signOut: m[1].signOut, doc: m[2].doc, getDoc: m[2].getDoc, setDoc: m[2].setDoc };
      m[1].getRedirectResult(auth).catch(function (e) { showLogin(e.message); });
      m[1].onAuthStateChanged(auth, function (u) {
        if (!u) { USER = null; if (localStorage.getItem('ee60.mode') === 'local') return bootLocal(); return showLogin(); }
        var allow = (window.EE_ALLOWED_EMAILS || []).map(function (s) { return String(s).toLowerCase(); });
        if (allow.length && allow.indexOf(String(u.email).toLowerCase()) < 0) { fb.signOut(auth); return showLogin('This account (' + u.email + ') is not allowed. Sign in with your own account.'); }
        USER = u; MODE = 'cloud'; localStorage.removeItem('ee60.mode');
        var local = loadLocal();
        authScreen('<p class="muted" style="margin-top:16px">Loading your progress…</p>');
        fb.getDoc(fb.doc(db, 'users', u.uid)).then(function (snap) {
          var cloud = null; if (snap.exists()) { try { cloud = normalise(JSON.parse(snap.data().data)); } catch (e) {} }
          if (cloud && (cloud.updatedAt || 0) >= (local.updatedAt || 0)) { S = cloud; try { localStorage.setItem(lsKey(), JSON.stringify(S)); } catch (e) {} SYNC = 'ok'; }
          else { S = local; if (!S.updatedAt) S.updatedAt = Date.now(); SYNC = 'busy'; pushCloud(); }
          startApp();
        }).catch(function (e) { console.error(e); S = local; SYNC = 'err'; startApp(); toast('Could not reach the cloud - working offline. Check Firestore rules.'); });
      });
    }).catch(function (e) { console.error(e); authScreen('<h1>Offline</h1><p class="muted">Couldn’t load the sign-in service. You can keep working on this device and sign in later.</p><button class="gbtn" id="local">Continue on this device</button>'); document.getElementById('local').onclick = bootLocal; });
  }
  window.addEventListener('online', function () { if (MODE === 'cloud' && SYNC !== 'ok') pushCloud(); });
  if (cloudConfigured()) bootCloud(); else if (localStorage.getItem('ee60.mode') === 'local') bootLocal(); else showSetup();
  window.__EE = { state: function () { return S; }, totals: totals };
})();
