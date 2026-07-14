# Pruebas automaticas — Radar de Opiniones IA

El archivo `check.js` valida el motor de analisis **sin necesidad de navegador**.

## Como ejecutarlo

```bash
node check.js
```

Devuelve **exit 0** si todo pasa y **exit 1** si algo falla.

## Que se prueba (17 verificaciones)

1. **Clasificacion de sentimiento**
   - Opinion claramente positiva -> positivo.
   - Opinion claramente negativa -> negativo.
   - Opinion neutra / factual -> neutral.
   - Los intensificadores (muy, super...) refuerzan la puntuacion.

2. **Deteccion de urgencia**
   - Una queja negativa con palabras criticas (reembolso, no funciona...) se marca como urgente.
   - Una opinion positiva nunca se marca urgente.

3. **Deteccion de temas**
   - Reconoce Envio / entrega, Precio y Atencion al cliente por sus palabras clave.

4. **Analisis por lote**
   - Ignora lineas vacias.
   - Cada item recibe sentimiento y tema.

5. **Resumen / agregacion**
   - Cuenta el total correcto.
   - Los porcentajes suman ~100%.
   - Detecta la cantidad esperada de positivas.
   - Devuelve la lista de temas ordenada.

6. **Robustez**
   - Un lote vacio no rompe.
   - Resumir una lista vacia no rompe.

## Resultado de la ultima corrida

```
Resultado: 17 pasadas, 0 fallidas.
EXIT=0
```

## Evaluacion visual

La interfaz se captura con Edge headless (perfil aislado) en `ui_shots/iter_1.png`
y se revisa manualmente en cada iteracion con UI.
