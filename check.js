/* =========================================================================
   check.js — Autotest del motor de analisis de opiniones (sin navegador).
   Ejecuta: node check.js   ->  exit 0 si todo pasa, exit 1 si algo falla.
   ========================================================================= */
'use strict';

const { analizarLocal, analizarLote, resumir, detectarTema } = require('./assets/app.js');

let pasadas = 0, fallidas = 0;
function ok(nombre, cond) {
  if (cond) { pasadas++; console.log('  OK  ' + nombre); }
  else { fallidas++; console.log('  XX  ' + nombre); }
}

console.log('== Clasificacion de sentimiento ==');
ok('opinion claramente positiva', analizarLocal('Excelente producto, muy contento, lo recomiendo').sentimiento === 'positivo');
ok('opinion claramente negativa', analizarLocal('Pesimo servicio, todo un desastre y muy lento').sentimiento === 'negativo');
ok('opinion neutral / mixta', analizarLocal('El pedido llego el martes por la manana').sentimiento === 'neutral');
ok('intensificador refuerza el score', analizarLocal('muy bueno').score >= analizarLocal('bueno').score);

console.log('== Deteccion de urgencia ==');
ok('negativa urgente se marca', analizarLocal('Urgente, necesito un reembolso, el producto no funciona').urgente === true);
ok('positiva nunca es urgente', analizarLocal('Todo excelente, muy contento').urgente === false);

console.log('== Deteccion de temas ==');
ok('detecta tema de envio', detectarTema(['el', 'envio', 'llego', 'tarde']) === 'Envio / entrega');
ok('detecta tema de precio', detectarTema(['muy', 'caro', 'el', 'precio']) === 'Precio');
ok('detecta atencion al cliente', detectarTema(['mala', 'atencion', 'sin', 'respuesta']) === 'Atencion al cliente');

console.log('== Analisis por lote ==');
const lote = analizarLote(['Excelente, todo perfecto', '', '   ', 'Pesimo, muy lento y caro']);
ok('ignora lineas vacias', lote.length === 2);
ok('cada item tiene sentimiento y tema', lote.every((it) => it.sentimiento && it.tema));

console.log('== Resumen / agregacion ==');
const r = resumir(analizarLote([
  'Excelente producto, muy contento',
  'Buenisimo, lo recomiendo',
  'Pesimo servicio, muy lento',
  'El envio llego el jueves',
]));
ok('cuenta el total correcto', r.total === 4);
ok('porcentajes suman ~100 o menos por redondeo', (r.pos + r.neu + r.neg) >= 99 && (r.pos + r.neu + r.neg) <= 101);
ok('detecta al menos 2 positivas', r.cont.positivo >= 2);
ok('devuelve lista de temas ordenada', Array.isArray(r.temas) && r.temas.length >= 1);

console.log('== Robustez ==');
ok('lote vacio no rompe', analizarLote([]).length === 0);
ok('resumir vacio no rompe', resumir([]).total === 0);

console.log('\nResultado: ' + pasadas + ' pasadas, ' + fallidas + ' fallidas.');
process.exit(fallidas === 0 ? 0 : 1);
