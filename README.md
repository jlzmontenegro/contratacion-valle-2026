# Contratación 2024–2026 · Gobernación del Valle y contratistas recurrentes

Tablero ciudadano con **datos abiertos de SECOP II** sobre los contratos 2024, 2025 y 2026 de la Gobernación del Valle del Cauca (y, como comparación, de sus entidades departamentales y otras entidades públicas) con cuatro contratistas:

| Contratista | NIT |
|---|---|
| Innovatech E.I.C.E. (antes Impretics) | 890309152 |
| Fondo Mixto para la Promoción del Deporte, el Desarrollo Integral y la Gestión Social – GESPRODE | 800199735 |
| Recreavalle | 800215293 |
| Fundación Universidad del Valle | 800187151 |

**Sitio:** https://jlzmontenegro.github.io/contratacion-valle-2026/

Se puede ver cada año por separado o los tres juntos, con una gráfica que compara los años por contratista. Los filtros quedan en la dirección de la página, así que una consulta filtrada se puede compartir copiando el enlace.

## Fuentes

- [SECOP II – Contratos Electrónicos](https://www.datos.gov.co/d/jbjy-vk9h) (una fila por contrato; el valor ya incluye adiciones).
- [SECOP II – Adiciones](https://www.datos.gov.co/d/cb9c-h8sn) (modificaciones registradas en 2026).
- [SECOP II – Procesos](https://www.datos.gov.co/d/p6dx-8zbt) (fecha del proceso de los contratos adjudicados sin firma).

## Depuración

`scripts/build.js` aplica estas reglas y deja cada exclusión registrada en `docs/data/depuracion.json` (también visible en el sitio):

1. Un solo registro por contrato (`id_contrato`).
2. Se descartan contratos en **borrador**, **cancelados** o **cedidos**. Los estados «enviado proveedor» y «en aprobación» se **conservan** (adjudicados pendientes de firma).
3. Duplicados: mismo proceso y misma referencia; o contrato reemplazado (misma entidad, contratista, valor y objeto, con menos de 90 días de diferencia; incluye copias sin firma de contratos que sí se firmaron). Se conserva el registro vigente.
4. Periodo 2024–2026, año por año: firmados en el año, adjudicados sin firma con proceso del año, y contratos firmados antes que siguen vigentes ese año (no cuentan como vigentes los terminados anticipadamente o cerrados antes de ese año). Los adjudicados sin firma de procesos anteriores a 2024 quedan fuera.

## Actualización automática

La tarea [Actualizar datos de SECOP II](.github/workflows/actualizar-datos.yml) corre todos los días a las 6:00 p. m. (hora de Colombia): descarga los datos, los depura y publica el sitio si algo cambió. Si datos.gov.co falla o devuelve bastantes menos contratos que la vez anterior, la tarea se detiene y el sitio conserva los últimos datos buenos. También se puede correr a mano desde la pestaña **Actions** del repositorio, con el botón **Run workflow**.

## Actualizar los datos a mano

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
