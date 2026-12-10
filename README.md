# Contratación 2026 · Gobernación del Valle y contratistas recurrentes

Tablero ciudadano con **datos abiertos de SECOP II** sobre los contratos 2026 de la Gobernación del Valle del Cauca (y, como comparación, de sus entidades departamentales y otras entidades públicas) con cuatro contratistas:

| Contratista | NIT |
|---|---|
| Innovatech E.I.C.E. (antes Impretics) | 890309152 |
| Fondo Mixto para la Promoción del Deporte, el Desarrollo Integral y la Gestión Social – GESPRODE | 800199735 |
| Recreavalle | 800215293 |
| Fundación Universidad del Valle | 800187151 |

**Sitio:** https://jlzmontenegro.github.io/contratacion-valle-2026/

Los filtros quedan en la dirección de la página, así que una consulta filtrada se puede compartir copiando el enlace.

## Fuentes

- [SECOP II – Contratos Electrónicos](https://www.datos.gov.co/d/jbjy-vk9h) (una fila por contrato; el valor ya incluye adiciones).
- [SECOP II – Adiciones](https://www.datos.gov.co/d/cb9c-h8sn) (modificaciones registradas en 2026).
- [SECOP II – Procesos](https://www.datos.gov.co/d/p6dx-8zbt) (fecha del proceso de los contratos adjudicados sin firma).

## Depuración

`scripts/build.js` aplica estas reglas y deja cada exclusión registrada en `docs/data/depuracion.json` (también visible en el sitio):

1. Un solo registro por contrato (`id_contrato`).
2. Se descartan contratos en **borrador**, **cancelados** o **cedidos**. Los estados «enviado proveedor» y «en aprobación» se **conservan** (adjudicados pendientes de firma).
3. Duplicados: mismo proceso y misma referencia; o contrato reemplazado (misma entidad, contratista, valor y objeto, firmados con menos de 90 días de diferencia). Se conserva el registro vigente.
4. Periodo 2026: firmados en 2026, adjudicados sin firma con proceso de 2026, y contratos firmados antes que siguen vigentes en 2026 (se excluyen los terminados anticipadamente antes de 2026).

## Actualizar los datos

Requiere Node.js 18 o superior, sin dependencias.

```bash
node scripts/fetch.js   # descarga desde datos.gov.co a data_raw/
node scripts/build.js   # depura y genera docs/data/
node scripts/serve.js   # vista local en http://localhost:8080
```

Luego se publican los cambios de `docs/` en la rama `main`.

## Estructura

```
docs/            sitio publicado en GitHub Pages
  index.html
  assets/        estilos y lógica (sin librerías externas)
  data/          contratos.json, modificaciones.json, depuracion.json, meta.json y datos.js
scripts/         descarga, depuración y servidor local
data_raw/        respuestas originales de la API de datos.gov.co
```

Sitio informativo no oficial. Las cifras dependen de lo que cada entidad reporta en SECOP II.
