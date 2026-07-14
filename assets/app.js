/* =========================================================================
   Radar de Opiniones IA — analisis de sentimiento y temas de clientes.
   Motor local (lexico en espanol) en JS puro, sin dependencias ni CDNs.
   Modo "IA en la nube" delega en Workers AI (backend) y se degrada solo.
   ========================================================================= */
'use strict';

/* ----------------------- Lexicos de sentimiento ------------------------- */
const POSITIVAS = new Set(('excelente genial buenisimo bueno buena rapido rapida contento contenta feliz encanta ' +
  'encanto perfecto perfecta recomiendo recomendado increible maravilloso fantastico comodo facil eficiente amable ' +
  'satisfecho satisfecha calidad util practico agil gracias mejor optimo funciona resuelve puntual limpio hermoso ' +
  'espectacular impecable barato economico').split(' '));
const NEGATIVAS = new Set(('malo mala pesimo pesima horrible terrible lento lenta caro carisimo defectuoso roto fallo ' +
  'falla error problema problemas tarde demora demorado esperando espera nunca nadie confuso confusa dificil complicado ' +
  'decepcion decepcionado decepcionada estafa mentira sucio feo peor inutil frustrante molesto enojado enojada queja ' +
  'reclamo devolver reembolso cancelar cancele no').split(' '));
const INTENSIF = new Set(('muy super demasiado tan realmente totalmente completamente').split(' '));
const URGENTES = ['urgent', 'urgente', 'ya', 'inmediato', 'reembolso', 'estafa', 'cancelar', 'demanda', 'no funciona',
  'no sirve', 'sin respuesta', 'llevo', 'semana esperando', 'nadie responde'];

/* Temas: palabra clave -> etiqueta legible. */
const TEMAS = [
  { et: 'Envio / entrega', claves: ['envio', 'entrega', 'llego', 'paqueteria', 'demora', 'tarde', 'reparto'] },
  { et: 'Atencion al cliente', claves: ['atencion', 'soporte', 'respuesta', 'responde', 'amable', 'trato', 'servicio'] },
  { et: 'Precio', claves: ['precio', 'caro', 'barato', 'economico', 'costo', 'oferta', 'reembolso'] },
  { et: 'Calidad del producto', claves: ['calidad', 'producto', 'material', 'roto', 'defectuoso', 'funciona', 'falla'] },
  { et: 'Facilidad de uso', claves: ['facil', 'dificil', 'confuso', 'intuitivo', 'usar', 'app', 'interfaz'] },
  { et: 'Rapidez', claves: ['rapido', 'lento', 'agil', 'veloz', 'demorado'] },
];

/* --------------------------- Utilidades --------------------------------- */
function normaliza(t) {
  return (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function palabras(t) {
  return normaliza(t).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(Boolean);
}

/** Clasifica una opinion: devuelve {sentimiento, score, tema, urgente}. */
function analizarLocal(texto) {
  const toks = palabras(texto);
  let score = 0, intens = 1;
  toks.forEach((w) => {
    if (INTENSIF.has(w)) { intens = 1.5; return; }
    if (POSITIVAS.has(w)) { score += 1 * intens; intens = 1; }
    else if (NEGATIVAS.has(w)) { score -= 1 * intens; intens = 1; }
    else intens = 1;
  });
  let sentimiento = 'neutral';
  if (score >= 1) sentimiento = 'positivo';
  else if (score <= -1) sentimiento = 'negativo';

  const norm = normaliza(texto);
  const urgente = sentimiento === 'negativo' && URGENTES.some((u) => norm.includes(u));

  return { sentimiento, score, tema: detectarTema(toks), urgente };
}

function detectarTema(toks) {
  const set = new Set(toks);
  let mejor = 'General', max = 0;
  TEMAS.forEach((t) => {
    const n = t.claves.reduce((a, c) => a + (set.has(c) ? 1 : 0), 0);
    if (n > max) { max = n; mejor = t.et; }
  });
  return mejor;
}

/** Analiza una lista de opiniones (texto crudo) y devuelve items enriquecidos. */
function analizarLote(lineas) {
  return lineas
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((texto, i) => Object.assign({ id: i, texto }, analizarLocal(texto)));
}

/** Agrega estadisticas para el tablero. */
function resumir(items) {
  const total = items.length || 1;
  const cont = { positivo: 0, neutral: 0, negativo: 0 };
  const temas = {};
  let urgentes = 0;
  items.forEach((it) => {
    cont[it.sentimiento]++;
    temas[it.tema] = (temas[it.tema] || 0) + 1;
    if (it.urgente) urgentes++;
  });
  const temasOrden = Object.entries(temas).map(([et, n]) => ({ et, n })).sort((a, b) => b.n - a.n);
  return {
    total: items.length,
    pos: Math.round((cont.positivo / total) * 100),
    neu: Math.round((cont.neutral / total) * 100),
    neg: Math.round((cont.negativo / total) * 100),
    cont, temas: temasOrden, urgentes,
  };
}

/* ----------------------------- Interfaz --------------------------------- */
const $ = (s) => document.querySelector(s);
let itemsActuales = [];
let filtro = 'todas';
let motor = 'local';

const EJEMPLOS = [
  'El producto llego rapidisimo y funciona excelente, muy contento con la compra.',
  'Pesimo servicio, llevo una semana esperando respuesta y nadie responde.',
  'La app esta bien pero es un poco confusa de usar al principio.',
  'Excelente atencion al cliente, muy amables y resolvieron mi problema.',
  'El envio llego tarde y el paquete venia roto, muy decepcionado.',
  'Buena calidad por el precio, lo recomiendo.',
  'Urgente, necesito un reembolso, el producto no funciona para nada.',
  'Todo perfecto, entrega puntual y facil de usar.',
  'El precio me parece un poco caro comparado con la competencia.',
  'Soporte lento pero al final me ayudaron.',
];

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function ejecutarAnalisis() {
  const bruto = $('#inputOpiniones').value;
  const lineas = bruto.split('\n');
  const limpio = lineas.map((l) => l.trim()).filter(Boolean);
  if (limpio.length === 0) {
    $('#avisoEntrada').textContent = 'Escribe o pega al menos una opinion (una por linea).';
    return;
  }
  $('#avisoEntrada').textContent = '';
  $('#tablero').classList.add('oculto');
  $('#cargando').classList.remove('oculto');

  // Analisis local (siempre disponible).
  let items = analizarLote(limpio);

  if (motor === 'ia') {
    try {
      const resp = await fetch('/api/analizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opiniones: limpio }),
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      if (Array.isArray(data.items) && data.items.length) {
        items = data.items.map((it, i) => ({
          id: i, texto: it.texto,
          sentimiento: ['positivo', 'neutral', 'negativo'].includes(it.sentimiento) ? it.sentimiento : 'neutral',
          tema: it.tema || 'General',
          urgente: !!it.urgente,
        }));
      }
    } catch (e) {
      $('#avisoEntrada').textContent = 'IA en la nube no disponible: se muestran resultados del motor local.';
    }
  }

  itemsActuales = items;
  $('#cargando').classList.add('oculto');
  render();
}

function render() {
  const r = resumir(itemsActuales);
  $('#tablero').classList.remove('oculto');

  $('#kpiTotal').textContent = r.total;
  $('#kpiPos').textContent = r.pos + '%';
  $('#kpiNeg').textContent = r.neg + '%';
  $('#kpiUrg').textContent = r.urgentes;

  dibujarDonut(r);
  dibujarBarras(r.temas);
  dibujarLista();
}

function dibujarDonut(r) {
  const svg = $('#donut');
  const partes = [
    { k: 'positivo', v: r.cont.positivo, color: getVar('--pos') },
    { k: 'neutral', v: r.cont.neutral, color: getVar('--neu') },
    { k: 'negativo', v: r.cont.negativo, color: getVar('--neg') },
  ];
  const total = r.total || 1;
  const R = 44, C = 2 * Math.PI * R, cx = 60, cy = 60;
  let offset = 0;
  let html = '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="' + getVar('--bg-elev') + '" stroke-width="16"/>';
  partes.forEach((p) => {
    if (p.v === 0) return;
    const frac = p.v / total;
    const len = frac * C;
    html += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + p.color +
      '" stroke-width="16" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-offset) +
      '" transform="rotate(-90 60 60)"/>';
    offset += len;
  });
  html += '<text x="60" y="56" text-anchor="middle" fill="' + getVar('--texto') +
    '" font-size="20" font-weight="800">' + total + '</text>';
  html += '<text x="60" y="72" text-anchor="middle" fill="' + getVar('--texto-suave') + '" font-size="9">opiniones</text>';
  svg.innerHTML = html;

  const ley = $('#leyendaDonut');
  const nombres = { positivo: 'Positivas', neutral: 'Neutrales', negativo: 'Negativas' };
  ley.innerHTML = partes.map((p) =>
    '<li><span class="punto" style="background:' + p.color + '"></span>' + nombres[p.k] +
    '<span class="val">' + p.v + ' (' + Math.round((p.v / total) * 100) + '%)</span></li>').join('');
}

function dibujarBarras(temas) {
  const cont = $('#barrasTemas');
  if (!temas.length) { cont.innerHTML = '<p class="ayuda">Sin temas detectados.</p>'; return; }
  const max = temas[0].n || 1;
  cont.innerHTML = temas.slice(0, 6).map((t) => {
    const pct = Math.round((t.n / max) * 100);
    return '<div class="barra-fila"><span class="barra-lbl" title="' + esc(t.et) + '">' + esc(t.et) +
      '</span><div class="barra-track"><div class="barra-fill" style="width:' + pct + '%"></div></div>' +
      '<span class="barra-val">' + t.n + '</span></div>';
  }).join('');
}

function dibujarLista() {
  const cont = $('#listaOpiniones');
  const vis = itemsActuales.filter((it) => filtro === 'todas' || it.sentimiento === filtro);
  if (!vis.length) { cont.innerHTML = '<p class="ayuda">No hay opiniones en esta categoria.</p>'; return; }
  const nombres = { positivo: 'Positiva', neutral: 'Neutral', negativo: 'Negativa' };
  cont.innerHTML = vis.map((it) =>
    '<div class="op ' + it.sentimiento + '"><div class="barra-sent"></div><div class="op-body">' +
    '<div class="op-texto">' + esc(it.texto) + '</div><div class="op-meta">' +
    '<span class="tag ' + it.sentimiento + '">' + nombres[it.sentimiento] + '</span>' +
    '<span class="tag tema">' + esc(it.tema) + '</span>' +
    (it.urgente ? '<span class="tag urgente">⚠ Requiere atencion</span>' : '') +
    '</div></div></div>').join('');
}

function getVar(nombre) {
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim() || '#888';
}

/* ------------------------------ Eventos --------------------------------- */
function iniciar() {
  $('#btnAnalizar').addEventListener('click', ejecutarAnalisis);
  $('#btnEjemplo').addEventListener('click', () => {
    $('#inputOpiniones').value = EJEMPLOS.join('\n');
    $('#avisoEntrada').textContent = '';
  });
  $('#btnLimpiar').addEventListener('click', () => {
    $('#inputOpiniones').value = '';
    itemsActuales = [];
    $('#tablero').classList.add('oculto');
    $('#avisoEntrada').textContent = '';
  });
  $('#modoLocal').addEventListener('click', () => cambiarMotor('local'));
  $('#modoIA').addEventListener('click', () => cambiarMotor('ia'));
  $('#filtros').addEventListener('click', (e) => {
    const b = e.target.closest('.filtro'); if (!b) return;
    filtro = b.dataset.f;
    document.querySelectorAll('.filtro').forEach((x) => x.classList.toggle('activo', x === b));
    dibujarLista();
  });

  if (/[?&]demo=1/.test(location.search)) {
    $('#inputOpiniones').value = EJEMPLOS.join('\n');
    ejecutarAnalisis();
  }
}

function cambiarMotor(m) {
  motor = m;
  $('#modoLocal').classList.toggle('activo', m === 'local');
  $('#modoIA').classList.toggle('activo', m === 'ia');
}

if (typeof document !== 'undefined' && document.getElementById('btnAnalizar')) {
  iniciar();
}

/* Exporta el nucleo para pruebas con Node (check.js). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { analizarLocal, analizarLote, resumir, detectarTema, palabras };
}
