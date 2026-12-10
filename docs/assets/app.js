/* Tablero de contratación 2026 — sin dependencias externas */
(() => {
  'use strict';
  const D = window.DATOS;
  if (!D) { document.getElementById('corte').textContent = 'No se pudieron cargar los datos.'; return; }

  // ---------- Catálogos ----------
  const KEYS = ['Innovatech', 'Fondo Mixto (GESPRODE)', 'Recreavalle', 'Fundación Univalle'];
  const SLUG = { innovatech: KEYS[0], gesprode: KEYS[1], recreavalle: KEYS[2], univalle: KEYS[3] };
  const CORTO = { [KEYS[0]]: 'Innovatech', [KEYS[1]]: 'GESPRODE', [KEYS[2]]: 'Recreavalle', [KEYS[3]]: 'F. Univalle' };
  const COLOR = (k) => `var(--s${KEYS.indexOf(k) + 1})`;
  const TINTA = (k) => (KEYS.indexOf(k) === 3 ? 'var(--on-s4)' : 'var(--on-s)');

  const AMBITO = {
    gob: { label: 'Gobernación del Valle (sector central)', frase: 'la Gobernación del Valle (sector central)', test: (r) => r.ambito === 'Gobernación del Valle' },
    depto: { label: 'Gobernación + entidades departamentales', frase: 'la Gobernación y sus entidades departamentales', test: (r) => r.ambito !== 'Otra entidad pública' },
    dep: { label: 'Solo entidades departamentales', frase: 'las entidades departamentales', test: (r) => r.ambito === 'Entidad departamental' },
    todas: { label: 'Todas las entidades públicas', frase: 'todas las entidades públicas', test: () => true }
  };
  const CORTE = {
    nuevos: { label: 'Firmados o adjudicados en 2026', frase: 'firmados o adjudicados en 2026', test: (r) => r.corte === 'Firmado en 2026' || r.corte === 'Adjudicado sin firma' },
    firmados: { label: 'Solo firmados en 2026', frase: 'firmados en 2026', test: (r) => r.corte === 'Firmado en 2026' },
    sinfirma: { label: 'Adjudicados sin firma', frase: 'adjudicados en 2026 y aún sin firma', test: (r) => r.corte === 'Adjudicado sin firma' },
    vigentes: { label: 'Vigentes en 2026, firmados antes', frase: 'firmados antes de 2026 y vigentes este año', test: (r) => r.corte === 'Vigente en 2026 (firmado antes)' },
    todos: { label: 'Todo lo que se ejecuta en 2026', frase: 'en ejecución durante 2026', test: () => true }
  };
  const DEF = { ambito: 'gob', corte: 'nuevos', prov: '', dep: '', q: '' };

  // ---------- Formato ----------
  const nf = new Intl.NumberFormat('es-CO');
  const f1 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
  const f2 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const cop = (v) => '$' + nf.format(Math.round(v));
  const partes = (v) => {
    const a = Math.abs(v);
    const d = (x) => (x < 10 ? f2.format(x) : x < 100 ? f1.format(x) : nf.format(Math.round(x)));
    if (a >= 1e12) return ['$' + d(v / 1e12), v / 1e12 >= 2 ? 'billones' : 'billón'];
    if (a >= 1e9) return ['$' + d(v / 1e9), 'mil millones'];
    if (a >= 1e6) return ['$' + nf.format(Math.round(v / 1e6)), 'millones'];
    return [cop(v), 'pesos'];
  };
  const copLargo = (v) => { const [n, u] = partes(v); return u === 'pesos' ? n : `${n} ${u}`; };
  const copCorto = (v) => {
    const a = Math.abs(v);
    if (a >= 1e12) return `$${f1.format(v / 1e12)} bill.`;
    if (a >= 1e9) return `$${f1.format(v / 1e9)} mil M`;
    if (a >= 1e6) return `$${nf.format(Math.round(v / 1e6))} M`;
    return cop(v);
  };
  const pct = (x) => (x > 0 && x < 0.01 ? '<1 %' : `${nf.format(Math.round(x * 100))} %`);
  const fecha = (s) => (s ? `${+s.slice(8, 10)} ${MESES[+s.slice(5, 7) - 1]} ${s.slice(0, 4)}` : '—');
  const plural = (n, s, p) => `${nf.format(n)} ${n === 1 ? s : p}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const sum = (a) => a.reduce((s, r) => s + r.valor, 0);

  // ---------- Datos ----------
  const ROWS = D.contratos.map((r) => ({ ...r, _txt: norm([r.objeto, r.entidad, r.entidad_secop, r.referencia, r.id, r.contratista].join(' ')) }));
  const MODS = new Map();
  for (const m of D.modificaciones) { if (!MODS.has(m.id)) MODS.set(m.id, []); MODS.get(m.id).push(m); }
  const POR_ID = new Map(ROWS.map((r) => [r.id, r]));

  // ---------- Estado (sincronizado con la URL para compartir la consulta) ----------
  const S = { ...DEF };
  const orden = { k: 'valor', dir: -1 };
  let limite = 30;
  function leerURL() {
    const p = new URLSearchParams(location.search);
    if (AMBITO[p.get('entidad')]) S.ambito = p.get('entidad');
    if (CORTE[p.get('periodo')]) S.corte = p.get('periodo');
    if (SLUG[p.get('contratista')]) S.prov = SLUG[p.get('contratista')];
    if (p.get('dependencia')) S.dep = p.get('dependencia');
    if (p.get('q')) S.q = p.get('q');
  }
  function escribirURL() {
    const p = new URLSearchParams();
    if (S.ambito !== DEF.ambito) p.set('entidad', S.ambito);
    if (S.corte !== DEF.corte) p.set('periodo', S.corte);
    if (S.prov) p.set('contratista', Object.keys(SLUG).find((k) => SLUG[k] === S.prov));
    if (S.dep) p.set('dependencia', S.dep);
    if (S.q) p.set('q', S.q);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
  }

  const coincide = (r, q) => { const t = norm(q).trim(); return !t || t.split(/\s+/).every((w) => r._txt.includes(w)); };
  const pasa = (r, salvo) =>
    (salvo === 'ambito' || AMBITO[S.ambito].test(r)) &&
    (salvo === 'corte' || CORTE[S.corte].test(r)) &&
    (salvo === 'prov' || !S.prov || r.contratista === S.prov) &&
    (salvo === 'dep' || !S.dep || r.entidad === S.dep) &&
    (salvo === 'q' || coincide(r, S.q));
  const filtrar = (salvo) => ROWS.filter((r) => pasa(r, salvo));

  // ---------- Utilidades DOM / SVG ----------
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  }
  const ctx = document.createElement('canvas').getContext('2d');
  function ancho(t, size = 12, peso = 400) { ctx.font = `${peso} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`; return ctx.measureText(t).width; }
  function recortar(t, max, size = 12, peso = 400) {
    if (ancho(t, size, peso) <= max) return t;
    let s = t;
    while (s.length > 1 && ancho(s + '…', size, peso) > max) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }
  function marcas(max, n = 4) {
    if (!(max > 0)) return [0, 1];
    const crudo = max / n, p = 10 ** Math.floor(Math.log10(crudo)), m = crudo / p;
    const paso = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    const out = [];
    for (let v = 0; v < max + paso * 0.999; v += paso) out.push(v);
    return out;
  }
  // Barra vertical con esquinas superiores redondeadas
  const pathArriba = (x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h)); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
  // Barra horizontal con el extremo derecho redondeado
  const pathDerecha = (x, y, w, h, r) => { r = Math.max(0, Math.min(r, h / 2, w)); return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; };

  // ---------- Tooltip (hover con mouse, toque en pantallas táctiles) ----------
  const tip = $('#tip');
  let tipFijo = false;
  function tipMostrar(html, x, y) {
    tip.innerHTML = html;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y + 14;
    if (left + r.width > innerWidth - 8) left = x - r.width - 14;
    if (left < 8) left = Math.max(8, (innerWidth - r.width) / 2);
    if (top + r.height > innerHeight - 8) top = y - r.height - 14;
    if (top < 8) top = 8;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }
  function tipOcultar() { tip.hidden = true; tipFijo = false; }
  function conTip(nodo, html, alClic) {
    nodo.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tipMostrar(html(), e.clientX, e.clientY); });
    nodo.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !tipFijo) tipOcultar(); });
    nodo.addEventListener('focus', () => { const b = nodo.getBoundingClientRect(); tipMostrar(html(), b.left + b.width / 2, b.top + b.height / 2); });
    nodo.addEventListener('blur', tipOcultar);
    nodo.addEventListener('click', (e) => {
      e.stopPropagation();
      if (alClic) { tipOcultar(); alClic(); return; }
      tipFijo = true;
      tipMostrar(html(), e.clientX, e.clientY);
    });
    nodo.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nodo.dispatchEvent(new MouseEvent('click')); } });
  }
  document.addEventListener('click', tipOcultar);
  addEventListener('scroll', () => { if (!tip.hidden) tipOcultar(); }, { passive: true });

  const tipDesglose = (titulo, grupos, extra = '') => {
    const filas = grupos.filter((g) => g.v > 0)
      .map((g) => `<div class="tip-r"><i style="background:${COLOR(g.k)}"></i><span>${esc(CORTO[g.k])} <span class="tip-s">(${g.n})</span></span><span>${copCorto(g.v)}</span></div>`).join('');
    const tot = grupos.reduce((s, g) => s + g.v, 0), n = grupos.reduce((s, g) => s + g.n, 0);
    return `<div class="tip-t">${esc(titulo)}</div>${filas}<div class="tip-tot"><span>${plural(n, 'contrato', 'contratos')}</span><span>${copCorto(tot)}</span></div>${extra}`;
  };
  const porContratista = (rows) => KEYS.map((k) => { const a = rows.filter((r) => r.contratista === k); return { k, v: sum(a), n: a.length }; });

  // ---------- Filtros ----------
  const selAmbito = $('#f-ambito'), selCorte = $('#f-corte'), selProv = $('#f-prov'), selDep = $('#f-dep'), inpQ = $('#f-q');
  function opciones(sel, items, valor) {
    sel.innerHTML = items.map(([v, l]) => `<option value="${esc(v)}"${v === valor ? ' selected' : ''}>${esc(l)}</option>`).join('');
    sel.value = valor;
  }
  function pintarFiltros() {
    const cuenta = (salvo, test) => filtrar(salvo).filter(test).length;
    opciones(selAmbito, Object.entries(AMBITO).map(([k, o]) => [k, `${o.label} (${cuenta('ambito', o.test)})`]), S.ambito);
    opciones(selCorte, Object.entries(CORTE).map(([k, o]) => [k, `${o.label} (${cuenta('corte', o.test)})`]), S.corte);
    const bp = filtrar('prov');
    opciones(selProv, [['', `Los cuatro contratistas (${bp.length})`], ...KEYS.map((k) => [k, `${k} (${bp.filter((r) => r.contratista === k).length})`])], S.prov);
    const bd = filtrar('dep'), g = new Map();
    for (const r of bd) { const x = g.get(r.entidad) || { n: 0, v: 0 }; x.n++; x.v += r.valor; g.set(r.entidad, x); }
    if (S.dep && !g.has(S.dep)) g.set(S.dep, { n: 0, v: -1 });
    const deps = [...g.entries()].sort((a, b) => b[1].v - a[1].v);
    opciones(selDep, [['', `Todas (${deps.length})`], ...deps.map(([k, x]) => [k, `${k} (${x.n})`])], S.dep);
    if (inpQ.value !== S.q) inpQ.value = S.q;

    const chips = [];
    if (S.ambito !== DEF.ambito) chips.push(['ambito', AMBITO[S.ambito].label]);
    if (S.corte !== DEF.corte) chips.push(['corte', CORTE[S.corte].label]);
    if (S.prov) chips.push(['prov', S.prov]);
    if (S.dep) chips.push(['dep', S.dep]);
    if (S.q) chips.push(['q', `«${S.q}»`]);
    $('#chips').innerHTML = chips.map(([k, l]) => `<button type="button" class="chip" data-k="${k}" aria-label="Quitar filtro ${esc(l)}"><b>${esc(l)}</b><span class="x" aria-hidden="true">×</span></button>`).join('');
  }
  function cambiar(k, v) { S[k] = v; limite = 30; render(); }
  selAmbito.addEventListener('change', () => cambiar('ambito', selAmbito.value));
  selCorte.addEventListener('change', () => cambiar('corte', selCorte.value));
  selProv.addEventListener('change', () => cambiar('prov', selProv.value));
  selDep.addEventListener('change', () => cambiar('dep', selDep.value));
  let tq;
  inpQ.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => cambiar('q', inpQ.value.trim()), 200); });
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) cambiar(b.dataset.k, DEF[b.dataset.k]); });
  $('#limpiar').addEventListener('click', () => { Object.assign(S, DEF); limite = 30; render(); });

  // ---------- Resumen y KPI ----------
  function pintarKPI(rows) {
    const n = rows.length, tot = sum(rows);
    const porProv = porContratista(rows).sort((a, b) => b.v - a.v);
    let frase = `<b>${plural(n, 'contrato', 'contratos')}</b> por <b>${copLargo(tot)}</b>, ${CORTE[S.corte].frase}, de ${AMBITO[S.ambito].frase}`;
    if (S.dep) frase += ` · ${esc(S.dep)}`;
    frase += '.';
    if (n && !S.prov && porProv[0].v > 0) frase += ` ${esc(porProv[0].k)} concentra el <b>${pct(porProv[0].v / tot)}</b> del valor.`;
    if (!n) frase = 'No hay contratos con estos filtros. Pruebe ampliar el periodo o la entidad.';
    $('#resumen').innerHTML = frase;

    $('#k-n').textContent = nf.format(n);
    const cortes = [['Firmado en 2026', 'firmados en 2026'], ['Adjudicado sin firma', 'sin firma'], ['Vigente en 2026 (firmado antes)', 'vigentes de años anteriores']]
      .map(([c, l]) => [rows.filter((r) => r.corte === c).length, l]).filter(([c]) => c > 0);
    $('#k-n-sub').textContent = cortes.length > 1 ? cortes.map(([c, l]) => `${c} ${l}`).join(' · ') : (n ? `${plural(rows.filter((r) => r.modificaciones_2026 > 0).length, 'con', 'con')} modificaciones en 2026` : '');

    const [vn, vu] = partes(tot);
    $('#k-valor').innerHTML = n ? `${vn}<span class="kpi-unit">${vu}</span>` : '$0';
    $('#k-valor-sub').textContent = n ? `Promedio ${copCorto(tot / n)} por contrato` : '';

    const dir = rows.filter((r) => /directa/i.test(r.modalidad));
    $('#k-directa').textContent = n ? pct(dir.length / n) : '—';
    $('#k-directa-sub').textContent = n ? `${dir.length} de ${n} contratos · ${pct(tot ? sum(dir) / tot : 0)} del valor` : '';

    const mayor = rows.reduce((m, r) => (!m || r.valor > m.valor ? r : m), null);
    const card = $('#k-mayor-card');
    card.dataset.id = mayor ? mayor.id : '';
    if (mayor) {
      const [mn, mu] = partes(mayor.valor);
      $('#k-mayor').innerHTML = `${mn}<span class="kpi-unit">${mu}</span>`;
      $('#k-mayor-sub').textContent = `${CORTO[mayor.contratista]} · ${mayor.entidad}`;
    } else { $('#k-mayor').textContent = '—'; $('#k-mayor-sub').textContent = ''; }
  }
  const abrirMayor = () => { if ($('#k-mayor-card').dataset.id) abrirDetalle($('#k-mayor-card').dataset.id); };
  $('#k-mayor-card').addEventListener('click', abrirMayor);
  $('#k-mayor-card').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirMayor(); } });

  // ---------- Gráfica 1: participación por contratista ----------
  function grafParticipacion() {
    const base = filtrar('prov'), cont = $('.chart-share');
    cont.innerHTML = '';
    const grupos = porContratista(base), tot = sum(base);
    const W = cont.clientWidth, H = 40;
    if (!tot) { cont.innerHTML = '<p class="vacio">Sin contratos con estos filtros.</p>'; $('#share-list').innerHTML = ''; return; }
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': grupos.map((g) => `${g.k}: ${pct(g.v / tot)}`).join(', ') }, cont);
    const id = 'clip-share';
    svgEl('rect', { x: 0, y: 0, width: W, height: H, rx: 8 }, svgEl('clipPath', { id }, svgEl('defs', {}, svg)));
    const g = svgEl('g', { 'clip-path': `url(#${id})` }, svg);
    const vis = grupos.filter((x) => x.v > 0), gap = 2, util = W - gap * (vis.length - 1);
    let x = 0;
    for (const s of vis) {
      const w = Math.max(2, (s.v / tot) * util);
      const r = svgEl('rect', { x, y: 0, width: w, height: H, fill: COLOR(s.k), class: 'hit', tabindex: 0, role: 'button', 'aria-label': `${s.k}: ${copLargo(s.v)}`, opacity: S.prov && S.prov !== s.k ? 0.3 : 1 }, g);
      conTip(r, () => tipDesglose(s.k, [s], `<div class="tip-s">${pct(s.v / tot)} del valor · toque para filtrar</div>`), () => cambiar('prov', S.prov === s.k ? '' : s.k));
      const etiqueta = pct(s.v / tot);
      if (w > ancho(etiqueta, 13, 700) + 14) {
        svgEl('text', { x: x + 8, y: H / 2 + 4.5, fill: TINTA(s.k), 'font-size': 13, 'font-weight': 700, 'pointer-events': 'none', opacity: S.prov && S.prov !== s.k ? 0.5 : 1 }, g).textContent = etiqueta;
      }
      x += w + gap;
    }
    $('#share-list').innerHTML = grupos.map((s) => `
      <li><button type="button" class="share-item${S.prov && S.prov !== s.k ? ' atenuado' : ''}" data-k="${esc(s.k)}" aria-pressed="${S.prov === s.k}">
        <i style="background:${COLOR(s.k)}"></i>
        <span class="share-name">${esc(s.k)}<span class="share-n">${plural(s.n, 'contrato', 'contratos')}</span></span>
        <span class="share-val">${copCorto(s.v)}<span class="share-pct">${pct(s.v / tot)}</span></span>
      </button></li>`).join('');
  }
  $('#share-list').addEventListener('click', (e) => { const b = e.target.closest('.share-item'); if (b) cambiar('prov', S.prov === b.dataset.k ? '' : b.dataset.k); });

  // ---------- Gráfica 2: valor en el tiempo (barras apiladas) ----------
  function grafTiempo(rows) {
    const cont = $('.chart-tiempo');
    cont.innerHTML = '';
    const con = rows.filter((r) => r.fecha_referencia);
    if (!con.length) { cont.innerHTML = '<p class="vacio">Sin contratos con estos filtros.</p>'; return; }
    const mensual = con.every((r) => r.fecha_referencia.startsWith('2026'));
    let cubetas;
    if (mensual) {
      cubetas = MESES.map((m, i) => ({ k: `2026-${String(i + 1).padStart(2, '0')}`, corto: m.charAt(0).toUpperCase(), largo: m, titulo: `${m.charAt(0).toUpperCase() + m.slice(1)} 2026` }));
      $('#g-tiempo-titulo').textContent = 'Valor firmado por mes · 2026';
    } else {
      const ys = con.map((r) => +r.fecha_referencia.slice(0, 4));
      cubetas = [];
      for (let y = Math.min(...ys); y <= 2026; y++) cubetas.push({ k: String(y), corto: `'${String(y).slice(2)}`, largo: String(y), titulo: `Firmados en ${y}` });
      $('#g-tiempo-titulo').textContent = 'Valor según el año de firma';
    }
    const clave = mensual ? (r) => r.fecha_referencia.slice(0, 7) : (r) => r.fecha_referencia.slice(0, 4);
    for (const c of cubetas) { const a = con.filter((r) => clave(r) === c.k); c.grupos = porContratista(a); c.tot = sum(a); c.n = a.length; }

    const W = cont.clientWidth, H = W < 480 ? 230 : 270;
    const max = Math.max(...cubetas.map((c) => c.tot));
    const ticks = marcas(max, W < 480 ? 3 : 4), top = ticks[ticks.length - 1];
    const ml = Math.ceil(Math.max(...ticks.map((t) => ancho(copCorto(t), 11)))) + 8;
    const m = { t: 22, r: 4, b: 24, l: ml }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const y = (v) => m.t + ih - (v / top) * ih;
    const banda = iw / cubetas.length, bw = Math.max(6, Math.min(banda * 0.66, 44));
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Valor por ${mensual ? 'mes' : 'año'}; detalle en la tabla de contratos` }, cont);
    for (const t of ticks) {
      svgEl('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: t === 0 ? 'var(--axis)' : 'var(--grid)', 'stroke-width': 1 }, svg);
      svgEl('text', { x: m.l - 8, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink-2)', style: 'font-variant-numeric:tabular-nums' }, svg).textContent = copCorto(t);
    }
    const iMax = cubetas.findIndex((c) => c.tot === max);
    cubetas.forEach((c, i) => {
      const x = m.l + banda * i + (banda - bw) / 2;
      let acum = 0;
      const vis = c.grupos.filter((g) => g.v > 0);
      vis.forEach((g, j) => {
        const y0 = y(acum), y1 = y(acum + g.v);
        const h = Math.max(1, y0 - y1 - (acum > 0 ? 2 : 0));
        if (j === vis.length - 1) svgEl('path', { d: pathArriba(x, y0 - (acum > 0 ? 2 : 0) - h, bw, h, 4), fill: COLOR(g.k) }, svg);
        else svgEl('rect', { x, y: y0 - (acum > 0 ? 2 : 0) - h, width: bw, height: h, fill: COLOR(g.k) }, svg);
        acum += g.v;
      });
      const lbl = banda < 30 ? c.corto : c.largo;
      svgEl('text', { x: m.l + banda * i + banda / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink-2)' }, svg).textContent = lbl;
      if (i === iMax && max > 0) {
        const t = copCorto(max);
        const tx = Math.min(Math.max(x + bw / 2, m.l + ancho(t, 11, 650) / 2), W - ancho(t, 11, 650) / 2);
        svgEl('text', { x: tx, y: y(max) - 7, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 650, fill: 'var(--ink)' }, svg).textContent = t;
      }
      if (c.n) {
        const hit = svgEl('rect', { x: m.l + banda * i, y: m.t - 12, width: banda, height: ih + 12, fill: 'transparent', class: 'hit', tabindex: 0, 'aria-label': `${c.titulo}: ${copLargo(c.tot)}` }, svg);
        conTip(hit, () => tipDesglose(c.titulo, c.grupos));
      }
    });
  }

  // ---------- Gráfica 3: entidades contratantes ----------
  function grafEntidades() {
    const cont = $('.chart-entidades'), base = filtrar('dep');
    cont.innerHTML = '';
    if (!base.length) { cont.innerHTML = '<p class="vacio">Sin contratos con estos filtros.</p>'; return; }
    const W = cont.clientWidth, ancha = W >= 720;
    const map = new Map();
    for (const r of base) { if (!map.has(r.entidad)) map.set(r.entidad, []); map.get(r.entidad).push(r); }
    let filas = [...map.entries()].map(([k, a]) => ({ k, grupos: porContratista(a), tot: sum(a), n: a.length })).sort((a, b) => b.tot - a.tot);
    const N = ancha ? 14 : 8;
    if (filas.length > N + 1) {
      const resto = filas.slice(N), a = base.filter((r) => resto.some((f) => f.k === r.entidad));
      filas = filas.slice(0, N).concat({ k: `Otras ${resto.length} entidades`, otras: true, grupos: porContratista(a), tot: sum(a), n: a.length });
    }
    const labelW = ancha ? Math.min(280, W * 0.3) : 0;
    const valW = 74, barH = ancha ? 16 : 14;
    const rowH = ancha ? 32 : 44;
    const x0 = labelW + (ancha ? 12 : 0), iw = W - x0 - valW;
    const max = Math.max(...filas.map((f) => f.tot)) || 1;
    const H = filas.length * rowH + 4;
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Valor por entidad contratante' }, cont);
    filas.forEach((f, i) => {
      const top = i * rowH;
      const by = ancha ? top + (rowH - barH) / 2 : top + 20;
      const dim = S.dep && S.dep !== f.k ? 0.3 : 1;
      const g = svgEl('g', { opacity: dim }, svg);
      const nombre = recortar(f.k, ancha ? labelW : W - 8, 12.5, f.k === S.dep ? 700 : 500);
      svgEl('text', { x: ancha ? labelW : 0, y: ancha ? top + rowH / 2 + 4.5 : top + 13, 'text-anchor': ancha ? 'end' : 'start', 'font-size': 12.5, 'font-weight': f.k === S.dep ? 700 : 500, fill: f.otras ? 'var(--ink-2)' : 'var(--ink)' }, g).textContent = nombre;
      let x = x0;
      const vis = f.grupos.filter((s) => s.v > 0);
      vis.forEach((s, j) => {
        const w = Math.max(1.5, (s.v / max) * iw - (j > 0 ? 2 : 0));
        if (j > 0) x += 2;
        if (j === vis.length - 1) svgEl('path', { d: pathDerecha(x, by, w, barH, 4), fill: COLOR(s.k) }, g);
        else svgEl('rect', { x, y: by, width: w, height: barH, fill: COLOR(s.k) }, g);
        x += w;
      });
      svgEl('text', { x: x + 6, y: by + barH / 2 + 4, 'font-size': 11.5, 'font-weight': 600, fill: 'var(--ink-2)', style: 'font-variant-numeric:tabular-nums' }, g).textContent = copCorto(f.tot);
      const hit = svgEl('rect', { x: 0, y: top, width: W, height: rowH, fill: 'transparent', class: f.otras ? '' : 'hit', tabindex: f.otras ? null : 0, role: f.otras ? null : 'button', 'aria-label': `${f.k}: ${copLargo(f.tot)}` }, svg);
      conTip(hit, () => tipDesglose(f.k, f.grupos, f.otras ? '' : '<div class="tip-s">Toque para filtrar por esta entidad</div>'),
        f.otras ? null : () => cambiar('dep', S.dep === f.k ? '' : f.k));
    });
  }

  // ---------- Gráfica 4: distribución del tamaño de los contratos ----------
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
  const etiquetaPot = (p) => (p >= 12 ? `$${nf.format(10 ** (p - 12))} bill.` : p >= 9 ? `$${nf.format(10 ** (p - 9))} mil M` : p >= 6 ? `$${nf.format(10 ** (p - 6))} M` : `$${nf.format(10 ** p)}`);
  function grafDistribucion(rows) {
    const cont = $('.chart-dist');
    cont.innerHTML = '';
    const pos = rows.filter((r) => r.valor > 0), ceros = rows.length - pos.length;
    $('#dist-nota').textContent = `Escala logarítmica: cada marca multiplica el valor por 10.${ceros ? ` ${plural(ceros, 'contrato con valor $0 no se muestra', 'contratos con valor $0 no se muestran')}.` : ''}`;
    if (!pos.length) { cont.innerHTML = '<p class="vacio">Sin contratos con estos filtros.</p>'; return; }
    const W = cont.clientWidth, chico = W < 560;
    const facetas = KEYS.map((k) => ({ k, a: pos.filter((r) => r.contratista === k).sort((x, y) => x.valor - y.valor) })).filter((f) => f.a.length);
    const lo = Math.floor(Math.log10(Math.min(...pos.map((r) => r.valor)))), hi = Math.ceil(Math.log10(Math.max(...pos.map((r) => r.valor))));
    const p0 = Math.min(lo, hi - 1), p1 = Math.max(hi, lo + 1);
    const m = { l: 8, r: 12 }, labelH = 20, stripH = chico ? 46 : 54, gapF = 10, ejeH = 22;
    const H = facetas.length * (labelH + stripH + gapF) + ejeH;
    const iw = W - m.l - m.r;
    const x = (v) => m.l + ((Math.log10(v) - p0) / (p1 - p0)) * iw;
    const rad = chico ? 4.5 : 5.5;
    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Distribución del valor de cada contrato por contratista' }, cont);
    const yEje = facetas.length * (labelH + stripH + gapF);
    const paso = (p1 - p0) > 5 && chico ? 2 : 1;
    for (let p = p0; p <= p1; p++) {
      svgEl('line', { x1: x(10 ** p), x2: x(10 ** p), y1: 0, y2: yEje - gapF, stroke: 'var(--grid)' }, svg);
      if ((p - p0) % paso === 0) {
        const t = etiquetaPot(p);
        svgEl('text', { x: Math.min(Math.max(x(10 ** p), m.l + ancho(t, 11) / 2), W - ancho(t, 11) / 2), y: yEje + 12, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink-2)' }, svg).textContent = t;
      }
    }
    facetas.forEach((f, i) => {
      const top = i * (labelH + stripH + gapF);
      const med = f.a.length % 2 ? f.a[(f.a.length - 1) / 2].valor : (f.a[f.a.length / 2 - 1].valor + f.a[f.a.length / 2].valor) / 2;
      const tt = svgEl('text', { x: m.l, y: top + 14, 'font-size': 12.5, fill: 'var(--ink)' }, svg);
      svgEl('tspan', { 'font-weight': 700 }, tt).textContent = chico ? CORTO[f.k] : f.k;
      svgEl('tspan', { fill: 'var(--ink-2)', dx: 6 }, tt).textContent = `${plural(f.a.length, 'contrato', 'contratos')} · mediana ${copCorto(med)}`;
      const y0 = top + labelH, cy = y0 + stripH / 2;
      svgEl('rect', { x: m.l, y: y0, width: iw, height: stripH, rx: 8, fill: 'var(--plane)' }, svg);
      svgEl('line', { x1: x(med), x2: x(med), y1: y0 + 3, y2: y0 + stripH - 3, stroke: 'var(--ink-2)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      for (const r of f.a) {
        const jy = cy + (hash(r.id) - 0.5) * (stripH - 2 * rad - 8);
        const c = svgEl('circle', { cx: x(r.valor), cy: jy, r: rad, fill: COLOR(f.k), stroke: 'var(--surface)', 'stroke-width': 1.5, class: 'hit', tabindex: 0, role: 'button', 'aria-label': `${r.referencia || r.id}: ${copLargo(r.valor)}` }, svg);
        conTip(c, () => `<div class="tip-t">${copLargo(r.valor)}</div><div>${esc(r.entidad)}</div><div class="tip-s">${esc(r.referencia || r.id)} · ${fecha(r.fecha_referencia)}</div><div class="tip-s">Toque para ver el detalle</div>`,
          () => abrirDetalle(r.id));
      }
    });
  }

  // ---------- Tabla y tarjetas ----------
  const pill = (k) => `<span class="pill" style="--c:${COLOR(k)}">${esc(CORTO[k])}</span>`;
  function ordenar(rows) {
    const { k, dir } = orden;
    return rows.slice().sort((a, b) => {
      const va = a[k] ?? '', vb = b[k] ?? '';
      const c = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb), 'es');
      return c * dir || b.valor - a.valor;
    });
  }
  function pintarTabla(rows) {
    const ord = ordenar(rows), vis = ord.slice(0, limite);
    $('#t-count').textContent = rows.length ? `${plural(rows.length, 'contrato', 'contratos')} · ${copLargo(sum(rows))}. Toque uno para ver el detalle.` : '';
    $('#t-vacio').hidden = rows.length > 0;
    $('#t-tarjetas').innerHTML = vis.map((r) => `
      <li><button type="button" class="tarjeta" data-id="${esc(r.id)}" style="--c:${COLOR(r.contratista)}">
        <span class="t-top">${pill(r.contratista)}<span>${fecha(r.fecha_referencia)}</span></span>
        <strong class="t-valor">${cop(r.valor)}</strong>
        <span class="t-ent">${esc(r.entidad)}</span>
        <span class="t-obj">${esc(r.objeto)}</span>
        <span class="t-pie"><span class="etq">${esc(r.estado)}</span>${r.corte !== 'Firmado en 2026' ? `<span class="etq">${esc(r.corte)}</span>` : ''}${r.modificaciones_2026 ? `<span class="etq">${plural(r.modificaciones_2026, 'modificación', 'modificaciones')} en 2026</span>` : ''}</span>
      </button></li>`).join('');
    $('#t-body').innerHTML = vis.map((r) => `
      <tr data-id="${esc(r.id)}" tabindex="0">
        <td class="fec">${fecha(r.fecha_referencia)}</td>
        <td>${pill(r.contratista)}</td>
        <td>${esc(r.entidad)}<span class="ref">${esc(r.referencia || r.id)}</span></td>
        <td class="obj"><span>${esc(r.objeto)}</span></td>
        <td class="num"><b>${cop(r.valor)}</b></td>
        <td>${esc(r.estado)}</td>
        <td class="num">${r.modificaciones_2026 || '—'}</td>
      </tr>`).join('');
    const mas = $('#t-mas');
    mas.hidden = rows.length <= limite;
    mas.textContent = `Mostrar ${Math.min(30, rows.length - limite)} más (de ${rows.length - limite} restantes)`;
    document.querySelectorAll('.tabla th[data-sort]').forEach((th) => {
      if (th.dataset.sort === orden.k) th.setAttribute('aria-sort', orden.dir > 0 ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    });
    const sel = $('#t-orden'), v = `${orden.k}:${orden.dir}`;
    if ([...sel.options].some((o) => o.value === v)) sel.value = v;
  }
  $('#t-mas').addEventListener('click', () => { limite += 30; pintarTabla(filtrar()); });
  $('#t-tarjetas').addEventListener('click', (e) => { const b = e.target.closest('.tarjeta'); if (b) abrirDetalle(b.dataset.id); });
  $('#t-body').addEventListener('click', (e) => { const tr = e.target.closest('tr'); if (tr) abrirDetalle(tr.dataset.id); });
  $('#t-body').addEventListener('keydown', (e) => { const tr = e.target.closest('tr'); if (tr && e.key === 'Enter') abrirDetalle(tr.dataset.id); });
  function ordenarPor(k) {
    if (orden.k === k) orden.dir *= -1;
    else { orden.k = k; orden.dir = k === 'valor' || k === 'fecha_referencia' || k === 'modificaciones_2026' ? -1 : 1; }
    pintarTabla(filtrar());
  }
  document.querySelectorAll('.tabla th[data-sort]').forEach((th) => {
    th.addEventListener('click', () => ordenarPor(th.dataset.sort));
    th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ordenarPor(th.dataset.sort); } });
  });
  $('#t-orden').addEventListener('change', (e) => { const [k, d] = e.target.value.split(':'); orden.k = k; orden.dir = +d; pintarTabla(filtrar()); });

  // CSV (separador ; y BOM para que Excel en español lo abra bien)
  $('#descargar').addEventListener('click', () => {
    const cols = ['id', 'referencia', 'contratista', 'nit_contratista', 'ambito', 'entidad', 'entidad_secop', 'nit_entidad', 'corte', 'fecha_firma', 'fecha_inicio', 'fecha_fin', 'estado', 'modalidad', 'tipo', 'valor', 'modificaciones_2026', 'objeto', 'url'];
    const q = (v) => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = [cols.join(';'), ...ordenar(filtrar()).map((r) => cols.map((c) => q(r[c])).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'contratacion-valle-2026.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // ---------- Detalle ----------
  const dlg = $('#detalle');
  function abrirDetalle(id) {
    const r = POR_ID.get(id);
    if (!r) return;
    $('#d-titulo').innerHTML = `${pill(r.contratista)}<br>${esc(r.entidad)}`;
    const mods = MODS.get(id) || [];
    const dato = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    $('#d-cuerpo').innerHTML = `
      <div><div class="d-valor">${cop(r.valor)}</div><div class="sub">${esc(copLargo(r.valor))} · valor reportado en SECOP II, incluye adiciones</div></div>
      <div><p class="d-h">Objeto</p><p class="d-obj">${esc(r.objeto)}</p></div>
      <dl class="d-grid">
        ${dato('Referencia', esc(r.referencia || '—'))}
        ${dato('ID SECOP', esc(r.id))}
        ${dato('Estado', esc(r.estado))}
        ${dato('Periodo', esc(r.corte))}
        ${dato('Firma', fecha(r.fecha_firma))}
        ${dato('Inicio', fecha(r.fecha_inicio))}
        ${dato('Terminación', fecha(r.fecha_fin))}
        ${dato('Modalidad', esc(r.modalidad))}
        ${dato('Tipo', esc(r.tipo))}
        ${dato('Entidad en SECOP', esc(r.entidad_secop))}
        ${dato('NIT entidad', esc(r.nit_entidad))}
        ${dato('NIT contratista', esc(r.nit_contratista))}
      </dl>
      ${mods.length ? `<div><p class="d-h">Modificaciones en 2026 (${mods.length})</p><ul class="d-mods">${mods.map((m) => `<li><b>${fecha(m.fecha)} · ${esc(m.tipo)}</b>${esc(m.descripcion)}</li>`).join('')}</ul></div>` : ''}
      ${r.url ? `<a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">Ver el proceso en SECOP II ↗</a>` : ''}`;
    tipOcultar();
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    $('#d-cerrar').focus();
  }
  const cerrar = () => (typeof dlg.close === 'function' ? dlg.close() : dlg.removeAttribute('open'));
  $('#d-cerrar').addEventListener('click', cerrar);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) cerrar(); });

  // ---------- Depuración ----------
  function pintarDepuracion() {
    const m = D.meta;
    $('#dep-resumen').innerHTML = `Se descargaron <b>${nf.format(m.registros_descargados)}</b> registros de SECOP II para los cuatro contratistas. Quedan <b>${nf.format(m.contratos_publicados)}</b> contratos del periodo 2026. Las reglas de depuración excluyeron <b>${nf.format(m.registros_excluidos)}</b> registros; los otros ${nf.format(m.fuera_de_periodo)} son contratos firmados y terminados antes de 2026.`;
    $('#dep-grid').innerHTML = m.reglas.map((r) => `
      <li class="dep-card ${r.registros ? 'activo' : 'cero'}">
        <strong>${nf.format(r.registros)}</strong>
        <span class="dep-m">${esc(r.motivo)}</span>
        <span class="dep-v">${r.registros ? `${copLargo(r.valor)} fuera de las cifras` : 'No se encontraron'}</span>
      </li>`).join('');
    $('#dep-lista').innerHTML = D.depuracion.map((e) => `
      <li><span class="dep-mot">${esc(e.motivo)}</span>
        <span>${e.contratista ? pill(e.contratista) : ''} <b>${esc(e.referencia || e.id)}</b> · ${esc(e.entidad)}</span>
        <span class="tip-s">${esc(e.estado)} · ${cop(e.valor)}${e.fecha ? ` · firmado ${fecha(e.fecha)}` : ''}${e.detalle ? ` · ${esc(e.detalle)}` : ''}</span></li>`).join('');
  }

  // ---------- Render ----------
  let ultimoAncho = 0;
  function graficas(rows) { grafParticipacion(); grafTiempo(rows); grafEntidades(); grafDistribucion(rows); }
  function render() {
    tipOcultar();
    const rows = filtrar();
    pintarFiltros();
    pintarKPI(rows);
    graficas(rows);
    pintarTabla(rows);
    escribirURL();
    ultimoAncho = document.querySelector('main').clientWidth;
  }
  let raf;
  new ResizeObserver(() => {
    const w = document.querySelector('main').clientWidth;
    if (w === ultimoAncho) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { ultimoAncho = w; graficas(filtrar()); });
  }).observe(document.querySelector('main'));

  const corte = D.meta.corte_datos.slice(0, 10), gen = D.meta.descargado.slice(0, 10);
  $('#corte').textContent = `Datos de SECOP II actualizados en datos.gov.co el ${fecha(corte)} · descargados el ${fecha(gen)}`;
  leerURL();
  pintarDepuracion();
  render();
  $('#app').setAttribute('aria-busy', 'false');
})();
