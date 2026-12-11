// Depura los datos descargados de SECOP II y genera los JSON que usa el sitio (docs/data/).
// Uso: node scripts/build.js
const fs = require('fs'), path = require('path');
const RAW = path.join(__dirname, '..', 'data_raw');
const OUT = path.join(__dirname, '..', 'docs', 'data');
const leer = (f) => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
const C = leer('contratos.json');
const PROC = leer('procesos_sin_firma.json');
const MODS = leer('modificaciones.json');
const META = leer('meta.json');

// ---------- Catálogos ----------
// Gobernación del Valle del Cauca, sector central: NIT 890399029 (SECOP II también lo registra con dígitos extra)
const GOB = new Set(['890399029', '8903990295', '8903990291']);
// Entidades descentralizadas y órganos del Departamento del Valle
const DEP = {
  '805012896': 'Indervalle', '890308051': 'Infivalle', '800086201': 'INCIVA',
  '890399039': 'Biblioteca Departamental', '805018833': 'Unidad Ejecutora de Saneamiento',
  '800090735': 'Contraloría Departamental', '890326969': 'Incolballet',
  '800078402': 'Asamblea Departamental', '890399027': 'Beneficencia del Valle'
};
// Nombres que SECOP II registra de forma ambigua
const NOMBRE_NIT = { '8001136727': 'Gobernación del Tolima', '899999114': 'Gobernación de Cundinamarca' };
const PROV = {
  '890309152': 'Innovatech', '800199735': 'Fondo Mixto (GESPRODE)',
  '800215293': 'Recreavalle', '800187151': 'Fundación Univalle'
};
const DEPENDENCIA = [
  [/DADI/, 'Dpto. Adm. de Desarrollo Institucional'], [/INFRAESTRUCTURA/, 'Sec. de Infraestructura'],
  [/MOVILIDAD/, 'Sec. de Movilidad y Transporte'], [/PLANEACION/, 'Dpto. Adm. de Planeación'],
  [/JURIDICA/, 'Dpto. Adm. de Jurídica'], [/ETNICOS/, 'Sec. de Asuntos Étnicos'],
  [/VIVIENDA/, 'Sec. de Vivienda y Hábitat'], [/HACIENDA/, 'Dpto. Adm. de Hacienda'],
  [/TURISMO/, 'Sec. de Turismo'], [/EDUCACION/, 'Sec. de Educación'], [/MUJER/, 'Sec. de la Mujer'],
  [/CONVIVENCIA/, 'Sec. de Convivencia y Seguridad'], [/SECRETARIA GENERAL/, 'Secretaría General'],
  [/DESARROLLO ECONOMICO/, 'Sec. de Desarrollo Económico'], [/CULTURA/, 'Sec. de Cultura'],
  [/DESARROLLO SOCIAL/, 'Sec. de Desarrollo Social'], [/DESARROLLO RURAL/, 'Sec. de Desarrollo Rural'],
  [/TECNOLOG/, 'Sec. TIC'], [/IMPUESTOS/, 'UAE de Impuestos y Rentas'], [/SALUD/, 'Sec. de Salud'],
  [/AMBIENTE/, 'Sec. de Ambiente'], [/RIESGO/, 'Sec. de Gestión del Riesgo'], [/PAZ/, 'Sec. de Paz'],
  [/CASA DEL VALLE/, 'Casa del Valle'], [/CONTROL INTERNO/, 'Oficina de Control Interno'],
  [/TRANSPARENCIA/, 'Oficina de Transparencia'], [/CATASTRO/, 'Unidad de Catastro']
];
const SIGLAS = { IPC: 'IPC (Cali)', UNIAJC: 'UNIAJC', EMAVI: 'EMAVI', IMDERE: 'IMDERE', ICFES: 'ICFES', DAGMA: 'DAGMA', SENA: 'SENA' };
const MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'para', 'en', 'e']);
const sinTildes = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const titulo = (s) => {
  let t = s.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^SANTIAGO DE CALI\s+DISTRITO ESPECIAL\s*-\s*SECRETAR[IÍ]A/i, 'Alcaldía de Cali – Sec.');
  return t.split(' ').map((p, i) => {
    const up = p.toUpperCase().replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
    if (SIGLAS[up]) return SIGLAS[up];
    const lo = p.toLowerCase();
    if (i > 0 && MENORES.has(lo)) return lo;
    return lo.charAt(0).toUpperCase() + lo.slice(1);
  }).join(' ').replace(/\.$/, '').replace(/ - ICFES$/, ' (ICFES)').replace(/([A-Za-zÁÉÍÓÚÑáéíóúñ])\d+$/, '$1');
};
const entidadCorta = (c) => {
  if (GOB.has(c.nit_entidad)) {
    const n = sinTildes(c.nombre_entidad);
    for (const [re, name] of DEPENDENCIA) if (re.test(n)) return name;
    return titulo(c.nombre_entidad);
  }
  return NOMBRE_NIT[c.nit_entidad] || DEP[c.nit_entidad] || titulo(c.nombre_entidad);
};
const ambito = (c) => (GOB.has(c.nit_entidad) ? 'Gobernación del Valle' : DEP[c.nit_entidad] ? 'Entidad departamental' : 'Otra entidad pública');
const d10 = (s) => (s || '').slice(0, 10);
const anio = (s) => (s || '').slice(0, 4);
const limpio = (s) => String(s || '').replace(/;/g, ',').replace(/\s+/g, ' ').trim();

// ---------- Periodo ----------
const ANIOS = ['2024', '2025', '2026'];
const PRIMERO = ANIOS[0];

// ---------- Reglas de depuración ----------
// Todas las reglas se listan en el sitio, aunque no excluyan ningún registro.
const REGLAS = {
  repetido: 'Registro repetido del mismo contrato',
  borrador: 'Contrato en borrador',
  cancelado: 'Contrato cancelado',
  cedido: 'Contrato cedido a otro contratista',
  dup_proceso: 'Duplicado: mismo proceso y referencia',
  reemplazado: 'Contrato reemplazado por uno idéntico',
  terminado: 'Terminado anticipadamente: no cuenta como vigente',
  sin_firma_viejo: `Adjudicado sin firma, de un proceso anterior a ${PRIMERO}`
};
const capital = (s) => { const t = String(s || '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const excluidos = [];
const excluir = (c, regla, detalle = '', parcial = false) => excluidos.push({
  id: c.id_contrato, referencia: limpio(c.referencia_del_contrato), contratista: PROV[c.documento_proveedor],
  entidad: entidadCorta(c), ambito: ambito(c), estado: capital(c.estado_contrato), valor: Number(c.valor_del_contrato) || 0,
  fecha: d10(c.fecha_de_firma) || '', regla, motivo: REGLAS[regla], detalle, parcial
});
const modsDe = new Map();
for (const m of MODS) { if (!modsDe.has(m.id_contrato)) modsDe.set(m.id_contrato, []); modsDe.get(m.id_contrato).push(m); }
const procesoDe = new Map(PROC.map((p) => [p.id_del_portafolio, p]));
// Fecha del contrato: la de firma o, si no se ha firmado, la de adjudicación del proceso
const fechaProceso = (c) => { const p = procesoDe.get(c.proceso_de_compra) || {}; return d10(p.fecha_adjudicacion || p.fecha_de_publicacion_del || p.fecha_de_ultima_publicaci); };
const fechaClave = (c) => d10(c.fecha_de_firma) || fechaProceso(c);

// Regla 1: un registro por contrato (id_contrato único; se conserva la versión más reciente)
const porId = new Map();
for (const c of C) {
  const prev = porId.get(c.id_contrato);
  if (!prev) porId.set(c.id_contrato, c);
  else {
    const nuevo = (c.ultima_actualizacion || '') > (prev.ultima_actualizacion || '') ? c : prev;
    excluir(nuevo === c ? prev : c, 'repetido');
    porId.set(c.id_contrato, nuevo);
  }
}
let vivos = [...porId.values()];

// Regla 2: estados que no son contratos válidos. "enviado Proveedor" y "En aprobación" SÍ se conservan
// (son adjudicaciones pendientes de firma).
vivos = vivos.filter((c) => {
  const k = (c.estado_contrato || '').toLowerCase();
  if (['borrador', 'cancelado', 'cedido'].includes(k)) { excluir(c, k); return false; }
  return true;
});

// Regla 3: duplicados. (a) mismo proceso y misma referencia; (b) misma entidad, contratista, valor y objeto,
// con menos de 90 días entre sus fechas (contrato reemplazado, o borrador sin firma de un contrato que sí se firmó).
// Se conserva el registro "vivo": firmado, no terminado y con valor.
const vitalidad = (c) => (c.fecha_de_firma ? 8 : 0) + (/terminado|cerrado/i.test(c.estado_contrato) ? 0 : 4) + (Number(c.valor_del_contrato) > 0 ? 2 : 0);
const mejor = (a, b) => (vitalidad(a) !== vitalidad(b) ? (vitalidad(a) > vitalidad(b) ? a : b) : (fechaClave(a) >= fechaClave(b) ? a : b));
const fuera = new Set();
const agrupar = (clave, motivo, mismoGrupo = () => true) => {
  const g = new Map();
  for (const c of vivos) { const k = clave(c); if (!k) continue; if (!g.has(k)) g.set(k, []); g.get(k).push(c); }
  for (const lista of g.values()) {
    if (lista.length < 2) continue;
    const keep = lista.reduce(mejor);
    for (const c of lista) if (c !== keep && !fuera.has(c.id_contrato) && mismoGrupo(c, keep)) {
      fuera.add(c.id_contrato);
      excluir(c, motivo, `Se conserva ${limpio(keep.referencia_del_contrato) || keep.id_contrato} (${keep.id_contrato}), ${keep.fecha_de_firma ? 'firmado el ' + d10(keep.fecha_de_firma) : 'sin firma'}`);
    }
  }
};
agrupar((c) => c.proceso_de_compra && `${c.proceso_de_compra}|${sinTildes(c.referencia_del_contrato).replace(/[^A-Z0-9]/g, '')}`, 'dup_proceso');
const dias = (a, b) => Math.abs(new Date(a || '1900-01-01') - new Date(b || '1900-01-01')) / 864e5;
agrupar((c) => `${c.nit_entidad}|${c.documento_proveedor}|${Number(c.valor_del_contrato)}|${sinTildes(c.objeto_del_contrato).replace(/[^A-Z0-9]/g, '').slice(0, 150)}`,
  'reemplazado', (c, keep) => dias(fechaClave(c), fechaClave(keep)) <= 90);
vivos = vivos.filter((c) => !fuera.has(c.id_contrato));

// Regla 4: periodo 2024–2026, año por año.
//  - Firmado en el año X: fecha de firma en X.
//  - Adjudicado sin firma en X: sin fecha de firma y proceso adjudicado en X.
//  - Vigente en X (firmado antes): firmado antes de X, con terminación pactada en X o después,
//    y sin terminación anticipada ni cierre registrados antes de X.
const TERMINACION = /termina(ci[oó]n)?\s+anticipad|terminar\s+anticipad|liquida(r|ci[oó]n)?\s+anticipad/i;
const terminadoAntesDe = (c, y) =>
  (/terminado|cerrado/i.test(c.estado_contrato) && d10(c.ultima_actualizacion) < `${y}-01-01`) ||
  (modsDe.get(c.id_contrato) || []).some((m) => TERMINACION.test(m.descripcion || '') && d10(m.fecharegistro) < `${y}-01-01`);
const rows = [];
for (const c of vivos) {
  const firma = d10(c.fecha_de_firma), fin = d10(c.fecha_de_fin_del_contrato);
  const fechaRef = firma || fechaProceso(c);
  const anioRef = anio(fechaRef);
  if (!firma && anioRef < PRIMERO) {
    excluir(c, 'sin_firma_viejo', `Proceso de ${fechaRef || 'fecha desconocida'}; plazo hasta ${fin || 'sin fecha'}`);
    continue;
  }
  const vigente = [], retirado = [];
  if (firma) for (const y of ANIOS) {
    if (firma < `${y}-01-01` && fin >= `${y}-01-01`) (terminadoAntesDe(c, y) ? retirado : vigente).push(y);
  }
  const enPeriodo = ANIOS.includes(anioRef) || vigente.length > 0;
  if (retirado.length) excluir(c, 'terminado', `Fin pactado ${fin}; no se cuenta como vigente en ${retirado.join(' y ')}`, enPeriodo);
  if (!enPeriodo) continue; // firmado y terminado antes de 2024: fuera del periodo
  const url = c.urlproceso && /^https:\/\//.test(c.urlproceso.url || '') ? c.urlproceso.url : '';
  rows.push({
    id: c.id_contrato,
    referencia: limpio(c.referencia_del_contrato),
    contratista: PROV[c.documento_proveedor],
    nit_contratista: c.documento_proveedor,
    ambito: ambito(c),
    entidad: entidadCorta(c),
    entidad_secop: limpio(c.nombre_entidad),
    nit_entidad: c.nit_entidad,
    sin_firma: !firma,
    fecha_firma: firma,
    fecha_referencia: fechaRef,
    anio: anioRef,
    vigente_en: vigente,
    fecha_inicio: d10(c.fecha_de_inicio_del_contrato),
    fecha_fin: fin,
    estado: capital(c.estado_contrato),
    valor: Number(c.valor_del_contrato) || 0,
    modalidad: c.modalidad_de_contratacion || '',
    tipo: c.tipo_de_contrato || '',
    objeto: limpio(c.objeto_del_contrato),
    url
  });
}
rows.sort((a, b) => b.valor - a.valor);
const ids = new Set(rows.map((r) => r.id));
const modificaciones = MODS.filter((m) => ids.has(m.id_contrato) && ANIOS.includes(anio(m.fecharegistro)))
  .map((m) => ({ id: m.id_contrato, fecha: d10(m.fecharegistro), tipo: m.tipo, descripcion: limpio(m.descripcion) }))
  .sort((a, b) => a.fecha.localeCompare(b.fecha));

if (!rows.length) throw new Error('La depuración no dejó ningún contrato: no se publican datos vacíos.');

// ---------- Salida ----------
fs.mkdirSync(OUT, { recursive: true });
const orden = Object.keys(REGLAS);
excluidos.sort((a, b) => orden.indexOf(a.regla) - orden.indexOf(b.regla) || b.valor - a.valor);
const totales = excluidos.filter((e) => !e.parcial);
const reglas = orden.map((k) => {
  const e = excluidos.filter((x) => x.regla === k);
  return { regla: k, motivo: REGLAS[k], registros: e.length, parciales: e.filter((x) => x.parcial).length, valor: e.filter((x) => !x.parcial).reduce((s, x) => s + x.valor, 0) };
});
const meta = {
  fuente: 'SECOP II – Contratos Electrónicos (jbjy-vk9h), Adiciones (cb9c-h8sn) y Procesos (p6dx-8zbt), datos.gov.co',
  anios: ANIOS,
  corte_datos: META.dataset_actualizado, descargado: META.descargado, generado: new Date().toISOString(),
  registros_descargados: C.length, contratos_publicados: rows.length, registros_excluidos: totales.length,
  fuera_de_periodo: C.length - rows.length - totales.length, reglas
};
const escribir = (f, d) => fs.writeFileSync(path.join(OUT, f), JSON.stringify(d, null, 1));
escribir('contratos.json', rows);
escribir('modificaciones.json', modificaciones);
escribir('depuracion.json', excluidos);
escribir('meta.json', meta);
// Copia en JS para que el sitio funcione también abriendo index.html sin servidor
fs.writeFileSync(path.join(OUT, 'datos.js'),
  `// Generado por scripts/build.js — no editar a mano\nwindow.DATOS=${JSON.stringify({ meta, contratos: rows, modificaciones, depuracion: excluidos })};\n`);

// ---------- Resumen en consola ----------
const suma = (a) => `${a.length} / $${a.reduce((s, r) => s + r.valor, 0).toLocaleString('es-CO')}`;
console.log('descargados', C.length, '| publicados', rows.length, '| excluidos', totales.length, '| ajustes parciales', excluidos.length - totales.length, '| fuera de periodo', meta.fuera_de_periodo);
for (const r of reglas) if (r.registros) console.log('  -', r.motivo, r.registros, r.parciales ? `(${r.parciales} parciales)` : '', r.valor.toLocaleString('es-CO'));
const gob = (r) => r.ambito === 'Gobernación del Valle';
for (const y of ANIOS) {
  console.log(y, '| Gob firmados', suma(rows.filter((r) => gob(r) && r.anio === y && !r.sin_firma)),
    '| Gob sin firma', suma(rows.filter((r) => gob(r) && r.anio === y && r.sin_firma)),
    '| Gob vigentes', suma(rows.filter((r) => gob(r) && r.vigente_en.includes(y))),
    '| Todas firmados', suma(rows.filter((r) => r.anio === y && !r.sin_firma)));
}
