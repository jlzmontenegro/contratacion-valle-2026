// Descarga de datos abiertos SECOP II (datos.gov.co) para el tablero de contratación 2024–2026.
// Uso: node scripts/fetch.js            -> guarda en data_raw/
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'data_raw');
// Contratistas (NIT): Innovatech (antes Impretics), Fondo Mixto GESPRODE, Recreavalle, Fundación Universidad del Valle
const NITS = ['890309152', '800199735', '800215293', '800187151'];
const lista = (a) => a.map((x) => `'${x}'`).join(',');

// GET con reintentos: datos.gov.co a veces tarda en aceptar la conexión
async function obtener(url, intentos = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(120000) });
      const t = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${t.slice(0, 300)}`);
      return JSON.parse(t);
    } catch (e) {
      if (i >= intentos) throw e;
      console.warn(`reintento ${i} (${e.message})`);
      await new Promise((ok) => setTimeout(ok, 3000 * i));
    }
  }
}
async function q(ds, params) {
  const u = new URL(`https://www.datos.gov.co/resource/${ds}.json`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return obtener(u);
}
async function enLotes(ids, fn, n = 50) {
  let out = [];
  for (let i = 0; i < ids.length; i += n) out = out.concat(await fn(ids.slice(i, i + n)));
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  // Todo se descarga primero y solo se escribe al final, para no dejar archivos a medias si algo falla
  const salida = {};
  const guardar = (f, d) => { salida[f] = d; console.log(f, Array.isArray(d) ? d.length : ''); };
  const previo = (f) => { try { return JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); } catch { return null; } };

  // 1. Contratos SECOP II (una fila por contrato): firmados desde 2024, sin firma, o vigentes en 2024 o después
  const contratos = await q('jbjy-vk9h', {
    $where: `documento_proveedor in (${lista(NITS)}) AND (fecha_de_firma >= '2024-01-01' OR fecha_de_firma IS NULL OR fecha_de_fin_del_contrato >= '2024-01-01')`,
    $limit: '50000'
  });
  // Protección: si la API devuelve bastantes menos contratos que la última descarga, probablemente
  // respondió incompleto; se cancela para no publicar cifras recortadas (FORZAR=1 lo omite).
  const antes = (previo('contratos.json') || []).length;
  if (antes && contratos.length < antes * 0.9 && !process.env.FORZAR) {
    throw new Error(`La descarga trajo ${contratos.length} contratos y la anterior tenía ${antes}. Se cancela para no publicar datos incompletos.`);
  }
  guardar('contratos.json', contratos);

  // 2. Procesos de los contratos sin fecha de firma (para fechar los adjudicados pendientes de firma)
  const sinFirma = [...new Set(contratos.filter((c) => !c.fecha_de_firma).map((c) => c.proceso_de_compra).filter(Boolean))];
  const procesos = await enLotes(sinFirma, (ids) => q('p6dx-8zbt', {
    $select: 'id_del_portafolio,id_del_proceso,estado_del_procedimiento,adjudicado,fecha_de_publicacion_del,fecha_adjudicacion,fecha_de_ultima_publicaci,id_contrato',
    $where: `id_del_portafolio in (${lista(ids)})`, $limit: '50000'
  }));
  guardar('procesos_sin_firma.json', procesos);

  // 3. Modificaciones (otrosíes, adiciones, prórrogas, suspensiones, terminaciones) de esos contratos
  const ids = [...new Set(contratos.map((c) => c.id_contrato))];
  const mods = await enLotes(ids, (lote) => q('cb9c-h8sn', { $where: `id_contrato in (${lista(lote)})`, $limit: '50000' }));
  guardar('modificaciones.json', mods);

  // 4. Fecha de actualización del dataset en datos.gov.co
  const meta = await obtener('https://www.datos.gov.co/api/views/jbjy-vk9h.json');
  guardar('meta.json', { dataset_actualizado: new Date(meta.rowsUpdatedAt * 1000).toISOString(), descargado: new Date().toISOString() });

  for (const [f, d] of Object.entries(salida)) fs.writeFileSync(path.join(OUT, f), JSON.stringify(d));
  console.log('Descarga completa en', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
