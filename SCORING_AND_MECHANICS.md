# Criterio de Puntuación y Mecánicas: Krillion vs. Gambón

Este documento explica en detalle **cómo funciona exactamente la puntuación en el Krillion original (`https://krillion.io`)** (extraído de su código cliente, su `/faq` y sus respuestas reales en `/api/reveal`) y **qué hemos mantenido igual o adaptado en Gambón**.

---

## 1. Cómo funciona exactamente el Krillion original (`krillion.io`)

### A) Reglas de la partida (idénticas en Gambón)
- **Consignas por partida:** **7 preguntas al día**, iguales para todos los jugadores (`ROUNDS_PER_DAY = 7`).
- **Tiempos por consigna:**
  - **3 segundos** de previsualización (`PREVIEW_MS = 3000`) para leer la consigna antes de empezar.
  - **25 segundos** para escribir una respuesta válida (`ANSWER_MS = 25000`), con aviso de urgencia en los últimos **~3 segundos** (`<= 3050 ms`).
- **Reintentos:** Si la respuesta no se reconoce, el jugador **no pierde la ronda**; puede probar otras respuestas hasta acertar o agotar el reloj.
- **Sin bonus por velocidad:** Responder en el segundo 2 o en el segundo 24 da exactamente los mismos puntos; la puntuación solo depende del nivel de rareza (*tier*) de tu respuesta.
- **Profundidad:** Cada **1 punto equivale a 10 metros** de profundidad (`700 pts = -7.000 m`).

### B) Puntos fijos por nivel y bandas finales
En Krillion no existe una fórmula matemática continua en vivo: **cada respuesta reconocida pertenece a uno de 6 niveles fijos** (más el fallo):

| Nivel en `krillion.io` | Nombre en **Gambón** | Puntos | Profundidad | Emoji | Significado |
|---|---|---:|---:|:---:|---|
| *Plankton* | **Superficie** | **10** | 100 m | `🫧` | Respuesta evidente que todo el mundo piensa primero. |
| *Too Clever* | **Falsa rareza** | **15** | 150 m | `🤡` | La trampa «listilla»: parece rebuscada, pero mucha gente intenta lucirse con ella. |
| *Schooler* | **Aguas medias** | **30** | 300 m | `🐟` | Respuesta conocida y sólida, intermedia. |
| *Rare* | **Poco común** | **60** | 600 m | `🦑` | Respuesta poco habitual y meritoria. |
| *Deep Cut* | **Abisal** | **85** | 850 m | `🏮` | Conocimiento muy específico o poco frecuente. |
| *One in a Krillion* | **Nicho** | **100** | 1.000 m | `🌟` | Joya única elegida a mano para esa consigna. |
| *(Miss)* | **Sin captura** | **0** | 0 m | `⬛` | Tiempo agotado sin acierto. |

**Bandas de veredicto final (máximo: `700` puntos):**
- **`0–150`:** Superficie
- **`151–250`:** Aguas medias
- **`251–350`:** Poco común
- **`351–449`:** Abisal
- **`450+`:** Nicho

### C) Cómo asigna Krillion esos niveles a miles de respuestas
Según su código cliente (`c3.js`) y su `/faq`:
1. **No busca en Google ni recalcula puntuaciones durante la partida.** Todas las respuestas y sus niveles están **prefijados de antemano** antes de publicar la partida del día.
2. **Usa 4 criterios según el tipo de pregunta:**
   - **Frecuencia léxica (`Linguabase familiarity`):** Para palabras, objetos o animales, mide con qué frecuencia real aparece un término en textos leídos y escritos.
   - **Métricas externas de popularidad:** Votos de **IMDb** (cine/series), reseñas de **Goodreads** (libros) u oyentes mensuales en **Spotify** (música).
   - **LLM + revisión editorial manual:** En preguntas de clasificación abierta (*«un deporte donde se patea el balón»*, *«formas de medicina»*), agrega listas de diccionarios/enciclopedias y las clasifica con apoyo de LLM y revisión manual.
   - **Calibración con jugadores (`octoberPlayers` / `/api/calibration`):** Recoge estadísticas de partidas previas para detectar respuestas trampa (*Too Clever*) que sorprendentemente mucha gente escribe.
3. **El *One in a Krillion* (`100 pts`) no es simplemente la entrada más rara:** En listas de 80.000 o 195.000 opciones, el elemento más oscuro sería casi imposible de acertar. Por eso el creador elige **1 respuesta a mano** por su factor sorpresa, humor o ingenio (p. ej., *Burger King* como empresa de videojuegos en la edición del 24/11/2026).

---

## 2. Qué hemos mantenido igual y qué hemos cambiado en Gambón

### Lo que es 100 % idéntico a `krillion.io`
- **7 consignas por partida**, con reloj de **25 s** y reintentos ilimitados hasta el primer acierto. *(Nota: a petición del usuario, en Gambón eliminamos la cuenta atrás previa de 3 s para que el reloj de 25 s arranque directamente al cargar la pregunta).*
- **Mismos valores de puntos (`0 / 10 / 15 / 30 / 60 / 85 / 100`)**, **máximo de `700` puntos (`-7.000 m`)**, **mismos umbrales de bandas finales (`0–150`, `151–250`, `251–350`, `351–449`, `450+`)** y **mismos emojis**.
- **Misma estructura de cuadrícula al compartir:**
  ```text
  Gambón #N 🦐
  400

  🫧🤡🐟🦑🏮🌟🌟
  ```
- **Mecanismo de sugerencia al enviar (`ds-correction`):** Igual que en `krillion.io`, cuando te acercas suficientemente a una respuesta válida sin coincidir exactamente, no te la rechaza sin más: rellena la caja con la respuesta sugerida y te pide confirmar con `Enviar` (o editarla).

### Lo que hemos cambiado o añadido en Gambón frente a Krillion
1. **Nombres naturales de los tramos en español:**
   - Se sustituyeron calcos literales (*Plancton*, *Pasado de listo*, *Cardumen*) por nombres claros y naturales en castellano que mantienen la progresión marina: **Superficie (10)**, **Falsa rareza (15)**, **Aguas medias (30)**, **Poco común (60)**, **Abisal (85)** y **Nicho (100)**.
2. **Arquitectura cero-almacenamiento (banco dinámico en RAM y verificación en vivo):**
   - A petición del usuario, **Gambón no guarda ningún banco de respuestas en disco** (`data/banks/` fue eliminado por completo; `data/questions.json` ocupa apenas ~57 KB con solo los enunciados y sus reglas semánticas `liveRule`).
   - Al cargar las consignas del día (o en Modo Práctica), el navegador **precalienta respuestas únicamente en memoria RAM** consultando fuentes abiertas en la nube (Wikidata SPARQL acotado y World Bank ES API) y las clasifica dinámicamente en los **6 tramos** según percentiles y popularidad real (`wikibase:sitelinks`).
3. **Verificación multi-fuente en directo (pausando el reloj de 25 s) + Wikimedia Pageviews:**
   - Cuando introduces cualquier respuesta que no esté ya en la caché en RAM de la sesión, el temporizador de **25 s se detiene al instante** (`⏸ Reloj en pausa`) mientras el radar consulta en paralelo y sin claves API:
     1. **World Bank ES API** (países en español).
     2. **Wikipedia ES y EN** (búsqueda, redirecciones, categorías y extractos).
     3. **Wikidata (`wbsearchentities`, `wbgetentities` y `SPARQL ASK P31/P279*`)** con comprobación estricta de restricciones (provincia, país, director, letra inicial, sin salida al mar, no capital, etc.).
     4. **iTunes Catalog API y TVMaze API** (álbumes musicales y series españolas).
     5. **Wikimedia REST Pageviews API** (visitas reales en los últimos 30 días en Wikipedia en español combinadas con `sitelinks` para asignar los tramos **Superficie `10`**, **Falsa rareza `15`**, **Aguas medias `30`**, **Poco común `60`**, **Abisal `85`** y **Nicho `100`**).
     6. **Gemini API con Google Search Grounding (opcional):** si añades tu propia clave en *Reglas*, usa búsqueda real en Google para categorías abiertas o subjetivas.
4. **Tolerancia ampliada + chips de sugerencia en vivo:**
   - Acepta tildes omitidas, artículos iniciales (*el, la, los, las...*), plurales/singulares y redirecciones oficiales de Wikipedia al instante.
   - Si escribes una coincidencia parcial o errata tanto sobre la caché en RAM como sobre los resultados en vivo (p. ej. *"puerta alcala"*), el radar devuelve un chip clicable de sugerencia (*"Puerta de Alcalá"*) estilo `ds-correction`.
5. **Calendario `Europe/Madrid`, Modo Práctica ∞ y Dato Curioso:**
   - El cambio de día se sincroniza con medianoche de **Madrid** (en lugar de Nueva York `ET`).
   - Cada ronda revela un **dato explicativo breve en español** (1–2 frases).
   - Incluye **Modo Práctica ∞** con partidas aleatorias ilimitadas desde la pantalla principal.
