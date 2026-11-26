/**
 * Gambón — Motor de juego 1-a-1 basado en las mecánicas exactas de krillion.io.
 * Incluye indexación rápida O(1), tolerancia a plurales/artículos, motor de sugerencias
 * al enviar (estilo ds-correction de Krillion) y respaldo semántico en vivo vía Wikidata.
 */

export const ROUNDS_PER_DAY = 7;
export const MAX_DAY_SCORE = 700;
export const PREVIEW_MS = 0;
export const ANSWER_MS = 25000;
export const URGENCY_MS = 3050;
export const MAX_ANSWER_LENGTH = 256;
export const DEPTH_METERS_PER_POINT = 10;
export const MISS_EMOJI = "⬛";

/** Fecha de inicio para numerar las ediciones diarias (Edición #1). */
export const EPOCH_DATE = "2026-11-24";

export const CODE_TO_TIER = {
  p: "plankton",
  t: "tooclever",
  s: "schooler",
  r: "rare",
  d: "deepcut",
  k: "krillion",
};

export const TIERS = {
  plankton: {
    id: "plankton",
    name: "Superficie",
    originalName: "Plankton",
    score: 10,
    emoji: "🫧",
    blurb: "La respuesta evidente que casi todo el mundo dice primero.",
    depth: 0.08,
    colorVar: "var(--tier-plankton)",
  },
  tooclever: {
    id: "tooclever",
    name: "Falsa rareza",
    originalName: "Too Clever",
    score: 15,
    emoji: "🤡",
    blurb: "Parece original, pero todo el que intenta hacerse el listo cae en ella.",
    depth: 0.18,
    colorVar: "var(--tier-tooclever)",
  },
  schooler: {
    id: "schooler",
    name: "Aguas medias",
    originalName: "Schooler",
    score: 30,
    emoji: "🐟",
    blurb: "Buena respuesta habitual, a mitad de inmersión.",
    depth: 0.36,
    colorVar: "var(--tier-schooler)",
  },
  rare: {
    id: "rare",
    name: "Poco común",
    originalName: "Rare",
    score: 60,
    emoji: "🦑",
    blurb: "Verdaderamente rara. Muy buen ojo.",
    depth: 0.6,
    colorVar: "var(--tier-rare)",
  },
  deepcut: {
    id: "deepcut",
    name: "Abisal",
    originalName: "Deep Cut",
    score: 85,
    emoji: "🏮",
    blurb: "Oscuridad auténtica. Muy pocos bajan tan hondo.",
    depth: 0.82,
    colorVar: "var(--tier-deepcut)",
  },
  krillion: {
    id: "krillion",
    name: "Nicho",
    originalName: "One in a Krillion",
    score: 100,
    emoji: "🌟",
    blurb: "La joya oculta de la consigna. Fondo de la fosa.",
    depth: 0.97,
    colorVar: "var(--tier-krillion)",
  },
};

export const TIER_IDS = Object.keys(TIERS);
export const TIERS_BY_DEPTH = [...TIER_IDS]
  .map((id) => TIERS[id])
  .sort((a, b) => b.score - a.score);

export const SCORE_BANDS = [
  {
    min: 0,
    tier: "plankton",
    range: "0–150",
    verdict: "Superficie. Queda mucho océano por debajo.",
  },
  {
    min: 151,
    tier: "schooler",
    range: "151–250",
    verdict: "Aguas medias. Buen ritmo de inmersión.",
  },
  {
    min: 251,
    tier: "rare",
    range: "251–350",
    verdict: "Poco común. Por debajo de la termoclina. Buen ojo.",
  },
  {
    min: 351,
    tier: "deepcut",
    range: "351–449",
    verdict: "Abisal. Una inmersión seriamente profunda.",
  },
  {
    min: 450,
    tier: "krillion",
    range: "450+",
    verdict: "Nicho. Habitante de la fosa. Espectacular.",
  },
];

export const CATEGORIES = {
  geografia: { id: "geografia", label: "Geografía" },
  historia: { id: "historia", label: "Historia" },
  cultura: { id: "cultura", label: "Cultura y Cine" },
  deportes: { id: "deportes", label: "Deportes" },
  ciencia: { id: "ciencia", label: "Ciencia" },
  sociedad: { id: "sociedad", label: "Sociedad" },
};

export function bandFor(score) {
  return [...SCORE_BANDS].reverse().find((b) => score >= b.min) ?? SCORE_BANDS[0];
}

export function tierScore(tierId) {
  return tierId && TIERS[tierId] ? TIERS[tierId].score : 0;
}

export function getMadridDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function dayNumberFor(dateStr, epochStr = EPOCH_DATE) {
  const toUtcDay = (str) => {
    const [y, m, d] = str.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };
  return Math.max(1, toUtcDay(dateStr) - toUtcDay(epochStr) + 1);
}

export function formatSpanishDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utc);
}

export function getNextMadridMidnightMs(now = new Date()) {
  const todayStr = getMadridDateString(now);
  const [y, m, d] = todayStr.split("-").map(Number);
  const nextUtc = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0));
  const nextStr = `${nextUtc.getUTCFullYear()}-${String(nextUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(nextUtc.getUTCDate()).padStart(2, "0")}`;

  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${nextStr}T00:00:00${offset}`);
    if (getMadridDateString(candidate) === nextStr) {
      const hour = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Madrid",
        hour: "2-digit",
        hour12: false,
      }).format(candidate);
      if (hour === "00" || hour === "24") {
        return candidate.getTime();
      }
    }
  }
  return now.getTime() + 86400000;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seed) {
  const copy = [...arr];
  const rand = mulberry32(seed);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getDailyPrompts(questions, dateStr) {
  const dayNum = dayNumberFor(dateStr);
  const daysPerCycle = Math.floor(questions.length / ROUNDS_PER_DAY);
  if (daysPerCycle < 1) {
    return seededShuffle(questions, dayNum).slice(0, ROUNDS_PER_DAY);
  }
  const cycleIndex = Math.floor((dayNum - 1) / daysPerCycle);
  const slotInCycle = (dayNum - 1) % daysPerCycle;
  const shuffled = seededShuffle(questions, 20261124 + cycleIndex * 7919);
  const start = slotInCycle * ROUNDS_PER_DAY;
  return shuffled.slice(start, start + ROUNDS_PER_DAY);
}

export function getPracticePrompts(questions, excludeIds = new Set()) {
  const pool = questions.filter((q) => !excludeIds.has(q.id));
  const source = pool.length >= ROUNDS_PER_DAY ? pool : questions;
  return seededShuffle(source, Math.floor(Math.random() * 1e9)).slice(0, ROUNDS_PER_DAY);
}

const LEADING_ARTICLES = /^(el|la|los|las|un|una|unos|unas)\s+/;
const STOPWORDS = new Set([
  "el", "la", "los", "las", "un", "una", "unos", "unas",
  "de", "del", "al", "a", "y", "e", "o", "en", "con", "por", "para", "san", "santa",
]);

export function normalizeText(str) {
  if (!str) return "";
  return str
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripArticle(normalized) {
  return normalized.replace(LEADING_ARTICLES, "").trim();
}

/**
 * Genera variantes singular/plural simples en español para tolerancia automática.
 */
function singularPluralVariants(normStr) {
  const words = normStr.split(" ");
  const last = words[words.length - 1];
  if (!last || last.length < 4) return [];
  const variants = [];
  if (last.endsWith("ces")) {
    variants.push([...words.slice(0, -1), last.slice(0, -3) + "z"].join(" "));
  } else if (last.endsWith("es") && last.length >= 5) {
    variants.push([...words.slice(0, -1), last.slice(0, -2)].join(" "));
  } else if (last.endsWith("s")) {
    variants.push([...words.slice(0, -1), last.slice(0, -1)].join(" "));
  } else if (/[aeiou]$/.test(last)) {
    variants.push([...words.slice(0, -1), last + "s"].join(" "));
  } else {
    variants.push([...words.slice(0, -1), last + "es"].join(" "));
  }
  return variants;
}

function significantTokens(normStr) {
  return normStr
    .split(" ")
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = Array.from({ length: n + 1 }, (_, j) => j);
  const curr = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Convierte un banco compacto [[answer, tierCode, aliases?], ...] en estructura indexada O(1)
 * con soporte para búsqueda exacta, plurales/singulares, tokens significativos y erratas.
 */
export function hydrateBank(compactBank) {
  const answers = new Array(compactBank.length);
  const exactMap = new Map();
  const fuzzyList = [];

  for (let i = 0; i < compactBank.length; i++) {
    const row = compactBank[i];
    const answer = row[0];
    const tier = CODE_TO_TIER[row[1]] ?? row[1];
    const aliases = row[2] ?? [];
    const entry = { answer, tier, aliases };
    answers[i] = entry;

    const candidates = [answer, ...aliases];
    const normMain = normalizeText(answer);
    const sigTokens = significantTokens(normMain);

    for (const cand of candidates) {
      const nc = normalizeText(cand);
      if (!nc) continue;
      if (!exactMap.has(nc)) exactMap.set(nc, entry);
      const noArt = stripArticle(nc);
      if (noArt.length >= 2 && !exactMap.has(noArt)) exactMap.set(noArt, entry);
      for (const sp of singularPluralVariants(nc)) {
        if (!exactMap.has(sp)) exactMap.set(sp, entry);
      }
      if (nc.length >= 4) {
        fuzzyList.push({
          nc,
          tokens: significantTokens(nc),
          entry,
        });
      }
    }

    // Asegura que también esté indexado por los tokens de la respuesta principal
    if (normMain.length >= 4 && sigTokens.length > 0 && aliases.length === 0) {
      // ya añadido en el bucle anterior
    }
  }

  return { answers, exactMap, fuzzyList };
}

function findSuggestions(cleaned, fuzzyList) {
  if (!fuzzyList || cleaned.length < 3) return [];
  const inputTokens = significantTokens(cleaned);
  const scored = new Map(); // canonical answer -> { entry, rankScore }

  for (let i = 0; i < fuzzyList.length; i++) {
    const { nc, tokens, entry } = fuzzyList[i];

    // 1. Coincidencia por tokens significativos (p. ej. "puerta alcala" -> "Puerta de Alcalá")
    let rankScore = 0;
    if (inputTokens.length > 0 && tokens.length > 0) {
      let matched = 0;
      for (const it of inputTokens) {
        if (tokens.some((t) => t === it || (it.length >= 4 && t.startsWith(it)))) {
          matched++;
        }
      }
      if (matched === inputTokens.length) {
        // Todos los tokens escritos están presentes en la respuesta
        const coverage = matched / tokens.length;
        rankScore = 100 + coverage * 50 - Math.abs(nc.length - cleaned.length) * 0.4;
      } else if (inputTokens.length >= 2 && matched >= inputTokens.length - 1 && matched >= 1) {
        rankScore = 60 + (matched / tokens.length) * 30;
      }
    }

    // 2. Distancia de edición Levenshtein (erratas ortográficas)
    if (rankScore === 0 && Math.abs(nc.length - cleaned.length) <= 3 && cleaned.length >= 4) {
      const maxDist = nc.length >= 12 ? 3 : nc.length >= 6 ? 2 : 1;
      const dist = levenshtein(cleaned, nc);
      if (dist <= maxDist) {
        rankScore = 95 - dist * 18 - Math.abs(nc.length - cleaned.length);
      }
    }

    if (rankScore > 0) {
      // Preferir respuestas más conocidas (menor puntuación = más común) en sugerencias ambiguas
      // para evitar filtrar joyas de 100 pts por búsquedas vagas de 3 letras
      const familiarityBonus = (100 - tierScore(entry.tier)) * 0.08;
      const total = rankScore + familiarityBonus;
      const prev = scored.get(entry.answer);
      if (!prev || total > prev.rankScore) {
        scored.set(entry.answer, { entry, rankScore: total });
      }
    }
  }

  return [...scored.values()]
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 3)
    .map((x) => ({
      answer: x.entry.answer,
      tier: x.entry.tier,
      score: tierScore(x.entry.tier),
    }));
}

/**
 * Evalúa la respuesta en el banco local O(1):
 * - Si hay coincidencia exacta (o por artículo/plural/singular), la acepta al instante.
 * - Si no es exacta pero se aproxima suficientemente, devuelve `suggestions` para confirmar.
 */
export function evaluateAnswer(question, rawInput) {
  const cleaned = normalizeText(rawInput);
  if (!cleaned) {
    return { accepted: false, reason: "Escribe una respuesta antes de sumergirte." };
  }
  const cleanedNoArt = stripArticle(cleaned);

  const exactMap = question._exactMap;
  const fuzzyList = question._fuzzyList;

  if (exactMap) {
    let hit = exactMap.get(cleaned) ?? (cleanedNoArt.length >= 2 ? exactMap.get(cleanedNoArt) : null);
    if (!hit) {
      for (const sp of singularPluralVariants(cleanedNoArt || cleaned)) {
        hit = exactMap.get(sp);
        if (hit) break;
      }
    }
    if (hit) {
      return {
        accepted: true,
        answer: hit.answer,
        displayAnswer: hit.answer,
        tier: hit.tier,
        score: tierScore(hit.tier),
        correctedFrom: null,
        viaWikidata: false,
      };
    }
  } else if (Array.isArray(question.answers)) {
    for (const entry of question.answers) {
      const candidates = [entry.answer, ...(entry.aliases ?? [])];
      for (const cand of candidates) {
        const nc = normalizeText(cand);
        const ncNoArt = stripArticle(nc);
        if (cleaned === nc || (cleanedNoArt.length >= 2 && cleanedNoArt === ncNoArt)) {
          return {
            accepted: true,
            answer: entry.answer,
            displayAnswer: entry.answer,
            tier: entry.tier,
            score: tierScore(entry.tier),
            correctedFrom: null,
            viaWikidata: false,
          };
        }
      }
    }
  }

  const suggestions = findSuggestions(cleaned, fuzzyList);
  if (suggestions.length > 0) {
    return {
      accepted: false,
      suggestions,
      reason: null,
    };
  }

  return {
    accepted: false,
    suggestions: [],
    reason: `«${rawInput.trim()}»: sin eco en el radar. Prueba otra respuesta.`,
  };
}

const PROVINCIAL_CAPITALS_NORM = new Set([
  "albacete", "alicante", "almeria", "avila", "badajoz", "barcelona", "bilbao",
  "burgos", "caceres", "cadiz", "castellon de la plana", "castellon", "ceuta",
  "ciudad real", "cordoba", "cuenca", "girona", "gerona", "granada", "guadalajara",
  "huelva", "huesca", "jaen", "a coruna", "la coruna", "las palmas de gran canaria",
  "leon", "lleida", "lerida", "logrono", "lugo", "madrid", "malaga", "melilla",
  "murcia", "ourense", "orense", "oviedo", "palencia", "palma", "palma de mallorca",
  "pamplona", "pontevedra", "salamanca", "san sebastian", "donostia", "santa cruz de tenerife",
  "santander", "segovia", "sevilla", "soria", "tarragona", "teruel", "toledo",
  "valencia", "valladolid", "vitoria", "vitoria-gasteiz", "zamora", "zaragoza",
]);

const cloudWarmCache = new Map();

function cleanWikiLabel(label) {
  return (label ?? "").replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export function registerAnswerInMemory(question, answer, tier, aliases = []) {
  if (!question || !answer) return;
  if (!Array.isArray(question.answers)) question.answers = [];
  if (!(question._exactMap instanceof Map)) question._exactMap = new Map();
  if (!Array.isArray(question._fuzzyList)) question._fuzzyList = [];

  const normMain = normalizeText(answer);
  if (!normMain) return;
  if (question._exactMap.has(normMain)) return;

  const entry = { answer, tier, aliases };
  question.answers.push(entry);

  for (const cand of [answer, ...aliases]) {
    const nc = normalizeText(cand);
    if (!nc) continue;
    if (!question._exactMap.has(nc)) question._exactMap.set(nc, entry);
    const noArt = stripArticle(nc);
    if (noArt.length >= 2 && !question._exactMap.has(noArt)) question._exactMap.set(noArt, entry);
    for (const sp of singularPluralVariants(nc)) {
      if (!question._exactMap.has(sp)) question._exactMap.set(sp, entry);
    }
    if (nc.length >= 4) {
      question._fuzzyList.push({
        nc,
        tokens: significantTokens(nc),
        entry,
      });
    }
  }
}

function assignTiersByRank(items) {
  // items: [{ answer, pop, aliases? }] ya ordenados de mayor a menor popularidad
  const n = items.length;
  if (n === 0) return { compact: [], thresholds: null };
  const byTierMin = {};
  const compact = items.map((it, idx) => {
    const pct = idx / Math.max(1, n - 1);
    let tier;
    if (n <= 8) {
      tier = idx === 0 ? "plankton" : idx === 1 ? "tooclever" : idx < 4 ? "schooler" : idx < 6 ? "rare" : idx < n - 1 ? "deepcut" : "krillion";
    } else if (pct <= 0.12) {
      tier = "plankton";
    } else if (pct <= 0.22) {
      tier = "tooclever";
    } else if (pct <= 0.5) {
      tier = "schooler";
    } else if (pct <= 0.78) {
      tier = "rare";
    } else if (pct <= 0.95) {
      tier = "deepcut";
    } else {
      tier = "krillion";
    }
    const pVal = Number(it.pop || 0);
    if (byTierMin[tier] === undefined || pVal < byTierMin[tier]) {
      byTierMin[tier] = pVal;
    }
    return [it.answer, tier, it.aliases ?? []];
  });
  return {
    compact,
    thresholds: {
      planktonMin: byTierMin.plankton ?? 55,
      toocleverMin: byTierMin.tooclever ?? 38,
      schoolerMin: byTierMin.schooler ?? 18,
      rareMin: byTierMin.rare ?? 9,
      deepcutMin: byTierMin.deepcut ?? 4,
    },
  };
}

function matchesTextConstraints(labelEs, rule) {
  if (!rule) return true;
  const cleaned = normalizeText(labelEs);
  if (!cleaned) return false;
  if (rule.startsWith && !cleaned.startsWith(normalizeText(rule.startsWith))) {
    return false;
  }
  if (Array.isArray(rule.startsWithAny) && !rule.startsWithAny.some((ch) => cleaned.startsWith(normalizeText(ch)))) {
    return false;
  }
  if (rule.secondLetter && cleaned.charAt(1) !== normalizeText(rule.secondLetter)) {
    return false;
  }
  if (rule.endsWith && !cleaned.endsWith(normalizeText(rule.endsWith))) {
    return false;
  }
  if (rule.notCapital && PROVINCIAL_CAPITALS_NORM.has(cleaned)) {
    return false;
  }
  return true;
}

// Consultas SPARQL rápidas y acotadas (nunca exploran clases gigantes sin índice) para precalentar RAM
function buildBoundedSparql(rule) {
  if (!rule?.type) return null;
  switch (rule.type) {
    case "country": {
      if (rule.constraint === "eu") {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          wd:Q458 wdt:P150 ?item .
          ?item wikibase:sitelinks ?s ; rdfs:label ?label .
          FILTER(LANG(?label) = "es")
        } LIMIT 40`;
      }
      if (rule.continent === "Africa") {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q3624078 ; wdt:P30 wd:Q15 ; wikibase:sitelinks ?s ; rdfs:label ?label .
          FILTER(LANG(?label) = "es")
        } LIMIT 70`;
      }
      if (rule.continent === "Asia") {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q3624078 ; wdt:P30 wd:Q48 ; wikibase:sitelinks ?s ; rdfs:label ?label .
          FILTER(LANG(?label) = "es")
        } LIMIT 70`;
      }
      if (rule.continent === "Americas") {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q3624078 ; wikibase:sitelinks ?s ; rdfs:label ?label .
          { ?item wdt:P30 wd:Q49 . } UNION { ?item wdt:P30 wd:Q18 . }
          FILTER(LANG(?label) = "es")
        } LIMIT 60`;
      }
      if (rule.landlocked) {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q123480 ; wikibase:sitelinks ?s ; rdfs:label ?label .
          FILTER(LANG(?label) = "es")
        } LIMIT 60`;
      }
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q3624078 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 210`;
    }
    case "eu_capital":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?country wdt:P31 wd:Q3624078 ; wdt:P30 wd:Q46 ; wdt:P36 ?item .
        ?item wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "es_municipality":
      if (rule.provinceQid) {
        return `SELECT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q2074737 ; wdt:P131 wd:${rule.provinceQid} ; rdfs:label ?label .
          OPTIONAL { ?item wikibase:sitelinks ?s . }
          FILTER(LANG(?label) = "es")
        } LIMIT 180`;
      }
      return null;
    case "director_film":
      if (rule.directorQid) {
        return `SELECT ?item ?label ?s WHERE {
          ?item wdt:P31 wd:Q11424 ; wdt:P57 wd:${rule.directorQid} ; rdfs:label ?label .
          OPTIONAL { ?item wikibase:sitelinks ?s . }
          FILTER(LANG(?label) = "es")
        } LIMIT 80`;
      }
      return null;
    case "eu_city":
      if (rule.countryQid) {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          ?item wdt:P17 wd:${rule.countryQid} ; wikibase:sitelinks ?s ; rdfs:label ?label .
          { ?item wdt:P31 wd:Q515 . } UNION { ?item wdt:P31 wd:Q1549591 . } UNION { ?item wdt:P31 wd:Q12813115 . }
          FILTER(LANG(?label) = "es" && ?s >= 10)
        } LIMIT 120`;
      }
      return null;
    case "eu_club":
      if (rule.countryQid) {
        return `SELECT ?item ?label ?s WHERE {
          ?item wdt:P17 wd:${rule.countryQid} ; wdt:P31 wd:Q476028 ; wikibase:sitelinks ?s ; rdfs:label ?label .
          FILTER(LANG(?label) = "es")
          FILTER(?s >= 10)
        } LIMIT 120`;
      }
      return null;
    case "es_province":
      if (rule.constraint === "coastal") {
        return `SELECT DISTINCT ?item ?label ?s WHERE {
          { ?item wdt:P31 wd:Q162620 . } UNION { ?item wdt:P31 wd:Q18244234 . }
          ?item wdt:P206 ?w ; rdfs:label ?label .
          OPTIONAL { ?item wikibase:sitelinks ?s . }
          FILTER(LANG(?label) = "es")
        } LIMIT 40`;
      }
      if (rule.constraint === "inland") return null;
      return `SELECT ?item ?label ?s WHERE {
        { ?item wdt:P31 wd:Q162620 . } UNION { ?item wdt:P31 wd:Q18244234 . }
        ?item rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 65`;
    case "es_province_capital":
      return `SELECT ?item ?label ?s WHERE {
        ?prov wdt:P31 wd:Q162620 ; wdt:P36 ?item .
        ?item wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "es_national_park":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q46169 ; wdt:P17 wd:Q29 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 40`;
    case "us_state":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q35657 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "element":
      return `SELECT ?item ?label ?s ?sym WHERE {
        ?item wdt:P31 wd:Q11344 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        OPTIONAL { ?item wdt:P246 ?sym . }
        FILTER(LANG(?label) = "es")
      } LIMIT 125`;
    case "f1_champion":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P166 wd:Q29640688 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "goya_film":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P166 wd:Q1414141 ; wdt:P31 wd:Q11424 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "oscar_film":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P166 wd:Q102427 ; wdt:P31 wd:Q11424 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 120`;
    case "pixar_film":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q11424 ; wdt:P272 wd:Q127552 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 50`;
    case "es_island":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q23442 ; wdt:P17 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
        FILTER(?s >= 6)
      } LIMIT 120`;
    case "es_club":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P17 wd:Q29 ; wdt:P31 wd:Q476028 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
        FILTER(?s >= 18)
      } LIMIT 120`;
    case "es_river":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P17 wd:Q29 ; wdt:P31 wd:Q4022 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
        FILTER(?s >= 8)
      } LIMIT 140`;
    case "spanish_monarch":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P39 wd:Q3847454 ; rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 50`;
    case "eu_language":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        wd:Q458 wdt:P37 ?item .
        ?item rdfs:label ?label .
        OPTIONAL { ?item wikibase:sitelinks ?s . }
        FILTER(LANG(?label) = "es")
      } LIMIT 40`;
    case "moon":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q2537 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
        FILTER(?s >= 12)
      } LIMIT 100`;
    case "unesco_es":
      return `SELECT DISTINCT ?item ?label ?s WHERE {
        ?item wdt:P17 wd:Q29 ; wdt:P1435 wd:Q9259 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        { ?item wdt:P31 wd:Q2074737 . } UNION { ?item wdt:P31 wd:Q515 . }
        FILTER(LANG(?label) = "es")
      } LIMIT 60`;
    case "es_castle":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q23413 ; wdt:P17 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 150`;
    case "es_monastery":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q44613 ; wdt:P17 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 120`;
    case "es_museum":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q33506 ; wdt:P17 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 150`;
    case "es_monument":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P17 wd:Q29 ; wdt:P1435 wd:Q9259 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 140`;
    case "cathedral":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q2977 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 16)
      } LIMIT 150`;
    case "desert":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q8514 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 10)
      } LIMIT 120`;
    case "volcano":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q8072 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 20)
      } LIMIT 150`;
    case "dog_breed":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q39367 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 12)
      } LIMIT 150`;
    case "constellation":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q8928 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 100`;
    case "strait":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q37901 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 12)
      } LIMIT 120`;
    case "eu_university":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q3918 ; wdt:P17 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es")
      } LIMIT 120`;
    case "eu_stadium":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q483110 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 28)
      } LIMIT 150`;
    case "vg_company":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q210167 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 18)
      } LIMIT 150`;
    case "sea_ocean":
      return `SELECT ?item ?label ?s WHERE {
        { ?item wdt:P31 wd:Q165 . } UNION { ?item wdt:P31 wd:Q9430 . }
        ?item wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 25)
      } LIMIT 120`;
    case "es_band":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q215380 ; wdt:P495 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 10)
      } LIMIT 120`;
    case "es_series":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q5398426 ; wdt:P495 wd:Q29 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 6)
      } LIMIT 120`;
    case "es_comarca":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P31 wd:Q937876 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 4)
      } LIMIT 120`;
    case "nobel":
      return `SELECT ?item ?label ?s WHERE {
        ?item wdt:P166 wd:Q37922 ; wikibase:sitelinks ?s ; rdfs:label ?label .
        FILTER(LANG(?label) = "es" && ?s >= 25)
      } LIMIT 120`;
    default:
      return null;
  }
}

const WIKI_POOL_QUERIES = {
  videogame: '"es un videojuego"',
  animated_film: '"película de animación" "dirigida por"',
  es_film: '"película española" "dirigida por"',
  es_writer: '"escritor español" OR "novelista español"',
  es_actor: '"actor español" OR "actriz española"',
  es_director: '"director de cine español"',
  es_footballer: '"futbolista español"',
  es_athlete: '"tenista español" OR "ciclista español" OR "piloto español"',
  es_historical_person: '"rey de Castilla" OR "rey de España" OR "conquistador español"',
  es_dish: '"plato típico" gastronomía española',
  es_cheese: '"queso" "denominación de origen" España',
  es_wine: '"denominación de origen" vino España',
  es_drink: '"bebida" OR "vino" OR "licor" tradicional España',
  es_dessert: '"postre tradicional" OR "dulce típico" España',
  es_festival: '"fiesta de interés turístico" España',
  es_brand: '"empresa española" OR "multinacional española" OR "cadena de moda española"',
  es_mountain: '"pico" OR "montaña" "sistema" España',
  eu_mountain_range: '"cordillera" Europa',
  eu_river: '"río de Europa" OR "río europeo"',
  world_river: '"es un río" Amazonas OR Nilo OR Misisipi OR Yangtsé',
  eu_monument: '"monumento" Patrimonio Humanidad París OR Roma OR Londres',
  eu_museum: '"es un museo" Europa OR Francia OR Italia',
  eu_olympic_city: '"Juegos Olímpicos de" ciudad europea',
  island_city: '"ciudad" "en la isla de"',
  non_eu_island: '"es una isla" OR "país insular" África OR América OR Asia OR Oceanía',
  cape_gulf: '"cabo" OR "golfo" costa España',
  painter: '"pintor" "óleo sobre lienzo"',
  explorer: '"explorador" OR "navegante" europeo',
  eu_composer: '"compositor" "música clásica"',
  eu_scientist: '"físico" OR "químico" OR "matemático" europeo',
  philosopher: '"es un filósofo" OR "filósofo griego"',
  boardgame: '"juego de mesa" OR "juego de tablero"',
  primate: '"especie de primate"',
  string_instrument: '"instrumento musical de cuerda"',
  fruit_tree: '"árbol frutal"',
  spice: '"es una especia" OR "hierba aromática"',
  cloud: '"es una nube" OR "tipo de nube"',
  bone: '"es un hueso" OR "hueso del"',
  organ: '"es un órgano" "cuerpo"',
  color: '"es el color" OR "es un color"',
  dance: '"es un baile" OR "es una danza"',
  olympic_sport: '"deporte olímpico"',
  kicking_sport: 'fútbol OR rugby OR taekwondo OR "fútbol sala"',
  film_genre: '"género cinematográfico"',
  medicine_form: '"forma farmacéutica"',
  lower_clothing: '"prenda de vestir" OR "calzado"',
  car_item: 'botiquín OR chaleco OR linterna OR triángulo herramienta',
  webbed_animal: '"ave acuática" pato OR cisne OR pingüino OR rana',
  mythology: '"mitología griega" dios OR criatura',
  invention: '"invento" OR "inventado por" máquina OR aparato',
  hispanic_lit: '"novela" literatura española Cervantes OR Galdós OR Lorca',
  ancient_iberia: '"pueblo prerromano" península ibérica íberos OR celtíberos OR tartessos',
  lotr_char: '"El Señor de los Anillos" personaje',
  star_wars: '"Star Wars" planeta',
  language: '"idioma" OR "lengua hablada" oficial',
  eu_pre_euro_currency: '"antigua moneda" peseta OR franco OR marco OR lira',
  tennis_player: '"tenista" Grand Slam',
  tour_winner: '"Tour de Francia" ciclista',
  olympic_gold_es: '"medalla de oro" olímpica España',
  ucl_winner: '"Liga de Campeones de la UEFA" campeón',
  eurovision_winner: '"Festival de la Canción de Eurovisión" ganador',
  world_euro_winner: '"Copa Mundial de Fútbol" campeón',
  world_wonder: '"Maravillas del Mundo"',
  eu_city: '"ciudad de" Europa',
  eu_club: '"club de fútbol"',
  es_club: '"club de fútbol de España"',
};

async function warmPoolFromOpenSources(rule, signal) {
  const items = [];
  const seen = new Set();
  const addUnique = (lbl, pop, aliases = []) => {
    const clean = cleanWikiLabel(lbl);
    if (!clean || clean.length < 2 || clean.length > 68 || clean.includes(":")) return;
    if (!matchesTextConstraints(clean, rule)) return;
    const nl = normalizeText(clean);
    if (!nl || seen.has(nl)) return;
    seen.add(nl);
    items.push({ answer: clean, pop: Number(pop || 0), aliases });
  };

  // Fuente especializada rápida para álbumes: iTunes Catalog ES (CORS *)
  if (rule.type === "album") {
    for (const term of ["greatest hits", "rock", "pop espanol"]) {
      const itUrl = "https://itunes.apple.com/search?" + new URLSearchParams({ term, entity: "album", country: "ES", limit: "35" }).toString();
      const resp = await fetch(itUrl, { signal }).catch(() => null);
      if (resp?.ok) {
        const d = await resp.json();
        let rankWeight = 90;
        for (const row of d.results ?? []) {
          if (row.collectionName) {
            addUnique(row.collectionName, rankWeight);
            rankWeight = Math.max(5, rankWeight - 2);
          }
        }
      }
    }
    if (items.length >= 15) return { items, source: "iTunes Catalog ES (en vivo)" };
  }

  // Wikipedia ES Search + Wikidata Batch (`wbgetentities` de 45 QIDs) filtrado con reglas estrictas
  let srQuery = WIKI_POOL_QUERIES[rule.type];
  if (rule.type === "eu_city" && rule.countryName) {
    srQuery = `"ciudad de" "${rule.countryName}" OR "ciudad" "${rule.countryName}"`;
  } else if (rule.type === "eu_club" && rule.countryName) {
    srQuery = `"club de fútbol" "${rule.countryName}"`;
  } else if (rule.type === "director_film" && rule.directorQid === "Q53096") {
    srQuery = '"película" "Pedro Almodóvar"';
  }
  if (!srQuery) return { items, source: "Verificación en vivo" };

  const wpUrl =
    "https://es.wikipedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: srQuery,
      gsrlimit: "45",
      prop: "pageprops|categories|extracts",
      cllimit: "25",
      exintro: "1",
      explaintext: "1",
      exsentences: "2",
      format: "json",
      origin: "*",
    }).toString();

  const wpResp = await fetch(wpUrl, { signal }).catch(() => null);
  if (!wpResp?.ok) return { items, source: "Verificación en vivo" };
  const wpJson = await wpResp.json();
  const pages = Object.values(wpJson?.query?.pages ?? {}).filter(
    (p) => !p.missing && p.title && !p.title.includes(":")
  );

  const byQid = new Map();
  const pageMeta = [];
  for (const p of pages) {
    const catsArr = (p.categories ?? []).map((c) => c.title.toLowerCase());
    if (catsArr.some((c) => c.includes("desambiguación"))) continue;
    const catsText = catsArr.join(" | ");
    const extract = (p.extract ?? "").toLowerCase();
    const qid = p.pageprops?.wikibase_item ?? null;
    const info = { title: p.title, catsText, extract, qid };
    pageMeta.push(info);
    if (qid) byQid.set(qid, info);
  }

  const qidList = [...byQid.keys()].slice(0, 45);
  if (qidList.length > 0) {
    const wdUrl =
      "https://www.wikidata.org/w/api.php?" +
      new URLSearchParams({
        action: "wbgetentities",
        ids: qidList.join("|"),
        props: "claims|sitelinks|labels",
        languages: "es|en",
        format: "json",
        origin: "*",
      }).toString();
    const wdResp = await fetch(wdUrl, { signal }).catch(() => null);
    if (wdResp?.ok) {
      const wdJson = await wdResp.json();
      const catFn = WIKI_CAT_RULES[rule.type];
      for (const ent of Object.values(wdJson.entities ?? {})) {
        const meta = byQid.get(ent.id);
        const wdPass = matchesWikidataRule(ent, rule);
        const wikiPass = Boolean(catFn && meta && catFn(meta.catsText, meta.extract, rule));
        if (!wdPass && !wikiPass) continue;
        const lbl = ent.labels?.es?.value ?? meta?.title ?? ent.labels?.en?.value;
        const sl = Object.keys(ent.sitelinks ?? {}).length;
        addUnique(lbl, sl);
      }
    }
  }

  return { items, source: "Wikipedia ES + Wikidata (en vivo)" };
}

/**
 * Precalienta el banco de respuestas exclusivamente en memoria RAM a partir de fuentes en la nube
 * (REST Countries / Wikidata SPARQL). Nunca escribe ni lee bancos locales en disco.
 */
export async function warmQuestionFromCloud(question, options = {}) {
  const { timeoutMs = 2600 } = options;
  if (!question || !question.id) return question;
  if (question._cloudWarmed) return question;

  if (cloudWarmCache.has(question.id)) {
    const cached = cloudWarmCache.get(question.id);
    question.answers = cached.answers;
    question._exactMap = cached.exactMap;
    question._fuzzyList = cached.fuzzyList;
    question._tierThresholds = cached.thresholds ?? null;
    question._cloudWarmed = true;
    question._cloudCount = cached.answers.length;
    question._cloudSource = cached.source;
    return question;
  }

  const rule = question.liveRule ?? question.wikidataRule ?? null;
  if (!rule) {
    const empty = hydrateBank([]);
    question.answers = empty.answers;
    question._exactMap = empty.exactMap;
    question._fuzzyList = empty.fuzzyList;
    question._cloudWarmed = true;
    question._cloudCount = 0;
    return question;
  }

  let sparqlOk = false;
  try {
    let items = [];
    let sourceLabel = "Verificación en vivo";

    const sparql = buildBoundedSparql(rule);
    if (sparql) {
      const spCtrl = new AbortController();
      const spTimer = setTimeout(() => spCtrl.abort(), Math.min(timeoutMs, 3200));
      try {
        const url = "https://query.wikidata.org/sparql?" + new URLSearchParams({ format: "json", query: sparql }).toString();
        const resp = await fetch(url, {
          signal: spCtrl.signal,
          headers: { Accept: "application/sparql-results+json" },
        });
        if (resp.ok) {
          const data = await resp.json();
          const bindings = data?.results?.bindings ?? [];
          const seen = new Set();
          for (const b of bindings) {
            const rawLbl = b.label?.value;
            if (!rawLbl) continue;
            let cleanLbl = cleanWikiLabel(rawLbl);
            const aliases = [];
            if (rule.type === "es_province" && /^provincia de /i.test(cleanLbl)) {
              aliases.push(cleanLbl);
              cleanLbl = cleanLbl.replace(/^provincia de /i, "").trim();
            }
            if (!matchesTextConstraints(cleanLbl, rule)) continue;
            if (rule.singleLetterSymbol && (b.sym?.value || "").length !== 1) continue;
            const nl = normalizeText(cleanLbl);
            if (!nl || seen.has(nl)) continue;
            seen.add(nl);
            const pop = Number(b.s?.value || 0);
            items.push({ answer: cleanLbl, pop, aliases });
          }
          if (items.length > 0) {
            sourceLabel = "Wikidata SPARQL (en vivo)";
            sparqlOk = true;
          }
        }
      } catch {} finally {
        clearTimeout(spTimer);
      }
    }

    // Fallback 1: World Bank ES API para geografía política
    if (items.length === 0 && (rule.type === "country" || rule.type === "eu_capital") && !rule.landlocked && rule.constraint !== "eu" && rule.constraint !== "europe_non_eu") {
      const wbCtrl = new AbortController();
      const wbTimer = setTimeout(() => wbCtrl.abort(), 2800);
      try {
        const wbResp = await fetch("https://api.worldbank.org/v2/es/country?format=json&per_page=300", { signal: wbCtrl.signal });
        if (wbResp?.ok) {
          const wbJson = await wbResp.json();
          const rows = Array.isArray(wbJson) ? wbJson[1] ?? [] : [];
          const seen = new Set();
          for (const c of rows) {
            if (!c.capitalCity || c.region?.id === "NA") continue;
            const rid = c.region?.id;
            if (rule.continent === "Africa" && rid !== "SSF") continue;
            if (rule.continent === "Asia" && rid !== "EAS" && rid !== "SAS") continue;
            if (rule.continent === "Americas" && rid !== "LCN" && rid !== "NAC") continue;
            if (rule.type === "eu_capital" && rid !== "ECS") continue;
            const lbl = rule.type === "country" ? c.name.split(",")[0].trim() : c.capitalCity.trim();
            if (!matchesTextConstraints(lbl, rule)) continue;
            const nl = normalizeText(lbl);
            if (!nl || seen.has(nl)) continue;
            seen.add(nl);
            items.push({ answer: lbl, pop: 50 });
          }
          sourceLabel = "World Bank ES API (en vivo)";
        }
      } catch {} finally {
        clearTimeout(wbTimer);
      }
    }

    // Fallback 2: Constructor universal de pool en RAM (iTunes + Wikipedia ES + lote Wikidata) para todas las consignas sin SPARQL directo
    if (items.length < 8) {
      const openCtrl = new AbortController();
      const openTimer = setTimeout(() => openCtrl.abort(), Math.max(2600, timeoutMs));
      try {
        const openPool = await warmPoolFromOpenSources(rule, openCtrl.signal);
        if (openPool.items.length > items.length) {
          items = openPool.items;
          sourceLabel = openPool.source;
        }
      } catch {} finally {
        clearTimeout(openTimer);
      }
    }

    const prevAnswers = Array.isArray(question.answers) ? [...question.answers] : [];
    items.sort((a, b) => b.pop - a.pop);
    const { compact, thresholds } = assignTiersByRank(items);
    const hydrated = hydrateBank(compact);
    cloudWarmCache.set(question.id, { ...hydrated, source: sourceLabel, thresholds });

    question.answers = hydrated.answers;
    question._exactMap = hydrated.exactMap;
    question._fuzzyList = hydrated.fuzzyList;
    question._tierThresholds = thresholds;
    question._cloudWarmed = true;
    question._cloudCount = hydrated.answers.length;
    question._cloudSource = sourceLabel;
    for (const prev of prevAnswers) {
      registerAnswerInMemory(question, prev.answer, prev.tier, prev.aliases ?? []);
    }
    question._cloudCount = question.answers.length;
    return question;
  } catch {
    // Incluso sin precalentamiento, la verificación en directo atiende cualquier respuesta válida al enviarla
    const fallback = hydrateBank(Array.isArray(question.answers) ? question.answers.map((a) => [a.answer, a.tier, a.aliases]) : []);
    question.answers = fallback.answers;
    question._exactMap = fallback.exactMap;
    question._fuzzyList = fallback.fuzzyList;
    question._cloudWarmed = true;
    question._cloudCount = fallback.answers.length;
    question._cloudSource = "Verificación directa multi-fuente";
    return question;
  }
}

function claimIds(entity, prop) {
  const list = entity?.claims?.[prop] ?? [];
  return list
    .map((c) => c?.mainsnak?.datavalue?.value?.id)
    .filter(Boolean);
}

function claimStringValues(entity, prop) {
  const list = entity?.claims?.[prop] ?? [];
  return list
    .map((c) => c?.mainsnak?.datavalue?.value)
    .filter((v) => typeof v === "string");
}

function matchesWikidataRule(entity, rule) {
  if (!rule || !entity) return false;
  const p31 = new Set(claimIds(entity, "P31"));
  const p279 = new Set(claimIds(entity, "P279"));
  const p31Or279 = new Set([...p31, ...p279]);
  const p17 = new Set(claimIds(entity, "P17"));
  const p131 = new Set(claimIds(entity, "P131"));
  const p495 = new Set(claimIds(entity, "P495"));
  const p27 = new Set(claimIds(entity, "P27"));
  const p106 = new Set(claimIds(entity, "P106"));
  const p57 = new Set(claimIds(entity, "P57"));
  const p1435 = new Set(claimIds(entity, "P1435"));
  const p166 = new Set(claimIds(entity, "P166"));
  const p136 = new Set(claimIds(entity, "P136"));
  const p272 = new Set(claimIds(entity, "P272"));
  const p123 = new Set(claimIds(entity, "P123"));
  const p361 = new Set(claimIds(entity, "P361"));
  const p463 = new Set(claimIds(entity, "P463"));
  const p1080 = new Set(claimIds(entity, "P1080"));
  const p1441 = new Set(claimIds(entity, "P1441"));
  const p30 = new Set(claimIds(entity, "P30"));
  const p641 = claimIds(entity, "P641");

  const lblEs = entity.labels?.es?.value ?? entity.labels?.en?.value ?? "";
  if (!matchesTextConstraints(lblEs, rule)) return false;

  switch (rule.type) {
    case "country": {
      const isCountry = p31.has("Q6256") || p31.has("Q3624078") || p31.has("Q1763527") || p31.has("Q123480");
      if (!isCountry) return false;
      const inEu = p463.has("Q458") || p361.has("Q458");
      if (rule.constraint === "eu") return inEu;
      if (rule.constraint === "europe_non_eu") return p30.has("Q46") && !inEu;
      if (rule.continent === "Africa") return p30.has("Q15");
      if (rule.continent === "Asia") return p30.has("Q48");
      if (rule.continent === "Americas") return p30.has("Q828") || p30.has("Q49") || p30.has("Q18");
      if (rule.landlocked) return p31.has("Q123480");
      return true;
    }
    case "eu_capital":
      return (p31.has("Q5119") || claimIds(entity, "P1376").length > 0) && (p30.has("Q46") || p17.size > 0);
    case "es_province": {
      const isProv = p31.has("Q162620") || p31.has("Q18244234");
      if (!isProv) return false;
      const hasWater = claimIds(entity, "P206").length > 0;
      if (rule.constraint === "coastal") return hasWater || p31.has("Q18244234");
      if (rule.constraint === "inland") return !hasWater && !p31.has("Q18244234");
      return true;
    }
    case "es_province_capital":
      return p31.has("Q15078079") || claimIds(entity, "P1376").some(Boolean);
    case "es_municipality": {
      if (!p31.has("Q2074737") && !p31.has("Q5084")) return false;
      if (rule.provinceQid && !p131.has(rule.provinceQid)) return false;
      if (rule.notCapital && (p31.has("Q15078079") || PROVINCIAL_CAPITALS_NORM.has(normalizeText(lblEs)))) {
        return false;
      }
      return true;
    }
    case "unesco_es":
      return p17.has("Q29") && p1435.has("Q9259") && (p31.has("Q2074737") || p31.has("Q515") || p31.has("Q1549591"));
    case "es_national_park":
      return (p31.has("Q46169") || p31.has("Q137775")) && p17.has("Q29");
    case "es_island":
      return p31.has("Q23442") && p17.has("Q29");
    case "non_eu_island":
      return (p31.has("Q23442") || p31.has("Q112099")) && !p30.has("Q46") && !p17.has("Q29");
    case "es_river":
      return (p31.has("Q4022") || p31.has("Q355304")) && p17.has("Q29");
    case "eu_river":
    case "world_river":
      return p31.has("Q4022") || p31.has("Q355304");
    case "es_mountain":
      return (p31.has("Q8502") || p31.has("Q46831") || p31.has("Q12334966")) && p17.has("Q29");
    case "eu_mountain_range":
      return (p31.has("Q46831") || p31.has("Q1437459")) && (p30.has("Q46") || p17.size > 0);
    case "es_comarca":
      return p17.has("Q29") && (p31.has("Q937876") || p31.has("Q12829"));
    case "cape_gulf":
      return (p31.has("Q185113") || p31.has("Q1322134") || p31.has("Q39594") || p31.has("Q12284")) && p17.has("Q29");
    case "sea_ocean":
      return p31.has("Q165") || p31.has("Q9430") || p31.has("Q39594");
    case "desert":
      return p31.has("Q8514");
    case "volcano":
      return p31.has("Q8072") || p31.has("Q169358") || p31.has("Q212057");
    case "strait":
      return p31.has("Q37901") || p31.has("Q12284") || p31.has("Q18242362");
    case "us_state":
      return p31.has("Q35657");
    case "es_castle":
      return (p31.has("Q23413") || p31.has("Q57821") || p31.has("Q751876") || p31.has("Q17715832")) && p17.has("Q29");
    case "es_monastery":
      return (p31.has("Q44613") || p31.has("Q160742") || p31.has("Q207694")) && p17.has("Q29");
    case "es_museum":
      return (p31.has("Q33506") || p31.has("Q207694")) && p17.has("Q29");
    case "eu_museum":
      return p31.has("Q33506") || p31.has("Q207694");
    case "es_monument":
      return (
        p17.has("Q29") &&
        (p1435.has("Q23712") ||
          p1435.has("Q9259") ||
          p31.has("Q4989906") ||
          p31.has("Q43501") ||
          p31.has("Q23413") ||
          p31.has("Q2977") ||
          p31.has("Q44613") ||
          p31.has("Q839954") ||
          p31.has("Q16560") ||
          p31.has("Q12280") ||
          p31.has("Q12518") ||
          p31.has("Q143912") ||
          p31.has("Q82117") ||
          p31.has("Q483453") ||
          p31.has("Q16970") ||
          p31.has("Q570116"))
      );
    case "eu_monument":
      return (
        !p17.has("Q29") &&
        (p1435.has("Q9259") ||
          p31.has("Q4989906") ||
          p31.has("Q43501") ||
          p31.has("Q23413") ||
          p31.has("Q2977") ||
          p31.has("Q16560") ||
          p31.has("Q12280") ||
          p31.has("Q12518") ||
          p31.has("Q143912") ||
          p31.has("Q82117") ||
          p31.has("Q483453") ||
          p31.has("Q570116"))
      );
    case "cathedral":
      return p31.has("Q2977") || p31.has("Q317557") || p31.has("Q55876909");
    case "world_wonder":
      return p31.has("Q570116") || p361.has("Q489772") || p361.has("Q3125702");
    case "es_film":
      return p31.has("Q11424") && p495.has("Q29");
    case "director_film":
      return p31.has("Q11424") && (!rule.directorQid || p57.has(rule.directorQid));
    case "oscar_film":
      return p31.has("Q11424") && p166.has("Q102427");
    case "goya_film":
      return p31.has("Q11424") && p166.has("Q1414141");
    case "pixar_film":
      return (p31.has("Q11424") || p31.has("Q202866")) && (p272.has("Q127552") || p123.has("Q127552"));
    case "animated_film":
      return (
        (p31.has("Q202866") || (p31.has("Q11424") && p136.has("Q15773347"))) &&
        !p272.has("Q127552")
      );
    case "es_series":
      return (p31.has("Q5398426") || p31.has("Q21191270")) && p495.has("Q29");
    case "es_writer":
      return p31.has("Q5") && p27.has("Q29") && (p106.has("Q36180") || p106.has("Q49757") || p106.has("Q6625963"));
    case "es_actor":
      return p31.has("Q5") && p27.has("Q29") && (p106.has("Q33999") || p106.has("Q10800557") || p106.has("Q10798782"));
    case "es_director":
      return p31.has("Q5") && p27.has("Q29") && (p106.has("Q2526255") || p106.has("Q3455803"));
    case "es_footballer":
      return p31.has("Q5") && p27.has("Q29") && p106.has("Q937857");
    case "es_athlete":
      return p31.has("Q5") && p27.has("Q29") && !p106.has("Q937857") && (p641.length > 0 || p106.has("Q2066131"));
    case "es_historical_person":
      return p31.has("Q5") && (p27.has("Q29") || p27.has("Q45670") || p27.has("Q179293") || p27.has("Q199442"));
    case "spanish_monarch":
      return p31.has("Q5") && claimIds(entity, "P39").includes("Q3847454");
    case "es_band":
      return (p495.has("Q29") || p27.has("Q29")) && (p31.has("Q215380") || p31.has("Q5741069") || p106.has("Q177220") || p106.has("Q639669"));
    case "es_club":
      return p17.has("Q29") && (p31.has("Q476028") || p31.has("Q847017"));
    case "eu_club":
      return (p31.has("Q476028") || p31.has("Q847017")) && (!rule.countryQid || p17.has(rule.countryQid));
    case "eu_city":
    case "eu_olympic_city":
      return (p31.has("Q515") || p31.has("Q1549591") || p31.has("Q3957") || p31.has("Q2074737") || p31.has("Q12813115") || p31.has("Q1321839") || p31.has("Q486972") || p31.has("Q5119")) && (!rule.countryQid || p17.has(rule.countryQid));
    case "island_city":
      return p31.has("Q515") || p31.has("Q1549591");
    case "eu_stadium":
      return p31.has("Q1154710") || p31.has("Q483110") || p31.has("Q1076486");
    case "painter":
      return p31.has("Q5") && p106.has("Q1028181");
    case "explorer":
      return p31.has("Q5") && (p106.has("Q11900058") || p106.has("Q212980"));
    case "eu_composer":
      return p31.has("Q5") && p106.has("Q36834");
    case "eu_scientist":
      return p31.has("Q5") && (p106.has("Q901") || p106.has("Q169470") || p106.has("Q593644") || p106.has("Q170790") || p106.has("Q205375"));
    case "tennis_player":
      return p31.has("Q5") && p106.has("Q10833314");
    case "f1_champion":
      return p31.has("Q5") && (p166.has("Q29640688") || p106.has("Q10841764"));
    case "tour_winner":
      return p31.has("Q5") && (p106.has("Q2309784") || p166.has("Q33881"));
    case "olympic_gold_es":
      return p31.has("Q5") && p27.has("Q29") && (p166.has("Q406039") || p641.length > 0);
    case "ucl_winner":
      return p31.has("Q476028") || p31.has("Q847017");
    case "eurovision_winner":
    case "world_euro_winner":
      return p31.has("Q6256") || p31.has("Q3624078") || p31.has("Q6979593");
    case "vg_company":
      return p31.has("Q210167") || p31.has("Q1137109") || p31.has("Q4830453");
    case "videogame":
      return p31.has("Q7889");
    case "album":
      return p31.has("Q482994") || p31.has("Q208569");
    case "boardgame":
      return p31.has("Q131436") || p31.has("Q11410") || p31.has("Q16510064");
    case "dog_breed":
      return p31.has("Q39367");
    case "primate":
      return p31.has("Q16521") || p31.has("Q7380");
    case "string_instrument":
      return p31.has("Q1798603") || p31.has("Q34379");
    case "eu_university":
      return p31.has("Q3918") || p31.has("Q875538") || p31.has("Q902104");
    case "language":
    case "eu_language":
      return p31.has("Q34770") || p31.has("Q33742") || p31.has("Q1288568");
    case "eu_pre_euro_currency":
      return p31.has("Q8142");
    case "element": {
      if (!p31.has("Q11344")) return false;
      if (rule.singleLetterSymbol) {
        const syms = claimStringValues(entity, "P246");
        return syms.some((s) => s.length === 1);
      }
      return true;
    }
    case "moon":
      return p31.has("Q2537") || p31.has("Q1075637");
    case "bone":
      return p31.has("Q265868") || p31.has("Q4936952");
    case "organ":
      return p31.has("Q712378") || p31.has("Q4936952") || p31.has("Q24060765");
    case "constellation":
      return p31.has("Q8928");
    case "fruit_tree":
      return p31.has("Q16521") || p31.has("Q10862983") || p31.has("Q10884");
    case "spice":
      return p31.has("Q42527") || p31.has("Q2095");
    case "cloud":
      return p31.has("Q8074") || p31.has("Q212087");
    case "color":
      return p31.has("Q1075") || p31.has("Q37643");
    case "lotr_char":
      return p1080.has("Q81738") || p1441.has("Q81738") || p1441.has("Q15228");
    case "star_wars":
      return p1080.has("Q462") || p1441.has("Q462");
    case "philosopher":
      return p31.has("Q5") && p106.has("Q4964182");
    case "nobel": {
      const nobelIds = new Set(["Q38104", "Q35637", "Q37922", "Q80061", "Q44585", "Q47170", "Q102427"]);
      return p31.has("Q5") && claimIds(entity, "P166").some((id) => nobelIds.has(id));
    }
    case "es_brand":
      return p17.has("Q29") && (p31.has("Q4830453") || p31.has("Q6881511") || p31.has("Q783794") || p31.has("Q431289"));
    case "hispanic_lit":
      return p31.has("Q7725634") || p31.has("Q571") || p31.has("Q47461344");
    case "es_dish":
    case "es_dessert":
      return p495.has("Q29") && (p31.has("Q746549") || p31.has("Q2095") || p31.has("Q19861951"));
    case "es_cheese":
      return p495.has("Q29") && (p31.has("Q10943") || p31.has("Q2095"));
    case "es_wine":
    case "es_drink":
      return (p17.has("Q29") || p495.has("Q29")) && (p31.has("Q282") || p31.has("Q154") || p31.has("Q1414135") || p31.has("Q40050"));
    case "es_festival":
      return p17.has("Q29") && (p31.has("Q132241") || p31.has("Q47528") || p1435.has("Q24256200"));
    case "olympic_sport":
    case "kicking_sport":
      return p31.has("Q31629") || p31.has("Q212434");
    case "dance":
      return p31.has("Q11639") || p31.has("Q107357104");
    case "invention":
      return p31Or279.has("Q39546") || p31Or279.has("Q11019") || p31Or279.has("Q2424752");
    case "mythology":
      return p31.has("Q22988604") || p31.has("Q2239243") || p31.has("Q4271324") || p31.has("Q178885");
    case "film_genre":
      return p31.has("Q201658");
    case "medicine_form":
      return p31Or279.has("Q719392") || p31Or279.has("Q12140");
    case "lower_clothing":
      return p31Or279.has("Q11460") || p31Or279.has("Q22676");
    case "car_item":
      return p31Or279.has("Q11019") || p31Or279.has("Q39546") || p31Or279.has("Q1183543") || p31Or279.has("Q1347298");
    case "webbed_animal":
      return p31.has("Q16521") || p31.has("Q55983715");
    case "ancient_iberia":
      return p31.has("Q41710") || p31.has("Q3024240") || p31.has("Q28171280");
    default:
      return false;
  }
}

const WIKI_CAT_RULES = {
  videogame: (cats, ext) => cats.includes("videojuegos") || /es un videojuego|videojuego de /.test(ext),
  animated_film: (cats, ext) =>
    (cats.includes("películas de animación") || cats.includes("animación") || /película de animación/.test(ext)) &&
    !cats.includes("pixar") &&
    !/pixar/.test(ext),
  pixar_film: (cats, ext) => (cats.includes("pixar") || /pixar/.test(ext)) && (cats.includes("películas") || /película/.test(ext)),
  oscar_film: (cats, ext) => cats.includes("ganadoras del premio óscar a la mejor película") || /óscar a la mejor película/.test(ext),
  goya_film: (cats, ext) => cats.includes("ganadoras del premio goya a la mejor película") || /goya a la mejor película/.test(ext),
  album: (cats, ext) => cats.includes("álbumes") || /es un álbum|álbum de estudio/.test(ext),
  es_footballer: (cats, ext) => cats.includes("futbolistas de españa") || (cats.includes("futbolistas") && /español/.test(ext)),
  es_athlete: (cats, ext) => (cats.includes("deportistas de españa") || /deportista español|piloto español|tenista español|ciclista español|atleta español/.test(ext)) && !cats.includes("futbolistas"),
  es_monument: (cats, ext) =>
    (cats.includes("bienes de interés cultural") || cats.includes("monumentos de españa") || cats.includes("arquitectura de") || cats.includes("palacios de españa") || cats.includes("castillos de españa") || cats.includes("catedrales de españa") || /monumento|arco de triunfo|acueducto|basílica|catedral|alcázar/.test(ext)) &&
    (cats.includes("españa") || /españa|madrid|barcelona|sevilla|granada|toledo|valencia|segovia|córdoba|santiago/.test(cats + " " + ext)),
  eu_monument: (cats, ext) =>
    (cats.includes("monumentos") || cats.includes("palacios") || cats.includes("castillos") || cats.includes("patrimonio de la humanidad") || /monumento|catedral|palacio/.test(ext)) &&
    !cats.includes("españa"),
  cathedral: (cats, ext) => cats.includes("catedrales") || /es una catedral/.test(ext),
  es_film: (cats, ext) => cats.includes("películas de españa") || /película española/.test(ext),
  director_film: (cats, ext, rule) => cats.includes("películas") && (!rule?.directorQid || /almodóvar/.test(ext + " " + cats)),
  es_series: (cats, ext) => cats.includes("series de televisión de españa") || /serie de televisión española/.test(ext),
  es_writer: (cats, ext) => cats.includes("escritores de españa") || /escritor español|escritora española|poeta español|novelista español/.test(ext),
  es_actor: (cats, ext) => cats.includes("actores de españa") || cats.includes("actrices de españa") || /actor español|actriz española/.test(ext),
  es_director: (cats, ext) => cats.includes("directores de cine de españa") || /director de cine español|directora de cine española/.test(ext),
  es_band: (cats, ext) => cats.includes("grupos de música de españa") || cats.includes("grupos de pop de españa") || cats.includes("cantantes de españa") || /grupo (español|de pop español|de rock español|musical español)|banda (española|de .* español)|cantante español|cantante española/.test(ext),
  es_club: (cats, ext) => cats.includes("clubes de fútbol de españa") || /club de fútbol español|equipo de fútbol de españa/.test(ext),
  eu_club: (cats, ext, rule) => {
    const isClub = cats.includes("clubes de fútbol") || /club de fútbol/.test(ext);
    if (!isClub) return false;
    if (rule?.countryName) {
      const cn = normalizeText(rule.countryName);
      return normalizeText(cats + " " + ext).includes(cn);
    }
    return true;
  },
  es_river: (cats, ext) => cats.includes("ríos de españa") || /río de españa|río español|río de la península ibérica/.test(ext),
  eu_river: (cats, ext) => cats.includes("ríos de europa") || /río de europa|río europeo|río de francia|río de alemania|río de italia/.test(ext),
  world_river: (cats, ext) => (cats.includes("ríos de") || /es un río/.test(ext)) && !cats.includes("ríos de europa") && !cats.includes("ríos de españa"),
  es_municipality: (cats, ext, rule) => {
    const normExt = normalizeText(ext);
    const normCats = normalizeText(cats);
    const isMuni = normCats.includes("municipios de") || (/\bmunicipio\b/.test(normExt) && /espanol|espana|provincia de|comunidad/.test(normExt));
    if (!isMuni) return false;
    if (rule?.provinceName) {
      const pn = normalizeText(rule.provinceName);
      return normCats.includes(pn) || normExt.includes(pn);
    }
    return true;
  },
  eu_city: (cats, ext, rule) => {
    const normExt = normalizeText(ext);
    const normCats = normalizeText(cats);
    const isCity = normCats.includes("ciudades de") || normCats.includes("capitales de") || /\b(ciudad|capital|localidad|metropolis|municipio|villa)\b/.test(normExt);
    if (!isCity) return false;
    if (rule?.countryName) {
      const cn = normalizeText(rule.countryName);
      return (normCats + " " + normExt).includes(cn);
    }
    return true;
  },
  boardgame: (cats, ext) => cats.includes("juegos de mesa") || cats.includes("juegos de naipes") || /juego de mesa|juego de cartas|juego de tablero/.test(ext),
  dog_breed: (cats, ext) => cats.includes("razas de perro") || /raza de perro|raza canina/.test(ext),
  primate: (cats, ext) => cats.includes("primates") || /especie de primate|primate/.test(ext),
  mythology: (cats, ext) => cats.includes("mitología") || cats.includes("criaturas mitológicas") || /mitología|ser mitológico/.test(ext),
  string_instrument: (cats, ext) => cats.includes("instrumentos de cuerda") || /instrumento musical de cuerda|instrumento de cuerda/.test(ext),
  fruit_tree: (cats, ext) => cats.includes("árboles frutales") || /árbol frutal|árbol de la familia/.test(ext),
  spice: (cats, ext) => cats.includes("especias") || cats.includes("hierbas aromáticas") || /es una especia|condimento/.test(ext),
  cloud: (cats, ext) => cats.includes("nubes") || /tipo de nube|nube baja|nube alta|fenómeno meteorológico/.test(ext),
  es_dish: (cats, ext) => cats.includes("gastronomía de españa") || cats.includes("platos de españa") || /plato típico|gastronomía española/.test(ext),
  es_dessert: (cats, ext) => cats.includes("repostería de españa") || cats.includes("postres de españa") || /dulce típico|postre tradicional/.test(ext),
  es_cheese: (cats, ext) => cats.includes("quesos de españa") || cats.includes("quesos con denominación de origen de españa") || (cats.includes("quesos de") && cats.includes("españa")) || /queso.*español|queso elaborado en/.test(ext),
  es_wine: (cats, ext) => cats.includes("vinos de españa") || cats.includes("denominaciones de origen") || /denominación de origen/.test(ext),
  es_drink: (cats, ext) => cats.includes("bebidas de españa") || cats.includes("vinos de españa") || cats.includes("licores de españa") || /bebida|licor|vino/.test(ext),
  philosopher: (cats, ext) => cats.includes("filósofos") || /filósofo|filósofa/.test(ext),
  nobel: (cats, ext) => cats.includes("ganadores del premio nobel") || /premio nobel/.test(ext),
  painter: (cats, ext) => cats.includes("pintores") || /pintor|pintora/.test(ext),
  explorer: (cats, ext) => cats.includes("exploradores") || cats.includes("navegantes") || /explorador|navegante/.test(ext),
  eu_composer: (cats, ext) => cats.includes("compositores") || /compositor/.test(ext),
  eu_scientist: (cats, ext) => cats.includes("científicos") || cats.includes("físicos") || cats.includes("químicos") || /científico|físico|químico|matemático|inventor/.test(ext),
  volcano: (cats, ext) => cats.includes("volcanes") || /es un volcán/.test(ext),
  vg_company: (cats, ext) => cats.includes("empresas de videojuegos") || cats.includes("desarrolladoras de videojuegos") || /desarrolladora de videojuegos|empresa de videojuegos/.test(ext),
  eu_university: (cats, ext) => cats.includes("universidades de") || /universidad pública|universidad privada|universidad fundada/.test(ext),
  desert: (cats, ext) => cats.includes("desiertos") || /es un desierto/.test(ext),
  island: (cats, ext) => cats.includes("islas de") || /es una isla/.test(ext),
  es_island: (cats, ext) => (cats.includes("islas de españa") || /es una isla/.test(ext)) && /españa|canarias|baleares/.test(cats + " " + ext),
  non_eu_island: (cats, ext) => (cats.includes("islas de") || cats.includes("países insulares") || cats.includes("archipiélagos") || /es una isla|país insular|pais insular|estado insular/.test(normalizeText(ext))) && !cats.includes("españa") && !cats.includes("europa"),
  strait: (cats, ext) => cats.includes("estrechos") || cats.includes("canales") || /estrecho marino|canal marítimo/.test(ext),
  es_brand: (cats, ext) => cats.includes("empresas de españa") || cats.includes("marcas de españa") || (cats.includes("empresas") && /españa|galicia|madrid|cataluña|país vasco|valencia|inditex/.test(cats)) || /(empresa|marca|cadena|multinacional|compañía|banco|aerolínea).*español/.test(ext),
  hispanic_lit: (cats, ext) => cats.includes("novelas de españa") || cats.includes("obras literarias") || cats.includes("novelas en español") || /novela escrita|obra literaria/.test(ext),
  es_historical_person: (cats, ext) => (/historia.*españa|monarcas|reyes|reinas|nobles|militares|conquistadores/.test(cats) || /\b(rey|reina|emperador|conquistador|estadista)\s+de\s+/.test(ext)) && /españa|español|castilla|aragón|navarra|león/.test(cats + " " + ext),
  es_comarca: (cats, ext) => cats.includes("comarcas de") || /es una comarca/.test(ext),
  olympic_sport: (cats, ext) => cats.includes("deportes olímpicos") || /deporte olímpico/.test(ext),
  kicking_sport: (cats, ext) => cats.includes("deportes") || /deporte de equipo|deporte/.test(ext),
  es_festival: (cats, ext) => cats.includes("fiestas de españa") || cats.includes("fiestas de interés turístico") || /fiesta|festividad|feria/.test(ext),
  dance: (cats, ext) => cats.includes("danzas") || cats.includes("bailes") || /es (un|el) baile|es (una|la) danza/.test(ext),
  bone: (cats, ext) => cats.includes("huesos") || /es (un|el) hueso|hueso del cuerpo|hueso largo/.test(ext),
  organ: (cats, ext) => cats.includes("órganos") || cats.includes("anatomía") || /es\s+(un|el)\s+órgano|\bórgano\b.*(cuerpo|humano|vertebrados)|víscera/.test(ext),
  constellation: (cats, ext) => cats.includes("constelaciones") || /es (una|la) constelación/.test(ext),
  moon: (cats, ext) => cats.includes("satélites") || /satélite natural/.test(ext),
  color: (cats, ext) => cats.includes("colores") || cats.includes("tonalidades de") || /es (un|el) color|\bcolor\b.*longitud de onda|tonalidad|matiz/.test(ext),
  element: (cats, ext) => cats.includes("elementos químicos") || /es un elemento químico/.test(ext),
  language: (cats, ext) => cats.includes("idiomas") || cats.includes("lenguas") || /es una lengua|es un idioma/.test(ext),
  eu_language: (cats, ext) => cats.includes("lenguas oficiales de la unión europea") || /lengua oficial de la unión europea/.test(ext),
  lotr_char: (cats, ext) => /tierra media|señor de los anillos|tolkien/.test(cats + " " + ext),
  star_wars: (cats, ext) => /star wars|guerra de las galaxias/.test(cats + " " + ext),
  invention: (cats, ext) => cats.includes("inventos") || /invento|inventado|inventada|dispositivo|máquina|aparato|navío|buque|embarcación|vehículo|instrumento|herramienta/.test(ext),
  film_genre: (cats, ext) => cats.includes("géneros cinematográficos") || /género cinematográfico/.test(ext),
  medicine_form: (cats, ext) => cats.includes("formas farmacéuticas") || /forma farmacéutica|vía de administración/.test(ext),
  lower_clothing: (cats, ext) => cats.includes("indumentaria") || cats.includes("calzado") || cats.includes("prendas de vestir") || /prenda de vestir|calzado/.test(ext),
  car_item: (cats, ext) => /automóvil|vehículo|herramienta|máquina|dispositivo|emergencia|botiquín|chaleco|linterna/.test(cats + " " + ext),
  webbed_animal: (cats, ext) => /ave acuática|anfibio|membrana interdigital|palmeado/.test(cats + " " + ext),
  ancient_iberia: (cats, ext) => cats.includes("pueblos prerromanos") || /península ibérica|pueblo prerromano|íbero|celta|romano|fenicio|cartaginés/.test(ext),
  tennis_player: (cats, ext) => cats.includes("tenistas") || /tenista/.test(ext),
  f1_champion: (cats, ext) => cats.includes("pilotos de fórmula 1") || /fórmula 1/.test(ext),
  tour_winner: (cats, ext) => cats.includes("ganadores del tour de francia") || cats.includes("ciclistas") || /tour de francia/.test(ext),
  ucl_winner: (cats, ext) => cats.includes("clubes de fútbol") || /liga de campeones/.test(ext),
  eu_stadium: (cats, ext) => cats.includes("estadios de fútbol") || /estadio de fútbol/.test(ext),
  es_castle: (cats, ext) => (cats.includes("castillos de españa") || /castillo|alcázar|fortaleza/.test(ext)) && /españa|espana/.test(normalizeText(cats + " " + ext)),
  es_monastery: (cats, ext) => (cats.includes("monasterios de españa") || /monasterio|abadía/.test(ext)) && /españa|espana/.test(normalizeText(cats + " " + ext)),
  es_museum: (cats, ext) => (cats.includes("museos de españa") || /es un museo/.test(ext)) && /españa|espana/.test(normalizeText(cats + " " + ext)),
  es_national_park: (cats, ext) => cats.includes("parques nacionales de españa") || /parque nacional/.test(ext),
  us_state: (cats, ext) => cats.includes("estados de estados unidos") || /uno de los cincuenta estados/.test(ext),
  sea_ocean: (cats, ext) => cats.includes("mares de") || cats.includes("océanos") || /es un mar|es un océano/.test(ext),
  eu_pre_euro_currency: (cats, ext) => cats.includes("monedas") || /moneda oficial|antigua moneda/.test(ext),
  es_province: (cats, ext, rule) => {
    const isProv = cats.includes("provincias de españa") || cats.includes("ciudades autónomas de españa") || /provincia española|ciudad autónoma española/.test(ext);
    if (!isProv) return false;
    const hasCoastCue = /costa|litoral|mediterráneo|cantábrico|atlántico|archipiélago|isla|estrecho|golfo/.test(ext);
    if (rule?.constraint === "coastal") return hasCoastCue;
    if (rule?.constraint === "inland") return !hasCoastCue && /interior|sin salida al mar|meseta|sistema ibérico|peninsular/.test(ext + " " + cats) || !hasCoastCue;
    return true;
  },
};

function tierFromSignals(sitelinkCount, monthlyViews = null, thresholds = null) {
  const views = typeof monthlyViews === "number" && monthlyViews >= 0 ? monthlyViews : null;
  const th = thresholds || {
    planktonMin: 55,
    toocleverMin: 38,
    schoolerMin: 18,
    rareMin: 9,
    deepcutMin: 4,
  };
  // Si el pool en RAM ya fijó umbrales propios del tema, aplicamos exactamente el mismo marco de corte
  if (sitelinkCount >= th.planktonMin || (views !== null && views >= 5500)) return "plankton";
  if (sitelinkCount >= th.toocleverMin || (views !== null && views >= 2600)) return "tooclever";
  if (sitelinkCount >= th.schoolerMin || (views !== null && views >= 900)) return "schooler";
  if (sitelinkCount >= th.rareMin || (views !== null && views >= 300)) return "rare";
  if (sitelinkCount >= th.deepcutMin || (views !== null && views >= 80)) return "deepcut";
  return "krillion";
}

async function fetchMonthlyPageviewsEs(title, signal) {
  try {
    const end = new Date();
    end.setDate(end.getDate() - 2);
    const start = new Date(end.getTime() - 30 * 86400000);
    const fmt = (d) =>
      `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}00`;
    const slug = encodeURIComponent(title.replace(/\s+/g, "_"));
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/es.wikipedia.org/all-access/user/${slug}/daily/${fmt(start)}/${fmt(end)}`;
    const r = await fetch(url, { signal });
    if (!r.ok) return null;
    const j = await r.json();
    const total = (j.items ?? []).reduce((sum, it) => sum + (it.views || 0), 0);
    return total;
  } catch {
    return null;
  }
}

function isNearMissSuggestion(userInput, resolvedTitle, redirectedTitles) {
  const cleaned = normalizeText(userInput);
  const cleanedNoArt = stripArticle(cleaned);
  const nt = normalizeText(resolvedTitle);
  const ntNoArt = stripArticle(nt);

  // Coincidencia exacta tras quitar tildes o artículos, o redirección oficial de Wikipedia -> aceptar sin pedir clic
  if (nt === cleaned || ntNoArt === cleanedNoArt) return false;
  if (redirectedTitles.has(cleaned) || redirectedTitles.has(nt)) return false;

  // Si todos los tokens escritos coinciden o hay similitud cercana, sugerir al estilo Krillion
  const inTokens = significantTokens(cleaned);
  const resTokens = significantTokens(nt);
  if (inTokens.length > 0 && resTokens.length > inTokens.length) return true;
  if (levenshtein(cleaned, nt) >= 2) return true;
  return false;
}

async function queryWikipedia(lang, trimmed, rule, signal, thresholds = null) {
  const host = `https://${lang}.wikipedia.org/w/api.php`;
  const searchUrl =
    `${host}?` +
    new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: trimmed,
      srlimit: "5",
      format: "json",
      origin: "*",
    }).toString();

  const sResp = await fetch(searchUrl, { signal });
  if (!sResp.ok) return null;
  const sJson = await sResp.json();
  const hits = sJson?.query?.search ?? [];
  const cleaned = normalizeText(trimmed);

  const titles = [trimmed];
  for (const h of hits) {
    if (h.title && !titles.includes(h.title)) {
      const nt = normalizeText(cleanWikiLabel(h.title));
      const inTokens = significantTokens(cleaned);
      const resTokens = significantTokens(nt);
      const sharesTokens = inTokens.length >= 1 && inTokens.every((t) => resTokens.some((rt) => rt.startsWith(t) || levenshtein(rt, t) <= 1));
      if (nt === cleaned || nt.includes(cleaned) || cleaned.includes(nt) || levenshtein(nt, cleaned) <= 2 || sharesTokens) {
        titles.push(h.title);
      }
    }
  }
  if (titles.length === 0) return null;

  const infoUrl =
    `${host}?` +
    new URLSearchParams({
      action: "query",
      titles: titles.slice(0, 6).join("|"),
      prop: "categories|langlinks|pageprops|extracts",
      cllimit: "40",
      lllimit: "250",
      exintro: "1",
      explaintext: "1",
      exsentences: "2",
      redirects: "1",
      format: "json",
      origin: "*",
    }).toString();

  const iResp = await fetch(infoUrl, { signal });
  if (!iResp.ok) return null;
  const iJson = await iResp.json();
  const redirectsMap = new Set();
  for (const red of iJson?.query?.redirects ?? []) {
    if (red.from) redirectsMap.add(normalizeText(red.from));
    if (red.to) redirectsMap.add(normalizeText(red.to));
  }
  const pages = Object.values(iJson?.query?.pages ?? {}).filter((p) => !p.missing);
  const nonDisambigPages = pages
    .filter((page) => {
      const catsArr = (page.categories ?? []).map((c) => c.title.toLowerCase());
      return !catsArr.some((c) => c.includes("desambiguación") || c.includes("disambiguation"));
    })
    .sort((a, b) => {
      const aExact = normalizeText(cleanWikiLabel(a.title)) === cleaned ? 0 : 1;
      const bExact = normalizeText(cleanWikiLabel(b.title)) === cleaned ? 0 : 1;
      return aExact - bExact;
    });

  const catFn = lang === "es" ? WIKI_CAT_RULES[rule.type] : null;
  for (const page of nonDisambigPages) {
    const catsArr = (page.categories ?? []).map((c) => c.title.toLowerCase());
    const cleanTitle = cleanWikiLabel(page.title);
    if (!matchesTextConstraints(cleanTitle, rule)) continue;

    const catsText = catsArr.join(" | ");
    const extract = (page.extract ?? "").toLowerCase();
    const qid = page.pageprops?.wikibase_item ?? null;
    const langCount = (page.langlinks ?? []).length + 1;

    if (catFn && catFn(catsText, extract, rule)) {
      const views = lang === "es" ? await fetchMonthlyPageviewsEs(page.title, signal) : null;
      const tier = tierFromSignals(langCount, views, thresholds);
      const suggest = isNearMissSuggestion(trimmed, cleanTitle, redirectsMap);
      return {
        accepted: !suggest,
        suggestOnly: suggest,
        answer: cleanTitle,
        displayAnswer: cleanTitle,
        tier,
        score: tierScore(tier),
        viaLiveSearch: true,
        liveSource: lang === "es" ? "Wikipedia ES" : "Wikipedia EN",
        qid,
      };
    }
  }

  return {
    accepted: false,
    qids: nonDisambigPages.map((p) => ({
      qid: p.pageprops?.wikibase_item,
      title: cleanWikiLabel(p.title),
      isDirectRedirect: redirectsMap.has(cleaned) || normalizeText(cleanWikiLabel(p.title)) === cleaned,
    })).filter((x) => x.qid),
    redirectsMap,
  };
}

const SPARQL_ASK_CLASSES = {
  videogame: "wd:Q7889",
  es_monument: "wd:Q4989906",
  eu_monument: "wd:Q4989906",
  es_castle: "wd:Q23413",
  cathedral: "wd:Q2977",
  es_river: "wd:Q4022",
  eu_river: "wd:Q4022",
  world_river: "wd:Q4022",
  boardgame: "wd:Q131436",
  string_instrument: "wd:Q1798603",
  dog_breed: "wd:Q39367",
  volcano: "wd:Q8072",
  desert: "wd:Q8514",
  eu_university: "wd:Q3918",
  album: "wd:Q482994",
};

async function verifyViaSparqlSubclass(qid, rule, signal) {
  const cls = SPARQL_ASK_CLASSES[rule?.type];
  if (!cls || !qid) return false;
  const countryClause = rule.type.startsWith("es_") ? `?item wdt:P17 wd:Q29 .` : "";
  const query = `ASK { BIND(wd:${qid} AS ?item) ?item wdt:P31/wdt:P279* ${cls} . ${countryClause} }`;
  const url = "https://query.wikidata.org/sparql?" + new URLSearchParams({ format: "json", query }).toString();
  const r = await fetch(url, { signal, headers: { Accept: "application/sparql-results+json" } });
  if (!r.ok) return false;
  const d = await r.json();
  return d?.boolean === true;
}

async function queryItunesLive(trimmed, rule, signal) {
  if (rule.type !== "album" && rule.type !== "es_band") return null;
  const entity = rule.type === "album" ? "album" : "musicArtist";
  const url =
    "https://itunes.apple.com/search?" +
    new URLSearchParams({ term: trimmed, entity, country: "ES", limit: "5" }).toString();
  const r = await fetch(url, { signal });
  if (!r.ok) return null;
  const d = await r.json();
  const cleaned = normalizeText(trimmed);
  for (const item of d.results ?? []) {
    const title = rule.type === "album" ? item.collectionName : item.artistName;
    if (!title) continue;
    const nt = normalizeText(title.replace(/\s*\([^)]*\)\s*$/, ""));
    if (nt === cleaned || nt.includes(cleaned) || levenshtein(nt, cleaned) <= 2) {
      if (rule.type === "album") {
        const tier = item.trackCount >= 12 ? "schooler" : "rare";
        return {
          accepted: nt === cleaned || nt.includes(cleaned),
          suggestOnly: nt !== cleaned && !nt.includes(cleaned),
          answer: title.replace(/\s*\([^)]*\)\s*$/, "").trim(),
          displayAnswer: title.replace(/\s*\([^)]*\)\s*$/, "").trim(),
          tier,
          score: tierScore(tier),
          viaLiveSearch: true,
          liveSource: "iTunes Catalog",
        };
      }
    }
  }
  return null;
}

async function queryTvMazeLive(trimmed, rule, signal) {
  if (rule.type !== "es_series") return null;
  const url = "https://api.tvmaze.com/search/shows?" + new URLSearchParams({ q: trimmed }).toString();
  const r = await fetch(url, { signal });
  if (!r.ok) return null;
  const d = await r.json();
  const cleaned = normalizeText(trimmed);
  for (const row of d ?? []) {
    const show = row.show;
    if (!show?.name) continue;
    const country = show.network?.country?.code || show.webChannel?.country?.code || "";
    if (country !== "ES") continue;
    const nt = normalizeText(show.name);
    if (nt === cleaned || levenshtein(nt, cleaned) <= 2) {
      const tier = (show.weight ?? 0) >= 85 ? "schooler" : (show.weight ?? 0) >= 50 ? "rare" : "deepcut";
      return {
        accepted: nt === cleaned,
        suggestOnly: nt !== cleaned,
        answer: show.name,
        displayAnswer: show.name,
        tier,
        score: tierScore(tier),
        viaLiveSearch: true,
        liveSource: "TVMaze",
      };
    }
  }
  return null;
}

async function queryGeminiLiveVerifier(question, trimmed, apiKey, signal) {
  if (!apiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = `Usa la búsqueda en Google si es necesario y evalúa estrictamente si "${trimmed}" es una respuesta real y válida para la pregunta en español: "${question.prompt}".
Responde ÚNICAMENTE un objeto JSON válido sin markdown:
{"valid": true|false, "canonical": "Nombre estándar en español", "popularity": "superficie|aguas_medias|poco_comun|abisal|uno_entre_gambon"}`;
  const resp = await fetch(url, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0 },
    }),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!txt) return null;
  const jsonMatch = txt.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  const parsed = JSON.parse(jsonMatch[0]);
  if (!parsed.valid) return null;
  const mapPop = {
    superficie: "plankton",
    aguas_medias: "schooler",
    poco_comun: "rare",
    abisal: "deepcut",
    uno_entre_gambon: "krillion",
  };
  const tier = mapPop[parsed.popularity] ?? "rare";
  const canonical = parsed.canonical || trimmed;
  return {
    accepted: true,
    answer: canonical,
    displayAnswer: canonical,
    tier,
    score: tierScore(tier),
    viaLiveSearch: true,
    liveSource: "Google Search · IA",
  };
}

/**
 * Motor de verificación en directo multi-herramienta (ejecutado con el reloj en pausa):
 * 1. REST Countries API (países y capitales)
 * 2. Wikipedia ES + Wikipedia EN (categorías, extractos, redirecciones, idiomas)
 * 3. Wikidata (`wbsearchentities` + `wbgetentities` + SPARQL `P31/P279*`)
 * 4. iTunes Catalog & TVMaze + Wikimedia REST Pageviews (para calibración en tiempo real)
 * 5. Gemini API con Google Search Grounding (opcional si el jugador introduce su clave)
 */
export async function verifyLiveAnswer(question, rawInput, options = {}) {
  const { timeoutMs = 4800, geminiKey = "" } = options;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const trimmed = (rawInput ?? "").trim();
  const cleaned = normalizeText(trimmed);
  const rule = question?.liveRule ?? question?.wikidataRule ?? null;
  const minLen = rule?.type === "element" || rule?.type === "es_river" || rule?.type === "eu_river" ? 2 : 3;
  if (cleaned.length < minLen) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  const finalizeHit = (hit) => {
    if (!hit || !hit.answer) return null;
    registerAnswerInMemory(question, hit.answer, hit.tier, [trimmed]);
    if (hit.suggestOnly) {
      return {
        accepted: false,
        suggestions: [{ answer: hit.answer, tier: hit.tier, score: tierScore(hit.tier) }],
        viaLiveSearch: true,
        liveSource: hit.liveSource,
      };
    }
    return hit;
  };

  try {
    if (rule) {
      // Herramienta 1: World Bank ES API para países/capitales (rápida) si aún no está en RAM
      if (rule.type === "country" && !rule.landlocked && rule.constraint !== "eu" && rule.constraint !== "europe_non_eu") {
        const wbResp = await fetch("https://api.worldbank.org/v2/es/country?format=json&per_page=300", { signal: ctrl.signal }).catch(() => null);
        if (wbResp?.ok) {
          const wbJson = await wbResp.json();
          const rows = Array.isArray(wbJson) ? wbJson[1] ?? [] : [];
          for (const c of rows) {
            if (!c.capitalCity || c.region?.id === "NA") continue;
            const rid = c.region?.id;
            if (rule.continent === "Africa" && rid !== "SSF" && rid !== "MEA") continue;
            if (rule.continent === "Asia" && rid !== "EAS" && rid !== "SAS") continue;
            if (rule.continent === "Americas" && rid !== "LCN" && rid !== "NAC") continue;
            const target = c.name.split(",")[0].trim();
            if (!matchesTextConstraints(target, rule)) continue;
            const nt = normalizeText(target);
            if (nt === cleaned || stripArticle(nt) === stripArticle(cleaned)) {
              const tier = "schooler";
              return finalizeHit({
                accepted: true,
                answer: target,
                displayAnswer: target,
                tier,
                score: tierScore(tier),
                viaLiveSearch: true,
                liveSource: "World Bank ES",
              });
            }
          }
        }
      }

      // Herramienta 2: Wikipedia ES (búsqueda + categorías + pageviews + sugerencia de erratas)
      const thresholds = question?._tierThresholds ?? null;
      const wpEs = await queryWikipedia("es", trimmed, rule, ctrl.signal, thresholds).catch(() => null);
      if (wpEs && (wpEs.accepted || wpEs.suggestOnly)) {
        return finalizeHit(wpEs);
      }

      // Herramienta 3: Wikipedia EN fallback para videojuegos indie/música/cine + Wikidata QIDs
      const wpEn =
        rule.type === "videogame" || rule.type === "album" || rule.type === "vg_company" || rule.type === "boardgame" || rule.type === "star_wars" || rule.type === "lotr_char"
          ? await queryWikipedia("en", trimmed, rule, ctrl.signal, thresholds).catch(() => null)
          : null;

      // Herramienta 4: Wikidata (`wbgetentities` con QIDs encontrados + `wbsearchentities`)
      let candidateQids = [...(wpEs?.qids ?? []), ...(wpEn?.qids ?? [])];
      if (candidateQids.length < 3) {
        const searchUrl =
          "https://www.wikidata.org/w/api.php?" +
          new URLSearchParams({
            action: "wbsearchentities",
            search: trimmed,
            language: "es",
            uselang: "es",
            limit: "6",
            format: "json",
            origin: "*",
          }).toString();

        const sResp = await fetch(searchUrl, { signal: ctrl.signal });
        if (sResp.ok) {
          const sJson = await sResp.json();
          const wbCands = (sJson.search ?? [])
            .filter((c) => {
              const lbl = normalizeText(c.label);
              const matchTxt = normalizeText(c.match?.text ?? "");
              return (
                lbl === cleaned ||
                stripArticle(lbl) === stripArticle(cleaned) ||
                matchTxt === cleaned ||
                levenshtein(lbl, cleaned) <= 2
              );
            })
            .map((c) => ({ qid: c.id, title: c.label, isDirectRedirect: normalizeText(c.label) === cleaned }));
          candidateQids = [...candidateQids, ...wbCands];
        }
      }

      const idList = [...new Set(candidateQids.map((x) => x.qid).filter(Boolean))].slice(0, 6);
      if (idList.length > 0) {
        const entUrl =
          "https://www.wikidata.org/w/api.php?" +
          new URLSearchParams({
            action: "wbgetentities",
            ids: idList.join("|"),
            props: "claims|sitelinks|labels",
            languages: "es|en",
            format: "json",
            origin: "*",
          }).toString();

        const eResp = await fetch(entUrl, { signal: ctrl.signal });
        if (eResp.ok) {
          const eJson = await eResp.json();
          for (const entity of Object.values(eJson.entities ?? {})) {
            let matched = matchesWikidataRule(entity, rule);
            if (!matched && SPARQL_ASK_CLASSES[rule.type]) {
              const lblEs = entity.labels?.es?.value ?? entity.labels?.en?.value ?? trimmed;
              if (matchesTextConstraints(cleanWikiLabel(lblEs), rule)) {
                matched = await verifyViaSparqlSubclass(entity.id, rule, ctrl.signal).catch(() => false);
              }
            }
            if (matched) {
              const sitelinks = Object.keys(entity.sitelinks ?? {}).length;
              const esTitle = entity.sitelinks?.eswiki?.title ?? null;
              const label = cleanWikiLabel(entity.labels?.es?.value ?? entity.labels?.en?.value ?? trimmed);
              const views = esTitle ? await fetchMonthlyPageviewsEs(esTitle, ctrl.signal) : null;
              const tier = tierFromSignals(sitelinks, views, thresholds);
              const meta = candidateQids.find((x) => x.qid === entity.id);
              const redirectsSet = wpEs?.redirectsMap ?? new Set();
              const suggest = !meta?.isDirectRedirect && isNearMissSuggestion(trimmed, label, redirectsSet);
              return finalizeHit({
                accepted: !suggest,
                suggestOnly: suggest,
                answer: label,
                displayAnswer: label,
                tier,
                score: tierScore(tier),
                viaLiveSearch: true,
                liveSource: "Wikidata + Wikipedia",
              });
            }
          }
        }
      }

      // Herramienta 5: APIs especializadas (iTunes para álbumes, TVMaze para series españolas)
      const specialized =
        (await queryItunesLive(trimmed, rule, ctrl.signal).catch(() => null)) ||
        (await queryTvMazeLive(trimmed, rule, ctrl.signal).catch(() => null));
      if (specialized) {
        return finalizeHit(specialized);
      }
    }

    // Herramienta 6 (opcional): Gemini + Google Search Grounding si el jugador configuró su clave
    if (geminiKey) {
      const aiHit = await queryGeminiLiveVerifier(question, trimmed, geminiKey, ctrl.signal).catch(() => null);
      if (aiHit && aiHit.accepted) return finalizeHit(aiHit);
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyWithWikidata(question, rawInput, timeoutMs = 4500) {
  return verifyLiveAnswer(question, rawInput, { timeoutMs });
}

export function buildShareText(editionNumber, score, tiers, mode = "daily") {
  const grid = tiers
    .map((t) => (!t || t === "miss" ? MISS_EMOJI : TIERS[t]?.emoji ?? MISS_EMOJI))
    .join("");
  const header =
    mode === "practice"
      ? `Gambón ∞ #${editionNumber} 🦐`
      : `Gambón #${editionNumber} 🦐`;
  return `${header}\n${score}\n\n${grid}`;
}

export function computeStats(history) {
  const dates = Object.keys(history).sort();
  let gamesPlayed = dates.length;
  let totalScore = 0;
  let bestScore = 0;
  const tierCounts = {
    plankton: 0,
    tooclever: 0,
    schooler: 0,
    rare: 0,
    deepcut: 0,
    krillion: 0,
    miss: 0,
  };

  for (const d of dates) {
    const entry = history[d];
    totalScore += entry.score;
    if (entry.score > bestScore) bestScore = entry.score;
    for (const t of entry.tiers ?? []) {
      const key = t && tierCounts[t] !== undefined ? t : "miss";
      tierCounts[key]++;
    }
  }

  let maxStreak = 0;
  let streak = 0;
  let prevDayNum = null;
  for (const d of dates) {
    const dn = dayNumberFor(d);
    if (prevDayNum !== null && dn === prevDayNum + 1) {
      streak++;
    } else {
      streak = 1;
    }
    if (streak > maxStreak) maxStreak = streak;
    prevDayNum = dn;
  }

  let currentStreak = 0;
  if (dates.length > 0) {
    const todayStr = getMadridDateString();
    const todayNum = dayNumberFor(todayStr);
    const lastNum = dayNumberFor(dates[dates.length - 1]);
    if (todayNum - lastNum <= 1) {
      currentStreak = 1;
      for (let i = dates.length - 2; i >= 0; i--) {
        if (dayNumberFor(dates[i + 1]) - dayNumberFor(dates[i]) === 1) {
          currentStreak++;
        } else {
          break;
        }
      }
    }
  }

  return {
    gamesPlayed,
    totalScore,
    averageScore: gamesPlayed ? Math.round(totalScore / gamesPlayed) : 0,
    bestScore,
    currentStreak,
    maxStreak,
    tierCounts,
  };
}
