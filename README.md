# 📡 Radar de Opiniones IA

**Demo en vivo:** https://agc-radar-opiniones.pages.dev

Un panel que **analiza las opiniones de tus clientes con IA**. Pegas comentarios,
reseñas o mensajes de soporte (uno por linea) y en segundos obtienes un tablero con:
el **sentimiento** de cada opinion (positivo / neutral / negativo), los **temas** mas
mencionados y las quejas **urgentes** que requieren atencion inmediata.

Convierte texto suelto de clientes en informacion que cualquier persona (aunque no sea
tecnica) puede leer de un vistazo.

![Captura del panel](ui_shots/iter_1.png)

---

## ✅ Que hace, en palabras simples

1. Pegas las opiniones de tus clientes, una por linea.
2. Pulsas **Analizar** y aparece un tablero con graficos.
3. Ves cuantas son positivas o negativas, de que hablan y cuales son urgentes.

Tiene dos motores:

- **Local (sin conexion):** clasifica con un diccionario de palabras en espanol,
  escrito en JavaScript puro. Funciona abriendo el archivo, sin internet.
- **IA en la nube:** envia las opiniones a un backend que usa un modelo de lenguaje
  (LLM) para una clasificacion mas fina, y **guarda los resultados en una base de datos**.
  No necesitas ninguna API key: usa Workers AI y D1 de Cloudflare.

Si el backend no esta disponible, el modo IA **se degrada solo** al motor local.

---

## ▶️ Como abrirlo y usarlo

**Opcion 1 — en vivo:** entra a https://agc-radar-opiniones.pages.dev, pulsa
**"Cargar ejemplos"** y luego **"Analizar opiniones"**.
Tambien puedes abrir [la demo automatica](https://agc-radar-opiniones.pages.dev/?demo=1).

**Opcion 2 — sin instalar nada:** abre el archivo `index.html` con doble clic (modo Local).

**Opcion 3 — backend en tu maquina:**

```bash
npx wrangler pages dev .
```

---

## 🧪 Pruebas

```bash
node check.js
```

Resultado actual: **17 pasadas, 0 fallidas** (exit 0). Detalle en [`SELFTEST.md`](SELFTEST.md).

Prueba real del backend en vivo (IA + base de datos):

```
POST /api/analizar  -> clasifica y guarda (respuesta: "guardadas": 3)
GET  /api/stats     -> {"total":3,"porSentimiento":[...]}
```

---

## 🧱 Stack y por que

| Capa | Tecnologia | Por que |
|------|-----------|---------|
| Interfaz | HTML + CSS + JavaScript puro (sin CDNs) | Autocontenida, se abre sin instalar nada |
| Graficos | SVG dibujado a mano en JS | Donut y barras sin librerias externas |
| Analisis local | Lexico de sentimiento en espanol | Funciona offline; base para el modo IA |
| Backend | Cloudflare Pages Functions | API REST `/api/analizar` y `/api/stats` |
| Capa de IA | Workers AI · `llama-3.3-70b-instruct` | Clasifica sin pedir API keys al usuario |
| Base de datos | Cloudflare D1 (SQLite) | Guarda cada opinion analizada; consultas de resumen |
| Despliegue | Cloudflare Pages (`agc-radar-opiniones`) | Demo en vivo publica con HTTPS |
| Calidad | `check.js` + `SELFTEST.md` | Evidencia verificable |

---

## 💼 Que requisito de empleo demuestra

Las ofertas reales de *AI Developer* y *AI Automation* (Upwork, LinkedIn, RemoteOK)
piden con fuerza creciente (NLP +155%, chatbots +71%, integracion de IA +178%):

- **Analisis de sentimiento y topic modeling (NLP)** ← nucleo del proyecto.
- **Integracion de LLMs con salida estructurada (JSON)** ← el backend obliga al modelo
  a devolver un arreglo JSON con sentimiento, tema y urgencia.
- **Dashboards para personas no tecnicas** ← KPIs y graficos claros.
- **Full-stack con base de datos y despliegue en la nube** ← Pages Functions + D1 en Cloudflare.

Es una herramienta pequena, honesta y funcional, del nivel esperado de un desarrollador
full-stack junior con enfoque en IA.

---

## 📂 Estructura

```
index.html                   Interfaz (una sola pagina)
assets/styles.css            Estilos
assets/app.js                Motor de analisis local + graficos + interfaz
functions/api/analizar.js    Backend: IA (Workers AI) + guardado en D1
functions/api/stats.js       Backend: resumen desde D1
schema.sql                   Esquema de la base de datos D1
wrangler.toml                Config de despliegue y bindings (AI + D1)
check.js                     Autotest del motor (node check.js)
SELFTEST.md                  Que se prueba y resultado
ui_shots/                    Capturas de la interfaz por iteracion
```

---

*Proyecto de portafolio · Ciclo "Herramientas Full-Stack con IA". Distinto del proyecto
anterior (DocuMente IA, asistente RAG de documentos).*
