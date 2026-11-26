#!/usr/bin/env python3
"""
Gambón — Generador continuo de preguntas nuevas sin repetición.

Fuentes integradas:
1. Plantillas paramétricas sobre Wikidata SPARQL (100 % gratuito y verificado):
   - Municipios por provincia española (50 provincias)
   - Ciudades europeas por país (Francia, Italia, Alemania, Portugal, Reino Unido, etc.)
   - Clubes de fútbol por país europeo
   - Películas españolas por década o director célebre
   - Municipios y ríos de España por letra inicial
2. Sincronización opcional con https://krillion.io/api/today (--sync-krillion)
3. Generación creativa opcional con Gemini API si existe la variable de entorno GEMINI_API_KEY

Uso:
  python3 scripts/auto_refresh.py --count 7
  python3 scripts/auto_refresh.py --count 7 --sync-krillion
"""

import argparse
import json
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")
INDEX_PATH = os.path.join(DATA_DIR, "questions.json")
STATE_PATH = os.path.join(DATA_DIR, "generator_state.json")

SPARQL_ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "GambonAutoRefresh/1.0 (https://github.com/gambon-game)"


def norm(s: str) -> str:
    s = (s or "").strip().lower()
    nfkd = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in nfkd if not unicodedata.combining(c))
    s = re.sub(r"[^\w\s]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def sparql_query(query: str, timeout: int = 20, retries: int = 2):
    url = SPARQL_ENDPOINT + "?" + urllib.parse.urlencode({"query": query, "format": "json"})
    for attempt in range(retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return data.get("results", {}).get("bindings", [])
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504) and attempt < retries:
                time.sleep(2.5 * (attempt + 1))
                continue
            raise


def rows_to_compact_bank(rows, strip_prefixes=None, exclude_substrings=None, min_answers=12):
    by_norm = {}
    for r in rows:
        lbl = r.get("label", {}).get("value", "").strip()
        if not lbl or re.match(r"^Q\d+$", lbl):
            continue
        if len(lbl) < 2 or len(lbl) > 70:
            continue
        low = lbl.lower()
        if exclude_substrings and any(sub in low for sub in exclude_substrings):
            continue
        sl = int(r.get("sitelinks", {}).get("value", 0))
        aliases = []
        if strip_prefixes:
            for pref in strip_prefixes:
                if low.startswith(pref):
                    st = lbl[len(pref):].strip()
                    if len(st) >= 2:
                        aliases.append(st)
        k = norm(lbl)
        if not k:
            continue
        if k not in by_norm or sl > by_norm[k]["sl"]:
            by_norm[k] = {"label": lbl, "sl": sl, "aliases": aliases}

    items = sorted(by_norm.values(), key=lambda x: -x["sl"])
    if len(items) < min_answers:
        return None

    # Distribuir en los 6 tramos exactos por posición/familiaridad:
    # Top 2-3 -> p (Superficie, 10 pts)
    # Siguientes 2-3 (algo conocidos pero segunda línea) -> t (Falsa rareza, 15 pts)
    # Siguientes ~25% -> s (Aguas medias, 30 pts)
    # Siguientes ~35% -> r (Poco común, 60 pts)
    # Resto -> d (Abisal, 85 pts), reservando 1-2 joyas accesibles para k (100 pts)
    n = len(items)
    bank = []
    seen = set()

    # Elegir 1 o 2 joyas "k" (Uno entre un gambón) hacia el 75% de popularidad para que sea alcanzable
    gem_indices = set()
    if n >= 12:
        gem_indices.add(min(n - 1, max(6, int(n * 0.72))))
        if n >= 30:
            gem_indices.add(min(n - 1, max(8, int(n * 0.85))))

    for idx, it in enumerate(items):
        k = norm(it["label"])
        if k in seen:
            continue
        seen.add(k)
        clean_aliases = []
        for al in it["aliases"]:
            na = norm(al)
            if na and na != k and na not in seen:
                seen.add(na)
                clean_aliases.append(al)

        if idx in gem_indices:
            tcode = "k"
        elif idx < min(3, max(1, n // 10)):
            tcode = "p"
        elif idx < min(6, max(2, n // 5)):
            tcode = "t"
        elif idx < max(8, int(n * 0.35)):
            tcode = "s"
        elif idx < max(10, int(n * 0.65)):
            tcode = "r"
        else:
            tcode = "d"

        if clean_aliases:
            bank.append([it["label"], tcode, clean_aliases[:3]])
        else:
            bank.append([it["label"], tcode])

    return bank if len(bank) >= min_answers else None


# ==================== CATÁLOGO DE PLANTILLAS PARAMÉTRICAS ====================
PROVINCES_ES = [
    ("Q95028", "Madrid", "Comunidad de Madrid"),
    ("Q81949", "Barcelona", "Cataluña"),
    ("Q54925", "Valencia", "Comunidad Valenciana"),
    ("Q95088", "Sevilla", "Andalucía"),
    ("Q95025", "Málaga", "Andalucía"),
    ("Q54936", "Alicante", "Comunidad Valenciana"),
    ("Q95017", "Granada", "Andalucía"),
    ("Q81801", "Cádiz", "Andalucía"),
    ("Q81972", "Córdoba", "Andalucía"),
    ("Q55180", "Zaragoza", "Aragón"),
    ("Q93366", "Vizcaya", "País Vasco"),
    ("Q95010", "Islas Baleares", "Illes Balears"),
    ("Q95080", "Las Palmas", "Canarias"),
    ("Q95079", "Santa Cruz de Tenerife", "Canarias"),
    ("Q71097", "Salamanca", "Castilla y León"),
    ("Q71097", "Salamanca", "Castilla y León"),  # dedup handled by key
    ("Q55271", "Toledo", "Castilla-La Mancha"),
    ("Q82119", "A Coruña", "Galicia"),
    ("Q95086", "Pontevedra", "Galicia"),
    ("Q95032", "Asturias", "Principado de Asturias"),
    ("Q54939", "Cantabria", "Cantabria"),
    ("Q55269", "Navarra", "Comunidad Foral de Navarra"),
    ("Q5727", "La Rioja", "La Rioja"),
    ("Q95062", "Girona", "Cataluña"),
    ("Q95035", "Tarragona", "Cataluña"),
    ("Q54942", "Castellón", "Comunidad Valenciana"),
    ("Q95019", "Murcia", "Región de Murcia"),
    ("Q95022", "Almería", "Andalucía"),
    ("Q95030", "Jaén", "Andalucía"),
    ("Q95020", "Huelva", "Andalucía"),
    ("Q81803", "Badajoz", "Extremadura"),
    ("Q81977", "Cáceres", "Extremadura"),
    ("Q71140", "León", "Castilla y León"),
    ("Q71113", "Burgos", "Castilla y León"),
    ("Q71103", "Valladolid", "Castilla y León"),
    ("Q55272", "Segovia", "Castilla y León"),
    ("Q55270", "Ávila", "Castilla y León"),
    ("Q54896", "Cuenca", "Castilla-La Mancha"),
    ("Q54929", "Ciudad Real", "Castilla-La Mancha"),
    ("Q54899", "Albacete", "Castilla-La Mancha"),
    ("Q55182", "Huesca", "Aragón"),
    ("Q55188", "Teruel", "Aragón"),
]

EU_COUNTRIES_CITIES = [
    ("Q142", "Francia", "francesa"),
    ("Q38", "Italia", "italiana"),
    ("Q183", "Alemania", "alemana"),
    ("Q45", "Portugal", "portuguesa"),
    ("Q145", "Reino Unido", "británica"),
    ("Q55", "Países Bajos", "neerlandesa"),
    ("Q31", "Bélgica", "belga"),
    ("Q36", "Polonia", "polaca"),
    ("Q41", "Grecia", "griega"),
    ("Q40", "Austria", "austriaca"),
    ("Q39", "Suiza", "suiza"),
    ("Q34", "Suecia", "sueca"),
    ("Q20", "Noruega", "noruega"),
    ("Q27", "Irlanda", "irlandesa"),
]

EU_COUNTRIES_CLUBS = [
    ("Q145", "Reino Unido"),
    ("Q38", "Italia"),
    ("Q183", "Alemania"),
    ("Q142", "Francia"),
    ("Q45", "Portugal"),
    ("Q55", "Países Bajos"),
    ("Q31", "Bélgica"),
    ("Q36", "Polonia"),
]

DIRECTORS = [
    ("Q53096", "Pedro Almodóvar", "España"),
    ("Q313562", "Alejandro Amenábar", "España"),
    ("Q55209", "Luis Buñuel", "España"),
    ("Q8877", "Steven Spielberg", "EE. UU."),
    ("Q41148", "Martin Scorsese", "EE. UU."),
    ("Q3772", "Quentin Tarantino", "EE. UU."),
    ("Q25191", "Christopher Nolan", "Reino Unido"),
    ("Q7374", "Alfred Hitchcock", "Reino Unido"),
    ("Q2001", "Stanley Kubrick", "EE. UU."),
    ("Q55407", "Hayao Miyazaki", "Japón"),
]

SPANISH_DECADES = [
    (1970, 1979, "los años 70"),
    (1980, 1989, "los años 80"),
    (1990, 1999, "los años 90"),
    (2000, 2009, "la década de 2000"),
    (2010, 2019, "la década de 2010"),
    (2020, 2026, "la década de 2020"),
]


def build_template_specs():
    specs = []
    seen_keys = set()

    # 1. Ciudades por país europeo (cultura general accesible)
    for qid, cname, adj in EU_COUNTRIES_CITIES:
        key = f"city_country:{qid}"
        sparql = f"""
            SELECT DISTINCT ?item ?label ?sitelinks WHERE {{
              ?item wdt:P31 wd:Q515 ;
                    wdt:P17 wd:{qid} ;
                    wikibase:sitelinks ?sitelinks ;
                    rdfs:label ?label .
              FILTER(LANG(?label) = "es" && ?sitelinks >= 12)
            }}
            LIMIT 400
        """
        specs.append({
            "key": key,
            "category": "geografia",
            "region": "es_eu",
            "prompt": f"Nombra una ciudad de {cname}",
            "fact": f"{cname} cuenta con un rico entramado urbano que combina grandes metrópolis con ciudades históricas de tamaño medio.",
            "sparql": sparql,
            "exclude": ["(", "distrito", "barrio"],
            "min_answers": 15,
            "liveRule": {"type": "eu_city", "countryQid": qid, "countryName": cname},
        })

    # 3. Clubes de fútbol por país europeo
    for qid, cname in EU_COUNTRIES_CLUBS:
        key = f"club_country:{qid}"
        sparql = f"""
            SELECT DISTINCT ?item ?label ?sitelinks WHERE {{
              ?item wdt:P31 wd:Q476028 ;
                    wdt:P17 wd:{qid} ;
                    wikibase:sitelinks ?sitelinks ;
                    rdfs:label ?label .
              FILTER(LANG(?label) = "es" && ?sitelinks >= 10)
            }}
            LIMIT 400
        """
        specs.append({
            "key": key,
            "category": "deportes",
            "region": "es_eu",
            "prompt": f"Nombra un club de fútbol de {cname}",
            "fact": f"El fútbol de clubes en {cname} cuenta con entidades centenarias repartidas por múltiples divisiones profesionales y regionales.",
            "sparql": sparql,
            "exclude": ["selección", "femenin", "("],
            "min_answers": 15,
            "liveRule": {"type": "eu_club", "countryQid": qid, "countryName": cname},
        })

    # 4. Películas por director famoso
    for qid, dname, origin in DIRECTORS:
        key = f"dir_films:{qid}"
        region = "es_eu" if origin in ("España", "Reino Unido") else "global"
        sparql = f"""
            SELECT DISTINCT ?item ?label ?sitelinks WHERE {{
              ?item wdt:P31 wd:Q11424 ;
                    wdt:P57 wd:{qid} ;
                    wikibase:sitelinks ?sitelinks ;
                    rdfs:label ?label .
              FILTER(LANG(?label) = "es" && ?sitelinks >= 5)
            }}
            LIMIT 100
        """
        specs.append({
            "key": key,
            "category": "cultura",
            "region": region,
            "prompt": f"Nombra una película dirigida por {dname}",
            "fact": f"La filmografía de {dname} incluye títulos fundamentales en la historia del cine internacional.",
            "sparql": sparql,
            "exclude": ["("],
            "min_answers": 10,
            "liveRule": {"type": "director_film", "directorQid": qid},
        })

    # 5. Películas españolas por década
    for y1, y2, label_dec in SPANISH_DECADES:
        key = f"es_films_dec:{y1}"
        sparql = f"""
            SELECT DISTINCT ?item ?label ?sitelinks WHERE {{
              ?item wdt:P31 wd:Q11424 ;
                    wdt:P495 wd:Q29 ;
                    wdt:P577 ?date ;
                    wikibase:sitelinks ?sitelinks ;
                    rdfs:label ?label .
              FILTER(LANG(?label) = "es" && ?sitelinks >= 4 && YEAR(?date) >= {y1} && YEAR(?date) <= {y2})
            }}
            LIMIT 500
        """
        specs.append({
            "key": key,
            "category": "cultura",
            "region": "es_eu",
            "prompt": f"Nombra una película española estrenada en {label_dec}",
            "fact": f"El cine español de {label_dec} dejó obras premiadas tanto en los Goya como en los grandes festivales internacionales.",
            "sparql": sparql,
            "exclude": ["(", "porn"],
            "min_answers": 15,
            "liveRule": {"type": "es_film"},
        })

    return specs


def fetch_krillion_today_prompt_suggestions():
    """Lee el feed diario de krillion.io para registrar ideas no-EE.UU. en generator_state."""
    try:
        req = urllib.request.Request(
            "https://krillion.io/api/today",
            headers={"User-Agent": USER_AGENT},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data.get("prompts", [])
    except Exception:
        return []


def maybe_generate_with_gemini(existing_prompts, needed):
    """
    Si existe GEMINI_API_KEY en el entorno, genera consignas nuevas en español con `liveRule`
    (sin bancos locales en disco; todas las respuestas se verifican en la nube en tiempo real).
    """
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or needed <= 0:
        return []

    sample_existing = "\n".join(f"- {p}" for p in list(existing_prompts)[-40:])
    allowed_types = "country, eu_city, eu_club, es_monument, eu_monument, videogame, es_film, es_writer, es_actor, es_director, es_band, es_dish, boardgame, painter, philosopher, nobel, volcano, desert, album"
    prompt_text = f"""Eres el editor de Gambón (clon español de Krillion.io sin almacenamiento local).
Genera exactamente {needed} preguntas NUEVAS en español (que NO repitan ninguna de estas recientes):
{sample_existing}

Reglas estrictas:
- 60% temática España y Europa, 40% cultura global reconocible.
- Deben ser preguntas de cultura general para las que una persona media tenga al menos una respuesta (PROHIBIDO pedir municipios de provincias concretas ni trivia hiperlocal de EE.UU.).
- Asigna un "liveRule" válido con "type" entre: {allowed_types}. Puede incluir "startsWith" o "continent" o "countryQid" si procede.
- Incluye un dato curioso breve (1-2 frases en español) en "fact".
- Devuelve SOLO un JSON array válido con objetos:
  {{"category":"geografia|historia|cultura|deportes|ciencia|sociedad","region":"es_eu|global","prompt":"Nombra ...","fact":"...","liveRule":{{"type":"..."}}}}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt_text}]}],
        "generationConfig": {"responseMimeType": "application/json"},
    }).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            out = json.loads(resp.read().decode("utf-8"))
        text = out["candidates"][0]["content"]["parts"][0]["text"]
        items = json.loads(text)
        valid = []
        for it in items:
            if (
                isinstance(it, dict)
                and it.get("prompt")
                and norm(it["prompt"]) not in existing_prompts
                and isinstance(it.get("liveRule"), dict)
                and it["liveRule"].get("type")
            ):
                valid.append(it)
        return valid
    except Exception as e:
        print(f"[gemini] skipped: {e}")
        return []


def main():
    parser = argparse.ArgumentParser(description="Generador continuo cero-almacenamiento para Gambón")
    parser.add_argument("--count", type=int, default=7, help="Número de preguntas nuevas a intentar añadir")
    parser.add_argument("--sync-krillion", action="store_true", help="Registrar también ideas del feed diario de krillion.io")
    args = parser.parse_args()

    with open(INDEX_PATH, "r", encoding="utf-8") as f:
        index_data = json.load(f)
    questions = index_data["questions"]

    if os.path.exists(STATE_PATH):
        with open(STATE_PATH, "r", encoding="utf-8") as f:
            gen_state = json.load(f)
    else:
        gen_state = {"usedKeys": [], "krillionSeenPrompts": []}

    used_keys = set(gen_state.get("usedKeys", []))
    existing_norm_prompts = {norm(q["prompt"]) for q in questions}
    max_num = max(int(re.sub(r"\D", "", q["id"]) or 0) for q in questions)

    if args.sync_krillion:
        k_prompts = fetch_krillion_today_prompt_suggestions()
        seen_k = set(gen_state.get("krillionSeenPrompts", []))
        for kp in k_prompts:
            txt = kp.get("text")
            if txt and txt not in seen_k:
                seen_k.add(txt)
        gen_state["krillionSeenPrompts"] = sorted(seen_k)
        print(f"[krillion-sync] {len(k_prompts)} prompts leídos; histórico guardado: {len(seen_k)}")

    specs = build_template_specs()
    added = 0

    for spec in specs:
        if added >= args.count:
            break
        if spec["key"] in used_keys or norm(spec["prompt"]) in existing_norm_prompts:
            continue

        # Verificamos rápidamente en Wikidata que la plantilla tiene suficientes entidades vivas, sin guardar banco en disco
        try:
            rows = sparql_query(spec["sparql"])
            valid_count = sum(1 for r in rows if r.get("label", {}).get("value"))
        except Exception as e:
            print(f"[warn] {spec['key']} failed (will retry next run): {e}")
            time.sleep(1.2)
            continue

        used_keys.add(spec["key"])
        if valid_count < spec.get("min_answers", 12):
            continue

        max_num += 1
        qid = f"q{max_num}"
        meta = {
            "id": qid,
            "category": spec["category"],
            "region": spec["region"],
            "prompt": spec["prompt"],
            "fact": spec["fact"],
            "liveRule": spec["liveRule"],
        }
        questions.append(meta)
        existing_norm_prompts.add(norm(spec["prompt"]))
        added += 1
        print(f"[added-live] {qid}: {spec['prompt']} (verificada en Wikidata: {valid_count}+ entidades, 0 archivos locales)")
        time.sleep(1.0)

    if added < args.count:
        ai_items = maybe_generate_with_gemini(existing_norm_prompts, args.count - added)
        for it in ai_items:
            max_num += 1
            qid = f"q{max_num}"
            questions.append({
                "id": qid,
                "category": it["category"],
                "region": it["region"],
                "prompt": it["prompt"],
                "fact": it["fact"],
                "liveRule": it["liveRule"],
            })
            added += 1
            print(f"[added-ai-live] {qid}: {it['prompt']}")

    index_data["questions"] = questions
    index_data["mode"] = "zero-storage-live"
    index_data["version"] = index_data.get("version", 5) + (1 if added > 0 else 0)
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(index_data, f, ensure_ascii=False, indent=2)

    gen_state["usedKeys"] = sorted(used_keys)
    with open(STATE_PATH, "w", encoding="utf-8") as f:
        json.dump(gen_state, f, ensure_ascii=False, indent=2)

    print(f"Resumen: +{added} consignas cero-almacenamiento añadidas. Total actual: {len(questions)} consignas.")


if __name__ == "__main__":
    main()
