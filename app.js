{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TYPES = { cours: 'Class', rev: 'Study', train: 'Workout', recup: 'Recovery', perso: 'Personal' };
const SPORTS = { course: 'Running', velo: 'Cycling', natation: 'Swimming', muscu: 'Strength', crossfit: 'CrossFit', ergo: 'Erg', athx: 'ATHX', marche: 'Walking', autre: 'Other' };
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], cap = s => s[0].toUpperCase() + s.slice(1);

// --- Dates : chaînes AAAA-MM-JJ locales, heures en minutes depuis minuit
const p2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dt = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return ymd(d); };
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dow = s => (dt(s).getDay() + 6) % 7, monday = s => add(s, -dow(s)), today = () => ymd(new Date());
const hm = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`, mins = s => { const [h, m] = (s || '').split(':'); return h === '' || m === undefined ? NaN : h * 60 + +m; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fd = (s, o) => dt(s).toLocaleDateString('en-GB', o), long = s => fd(s, { weekday: 'long', day: 'numeric', month: 'long' });
const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + p2(m % 60) : ''}`; };
const nf = (n, d = 1) => n.toLocaleString('en-GB', { maximumFractionDigits: d });

const S = { view: 'schedule', week: monday(today()), day: today(), metric: 'h', sport: '', dlg: null, role: 'athlete' };

// --- Stockage : tout reste dans ce navigateur, sur cet appareil. u = date de modification, dead = suppressions (pour fusionner deux appareils)
const KEY = 'semaine-athlete-v2', base = new Map(); let dead = {};
function restore(raw) {
  base.clear(); dead = {}; if (!raw) return;
  const d = JSON.parse(raw); for (const [i, v] of d.items) base.set(i, v); dead = d.dead || {};
}
const dump = () => JSON.stringify({ app: 'semaine-athlete', items: [...base], dead });
const prof = () => get('profil') || { k: 'set' };
const setProf = o => { save([['profil', { ...prof(), ...o }]]); render(); };
const items = k => [...base].filter(([, v]) => v.k === k).map(([id, v]) => ({ ...v, id }));
const get = id => base.get(id) || null;
const note = t => { $('status').textContent = t; $('status').hidden = !t; };
// Enregistre d'un bloc ; en cas d'échec, rien n'est modifié
function save(ch) {
  const old = [new Map(base), { ...dead }], u = Date.now();
  for (const [id, doc] of ch) if (doc) { base.set(id, { ...doc, u }); delete dead[id]; } else { base.delete(id); dead[id] = u; }
  try { localStorage.setItem(KEY, dump()); return true; }
  catch { base.clear(); old[0].forEach((v, k) => base.set(k, v)); dead = old[1]; toast('Nothing was saved: storage is full or blocked. Create a backup.'); return false; }
}
function commit(ch, msg) { // ch : [[id, doc|null]]
  const prev = ch.map(([id]) => [id, get(id)]), ok = save(ch); render();
  if (ok) toast(msg, () => commit(prev, 'Undone'));
}
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const strip = ({ id, ...o }) => o;
let tt;
function toast(msg, undo) {
  const t = $('toast'); t.textContent = ''; const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 9000 : 6000);
}
function connect() {
  try { restore(localStorage.getItem(KEY)); }
  catch { try { localStorage.setItem(KEY + '-illisible', localStorage.getItem(KEY)); } catch {} note("The data on this device could not be read. Load your latest backup at the bottom of the page."); }
  navigator.storage?.persist?.().catch(() => {});
  render();
}
addEventListener('storage', e => { if (e.key === KEY) { try { restore(e.newValue); render(); } catch {} } });

// --- Sauvegarde : un fichier, à garder ou à charger sur l'autre appareil
$('bk').onclick = async () => {
  const f = new File([dump()], `athlete-week-${today()}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Backup saved in your downloads');
};
$('rsf').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); if (d.app !== 'semaine-athlete' || !Array.isArray(d.items)) throw 0; } catch { return toast('This file is not a backup from this app.'); }
  const old = [localStorage.getItem(KEY), new Map(base), { ...dead }]; let n = 0;
  const age = id => Math.max(base.get(id)?.u || 0, dead[id] || 0);
  for (const [id, v] of d.items) if (v && KINDS.includes(v.k) && (v.u || 0) > age(id)) { base.set(id, v); delete dead[id]; n++; }
  for (const [id, u] of Object.entries(d.dead || {})) if (u > age(id)) { base.delete(id); dead[id] = u; n++; }
  if (!n) return toast('This device is already up to date.');
  try { localStorage.setItem(KEY, dump()); } catch { restore(old[0]); return toast('The backup could not be loaded: storage is full.'); }
  render(); toast(`${n} item${n > 1 ? 's' : ''} updated`);
};
const KINDS = ['ev', 'wo', 'ta', 'set', 'kg', 'pl'];

// --- Calendrier
const occurs = (e, d) => { const n = diff(e.date, d); return n === 0 ? !e.skip?.includes(d) : !!e.rep && n > 0 && n % (7 * e.rep) === 0 && !(e.until && d > e.until) && !e.skip?.includes(d); };
function blocks(d, evs, wos) {
  const out = evs.filter(e => occurs(e, d)).map(e => ({ e, s: e.start, t: e.end }));
  for (const w of wos.filter(w => w.date === d)) {
    const b = out.find(b => b.e && w.ev === b.e.id && !b.w) || out.filter(b => b.e?.type === 'train' && !b.w && Math.abs(b.s - w.start) <= 90).sort((a, b) => Math.abs(a.s - w.start) - Math.abs(b.s - w.start))[0];
    if (b) b.w = w; else out.push({ w, s: w.start, t: Math.min(1440, w.start + Math.max(20, w.dur / 60)) });
  }
  out.sort((a, b) => a.s - b.s || b.t - a.t);
  let grp = [], end = -1; const flush = () => { const n = Math.max(0, ...grp.map(b => b.c)) + 1; grp.forEach(b => b.n = n); grp = []; };
  for (const b of out) { if (b.s >= end) { flush(); end = -1; } const used = grp.filter(g => g.t > b.s).map(g => g.c); b.c = 0; while (used.includes(b.c)) b.c++; grp.push(b); end = Math.max(end, b.t); }
  flush(); return out;
}
const small = matchMedia('(max-width:640px)');
const wline = w => [dur(w.dur / 60), w.dist && nf(w.dist / 1000) + ' km'].filter(Boolean).join(', ');
function week() {
  const days = DAYS.map((_, i) => add(S.week, i)), T = today(), evs = items('ev'), wos = items('wo'), tas = items('ta').filter(t => !t.done);
  if (!days.includes(S.day)) S.day = days.includes(T) ? T : days[0];
  const a = days[0], z = days[6];
  $('wtitle').textContent = `${fd(a, a.slice(0, 7) === z.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'short' })} to ${fd(z, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const tot = {}; for (const d of days) for (const e of evs) if (occurs(e, d)) tot[e.type] = (tot[e.type] || 0) + e.end - e.start;
  $('sum').innerHTML = Object.entries(TYPES).map(([k, l]) => `<span><i class="${k}"></i>${l} <b>${dur(tot[k] || 0).replace(/^0 min$/, '0 h')}</b></span>`).join('');
  $('strip').innerHTML = days.map((d, i) => `<button data-day="${d}" class="${d === T ? 't' : ''}" aria-pressed="${d === S.day}" aria-label="${long(d)}">${DAYS[i].slice(0, 3)}<b>${dt(d).getDate()}</b></button>`).join('');
  const show = small.matches ? [S.day] : days; $('cal').style.setProperty('--n', show.length);
  $('heads').innerHTML = '<div></div>' + show.map(d => `<div class="hd ${d === T ? 'now' : ''}">${cap(small.matches ? DAYS[dow(d)] : DAYS[dow(d)].slice(0, 3))}<b>${dt(d).getDate()}</b>${tas.filter(t => t.date === d).map(t => `<button class="due" data-ta="${esc(t.id)}">${t.exam ? 'Exam' : 'Due'}: ${esc(t.title)}</button>`).join('')}</div>`).join('');
  $('grid').innerHTML = `<div class="hrs">${Array.from({ length: 24 }, (_, h) => `<span>${p2(h)}:00</span>`).join('')}</div>` + show.map(d => `<div class="col ${d === T ? 'now' : ''}" data-d="${d}">${blocks(d, evs, wos).map(b => {
    const { e, w } = b, H = 52, h = (b.t - b.s) / 60 * H, s = h < 34;
    const st = `top:${b.s / 60 * H}px;height:${Math.max(18, h - 1)}px;left:calc(${100 * b.c / b.n}% + 2px);width:calc(${100 / b.n}% - 4px)`;
    const name = e ? e.title : w.title || SPORTS[w.sport], sub = w ? `Done, ${wline(w)}` : `${hm(b.s)}–${hm(b.t)}`;
    return `<button class="ev ${e ? esc(e.type) : 'lone'} ${s ? 's' : ''} ${e && w ? 'done' : ''}" style="${st}" ${e ? `data-ev="${esc(e.id)}"` : `data-wo="${esc(w.id)}"`} title="${esc(name)}, ${hm(b.s)}–${hm(Math.round(b.t))}">${e?.by ? '<em>Coach</em>' : ''}<b>${esc(name)}</b>${e?.by && !w && !s && h < 60 ? '' : `<span>${esc(sub)}</span>`}${e?.place && !s ? `<span>${esc(e.place)}</span>` : ''}${e ? '<i class="grip"></i>' : ''}</button>`;
  }).join('')}${d === T ? '<div id="nowl"></div>' : ''}</div>`).join('');
  tick();
}
const tick = () => { if ($('nowl')) $('nowl').style.top = nowMin() / 60 * 52 + 'px'; };

// Souris : tirer sur le vide pour créer, tirer un bloc pour le déplacer, tirer son bord bas pour l'allonger
let drag = null, eat = false;
const yMin = (col, y) => Math.max(0, Math.min(1440, (y - col.getBoundingClientRect().top) / 52 * 60)), snap = m => Math.round(m / 15) * 15;
$('grid').addEventListener('pointerdown', ev => {
  if (ev.pointerType !== 'mouse' || ev.button) return;
  const col = ev.target.closest('.col'), b = ev.target.closest('.ev'); if (!col || (b && !b.dataset.ev)) return;
  const e = b && get(b.dataset.ev), m = yMin(col, ev.clientY);
  drag = { mode: !b ? 'new' : ev.target.matches('.grip') ? 'size' : 'move', col, from: col.dataset.d, id: b?.dataset.ev, e, m, y: ev.clientY, x: ev.clientX, on: false };
});
addEventListener('pointermove', ev => {
  if (!drag) return;
  if (!drag.on && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 6) return;
  if (!drag.on) { drag.on = true; drag.g = document.createElement('div'); drag.g.className = 'ghost'; document.body.style.userSelect = 'none'; }
  const { mode, e } = drag, m = yMin(drag.col, ev.clientY);
  if (mode === 'new') { const a = Math.floor(drag.m / 15) * 15; drag.s = Math.min(a, snap(m)); drag.t = Math.max(a + 15, snap(m)); }
  if (mode === 'size') { drag.s = e.start; drag.t = Math.max(e.start + 15, snap(m)); }
  if (mode === 'move') { const c = document.elementsFromPoint(ev.clientX, ev.clientY).find(x => x.matches?.('.col')); if (c) drag.col = c; const L = e.end - e.start; drag.s = Math.max(0, Math.min(1440 - L, snap(e.start + m - drag.m))); drag.t = drag.s + L; }
  Object.assign(drag.g.style, { top: drag.s / 60 * 52 + 'px', height: (drag.t - drag.s) / 60 * 52 + 'px' }); drag.g.textContent = `${hm(drag.s)}–${hm(drag.t)}`; drag.col.append(drag.g);
});
addEventListener('pointerup', () => {
  const d = drag; drag = null; if (!d?.on) return;
  document.body.style.userSelect = ''; d.g.remove(); eat = true; setTimeout(() => eat = false, 0);
  if (d.mode === 'new') return openDlg('ev', { date: d.col.dataset.d, start: d.s, end: d.t });
  const to = { date: d.col.dataset.d, start: d.s, end: d.t };
  commit(change(d.id, d.from, to, false), d.e.rep ? 'Changed for this week only' : 'Slot updated');
});
addEventListener('pointercancel', () => { drag?.g?.remove(); drag = null; document.body.style.userSelect = ''; });
function change(id, from, to, all) {
  const e = get(id); if (!e) return [];
  if (!e.rep) return [[id, { ...e, ...to }]];
  if (all) { const n = diff(from, to.date); return [[id, { ...e, ...to, date: add(e.date, n), skip: (e.skip || []).map(d => add(d, n)) }]]; }
  return [[id, { ...e, skip: [...(e.skip || []), from] }], [nid(), { ...e, ...to, rep: 0, until: '', skip: [], uid: '' }]];
}
$('cal').addEventListener('click', ev => {
  if (eat) return;
  const b = ev.target.closest('button'), col = ev.target.closest('.col');
  if (b?.dataset.ev) openDlg(get(b.dataset.ev).type === 'train' ? 'see' : 'ev', { id: b.dataset.ev, date: col.dataset.d });
  else if (b?.dataset.wo) openDlg('wo', { id: b.dataset.wo });
  else if (b?.dataset.ta) openDlg('ta', { id: b.dataset.ta });
  else if (col) { const s = Math.min(1380, Math.floor(yMin(col, ev.clientY) / 30) * 30); openDlg('ev', { date: col.dataset.d, start: s, end: s + 60 }); }
});

// --- Ajout en une phrase
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const nextDay = i => { const d = add(monday(today()), i); return d < today() ? add(d, 7) : d; };
function parse(txt) { // comprend l'anglais et le français
  let s = txt.normalize('NFC').replace(/[’]/g, "'"), rep = false; const dates = new Set();
  const cut = (re, f) => { s = s.replace(re, (...a) => f?.(...a) === false ? a[0] : ' '); };
  cut(/(^|\s)(every ?day|daily|tous les jours|chaque jour)(?=\s|$)/gi, () => { rep = true; DAYS.forEach((_, i) => dates.add(nextDay(i))); });
  cut(/(^|\s)(every week|weekly|each week|every|chaque semaine|tous les|toutes les semaines|chaque)(?=\s|$)/gi, () => { rep = true; });
  cut(/(^|\s)(today|aujourd'hui)(?=\s|,|$)/gi, () => { dates.add(today()); }); cut(/(^|\s)(tomorrow|demain)(?=\s|,|$)/gi, () => { dates.add(add(today(), 1)); });
  cut(/(^|\s)(\d{1,2})\/(\d{1,2})(?=\s|,|$)/g, (m, _, d, mo) => { const n = new Date(); let x = new Date(n.getFullYear(), mo - 1, +d); if (diff(ymd(x), today()) > 60) x = new Date(n.getFullYear() + 1, mo - 1, +d); dates.add(ymd(x)); });
  cut(/(^|[\s,])(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lun|mar|mer|jeu|ven|sam|dim)s?\.?(?=[\s,]|$)/gi, (m, _, d) => { const f = x => x.startsWith(d.toLowerCase()); dates.add(nextDay(Math.max(DAYS.findIndex(f), JOURS.findIndex(f)))); });
  let a = null, z = null;
  const U = '(\\d{1,2})\\s*(h|:)?\\s*(\\d{2})?\\s*(am|pm)?', at = (h, m, x) => (x ? h % 12 + (/pm/i.test(x) ? 12 : 0) : +h) * 60 + +(m || 0);
  cut(new RegExp(`(^|\\s)(?:from\\s+|de\\s+)?${U}\\s*(?:-|–|to|until|à|a)\\s*${U}(?=\\s|,|$)`, 'i'), (m, _, h, c, i, x, k, c2, l, y) => { if (!(c || x || c2 || y) || i && !c || l && !c2) return false; z = at(k, l, y); a = at(h, i, x); if (!x && y && at(h, i, y) < z) a = at(h, i, y); });
  if (a === null) cut(new RegExp(`(^|\\s)(?:at\\s+|à\\s+|a\\s+)?${U}(?=\\s|,|$)`, 'i'), (m, _, h, c, i, x) => { if (!(c || x) || i && !c) return false; a = at(h, i, x); z = a + 60; });
  if (z === 0) z = 1440;
  const title = s.replace(/[,\s]+/g, ' ').replace(/^ ?(and|on|the|et|le|les|de|:|-) /i, '').trim();
  const f = flat(title).toLowerCase(), has = r => new RegExp(`\\b(${r})`).test(f);
  const type = has('cours\\b|td\\b|tp\\b|cm\\b|amphi') ? 'cours' : has('revis|study|homework|library|essay|read|devoir|biblio|bu\\b|dm\\b|memoire|fiches|etud') ? 'rev' : has('workout|training|track|swim|cycling|bike|ride|strength|lift|bench|press|deadlift|rowing|interval|tempo|long run|footing|course|run|muscu|natation|piscine|velo|entrain|seance|fraction|sortie|piste|match|gym|renfo|stade|vma|trail|sport|foot|basket|tennis|rugby|hand|judo|athle|athx|crossfit|wod|metcon|emom|amrap|force|squat|deadlift|ski|rameur|rowerg|bikerg|bikeerg|ergo\\b|compet') ? 'train'
    : has('kine|physio|nap\\b|stretch|recovery|rest\\b|sleep|sieste|etirement|recup|sommeil|dormir|dodo|yoga|massage|mobilite') ? 'recup' : has('lunch|dinner|breakfast|work|birthday|family|friends|party|appointment|repas|diner|dejeuner|dej|petit|job|travail|rdv|anniv|menage|famille|amis|soiree|trajet|bus|train') ? 'perso' : 'cours';
  return { dates: dates.size ? [...dates].sort() : [today()], a, z, title: cap(title || TYPES[type]), type, rep, ok: a !== null && a < 1440 && z > a && z <= 1440 };
}
function preview() {
  const v = $('q').value.trim(); if (!v) return $('qprev').textContent = '';
  const r = parse(v);
  $('qprev').textContent = r.a === null ? 'Add a time, for example 14:00-16:00.' : !r.ok ? 'The end time must be after the start time.' :
    `${r.dates.map(d => cap(fd(d, { weekday: 'long', day: 'numeric', month: 'short' }))).join(', ')}, ${hm(r.a)}–${hm(r.z)}: ${r.title} (${TYPES[r.type]}${r.rep || $('qrep').checked ? ', every week' : ''})`;
}
$('q').oninput = preview;
try { $('qrep').checked = localStorage.getItem('sa-rep') === '1'; } catch {}
$('qrep').onchange = () => { try { localStorage.setItem('sa-rep', $('qrep').checked ? '1' : '0'); } catch {} preview(); };
$('quick').onsubmit = ev => {
  ev.preventDefault(); const r = parse($('q').value.trim()); if (!$('q').value.trim() || !r.ok) { $('q').focus(); return $('q').value.trim() ? preview() : $('qprev').textContent = 'Type a day, a time and a title.'; }
  const rep = r.rep || $('qrep').checked ? 1 : 0;
  S.week = monday(r.dates[0]); S.day = r.dates[0]; $('q').value = ''; $('qprev').textContent = '';
  commit(r.dates.map(date => [nid(), { k: 'ev', title: r.title, type: r.type, date, start: r.a, end: r.z, rep, skip: [] }]), r.dates.length > 1 ? `${r.dates.length} slots added` : 'Slot added');
  scrollTo8(r.a);
};
const scrollTo8 = m => $('cal').scrollTop = Math.max(0, m / 60 * 52 - 60);

// --- Fenêtres de saisie
const F = (n, l, w, html) => `<label class="f ${w}">${l}${html.replace(/^<(\w+)/, `<$1 id="f-${n}" name="${n}"`)}</label>`;
const inp = (type, v, x = '') => `<input type="${type}" value="${esc(v ?? '')}" ${x}>`;
const sel = (o, v) => `<select>${Object.entries(o).map(([k, l]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const hmv = m => m === 1440 ? '00:00' : hm(m);
const AX = { force: 'Force', endurance: 'Endurance', metcon: 'MetCon X' };
function openDlg(kind, ctx) {
  if (kind === 'see') return see(ctx);
  const o = ctx.id ? get(ctx.id) : null; if (ctx.id && !o) return;
  if (kind === 'wo' && !o) return wizard('log');
  if (kind === 'wo' && o.ax) kind = 'ax'; // anciens résultats ATHX : encore modifiables
  S.dlg = { kind, ctx }; let h = '', acts = '';
  if (kind === 'ev') {
    const e = { type: 'cours', start: 480, end: 540, title: '', rep: 0, ...o, ...ctx };
    h = `<h2>${o ? 'Edit slot' : 'New slot'}</h2>${F('title', 'Title', '', inp('text', e.title, 'placeholder="Maths, easy run, physio"'))}
    <fieldset><legend>Type</legend>${Object.entries(TYPES).map(([k, l]) => `<label class="pill"><input type="radio" name="type" value="${k}" ${e.type === k ? 'checked' : ''}><i class="${k}"></i>${l}</label>`).join('')}</fieldset>
    ${F('date', 'Day', 'w2', inp('date', e.date))}${F('start', 'Start', 'w2', inp('time', hm(e.start), 'step="300"'))}${F('end', 'End', 'w2', inp('time', hmv(e.end), 'step="300"'))}
    ${F('rep', 'Repeat', 'w3', sel({ 0: 'Just once', 1: 'Every week', 2: 'Every 2 weeks' }, e.rep))}${F('until', 'Until (optional)', 'w3', inp('date', e.until))}
    ${F('place', 'Place', '', inp('text', e.place))}${F('notes', 'Notes', '', `<textarea rows="2">${esc(e.notes)}</textarea>`)}
    <div id="plan"><p class="lg">Workout content</p>${Blocks.editor(e.blocks)}</div>
    ${o?.rep ? `<fieldset><legend>Apply to</legend><label class="pill"><input type="radio" name="scope" value="one" checked>This week only</label><label class="pill"><input type="radio" name="scope" value="all">Whole series</label></fieldset>` : ''}`;
    if (o?.type === 'train') acts = '<button type="button" data-a="log">Log it as done</button>';
  } else if (kind === 'wo') {
    const w = { sport: 'course', date: today(), start: Math.max(0, snap(nowMin() - 60)), dur: 3600, ...ctx.pre, ...o };
    h = `<h2>${o ? 'Edit workout' : 'Log a workout'}</h2>${F('title', 'Title (optional)', 'w3', inp('text', w.title, 'placeholder="Intervals 10 x 400"'))}${F('sport', 'Sport', 'w3', sel(Object.fromEntries(Object.entries(SPORTS).filter(([k]) => k !== 'athx' || w.sport === k)), w.sport))}
    ${F('date', 'Day', 'w3', inp('date', w.date))}${F('start', 'Start', 'w3', inp('time', hm(w.start)))}
    ${F('h', 'Hours', 'w2', inp('number', Math.floor(w.dur / 3600), 'min="0" inputmode="numeric"'))}${F('m', 'Minutes', 'w2', inp('number', Math.floor(w.dur / 60) % 60, 'min="0" max="59" inputmode="numeric"'))}${F('km', 'Distance (km)', 'w2', inp('text', w.dist ? String(w.dist / 1000) : '', 'inputmode="decimal"'))}
    ${F('hr', 'Average HR', 'w2', inp('number', w.hr, 'inputmode="numeric"'))}${F('hrmax', 'Max HR', 'w2', inp('number', w.hrmax, 'inputmode="numeric"'))}${F('elev', 'Elevation (m)', 'w2', inp('number', w.elev, 'inputmode="numeric"'))}
    ${F('rpe', 'Effort (RPE)', 'w3', sel({ '': 'Not rated', 1: '1, very easy', 2: '2, easy', 3: '3, moderate', 4: '4, somewhat hard', 5: '5, hard', 6: '6', 7: '7, very hard', 8: '8', 9: '9', 10: '10, max effort' }, w.rpe ?? ''))}${F('kcal', 'Calories', 'w3', inp('number', w.kcal, 'inputmode="numeric"'))}
    <div><p class="lg">Workout content</p>${Blocks.editor(w.blocks)}</div>
    ${F('notes', 'How it felt, notes', '', `<textarea rows="2">${esc(w.notes)}</textarea>`)}`;
  } else if (kind === 'ax') {
    const w = { ax: ctx.ax, date: today(), start: Math.max(0, snap(nowMin() - 60)), ...o }, r = w.r || {}, T = v => v ? Blocks.mmss(v) : '';
    h = `<h2>Result: ${AX[w.ax]}</h2>${F('date', 'Day', 'w3', inp('date', w.date))}${F('start', 'Start', 'w3', inp('time', hm(w.start)))}` + (w.ax === 'force' ? F('s2oh', 'Shoulder to overhead, 1RM (kg)', 'w3', inp('text', r.s2oh, 'inputmode="decimal"')) + F('sq', 'Back squat, 2RM (kg)', 'w3', inp('text', r.sq, 'inputmode="decimal"')) + F('d1', 'Deadlift 3RM, attempt 1 (kg)', 'w3', inp('text', r.d1, 'inputmode="decimal"')) + F('d2', 'Deadlift 3RM, attempt 2 (kg)', 'w3', inp('text', r.d2, 'inputmode="decimal"'))
      : w.ax === 'endurance' ? F('run', `Time over ${nf((r.dist || 3000) / 1000)} km`, 'w3', inp('text', T(r.run), 'placeholder="12:30"')) + F('ski', 'SkiErg distance (m)', 'w3', inp('number', r.ski, 'inputmode="numeric"'))
      : F('time', 'Final time', 'w3', inp('text', T(r.time), 'placeholder="18:45"')) + F('split', 'Where you stopped, if capped at 25 min', 'w3', inp('text', r.split, 'placeholder="12 burpees"')))
      + F('hr', 'Average HR', 'w3', inp('number', w.hr, 'inputmode="numeric"')) + F('rpe', 'Effort (1 to 10)', 'w3', inp('number', w.rpe, 'min="1" max="10" inputmode="numeric"')) + F('notes', 'Notes', '', `<textarea rows="2">${esc(w.notes)}</textarea>`);
  } else if (kind === 'kg') {
    const w = o || { date: today() }, last = items('kg').sort((a, b) => b.date.localeCompare(a.date))[0];
    h = `<h2>${ctx.pop ? 'Good morning! What do you weigh today?' : o ? 'Edit weigh-in' : 'Log my weight'}</h2><div class="kg"><button type="button" data-kg="-0.1" aria-label="Remove 100 grams">−</button><label><input id="f-kg" name="kg" inputmode="decimal" autocomplete="off" aria-label="Weight in kilos" value="${o || last ? nf((o || last).kg) : ''}" placeholder="70.0"><span>kg</span></label><button type="button" data-kg="0.1" aria-label="Add 100 grams">+</button></div>${ctx.pop ? `<input type="hidden" name="date" value="${today()}">` : F('date', 'Day', '', inp('date', w.date))}`;
  } else {
    const t = { title: '', date: add(today(), 7), ...o };
    h = `<h2>${o ? 'Edit' : 'Add homework or an exam'}</h2>${F('title', 'Title', '', inp('text', t.title, 'placeholder="Biomechanics midterm"'))}
    ${F('subject', 'Subject', 'w2', inp('text', t.subject))}${F('exam', 'Type', 'w2', sel({ 0: 'Homework', 1: 'Exam' }, t.exam ? 1 : 0))}${F('date', 'Due date', 'w2', inp('date', t.date))}`;
  }
  $('form').innerHTML = `${h}<p class="err" id="ferr" role="alert" hidden></p><div class="acts">${o ? '<button type="button" class="del" data-a="del">Delete</button>' : ''}${acts}<span class="end"><button type="button" data-a="x">${ctx.pop ? 'Later' : 'Close'}</button><button class="pri">Save</button></span></div>`;
  if ($('blocks')) Blocks.wire($('blocks'));
  if ($('plan')) { const t = () => $('plan').hidden = $('form').elements.type.value !== 'train'; $('form').onchange = t; t(); } else $('form').onchange = null;
  $('form').oninput = null;
  if (!$('dlg').open) $('dlg').showModal();
  $('dlg').scrollTop = 0; if (!o && !ctx.pop) $('form').querySelector('input').focus();
}
$('dlg').onclose = () => { if ($('dlg').open) return; if (S.dlg?.ctx.pop) try { localStorage.setItem('sa-pesee', today()); } catch {} const w = S.dlg?.kind === 'wz'; S.dlg = null; if (w && !W.edit && draft(W.mode)) toast('Kept as a draft. Start again to pick up where you left off.'); };
$('dlg').addEventListener('mousedown', e => { if (e.target === $('dlg') && S.dlg?.kind !== 'wz') $('dlg').close(); });
const fail = t => { $('ferr').textContent = t; $('ferr').hidden = false; $('ferr').scrollIntoView({ block: 'nearest' }); };
$('form').onclick = ev => {
  if (ev.target.dataset.kg) { const f = $('f-kg'), v = Blocks.num(f.value); if (v) f.value = nf(Math.round((v + +ev.target.dataset.kg) * 10) / 10); return; }
  if (S.dlg?.kind === 'wz' && wzClick(ev)) return;
  const a = ev.target.dataset.a; if (!a) return; const { kind, ctx } = S.dlg, o = ctx.id && get(ctx.id);
  if (a === 'x') return $('dlg').close();
  if (a === 'log') { $('dlg').close(); const e = o; return wizard('log', { title: e.title, date: ctx.date > today() ? today() : ctx.date, start: e.start, dur: (e.end - e.start) * 60, blocks: e.blocks, sport: e.sport, ev: ctx.id }); }
  if (a === 'edit') return openDlg('ev', ctx);
  if (a === 'open') return openDlg('wo', { id: ctx.done });
  if (a === 'del') {
    const one = kind === 'ev' && o.rep && $('form').elements.scope.value === 'one'; $('dlg').close();
    commit([[ctx.id, one ? { ...o, skip: [...(o.skip || []), ctx.date] } : null]], one ? 'Deleted for this week' : 'Deleted');
  }
};
const SP = { run: 'course', ergo: 'ergo', force: 'muscu', wod: 'crossfit' };
const guess = (t, b) => { t = flat(t || '').toLowerCase(); return /crossfit|wod|metcon/.test(t) ? 'crossfit' : /natation|piscine/.test(t) ? 'natation' : /velo|vtt/.test(t) ? 'velo' : /muscu|renfo|gym|force|squat|deadlift/.test(t) ? 'muscu' : /footing|course|run|fraction|vma|trail|piste|sortie/.test(t) ? 'course' : SP[b?.[0]?.t] || 'autre'; };
$('form').onsubmit = ev => {
  ev.preventDefault(); if (S.dlg.kind === 'wz') return wzNext(); if (S.dlg.kind === 'plan') return applyPlan(S.dlg.ctx.plan); if (S.dlg.kind === 'see' || S.dlg.kind === 'send') return; const { kind, ctx } = S.dlg, v = Object.fromEntries(new FormData($('form'))), o = ctx.id ? get(ctx.id) : null, n = s => { const x = parseFloat(String(s).replace(',', '.')); return x > 0 ? x : undefined; };
  const pack = x => Object.fromEntries(Object.entries(x).filter(([, y]) => y !== undefined && y !== ''));
  if (!v.date) return fail('Pick a day.');
  if (kind === 'kg') {
    const kg = Math.round((n(v.kg) || 0) * 10) / 10, id = 'kg-' + v.date; if (kg < 25 || kg > 300) return fail('Enter a weight in kilos, for example 70.5.');
    if (v.date > today()) return fail('This date is in the future.');
    $('dlg').close(); return commit([...(o && ctx.id !== id ? [[ctx.id, null]] : []), [id, { k: 'kg', date: v.date, kg }]], `Weight logged: ${nf(kg)} kg`);
  }
  let ch, msg = 'Saved';
  if (kind === 'ev') {
    const s = mins(v.start), e = v.end === '00:00' ? 1440 : mins(v.end);
    if (isNaN(s) || isNaN(e)) return fail('Enter a start time and an end time.'); if (e <= s) return fail('The end time must be after the start time.');
    if (+v.rep && v.until && v.until < v.date) return fail('The repeat ends before the first slot.');
    const to = { k: 'ev', title: v.title.trim() || TYPES[v.type], type: v.type, date: v.date, start: s, end: e, place: v.place.trim(), notes: v.notes.trim(), rep: +v.rep, until: +v.rep ? v.until : '', blocks: v.type === 'train' ? Blocks.read($('blocks')) : [] };
    ch = o ? change(ctx.id, ctx.date, to, v.scope !== 'one') : [[nid(), { ...to, skip: [] }]]; S.week = monday(v.date); S.day = v.date;
  } else if (kind === 'ax') {
    const ax = o?.ax || ctx.ax, T = Blocks.sec, st = mins(v.start); let r, dur; if (isNaN(st)) return fail('Enter a start time.');
    if (ax === 'force') { r = { s2oh: n(v.s2oh), sq: n(v.sq), d1: n(v.d1), d2: n(v.d2) }; dur = 900; if (!r.s2oh && !r.sq && !r.d1 && !r.d2) return fail('Enter at least one weight.'); }
    else if (ax === 'endurance') { r = { run: T(v.run), ski: n(v.ski), dist: o?.r?.dist || 3000 }; dur = 1440; if (!r.run && !r.ski) return fail('Enter your run time or your SkiErg distance.'); }
    else { r = { time: T(v.time), split: v.split.trim() }; dur = r.time || 1500; if (!r.time && !r.split) return fail('Enter your time or where you stopped.'); if (r.time > 1500) return fail('The time cap is 25 minutes. Use the other field if you were stopped.'); }
    const { div, sex, fmt } = prof();
    ch = [[ctx.id || nid(), pack({ cat: { div, sex, fmt }, ...o, k: 'wo', ax, r: pack(r), sport: 'athx', title: 'ATHX ' + AX[ax], date: v.date, start: st, dur: o?.src ? o.dur : dur, dist: ax === 'endurance' ? r.dist : o?.dist, hr: n(v.hr), rpe: n(v.rpe), notes: v.notes.trim() })]];
  } else if (kind === 'wo') {
    const bl = Blocks.read($('blocks'));
    const d = (n(v.h) || 0) * 3600 + (n(v.m) || 0) * 60; if (!d) return fail('Enter how long the workout lasted.'); if (isNaN(mins(v.start))) return fail('Enter a start time.');
    const same = o && Math.floor(o.dur / 60) === d / 60 ? o.dur : d;
    ch = [[ctx.id || nid(), pack({ k: 'wo', src: o?.src, ev: o?.ev, title: v.title.trim(), sport: v.sport, date: v.date, start: mins(v.start), dur: same, dist: n(v.km) ? Math.round(n(v.km) * 1000) : v.km === '' && !o?.dist ? Blocks.dist(bl) || undefined : undefined, blocks: bl.length ? bl : undefined, hr: n(v.hr), hrmax: n(v.hrmax), elev: n(v.elev), kcal: n(v.kcal), rpe: n(v.rpe), notes: v.notes.trim() })]];
  } else { if (!v.title.trim()) return fail('Enter a title.'); ch = [[ctx.id || nid(), { k: 'ta', title: v.title.trim(), subject: v.subject.trim(), exam: v.exam === '1', date: v.date, done: !!o?.done }]]; }
  $('dlg').close(); if (kind === 'ev' && !o && S.view === 'add') location.hash = 'schedule'; commit(ch, msg);
};

// --- Détail d'un entraînement prévu
const lines = bs => Blocks.parts(bs).map(p => `<div class="part"><h3>${esc(p.h)}</h3><ul>${p.rows.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
const doneFor = (id, date) => blocks(date, items('ev'), items('wo')).find(b => b.e?.id === id)?.w;
function see(ctx) {
  const e = get(ctx.id); if (!e) return; const w = doneFor(ctx.id, ctx.date);
  S.dlg = { kind: 'see', ctx: { ...ctx, done: w?.id } }; $('form').onchange = $('form').oninput = null; $('form').className = '';
  $('form').innerHTML = `<div class="seeh">${e.by ? `<span class="tag">From ${esc(e.cn || 'your coach')}</span>` : ''}<h2>${esc(e.title)}</h2><p>${long(ctx.date)}, ${hm(e.start)}–${hm(e.end)}${e.place ? ', ' + esc(e.place) : ''}</p></div>
  ${e.blocks?.length ? lines(e.blocks) : ''}${e.notes ? `<p class="recap">${esc(e.notes)}</p>` : ''}${w ? `<p class="okd"><b>Done</b> ${esc(wline(w))}${w.rpe ? `, RPE ${w.rpe}` : ''}</p>` : ''}
  <div class="acts foot"><button type="button" data-a="edit">Edit</button><span class="end"><button type="button" data-a="x">Close</button>${w ? '<button type="button" class="pri" data-a="open">Open my log</button>' : '<button type="button" class="pri" data-a="log">Mark as done</button>'}</span></div>`;
  if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0;
}

// --- Entraînement étape par étape. mode : log (fait), plan (prévu, pour soi), coach (prévu, pour un athlète)
const DK = KEY + '-brouillon', copy = x => JSON.parse(JSON.stringify(x)), dkey = m => DK + (m === 'log' ? '' : '-' + m);
const draft = m => { try { return JSON.parse(localStorage.getItem(dkey(m))); } catch { return null; } };
const KINDW = { run: ['Running', 'Easy run, track, threshold'], wod: ['CrossFit', 'EMOM, AMRAP, For Time'], force: ['Strength', 'Sets, reps, weight, RPE'], ergo: ['Erg', 'RowErg, SkiErg, BikeErg'], autre: ['Other sport', 'Cycling, swimming, walking'] };
const SUBS = { run: [['easy', 'Easy run', 'Comfortable pace'], ['piste', 'Track', 'Reps and rest'], ['seuil', 'Threshold / tempo', 'Sustained blocks'], ['long', 'Long run', 'Distance and time'], ['trail', 'Trail', 'Off road']],
  wod: Object.entries(Blocks.FMT).map(([k, f]) => [k, f[0], f[1]]), ergo: Blocks.ERGO.map(x => [x, x, '']), autre: ['velo', 'natation', 'marche', 'autre'].map(k => [k, SPORTS[k], '']) };
let W = null;
const keep = () => { if (W.edit) return; try { W.blocks.length ? localStorage.setItem(dkey(W.mode), JSON.stringify(W)) : localStorage.removeItem(dkey(W.mode)); } catch {} };
function wizard(mode, pre) {
  W = { mode, step: 1, blocks: [], meta: {} };
  if (pre) {
    Object.assign(W, { id: pre.id, edit: !!pre.id, ev: pre.ev, dur: pre.dur }); W.meta = { title: pre.title, date: pre.date, start: pre.start >= 0 ? hm(pre.start) : undefined, notes: pre.notes };
    if (pre.blocks?.length) { W.blocks = copy(pre.blocks); W.step = 3; } else if (pre.sport) { W.sport = pre.sport; W.t = 'autre'; W.step = 4; }
  }
  S.dlg = { kind: 'wz', ctx: {} }; $('form').onchange = null; wz(); if (!$('dlg').open) $('dlg').showModal();
}
const cards = (l, z) => `<div class="cards">${l.map(([k, t, d]) => `<button type="button" data-z="${z}" data-v="${esc(k)}"><b>${esc(t)}</b>${d ? `<span>${esc(d)}</span>` : ''}</button>`).join('')}</div>`;
function wz() {
  const log = W.mode === 'log', end = [4, log ? 'Results' : 'When'], st = W.step, seq = W.sport ? [[1, 'Type'], [2, 'Sport'], end] : W.t === 'force' ? [[1, 'Type'], [3, 'Exercises'], end] : [[1, 'Type'], [2, 'Format'], [3, 'Content'], end], m = W.meta;
  let h = `<ol class="steps">${seq.map(([n, l]) => `<li class="${n === st ? 'on' : n < st ? 'ok' : ''}" ${n === st ? 'aria-current="step"' : ''}>${l}</li>`).join('')}</ol>`, next = '';
  if (st === 1) {
    const d = !W.blocks.length && !W.edit && draft(W.mode), rec = [], seen = new Set();
    if (!W.blocks.length) for (const w of items(W.mode === 'coach' ? 'pl' : 'wo').filter(w => w.blocks?.length).sort((a, b) => b.date.localeCompare(a.date) || b.start - a.start)) { const k = w.title || Blocks.title(w.blocks); if (!seen.has(k) && rec.length < 4) { seen.add(k); rec.push([w.id, k, Blocks.summary(w.blocks).slice(0, 80)]); } }
    h += `<h2>${W.blocks.length ? 'Which part next?' : log ? 'What did you do?' : 'What kind of workout?'}</h2>${d ? '<button type="button" class="pri" data-z="draft">Continue my draft</button>' : ''}${cards(Object.entries(KINDW).filter(([k]) => k !== 'autre' || !W.blocks.length).map(([k, v]) => [k, ...v]), 'type')}${rec.length ? `<h3>Start from a recent one</h3>${cards(rec, 'again')}` : ''}`;
    if (W.blocks.length) next = 'Back to content';
  } else if (st === 2) h += `<h2>${{ run: 'What kind of run?', wod: 'Which format?', ergo: 'Which machine?', autre: 'Which sport?' }[W.t]}</h2>${cards(SUBS[W.t], 'sub')}`;
  else if (st === 3) { h += `<h2>${W.t === 'force' ? 'Exercises' : 'Content'}</h2>${Blocks.editor(W.blocks, true)}<button type="button" data-z="more">+ Add another part</button>`; next = 'Next'; }
  else {
    const bl = W.blocks, est = Blocks.time(bl), d = W.dur || (log || est && bl.every(b => ['easy', 'long', 'trail'].includes(b.k)) ? est : Math.max(3600, est)), t0 = log ? hm(Math.max(0, snap(nowMin() - (d || 3600) / 60))) : W.mode === 'plan' ? '18:00' : '', H = m.h ?? (d >= 3600 ? Math.floor(d / 3600) : ''), M = m.m ?? (d ? Math.round(d / 60) % 60 : '');
    h += `<h2>${log ? 'How did it go?' : 'When?'}</h2>${bl.length ? `<p class="recap">${esc(Blocks.summary(bl))}</p>` : ''}${F('date', 'Day', 'w3', inp('date', m.date || (log || S.day < today() ? today() : S.day)))}${F('start', W.mode === 'coach' ? 'Time (optional)' : 'Start', 'w3', inp('time', m.start ?? t0))}
    ${F('h', 'Hours', 'w2', inp('text', H, 'inputmode="numeric" placeholder="0"'))}${F('m', 'Minutes', 'w2', inp('text', M, 'inputmode="numeric" placeholder="45"'))}${!log ? '' : W.sport ? F('km', 'Distance (km)', 'w2', inp('text', m.km, 'inputmode="decimal"')) : F('hr', 'Average HR', 'w2', inp('text', m.hr, 'inputmode="numeric"'))}
    ${log ? `<fieldset class="rpe"><legend>Workout RPE, from 1 (very easy) to 10 (max effort)</legend>${Array.from({ length: 10 }, (_, i) => `<label><input class="vh" type="radio" name="rpe" value="${i + 1}" ${+m.rpe === i + 1 ? 'checked' : ''}><span>${i + 1}</span></label>`).join('')}</fieldset>` : W.mode === 'plan' ? F('rep', 'Repeat', '', sel({ 0: 'Just once', 1: 'Every week', 2: 'Every 2 weeks' }, m.rep || 0)) : ''}
    ${F('notes', W.mode === 'coach' ? 'Instructions for the athlete' : 'Note', '', `<textarea rows="3" placeholder="${log ? 'How it felt, aches, what worked' : 'Goal, warm-up, cues'}">${esc(m.notes)}</textarea>`)}${F('title', 'Title (optional)', '', inp('text', m.title, `placeholder="${esc(W.sport ? SPORTS[W.sport] : Blocks.title(bl))}"`))}`; next = W.mode === 'coach' ? 'Save to plan' : log ? 'Save workout' : 'Add to schedule';
  }
  $('form').className = log ? '' : 'planning';
  $('form').innerHTML = `${h}<p class="err" id="ferr" role="alert" hidden></p><div class="acts foot">${st > 1 ? '<button type="button" data-z="back">Back</button>' : ''}${W.edit ? '<button type="button" class="del" data-z="del">Delete</button>' : ''}<span class="end"><button type="button" data-a="x">Close</button>${next ? `<button class="pri">${next}</button>` : ''}</span></div>`;
  if (st === 3) Blocks.wire($('blocks'), () => { W.blocks = Blocks.read($('blocks'), true); keep(); });
  $('form').oninput = st === 4 ? e => { if (e.target.name) { m[e.target.name] = e.target.value; keep(); } } : null;
  $('dlg').scrollTop = 0;
}
const filled = () => { const d = document.createElement('div'); d.innerHTML = Blocks.editor(W.blocks, true); return Blocks.read(d); };
function addPart(b) { W.blocks = [...filled(), b]; W.step = 3; keep(); wz(); const l = [...$('blocks').querySelectorAll('.blk')].at(-1); l.scrollIntoView({ block: 'nearest' }); if (b.t === 'force') l.querySelector('.xo').click(); }
function wzClick(ev) {
  const b = ev.target.closest('[data-z]'); if (!b) return false; const { z, v } = b.dataset;
  if (z === 'type') { W.t = v; delete W.sport; if (v === 'force') addPart(Blocks.fresh('force')); else { W.step = 2; wz(); } }
  else if (z === 'sub') { if (W.t === 'autre') { W.sport = v; W.step = 4; wz(); } else addPart(Blocks.fresh(W.t, v)); }
  else if (z === 'draft') { W = { ...draft(W.mode), mode: W.mode }; wz(); }
  else if (z === 'again') { const w = get(v); W.blocks = copy(w.blocks).map(({ score, ...b }) => b); W.meta.title = w.title; W.t = w.blocks[0].t; W.step = 3; keep(); wz(); }
  else if (z === 'more') { W.step = 1; wz(); }
  else if (z === 'back') { W.step = W.step === 4 ? (W.sport ? 2 : 3) : 1; if (W.step === 2) W.t = 'autre'; wz(); }
  else if (z === 'del') { const id = W.id; $('dlg').close(); commit([[id, null]], 'Deleted'); }
  return true;
}
function wzNext() {
  if (W.step === 1) { if (!W.blocks.length) return; W.step = 3; return wz(); }
  if (W.step === 3) { const l = filled(); if (!l.length) return fail(W.t === 'force' || W.t === 'wod' ? 'Pick at least one exercise.' : 'Enter a distance or a time.'); W.blocks = l; W.step = 4; keep(); return wz(); }
  if (W.step !== 4) return;
  const { mode } = W, log = mode === 'log', v = Object.fromEntries(new FormData($('form'))), n = Blocks.num, dur = Math.round((n(v.h) || 0) * 3600 + (n(v.m) || 0) * 60), bl = W.blocks, start = mins(v.start), none = isNaN(start);
  if (!v.date) return fail('Pick a day.'); if (none && mode !== 'coach') return fail('Enter a start time.'); if (!dur) return fail(log ? 'Enter how long the workout lasted.' : 'Enter a duration.');
  const c = { title: v.title.trim() || (W.sport ? SPORTS[W.sport] : Blocks.title(bl)), date: v.date, notes: v.notes.trim(), blocks: bl.length ? bl : undefined, sport: W.sport || SP[bl[0].t] };
  const doc = log ? { k: 'wo', ...c, start, dur, ev: W.ev, dist: n(v.km) ? Math.round(n(v.km) * 1000) : Blocks.dist(bl) || undefined, hr: n(v.hr), rpe: n(v.rpe) }
    : mode === 'plan' ? { k: 'ev', type: 'train', ...c, start, end: Math.min(1440, Math.max(start + 15, start + Math.round(dur / 60))), rep: +v.rep, skip: [] } : { k: 'pl', ...c, start: none ? undefined : start, dur };
  const prev = W.id ? get(W.id) : null;
  if (!save([[W.id ||= nid(), Object.fromEntries(Object.entries(doc).filter(([, x]) => x !== undefined && x !== ''))]])) return; // en cas d'échec, la saisie reste à l'écran
  const id = W.id; if (!W.edit) try { localStorage.removeItem(dkey(mode)); } catch {}
  S.week = monday(v.date); S.day = v.date; $('dlg').close(); if (S.view === 'add' && !log) location.hash = 'schedule'; render(); toast({ log: 'Workout saved', plan: 'Added to your schedule', coach: 'Saved to the plan' }[mode], () => commit([[id, prev]], 'Undone'));
}
const recentX = () => { const out = new Set(); for (const w of items('wo').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40)) for (const b of w.blocks || []) if (b.t === 'force' || b.t === 'wod') for (const r of b.rows) if (r.x) out.add(r.x.replace(' (rameur)', '')); return [...out]; };
Blocks.setup(recentX);

// --- Poids : demandé le matin, à l'ouverture de l'appli
function askWeight() {
  const h = new Date().getHours(); let skip = ''; try { skip = localStorage.getItem('sa-pesee'); } catch {}
  if (S.role === 'coach' || document.activeElement?.matches('input,textarea,select') || h < 4 || h >= 12 || document.hidden || prof().nokg || skip === today() || get('kg-' + today()) || $('dlg').open || $('pick').open || drag) return;
  openDlg('kg', { pop: true });
}
function weight() {
  const all = items('kg').sort((a, b) => a.date.localeCompare(b.date)), T = today(), avg = (a, z) => { const l = all.filter(k => k.date > add(T, -z) && k.date <= add(T, -a)); return l.length ? l.reduce((s, k) => s + k.kg, 0) / l.length : null; };
  $('kgask').checked = !prof().nokg;
  if (!all.length) { $('kgbox').innerHTML = '<p class="hint">Log your first weigh-in: your curve and 7-day average will show up here.</p>'; return; }
  const a7 = avg(0, 7), b7 = avg(7, 14), last = all.at(-1), dl = a7 && b7 ? Math.round((a7 - b7) * 10) / 10 : null, days = +$('kgr').value, l = all.filter(k => k.date > add(T, -days));
  $('kgbox').innerHTML = `<div class="kst"><div><small>Latest, ${fd(last.date, { day: 'numeric', month: 'short' })}</small><b>${nf(last.kg)} kg</b></div><div><small>7-day average</small><b>${a7 ? nf(a7) + ' kg' : '–'}</b></div><div><small>Change from the 7 days before</small><b>${dl === null ? '–' : (dl > 0 ? '+' : '') + nf(dl) + ' kg'}</b></div></div><div id="kgc"></div><details><summary>All weigh-ins</summary><div class="kl">${[...all].reverse().slice(0, 120).map(k => `<button data-kid="${esc(k.id)}">${fd(k.date, { weekday: 'short', day: 'numeric', month: 'short' })}<b>${nf(k.kg)} kg</b></button>`).join('')}</div></details>`;
  const box = $('kgc'), w = box.clientWidth, H = 190; if (l.length < 2) return void (box.innerHTML = '<p class="hint">The curve appears once you have two weigh-ins in this period.</p>');
  const lo = Math.floor(Math.min(...l.map(k => k.kg)) - .5), hi = Math.ceil(Math.max(...l.map(k => k.kg)) + .5), d0 = l[0].date, span = diff(d0, l.at(-1).date) || 1, X = k => 40 + diff(d0, k.date) / span * (w - 60), Y = v => 12 + (hi - v) / (hi - lo) * (H - 42), step = Math.max(1, Math.ceil((hi - lo) / 4)), tk = []; for (let v = lo; v <= hi; v += step) tk.push(v);
  box.innerHTML = `<svg width="${w}" height="${H}" role="img" aria-label="Weight from ${nf(l[0].kg)} to ${nf(l.at(-1).kg)} kg">${tk.map(v => `<line x1="40" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="0" y="${Y(v) + 4}">${v} kg</text>`).join('')}<text x="40" y="${H - 4}">${fd(d0, { day: 'numeric', month: 'short' })}</text><text x="${w}" y="${H - 4}" text-anchor="end">${fd(l.at(-1).date, { day: 'numeric', month: 'short' })}</text><polyline points="${l.map(k => `${X(k).toFixed(1)},${Y(k.kg).toFixed(1)}`).join(' ')}"/>${l.map(k => `<circle cx="${X(k)}" cy="${Y(k.kg)}" r="${l.length > 45 ? 0 : 4}"/>`).join('')}<line id="kx" y1="12" y2="${H - 30}" class="gl" visibility="hidden"/></svg><p id="kt" class="hint" aria-hidden="true">&nbsp;</p>`;
  box.onpointermove = e => { const x = e.clientX - box.getBoundingClientRect().left, k = l.reduce((a, b) => Math.abs(X(b) - x) < Math.abs(X(a) - x) ? b : a); const g = $('kx'); g.setAttribute('x1', X(k)); g.setAttribute('x2', X(k)); g.setAttribute('visibility', 'visible'); $('kt').textContent = `${long(k.date)}: ${nf(k.kg)} kg`; };
  box.onpointerleave = () => { $('kx').setAttribute('visibility', 'hidden'); $('kt').textContent = '\u00a0'; };
}
$('kgadd').onclick = () => openDlg('kg', {}); $('kgr').onchange = () => weight();
$('kgask').onchange = e => setProf({ nokg: !e.target.checked });
$('kgbox').onclick = e => { const b = e.target.closest('[data-kid]'); if (b) openDlg('kg', { id: b.dataset.kid }); };
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.view === 'training') weight(); }, 150); });

// --- Entraînements
const load = w => w.rpe ? w.rpe * w.dur / 60 : 0;
const pace = w => w.ax ? (w.r.run ? Blocks.mmss(w.r.run / w.r.dist * 1000) + ' /km' : '') : !w.dist || (w.blocks && (w.blocks.length > 1 || w.blocks[0].rows.length !== 1 || w.blocks[0].rows[0].n > 1 || !['run', 'ergo'].includes(w.blocks[0].t))) ? '' : w.sport === 'ergo' ? Blocks.mmss(w.dur / w.dist * 500) + ' /500 m' : w.sport === 'velo' ? nf(w.dist / w.dur * 3.6) + ' km/h' : (() => { const u = w.sport === 'natation' ? 100 : 1000, s = Math.round(w.dur / w.dist * u); return `${Math.floor(s / 60)}:${p2(s % 60)} /${u === 100 ? '100 m' : 'km'}`; })();
function training() {
  const wos = items('wo').sort((a, b) => (b.date + p2(b.start / 60 | 0) + p2(b.start % 60)).localeCompare(a.date + p2(a.start / 60 | 0) + p2(a.start % 60))), W = monday(today());
  const sumw = w => { const l = wos.filter(x => monday(x.date) === w); return { n: l.length, h: l.reduce((a, x) => a + x.dur, 0) / 3600, km: l.reduce((a, x) => a + (x.dist || 0), 0) / 1000, load: l.reduce((a, x) => a + load(x), 0) }; };
  const c = sumw(W), p = sumw(add(W, -7));
  $('stats').innerHTML = [['Workouts', c.n, p.n], ['Time', dur(c.h * 60).replace(/^0 min$/, '0 h'), dur(p.h * 60).replace(/^0 min$/, '0 h')], ['Distance', nf(c.km) + ' km', nf(p.km) + ' km'], ['Load (min × effort)', c.load ? nf(c.load, 0) : '–', p.load ? nf(p.load, 0) : 'not rated']].map(([l, a, b]) => `<div><small>${l}</small><b>${a}</b><small>${b} last week</small></div>`).join('');
  const M = { h: ['Hours per week', 1], km: ['Kilometres per week', 0], load: ['Load per week', 0] }[S.metric], ws = Array.from({ length: 8 }, (_, i) => add(W, -7 * (7 - i))), vs = ws.map(w => sumw(w)[S.metric]), mx = Math.max(...vs) || 1;
  $('ctitle').textContent = M[0]; $('metric').value = S.metric;
  $('chart').innerHTML = `<div class="bars" role="img" aria-label="${M[0]}: ${ws.map((w, i) => `${fd(w, { day: 'numeric', month: 'short' })} ${nf(vs[i], M[1])}`).join(', ')}">${vs.map((v, i) => `<div title="Week of ${fd(ws[i], { day: 'numeric', month: 'long' })}: ${nf(v, M[1])}">${v ? nf(v, M[1]) : ''}<i style="height:${v / mx * 85}%"></i></div>`).join('')}</div><div class="xl">${ws.map(w => `<span>${fd(w, { day: '2-digit', month: '2-digit' })}</span>`).join('')}</div>`;
  $('fsport').innerHTML = `<option value="">All sports</option>` + Object.entries(SPORTS).map(([k, l]) => `<option value="${k}" ${S.sport === k ? 'selected' : ''}>${l}</option>`).join('');
  weight(); paces(); prs(wos);
  const l = wos.filter(w => !S.sport || w.sport === S.sport), lim = S.more || 60;
  $('log').innerHTML = l.length ? l.slice(0, lim).map(w => `<button class="row wo" data-wo="${esc(w.id)}"><span>${fd(w.date, { weekday: 'short', day: 'numeric', month: 'short' })}${w.date.slice(0, 4) !== today().slice(0, 4) ? `<small>${w.date.slice(0, 4)}</small>` : ''}</span><span><b>${esc(w.title || SPORTS[w.sport])}</b><small>${SPORTS[w.sport] || ''}${w.ax ? ', ' + esc(axScore(w)) : ''}${w.blocks?.length ? ', ' + esc(Blocks.summary(w.blocks)) : ''}${w.notes ? ', ' + esc(w.notes) : ''}</small></span><span>${dur(w.dur / 60)}</span><span>${w.dist ? nf(w.dist / 1000, 2) + ' km' : ''}</span><span class="x">${pace(w)}</span><span class="x">${w.hr ? nf(w.hr, 0) + ' bpm' : ''}</span><span class="x">${w.rpe ? `RPE ${nf(w.rpe, 0)}` : ''}</span></button>`).join('') + (l.length > lim ? '<p class="bar"><button data-more>Show more workouts</button></p>' : '')
    : `<div class="empty"><h3>No workouts ${S.sport ? 'for this sport' : 'yet'}</h3><p>Log your first workout, or import files from your watch.</p></div>`;
}
$('metric').onchange = e => { S.metric = e.target.value; training(); };
$('fsport').onchange = e => { S.sport = e.target.value; training(); };
$('log').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('more' in b.dataset) { S.more = (S.more || 60) + 100; training(); } else openDlg('wo', { id: b.dataset.wo }); };
// Allures d'après la VMA, records d'après les séries notées
const ZONES = [['Easy', .65, .75], ['Threshold', .83, .88], ['3 km pace', .92, .97], ['Max aerobic', 1, 1.05]];
function paces() {
  const v = prof().vma, T = Blocks.mmss, k = (z, d) => T(3600 / (v * z) * d);
  if (!$('vma')) { $('paces').innerHTML = `<div class="vma"><label class="f">Max aerobic speed (km/h)<input id="vma" inputmode="decimal" placeholder="16.5"></label><label class="f">or distance in 6 min (m)<input id="six" inputmode="numeric" placeholder="1650"></label></div><div id="ztab"></div>`;
    $('vma').onchange = e => setProf({ vma: Blocks.num(e.target.value) || '' }); $('six').onchange = e => { const d = Blocks.num(e.target.value); if (d) { e.target.value = ''; $('vma').value = ''; setProf({ vma: Math.round(d / 10) / 10 }); } }; }
  if (document.activeElement !== $('vma')) $('vma').value = v ? String(v) : '';
  $('ztab').innerHTML = v ? `<table><thead><tr><th>Zone</th><th>Per km</th><th>Per 400 m</th></tr></thead><tbody>${ZONES.map(([l, a, b]) => `<tr><th>${l}</th><td>${k(b, 1)} to ${k(a, 1)}</td><td>${k(b, .4)} to ${k(a, .4)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Enter your max aerobic speed (VMA) to get your paces. A 6-minute all-out run gives it directly.</p>';
}
const lifts = w => [...(w.blocks || []).filter(b => b.t === 'force').flatMap(b => b.rows), ...(w.ax === 'force' ? [{ x: 'Shoulder to overhead', reps: 1, kg: w.r.s2oh }, { x: 'Back squat', reps: 2, kg: w.r.sq }, { x: 'Deadlift', reps: 3, kg: Math.max(w.r.d1 || 0, w.r.d2 || 0) }] : [])];
function prs(wos) {
  const m = new Map();
  for (const w of wos) for (const s of lifts(w)) if (s.kg && s.reps && s.reps <= 10) { const e = Blocks.rm(s.kg, s.reps), key = s.x.toLowerCase(); if (!(m.get(key)?.e >= e)) m.set(key, { e, s, d: w.date }); }
  const l = [...m.values()].sort((a, b) => b.e - a.e);
  $('prs').innerHTML = l.length ? `<table><thead><tr><th>Exercise</th><th>Best set</th><th>Est. 1RM</th><th>80%</th></tr></thead><tbody>${l.map(r => `<tr><th>${esc(r.s.x)}</th><td>${r.s.reps} x ${nf(r.s.kg)} kg</td><td><b>${nf(r.e, 0)} kg</b></td><td>${nf(r.e * .8, 0)} kg</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Log a strength workout with weights: your records and estimated 1RM will show up here.</p>';
}

// Anciens résultats ATHX, encore lisibles dans le carnet
const avgDl = r => { const d = [r.d1, r.d2].filter(Boolean); return r.d1 && r.d2 ? (r.d1 + r.d2) / 2 : d.length ? d[0] / 2 : 0; }; // un passage manqué compte zéro
const axVal = w => w.ax === 'force' ? (w.r.s2oh || 0) + (w.r.sq || 0) + avgDl(w.r) : w.ax === 'endurance' ? w.r.ski || 0 : w.r.time ? -w.r.time : -1e6;
const axScore = w => w.ax === 'force' ? nf(axVal(w)) + ' kg' : w.ax === 'endurance' ? [w.r.ski && nf(w.r.ski, 0) + ' m on the SkiErg', w.r.run && `${nf(w.r.dist / 1000)} km in ${Blocks.mmss(w.r.run)}`].filter(Boolean).join(', ') : w.r.time ? Blocks.mmss(w.r.time) : 'Stopped at ' + w.r.split;
const gym = s => ['muscu', 'crossfit', 'ergo', 'athx', 'autre'].includes(s);
async function importFiles(files) {
  if (!files.length) return;
  const wo = [], ev = [], bad = []; toast('Reading files');
  for (const f of files) try { const r = await Import.parseFile(f); if (!r.wo.length && !r.ev.length) bad.push(f.name); wo.push(...r.wo); ev.push(...r.ev); } catch { bad.push(f.name); }
  addAll(wo, ev, bad);
}
function addAll(wo, ev, bad) {
  const have = items('wo'), ch = []; let dup = 0, fill = 0;
  for (const w of wo) {    if (have.some(h => h.src && h.date === w.date && Math.abs(h.start - w.start) <= 2)) { dup++; continue; }
    // Une séance notée à la main au même moment est complétée, pas doublée
    const near = have.filter(h => !h.src && h.id && h.date === w.date && Math.abs(h.start - w.start) <= 45 && (h.sport === w.sport || gym(h.sport) && gym(w.sport))).sort((a, b) => Math.abs(a.start - w.start) - Math.abs(b.start - w.start))[0];
    if (near) { near.src = 'import'; const { id, ...h } = near; ch.push([id, { ...w, ...h, start: w.start, dur: w.dur, dist: w.dist || h.dist || 0 }]); fill++; near.start = w.start; continue; } have.push({ ...w, src: 'import' }); ch.push([nid(), { ...w, k: 'wo', src: 'import' }]); }
  const byUid = new Map(items('ev').filter(e => e.uid).map(e => [e.uid, e]));
  for (const e of ev) { const old = byUid.get(e.uid); old ? dup++ : (byUid.set(e.uid, e), ch.push([nid(), { ...e, k: 'ev', type: 'cours' }])); }
  const b = bad.length ? ` Could not read: ${bad.join(', ')}.` : '', d = dup ? `, ${dup} already in the app` : '', N = ch.length - fill;
  if (!ch.length) return toast((dup ? `Nothing new${d}.` : 'No data found.') + b);
  if (ev.length) { const T = today(), nx = ev.map(e => e.date).sort(); S.week = monday(nx.find(x => x >= T) || nx[0]); }
  commit(ch, !N ? `${fill} workout${fill > 1 ? 's' : ''} completed` : `${N} ${ev.length ? 'slot' : 'workout'}${N > 1 ? 's' : ''} added${fill ? `, ${fill} completed` : ''}${d}.${b}`);
}
for (const i of ['garf', 'icsf']) $(i).onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await importFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); importFiles([...e.dataTransfer.files]); });

// --- Devoirs
function tasks() {
  const T = today(), l = items('ta').sort((a, b) => a.date.localeCompare(b.date)), G = [['Overdue', t => !t.done && t.date < T], ['Next 7 days', t => !t.done && t.date >= T && t.date <= add(T, 7)], ['Later', t => !t.done && t.date > add(T, 7)], ['Done', t => t.done]];
  const cd = t => { const n = diff(T, t.date); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? `in ${n} days` : `${-n} day${n < -1 ? 's' : ''} late`; };
  $('tasks').innerHTML = l.length ? G.map(([h, f]) => { const x = l.filter(f); return x.length ? `<h3>${h}</h3>` + x.map(t => `<div class="row ta ${t.done ? 'done' : ''}"><label><input type="checkbox" data-ck="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Done: ${esc(t.title)}"></label><button class="tx" data-ta="${esc(t.id)}"><b>${esc(t.title)}</b><small>${t.exam ? 'Exam' : 'Homework'}${t.subject ? ', ' + esc(t.subject) : ''}, ${long(t.date)}</small></button>${t.done ? '' : `<span class="dl ${t.date < T ? 'late' : ''}">${cd(t)}</span><button data-plan="${esc(t.id)}">Plan study time</button>`}</div>`).join('') : ''; }).join('')
    : '<div class="empty"><h3>Nothing due right now</h3><p>Add homework or an exam: its due date will also show in your schedule.</p></div>';
}
$('tasks').onclick = e => {
  const d = e.target.closest('[data-ck],[data-ta],[data-plan]')?.dataset; if (!d) return;
  if (d.ck) { const t = get(d.ck); commit([[d.ck, { ...t, done: !t.done }]], t.done ? 'Back on the list' : 'Done'); }
  else if (d.ta) openDlg('ta', { id: d.ta });
  else { const t = get(d.plan); location.hash = 'schedule'; openDlg('ev', { title: 'Study: ' + t.title, type: 'rev', date: add(today(), t.date > today() ? 1 : 0), start: 1020, end: 1080 }); }
};

// --- Envoi de texte : partage du téléphone, WhatsApp, e-mail ou copie
let MSG = { subject: '', text: '' };
const sendBtns = () => `<div class="acts send">${navigator.share ? '<button type="button" class="pri" data-send="share">Share</button>' : ''}<button type="button" data-send="wa">WhatsApp</button><button type="button" data-send="mail">Email</button><button type="button" data-send="copy">Copy text</button></div>`;
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; ($('dlg').open ? $('dlg') : document.body).append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) return toast('Copy was blocked. Select the text and copy it yourself.'); }
  toast('Copied');
}
document.addEventListener('click', e => {
  const s = e.target.closest?.('[data-send]')?.dataset.send; if (!s) return; const t = encodeURIComponent(MSG.text);
  if (s === 'share') navigator.share({ text: MSG.text }).catch(() => {});
  else if (s === 'copy') copyText(MSG.text);
  else if (s === 'wa') window.open('https://wa.me/?text=' + t, '_blank', 'noopener');
  else location.href = `mailto:?subject=${encodeURIComponent(MSG.subject)}&body=${t}`;
});

// --- Un plan voyage dans un lien : #plan=z<JSON compressé> ou j<JSON>
const HOME = location.protocol.startsWith('http') ? location.href.split(/[?#]/)[0] : 'https://matiasmorel6-hash.github.io/THB/';
const b64 = u => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
async function encode(o) { const u = new TextEncoder().encode(JSON.stringify(o)); try { return 'z' + b64(await pipe(u, new CompressionStream('deflate-raw'))); } catch { return 'j' + b64(u); } }
async function decode(txt) {
  const m = /plan=([zj])([\w-]{10,40000})/.exec(txt || ''); if (!m) return null;
  try { let u = unb64(m[2]); if (m[1] === 'z') u = await pipe(u, new DecompressionStream('deflate-raw')); return clean(JSON.parse(new TextDecoder().decode(u))); } catch { return null; }
}
// Le contenu d'un lien vient de quelqu'un d'autre : on ne garde que les champs attendus
function clean(p) {
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '', num = (x, max = 1e6) => typeof x === 'number' && x > 0 && x <= max ? x : undefined, okd = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && ymd(dt(d)) === d, tidy = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''));
  if (p?.v !== 1 || !okd(p.w) || !/^\w{4,40}$/.test(p.c) || !Array.isArray(p.s)) return null;
  const block = b => !['run', 'ergo', 'force', 'wod'].includes(b?.t) || !Array.isArray(b.rows) ? null : tidy({ t: b.t, k: b.t === 'run' ? (Object.hasOwn(Blocks.RUN, b.k) ? b.k : 'easy') : undefined, f: b.t === 'wod' ? (Object.hasOwn(Blocks.FMT, b.f) ? b.f : 'libre') : undefined, n: num(b.n), cap: num(b.cap), ev: num(b.ev), wk: num(b.wk), rs: num(b.rs), sch: str(b.sch, 60), rx: ['Rx', 'Scaled'].includes(b.rx) ? b.rx : undefined,
    rows: b.rows.slice(0, 60).filter(r => r && typeof r === 'object').map(r => tidy({ x: str(r.x, 80), u: ['reps', 'cal', 'm', 's'].includes(r.u) ? r.u : undefined, note: str(r.note, 300), ...Object.fromEntries(['n', 'd', 's', 'p', 'r', 'cal', 'w', 'sets', 'reps', 'kg', 'rpe', 'q'].map(k => [k, num(r[k])])) })) });
  return { w: monday(p.w), c: p.c, n: str(p.n, 40), s: p.s.slice(0, 60).filter(s => s && okd(s.date) && /^[\w-]{4,40}$/.test(s.id)).map(s => ({ id: s.id, date: s.date, start: Number.isInteger(s.start) && s.start >= 0 && s.start < 1440 ? s.start : null, dur: num(s.dur, 86400) || 3600, title: str(s.title, 120) || 'Workout', notes: str(s.notes, 1000), sport: Object.hasOwn(SPORTS, s.sport) ? s.sport : 'autre', blocks: (Array.isArray(s.blocks) ? s.blocks : []).slice(0, 12).map(block).filter(Boolean) })) };
}

// --- Côté athlète : recevoir un plan, envoyer sa semaine
const sid = (p, s) => `c-${p.c}-${s.id}`;
function planDiff(p) {
  const ids = new Set(p.s.map(s => sid(p, s))), st = s => { const o = get(sid(p, s)); return !o ? 'New' : o.cv === JSON.stringify(s) ? '' : 'Changed'; };
  return { s: p.s.map(s => ({ s, st: st(s) })), gone: items('ev').filter(e => e.cid === p.c && e.cwk === p.w && !ids.has(e.id) && !doneFor(e.id, e.date)) };
}
const when = s => `${fd(s.date, { weekday: 'short', day: 'numeric', month: 'short' })}${s.start === null || s.start === undefined ? '' : ', ' + hm(s.start)}, ${dur(s.dur / 60)}`;
async function takePlan(txt) {
  const p = await decode(txt); if (!p) return toast('No plan found. Copy the whole message from your coach, link included.'), false;
  const d = planDiff(p), n = d.s.filter(x => x.st).length + d.gone.length, safari = ios && !inst;
  S.dlg = { kind: 'plan', ctx: { plan: p } }; $('form').onchange = $('form').oninput = null; $('form').className = '';
  $('form').innerHTML = `<div class="seeh"><span class="tag">From ${esc(p.n || 'your coach')}</span><h2>Training plan</h2><p>Week of ${fd(p.w, { day: 'numeric', month: 'long' })}, ${p.s.length} workout${p.s.length === 1 ? '' : 's'}</p></div>
  ${safari ? `<div class="recap"><b>Using the app from your home screen?</b> Tap Copy plan, open the app, then Coach and Paste a plan. <button type="button" id="cpl">Copy plan</button></div>` : ''}
  <div class="plist">${d.s.map(({ s, st }) => `<div><p>${when(s)}${st ? ` <em>${st}</em>` : ''}</p><b>${esc(s.title)}</b><small>${esc(Blocks.summary(s.blocks))}${s.notes ? ` ${esc(s.notes)}` : ''}</small></div>`).join('')}${d.gone.map(e => `<div class="gone"><p>${when({ ...e, dur: (e.end - e.start) * 60 })} <em>Removed</em></p><b>${esc(e.title)}</b></div>`).join('')}</div>
  <div class="acts foot"><span class="end"><button type="button" data-a="x">Close</button>${n ? '<button class="pri">Add to my schedule</button>' : '<b class="okd">Already in your schedule</b>'}</span></div>`;
  if (safari) $('cpl').onclick = () => copyText(txt.includes('http') ? txt : HOME + '#' + /plan=[\w-]+/.exec(txt)[0]);
  if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; return true;
}
// Sans heure imposée par le coach : premier créneau libre, le soir d'abord
function freeSlot(date, len, busy) {
  const ok = t => t + len <= 1320 && !(date === today() && t < nowMin()) && !busy.some(([a, z]) => t < z && t + len > a);
  for (let t = 1020; t <= 1260; t += 15) if (ok(t)) return t;
  for (let t = 420; t < 1020; t += 15) if (ok(t)) return t;
  return 1080;
}
function applyPlan(p) {
  const d = planDiff(p), ch = d.gone.map(e => [e.id, null]), placed = [];
  for (const { s, st } of d.s) {
    if (!st) continue; const id = sid(p, s), o = get(id), was = o && JSON.parse(o.cv), len = Math.max(15, Math.round(s.dur / 60)); let { date, start } = s;
    if (o && was.date === s.date && was.start === s.start) { date = o.date; start = o.start; } // l'athlète a pu la déplacer
    else if (start === null) start = freeSlot(date, len, [...blocks(date, items('ev').filter(e => e.id !== id), []).map(b => [b.s, b.t]), ...placed.filter(x => x[2] === date)]);
    placed.push([start, start + len, date]);
    ch.push([id, { k: 'ev', type: 'train', by: 'coach', cid: p.c, cn: p.n, cwk: p.w, cv: JSON.stringify(s), title: s.title, date, start, end: Math.min(1440, start + len), notes: s.notes, sport: s.sport, blocks: s.blocks, rep: 0, skip: [] }]);
  }
  setRole('athlete'); const f = p.s.map(s => s.date).sort(); if (f.length) { S.week = p.w; S.day = f.find(x => x >= today()) || f[0]; }
  $('dlg').close(); location.hash = 'schedule'; S.view = 'schedule'; commit(ch, 'Your coach\'s plan is in your schedule');
}
function pasteDlg() {
  S.dlg = { kind: 'send', ctx: {} }; $('form').onchange = $('form').oninput = null; $('form').className = '';
  $('form').innerHTML = `<h2>Paste your coach's plan</h2>${F('plan', 'Paste the whole message, link included', '', '<textarea rows="5"></textarea>')}<div class="acts foot"><span class="end"><button type="button" data-a="x">Close</button><button type="button" class="pri" id="pgo">Read the plan</button></span></div>`;
  $('pgo').onclick = () => takePlan($('f-plan').value); if (!$('dlg').open) $('dlg').showModal(); $('f-plan').focus();
}
function report(w, kg) {
  const z = add(w, 6), wos = items('wo').filter(x => x.date >= w && x.date <= z).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), day = d => fd(d, { weekday: 'short', day: 'numeric', month: 'short' }), km = wos.reduce((a, x) => a + (x.dist || 0), 0) / 1000, ld = wos.reduce((a, x) => a + load(x), 0), out = [`Training week, ${day(w)} to ${day(z)}`];
  out.push(wos.length ? [`${wos.length} workout${wos.length > 1 ? 's' : ''}`, dur(wos.reduce((a, x) => a + x.dur, 0) / 60), km && nf(km) + ' km', ld && `load ${nf(ld, 0)}`].filter(Boolean).join(', ') : 'No workouts logged');
  for (const x of wos) out.push('', `${day(x.date)}: ${x.title || SPORTS[x.sport]}`, [wline(x), pace(x), x.hr && `${nf(x.hr, 0)} bpm`, x.rpe && `RPE ${x.rpe}`].filter(Boolean).join(', '), ...(x.ax ? [axScore(x)] : []), ...Blocks.parts(x.blocks).map(p => `${p.h}: ${p.rows.join('; ')}`), ...(x.notes ? ['Note: ' + x.notes] : []));
  const evs = items('ev').filter(e => e.type === 'train'), miss = []; for (let i = 0; i < 7; i++) { const d = add(w, i); for (const b of blocks(d, evs, items('wo'))) if (b.e && !b.w) miss.push(`${day(d)}: ${b.e.title}`); }
  if (miss.length) out.push('', 'Planned, not logged:', ...miss);
  if (kg) { const l = items('kg').filter(k => k.date >= w && k.date <= z); if (l.length) out.push('', `Average weight: ${nf(l.reduce((a, k) => a + k.kg, 0) / l.length)} kg (${l.length} weigh-in${l.length > 1 ? 's' : ''})`); }
  return out.join('\n');
}
function coachTab() {
  const T = monday(today()); MSG = { subject: 'My training week', text: report($('repw').value === 'last' ? add(T, -7) : T, $('repkg').checked) };
  $('reptext').textContent = MSG.text; $('repsend').innerHTML = sendBtns();
}
$('repw').onchange = $('repkg').onchange = coachTab;
$('invite').onclick = () => { const t = `Here is the app I use for my training. This link opens it in coach mode: add my workouts for the week, then send me the plan.\n${HOME}#coach-mode`; navigator.share ? navigator.share({ text: t }).catch(() => {}) : copyText(t); };

// --- Mode coach : une semaine de séances, puis un lien à envoyer
function setRole(r) { S.role = r; try { localStorage.setItem('sa-role', r); } catch {} document.body.dataset.role = r; }
try { setRole(localStorage.getItem('sa-role') === 'coach' ? 'coach' : 'athlete'); } catch { setRole('athlete'); }
const wkTitle = w => `${fd(w, { day: 'numeric', month: 'short' })} to ${fd(add(w, 6), { day: 'numeric', month: 'short', year: 'numeric' })}`;
const planOf = w => items('pl').filter(s => s.date >= w && s.date <= add(w, 6)).sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 1440) - (b.start ?? 1440));
function coachMode() {
  const l = planOf(S.week), T = today(), last = planOf(add(S.week, -7));
  $('cwk').textContent = wkTitle(S.week); if (document.activeElement !== $('cname')) $('cname').value = prof().cn || '';
  $('cdays').innerHTML = DAYS.map((n, i) => { const d = add(S.week, i), x = l.filter(s => s.date === d); return `<section class="cday ${d === T ? 'now' : ''}"><h3>${cap(n).slice(0, 3)}<b>${dt(d).getDate()}</b></h3><div>${x.map(s => `<button class="cs" data-pl="${esc(s.id)}"><b>${esc(s.title)}</b><span>${s.start === undefined ? 'Any time' : hm(s.start)}, ${dur(s.dur / 60)}</span><small>${esc(Blocks.summary(s.blocks))}</small></button>`).join('')}<button class="addc" data-new="${d}">+ Add workout</button></div></section>`; }).join('');
  $('csend').textContent = l.length ? `Send plan (${l.length} workout${l.length > 1 ? 's' : ''})` : 'Send plan'; $('ccopy').hidden = !!l.length || !last.length;
}
$('cdays').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.new) wizard('coach', { date: b.dataset.new }); else wizard('coach', { ...get(b.dataset.pl), id: b.dataset.pl }); };
$('cprev').onclick = () => { S.week = add(S.week, -7); render(); }; $('cnext').onclick = () => { S.week = add(S.week, 7); render(); };
$('cname').onchange = e => setProf({ cn: e.target.value.trim().slice(0, 40) });
$('ccopy').onclick = () => commit(planOf(add(S.week, -7)).map(({ id, u, ...s }) => [nid(), { ...s, date: add(s.date, 7) }]), 'Last week\'s workouts copied');
$('csend').onclick = async () => {
  const l = planOf(S.week); if (!l.length && !items('pl').length) return toast('Add at least one workout first.');
  if (!prof().ci) setProf({ ci: nid() }); const p = prof();
  const code = await encode({ v: 1, w: S.week, c: p.ci, n: p.cn || '', s: l.map(({ k, u, ...s }) => s) });
  MSG = { subject: 'Training plan', text: `Training plan, ${wkTitle(S.week)}\n${l.map(s => `\n${when(s)}\n${s.title}${s.notes ? '\n' + s.notes : ''}`).join('\n')}\n\nOpen this link to add it to your schedule:\n${HOME}#plan=${code}\n\niPhone app: copy this whole message, then Coach, Paste a plan.` };
  S.dlg = { kind: 'send', ctx: {} }; $('form').onchange = $('form').oninput = null; $('form').className = '';
  $('form').innerHTML = `<h2>Send the plan</h2><p>Changed something later? Send it again: the athlete's app updates the same workouts.</p><div class="msg">${esc(MSG.text)}</div>${sendBtns()}<div class="acts foot"><span class="end"><button type="button" data-a="x">Close</button></span></div>`;
  if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0;
};
const go = r => { setRole(r); S.week = monday(today()); S.day = today(); location.hash = r === 'coach' ? 'coach-mode' : 'schedule'; route(); scrollTo(0, 0); };
$('tocoach').onclick = () => go('coach'); $('toathlete').onclick = () => go('athlete');

// --- Bandeau : prochain entraînement
function hero() {
  const T = today(), evs = items('ev').filter(e => e.type === 'train'), wos = items('wo'); let n = null;
  for (let i = 0; i < 7 && !n; i++) { const d = add(T, i), b = blocks(d, evs, wos).find(b => b.e && !b.w && (i || b.t > nowMin())); if (b) n = { ...b, d, i }; }
  $('hero').innerHTML = n ? `<div><p>Next workout${n.e.by ? `, from ${esc(n.e.cn || 'your coach')}` : ''}</p><h1>${esc(n.e.title)}</h1><p class="hw">${n.i === 0 ? 'Today' : n.i === 1 ? 'Tomorrow' : fd(n.d, { weekday: 'long' })}, ${hm(n.s)}–${hm(n.t)}</p></div><button id="hgo">Open</button>` : '<div><p>Next 7 days</p><h1>No workout planned</h1></div><button data-act="plan">Plan one</button>';
  if (n) $('hgo').onclick = () => openDlg('see', { id: n.e.id, date: n.d });
}

// --- Navigation
const VIEWS = { schedule: week, add: () => {}, training, homework: tasks, coach: coachTab }, NAMES = { add: 'Add to my week', training: 'Training', homework: 'Homework and exams', coach: 'My coach', plan: 'Coach mode' };
function render() {
  if (drag?.on) return; const v = S.role === 'coach' ? 'plan' : S.view;
  for (const k of [...Object.keys(VIEWS), 'plan']) $('v-' + k).hidden = k !== v;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'schedule') hero(); else $('hero').innerHTML = `<div><h1>${NAMES[v]}</h1></div>`;
  v === 'plan' ? coachMode() : VIEWS[v]();
}
function route() {
  const h = location.hash.slice(1), was = S.view;
  if (h.startsWith('plan=')) { history.replaceState(null, '', '#schedule'); S.view = 'schedule'; render(); return void takePlan(h); }
  if (h === 'coach-mode') setRole('coach');
  S.view = Object.hasOwn(VIEWS, h) ? h : 'schedule'; render(); if (S.role === 'coach') return;
  if (was !== S.view) scrollTo(0, 0); if (S.view === 'schedule' && (was !== 'schedule' || !S.on)) { S.on = true; scrollTo8(S.day === today() ? Math.min(Math.max(420, nowMin() - 60), 960) : 480); }
}
addEventListener('hashchange', route); small.addEventListener('change', render);
$('prev').onclick = () => { S.week = add(S.week, -7); S.day = add(S.day, -7); render(); }; $('next').onclick = () => { S.week = add(S.week, 7); S.day = add(S.day, 7); render(); };
$('today').onclick = () => { S.week = monday(today()); S.day = today(); render(); scrollTo8(nowMin()); };
$('strip').onclick = e => { const b = e.target.closest('button'); if (b) { S.day = b.dataset.day; render(); } };
const ACT = { plan: () => wizard('plan'), log: () => wizard('log'), class: () => openDlg('ev', { date: S.day < today() ? today() : S.day }), task: () => openDlg('ta', {}), paste: pasteDlg };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](); });
setInterval(() => { tick(); askWeight(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); askWeight(); } });

// --- Installation et marche hors connexion
const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let ask = null;
if (!inst && location.protocol === 'https:') { $('ins').hidden = false; $('inshow').textContent = ios ? 'To install: open this page in Safari, tap Share, then Add to Home Screen. Do it before you enter your data.' : 'To install: open the browser menu, then choose Install app.'; }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('insb').hidden = false; $('inshow').hidden = true; });
$('insb').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('insb').hidden = true; };
addEventListener('appinstalled', () => $('ins').hidden = true);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

connect(); route(); askWeight();
}
