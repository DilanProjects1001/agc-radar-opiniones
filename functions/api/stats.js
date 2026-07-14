/* =========================================================================
   Pages Function: GET /api/stats
   Devuelve un resumen de las opiniones guardadas en D1 (evidencia de la BD).
   ========================================================================= */
export async function onRequestGet({ env }) {
  const json = (o, s = 200) =>
    new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  if (!env || !env.DB || typeof env.DB.prepare !== 'function') return json({ error: 'BD no disponible' }, 503);

  try {
    const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM opiniones').first();
    const porSent = await env.DB.prepare(
      'SELECT sentimiento, COUNT(*) AS n FROM opiniones GROUP BY sentimiento'
    ).all();
    return json({ total: (total && total.n) || 0, porSentimiento: (porSent && porSent.results) || [] });
  } catch (e) {
    return json({ error: 'Fallo la consulta', detalle: String(e) }, 500);
  }
}
