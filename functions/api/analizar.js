/* =========================================================================
   Pages Function: POST /api/analizar
   Capa de IA: clasifica opiniones con Workers AI (sentimiento, tema, urgencia)
   y guarda el resultado en la base de datos D1. No requiere API keys externas.
   ========================================================================= */

const MODELO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const SENTS = ['positivo', 'neutral', 'negativo'];

export async function onRequestPost({ request, env }) {
  const json = (o, s = 200) =>
    new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  let cuerpo;
  try { cuerpo = await request.json(); } catch (e) { return json({ error: 'JSON invalido' }, 400); }

  const opiniones = Array.isArray(cuerpo && cuerpo.opiniones)
    ? cuerpo.opiniones.map((x) => String(x).trim()).filter(Boolean).slice(0, 30)
    : [];
  if (!opiniones.length) return json({ error: 'No se enviaron opiniones' }, 400);
  if (!env || !env.AI || typeof env.AI.run !== 'function') return json({ error: 'Motor de IA no disponible' }, 503);

  const lista = opiniones.map((t, i) => `${i + 1}. ${t}`).join('\n');
  const mensajes = [
    {
      role: 'system',
      content:
        'Eres un analista de opiniones de clientes. Clasificas cada opinion y devuelves SOLO un arreglo JSON valido. ' +
        'Para cada opinion incluye: "i" (numero), "sentimiento" (positivo, neutral o negativo), ' +
        '"tema" (una categoria breve en espanol, ej: Envio, Precio, Atencion al cliente, Calidad, Facilidad de uso) ' +
        'y "urgente" (true si es una queja que requiere accion inmediata, si no false). ' +
        'No agregues texto fuera del JSON.',
    },
    { role: 'user', content: `Opiniones:\n${lista}\n\nDevuelve el arreglo JSON:` },
  ];

  let crudo;
  try {
    const salida = await env.AI.run(MODELO, { messages: mensajes, max_tokens: 1200 });
    crudo = salida && (salida.response !== undefined ? salida.response : salida.result);
  } catch (e) {
    return json({ error: 'Fallo la generacion con IA', detalle: String(e) }, 502);
  }

  // Workers AI puede devolver ya un arreglo/objeto, o un texto con el JSON dentro.
  let arr = null;
  if (Array.isArray(crudo)) arr = crudo;
  else if (crudo && typeof crudo === 'object' && Array.isArray(crudo.items)) arr = crudo.items;
  else if (typeof crudo === 'string') arr = extraerJson(crudo);
  if (!arr) return json({ error: 'La IA no devolvio un JSON valido', crudo: String(crudo).slice(0, 300) }, 502);

  const items = opiniones.map((texto, idx) => {
    const found = arr.find((a) => Number(a.i) === idx + 1) || arr[idx] || {};
    const sentimiento = SENTS.includes(found.sentimiento) ? found.sentimiento : 'neutral';
    const tema = (found.tema && String(found.tema).slice(0, 40)) || 'General';
    const urgente = !!found.urgente;
    return { texto, sentimiento, tema, urgente };
  });

  // Persistencia opcional en D1 (no bloquea la respuesta si no esta configurada).
  let guardadas = 0;
  if (env.DB && typeof env.DB.prepare === 'function') {
    try {
      const stmt = env.DB.prepare(
        'INSERT INTO opiniones (texto, sentimiento, tema, urgente) VALUES (?, ?, ?, ?)'
      );
      await env.DB.batch(items.map((it) => stmt.bind(it.texto, it.sentimiento, it.tema, it.urgente ? 1 : 0)));
      guardadas = items.length;
    } catch (e) { /* si la tabla no existe, se omite el guardado */ }
  }

  return json({ items, guardadas, modelo: MODELO });
}

/** Extrae el primer arreglo JSON valido de un texto (tolerante a ruido del LLM). */
function extraerJson(txt) {
  if (!txt) return null;
  const ini = txt.indexOf('[');
  const fin = txt.lastIndexOf(']');
  if (ini === -1 || fin === -1 || fin <= ini) return null;
  try {
    const arr = JSON.parse(txt.slice(ini, fin + 1));
    return Array.isArray(arr) ? arr : null;
  } catch (e) { return null; }
}
