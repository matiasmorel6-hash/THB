// Contenu détaillé d'une séance : course, ergo, force, CrossFit. Un bloc = {t, rows, ...réglages}.
const Blocks = (() => {
  const $ = i => document.getElementById(i), flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), p2 = n => String(n).padStart(2, '0');
  const num = s => { const x = parseFloat(String(s ?? '').replace(',', '.')); return x > 0 ? x : undefined; };
  const nf = (n, d = 1) => n.toLocaleString('en-GB', { maximumFractionDigits: d });
  // "3:45", "3'45", "1h02", "45s" ; un nombre seul compte en `bare` secondes
  const sec = (s, bare = 60) => {
    s = String(s ?? '').trim().toLowerCase().replace(/[’′]/g, "'").replace(/[”″]|''/g, '"'); if (!s) return undefined;
    let m;
    if (m = /^(\d+)\s*h\s*(\d{1,2})?(?:[:' ]+(\d{1,2}))?/.exec(s)) return m[1] * 3600 + (m[2] || 0) * 60 + +(m[3] || 0);
    if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((a, b) => a * 60 + +b, 0) || undefined;
    if (m = /^(\d+)\s*(?:'|min|mn)\s*(\d{1,2})?/.exec(s)) return m[1] * 60 + +(m[2] || 0) || undefined;
    if (m = /^(\d+)\s*(?:"|s)/.exec(s)) return +m[1] || undefined;
    const x = num(s); return x && Math.round(x * bare);
  };
  const mmss = s => { s = Math.round(s); return s >= 3600 ? `${Math.floor(s / 3600)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : `${Math.floor(s / 60)}:${p2(s % 60)}`; };
  const meters = d => d >= 1000 && d % 100 === 0 ? nf(d / 1000) + ' km' : nf(d, 0) + ' m';
  const rm = (kg, reps) => reps === 1 ? kg : kg * (1 + reps / 30); // Epley

  const RUN = { easy: 'Easy run', piste: 'Track', long: 'Long run', seuil: 'Threshold / tempo', trail: 'Trail' };
  const ERGO = ['RowErg', 'SkiErg', 'BikeErg', 'Assault bike', 'Echo bike'];
  // Formats de WOD : nom, explication, réglages utiles, forme du score
  const FMT = {
    fortime: ['For Time', 'Finish as fast as possible', ['cap'], 'Time'], rft: ['Rounds for time', 'Several rounds, as fast as possible', ['n', 'cap'], 'Time'], amrap: ['AMRAP', 'As many rounds as you can', ['cap'], 'Rounds + reps'],
    emom: ['EMOM', 'Work at the top of every minute', ['cap'], 'Rounds held'], exmom: ['E2MOM, E3MOM...', 'Work every 2, 3 min or more', ['ev', 'cap'], 'Rounds held'], tabata: ['Tabata', '20 s work, 10 s rest', ['n', 'wk', 'rs'], 'Reps'],
    interval: ['Intervals', 'Your own work and rest', ['n', 'wk', 'rs'], 'Reps or time'], ladder: ['Ladder', '21-15-9, up or down', ['sch', 'cap'], 'Time or reps'], chipper: ['Chipper', 'One long list, once through', ['cap'], 'Time'],
    deathby: ['Death by', 'One more rep every minute', [], 'Minutes held'], libre: ['No clock', 'Technique, skill, quality', ['n'], 'Result']
  };
  const PARAM = { n: 'Rounds', cap: 'Time (min)', ev: 'Every', wk: 'Work', rs: 'Rest', sch: 'Reps' }, PH = { ev: '2:00', wk: '0:20', rs: '0:10', sch: '21-15-9' }, DEF = { tabata: { n: 8, wk: 20, rs: 10 }, exmom: { ev: 120 } };
  const UNIT = { reps: 'reps', cal: 'cal', m: 'm', s: 'sec' }, NAME = { run: 'Running', ergo: 'Erg', force: 'Strength', wod: 'CrossFit' };
  const fresh = (t, sub) => t === 'run' ? { t, k: sub || 'easy', rows: [{ n: 1 }] } : t === 'ergo' ? { t, rows: [{ x: sub || ERGO[0], n: 1 }] } : t === 'force' ? { t, rows: [{ sets: 1 }] } : { t, f: sub || 'fortime', ...DEF[sub], rows: [{ u: 'reps' }] };

  const dec = v => v === undefined ? '' : String(v);
  const cell = (f, l, v, x = '', c = '') => `<label class="${c}"><span>${l}</span><input data-f="${f}" value="${esc(v)}" ${x}></label>`;
  const I = 'inputmode="numeric"', D = 'inputmode="decimal"', T = v => v ? mmss(v) : '';
  const exo = r => `<label class="wide"><span>Exercise</span><input data-f="x" class="xo" value="${esc((r.x || '').replace(' (rameur)', ''))}" readonly placeholder="Pick an exercise" aria-haspopup="dialog"></label>`;
  const rmb = '<button type="button" data-b="rm" aria-label="Remove this line">×</button>';
  const row = (b, r) => {
    const t = b.t, simple = t === 'run' && b.k && b.k !== 'piste' && b.k !== 'seuil';
    return `<div class="brow ${simple ? 'easy' : t}">${simple ? cell('km', 'Distance (km)', r.d ? dec(r.d / 1000) : '', D + ' placeholder="8"') + cell('s', 'Time', T(r.s), 'placeholder="45:00"') + cell('p', 'or pace /km', T(r.p), 'placeholder="5:30"')
      : t === 'run' ? cell('n', 'Reps', r.n, I) + cell('d', 'Distance (m)', r.d, I + ' placeholder="400"') + cell('s', 'Time', T(r.s), 'placeholder="1:30"') + cell('p', 'or pace /km', T(r.p), 'placeholder="3:45"') + cell('r', 'Rest', T(r.r), 'placeholder="1:00"')
      : t === 'ergo' ? `<label class="wide"><span>Machine</span><select data-f="x">${[...new Set([...ERGO, r.x])].filter(Boolean).map(x => `<option ${x === r.x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` + cell('n', 'Reps', r.n, I) + cell('d', 'Distance (m)', r.d, I + ' placeholder="500"') + cell('s', 'Time', T(r.s), 'placeholder="1:50"') + cell('p', 'Pace /500 m', T(r.p), 'placeholder="1:50"') + cell('cal', 'Calories', r.cal, I) + cell('w', 'Watts', r.w, I) + cell('r', 'Rest', T(r.r), 'placeholder="1:00"')
      : t === 'force' ? exo(r) + cell('sets', 'Sets', r.sets, I) + cell('reps', 'Reps', r.reps, I) + cell('kg', 'Kg', dec(r.kg), D) + cell('rpe', 'RPE', dec(r.rpe), D) + rmb + cell('note', 'Note', r.note, 'placeholder="Tempo, feel, setup"', 'wide')
      : exo(r) + cell('q', 'Amount', r.q, I) + `<label><span>Unit</span><select data-f="u">${Object.entries(UNIT).map(([k, l]) => `<option value="${k}" ${r.u === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` + cell('kg', 'Kg', dec(r.kg), D)}${t === 'force' || simple ? '' : rmb}</div>`;
  };
  const params = b => { const P = FMT[b.f]?.[2] || ['n', 'cap']; return P.map(k => `<label><span>${PARAM[k]}</span><input data-h="${k}" value="${esc(['ev', 'wk', 'rs'].includes(k) ? T(b[k]) : b[k])}" ${k === 'sch' ? '' : k === 'n' || k === 'cap' ? I : ''} placeholder="${PH[k] || ''}"></label>`).join('') + `<label><span>Level</span><select data-h="rx"><option value="">Not set</option>${['Rx', 'Scaled'].map(x => `<option ${b.rx === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="score"><span>Score: ${FMT[b.f]?.[3].toLowerCase()}</span><input data-h="score" value="${esc(b.score)}"></label>`; };
  const block = b => `<div class="blk" data-t="${b.t}" data-k="${b.k || ''}"><div class="bh"><b>${NAME[b.t]}${b.k ? ': ' + RUN[b.k] : ''}</b><button type="button" data-b="del">Remove</button></div>
    ${b.t === 'wod' ? `<div class="brow head"><label class="wide"><span>Format</span><select data-h="f">${Object.entries(FMT).map(([k, l]) => `<option value="${k}" ${b.f === k ? 'selected' : ''}>${l[0]}</option>`).join('')}</select></label><div class="prm">${params(b)}</div><label class="wide"><span>Benchmark WOD (men's Rx weights)</span><select data-w><option value="">Pick one to fill in</option>${Object.keys(WODS).map(k => `<option>${k}</option>`).join('')}</select></label></div>` : ''}
    <div class="rows">${b.rows.map(r => row(b, r)).join('')}</div>
    <div class="acts">${b.t === 'force' ? '<button type="button" data-b="same">+ Set</button><button type="button" data-b="addx">+ Exercise</button>' : b.t === 'wod' ? '<button type="button" data-b="addx">+ Movement</button>' : `<button type="button" data-b="add">+ ${b.t === 'ergo' || b.k === 'piste' || b.k === 'seuil' ? 'Interval' : 'Section'}</button>`}</div><p class="calc"></p></div>`;

  const per = r => /^BikeErg/.test(r.x || '') ? 1000 : 500;
  const line = (t, r) => { // null si la ligne est vide ; complète distance, temps ou allure à partir des deux autres
    if (t === 'run' || t === 'ergo') { const u = t === 'run' ? 1000 : 500, d = r.d || (r.s && r.p ? r.s / r.p * u : 0), s = r.s || (r.d && r.p ? r.d / u * r.p : 0), p = r.p || (r.d && r.s ? r.s / r.d * u : 0); return d || s || r.cal ? { n: r.n || 1, d, s, p, r: r.r } : null; }
    return r.x ? r : null;
  };
  const F = { x: v => v, u: v => v, note: v => v.trim(), s: v => sec(v), p: v => sec(v), r: v => sec(v, 1), km: v => num(v) && Math.round(num(v) * 1000) };
  function readOne(b, keep) {
    const t = b.dataset.t, o = { t }, rows = [...b.querySelectorAll('.rows .brow')].map(w => { const v = {}; w.querySelectorAll('[data-f]').forEach(i => { const f = i.dataset.f, x = (F[f] || num)(i.value); if (x) v[f === 'km' ? 'd' : f] = x; }); return v; });
    if (b.dataset.k) o.k = b.dataset.k;
    b.querySelectorAll('[data-h]').forEach(i => { const k = i.dataset.h, v = ['ev', 'wk', 'rs'].includes(k) ? sec(i.value) : k === 'n' || k === 'cap' ? num(i.value) : i.value.trim(); if (v) o[k] = v; });
    return { ...o, rows: keep ? rows : rows.filter(r => line(t, r)) };
  }
  const read = (root, keep) => [...root.querySelectorAll('.blk')].map(b => readOne(b, keep)).filter(b => keep || b.rows.length || b.score);
  const total = (bs, f) => Math.round((bs || []).reduce((a, b) => a + (b.t === 'run' || b.t === 'ergo' ? b.rows.reduce((x, r) => { const l = line(b.t, r); return x + (l ? f(l) : 0); }, 0) : 0), 0));
  const dist = bs => total(bs, l => l.n * l.d);
  const time = bs => { const t = total(bs, l => l.n * l.s + (l.r || 0) * (l.n > 1 ? l.n - 1 : 0)); return t + (bs || []).filter(b => b.t === 'wod').reduce((a, b) => a + (b.cap ? b.cap * 60 : b.n && b.wk ? b.n * (b.wk + (b.rs || 0)) : 0), 0); };
  const text = (t, r) => {
    const note = r.note ? ` (${r.note})` : '';
    if (t === 'run' || t === 'ergo') { const l = line(t, r); return `${t === 'ergo' ? r.x + ' ' : ''}${l.n > 1 ? l.n + ' x ' : ''}${r.d ? meters(r.d) : l.s ? mmss(l.s) : ''}${r.d && r.s && !r.p ? ` in ${mmss(r.s)}` : ''}${r.p ? ` at ${mmss(r.p)}/${t === 'run' ? 'km' : '500 m'}` : ''}${r.cal ? ` ${nf(r.cal, 0)} cal` : ''}${r.w ? ` ${nf(r.w, 0)} W` : ''}${l.r ? `, rest ${mmss(l.r)}` : ''}`; }
    if (t === 'force') return `${r.x}${r.reps ? ` ${r.sets || 1} x ${r.reps}` : ''}${r.kg ? ` at ${nf(r.kg)} kg` : ''}${r.rpe ? ` RPE ${nf(r.rpe)}` : ''}${note}`;
    return `${r.q ? `${nf(r.q, 0)} ${!r.u || r.u === 'reps' ? '' : UNIT[r.u] + ' '}` : ''}${r.x}${r.kg ? ` at ${nf(r.kg)} kg` : ''}`;
  };
  const wodName = b => `${(FMT[b.f] || ['WOD'])[0].replace('E2MOM, E3MOM...', b.ev ? `Every ${mmss(b.ev)}` : 'Long EMOM')}${b.sch ? ' ' + b.sch : ''}${b.n ? ` ${b.n} rounds` : ''}${b.cap ? ` ${b.cap} min` : ''}`;
  const summary = bs => (bs || []).map(b => (b.t === 'wod' ? `${wodName(b)}${b.rx ? ' ' + b.rx : ''}${b.score ? ` (score ${b.score})` : ''}${b.rows.length ? ': ' : ''}` : '') + b.rows.map(r => text(b.t, r)).join(', ')).join('. ');
  const parts = bs => (bs || []).map(b => ({ h: b.t === 'wod' ? `${wodName(b)}${b.rx ? ' ' + b.rx : ''}${b.score ? `, score ${b.score}` : ''}` : NAME[b.t] + (b.k ? ': ' + (RUN[b.k] || b.k) : ''), rows: b.rows.map(r => text(b.t, r)) }));
  const title = bs => (bs || []).map(b => b.t === 'run' ? (b.k === 'piste' && b.rows[0]?.d ? `Track ${b.rows[0].n || 1} x ${meters(b.rows[0].d)}` : RUN[b.k] || 'Running') : b.t === 'ergo' ? b.rows[0]?.x || 'Erg' : b.t === 'force' ? 'Strength: ' + [...new Set(b.rows.map(r => r.x))].slice(0, 2).join(', ') : wodName(b)).join(' + ').slice(0, 90);
  function calc(root) {
    for (const el of root.querySelectorAll('.blk')) {
      const b = readOne(el); let t = '';
      if (b.t === 'run' || b.t === 'ergo') { const L = b.rows.map(r => ({ l: line(b.t, r), r })).filter(o => o.l.d && o.l.s); t = L.map(({ l, r }) => `${meters(Math.round(l.d))} in ${mmss(l.s)}, that is ${b.t === 'run' ? `${mmss(l.p)}/km (${nf(3600 / l.p)} km/h)` : `${mmss(l.p)}/500 m${per(r) === 1000 ? ` (${mmss(l.p * 2)}/1000 m)` : ''}`}`).join('. '); const d = dist([b]); if (d && (L.length > 1 || b.rows.some(r => r.n > 1))) t += `${t ? '. ' : ''}Total ${nf(d / 1000, 2)} km`; }
      if (b.t === 'force') { const v = b.rows.reduce((a, r) => a + (r.sets || 1) * (r.reps || 0) * (r.kg || 0), 0), e = {}; b.rows.forEach(r => { if (r.kg && r.reps && r.reps <= 10) e[r.x] = Math.max(e[r.x] || 0, rm(r.kg, r.reps)); }); t = [v && `Volume ${nf(v, 0)} kg`, ...Object.entries(e).map(([x, k]) => `Est. 1RM ${x}: ${nf(k, 0)} kg`)].filter(Boolean).join('. '); }
      el.querySelector('.calc').textContent = t;
    }
  }

  // Choix d'un exercice : récents, familles, recherche, nom libre
  let recent = () => [], done = null;
  function pick(cb) {
    done = cb; $('pq').value = ''; list(); $('pick').showModal(); $('pick').scrollTop = 0;
  }
  function list() {
    const q = flat($('pq').value.trim()), hit = x => q.split(/\s+/).every(w => flat(x).includes(w)), g = q ? {} : { 'Recently used': recent().slice(0, 8) };
    for (const [k, l] of Object.entries(EXOS)) g[k] = l.filter(hit);
    const all = Object.values(EXOS).flat(), exact = all.some(x => flat(x) === q);
    $('pl').innerHTML = (q && !exact ? `<button type="button" data-x="${esc($('pq').value.trim())}">Add "${esc($('pq').value.trim())}"</button>` : '') + Object.entries(g).filter(([, l]) => l.length).map(([k, l]) => `<h3>${k}</h3><div class="chips">${l.map(x => `<button type="button" data-x="${esc(x)}">${esc(x)}</button>`).join('')}</div>`).join('');
  }
  function setup(rec) {
    recent = rec; $('pq').oninput = list; $('pc').onclick = () => $('pick').close();
    $('pf').onsubmit = e => { e.preventDefault(); $('pl').querySelector('[data-x]')?.click(); };
    $('pl').onclick = e => { const x = e.target.dataset?.x; if (x) { $('pick').close(); done?.(x); } };
  }
  const editor = (bs, bare) => `<div id="blocks"><div class="list">${(bs || []).map(block).join('')}</div>${bare ? '' : '<div class="acts"><button type="button" data-b="run">+ Running</button><button type="button" data-b="wod">+ CrossFit</button><button type="button" data-b="force">+ Strength</button><button type="button" data-b="ergo">+ Erg</button></div>'}</div>`;
  function wire(root, change = () => {}) {
    const upd = () => { calc(root); change(); };
    const choose = w => pick(x => { w.querySelector('[data-f=x]').value = x; const u = w.querySelector('[data-f=u]'); if (u) u.value = exoUnit(x); upd(); w.querySelector(u ? '[data-f=q]' : '[data-f=reps]').focus(); });
    const push = (b, r) => { const R = b.querySelector('.rows'); R.insertAdjacentHTML('beforeend', row(readOne(b), r)); return R.lastElementChild; };
    root.oninput = upd;
    root.onchange = e => {
      const b = e.target.closest('.blk'); if (!b) return;
      if (e.target.dataset.h === 'f') { const o = readOne(b); b.querySelector('.prm').innerHTML = params({ ...o, ...DEF[o.f] }); }
      if ('w' in e.target.dataset && WODS[e.target.value]) { const w = WODS[e.target.value]; b.outerHTML = block({ t: 'wod', score: '', ...w, rows: w.rows.map(([x, q, kg, u]) => ({ x, u: u || exoUnit(x), ...(q && { q }), ...(kg && { kg }) })) }); }
      upd();
    };
    root.onclick = e => {
      if (e.target.matches('.xo')) return choose(e.target.closest('.brow'));
      const a = e.target.dataset?.b; if (!a) return; const b = e.target.closest('.blk');
      if (NAME[a]) root.querySelector('.list').insertAdjacentHTML('beforeend', block(fresh(a)));
      else if (a === 'del') b.remove(); else if (a === 'rm') e.target.closest('.brow').remove();
      else if (a === 'add') push(b, b.dataset.t === 'ergo' ? { n: 1, x: readOne(b, true).rows.at(-1)?.x || ERGO[0] } : { n: 1 }).querySelector('input').focus();
      else if (a === 'same') { const { note, ...l } = readOne(b, true).rows.at(-1) || { sets: 1 }; const w = push(b, l); l.x ? w.querySelector('[data-f=kg]').focus() : choose(w); }
      else if (a === 'addx') { const last = [...b.querySelectorAll('.rows .brow')].at(-1), w = last && !last.querySelector('[data-f=x]').value ? last : push(b, b.dataset.t === 'force' ? { sets: 1 } : { u: 'reps' }); choose(w); }
      upd();
    };
    calc(root);
  }
  return { editor, wire, read, summary, parts, title, dist, time, sec, mmss, rm, num, fresh, setup, RUN, FMT, ERGO };
})();
