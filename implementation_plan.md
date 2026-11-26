# Plan de Implementación — Clon Localizado de Krillion (`Krillón`)

> **Estado:** Fase 1 completada (inspección de `https://krillion.io`). **En espera de confirmación del usuario antes de escribir código (Fase 2).**

---

## ⚠️ Nota crítica de verificación (Fase 1)

Al inspeccionar directamente `https://krillion.io` (HTML en vivo, `/faq`, `/api/today`, `/api/reveal?date=2026-11-24` y los *bundles* JS/CSS de Next.js de producción; el navegador webview integrado devolvió el error interno `ISOLATED_WORLD_UNAVAILABLE`, por lo que la lógica cliente y los endpoints se verificaron directamente desde la web en producción), se comprobó que **Krillion NO es un juego de estimación numérica ni de proximidad/sliders**.

**Qué es exactamente `krillion.io`:**
Es un **juego diario de trivia por rareza / originalidad con respuesta de texto libre** (*"Seven prompts a day, same for everyone. Rare answers sink you deeper. Obvious ones barely count. One in a krillion."*).

Por ejemplo, las 7 consignas reales de hoy (`2026-11-24`, Día #132) en `krillion.io` son:
1. *"Name a sport where you're allowed to kick the ball"*
2. *"Name a country that has an A as its second letter"*
3. *"Name a city on an island (towns count too)"*
4. *"Name an album by an artist with more than 1 million monthly listeners on Spotify"*
5. *"Name an animal with webbed feet"*
6. *"Name a video game company"*
7. *"Name a form medicine comes in (like a pill)"*

En el prompt inicial se mencionaban ejemplos entre paréntesis propios de un juego de estimación numérica (p. ej., *"slider vs. typed input"*, *"proximity/accuracy"*, *"altura del Teide"*, *"longitud del Ebro"*). Para cumplir con la instrucción de replicar **al 100% las mecánicas exactas de `krillion.io`** y pausar antes de programar, a continuación se documentan **todas las reglas exactas extraídas de `krillion.io`** y la propuesta de adaptación española.

---

## 1. Mecánicas exactas extraídas de `https://krillion.io`

### 1.1 Estructura de la partida
- **Número exacto de preguntas por partida diaria:** **7 consignas (`ROUNDS_PER_DAY = 7`)**, idénticas para todos los jugadores ese día.
- **Un intento diario:** En modo diario solo se juega una vez al día (`"one dive per day. no second chances"`).
- **Reseteo diario:** En `krillion.io` se sincroniza con medianoche `America/New_York` (`ET`). En nuestra versión española se sincronizará con el **calendario de `Europe/Madrid`** (medianoche CET/CEST).

### 1.2 Formato de pregunta, entrada de texto y temporizador
- **Tipo de pregunta:** Consigna abierta en texto (*"Name a…" / "Nombra un/a…"*).
- **Formato de entrada:** Campo de texto libre (`<input>` con `MAX_ANSWER_LENGTH = 256` caracteres) y botón de envío (`DIVE` / *SUMERGIR* o `Enter`). No hay sliders, opciones múltiples ni límites numéricos.
- **Temporizador por pregunta:**
  - **Fase de previsualización (`PREVIEW_MS = 3000`):** **3 segundos** de cuenta atrás previa (`"descending · the clock starts in 3…2…1"`) antes de activar el reloj y el input.
  - **Fase de respuesta (`ANSWER_MS = 25000`):** **25 segundos** para introducir una respuesta válida.
  - Los últimos **~3 segundos (`<= 3050 ms`)** activan el estado de urgencia (`hot`) visual en el temporizador y la barra de tiempo.
- **Reintentos y bloqueo:**
  - Si la respuesta introducida **no está reconocida / no cumple la consigna**, el jugador **no queda bloqueado**: recibe aviso de rechazo (`"no echo. try again"` / motivo) y puede seguir probando respuestas mientras quede tiempo en el reloj de 25 s.
  - **Autocorrección opcional:** Si la respuesta se aproxima por un error tipográfico leve a un alias reconocido, puede mostrar una confirmación/corrección previa (`previewCorrection`) o aceptarla según preferencia.
  - La **primera respuesta aceptada** bloquea la ronda inmediatamente y pasa a la pantalla de resultado de la ronda (*feedback*).
  - Si el reloj llega a 0 sin respuesta válida, la ronda termina como fallo (`miss`, **0 puntos**).
  - **Sin bonificación por velocidad:** Responder más rápido no da puntos extra; la puntuación depende únicamente del nivel de rareza (*tier*) de la respuesta aceptada.

### 1.3 Sistema de puntuación y puntuación máxima
- **Puntuación por pregunta:** Discreta según el *tier* asignado a la respuesta aceptada (no hay fórmula continua ni porcentaje de error):
  - **Fallo / Tiempo agotado (`miss`):** **0 pts**
  - **Plankton (`plankton`):** **10 pts**
  - **Too Clever (`tooclever`):** **15 pts**
  - **Schooler (`schooler`):** **30 pts**
  - **Rare (`rare`):** **60 pts**
  - **Deep Cut (`deepcut`):** **85 pts**
  - **One in a Krillion (`krillion`):** **100 pts**
- **Puntuación máxima posible:** **700 puntos** (`MAX_DAY_SCORE = 700`, es decir, `7 × 100 pts`).
- **Metáfora de profundidad:** Cada **1 punto equivale a 10 metros** (`10 * score`), por lo que la puntuación máxima equivale a **7.000 metros** (`-7,000m`).

### 1.4 Sistema exacto de niveles / *tiers* (por respuesta y global)

#### A) Tiers por respuesta (en UI y cuadrícula de compartir)
| ID interno | Nombre original (`krillion.io`) | Traducción propuesta (ES) | Puntos | Profundidad | Emoji (Share) | Color oscuro (`krillion.io`) | Color alto contraste (`krillion.io`) | Descripción original |
|---|---|---|---:|---:|:---:|---|---|---|
| `plankton` | **Plankton** | **Plancton** | **10** | 100 m | `🫧` | `#8fa3c4` | `#d7e1f2` | *"The answer everyone blurts out."* |
| `tooclever` | **Too Clever** | **Pasado de listo** | **15** | 150 m | `🤡` | `#ff9f43` | `#ffb35c` | *"A famously “obscure” pick. Everyone reaches for it."* |
| `schooler` | **Schooler** | **Cardumen** | **30** | 300 m | `🐟` | `#4de3ff` | `#7deaff` | *"Solid — swims with the school."* |
| `rare` | **Rare** | **Rara** | **60** | 600 m | `🦑` | `#ff5252` | `#ff7bac` | *"Genuinely uncommon. Nice pull."* |
| `deepcut` | **Deep Cut** | **Abisal** | **85** | 850 m | `🏮` | `#9d7bff` | `#bfa7ff` | *"True obscurity. Few go this deep."* |
| `krillion` | **One in a Krillion** | **Uno entre un krillón** | **100** | 1.000 m | `🌟` | `#ffd166` | `#ffe08a` | *"The designated gem. Trench floor."* |
| `miss` | *(Sin acierto)* | **Sin captura** | **0** | 0 m | `⬛` | `#3d4f6e` | `#a3b6d6` | *"the clock beat you to it." / "never made it onto the reef."* |

> **Nota sobre la mecánica de *Too Clever* (15 pts):** Es una trampa clásica de `krillion.io`: respuestas que parecen muy rebuscadas pero que todo jugador que intenta hacerse el listo piensa enseguida, por lo que puntúan solo 15 pts (apenas por encima de *Plankton*).

#### B) Bandas de puntuación final (*"The Bearing"* / Veredicto final)
| Rango (`SCORE_BANDS`) | Tier asociado | Veredicto original (`krillion.io`) | Veredicto propuesto (ES) |
|---|---|---|---|
| **0–150** | `plankton` | *"Plankton. Plenty of ocean left down there."* | *"Plancton. Queda mucho océano por debajo."* |
| **151–250** | `schooler` | *"Schooler. Swimming with the school."* | *"Cardumen. Nadando con el grupo."* |
| **251–350** | `rare` | *"Rare. Below the thermocline. Nice."* | *"Rara. Por debajo de la termoclina. Buen ojo."* |
| **351–449** | `deepcut` | *"Deep cut. Seriously deep dive."* | *"Abisal. Una inmersión seriamente profunda."* |
| **450+** | `krillion` | *"One in a krillion. Trench dweller. Absurd."* | *"Uno entre un krillón. Habitante de la fosa. Absurdo."* |

### 1.5 Formato exacto de la cuadrícula para compartir (*Share Grid*)
En `krillion.io`, `buildShareText(dayNumber, score, tiers)` genera exactamente:
```text
Krillion #<dayNumber> 🦐
<score>

<emoji1><emoji2><emoji3><emoji4><emoji5><emoji6><emoji7>
```
Ejemplo:
```text
Krillion #132 🦐
385

🫧🤡🐟🦑🏮🌟⬛
```
*(En nuestra localización usaremos el nombre elegido del juego, p. ej. `Krillón #<dayNumber> 🦐`, manteniendo exactamente las 3 líneas de cabecera, puntuación numérica y cadena continua de 7 emojis).*

### 1.6 Post-partida: Explorador de respuestas (*"The Catch"*)
Al finalizar los 7 turnos, `krillion.io` muestra:
- Puntuación total (`score`) y profundidad equivalente (`-X.XXX m`).
- Registro gráfico de inmersión (*dive log*) por ronda.
- Tabla de bandas de puntuación (*the bearing*) resaltando la banda alcanzada.
- Botón de copiar resultado al portapapeles (*"Copiar resultado"*) y botón de **Modo Ilimitado / Práctica** (*"Seguir jugando ∞"*).
- Lista desplegable por cada una de las 7 preguntas (*"La captura / Todas las respuestas"*) con filtro por *tier* y buscador para explorar qué respuestas existían en cada nivel.

---

## 2. Arquitectura propuesta para la Fase 2 (Clon Editorial Español)

### 2.1 Stack técnico recomendado
- **Frontend:** Next.js / Vite + React + TypeScript (o React + Vite limpio, rápido y sin dependencias innecesarias, servible con servidor de desarrollo local).
- **Persistencia local (`localStorage`):**
  - Estado de la partida diaria en curso (para evitar hacer trampas recargando la página a mitad de los 25 s).
  - Historial diario por fecha `Europe/Madrid`, racha actual/máxima y estadísticas acumuladas.
  - Preferencia de tema (**Modo Claro / Modo Oscuro**).
- **Motor de juego compartido (`src/engine/`):**
  - Reloj diario determinista anclado a `Europe/Madrid` (`Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' })`).
  - **Modo Práctica (`Modo Práctica / Partida Aleatoria`):** Permite jugar rondas completas de 7 consignas aleatorias ilimitadas sin afectar la racha ni la partida diaria.
  - **Normalización lingüística en español:** Eliminación de diacríticos/tildes (`á -> a`, `ü -> u`, respetando `ñ` y permitiendo tolerancia `n`/`ñ` si conviene), minúsculas, limpieza de artículos iniciales opcionales (*el, la, los, las, un, una*) y signos de puntuación, más coincidencia por alias y corrección ortográfica leve (distancia Levenshtein `<= 1–2` según longitud para evitar falsos positivos).

### 2.2 Diseño Editorial Español Moderno (Cero Pixel Art)
- **Tipografía:** `Fraunces` (serif editorial expresiva para títulos, números grandes de puntuación y consignas) + `Plus Jakarta Sans` / `Inter` (sans-serif nítida para interfaz, controles y datos) + fuente tabular para temporizador y puntajes.
- **Paleta cálida española (Light / Dark Mode):**
  - Modo Claro: fondo alabastro `#FAF8F5`, tarjetas marfil/papel cálido `#FFFFFF` / `#F3EFE8`, texto carbón profundo `#1C1917`, bordes sutiles `#E5DFD5`.
  - Modo Oscuro: fondo carbón cálido `#141210` / `#1C1917`, superficies `#24201D`, texto crema `#FAF8F5`.
  - Acentos editoriales: Rojo terracota `#C83E37`, Oro azafrán `#D99B26`, Verde oliva `#3D6B52`, azul cobalto azulejo `#2B4C7E` para detalles sutiles.
  - Colores semánticos de *tiers* adaptados para máxima legibilidad sobre fondo claro y oscuro manteniendo el código visual y los emojis exactos (`🫧`, `🤡`, `🐟`, `🦑`, `🏮`, `🌟`, `⬛`).
- **Acentos visuales españoles:** Filetes geométricos sutiles inspirados en *azulejo* / cerámica editorial (SVG limpios en cabecera y separadores), emblemas minimalistas por categoría (Geografía, Historia, Cultura y Cine, Deportes, Ciencia y Cotidiano, Lengua), animaciones suaves de transición y temporizador circular/barra editorial sin estética 8-bit.

### 2.3 Banco de preguntas (`questions.json`)
- **Mínimo 63+ consignas verificadas** (9+ partidas completas de 7 preguntas, idealmente 70 consignas = 10 días completos únicos) en formato estructurado compatible con la mecánica real de `krillion.io`:
  - Cada consigna incluye: `id`, `category`, `prompt` (en español natural, p. ej. *"Nombra un río de España"*, *"Nombra una película dirigida por Pedro Almodóvar"*, *"Nombra un campeón del Tour de Francia"*), **diccionario completo de respuestas válidas clasificadas en los 6 tiers** (`plankton`, `tooclever`, `schooler`, `rare`, `deepcut`, `krillion`) con sus `aliases` y `displayAnswer`, más un **`fact` / dato curioso de 1–2 frases en español** mostrado tras cada respuesta (tanto para el acierto como para la respuesta estrella *Krillón*).
- **Mezcla temática y filtro estricto:**
  - **~60% España y Europa:** Geografía española y europea (ríos, sierras, provincias, islas, capitales europeas, comunidades autónomas), historia (Reyes Católicos, Constitución de 1978, Expo 92, Imperio Romano en Hispania), cultura/cine/música (Premios Goya, *La casa de papel*, Eurovisión, literatura del Siglo de Oro, gastronomía), deportes españoles/europeos (LaLiga, Champions League, Roland Garros/Nadal, F1/Alonso, Eurocopa, Mundial).
  - **~40% Mundo y Cultura Global Reconocible:** Geografía mundial icónica (grandes desiertos, maravillas, cordilleras, océanos), historia universal clave (llegada a la Luna, inventos, antiguas civilizaciones), cine y cultura pop global (*Star Wars*, *El Señor de los Anillos*, *Friends*, ganadores de Óscar famosos, marcas tecnológicas icónicas).
  - **Exclusión total** de ligas deportivas locales de EE. UU. (NFL, MLB, NHL, deportes universitarios) y trivia hiperlocal estadounidense sin referencia para un público español/europeo.

---

## 3. Preguntas de confirmación antes de empezar la Fase 2

Por favor, confírmame estos **3 puntos** antes de que empiece a escribir el código:

1. **Confirmación de mecánica (clon real de `krillion.io` vs. juego numérico):**
   - ¿Confirmas que quieres replicar **el juego real de `krillion.io`** tal como se ha extraído arriba (7 consignas abiertas de texto por día, temporizador de 25 s con previsualización de 3 s, reintentos libres hasta acertar, 6 niveles de rareza `10 / 15 / 30 / 60 / 85 / 100` pts hasta 700 pts máximos, y un dato curioso de 1–2 frases en español al revelar cada ronda)?
   - *(En caso contrario, si en realidad preferías un juego de estimación numérica por proximidad con cifras/años/porcentajes como la altura del Teide o la longitud del Ebro, dímelo ahora porque esa mecánica sería distinta a la de `krillion.io`).*
2. **Nombre del juego:**
   - El prompt original dejó el marcador `[INSERT GAME NAME, e.g., Krillón / Cifra]`. ¿Te parece bien **`Krillón`** (mantiene el guiño directo a `Krillion`, los tiers marinos y el emoji `🦐`), o prefieres otro nombre como **`Abisal`** o **`Rara Avis`**?
3. **Verificación en navegador (Fase 3):**
   - El navegador webview integrado del entorno falló con `ISOLATED_WORLD_UNAVAILABLE` incluso en `about:blank`. ¿Confirmas que en Fase 3 puedo verificar la app localmente arrancando el servidor de desarrollo y probándola con Chrome/Playwright si está disponible en el equipo (o te aviso si hace falta instalar/abrir en navegador externo)?
