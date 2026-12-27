// Contenu détaillé d'une séance : course (allures), force (séries), WOD (CrossFit) + programme ATHX 2027.
const Blocks = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), p2 = n => String(n).padStart(2, '0');
  const num = s => { const x = parseFloat(String(s ?? '').replace(',', '.')); return x > 0 ? x : undefined; };
  const nf = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
  // "3:45", "3'45", "1h02", "45s", "90" ; un nombre seul compte en `bare` secondes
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

  const EX = ['Shoulder to overhead', 'Back squat', 'Deadlift', 'Front squat', 'Strict press', 'Push press', 'Push jerk', 'Split jerk', 'Bench press', 'Dumbbell bench press', 'Clean', 'Power clean', 'Clean and jerk', 'Snatch', 'Power snatch', 'Thruster', 'Overhead squat', 'Romanian deadlift', 'Bulgarian split squat', 'Hip thrust', 'Strict pull-up', 'Weighted pull-up', 'Dips', 'Barbell row',
    'RowErg', 'SkiErg', 'BikeErg', 'Assault bike', 'Run', 'Dumbbell ground to overhead', 'Sandbag squat', 'Sandbag carry', 'Burpee over soft bench', 'Burpee', 'Burpee box jump over', 'Wall ball', 'Box jump', 'Kettlebell swing', 'Pull-up', 'Chest to bar', 'Toes to bar', 'Bar muscle-up', 'Ring muscle-up', 'Handstand push-up', 'Push-up', 'Double under', 'Walking lunge', 'Farmer carry', 'Sled push', 'Sled pull', 'Rope climb', 'Sit-up', 'Plank'];
  const FMT = { fortime: 'For Time', amrap: 'AMRAP', emom: 'EMOM', tabata: 'Tabata', libre: 'Libre' }, UNIT = { reps: 'reps', cal: 'cal', m: 'm', s: 'sec' };
  const NAME = { run: 'Allures', force: 'Force', wod: 'CrossFit' }, NEW = { run: { n: 1 }, force: { sets: 1 }, wod: { u: 'reps' } };

  const cell = (f, l, v, x = '', c = '') => `<label class="${c}"><span>${l}</span><input data-f="${f}" value="${esc(v)}" ${x}></label>`;
  const dec = v => v === undefined ? '' : String(v).replace('.', ',');
  const row = (t, r) => `<div class="brow ${t}">${t === 'run' ? cell('n', 'Fois', r.n, 'inputmode="numeric"') + cell('d', 'Distance (m)', r.d, 'inputmode="numeric" placeholder="400"') + cell('s', 'ou durée', r.s ? mmss(r.s) : '', 'placeholder="1:30"') + cell('p', 'Allure /km', r.p ? mmss(r.p) : '', 'placeholder="3:45"') + cell('r', 'Récup', r.r ? mmss(r.r) : '', 'placeholder="1:00"')
    : t === 'force' ? cell('x', 'Exercice', r.x, 'list="exl"', 'wide') + cell('sets', 'Séries', r.sets, 'inputmode="numeric"') + cell('reps', 'Reps', r.reps, 'inputmode="numeric"') + cell('kg', 'Kg', dec(r.kg), 'inputmode="decimal"') + cell('rpe', 'RPE', dec(r.rpe), 'inputmode="decimal"')
    : cell('x', 'Mouvement', r.x, 'list="exl"', 'wide') + cell('q', 'Quantité', r.q, 'inputmode="numeric"') + `<label><span>Unité</span><select data-f="u">${Object.entries(UNIT).map(([k, l]) => `<option value="${k}" ${r.u === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` + cell('kg', 'Kg', dec(r.kg), 'inputmode="decimal"')}<button type="button" data-b="rm" aria-label="Retirer cette ligne">×</button></div>`;
  const block = b => `<div class="blk" data-t="${b.t}"><div class="bh"><b>${NAME[b.t]}</b><button type="button" data-b="del">Retirer le bloc</button></div>
    ${b.t === 'wod' ? `<div class="brow head"><label><span>Format</span><select data-h="f">${Object.entries(FMT).map(([k, l]) => `<option value="${k}" ${b.f === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label><span>Tours</span><input data-h="n" value="${esc(b.n)}" inputmode="numeric"></label><label><span>Temps (min)</span><input data-h="cap" value="${esc(b.cap)}" inputmode="numeric"></label><label><span>Score</span><input data-h="score" value="${esc(b.score)}" placeholder="12:34 ou 5 tours + 8"></label></div>` : ''}
    <div class="rows">${b.rows.map(r => row(b.t, r)).join('')}</div><button type="button" data-b="add">${b.t === 'run' ? 'Ajouter une allure' : b.t === 'force' ? 'Ajouter une série' : 'Ajouter un mouvement'}</button><p class="calc"></p></div>`;
  const line = (t, r) => { // null si la ligne est vide
    if (t === 'run') { const d = r.d || (r.s && r.p ? r.s / r.p * 1000 : 0), s = r.s || (r.d && r.p ? r.d / 1000 * r.p : 0), p = r.p || (r.d && r.s ? r.s / r.d * 1000 : 0); return d || s ? { n: r.n || 1, d, s, p, r: r.r } : null; }
    return r.x ? r : null;
  };
  function read(root) {
    return [...root.querySelectorAll('.blk')].map(b => {
      const t = b.dataset.t, h = k => b.querySelector(`[data-h=${k}]`)?.value;
      const rows = [...b.querySelectorAll('.rows .brow')].map(w => { const v = {}; w.querySelectorAll('[data-f]').forEach(i => { const f = i.dataset.f, x = f === 'x' || f === 'u' ? i.value.trim() : f === 's' ? sec(i.value) : f === 'p' ? sec(i.value) : f === 'r' ? sec(i.value, 1) : num(i.value); if (x) v[f] = x; }); return v; }).filter(r => line(t, r));
      return t === 'wod' ? { t, f: h('f'), n: num(h('n')) || '', cap: num(h('cap')) || '', score: h('score').trim(), rows } : { t, rows };
    }).filter(b => b.rows.length || b.score);
  }
  const sum = (b, f) => b.rows.reduce((a, r) => a + f(r), 0);
  const dist = bs => Math.round((bs || []).filter(b => b.t === 'run').reduce((a, b) => a + sum(b, r => { const l = line('run', r); return l ? l.n * l.d : 0; }), 0));
  const text = (t, r) => {
    if (t === 'run') { const l = line(t, r); return `${l.n > 1 ? l.n + ' x ' : ''}${r.d ? meters(r.d) : mmss(l.s)}${l.p ? ` à ${mmss(l.p)}/km` : ''}${l.r ? `, récup ${mmss(l.r)}` : ''}`; }
    if (t === 'force') return `${r.x}${r.reps ? ` ${r.sets || 1} x ${r.reps}` : ''}${r.kg ? ` à ${nf(r.kg)} kg` : ''}`;
    return `${r.q ? `${nf(r.q, 0)} ${r.u === 'reps' ? '' : UNIT[r.u] + ' '}` : ''}${r.x}${r.kg ? ` à ${nf(r.kg)} kg` : ''}`;
  };
  const summary = bs => (bs || []).map(b => (b.t === 'wod' ? `${FMT[b.f] || 'WOD'}${b.n ? ` ${b.n} tours` : ''}${b.cap ? ` ${b.cap} min` : ''}${b.score ? ` (score ${b.score})` : ''} : ` : '') + b.rows.map(r => text(b.t, r)).join(', ')).join('. ');
  function calc(root) {
    for (const el of root.querySelectorAll('.blk')) {
      const w = document.createElement('div'); w.append(el.cloneNode(true)); el.querySelectorAll('select').forEach((s, i) => w.querySelectorAll('select')[i].value = s.value);
      const b = read(w)[0]; let t = '';
      if (b?.t === 'run') t = b.rows.map(r => line('run', r)).filter(l => l.d && l.s).map(l => `${meters(Math.round(l.d))} en ${mmss(l.s)}, soit ${mmss(l.p)}/km (${nf(3600 / l.p)} km/h)`).join('. ') + (dist([b]) ? `. Total ${nf(dist([b]) / 1000, 2)} km` : '');
      if (b?.t === 'force') { const v = sum(b, r => (r.sets || 1) * (r.reps || 0) * (r.kg || 0)), e = {}; b.rows.forEach(r => { if (r.kg && r.reps && r.reps <= 10) e[r.x] = Math.max(e[r.x] || 0, rm(r.kg, r.reps)); }); t = (v ? `Volume ${nf(v, 0)} kg. ` : '') + Object.entries(e).map(([x, k]) => `1RM estimé ${x} : ${nf(k, 0)} kg`).join('. '); }
      el.querySelector('.calc').textContent = t.replace(/^\. /, '');
    }
  }

  // Programme officiel 2027 (athxgames.com/workouts/2027)
  const W = { lite: { db: [15, 7.5], sb: [30, 20] }, athx: { db: [20, 12.5], sb: [50, 30] }, pro: { db: [22.5, 15], sb: [70, 50] } };
  function athx({ div = 'athx', sex = 'h', fmt = 'solo' } = {}) {
    const i = sex === 'f' ? 1 : 0, L = div === 'lite', duo = fmt === 'duo', { db, sb } = W[div];
    const n = duo ? (L ? 30 : 45) : (L ? 20 : 30), bp = duo && !L ? 60 : n, cal = (duo ? (L ? [40, 30] : [60, 45]) : (L ? [30, 20] : [45, 35]))[i], run = L ? 2400 : 3000, r = (q, x, kg, u = 'reps') => ({ q, u, x, ...(kg && { kg }) });
    const kd = sex === 'x' ? undefined : db[i], ks = sex === 'x' ? undefined : sb[i];
    return {
      run, duo, mixed: sex === 'x' ? `Haltères ${db.map(k => nf(k)).join(' / ')} kg, sandbag ${sb.join(' / ')} kg (homme / femme)` : '',
      force: [{ t: 'force', rows: [{ x: 'Shoulder to overhead', sets: 1, reps: 1 }, { x: 'Back squat', sets: 1, reps: 2 }, { x: 'Deadlift', sets: 2, reps: 3 }] }],
      endurance: [{ t: 'run', rows: [{ n: 1, d: run }] }, { t: 'wod', f: 'libre', n: '', cap: 24, score: '', rows: [{ x: 'SkiErg', u: 'm' }] }],
      metcon: [{ t: 'wod', f: 'fortime', n: '', cap: 25, score: '', rows: [r(cal, 'RowErg', 0, 'cal'), r(n, 'Dumbbell ground to overhead', kd), r(bp, 'Dumbbell bench press', kd), r(n, 'Sandbag squat', ks), r(duo ? 60 : 30, 'Sandbag carry', ks, 'm'), r(n, 'Burpee over soft bench'), r(cal, 'RowErg', 0, 'cal')] }]
    };
  }
  const templates = prof => { const a = athx(prof), v = k => prof?.vma && Math.round(3600 / (prof.vma * k)); const p = k => v(k) ? { p: v(k) } : {}; return {
    'ATHX : simulation complète': [...a.force, ...a.endurance, ...a.metcon], 'ATHX : Force': a.force, 'ATHX : Endurance': a.endurance, 'ATHX : MetCon X': a.metcon,
    'Course : 10 x 400 m': [{ t: 'run', rows: [{ n: 10, d: 400, r: 60, ...p(1) }] }], 'Course : 5 x 1000 m': [{ t: 'run', rows: [{ n: 5, d: 1000, r: 120, ...p(.92) }] }], 'Course : footing 45 min': [{ t: 'run', rows: [{ n: 1, s: 2700, ...p(.68) }] }],
    'Force : 5 x 5 squat, press, deadlift': [{ t: 'force', rows: [{ x: 'Back squat', sets: 5, reps: 5 }, { x: 'Strict press', sets: 5, reps: 5 }, { x: 'Deadlift', sets: 3, reps: 5 }] }],
    'CrossFit : EMOM 12 min': [{ t: 'wod', f: 'emom', n: '', cap: 12, score: '', rows: [{ q: 12, u: 'cal', x: 'RowErg' }, { q: 10, u: 'reps', x: 'Dumbbell ground to overhead' }, { q: 10, u: 'reps', x: 'Burpee over soft bench' }] }] }; };
  const editor = (bs, prof) => `<div id="blocks"><datalist id="exl">${EX.map(x => `<option value="${x}">`).join('')}</datalist><div class="list">${(bs || []).map(block).join('')}</div><div class="acts"><button type="button" data-b="run">+ Allures</button><button type="button" data-b="force">+ Force</button><button type="button" data-b="wod">+ CrossFit</button><select id="tpl" aria-label="Ajouter un modèle"><option value="">Modèles</option>${Object.keys(templates(prof)).map(k => `<option>${k}</option>`).join('')}</select></div></div>`;
  function wire(root, prof) {
    const list = root.querySelector('.list'), put = bs => { list.insertAdjacentHTML('beforeend', bs.map(block).join('')); calc(root); };
    root.oninput = () => calc(root);
    root.onclick = e => {
      const a = e.target.dataset?.b; if (!a) return; const b = e.target.closest('.blk');
      if (NEW[a]) { put([{ t: a, f: 'fortime', rows: [NEW[a]] }]); list.lastElementChild.querySelector('.rows input').focus(); }
      else if (a === 'del') b.remove(); else if (a === 'rm') e.target.closest('.brow').remove();
      else if (a === 'add') { const last = b.dataset.t === 'force' ? (read(b.parentElement).length && [...b.querySelectorAll('.rows .brow')].at(-1)) : null; const R = b.querySelector('.rows'); R.insertAdjacentHTML('beforeend', row(b.dataset.t, NEW[b.dataset.t])); if (last) for (const f of ['x', 'sets', 'reps', 'kg']) R.lastElementChild.querySelector(`[data-f=${f}]`).value = last.querySelector(`[data-f=${f}]`).value; R.lastElementChild.querySelector('input').focus(); }
      calc(root);
    };
    root.querySelector('#tpl').onchange = e => { const t = templates(prof)[e.target.value]; e.target.value = ''; if (t) put(t); };
    calc(root);
  }
  return { editor, wire, read, summary, dist, athx, sec, mmss, rm, text, num };
})();
