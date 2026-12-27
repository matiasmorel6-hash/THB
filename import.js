// Lecture des fichiers : Garmin (.fit, .zip, .tcx, .gpx, .csv) et emploi du temps (.ics).
// parseFile(file) -> {wo:[séances], ev:[créneaux]}
const Import = (() => {
  const p2 = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const at = d => ({ date: ymd(d), start: d.getHours() * 60 + d.getMinutes() });
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const sportOf = s => {
    s = norm(s);
    if (/swim|natation|nage/.test(s)) return 'natation';
    if (/cycl|bik|velo|vtt|ride/.test(s)) return 'velo';
    if (/row|rameur|aviron|ski ?erg|bike ?erg/.test(s)) return 'ergo';
    if (/crossfit|hiit|functional/.test(s)) return 'crossfit';
    if (/strength|muscu|renfo|fitness|training|cardio|gym/.test(s)) return 'muscu';
    if (/walk|hik|marche|rando/.test(s)) return 'marche';
    if (/run|course|trail|footing|tapis|piste/.test(s)) return 'course';
    return 'autre';
  };
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !Number.isNaN(v)));

  function fit(buf) {
    const v = new DataView(buf), hs = v.getUint8(0);
    if (String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11)) !== '.FIT') throw Error('fit');
    const end = Math.min(buf.byteLength, hs + v.getUint32(4, true)), defs = {}, out = [];
    const SP = { 1: 'course', 2: 'velo', 5: 'natation', 4: 'muscu', 10: 'muscu', 11: 'marche', 17: 'marche' };
    let p = hs;
    while (p < end) {
      const h = v.getUint8(p++);
      if (!(h & 0x80) && (h & 0x40)) {
        const le = v.getUint8(p + 1) === 0, num = v.getUint16(p + 2, le), n = v.getUint8(p + 4), f = [];
        p += 5;
        for (let i = 0; i < n; i++, p += 3) f.push([v.getUint8(p), v.getUint8(p + 1)]);
        let dev = 0;
        if (h & 0x20) { const m = v.getUint8(p++); for (let i = 0; i < m; i++, p += 3) dev += v.getUint8(p + 1); }
        defs[h & 15] = { le, num, f, dev };
        continue;
      }
      const d = defs[h & 0x80 ? (h >> 5) & 3 : h & 15];
      if (!d) throw Error('fit');
      const m = {};
      for (const [id, size] of d.f) {
        if (d.num === 18) {
          const x = size === 1 ? v.getUint8(p) : size === 2 ? v.getUint16(p, d.le) : size === 4 ? v.getUint32(p, d.le) : null;
          if (x !== null && x !== 2 ** (8 * size) - 1) m[id] = x;
        }
        p += size;
      }
      p += d.dev;
      if (d.num === 18 && m[2] && m[5] !== 3) out.push(clean({
        ...at(new Date((m[2] + 631065600) * 1000)), sport: SP[m[5]] || 'autre',
        dur: Math.round((m[8] ?? m[7] ?? 0) / 1000), dist: m[9] && Math.round(m[9] / 100),
        kcal: m[11], hr: m[16], hrmax: m[17], elev: m[22]
      }));
    }
    return out;
  }

  const els = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const num = (n, t) => { const e = els(n, t)[0]; return e ? parseFloat(e.textContent) : NaN; };
  function xml(text) {
    const d = new DOMParser().parseFromString(text, 'text/xml');
    if (els(d, 'parsererror').length) throw Error('xml');
    if (els(d, 'Activity').length) return els(d, 'Activity').map(a => {
      let dur = 0, dist = 0, kcal = 0, hs = 0, ht = 0, max = 0;
      for (const l of els(a, 'Lap')) {
        const t = num(l, 'TotalTimeSeconds') || 0; dur += t;
        const dm = [...l.children].find(c => c.localName === 'DistanceMeters'); dist += dm ? +dm.textContent || 0 : 0;
        kcal += num(l, 'Calories') || 0;
        const h = els(l, 'AverageHeartRateBpm')[0], x = els(l, 'MaximumHeartRateBpm')[0];
        if (h) { hs += parseFloat(h.textContent) * t; ht += t; }
        if (x) max = Math.max(max, parseFloat(x.textContent));
      }
      return clean({ ...at(new Date(els(a, 'Id')[0].textContent)), sport: sportOf(a.getAttribute('Sport')), dur: Math.round(dur),
        dist: Math.round(dist) || null, kcal: kcal || null, hr: ht ? Math.round(hs / ht) : null, hrmax: max || null });
    });
    return els(d, 'trk').map(t => {
      const pts = els(t, 'trkpt'), tm = pts.map(q => els(q, 'time')[0]).filter(Boolean).map(e => new Date(e.textContent));
      if (!tm.length) throw Error('gpx');
      let dist = 0; const R = Math.PI / 180, c = q => [q.getAttribute('lat') * R, q.getAttribute('lon') * R];
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = c(pts[i - 1]), [e, f] = c(pts[i]);
        dist += 12742000 * Math.asin(Math.sqrt(Math.sin((e - a) / 2) ** 2 + Math.cos(a) * Math.cos(e) * Math.sin((f - b) / 2) ** 2));
      }
      const hr = els(t, 'hr').map(e => +e.textContent).filter(Boolean), kid = n => [...t.children].find(e => e.localName === n)?.textContent;
      return clean({ ...at(tm[0]), title: kid('name'), sport: sportOf(kid('type')), dur: Math.round((tm.at(-1) - tm[0]) / 1000), dist: Math.round(dist) || null,
        hr: hr.length ? Math.round(hr.reduce((a, b) => a + b) / hr.length) : null, hrmax: hr.length ? Math.max(...hr) : null });
    });
  }

  function rows(text, sep) {
    const out = [[]]; let c = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === sep) { out.at(-1).push(c); c = ''; }
      else if (ch === '\n') { out.at(-1).push(c); c = ''; out.push([]); }
      else if (ch !== '\r') c += ch;
    }
    out.at(-1).push(c);
    return out.filter(r => r.length > 1);
  }
  function csv(text) {
    text = text.replace(/^\ufeff/, '');
    const first = text.split('\n')[0], r = rows(text, first.split(';').length > first.split(',').length ? ';' : ',');
    const head = r.shift().map(norm), col = re => head.findIndex(h => re.test(h));
    const C = { type: col(/^(activity type|type d.activite|type)/), date: col(/^date/), title: col(/^(title|titre|nom)/), dist: col(/^distance/),
      dur: col(/^(time|duree|temps)$/), kcal: col(/^calories/), hr: col(/^(avg hr|(frequence cardiaque|fc) moy)/), hrmax: col(/^(max hr|(frequence cardiaque|fc) max)/),
      elev: col(/^(total ascent|ascension totale|gain d.altitude|elev gain|denivele)/) };
    if (C.date < 0 || C.dur < 0) throw Error('csv');
    const n = s => { s = String(s ?? '').replace(/[\s\u00a0\u202f]/g, ''); if (/^\d{1,3}([.,]\d{3})+$/.test(s) && !/^0/.test(s)) s = s.replace(/[.,]/g, ''); return parseFloat(s.replace(',', '.')); };
    const out = [];
    for (const x of r) {
      const g = k => C[k] < 0 ? '' : x[C[k]];
      const m = /(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(g('date')) || (/(\d\d)\/(\d\d)\/(\d{4})[ ,]+(\d\d):(\d\d)/.exec(g('date')) || []).map((v, i, a) => [v, a[3], a[2], a[1], a[4], a[5]][i]);
      if (!m.length) continue;
      const sport = sportOf(g('type')), d = n(g('dist'));
      const dur = String(g('dur')).split(':').reduce((a, b) => a * 60 + (parseFloat(b.replace(',', '.')) || 0), 0);
      if (!dur) continue;
      out.push(clean({ date: `${m[1]}-${m[2]}-${m[3]}`, start: m[4] * 60 + +m[5], sport, title: g('title'), dur: Math.round(dur),
        dist: d ? Math.round(sport === 'natation' && d > 20 ? d : d * 1000) : null, kcal: n(g('kcal')) || null, hr: n(g('hr')) || null, hrmax: n(g('hrmax')) || null, elev: n(g('elev')) || null }));
    }
    return out;
  }

  function ics(text) {
    const out = [], un = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim(), DAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
    const when = s => { const m = /(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?/.exec(s); if (!m) return null;
      const a = [m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)]; return { d: m[7] ? new Date(Date.UTC(...a)) : new Date(...a), day: !m[4] }; };
    for (const b of text.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
      const f = {}, skip = [];
      for (const l of b.split('END:VEVENT')[0].split(/\r?\n/)) {
        const i = l.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (i < 0) continue;
        const k = l.slice(0, i).split(';')[0].toUpperCase(), val = l.slice(i + 1);
        if (k === 'EXDATE') val.split(',').forEach(x => { const w = when(x); if (w) skip.push(ymd(w.d)); }); else f[k] ??= val;
      }
      const a = when(f.DTSTART || ''), z = when(f.DTEND || ''); if (!a || a.day || f.STATUS === 'CANCELLED') continue;
      const s = at(a.d), e = z ? s.start + Math.round((z.d - a.d) / 6e4) : s.start + 60;
      const base = { ...s, end: Math.min(1440, Math.max(s.start + 15, e)), title: un(f.SUMMARY || 'Cours'), place: un(f.LOCATION || ''), rep: 0, skip };
      const r = Object.fromEntries((f.RRULE || '').split(';').map(x => x.split('=')));
      const uid = (f.UID || base.title) + s.date + s.start;
      if (r.FREQ === 'WEEKLY' && (r.INTERVAL || 1) <= 2) {
        base.rep = +(r.INTERVAL || 1);
        const own = (a.d.getDay() + 6) % 7, days = (r.BYDAY ? r.BYDAY.split(',') : [DAY[own]]);
        if (r.UNTIL) base.until = ymd(when(r.UNTIL).d);
        for (const x of days) { const i = DAY.indexOf(x); if (i < 0) continue;
          const d = new Date(a.d); d.setDate(d.getDate() + (i - own + 7) % 7);
          const o = { ...base, date: ymd(d), uid: uid + x };
          if (r.COUNT && !o.until) { const u = new Date(d); u.setDate(u.getDate() + 7 * base.rep * (Math.ceil(r.COUNT / days.length) - 1)); o.until = ymd(u); }
          out.push(o); }
      } else out.push({ ...base, uid });
    }
    return out;
  }

  async function unzip(buf) {
    const v = new DataView(buf), out = []; let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('zip');
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i > 0; i--) {
      const m = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), o = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
      const s = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/\.(fit|tcx|gpx|csv)$/i.test(name)) continue;
      const data = new Blob([buf.slice(s, s + size)]);
      out.push([name, m ? await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : await data.arrayBuffer()]);
    }
    return out;
  }
  async function one(name, buf) {
    const x = name.toLowerCase().split('.').pop(), t = () => new TextDecoder().decode(buf);
    if (x === 'zip') { const r = { wo: [], ev: [] }; for (const [n, b] of await unzip(buf)) r.wo.push(...(await one(n, b)).wo); return r; }
    if (x === 'fit') return { wo: fit(buf), ev: [] };
    if (x === 'tcx' || x === 'gpx') return { wo: xml(t()), ev: [] };
    if (x === 'csv') return { wo: csv(t()), ev: [] };
    if (x === 'ics') return { wo: [], ev: ics(t()) };
    throw Error('type');
  }
  return { sportOf, parseFile: async f => one(f.name, await f.arrayBuffer()) };
})();
