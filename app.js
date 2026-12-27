{
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const TYPES = { cours: 'Cours', rev: 'Révisions', train: 'Entraînement', recup: 'Récupération', perso: 'Perso' };
const SPORTS = { course: 'Course', velo: 'Vélo', natation: 'Natation', muscu: 'Force', crossfit: 'CrossFit', athx: 'ATHX', marche: 'Marche', autre: 'Autre' };
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], cap = s => s[0].toUpperCase() + s.slice(1);

// --- Dates : chaînes AAAA-MM-JJ locales, heures en minutes depuis minuit
const p2 = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dt = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return ymd(d); };
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dow = s => (dt(s).getDay() + 6) % 7, monday = s => add(s, -dow(s)), today = () => ymd(new Date());
const hm = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`, mins = s => { const [h, m] = (s || '').split(':'); return h === '' || m === undefined ? NaN : h * 60 + +m; };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const fd = (s, o) => dt(s).toLocaleDateString('fr-FR', o), long = s => fd(s, { weekday: 'long', day: 'numeric', month: 'long' });
const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + p2(m % 60) : ''}`; };
const nf = (n, d = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });

const S = { view: 'semaine', week: monday(today()), day: today(), metric: 'h', sport: '', dlg: null };

// --- Stockage : tout reste dans ce navigateur, sur cet appareil. u = date de modification, dead = suppressions (pour fusionner deux appareils)
const KEY = 'semaine-athlete-v2', base = new Map(); let dead = {};
function restore(raw) {
  base.clear(); dead = {}; if (!raw) return;
  const d = JSON.parse(raw); for (const [i, v] of d.items) base.set(i, v); dead = d.dead || {};
}
const dump = () => JSON.stringify({ app: 'semaine-athlete', items: [...base], dead });
const prof = () => get('profil') || { k: 'set', div: 'athx', sex: 'h', fmt: 'solo' };
const setProf = o => { save([['profil', { ...prof(), ...o }]]); render(); };
const items = k => [...base].filter(([, v]) => v.k === k).map(([id, v]) => ({ ...v, id }));
const get = id => base.get(id) || null;
const note = t => { $('status').textContent = t; $('status').hidden = !t; };
// Enregistre d'un bloc ; en cas d'échec, rien n'est modifié
function save(ch) {
  const old = [new Map(base), { ...dead }], u = Date.now();
  for (const [id, doc] of ch) if (doc) { base.set(id, { ...doc, u }); delete dead[id]; } else { base.delete(id); dead[id] = u; }
  try { localStorage.setItem(KEY, dump()); return true; }
  catch { base.clear(); old[0].forEach((v, k) => base.set(k, v)); dead = old[1]; toast("Rien n'a été enregistré : l'espace de stockage est plein ou bloqué. Enregistre une sauvegarde."); return false; }
}
function commit(ch, msg) { // ch : [[id, doc|null]]
  const prev = ch.map(([id]) => [id, get(id)]), ok = save(ch); render();
  if (ok) toast(msg, () => commit(prev, 'Annulé'));
}
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const strip = ({ id, ...o }) => o;
let tt;
function toast(msg, undo) {
  const t = $('toast'); t.textContent = ''; const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Annuler'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, undo ? 9000 : 6000);
}
function connect() {
  try { restore(localStorage.getItem(KEY)); }
  catch { try { localStorage.setItem(KEY + '-illisible', localStorage.getItem(KEY)); } catch {} note("Les données de cet appareil n'ont pas pu être lues. Charge ta dernière sauvegarde en bas de page."); }
  navigator.storage?.persist?.().catch(() => {});
  render();
}
addEventListener('storage', e => { if (e.key === KEY) { try { restore(e.newValue); render(); } catch {} } });

// --- Sauvegarde : un fichier, à garder ou à charger sur l'autre appareil
$('bk').onclick = async () => {
  const f = new File([dump()], `semaine-athlete-${today()}.json`, { type: 'application/json' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Sauvegarde créée dans tes téléchargements');
};
$('rsf').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = JSON.parse(await f.text()); if (d.app !== 'semaine-athlete' || !Array.isArray(d.items)) throw 0; } catch { return toast("Ce fichier n'est pas une sauvegarde de l'appli."); }
  const old = [localStorage.getItem(KEY), new Map(base), { ...dead }]; let n = 0;
  const age = id => Math.max(base.get(id)?.u || 0, dead[id] || 0);
  for (const [id, v] of d.items) if (v && KINDS.includes(v.k) && (v.u || 0) > age(id)) { base.set(id, v); delete dead[id]; n++; }
  for (const [id, u] of Object.entries(d.dead || {})) if (u > age(id)) { base.delete(id); dead[id] = u; n++; }
  if (!n) return toast('Cet appareil est déjà à jour.');
  try { localStorage.setItem(KEY, dump()); } catch { restore(old[0]); return toast("La sauvegarde n'a pas pu être chargée : l'espace de stockage est plein."); }
  render(); toast(`${n} élément${n > 1 ? 's' : ''} mis à jour`);
};
const KINDS = ['ev', 'wo', 'ta', 'set'];

// --- Calendrier
const occurs = (e, d) => { const n = diff(e.date, d); return n === 0 ? !e.skip?.includes(d) : !!e.rep && n > 0 && n % (7 * e.rep) === 0 && !(e.until && d > e.until) && !e.skip?.includes(d); };
function blocks(d, evs, wos) {
  const out = evs.filter(e => occurs(e, d)).map(e => ({ e, s: e.start, t: e.end }));
  for (const w of wos.filter(w => w.date === d)) {
    const b = out.filter(b => b.e?.type === 'train' && !b.w && Math.abs(b.s - w.start) <= 90).sort((a, b) => Math.abs(a.s - w.start) - Math.abs(b.s - w.start))[0];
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
  $('wtitle').textContent = `${fd(a, a.slice(0, 7) === z.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${fd(z, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const tot = {}; for (const d of days) for (const e of evs) if (occurs(e, d)) tot[e.type] = (tot[e.type] || 0) + e.end - e.start;
  $('sum').innerHTML = Object.entries(TYPES).map(([k, l]) => `<span><i class="${k}"></i>${l} <b>${dur(tot[k] || 0).replace(/^0 min$/, '0 h')}</b></span>`).join('');
  $('strip').innerHTML = days.map((d, i) => `<button data-day="${d}" class="${d === T ? 't' : ''}" aria-pressed="${d === S.day}" aria-label="${long(d)}">${DAYS[i].slice(0, 3)}<b>${dt(d).getDate()}</b></button>`).join('');
  const show = small.matches ? [S.day] : days; $('cal').style.setProperty('--n', show.length);
  $('heads').innerHTML = '<div></div>' + show.map(d => `<div class="hd ${d === T ? 'now' : ''}">${cap(small.matches ? DAYS[dow(d)] : DAYS[dow(d)].slice(0, 3))}<b>${dt(d).getDate()}</b>${tas.filter(t => t.date === d).map(t => `<button class="due" data-ta="${esc(t.id)}">${t.exam ? 'Examen' : 'À rendre'} : ${esc(t.title)}</button>`).join('')}</div>`).join('');
  $('grid').innerHTML = `<div class="hrs">${Array.from({ length: 24 }, (_, h) => `<span>${h} h</span>`).join('')}</div>` + show.map(d => `<div class="col ${d === T ? 'now' : ''}" data-d="${d}">${blocks(d, evs, wos).map(b => {
    const { e, w } = b, H = 52, h = (b.t - b.s) / 60 * H, s = h < 34;
    const st = `top:${b.s / 60 * H}px;height:${Math.max(18, h - 1)}px;left:calc(${100 * b.c / b.n}% + 2px);width:calc(${100 / b.n}% - 4px)`;
    const name = e ? e.title : w.title || SPORTS[w.sport], sub = w ? `Fait : ${wline(w)}` : `${hm(b.s)} à ${hm(b.t)}`;
    return `<button class="ev ${e ? esc(e.type) : 'lone'} ${s ? 's' : ''}" style="${st}" ${e ? `data-ev="${esc(e.id)}"` : `data-wo="${esc(w.id)}"`} title="${esc(name)}, ${hm(b.s)} à ${hm(Math.round(b.t))}"><b>${esc(name)}</b><span>${esc(sub)}</span>${e?.place && !s ? `<span>${esc(e.place)}</span>` : ''}${e ? '<i class="grip"></i>' : ''}</button>`;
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
  Object.assign(drag.g.style, { top: drag.s / 60 * 52 + 'px', height: (drag.t - drag.s) / 60 * 52 + 'px' }); drag.g.textContent = `${hm(drag.s)} à ${hm(drag.t)}`; drag.col.append(drag.g);
});
addEventListener('pointerup', () => {
  const d = drag; drag = null; if (!d?.on) return;
  document.body.style.userSelect = ''; d.g.remove(); eat = true; setTimeout(() => eat = false, 0);
  if (d.mode === 'new') return openDlg('ev', { date: d.col.dataset.d, start: d.s, end: d.t });
  const to = { date: d.col.dataset.d, start: d.s, end: d.t };
  commit(change(d.id, d.from, to, false), d.e.rep ? 'Modifié pour cette semaine seulement' : 'Créneau modifié');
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
  if (b?.dataset.ev) openDlg('ev', { id: b.dataset.ev, date: col.dataset.d });
  else if (b?.dataset.wo) openDlg('wo', { id: b.dataset.wo });
  else if (b?.dataset.ta) openDlg('ta', { id: b.dataset.ta });
  else if (col) { const s = Math.min(1380, Math.floor(yMin(col, ev.clientY) / 30) * 30); openDlg('ev', { date: col.dataset.d, start: s, end: s + 60 }); }
});

// --- Ajout en une phrase
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function parse(txt) {
  let s = txt.normalize('NFC').replace(/[’]/g, "'"), rep = false; const dates = new Set();
  const cut = (re, f) => { s = s.replace(re, (...a) => { f?.(...a); return ' '; }); };
  cut(/(^|\s)(tous les jours|chaque jour)(?=\s|$)/gi, () => { rep = true; DAYS.forEach((_, i) => dates.add(add(S.week, i))); });
  cut(/(^|\s)(chaque semaine|tous les|toutes les semaines|chaque)(?=\s|$)/gi, () => rep = true);
  cut(/(^|\s)aujourd'hui(?=\s|,|$)/gi, () => dates.add(today())); cut(/(^|\s)demain(?=\s|,|$)/gi, () => dates.add(add(today(), 1)));
  cut(/(^|\s)(\d{1,2})\/(\d{1,2})(?=\s|,|$)/g, (m, _, d, mo) => { const n = new Date(); let x = new Date(n.getFullYear(), mo - 1, +d); if (diff(ymd(x), today()) > 60) x = new Date(n.getFullYear() + 1, mo - 1, +d); dates.add(ymd(x)); });
  cut(/(^|[\s,])(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|lun|mar|mer|jeu|ven|sam|dim)s?\.?(?=[\s,]|$)/gi, (m, _, d) => dates.add(add(S.week, DAYS.findIndex(x => x.startsWith(d.toLowerCase())))));
  let a = null, z = null;
  cut(/(^|\s)(?:de\s+)?(\d{1,2})\s*(?:(?:h|:)\s*(\d{2})?)?\s*(?:-|–|à|a)\s*(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?=\s|,|$)/i, (m, _, h, i, k, l) => { a = h * 60 + +(i || 0); z = k * 60 + +(l || 0); });
  if (a === null) cut(/(^|\s)(?:à\s+|a\s+)?(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?=\s|,|$)/i, (m, _, h, i) => { a = h * 60 + +(i || 0); z = a + 60; });
  if (z === 0) z = 1440;
  const title = s.replace(/[,\s]+/g, ' ').replace(/^ ?(et|le|les|de|:|-) /i, '').trim();
  const f = flat(title).toLowerCase(), has = r => new RegExp(`\\b(${r})`).test(f);
  const type = has('cours\\b|td\\b|tp\\b|cm\\b|amphi') ? 'cours' : has('revis|devoir|biblio|bu\\b|dm\\b|memoire|fiches|etud') ? 'rev' : has('footing|course|run|muscu|natation|piscine|velo|entrain|seance|fraction|sortie|piste|match|gym|renfo|stade|vma|trail|sport|foot|basket|tennis|rugby|hand|judo|athle|athx|crossfit|wod|metcon|force|squat|deadlift|ski|rameur|compet') ? 'train'
    : has('kine|sieste|etirement|recup|sommeil|dormir|dodo|yoga|massage|mobilite') ? 'recup' : has('repas|diner|dejeuner|dej|petit|job|travail|rdv|anniv|menage|famille|amis|soiree|trajet|bus|train') ? 'perso' : 'cours';
  return { dates: dates.size ? [...dates].sort() : [small.matches ? S.day : today() >= S.week && today() <= add(S.week, 6) ? today() : S.week], a, z, title: cap(title || TYPES[type]), type, rep, ok: a !== null && a < 1440 && z > a && z <= 1440 };
}
function preview() {
  const v = $('q').value.trim(); if (!v) return $('qprev').textContent = '';
  const r = parse(v);
  $('qprev').textContent = r.a === null ? "Ajoute une heure, par exemple 14h-16h." : !r.ok ? "L'heure de fin doit être après l'heure de début." :
    `${r.dates.map(d => cap(fd(d, { weekday: 'long', day: 'numeric', month: 'short' }))).join(', ')}, ${hm(r.a)} à ${hm(r.z)} : ${r.title} (${TYPES[r.type]}${r.rep || $('qrep').checked ? ', chaque semaine' : ''})`;
}
$('q').oninput = preview;
try { $('qrep').checked = localStorage.getItem('sa-rep') === '1'; } catch {}
$('qrep').onchange = () => { try { localStorage.setItem('sa-rep', $('qrep').checked ? '1' : '0'); } catch {} preview(); };
$('quick').onsubmit = ev => {
  ev.preventDefault(); const r = parse($('q').value.trim()); if (!$('q').value.trim() || !r.ok) { $('q').focus(); return $('q').value.trim() ? preview() : $('qprev').textContent = 'Écris un jour, une heure et un titre.'; }
  const rep = r.rep || $('qrep').checked ? 1 : 0;
  S.week = monday(r.dates[0]); S.day = r.dates[0]; $('q').value = ''; $('qprev').textContent = '';
  commit(r.dates.map(date => [nid(), { k: 'ev', title: r.title, type: r.type, date, start: r.a, end: r.z, rep, skip: [] }]), r.dates.length > 1 ? `${r.dates.length} créneaux ajoutés` : 'Créneau ajouté');
  scrollTo8(r.a);
};
const scrollTo8 = m => $('cal').scrollTop = Math.max(0, m / 60 * 52 - 60);

// --- Fenêtres de saisie
const F = (n, l, w, html) => `<label class="f ${w}">${l}${html.replace(/^<(\w+)/, `<$1 id="f-${n}" name="${n}"`)}</label>`;
const inp = (type, v, x = '') => `<input type="${type}" value="${esc(v ?? '')}" ${x}>`;
const sel = (o, v) => `<select>${Object.entries(o).map(([k, l]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const hmv = m => m === 1440 ? '00:00' : hm(m);
const AX = { force: 'Force', endurance: 'Endurance', metcon: 'MetCon X' };
function openDlg(kind, ctx, vals, blocks) {
  const o = ctx.id ? get(ctx.id) : null; if (ctx.id && !o) return;
  if (kind === 'wo' && o?.ax) kind = 'ax';
  S.dlg = { kind, ctx }; let h = '', acts = '';
  if (kind === 'ev') {
    const e = { type: 'cours', start: 480, end: 540, title: '', rep: 0, ...o, ...ctx };
    h = `<h2>${o ? 'Modifier le créneau' : 'Nouveau créneau'}</h2>${F('title', 'Titre', '', inp('text', e.title, 'placeholder="Maths, footing, kiné"'))}
    <fieldset><legend>Type</legend>${Object.entries(TYPES).map(([k, l]) => `<label class="pill"><input type="radio" name="type" value="${k}" ${e.type === k ? 'checked' : ''}><i class="${k}"></i>${l}</label>`).join('')}</fieldset>
    ${F('date', 'Jour', 'w2', inp('date', e.date))}${F('start', 'Début', 'w2', inp('time', hm(e.start), 'step="300"'))}${F('end', 'Fin', 'w2', inp('time', hmv(e.end), 'step="300"'))}
    ${F('rep', 'Répétition', 'w3', sel({ 0: 'Une seule fois', 1: 'Chaque semaine', 2: 'Toutes les 2 semaines' }, e.rep))}${F('until', "Jusqu'au (facultatif)", 'w3', inp('date', e.until))}
    ${F('place', 'Lieu', '', inp('text', e.place))}${F('notes', 'Notes', '', `<textarea rows="2">${esc(e.notes)}</textarea>`)}
    <div id="plan"><p class="lg">Contenu de la séance</p>${Blocks.editor(e.blocks, prof())}</div>
    ${o?.rep ? `<fieldset><legend>Appliquer à</legend><label class="pill"><input type="radio" name="scope" value="one" checked>Cette semaine seulement</label><label class="pill"><input type="radio" name="scope" value="all">Toute la série</label></fieldset>` : ''}`;
    if (o?.type === 'train') acts = '<button type="button" data-a="log">Noter la séance faite</button>';
  } else if (kind === 'wo') {
    const w = { sport: 'course', date: today(), start: Math.max(0, snap(nowMin() - 60)), dur: 3600, ...ctx.pre, ...o };
    h = `<h2>${o ? 'Modifier la séance' : 'Noter une séance'}</h2>${F('title', 'Titre (facultatif)', 'w3', inp('text', w.title, 'placeholder="Fractionné 10 x 400"'))}${F('sport', 'Sport', 'w3', sel(SPORTS, w.sport))}
    ${F('date', 'Jour', 'w3', inp('date', w.date))}${F('start', 'Début', 'w3', inp('time', hm(w.start)))}
    ${F('h', 'Heures', 'w2', inp('number', Math.floor(w.dur / 3600), 'min="0" inputmode="numeric"'))}${F('m', 'Minutes', 'w2', inp('number', Math.floor(w.dur / 60) % 60, 'min="0" max="59" inputmode="numeric"'))}${F('km', 'Distance (km)', 'w2', inp('text', w.dist ? String(w.dist / 1000).replace('.', ',') : '', 'inputmode="decimal"'))}
    ${F('hr', 'FC moyenne', 'w2', inp('number', w.hr, 'inputmode="numeric"'))}${F('hrmax', 'FC max', 'w2', inp('number', w.hrmax, 'inputmode="numeric"'))}${F('elev', 'Dénivelé (m)', 'w2', inp('number', w.elev, 'inputmode="numeric"'))}
    ${F('rpe', 'Effort ressenti', 'w3', sel({ '': 'Non noté', 1: '1, très facile', 2: '2, facile', 3: '3, modéré', 4: '4, un peu dur', 5: '5, dur', 6: '6', 7: '7, très dur', 8: '8', 9: '9', 10: '10, maximal' }, w.rpe ?? ''))}${F('kcal', 'Calories', 'w3', inp('number', w.kcal, 'inputmode="numeric"'))}
    <div><p class="lg">Contenu de la séance</p>${Blocks.editor(w.blocks, prof())}</div>
    ${F('notes', 'Sensations, notes', '', `<textarea rows="2">${esc(w.notes)}</textarea>`)}`;
  } else if (kind === 'ax') {
    const w = { ax: ctx.ax, date: today(), start: Math.max(0, snap(nowMin() - 60)), ...o }, r = w.r || {}, T = v => v ? Blocks.mmss(v) : '';
    h = `<h2>Résultat ${AX[w.ax]}</h2>${F('date', 'Jour', 'w3', inp('date', w.date))}${F('start', 'Début', 'w3', inp('time', hm(w.start)))}` + (w.ax === 'force' ? F('s2oh', 'Shoulder to overhead, 1RM (kg)', 'w3', inp('text', r.s2oh, 'inputmode="decimal"')) + F('sq', 'Back squat, 2RM (kg)', 'w3', inp('text', r.sq, 'inputmode="decimal"')) + F('d1', 'Deadlift 3RM, passage 1 (kg)', 'w3', inp('text', r.d1, 'inputmode="decimal"')) + F('d2', 'Deadlift 3RM, passage 2 (kg)', 'w3', inp('text', r.d2, 'inputmode="decimal"'))
      : w.ax === 'endurance' ? F('run', `Temps sur ${nf((r.dist || Blocks.athx(prof()).run) / 1000)} km`, 'w3', inp('text', T(r.run), 'placeholder="12:30"')) + F('ski', 'Distance SkiErg (m)', 'w3', inp('number', r.ski, 'inputmode="numeric"'))
      : F('time', 'Temps final', 'w3', inp('text', T(r.time), 'placeholder="18:45"')) + F('split', 'Repère, si tu as été arrêté à 25 min', 'w3', inp('text', r.split, 'placeholder="12 burpees"')))
      + F('hr', 'FC moyenne', 'w3', inp('number', w.hr, 'inputmode="numeric"')) + F('rpe', 'Effort ressenti (1 à 10)', 'w3', inp('number', w.rpe, 'min="1" max="10" inputmode="numeric"')) + F('notes', 'Notes', '', `<textarea rows="2">${esc(w.notes)}</textarea>`);
  } else {
    const t = { title: '', date: add(today(), 7), ...o };
    h = `<h2>${o ? 'Modifier' : 'Ajouter un devoir ou un examen'}</h2>${F('title', 'Titre', '', inp('text', t.title, 'placeholder="Partiel de biomécanique"'))}
    ${F('subject', 'Matière', 'w2', inp('text', t.subject))}${F('exam', 'Type', 'w2', sel({ 0: 'Devoir', 1: 'Examen' }, t.exam ? 1 : 0))}${F('date', 'Échéance', 'w2', inp('date', t.date))}`;
  }
  $('form').innerHTML = `${h}<p class="err" id="ferr" role="alert" hidden></p><div class="acts">${o ? '<button type="button" class="del" data-a="del">Supprimer</button>' : ''}${acts}<span class="end"><button type="button" data-a="x">Fermer</button><button class="pri">Enregistrer</button></span></div>`;
  if (vals) for (const [k, v] of vals) { const f = $('form').elements[k]; if (f) f.value = v; }
  if (blocks && $('blocks')) $('blocks').outerHTML = Blocks.editor(blocks, prof());
  if ($('blocks')) Blocks.wire($('blocks'), prof());
  if ($('plan')) { const t = () => $('plan').hidden = $('form').elements.type.value !== 'train'; $('form').onchange = t; t(); } else $('form').onchange = null;
  if (!$('dlg').open) $('dlg').showModal();
  $('dlg').scrollTop = 0; if (!o) $('form').querySelector('input').focus();
}
$('dlg').onclose = () => { if (!$('dlg').open) S.dlg = null; };
$('dlg').addEventListener('mousedown', e => { if (e.target === $('dlg')) $('dlg').close(); });
const fail = t => { $('ferr').textContent = t; $('ferr').hidden = false; $('ferr').scrollIntoView({ block: 'nearest' }); };
$('form').onclick = ev => {
  const a = ev.target.dataset.a; if (!a) return; const { kind, ctx } = S.dlg, o = ctx.id && get(ctx.id);
  if (a === 'x') return $('dlg').close();
  if (a === 'log') { $('dlg').close(); const e = o; return openDlg('wo', { pre: { title: e.title, date: ctx.date, start: e.start, dur: (e.end - e.start) * 60, sport: guess(e.title, e.blocks), blocks: e.blocks } }); }
  if (a === 'del') {
    const one = kind === 'ev' && o.rep && $('form').elements.scope.value === 'one'; $('dlg').close();
    commit([[ctx.id, one ? { ...o, skip: [...(o.skip || []), ctx.date] } : null]], one ? 'Supprimé pour cette semaine' : 'Supprimé');
  }
};
const guess = (t, b) => { t = flat(t || '').toLowerCase(); return /athx/.test(t) ? 'athx' : /crossfit|wod|metcon/.test(t) ? 'crossfit' : /natation|piscine/.test(t) ? 'natation' : /velo|vtt/.test(t) ? 'velo' : /muscu|renfo|gym|force|squat|deadlift/.test(t) ? 'muscu' : /footing|course|run|fraction|vma|trail|piste|sortie/.test(t) ? 'course' : { run: 'course', force: 'muscu', wod: 'crossfit' }[b?.[0]?.t] || 'autre'; };
$('form').onsubmit = ev => {
  ev.preventDefault(); const { kind, ctx } = S.dlg, v = Object.fromEntries(new FormData($('form'))), o = ctx.id ? get(ctx.id) : null, n = s => { const x = parseFloat(String(s).replace(',', '.')); return x > 0 ? x : undefined; };
  const pack = x => Object.fromEntries(Object.entries(x).filter(([, y]) => y !== undefined && y !== ''));
  if (!v.date) return fail('Choisis un jour.');
  let ch, msg = 'Enregistré';
  if (kind === 'ev') {
    const s = mins(v.start), e = v.end === '00:00' ? 1440 : mins(v.end);
    if (isNaN(s) || isNaN(e)) return fail("Indique l'heure de début et l'heure de fin."); if (e <= s) return fail("L'heure de fin doit être après l'heure de début.");
    if (+v.rep && v.until && v.until < v.date) return fail('La date de fin de répétition est avant le premier créneau.');
    const to = { k: 'ev', title: v.title.trim() || TYPES[v.type], type: v.type, date: v.date, start: s, end: e, place: v.place.trim(), notes: v.notes.trim(), rep: +v.rep, until: +v.rep ? v.until : '', blocks: v.type === 'train' ? Blocks.read($('blocks')) : [] };
    ch = o ? change(ctx.id, ctx.date, to, v.scope !== 'one') : [[nid(), { ...to, skip: [] }]]; S.week = monday(v.date); S.day = v.date;
  } else if (kind === 'ax') {
    const ax = o?.ax || ctx.ax, T = Blocks.sec, st = mins(v.start); let r, dur; if (isNaN(st)) return fail("Indique l'heure de début.");
    if (ax === 'force') { r = { s2oh: n(v.s2oh), sq: n(v.sq), d1: n(v.d1), d2: n(v.d2) }; dur = 900; if (!r.s2oh && !r.sq && !r.d1 && !r.d2) return fail('Indique au moins une charge.'); }
    else if (ax === 'endurance') { r = { run: T(v.run), ski: n(v.ski), dist: o?.r?.dist || Blocks.athx(prof()).run }; dur = 1440; if (!r.run && !r.ski) return fail('Indique ton temps de course ou ta distance au SkiErg.'); }
    else { r = { time: T(v.time), split: v.split.trim() }; dur = r.time || 1500; if (!r.time && !r.split) return fail('Indique ton temps ou ton repère.'); if (r.time > 1500) return fail('Le temps limite est de 25 minutes. Utilise le repère si tu as été arrêté.'); }
    const { div, sex, fmt } = prof();
    ch = [[ctx.id || nid(), pack({ cat: { div, sex, fmt }, ...o, k: 'wo', ax, r: pack(r), sport: 'athx', title: 'ATHX ' + AX[ax], date: v.date, start: st, dur: o?.src ? o.dur : dur, dist: ax === 'endurance' ? r.dist : o?.dist, hr: n(v.hr), rpe: n(v.rpe), notes: v.notes.trim() })]];
  } else if (kind === 'wo') {
    const bl = Blocks.read($('blocks'));
    const d = (n(v.h) || 0) * 3600 + (n(v.m) || 0) * 60; if (!d) return fail('Indique la durée de la séance.'); if (isNaN(mins(v.start))) return fail("Indique l'heure de début.");
    const same = o && Math.floor(o.dur / 60) === d / 60 ? o.dur : d;
    ch = [[ctx.id || nid(), pack({ k: 'wo', src: o?.src, title: v.title.trim(), sport: v.sport, date: v.date, start: mins(v.start), dur: same, dist: n(v.km) ? Math.round(n(v.km) * 1000) : v.km === '' && !o?.dist ? Blocks.dist(bl) || undefined : undefined, blocks: bl.length ? bl : undefined, hr: n(v.hr), hrmax: n(v.hrmax), elev: n(v.elev), kcal: n(v.kcal), rpe: n(v.rpe), notes: v.notes.trim() })]];
  } else { if (!v.title.trim()) return fail('Donne un titre.'); ch = [[ctx.id || nid(), { k: 'ta', title: v.title.trim(), subject: v.subject.trim(), exam: v.exam === '1', date: v.date, done: !!o?.done }]]; }
  $('dlg').close(); commit(ch, msg);
};

// --- Entraînements
const load = w => w.rpe ? w.rpe * w.dur / 60 : 0;
const pace = w => w.ax ? (w.r.run ? Blocks.mmss(w.r.run / w.r.dist * 1000) + ' /km' : '') : !w.dist || w.blocks?.some(b => b.t !== 'run') || (w.blocks && !w.src) ? '' : w.sport === 'velo' ? nf(w.dist / w.dur * 3.6) + ' km/h' : (() => { const u = w.sport === 'natation' ? 100 : 1000, s = Math.round(w.dur / w.dist * u); return `${Math.floor(s / 60)}:${p2(s % 60)} /${u === 100 ? '100 m' : 'km'}`; })();
function training() {
  const wos = items('wo').sort((a, b) => (b.date + p2(b.start / 60 | 0) + p2(b.start % 60)).localeCompare(a.date + p2(a.start / 60 | 0) + p2(a.start % 60))), W = monday(today());
  const sumw = w => { const l = wos.filter(x => monday(x.date) === w); return { n: l.length, h: l.reduce((a, x) => a + x.dur, 0) / 3600, km: l.reduce((a, x) => a + (x.dist || 0), 0) / 1000, load: l.reduce((a, x) => a + load(x), 0) }; };
  const c = sumw(W), p = sumw(add(W, -7));
  $('stats').innerHTML = [['Séances', c.n, p.n], ['Temps', dur(c.h * 60).replace(/^0 min$/, '0 h'), dur(p.h * 60).replace(/^0 min$/, '0 h')], ['Distance', nf(c.km) + ' km', nf(p.km) + ' km'], ['Charge (min × effort)', c.load ? nf(c.load, 0) : '–', p.load ? nf(p.load, 0) : 'non notée']].map(([l, a, b]) => `<div><small>${l}</small><b>${a}</b><small>${b} la semaine passée</small></div>`).join('');
  const M = { h: ['Heures par semaine', 1], km: ['Kilomètres par semaine', 0], load: ['Charge par semaine', 0] }[S.metric], ws = Array.from({ length: 8 }, (_, i) => add(W, -7 * (7 - i))), vs = ws.map(w => sumw(w)[S.metric]), mx = Math.max(...vs) || 1;
  $('ctitle').textContent = M[0]; $('metric').value = S.metric;
  $('chart').innerHTML = `<div class="bars" role="img" aria-label="${M[0]} : ${ws.map((w, i) => `${fd(w, { day: 'numeric', month: 'short' })} ${nf(vs[i], M[1])}`).join(', ')}">${vs.map((v, i) => `<div title="Semaine du ${fd(ws[i], { day: 'numeric', month: 'long' })} : ${nf(v, M[1])}">${v ? nf(v, M[1]) : ''}<i style="height:${v / mx * 85}%"></i></div>`).join('')}</div><div class="xl">${ws.map(w => `<span>${fd(w, { day: '2-digit', month: '2-digit' })}</span>`).join('')}</div>`;
  $('fsport').innerHTML = `<option value="">Tous les sports</option>` + Object.entries(SPORTS).map(([k, l]) => `<option value="${k}" ${S.sport === k ? 'selected' : ''}>${l}</option>`).join('');
  paces(); prs(wos);
  const l = wos.filter(w => !S.sport || w.sport === S.sport), lim = S.more || 60;
  $('log').innerHTML = l.length ? l.slice(0, lim).map(w => `<button class="row wo" data-wo="${esc(w.id)}"><span>${fd(w.date, { weekday: 'short', day: 'numeric', month: 'short' })}${w.date.slice(0, 4) !== today().slice(0, 4) ? `<small>${w.date.slice(0, 4)}</small>` : ''}</span><span><b>${esc(w.title || SPORTS[w.sport])}</b><small>${SPORTS[w.sport] || ''}${w.ax ? ', ' + esc(axScore(w)) : ''}${w.blocks?.length ? ', ' + esc(Blocks.summary(w.blocks)) : ''}${w.notes ? ', ' + esc(w.notes) : ''}</small></span><span>${dur(w.dur / 60)}</span><span>${w.dist ? nf(w.dist / 1000, 2) + ' km' : ''}</span><span class="x">${pace(w)}</span><span class="x">${w.hr ? nf(w.hr, 0) + ' bpm' : ''}</span><span class="x">${w.rpe ? `Effort ${nf(w.rpe, 0)}` : ''}</span></button>`).join('') + (l.length > lim ? '<p class="bar"><button data-more>Afficher plus de séances</button></p>' : '')
    : `<div class="empty"><h3>Aucune séance ${S.sport ? 'pour ce sport' : 'pour le moment'}</h3><p>Note ta première séance, ou importe des fichiers de ta montre.</p></div>`;
}
$('metric').onchange = e => { S.metric = e.target.value; training(); };
$('fsport').onchange = e => { S.sport = e.target.value; training(); };
$('log').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('more' in b.dataset) { S.more = (S.more || 60) + 100; training(); } else openDlg('wo', { id: b.dataset.wo }); };
// Allures d'après la VMA, records d'après les séries notées
const ZONES = [['Footing', .65, .75], ['Seuil', .83, .88], ['Allure 3 km (ATHX)', .92, .97], ['VMA', 1, 1.05]];
function paces() {
  const v = prof().vma, T = Blocks.mmss, k = (z, d) => T(3600 / (v * z) * d);
  if (!$('vma')) { $('paces').innerHTML = `<div class="vma"><label class="f">VMA (km/h)<input id="vma" inputmode="decimal" placeholder="16,5"></label><label class="f">ou distance en 6 min (m)<input id="six" inputmode="numeric" placeholder="1650"></label></div><div id="ztab"></div>`;
    $('vma').onchange = e => setProf({ vma: Blocks.num(e.target.value) || '' }); $('six').onchange = e => { const d = Blocks.num(e.target.value); if (d) { e.target.value = ''; $('vma').value = ''; setProf({ vma: Math.round(d / 10) / 10 }); } }; }
  if (document.activeElement !== $('vma')) $('vma').value = v ? String(v).replace('.', ',') : '';
  $('ztab').innerHTML = v ? `<table><thead><tr><th>Zone</th><th>Au km</th><th>Au 400 m</th></tr></thead><tbody>${ZONES.map(([l, a, b]) => `<tr><th>${l}</th><td>${k(b, 1)} à ${k(a, 1)}</td><td>${k(b, .4)} à ${k(a, .4)}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Entre ta VMA pour obtenir tes allures. Le test en 6 minutes la donne directement.</p>';
}
const lifts = w => [...(w.blocks || []).filter(b => b.t === 'force').flatMap(b => b.rows), ...(w.ax === 'force' ? [{ x: 'Shoulder to overhead', reps: 1, kg: w.r.s2oh }, { x: 'Back squat', reps: 2, kg: w.r.sq }, { x: 'Deadlift', reps: 3, kg: Math.max(w.r.d1 || 0, w.r.d2 || 0) }] : [])];
function prs(wos) {
  const m = new Map();
  for (const w of wos) for (const s of lifts(w)) if (s.kg && s.reps && s.reps <= 10) { const e = Blocks.rm(s.kg, s.reps), key = s.x.toLowerCase(); if (!(m.get(key)?.e >= e)) m.set(key, { e, s, d: w.date }); }
  const l = [...m.values()].sort((a, b) => b.e - a.e);
  $('prs').innerHTML = l.length ? `<table><thead><tr><th>Exercice</th><th>Meilleure série</th><th>1RM estimé</th><th>80 %</th></tr></thead><tbody>${l.map(r => `<tr><th>${esc(r.s.x)}</th><td>${r.s.reps} x ${nf(r.s.kg)} kg</td><td><b>${nf(r.e, 0)} kg</b></td><td>${nf(r.e * .8, 0)} kg</td></tr>`).join('')}</tbody></table>` : '<p class="hint">Note une séance de force avec les charges : tes records et ton 1RM estimé apparaîtront ici.</p>';
}

// --- ATHX 2027
const avgDl = r => { const d = [r.d1, r.d2].filter(Boolean); return r.d1 && r.d2 ? (r.d1 + r.d2) / 2 : d.length ? d[0] / 2 : 0; }; // un passage manqué compte zéro
const axVal = w => w.ax === 'force' ? (w.r.s2oh || 0) + (w.r.sq || 0) + avgDl(w.r) : w.ax === 'endurance' ? w.r.ski || 0 : w.r.time ? -w.r.time : -1e6;
const axScore = w => w.ax === 'force' ? nf(axVal(w)) + ' kg' : w.ax === 'endurance' ? [w.r.ski && nf(w.r.ski, 0) + ' m au ski', w.r.run && `${nf(w.r.dist / 1000)} km en ${Blocks.mmss(w.r.run)}`].filter(Boolean).join(', ') : w.r.time ? Blocks.mmss(w.r.time) : 'Arrêté : ' + w.r.split;
function athx() {
  if ($('ax').contains(document.activeElement) && document.activeElement.type === 'date') return;
  const p = prof(), a = Blocks.athx(p), R = items('wo').filter(w => w.ax).sort((x, y) => y.date.localeCompare(x.date) || y.start - x.start), n = p.comp ? diff(today(), p.comp) : null;
  const opt = (id, l, o) => `<label class="f">${l}<select data-p="${id}" id="p-${id}">${Object.entries(o).map(([k, t]) => `<option value="${k}" ${p[id] === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const D = { force: { rule: '15 min. Score : somme des trois charges.', li: ['0 à 5 min : shoulder to overhead, 1RM', '5 à 10 min : back squat, 2RM', `10 à ${a.duo ? 20 : 15} min : deadlift, 3RM, deux passages d'une minute, moyenne des deux`] },
    endurance: { rule: '24 min. Score : distance au SkiErg.', li: [`${nf(a.run / 1000)} km de course, soit ${a.run / 300} tours de 300 m`, 'SkiErg : distance maximale dans le temps restant'] },
    metcon: { rule: `25 min maximum. Score : temps final.${a.mixed ? ' ' + a.mixed + '.' : ''}`, li: a.metcon[0].rows.map(r => Blocks.text('wod', r)) } };
  if (a.duo) D.force.rule = '20 min. Score : somme des charges des deux athlètes. Note ici les tiennes.';
  $('ax').innerHTML = `<div class="bar"><h2>${n === null ? 'ATHX 2027' : n > 0 ? `ATHX dans ${n} jour${n > 1 ? 's' : ''}` : n === 0 ? "ATHX, c'est aujourd'hui" : 'ATHX 2027'}</h2><button id="axsim">Planifier une simulation</button></div>
  <div class="opts">${opt('div', 'Division', { lite: 'Lite', athx: 'ATHX', pro: 'Pro' })}${opt('fmt', 'Format', { solo: 'Individuel', duo: 'Duo' })}${opt('sex', 'Catégorie', { h: 'Homme', f: 'Femme', ...(p.fmt === 'duo' ? { x: 'Mixte' } : {}) })}<label class="f">Ma compétition<input type="date" id="p-comp" data-p="comp" value="${esc(p.comp)}"></label></div>
  <div class="ax3">${Object.entries(D).map(([k, d]) => { const l = R.filter(w => w.ax === k), best = [...l].sort((x, y) => axVal(y) - axVal(x))[0]; return `<article><h3>${AX[k]}</h3><p class="best">${best ? esc(axScore(best).split(', ')[0]) : 'Pas de résultat'}</p><p>${d.rule}</p><ol>${d.li.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="acts"><button class="pri" data-log="${k}">Noter un résultat</button><button data-plan="${k}">Planifier</button></div></article>`; }).join('')}</div>
  <h2 class="sp2">Mes résultats</h2>${R.length ? R.map(w => `<button class="row axr" data-wo="${esc(w.id)}"><span>${fd(w.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span><b>${AX[w.ax]}</b><span>${esc(axScore(w))}</span></button>`).join('') : '<div class="empty"><h3>Aucun résultat pour le moment</h3><p>Teste une épreuve et note ton score pour suivre ta progression.</p></div>'}
  <p class="hint">Programme repris du site officiel : <a href="https://athxgames.com/workouts/2027" target="_blank" rel="noopener">athxgames.com/workouts/2027</a>. Vérifie les standards avant ta compétition.</p>`;
}
$('ax').onchange = e => { const k = e.target.dataset.p; if (!k) return; const o = { [k]: e.target.value }; if (k === 'fmt' && o.fmt === 'solo' && prof().sex === 'x') o.sex = 'h'; e.target.blur(); setProf(o); };
$('ax').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, a = Blocks.athx(prof()), T = add(today(), 1);
  if (d.log) openDlg('ax', { ax: d.log }); else if (d.wo) openDlg('wo', { id: d.wo });
  else if (d.plan) openDlg('ev', { title: 'ATHX ' + AX[d.plan], type: 'train', date: T, start: 1080, end: 1140, blocks: a[d.plan] });
  else if (b.id === 'axsim') openDlg('ev', { title: 'ATHX simulation', type: 'train', date: T, start: 600, end: 750, blocks: [...a.force, ...a.endurance, ...a.metcon] });
};

const gym = s => ['muscu', 'crossfit', 'athx', 'autre'].includes(s);
async function importFiles(files) {
  if (!files.length) return;
  const wo = [], ev = [], bad = []; toast('Lecture des fichiers');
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
  const b = bad.length ? ` Illisible : ${bad.join(', ')}.` : '', d = dup ? `, ${dup} déjà dans l'appli` : '', N = ch.length - fill;
  if (!ch.length) return toast((dup ? `Rien de nouveau${d}.` : 'Aucune donnée trouvée.') + b);
  if (ev.length) { const T = today(), nx = ev.map(e => e.date).sort(); S.week = monday(nx.find(x => x >= T) || nx[0]); }
  commit(ch, !N ? `${fill} séance${fill > 1 ? 's' : ''} complétée${fill > 1 ? 's' : ''}` : `${N} ${ev.length ? 'créneau' + (N > 1 ? 'x' : '') : 'séance' + (N > 1 ? 's' : '')} ajouté${ev.length ? '' : 'e'}${N > 1 ? 's' : ''}${fill ? `, ${fill} complétée${fill > 1 ? 's' : ''}` : ''}${d}.${b}`);
}
for (const i of ['garf', 'icsf']) $(i).onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await importFiles(f); };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); importFiles([...e.dataTransfer.files]); });

// --- Devoirs
function tasks() {
  const T = today(), l = items('ta').sort((a, b) => a.date.localeCompare(b.date)), G = [['En retard', t => !t.done && t.date < T], ['Dans les 7 jours', t => !t.done && t.date >= T && t.date <= add(T, 7)], ['Plus tard', t => !t.done && t.date > add(T, 7)], ['Terminés', t => t.done]];
  const cd = t => { const n = diff(T, t.date); return n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : n > 0 ? `dans ${n} jours` : `${-n} jour${n < -1 ? 's' : ''} de retard`; };
  $('tasks').innerHTML = l.length ? G.map(([h, f]) => { const x = l.filter(f); return x.length ? `<h3>${h}</h3>` + x.map(t => `<div class="row ta ${t.done ? 'done' : ''}"><label><input type="checkbox" data-ck="${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="Terminé : ${esc(t.title)}"></label><button class="tx" data-ta="${esc(t.id)}"><b>${esc(t.title)}</b><small>${t.exam ? 'Examen' : 'Devoir'}${t.subject ? ', ' + esc(t.subject) : ''}, ${long(t.date)}</small></button>${t.done ? '' : `<span class="dl ${t.date < T ? 'late' : ''}">${cd(t)}</span><button data-plan="${esc(t.id)}">Planifier une révision</button>`}</div>`).join('') : ''; }).join('')
    : '<div class="empty"><h3>Rien à rendre pour le moment</h3><p>Ajoute un devoir ou un examen : son échéance apparaîtra aussi dans ta semaine.</p></div>';
}
$('tasks').onclick = e => {
  const d = e.target.closest('[data-ck],[data-ta],[data-plan]')?.dataset; if (!d) return;
  if (d.ck) { const t = get(d.ck); commit([[d.ck, { ...t, done: !t.done }]], t.done ? 'Remis dans la liste' : 'Terminé'); }
  else if (d.ta) openDlg('ta', { id: d.ta });
  else { const t = get(d.plan); location.hash = 'semaine'; openDlg('ev', { title: 'Réviser : ' + t.title, type: 'rev', date: add(today(), t.date > today() ? 1 : 0), start: 1020, end: 1080 }); }
};

// --- Navigation
const VIEWS = ['semaine', 'entrainements', 'athx', 'devoirs'];
function render() {
  if (drag?.on) return;
  for (const v of VIEWS) $('v-' + v).hidden = v !== S.view;
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + S.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  ({ semaine: week, entrainements: training, athx, devoirs: tasks })[S.view]();
}
const route = () => { const h = location.hash.slice(1), was = S.view; S.view = VIEWS.includes(h) ? h : 'semaine'; render(); if (S.view === 'semaine' && was !== 'semaine') scrollTo8(480); };
addEventListener('hashchange', route); small.addEventListener('change', render);
$('prev').onclick = () => { S.week = add(S.week, -7); S.day = add(S.day, -7); render(); }; $('next').onclick = () => { S.week = add(S.week, 7); S.day = add(S.day, 7); render(); };
$('today').onclick = () => { S.week = monday(today()); S.day = today(); render(); scrollTo8(nowMin()); };
$('strip').onclick = e => { const b = e.target.closest('button'); if (b) { S.day = b.dataset.day; render(); } };
$('addev').onclick = () => openDlg('ev', { date: S.day }); $('addwo').onclick = () => openDlg('wo', {}); $('addta').onclick = () => openDlg('ta', {});
setInterval(tick, 60000);

// --- Installation et marche hors connexion
const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let ask = null;
if (!inst && location.protocol === 'https:') { $('ins').hidden = false; $('inshow').textContent = ios ? "Pour l'installer : ouvre cette page dans Safari, touche Partager, puis « Sur l'écran d'accueil ». Fais-le avant de saisir tes données." : "Pour l'installer : ouvre le menu du navigateur, puis choisis Installer l'application."; }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('insb').hidden = false; $('inshow').hidden = true; });
$('insb').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('insb').hidden = true; };
addEventListener('appinstalled', () => $('ins').hidden = true);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

connect(); route(); scrollTo8(480);
}
