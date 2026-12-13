/* Cifra Smart: leitura de músicas em DOCX, PDF e TXT, no navegador.
   A lógica é a mesma usada na importação do caderno e da missa:
   acha títulos, artista, tom e intro, alinha acordes sobre a letra
   (inclusive quando o original usa fonte proporcional) e compara com o
   acervo para não duplicar. */
(function () {
  'use strict';
  const ROOT = '[A-G](?:#|b)?';
  const SUF = "(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\\+|-|\\d{1,2}|\\([#b+\\-]?\\d{1,2}(?:[/,][#b+\\-]?\\d{1,2})*[+\\-]?\\)|[#b]\\d{1,2})*";
  const CHORD_RE = new RegExp('^\\(?' + ROOT + SUF + '(?:/' + ROOT + '|/\\d{1,2})?\\)?$');
  const IGNORE_RE = /^(\(?\d+\s*[xX]\)?|[xX]\d+|\|+|[-–—\/:.…]+|\(|\)|\d+[xX]|intro:?|solo:?|final:?|refr[aã]o:?|ponte:?|riff:?|bis)$/i;
  function isChordLine(t) {
    const toks = String(t).trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return false;
    let c = 0, o = 0;
    for (const k of toks) { if (CHORD_RE.test(k)) c++; else if (!IGNORE_RE.test(k)) o++; }
    return c >= 1 && c / (c + o) >= 0.6;
  }
  const norm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  /* ---------- largura dos caracteres ---------- */
  const MONO = { 'Courier New': .6, 'Courier': .6, 'Roboto Mono': .6, 'Lucida Console': .6, 'Consolas': .55, 'Liberation Mono': .6, 'Cascadia Mono': .6 };
  const ctx = document.createElement('canvas').getContext('2d');
  const wc = new Map();
  function adv(ch, font, size, bold) {
    if (MONO[font]) return MONO[font] * size;
    const k = ch + (bold ? '1' : '0');
    let w = wc.get(k);
    if (w == null) { ctx.font = (bold ? '700 ' : '400 ') + '100px Arial, "Liberation Sans", Helvetica, sans-serif'; w = ctx.measureText(ch).width / 100; wc.set(k, w); }
    return w * size;
  }
  const isMono = chars => chars.every(c => c[0] === ' ' || MONO[c[2]]);

  function tokensWithX(chars) {
    const toks = []; let cur = null;
    for (const [ch, x] of chars) {
      if (ch === ' ') { if (cur) { toks.push(cur); cur = null; } }
      else if (!cur) cur = [ch, x]; else cur[0] += ch;
    }
    if (cur) toks.push(cur);
    return toks;
  }
  function remap(chordChars, lyricChars, lyricEnd, lyricSize) {
    const xs = lyricChars.map(c => c[1]);
    const space = adv(' ', lyricChars.length ? lyricChars[lyricChars.length - 1][2] : 'Arial', lyricSize, false) || 1;
    let out = '', cursor = 0;
    for (const [tok, x] of tokensWithX(chordChars)) {
      let col;
      if (xs.length && x <= xs[xs.length - 1]) { col = 0; let best = Infinity; xs.forEach((v, i) => { const d = Math.abs(v - x); if (d < best) { best = d; col = i; } }); }
      else col = xs.length + Math.max(0, Math.round((x - lyricEnd) / space));
      col = Math.max(col, cursor + (out ? 1 : 0));
      out += ' '.repeat(Math.max(0, col - out.length)) + tok; cursor = out.length;
    }
    return out;
  }
  function toCols(chars, size) {
    const w = 0.6 * size; let out = '';
    for (const [tok, x] of tokensWithX(chars)) { const col = Math.max(Math.round(x / w), out.length + (out ? 1 : 0)); out += ' '.repeat(col - out.length) + tok; }
    return out;
  }
  function normalizeLines(L) {
    L = L.slice();
    while (L.length && !L[0].txt.trim()) L.shift();
    while (L.length && !L[L.length - 1].txt.trim()) L.pop();
    const raw = []; let prop = 0;
    for (let i = 0; i < L.length; i++) {
      const { txt, chars, size } = L[i];
      const mono = isMono(chars);
      if (!mono && txt.trim()) prop++;
      if (txt.trim() && isChordLine(txt)) {
        const nx = L[i + 1];
        if (nx && nx.txt.trim() && !isChordLine(nx.txt)) {
          const same = mono && isMono(nx.chars) && new Set(chars.concat(nx.chars).map(c => c[3])).size <= 1;
          raw.push(same ? txt.replace(/\t/g, '        ').trimEnd() : remap(chars, nx.chars, nx.end, nx.size));
          raw.push(nx.txt.replace(/\t/g, '        ').trimEnd()); i++; continue;
        }
        raw.push(mono ? txt.replace(/\t/g, '        ').trimEnd() : toCols(chars, size));
      } else raw.push(txt.replace(/\t/g, '        ').trimEnd());
    }
    return { raw, prop };
  }
  function lineFromText(txt, style = 'Normal', font = 'Courier New', size = 12) {
    const chars = []; let x = 0;
    for (const ch of txt) { chars.push([ch, x, font, size]); x += adv(ch, font, size, false); }
    return { txt, chars, end: x, size, style };
  }

  /* ---------- DOCX ---------- */
  async function unzip(buf, wanted) {
    const dv = new DataView(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Arquivo .docx inválido ou corrompido.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const out = {}; const dec = new TextDecoder();
    for (let i = 0; i < n; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), loff = dv.getUint32(p + 42, true);
      const name = dec.decode(new Uint8Array(buf, p + 46, nl)); p += 46 + nl + xl + cl;
      if (!wanted.includes(name)) continue;
      const lnl = dv.getUint16(loff + 26, true), lxl = dv.getUint16(loff + 28, true);
      const data = new Uint8Array(buf, loff + 30 + lnl + lxl, csize);
      let bytes = data;
      if (method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador não abre arquivos .docx. Atualize o navegador ou envie em PDF.');
        const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        bytes = new Uint8Array(await new Response(s).arrayBuffer());
      }
      out[name] = new TextDecoder('utf-8').decode(bytes);
    }
    return out;
  }
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const kids = (el, name) => [...el.childNodes].filter(n => n.nodeType === 1 && n.localName === name);
  const kid = (el, name) => el && kids(el, name)[0];
  const attr = (el, name) => el ? (el.getAttributeNS(W, name) || el.getAttribute('w:' + name)) : null;

  function readStyles(xml) {
    const map = {}; const defs = { font: null, size: null };
    if (!xml) return { map, defs };
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const dd = doc.getElementsByTagNameNS(W, 'rPrDefault')[0];
    if (dd) { const rp = kid(dd, 'rPr'); const f = kid(rp, 'rFonts'), sz = kid(rp, 'sz'); if (f) defs.font = attr(f, 'ascii') || attr(f, 'hAnsi'); if (sz) defs.size = +attr(sz, 'val') / 2; }
    for (const s of doc.getElementsByTagNameNS(W, 'style')) {
      const id = attr(s, 'styleId'); const rp = kid(s, 'rPr');
      map[id] = { name: attr(kid(s, 'name'), 'val') || id, based: attr(kid(s, 'basedOn'), 'val'), font: rp && kid(rp, 'rFonts') ? (attr(kid(rp, 'rFonts'), 'ascii') || attr(kid(rp, 'rFonts'), 'hAnsi')) : null, size: rp && kid(rp, 'sz') ? +attr(kid(rp, 'sz'), 'val') / 2 : null };
    }
    return { map, defs };
  }
  function styleProp(st, id, prop) { let s = st.map[id], g = 0; while (s && g++ < 20) { if (s[prop]) return s[prop]; s = st.map[s.based]; } return st.defs[prop]; }

  function docxLines(docXml, st) {
    const doc = new DOMParser().parseFromString(docXml, 'application/xml');
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    const paras = [];
    for (const ch of body.childNodes) {
      if (ch.nodeType !== 1) continue;
      if (ch.localName === 'p') paras.push(ch);
      else if (ch.localName === 'tbl') {
        const rows = kids(ch, 'tr'); const ncols = Math.max(0, ...rows.map(r => kids(r, 'tc').length));
        for (let c = 0; c < ncols; c++) for (const r of rows) { const tc = kids(r, 'tc')[c]; if (tc) paras.push(...tc.getElementsByTagNameNS(W, 'p')); }
      }
    }
    const lines = [];
    for (const p of paras) {
      const ppr = kid(p, 'pPr'); const sid = ppr && kid(ppr, 'pStyle') ? attr(kid(ppr, 'pStyle'), 'val') : 'Normal';
      const sname = (st.map[sid] && st.map[sid].name) || sid || 'Normal';
      const sfont = styleProp(st, sid, 'font'), ssize = styleProp(st, sid, 'size');
      const runs = [...p.getElementsByTagNameNS(W, 'r')].filter(r => !r.closest || !r.parentNode || r.parentNode.localName !== 'del');
      const sizes = runs.map(r => { const rp = kid(r, 'rPr'); return rp && kid(rp, 'sz') ? +attr(kid(rp, 'sz'), 'val') / 2 : null; }).filter(Boolean);
      const psize = sizes.length ? sizes.sort((a, b) => sizes.filter(v => v === b).length - sizes.filter(v => v === a).length)[0] : (ssize || 12);
      let cur = { txt: '', chars: [], x: 0 };
      const segs = [cur];
      for (const r of runs) {
        const rp = kid(r, 'rPr'); const rf = rp && kid(rp, 'rFonts');
        const font = (rf && (attr(rf, 'ascii') || attr(rf, 'hAnsi'))) || sfont || 'Arial';
        const size = rp && kid(rp, 'sz') ? +attr(kid(rp, 'sz'), 'val') / 2 : psize;
        const bold = !!(rp && kid(rp, 'b') && attr(kid(rp, 'b'), 'val') !== '0');
        for (const n of r.childNodes) {
          if (n.nodeType !== 1) continue;
          let t = '';
          if (n.localName === 't') t = n.textContent;
          else if (n.localName === 'tab') t = '        ';
          else if (n.localName === 'br' || n.localName === 'cr') { cur = { txt: '', chars: [], x: 0 }; segs.push(cur); continue; }
          else continue;
          for (const ch0 of t.replace(/ /g, ' ')) { cur.chars.push([ch0, cur.x, font, size]); cur.x += adv(ch0, font, size, bold); cur.txt += ch0; }
        }
      }
      for (const s of segs) lines.push({ txt: s.txt.replace(/\s+$/, ''), chars: s.chars, end: s.x, size: psize, style: sname });
    }
    return lines;
  }
  async function parseDocx(buf) {
    const files = await unzip(buf, ['word/document.xml', 'word/styles.xml']);
    if (!files['word/document.xml']) throw new Error('Não encontrei o texto dentro do .docx.');
    return docxLines(files['word/document.xml'], readStyles(files['word/styles.xml']));
  }

  /* ---------- PDF ---------- */
  let pdfjs = null;
  async function parsePdf(buf) {
    if (!pdfjs) { pdfjs = await import(new URL('vendor/pdf.min.mjs', document.baseURI).href); pdfjs.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.mjs', document.baseURI).href; }
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    const all = [];
    for (let pn = 1; pn <= doc.numPages; pn++) {
      const page = await doc.getPage(pn);
      const tc = await page.getTextContent();
      const items = tc.items.filter(i => typeof i.str === 'string' && i.str.length).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.hypot(i.transform[2], i.transform[3]) || i.height || 10 }));
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const rows = [];
      for (const it of items) { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - it.y) <= Math.max(2, it.h * .45)) r.items.push(it); else rows.push({ y: it.y, items: [it] }); }
      const cws = items.filter(i => i.s.trim()).map(i => i.w / i.s.length).sort((a, b) => a - b);
      const cw = cws.length ? cws[cws.length >> 1] : 5;
      if (!items.length) continue;
      const xmin = Math.min(...items.map(i => i.x));
      const hs = items.map(i => i.h).sort((a, b) => a - b); const hmed = hs.length ? hs[hs.length >> 1] : 10;
      let lastY = null;
      for (const r of rows) {
        r.items.sort((a, b) => a.x - b.x);
        if (lastY != null && lastY - r.y > hmed * 2.2) all.push({ txt: '', chars: [], end: 0, size: hmed, style: 'Normal' });
        lastY = r.y;
        let txt = '', chars = [], end = 0, size = Math.max(...r.items.map(i => i.h));
        for (const it of r.items) {
          const x0 = it.x - xmin, col = Math.round(x0 / cw);
          let need = col - txt.length;
          if (txt.length && need < 1 && x0 - end > cw * .3 && !txt.endsWith(' ') && !it.s.startsWith(' ')) need = 1;
          for (let k = 0; k < need; k++) { chars.push([' ', end + k * ((x0 - end) / need), 'pdf', it.h]); txt += ' '; }
          const step = it.w / Math.max(1, it.s.length);
          [...it.s].forEach((ch, k) => { chars.push([ch, it.x - xmin + k * step, 'pdf', it.h]); txt += ch; });
          end = it.x - xmin + it.w;
        }
        if (/^\s*\d{1,3}\s*$/.test(txt)) continue; // número de página
        all.push({ txt: txt.replace(/\s+$/, ''), chars, end, size, style: size >= hmed * 1.3 ? 'Heading 1' : 'Normal' });
      }
    }
    return all;
  }

  /* ---------- TXT ---------- */
  function parseTxt(text) { return String(text).replace(/\r/g, '').split('\n').map(l => lineFromText(l.replace(/\t/g, '        ').replace(/\s+$/, ''))); }

  /* ---------- separar músicas ---------- */
  const TOM_RE = /\bTom\s*:/i, TOM_START = /^Tom\s*:/i;
  const INTRO_RE = /^\s*Intr(?:o|\.)\s*:?\s*(.*)$/i;
  const SECT = /^\s*\[?\s*(refr[aã]o|ponte|final|fim|solo|coro|bis|volta)\b/i;
  function readMeta(t, m) {
    const rest = t.split(/Tom\s*:/i).slice(1).join('Tom:');
    const km = /^\s*([A-G][#b]?m?)/.exec(rest);
    m.key = km ? km[1] : rest.trim();
    let after = km ? rest.slice(km[0].length) : '';
    const cm = /\(?\s*capo[^)]*\)?/i.exec(after);
    if (cm) { m.note = cm[0].replace(/^[\s(]+|[\s)]+$/g, ''); after = after.replace(cm[0], ' '); }
    const im = /Intr(?:o|\.)?\s*:?\s*(.*)$/i.exec(after);
    if (im && im[1].trim()) m.intro = im[1].trim();
  }
  function segment(lines, fallbackTitle) {
    const ne = []; lines.forEach((l, i) => { if (l.txt.trim()) ne.push(i); });
    const pos = new Map(ne.map((i, k) => [i, k]));
    const nxt = (i, k = 1) => { const j = pos.get(i) + k; return j < ne.length ? lines[ne[j]] : null; };
    const prv = i => { const j = pos.get(i) - 1; return j >= 0 ? lines[ne[j]] : null; };
    const starts = new Map();
    for (const i of ne) {
      const l = lines[i], t = l.txt.trim();
      if (isChordLine(t) || TOM_RE.test(t) || INTRO_RE.test(t) || SECT.test(t)) continue;
      const p = prv(i);
      if (p && isChordLine(p.txt) && l.style !== 'Heading 1') continue;
      const n1 = nxt(i), n2 = nxt(i, 2);
      if (l.style === 'Heading 1' || /^T[ií]tulo/.test(l.style)) starts.set(i, 'h1');
      else if (n1 && TOM_RE.test(n1.txt) && !TOM_START.test(n1.txt.trim()) && !isChordLine(n1.txt)) starts.set(i, 'artist-tom-inline');
      else if (n1 && TOM_START.test(n1.txt.trim())) starts.set(i, 'tom');
      else if (n1 && n2 && !isChordLine(n1.txt) && !INTRO_RE.test(n1.txt) && TOM_START.test(n2.txt.trim())) starts.set(i, 'artist');
      else if (l.style === 'ASP_Título' && n1 && n1.style === 'ASP_Artista') starts.set(i, 'artist');
    }
    const clean = [];
    for (const i of [...starts.keys()].sort((a, b) => a - b)) { if (clean.length && pos.get(i) === pos.get(clean[clean.length - 1]) + 1) continue; clean.push(i); }
    if (!clean.length) {
      const { raw, prop } = normalizeLines(lines);
      return raw.some(l => l.trim()) ? [{ title_full: fallbackTitle || 'Sem título', a: '', k: '', intro: '', note: '', raw, prop }] : [];
    }
    const songs = [];
    clean.forEach((i, k) => {
      const end = k + 1 < clean.length ? clean[k + 1] : lines.length;
      const title = lines[i].txt.trim();
      const body = lines.slice(i + 1, end);
      const m = { a: '', key: '', intro: '', note: '' };
      while (body.length && !body[0].txt.trim()) body.shift();
      const nb = body.slice(1).find(x => x.txt.trim());
      if (body.length && !isChordLine(body[0].txt) && !TOM_START.test(body[0].txt.trim()) && !INTRO_RE.test(body[0].txt) && (
        ['artist', 'artist-tom-inline'].includes(starts.get(i)) || ['Heading 1', 'Heading 2', 'ASP_Artista'].includes(body[0].style) ||
        TOM_RE.test(body[0].txt) || (nb && (TOM_START.test(nb.txt.trim()) || INTRO_RE.test(nb.txt))))) {
        const t = body.shift().txt.trim();
        if (TOM_RE.test(t)) { m.a = t.split(/\s*[–-]?\s*Tom\s*:/i)[0].replace(/[\s–-]+$/, ''); readMeta(t, m); }
        else m.a = t;
      }
      for (let g = 0; g < 3; g++) {
        while (body.length && !body[0].txt.trim()) body.shift();
        if (!body.length) break;
        const t = body[0].txt.trim();
        if (TOM_START.test(t)) { readMeta(t, m); body.shift(); }
        else if (INTRO_RE.test(t)) { m.intro = (m.intro + ' ' + INTRO_RE.exec(t)[1].trim()).trim(); body.shift(); }
        else break;
      }
      const { raw, prop } = normalizeLines(body);
      songs.push({ title_full: title, a: m.a, k: m.key, intro: m.intro, note: m.note, raw, prop });
    });
    return songs;
  }

  /* ---------- rótulos a partir de títulos e nomes de arquivo ---------- */
  const KEYWORDS = [
    [/\baspers/, 'Aspersão'], [/\bentrada\b/, 'Entrada'], [/penitencial|kyrie/, 'Ato Penitencial'], [/\bgloria\b/, 'Glória'],
    [/\bsalmo\b/, 'Salmo'], [/aclamac/, 'Aclamação'], [/ofertorio/, 'Ofertório'], [/^santo\b|\(santo\b|\bsanto\)/, 'Santo'],
    [/^amem\b|\bamem\)/, 'Amém'], [/pai nosso/, 'Pai Nosso'], [/\(paz\)|\bpaz\)/, 'Paz'], [/cordeiro/, 'Cordeiro de Deus'],
    [/comunhao/, 'Comunhão'], [/acao de gracas/, 'Ação de Graças'], [/\bfinal\b/, 'Final'], [/\bbencao\b/, 'Bênção'],
    [/consagra/, 'Consagração'], [/coroac/, 'Coroação de Nossa Senhora'], [/sacerdo|\bpadre\)/, 'Sacerdote'], [/advento/, 'Advento'],
    [/\bnatal\b/, 'Natal'], [/quaresma/, 'Quaresma'], [/pascoa/, 'Páscoa'], [/pentecostes/, 'Pentecostes'],
    [/espirito santo/, 'Espírito Santo'], [/nossa senhora|entrada de maria/, 'Nossa Senhora'], [/adorac/, 'Adoração'], [/animac/, 'Animação']
  ];
  function tagsFromText(t) { const n = norm(t); const out = []; for (const [re, tag] of KEYWORDS) if (re.test(n) && !out.includes(tag)) out.push(tag); return out; }
  function splitTitle(t) { t = String(t).replace(/\s+/g, ' ').trim(); const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(t); return m && m[1] ? [m[1].trim(), m[2].trim()] : [t, '']; }

  /* ---------- comparar com o acervo ---------- */
  function lyricWords(raw) { let w = []; for (const l of raw) { if (l.trim() && !isChordLine(l)) w = w.concat(norm(l).match(/[a-z]+/g) || []); if (w.length > 60) break; } return new Set(w.filter(x => x.length > 2)); }
  const PCS = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function chordSig(raw) {
    const seq = [];
    for (const l of raw) { if (isChordLine(l)) for (const t of l.trim().split(/\s+/)) { const m = /^\(?([A-G][#b]?)(m(?!aj))?/.exec(t); if (m && CHORD_RE.test(t)) seq.push([PCS[m[1]], !!m[2]]); } if (seq.length > 40) break; }
    if (!seq.length) return new Set();
    const r0 = seq[0][0]; const rel = seq.map(([pc, mi]) => ((pc - r0 + 12) % 12) + (mi ? 'm' : ''));
    const s = new Set(); for (let i = 1; i < rel.length; i++) s.add(rel[i - 1] + '>' + rel[i]); return s;
  }
  const jacc = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / Math.max(1, a.size + b.size - i); };
  const sigCache = new WeakMap();
  function sigOf(s) { let v = sigCache.get(s); if (!v) { v = { w: lyricWords(s.raw || []), c: chordSig(s.raw || []) }; sigCache.set(s, v); } return v; }
  function findMatch(item, library) {
    const [base] = splitTitle(item.title_full); const nt = norm(base);
    const w = lyricWords(item.raw), c = chordSig(item.raw);
    if (w.size < 3) return library.find(s => norm(s.t) === nt && JSON.stringify(s.raw) === JSON.stringify(item.raw)) || null;
    let best = null, score = 0;
    for (const s of library) {
      const g = sigOf(s); const j = jacc(w, g.w); const cj = c.size && g.c.size ? jacc(c, g.c) : 0.5;
      const same = norm(s.t) === nt; const diffArtist = !!(item.a && s.a && norm(item.a) !== norm(s.a));
      let ok = (same && j >= .45 && cj >= .45) || (j >= .72 && cj >= .45);
      if (diffArtist && (j < .85 || cj < .6)) ok = false;
      const sc = j + cj + (same ? .35 : 0);
      if (ok && sc > score) { best = s; score = sc; }
    }
    return best;
  }
  function slugify(t, taken) {
    const b = norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'musica';
    let out = b, i = 1; while (taken.has(out)) out = b + '-' + (++i); taken.add(out); return out;
  }

  /* ---------- entrada principal ---------- */
  async function readFile(file) {
    const name = file.name.replace(/\.[^.]+$/, '');
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let lines;
    if (ext === 'docx') lines = await parseDocx(await file.arrayBuffer());
    else if (ext === 'pdf') lines = await parsePdf(await file.arrayBuffer());
    else if (ext === 'txt' || ext === 'cho' || ext === 'chopro' || ext === 'chordpro' || file.type.startsWith('text/')) lines = parseTxt(await file.text());
    else if (ext === 'doc') throw new Error('Arquivos .doc antigos não podem ser lidos. Abra no Word e salve como .docx (ou PDF).');
    else throw new Error('Formato não reconhecido: .' + ext);
    return { name, songs: segment(lines, name) };
  }

  window.CSImport = { readFile, parseTxt, segment, findMatch, splitTitle, tagsFromText, slugify, isChordLine, norm };
})();
