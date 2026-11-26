import {
  ANSWER_MS,
  CATEGORIES,
  DEPTH_METERS_PER_POINT,
  MAX_ANSWER_LENGTH,
  MAX_DAY_SCORE,
  MISS_EMOJI,
  PREVIEW_MS,
  ROUNDS_PER_DAY,
  SCORE_BANDS,
  TIERS,
  TIERS_BY_DEPTH,
  URGENCY_MS,
  bandFor,
  buildShareText,
  computeStats,
  dayNumberFor,
  evaluateAnswer,
  formatSpanishDate,
  getDailyPrompts,
  getMadridDateString,
  getNextMadridMidnightMs,
  getPracticePrompts,
  normalizeText,
  registerAnswerInMemory,
  verifyLiveAnswer,
  warmQuestionFromCloud,
} from "./engine.js";

const STORAGE_KEYS = {
  theme: "gambon:theme",
  history: "gambon:daily-history",
  activeDaily: "gambon:daily-active",
  practiceCount: "gambon:practice-counter",
  geminiKey: "gambon:gemini-key",
};

const CATEGORY_ICONS = {
  geografia: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  historia: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-8h6v8"/></svg>`,
  cultura: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  deportes: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`,
  ciencia: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/></svg>`,
  sociedad: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`,
};

const SUN_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatNumber(n) {
  return Number(n).toLocaleString("es-ES");
}

function tierColor(tierId) {
  return tierId && TIERS[tierId] ? `var(--tier-${tierId})` : "var(--tier-miss)";
}

function tierBg(tierId) {
  return tierId && TIERS[tierId] ? `var(--tier-${tierId}-bg)` : "var(--tier-miss-bg)";
}

async function ensurePromptBank(prompt, timeoutMs = 3600, forceIfEmpty = false) {
  if (!prompt) return prompt;
  if (forceIfEmpty && (prompt.answers?.length ?? 0) <= 5) {
    prompt._cloudWarmed = false;
  }
  if (prompt._cloudWarmed) return prompt;
  await warmQuestionFromCloud(prompt, { timeoutMs });
  return prompt;
}

async function preloadBanksInBackground(prompts) {
  // Precalienta en RAM solo las dos primeras rondas para evitar saturar Wikipedia/Wikidata con 7 peticiones simultáneas
  for (const p of prompts.slice(0, 2)) {
    if (state.verifyingLive) {
      await new Promise((r) => setTimeout(r, 400));
    }
    if (!p._cloudWarmed) {
      await ensurePromptBank(p, 3500).catch(() => {});
      await new Promise((r) => setTimeout(r, 180));
    }
  }
  const statusBar = document.getElementById("live-radar-status");
  const g = state.game;
  if (statusBar && g && g.phase === "answering" && !state.verifyingLive) {
    const cur = g.prompts[g.roundIndex];
    statusBar.textContent = formatRadarStatus(cur);
  }
}

function formatRadarStatus(prompt) {
  const count = prompt?.answers?.length ?? 0;
  if (count > 0) {
    return `Nube en RAM: ${formatNumber(count)} respuestas categorizadas · Radar en vivo activo (pausa el reloj)`;
  }
  return "Sin banco local · Verificación en directo multi-fuente (pausa el reloj)";
}

const state = {
  questions: [],
  mode: "daily", // "daily" | "practice"
  todayStr: getMadridDateString(),
  dayNumber: 1,
  dailyPrompts: [],
  game: null,
  rejection: null,
  correction: null, // { from, to, suggestions }
  inputDraft: "",
  submitting: false,
  verifyingLive: false,
  pausedRemainingMs: null,
  copiedShare: false,
  roundPoolExpanded: false,
  expandedRoundId: null,
  catchFilterTier: "all",
  catchSearchQuery: "",
  catchVisibleLimit: 100,
  rafId: null,
  countdownIntervalId: null,
};

const appEl = document.getElementById("app");
const headerEditionEl = document.getElementById("header-edition");
const modeDailyBtn = document.getElementById("mode-daily-btn");
const modePracticeBtn = document.getElementById("mode-practice-btn");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const themeIconEl = document.getElementById("theme-icon");

function syncThemeIcon() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  themeIconEl.innerHTML = isDark ? SUN_ICON : MOON_ICON;
  themeToggleBtn.setAttribute(
    "aria-label",
    isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
  );
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(STORAGE_KEYS.theme, next);
  } catch {}
  syncThemeIcon();
}

function loadHistory() {
  return readJson(STORAGE_KEYS.history, {});
}

function saveDailyCompletion(game) {
  const history = loadHistory();
  const score = game.results.reduce((sum, r) => sum + r.score, 0);
  const tiers = game.results.map((r) => r.tier ?? "miss");
  history[game.date] = {
    date: game.date,
    dayNumber: game.editionNumber,
    score,
    tiers,
    results: game.results,
    completedAt: Date.now(),
  };
  writeJson(STORAGE_KEYS.history, history);
  try {
    localStorage.removeItem(STORAGE_KEYS.activeDaily);
  } catch {}
}

function persistActiveDaily() {
  if (!state.game || state.game.mode !== "daily" || state.game.phase === "done") return;
  writeJson(STORAGE_KEYS.activeDaily, {
    date: state.game.date,
    editionNumber: state.game.editionNumber,
    roundIndex: state.game.roundIndex,
    phase: state.game.phase,
    previewEndsAt: state.game.previewEndsAt,
    answerEndsAt: state.game.answerEndsAt,
    results: state.game.results,
  });
}

function buildDailyGame() {
  const todayStr = getMadridDateString();
  state.todayStr = todayStr;
  state.dayNumber = dayNumberFor(todayStr);
  state.dailyPrompts = getDailyPrompts(state.questions, todayStr);

  const history = loadHistory();
  const completed = history[todayStr];
  if (completed) {
    return {
      mode: "daily",
      date: todayStr,
      editionNumber: completed.dayNumber ?? state.dayNumber,
      prompts: state.dailyPrompts,
      roundIndex: ROUNDS_PER_DAY - 1,
      phase: "done",
      previewEndsAt: null,
      answerEndsAt: null,
      results: completed.results,
    };
  }

  const saved = readJson(STORAGE_KEYS.activeDaily, null);
  if (saved && saved.date === todayStr && Array.isArray(saved.results)) {
    const now = Date.now();
    const restored = {
      mode: "daily",
      date: todayStr,
      editionNumber: saved.editionNumber ?? state.dayNumber,
      prompts: state.dailyPrompts,
      roundIndex: saved.roundIndex ?? 0,
      phase: saved.phase ?? "intro",
      previewEndsAt: saved.previewEndsAt ?? null,
      answerEndsAt: saved.answerEndsAt ?? null,
      results: saved.results,
    };
    if (restored.phase === "preview" && restored.previewEndsAt && now >= restored.previewEndsAt) {
      restored.phase = "answering";
      restored.answerEndsAt = restored.previewEndsAt + ANSWER_MS;
    }
    if (restored.phase === "answering" && restored.answerEndsAt && now >= restored.answerEndsAt) {
      const prompt = restored.prompts[restored.roundIndex];
      restored.results = [
        ...restored.results,
        {
          promptId: prompt.id,
          promptText: prompt.prompt,
          category: prompt.category,
          fact: prompt.fact,
          rawAnswer: null,
          answer: null,
          tier: null,
          score: 0,
          correctedFrom: null,
          viaWikidata: false,
        },
      ];
      restored.phase = "feedback";
      restored.answerEndsAt = null;
      restored.previewEndsAt = null;
    }
    return restored;
  }

  return {
    mode: "daily",
    date: todayStr,
    editionNumber: state.dayNumber,
    prompts: state.dailyPrompts,
    roundIndex: 0,
    phase: "intro",
    previewEndsAt: null,
    answerEndsAt: null,
    results: [],
  };
}

function buildPracticeGame(startImmediately = false) {
  const prevCount = Number(readJson(STORAGE_KEYS.practiceCount, 0)) || 0;
  const nextCount = prevCount + 1;
  writeJson(STORAGE_KEYS.practiceCount, nextCount);

  const dailyIds = new Set(state.dailyPrompts.map((q) => q.id));
  const prompts = getPracticePrompts(state.questions, dailyIds);
  const now = Date.now();

  return {
    mode: "practice",
    date: state.todayStr,
    editionNumber: nextCount,
    prompts,
    roundIndex: 0,
    phase: startImmediately ? "answering" : "intro",
    previewEndsAt: null,
    answerEndsAt: startImmediately ? now + ANSWER_MS : null,
    results: [],
  };
}

async function switchMode(targetMode) {
  if (state.mode === targetMode && state.game) return;
  stopTimers();
  state.mode = targetMode;
  state.rejection = null;
  state.correction = null;
  state.inputDraft = "";
  state.submitting = false;
  state.copiedShare = false;
  state.expandedRoundId = null;
  state.catchFilterTier = "all";
  state.catchSearchQuery = "";
  state.catchVisibleLimit = 100;

  modeDailyBtn.setAttribute("aria-pressed", String(targetMode === "daily"));
  modePracticeBtn.setAttribute("aria-pressed", String(targetMode === "practice"));

  state.game = targetMode === "daily" ? buildDailyGame() : buildPracticeGame(false);
  render();
  preloadBanksInBackground(state.game.prompts);
}

async function beginRound(roundIndex) {
  state.rejection = null;
  state.correction = null;
  state.inputDraft = "";
  state.submitting = false;
  state.roundPoolExpanded = false;
  state.catchFilterTier = "all";
  state.catchSearchQuery = "";
  state.catchVisibleLimit = 100;
  // Precalentar en RAM la ronda actual (máx 1200ms para arrancar el reloj sin esperas perceptibles)
  await ensurePromptBank(state.game.prompts[roundIndex], 1200);
  state.game = {
    ...state.game,
    roundIndex,
    phase: "answering",
    previewEndsAt: null,
    answerEndsAt: Date.now() + ANSWER_MS,
  };
  persistActiveDaily();
  render();
}

function recordRoundOutcome(outcome) {
  const g = state.game;
  if (!g || g.results.length !== g.roundIndex) return;
  state.rejection = null;
  state.correction = null;
  state.inputDraft = "";
  state.submitting = false;
  state.roundPoolExpanded = false;
  state.catchFilterTier = "all";
  state.catchSearchQuery = "";
  state.catchVisibleLimit = 100;
  state.game = {
    ...g,
    phase: "feedback",
    previewEndsAt: null,
    answerEndsAt: null,
    results: [...g.results, outcome],
  };
  persistActiveDaily();
  render();

  // Asegurar que el pool de esta ronda esté completo para consultarlo y precalentar silenciosamente la siguiente ronda
  const curPrompt = state.game.prompts[g.roundIndex];
  const nextPrompt = state.game.prompts[g.roundIndex + 1];
  (async () => {
    if (curPrompt && (curPrompt.answers?.length ?? 0) <= 5) {
      await ensurePromptBank(curPrompt, 4200, true).catch(() => {});
      const toggleBtn = document.getElementById("toggle-round-pool-btn");
      if (toggleBtn && state.game?.phase === "feedback") {
        toggleBtn.textContent = state.roundPoolExpanded
          ? `Ocultar pool aceptado (${formatNumber(curPrompt.answers?.length ?? 0)})`
          : `Consultar pool de respuestas aceptadas (${formatNumber(curPrompt.answers?.length ?? 0)})`;
      }
    }
    if (nextPrompt && !nextPrompt._cloudWarmed) {
      await ensurePromptBank(nextPrompt, 3500).catch(() => {});
    }
  })();
}

function advanceAfterFeedback() {
  const g = state.game;
  if (!g || g.phase !== "feedback") return;
  if (g.roundIndex >= ROUNDS_PER_DAY - 1) {
    state.game = {
      ...g,
      phase: "done",
      previewEndsAt: null,
      answerEndsAt: null,
    };
    if (g.mode === "daily") {
      saveDailyCompletion(state.game);
    }
    render();
  } else {
    beginRound(g.roundIndex + 1);
  }
}

async function submitCurrentAnswer(rawText, isTimeoutSubmit = false) {
  const g = state.game;
  if (!g || g.phase !== "answering" || state.submitting) return;
  const prompt = g.prompts[g.roundIndex];
  const trimmed = (rawText ?? "").trim();

  if (!trimmed) {
    if (isTimeoutSubmit) {
      recordRoundOutcome({
        promptId: prompt.id,
        promptText: prompt.prompt,
        category: prompt.category,
        fact: prompt.fact,
        rawAnswer: null,
        answer: null,
        tier: null,
        score: 0,
        correctedFrom: null,
        viaWikidata: false,
      });
    } else {
      state.rejection = "Escribe una respuesta antes de enviar.";
      updateRejectBox();
    }
    return;
  }

  await ensurePromptBank(prompt);
  const evaluation = evaluateAnswer(prompt, trimmed);
  if (evaluation.accepted) {
    recordRoundOutcome({
      promptId: prompt.id,
      promptText: prompt.prompt,
      category: prompt.category,
      fact: prompt.fact,
      rawAnswer: trimmed,
      answer: evaluation.displayAnswer,
      tier: evaluation.tier,
      score: evaluation.score,
      correctedFrom: evaluation.correctedFrom,
      viaWikidata: false,
    });
    return;
  }

  // Sugerencia estilo Krillion (ds-correction): si se acerca a una respuesta válida,
  // rellena el campo con la mejor coincidencia y ofrece confirmar o elegir otra sugerencia.
  if (!isTimeoutSubmit && evaluation.suggestions && evaluation.suggestions.length > 0) {
    const top = evaluation.suggestions[0].answer;
    state.rejection = null;
    state.correction = {
      from: trimmed,
      to: top,
      suggestions: evaluation.suggestions,
    };
    state.inputDraft = top;
    const inputEl = document.getElementById("answer-input");
    if (inputEl) {
      inputEl.value = top;
      inputEl.focus();
      inputEl.setSelectionRange(top.length, top.length);
    }
    updateRejectBox();
    updateCorrectionBox();
    return;
  }

  // Si no está en la memoria RAM precalentada, pausar el reloj y consultar fuentes en vivo (Wikipedia ES/EN + Wikidata + REST Countries + iTunes/TVMaze + IA)
  const geminiKey = (() => {
    try { return localStorage.getItem(STORAGE_KEYS.geminiKey) || ""; } catch { return ""; }
  })();

  if (!isTimeoutSubmit && (prompt.liveRule || prompt.wikidataRule || geminiKey)) {
    const remainingMs = g.answerEndsAt ? Math.max(0, g.answerEndsAt - Date.now()) : ANSWER_MS;
    state.submitting = true;
    state.verifyingLive = true;
    state.pausedRemainingMs = remainingMs;
    state.game = { ...g, answerEndsAt: null };
    stopTimers();

    const submitBtn = document.getElementById("submit-answer-btn");
    const statusBar = document.getElementById("live-radar-status");
    const inputEl = document.getElementById("answer-input");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Verificando…";
    }
    if (inputEl) inputEl.disabled = true;
    if (statusBar) {
      statusBar.textContent = "⏸ Reloj en pausa · consultando fuentes online en directo…";
    }

    const liveHit = await verifyLiveAnswer(prompt, trimmed, { timeoutMs: 4800, geminiKey });
    state.submitting = false;
    state.verifyingLive = false;

    if (
      state.game &&
      state.game.phase === "answering" &&
      state.game.roundIndex === g.roundIndex
    ) {
      if (liveHit && liveHit.accepted) {
        registerAnswerInMemory(prompt, liveHit.displayAnswer, liveHit.tier, [trimmed]);
        recordRoundOutcome({
          promptId: prompt.id,
          promptText: prompt.prompt,
          category: prompt.category,
          fact: prompt.fact,
          rawAnswer: trimmed,
          answer: liveHit.displayAnswer,
          tier: liveHit.tier,
          score: liveHit.score,
          correctedFrom: null,
          viaWikidata: true,
          liveSource: liveHit.liveSource,
        });
        return;
      }

      // Reanudar reloj exactamente donde se quedó
      state.game = { ...state.game, answerEndsAt: Date.now() + state.pausedRemainingMs };
      state.pausedRemainingMs = null;
      startTimerLoop();

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar";
      }
      if (inputEl) {
        inputEl.disabled = false;
        inputEl.focus();
      }
      if (statusBar) {
        statusBar.textContent = formatRadarStatus(prompt);
      }

      // Si las fuentes en vivo detectaron una errata o coincidencia parcial cercana, mostrar ficha de sugerencia
      if (liveHit && Array.isArray(liveHit.suggestions) && liveHit.suggestions.length > 0) {
        state.rejection = null;
        state.correction = { suggestions: liveHit.suggestions, rawInput: trimmed };
        updateRejectBox();
        updateCorrectionBox();
        return;
      }
    } else {
      return;
    }
  }

  if (isTimeoutSubmit) {
    recordRoundOutcome({
      promptId: prompt.id,
      promptText: prompt.prompt,
      category: prompt.category,
      fact: prompt.fact,
      rawAnswer: trimmed,
      answer: null,
      tier: null,
      score: 0,
      correctedFrom: null,
      viaWikidata: false,
    });
    return;
  }

  state.rejection = evaluation.reason;
  updateRejectBox();
  const inputEl = document.getElementById("answer-input");
  if (inputEl) inputEl.focus();
}

function updateRejectBox() {
  const existing = document.getElementById("reject-feedback");
  if (!existing) return;
  if (!state.rejection) {
    existing.hidden = true;
    existing.textContent = "";
    return;
  }
  existing.hidden = false;
  existing.classList.remove("reject-msg");
  void existing.offsetWidth;
  existing.classList.add("reject-msg");
  existing.textContent = state.rejection;
}

function renderCorrectionInner(corr) {
  if (!corr) return "";
  const chips = (corr.suggestions ?? [])
    .map(
      (s) =>
        `<button type="button" class="suggestion-chip" data-suggest-answer="${escapeHtml(s.answer)}">${escapeHtml(s.answer)}</button>`
    )
    .join("");
  return `
    <div class="correction-header">
      <span class="correction-change">«${escapeHtml(corr.from)}» → <strong>«${escapeHtml(corr.to)}»</strong></span>
      <span class="correction-hint">Pulsa Enviar para confirmar · o elige una opción</span>
    </div>
    ${chips ? `<div class="suggestion-chips">${chips}</div>` : ""}
  `;
}

function updateCorrectionBox() {
  const box = document.getElementById("answer-correction");
  if (!box) return;
  if (!state.correction) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  box.innerHTML = renderCorrectionInner(state.correction);
  box.querySelectorAll("[data-suggest-answer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const chosen = btn.getAttribute("data-suggest-answer");
      submitCurrentAnswer(chosen, false);
    });
  });
}

function stopTimers() {
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  if (state.countdownIntervalId !== null) {
    clearInterval(state.countdownIntervalId);
    state.countdownIntervalId = null;
  }
}

function startTimerLoop() {
  stopTimers();
  const g = state.game;
  if (!g) return;

  if (g.phase === "preview" || g.phase === "answering") {
    const circumference = 2 * Math.PI * 20;
    const tick = () => {
      const curr = state.game;
      if (!curr) return;
      const now = Date.now();

      if (curr.phase === "preview" && curr.previewEndsAt) {
        const rem = Math.max(0, curr.previewEndsAt - now);
        const sec = Math.max(1, Math.ceil(rem / 1000));
        const countEl = document.getElementById("preview-count");
        if (countEl) countEl.textContent = String(sec);

        if (rem <= 0) {
          state.game = {
            ...curr,
            phase: "answering",
            previewEndsAt: null,
            answerEndsAt: curr.previewEndsAt + ANSWER_MS,
          };
          persistActiveDaily();
          render();
          return;
        }
        state.rafId = requestAnimationFrame(tick);
      } else if (curr.phase === "answering" && curr.answerEndsAt) {
        const rem = Math.max(0, curr.answerEndsAt - now);
        const ratio = rem / ANSWER_MS;
        const sec = Math.ceil(rem / 1000);
        const isHot = rem <= URGENCY_MS;

        const digitsEl = document.getElementById("timer-digits");
        const ringWrap = document.getElementById("timer-ring-wrap");
        const ringFg = document.getElementById("timer-ring-fg");
        const fuseFill = document.getElementById("fuse-fill");

        if (digitsEl) digitsEl.textContent = String(sec);
        if (ringFg) ringFg.style.strokeDashoffset = String(circumference * (1 - ratio));
        if (fuseFill) fuseFill.style.transform = `scaleX(${ratio})`;
        if (ringWrap) ringWrap.classList.toggle("is-hot", isHot);
        if (fuseFill) fuseFill.classList.toggle("is-hot", isHot);

        if (rem <= 0) {
          if (!state.submitting) {
            const inputEl = document.getElementById("answer-input");
            const currentText = inputEl ? inputEl.value : state.inputDraft;
            submitCurrentAnswer(currentText, true);
          }
          return;
        }
        state.rafId = requestAnimationFrame(tick);
      }
    };
    state.rafId = requestAnimationFrame(tick);
  } else if (g.phase === "done" && g.mode === "daily") {
    const updateClock = () => {
      const clockEl = document.getElementById("next-daily-clock");
      if (!clockEl) return;
      const diff = Math.max(0, getNextMadridMidnightMs() - Date.now());
      if (diff <= 0) {
        clockEl.textContent = "¡Disponible! Recarga para jugar";
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      clockEl.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    };
    updateClock();
    state.countdownIntervalId = setInterval(updateClock, 1000);
  }
}

function renderProgressHud(g) {
  const totalScore = g.results.reduce((sum, r) => sum + r.score, 0);
  const dots = Array.from({ length: ROUNDS_PER_DAY }, (_, idx) => {
    const res = g.results[idx];
    const isCurrent = idx === g.roundIndex && g.phase !== "done";
    if (res) {
      const emoji = res.tier ? TIERS[res.tier].emoji : MISS_EMOJI;
      const bg = tierBg(res.tier);
      const title = res.tier ? `${TIERS[res.tier].name} (${res.score} pts)` : "Sin captura (0 pts)";
      return `<span class="progress-dot is-done" style="background:${bg}" title="${escapeHtml(title)}">${emoji}</span>`;
    }
    return `<span class="progress-dot ${isCurrent ? "is-active" : ""}" aria-label="Consigna ${idx + 1}">${idx + 1}</span>`;
  }).join("");

  return `
    <div class="round-hud">
      <div class="progress-dots" aria-label="Progreso de las 7 consignas">${dots}</div>
      <div class="hud-score"><strong>${totalScore}</strong> pts · -${formatNumber(totalScore * DEPTH_METERS_PER_POINT)} m</div>
    </div>
  `;
}

function renderIntro(g) {
  const stats = computeStats(loadHistory());
  const isPractice = g.mode === "practice";
  const dateLabel = formatSpanishDate(g.date);

  const tierCards = TIERS_BY_DEPTH.slice()
    .reverse()
    .map(
      (t) => `
      <div class="tier-pill-card">
        <span class="tier-pill-emoji" aria-hidden="true">${t.emoji}</span>
        <div class="tier-pill-info">
          <span class="tier-pill-name" style="color:${tierColor(t.id)}">${escapeHtml(t.name)}</span>
          <span class="tier-pill-pts">${t.score} pts · ${formatNumber(t.score * DEPTH_METERS_PER_POINT)} m</span>
        </div>
      </div>`
    )
    .join("");

  return `
    <section class="editorial-card">
      <div class="eyebrow-row">
        <span class="eyebrow">${isPractice ? `Modo Práctica · Ronda #${g.editionNumber}` : `Edición diaria #${g.editionNumber} · ${dateLabel}`}</span>
        ${
          !isPractice && stats.currentStreak > 0
            ? `<span class="badge badge--saffron">🔥 Racha: ${stats.currentStreak} ${stats.currentStreak === 1 ? "día" : "días"}</span>`
            : isPractice
            ? `<span class="badge badge--olive">Partida aleatoria ilimitada</span>`
            : `<span class="badge">${state.questions.length} consignas · Verificación en la nube ∞</span>`
        }
      </div>

      <h1 class="intro-title">Cuanto más rara sea tu respuesta, más hondo llegarás.</h1>
      <p class="intro-lead">
        ${
          isPractice
            ? "Siete consignas aleatorias para entrenar sin afectar tu historial ni tu racha diaria."
            : "Siete consignas al día, iguales para todo el mundo en España. Evita lo primero que diría cualquiera y esquiva las trampas de «falsa rareza»."
        }
      </p>

      <ul class="rules-summary">
        <li><span class="rule-bullet">1</span><span><strong>7 consignas</strong> por inmersión. Tienes <strong>25 segundos</strong> por pregunta para escribir una respuesta válida.</span></li>
        <li><span class="rule-bullet">2</span><span>Si fallas o el radar no reconoce tu respuesta, <strong>puedes seguir probando</strong> hasta que se agote el tiempo.</span></li>
        <li><span class="rule-bullet">3</span><span>Cada punto equivale a <strong>10 metros de profundidad</strong>. El máximo diario es <strong>700 puntos (-7.000 m)</strong>.</span></li>
      </ul>

      <div class="tier-strip" aria-label="Niveles de rareza">${tierCards}</div>

      <button type="button" id="begin-btn" class="btn-primary">
        ${isPractice ? "Comenzar ronda de práctica" : "Comenzar inmersión diaria"}
      </button>
    </section>
  `;
}

function renderGameplay(g) {
  const prompt = g.prompts[g.roundIndex];
  const cat = CATEGORIES[prompt.category] ?? { label: prompt.category };
  const icon = CATEGORY_ICONS[prompt.category] ?? "";
  const regionLabel = prompt.region === "es_eu" ? "España y Europa" : "Global";
  const lastResult = g.results[g.results.length - 1];

  let bodyHtml = "";

  if (g.phase === "preview") {
    const sec = Math.max(1, Math.ceil(Math.max(0, g.previewEndsAt - Date.now()) / 1000));
    bodyHtml = `
      <div class="preview-banner">
        <span class="preview-label">Preparando inmersión · el reloj arranca en…</span>
        <span id="preview-count" class="preview-count">${sec}</span>
      </div>
    `;
  } else if (g.phase === "answering") {
    const rem = state.verifyingLive && state.pausedRemainingMs != null
      ? state.pausedRemainingMs
      : Math.max(0, (g.answerEndsAt ?? Date.now()) - Date.now());
    const sec = Math.ceil(rem / 1000);
    const circumference = 2 * Math.PI * 20;
    const offset = circumference * (1 - rem / ANSWER_MS);
    const isHot = rem <= URGENCY_MS;

    bodyHtml = `
      <form id="answer-form" class="answer-form" autocomplete="off">
        <div class="timer-row">
          <div id="timer-ring-wrap" class="timer-ring-wrap ${isHot ? "is-hot" : ""}" aria-label="Tiempo restante">
            <svg class="timer-ring" viewBox="0 0 48 48">
              <circle class="timer-ring-bg" cx="24" cy="24" r="20" />
              <circle
                id="timer-ring-fg"
                class="timer-ring-fg"
                cx="24"
                cy="24"
                r="20"
                stroke-dasharray="${circumference.toFixed(2)}"
                stroke-dashoffset="${offset.toFixed(2)}"
              />
            </svg>
            <span id="timer-digits" class="timer-digits">${sec}</span>
          </div>

          <div class="input-row">
            <input
              id="answer-input"
              class="answer-input"
              type="text"
              placeholder="Escribe una respuesta…"
              maxlength="${MAX_ANSWER_LENGTH}"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
              value="${escapeHtml(state.inputDraft)}"
              aria-label="Tu respuesta"
            />
            <button type="submit" id="submit-answer-btn" class="submit-btn">Enviar</button>
          </div>
        </div>

        <div class="fuse-track" aria-hidden="true">
          <div id="fuse-fill" class="fuse-fill ${isHot ? "is-hot" : ""}" style="transform: scaleX(${rem / ANSWER_MS})"></div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.74rem; color:var(--text-muted)">
          <span id="live-radar-status">${escapeHtml(formatRadarStatus(prompt))}</span>
        </div>

        <div id="answer-correction" class="correction-pill" role="status" aria-live="polite" ${state.correction ? "" : "hidden"}>
          ${state.correction ? renderCorrectionInner(state.correction) : ""}
        </div>

        <div id="reject-feedback" class="reject-msg" role="status" aria-live="polite" ${state.rejection ? "" : "hidden"}>
          ${state.rejection ? escapeHtml(state.rejection) : ""}
        </div>
      </form>
    `;
  } else if (g.phase === "feedback" && lastResult) {
    const tierObj = lastResult.tier ? TIERS[lastResult.tier] : null;
    const emoji = tierObj ? tierObj.emoji : MISS_EMOJI;
    const tierName = tierObj ? tierObj.name : "Sin captura";
    const color = tierColor(lastResult.tier);
    const bg = tierBg(lastResult.tier);
    const depthGain = lastResult.score * DEPTH_METERS_PER_POINT;
    const isLastRound = g.roundIndex >= ROUNDS_PER_DAY - 1;

    const metaText = tierObj
      ? lastResult.viaWikidata
        ? `Verificado en directo (${lastResult.liveSource || "Wikipedia / Wikidata"}) · ${tierObj.blurb}`
        : lastResult.correctedFrom
        ? `Interpretado desde «${lastResult.correctedFrom}» · ${tierObj.blurb}`
        : tierObj.blurb
      : lastResult.rawAnswer
      ? `«${lastResult.rawAnswer}» no pudo validarse en las fuentes online.`
      : "El reloj de 25 segundos llegó a cero antes de capturar una respuesta.";

    bodyHtml = `
      <div class="feedback-box" style="background:${bg}; border-color:${color}">
        <div class="feedback-header">
          <span class="feedback-tier" style="color:${color}">
            <span aria-hidden="true">${emoji}</span>
            <span>${escapeHtml(tierName)}</span>
          </span>
          <span class="feedback-pts" style="color:${color}">
            +${lastResult.score} PTS${depthGain > 0 ? ` · ${formatNumber(depthGain)} m` : ""}
          </span>
        </div>
        <div class="feedback-answer">${lastResult.answer ? `«${escapeHtml(lastResult.answer)}»` : "—"}</div>
        <p class="feedback-meta">${escapeHtml(metaText)}</p>
      </div>

      <div class="fact-box">
        <p class="fact-label">Dato de la consigna</p>
        <p class="fact-text">${escapeHtml(prompt.fact)}</p>
      </div>

      <button type="button" id="next-round-btn" class="btn-primary">
        ${isLastRound ? "Ver resultado final" : "Siguiente consigna →"}
      </button>

      <div style="margin-top:12px">
        <button type="button" id="toggle-round-pool-btn" class="btn-secondary" style="width:100%; padding:10px 14px; font-size:0.86rem">
          ${state.roundPoolExpanded ? `Ocultar pool aceptado (${formatNumber(prompt.answers?.length ?? 0)})` : `Consultar pool de respuestas aceptadas (${formatNumber(prompt.answers?.length ?? 0)})`}
        </button>
        ${state.roundPoolExpanded ? renderPoolExplorerHtml(prompt, lastResult, false) : ""}
      </div>
    `;
  }

  return `
    ${renderProgressHud(g)}
    <section class="editorial-card">
      <div class="eyebrow-row">
        <span class="eyebrow">Consigna ${g.roundIndex + 1} de ${ROUNDS_PER_DAY}</span>
        <span class="badge">${icon}<span>${escapeHtml(cat.label)} · ${regionLabel}</span></span>
      </div>
      <h2 class="prompt-text">${escapeHtml(prompt.prompt)}</h2>
      ${bodyHtml}
    </section>
  `;
}

function renderPoolExplorerHtml(prompt, userResult, includeFact = false) {
  const answers = prompt?.answers ?? [];
  const tierCounts = {};
  for (const a of answers) {
    tierCounts[a.tier] = (tierCounts[a.tier] ?? 0) + 1;
  }
  const availableTiers = TIERS_BY_DEPTH.filter((t) => (tierCounts[t.id] ?? 0) > 0);
  const filterBtns = [
    `<button type="button" class="tier-filter-btn" data-filter-tier="all" aria-pressed="${state.catchFilterTier === "all"}">Todas (${formatNumber(answers.length)})</button>`,
    ...availableTiers.map((t) => {
      const count = tierCounts[t.id];
      return `<button type="button" class="tier-filter-btn" data-filter-tier="${t.id}" aria-pressed="${state.catchFilterTier === t.id}" style="color:${tierColor(t.id)}">${t.emoji} ${escapeHtml(t.name)} (${formatNumber(count)})</button>`;
    }),
  ].join("");

  const queryNorm = normalizeText(state.catchSearchQuery);
  const filteredAnswers = answers
    .filter((a) => state.catchFilterTier === "all" || a.tier === state.catchFilterTier)
    .filter((a) => {
      if (!queryNorm) return true;
      if (normalizeText(a.answer).includes(queryNorm)) return true;
      return (a.aliases ?? []).some((al) => normalizeText(al).includes(queryNorm));
    })
    .sort((a, b) => TIERS[b.tier].score - TIERS[a.tier].score);

  const visibleAnswers = filteredAnswers.slice(0, state.catchVisibleLimit);
  const remaining = filteredAnswers.length - visibleAnswers.length;

  const answerItems =
    visibleAnswers.length > 0
      ? visibleAnswers
          .map((a) => {
            const t = TIERS[a.tier];
            const isPicked = userResult?.answer && normalizeText(userResult.answer) === normalizeText(a.answer);
            return `
              <li class="catch-answer-row ${isPicked ? "is-picked" : ""}">
                <span>${t.emoji} ${escapeHtml(a.answer)}${isPicked ? " · <em>tu respuesta</em>" : ""}</span>
                <span class="catch-pts" style="color:${tierColor(a.tier)}">+${t.score}</span>
              </li>
            `;
          })
          .join("")
      : `<li class="catch-answer-row"><span>${
          answers.length === 0
            ? "Construyendo pool en RAM desde fuentes online…"
            : "No hay respuestas que coincidan con el filtro."
        }</span></li>`;

  return `
    <div class="catch-panel">
      ${
        includeFact
          ? `<div class="fact-box" style="margin-bottom:10px">
               <p class="fact-label">Dato de la consigna</p>
               <p class="fact-text">${escapeHtml(prompt.fact)}</p>
             </div>`
          : ""
      }
      <div class="tier-filter-row">${filterBtns}</div>
      <input
        type="search"
        id="catch-search-input"
        class="catch-search"
        placeholder="Buscar entre ${formatNumber(answers.length)} respuestas del pool…"
        value="${escapeHtml(state.catchSearchQuery)}"
        aria-label="Buscar respuestas del pool"
      />
      <ul class="catch-answers-grid">${answerItems}</ul>
      ${
        remaining > 0
          ? `<button type="button" id="catch-load-more-btn" class="btn-secondary" style="width:100%; margin-top:8px; padding:8px 12px; font-size:0.82rem">Mostrar ${Math.min(100, remaining)} más (quedan ${formatNumber(remaining)})</button>`
          : ""
      }
      ${
        answers.length <= 5
          ? `<button type="button" id="catch-cloud-examples-btn" data-prompt-id="${prompt.id}" class="btn-secondary" style="width:100%; margin-top:8px; padding:8px 12px; font-size:0.82rem">Cargar pool completo en la nube</button>`
          : ""
      }
    </div>
  `;
}

function renderDone(g) {
  const totalScore = g.results.reduce((sum, r) => sum + r.score, 0);
  const totalDepth = totalScore * DEPTH_METERS_PER_POINT;
  const band = bandFor(totalScore);
  const tiers = g.results.map((r) => r.tier ?? "miss");
  const shareText = buildShareText(g.editionNumber, totalScore, tiers, g.mode);

  const diveBars = g.results
    .map((r, idx) => {
      const pct = Math.max(8, Math.round((r.score / 100) * 100));
      const emoji = r.tier ? TIERS[r.tier].emoji : MISS_EMOJI;
      const color = tierColor(r.tier);
      return `
        <div class="dive-col" title="Consigna ${idx + 1}: ${r.score} pts">
          <span class="dive-col-pts" style="color:${color}">${r.score}</span>
          <div class="dive-bar-track">
            <div class="dive-bar" style="height:${pct}%; background:${color}"></div>
          </div>
          <span class="dive-col-emoji" aria-hidden="true">${emoji}</span>
        </div>
      `;
    })
    .join("");

  const bandsHtml = SCORE_BANDS.map((b) => {
    const isCurrent = b === band;
    const t = TIERS[b.tier];
    return `
      <li class="band-item ${isCurrent ? "is-current" : ""}">
        <span aria-hidden="true">${t.emoji}</span>
        <span class="band-range" style="color:${tierColor(b.tier)}">${escapeHtml(b.range)}</span>
        <span class="band-verdict">${escapeHtml(b.verdict)}</span>
      </li>
    `;
  }).join("");

  const catchRows = g.results
    .map((r, idx) => {
      const prompt = g.prompts[idx];
      const answers = prompt.answers ?? [];
      const isExpanded = state.expandedRoundId === prompt.id;
      const emoji = r.tier ? TIERS[r.tier].emoji : MISS_EMOJI;
      const color = tierColor(r.tier);
      const userAnsText = r.answer
        ? r.answer
        : r.rawAnswer
        ? `«${r.rawAnswer}» (no válida)`
        : "Sin respuesta";

      let expandedPanel = "";
      if (isExpanded) {
        expandedPanel = renderPoolExplorerHtml(prompt, r, true);
      }

      return `
        <li class="catch-item">
          <button type="button" class="catch-trigger" data-toggle-round="${prompt.id}" aria-expanded="${isExpanded}">
            <span class="catch-idx">${idx + 1}</span>
            <span class="catch-emoji" aria-hidden="true">${emoji}</span>
            <div class="catch-copy">
              <div class="catch-prompt">${escapeHtml(prompt.prompt)}</div>
              <div class="catch-ans">${escapeHtml(userAnsText)}</div>
            </div>
            <span class="catch-pts" style="color:${color}">${r.score}</span>
            <span class="catch-chevron" aria-hidden="true">${isExpanded ? "−" : "+"}</span>
          </button>
          ${expandedPanel}
        </li>
      `;
    })
    .join("");

  return `
    <section class="editorial-card">
      <div class="eyebrow-row">
        <span class="eyebrow">${g.mode === "practice" ? `Modo Práctica #${g.editionNumber} completado` : `Edición diaria #${g.editionNumber} completada`}</span>
        <span class="badge" style="color:${tierColor(band.tier)}; background:${tierBg(band.tier)}; border-color:transparent">
          ${TIERS[band.tier].emoji} ${escapeHtml(TIERS[band.tier].name)}
        </span>
      </div>

      <div class="summary-hero">
        <div>
          <div>
            <span class="score-big">${totalScore}</span>
            <span class="score-max">/ ${MAX_DAY_SCORE}</span>
          </div>
          <div class="depth-readout">Profundidad alcanzada: -${formatNumber(totalDepth)} m</div>
        </div>
        <div class="eyebrow">${g.mode === "daily" ? formatSpanishDate(g.date) : "Partida aleatoria"}</div>
      </div>

      <p class="section-heading"><span>Perfil de inmersión</span><span>Más hondo = más raro</span></p>
      <div class="dive-chart" style="margin-bottom:22px">${diveBars}</div>

      <p class="section-heading"><span>Resultado para compartir</span><span>Formato exacto</span></p>
      <pre class="share-preview" id="share-preview-box">${escapeHtml(shareText)}</pre>

      <div class="summary-actions" style="margin-bottom:14px">
        <button type="button" id="copy-share-btn" class="btn-primary">
          ${state.copiedShare ? "Copiado al portapapeles ✓" : "Copiar resultado"}
        </button>
        ${
          g.mode === "practice"
            ? `<button type="button" id="new-practice-btn" class="btn-secondary">Jugar otra ronda ∞</button>`
            : `<button type="button" id="go-practice-btn" class="btn-secondary">Seguir en Modo Práctica ∞</button>`
        }
      </div>

      ${
        g.mode === "daily"
          ? `<div class="countdown-bar">
               <span>Próxima edición diaria (hora de Madrid)</span>
               <span id="next-daily-clock" class="countdown-clock">--:--:--</span>
             </div>`
          : ""
      }
    </section>

    <section class="editorial-card">
      <p class="section-heading"><span>El rumbo</span><span>Bandas de puntuación</span></p>
      <ul class="bands-list">${bandsHtml}</ul>
    </section>

    <section class="editorial-card">
      <p class="section-heading"><span>La captura</span><span>Pulsa una ronda para explorar respuestas</span></p>
      <ul class="catch-list">${catchRows}</ul>
    </section>
  `;
}

function render() {
  stopTimers();
  const g = state.game;
  if (!g) return;

  headerEditionEl.textContent =
    g.mode === "practice"
      ? `Práctica #${g.editionNumber}`
      : `Edición #${g.editionNumber}`;

  if (g.phase === "intro") {
    appEl.innerHTML = renderIntro(g);
  } else if (g.phase === "done") {
    appEl.innerHTML = renderDone(g);
  } else {
    appEl.innerHTML = renderGameplay(g);
  }

  bindStageEvents();
  startTimerLoop();

  if (g.phase === "answering") {
    const inputEl = document.getElementById("answer-input");
    if (inputEl) inputEl.focus();
  }
}

async function copyShareTextToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.remove();
  return ok;
}

function bindStageEvents() {
  const beginBtn = document.getElementById("begin-btn");
  if (beginBtn) {
    beginBtn.addEventListener("click", () => beginRound(0));
  }

  const form = document.getElementById("answer-form");
  const input = document.getElementById("answer-input");
  if (form && input) {
    input.addEventListener("input", (e) => {
      state.inputDraft = e.target.value;
      if (state.rejection) {
        state.rejection = null;
        updateRejectBox();
      }
      if (state.correction) {
        state.correction = null;
        updateCorrectionBox();
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      submitCurrentAnswer(input.value, false);
    });
    if (state.correction) {
      updateCorrectionBox();
    }
  }

  const nextBtn = document.getElementById("next-round-btn");
  if (nextBtn) {
    nextBtn.addEventListener("click", advanceAfterFeedback);
  }

  const copyBtn = document.getElementById("copy-share-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const g = state.game;
      const totalScore = g.results.reduce((s, r) => s + r.score, 0);
      const tiers = g.results.map((r) => r.tier ?? "miss");
      const text = buildShareText(g.editionNumber, totalScore, tiers, g.mode);
      await copyShareTextToClipboard(text);
      state.copiedShare = true;
      copyBtn.textContent = "Copiado al portapapeles ✓";
      setTimeout(() => {
        if (state.game?.phase === "done") {
          state.copiedShare = false;
          const btn = document.getElementById("copy-share-btn");
          if (btn) btn.textContent = "Copiar resultado";
        }
      }, 2200);
    });
  }

  const newPracticeBtn = document.getElementById("new-practice-btn");
  if (newPracticeBtn) {
    newPracticeBtn.addEventListener("click", async () => {
      state.expandedRoundId = null;
      state.copiedShare = false;
      state.catchVisibleLimit = 100;
      state.game = buildPracticeGame(true);
      render();
      preloadBanksInBackground(state.game.prompts);
    });
  }

  const goPracticeBtn = document.getElementById("go-practice-btn");
  if (goPracticeBtn) {
    goPracticeBtn.addEventListener("click", () => {
      switchMode("practice");
    });
  }

  const toggleRoundPoolBtn = document.getElementById("toggle-round-pool-btn");
  if (toggleRoundPoolBtn) {
    toggleRoundPoolBtn.addEventListener("click", async () => {
      const g = state.game;
      const prompt = g?.prompts?.[g.roundIndex];
      if (!state.roundPoolExpanded && prompt && (prompt.answers?.length ?? 0) <= 5) {
        toggleRoundPoolBtn.disabled = true;
        toggleRoundPoolBtn.textContent = "Cargando pool de respuestas en RAM…";
        await ensurePromptBank(prompt, 4800, true).catch(() => {});
      }
      state.roundPoolExpanded = !state.roundPoolExpanded;
      state.catchFilterTier = "all";
      state.catchSearchQuery = "";
      state.catchVisibleLimit = 100;
      render();
    });
  }

  document.querySelectorAll("[data-toggle-round]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-toggle-round");
      const prompt = state.game.prompts.find((p) => p.id === id);
      if (prompt) await ensurePromptBank(prompt, 4500, true);
      state.expandedRoundId = state.expandedRoundId === id ? null : id;
      state.catchFilterTier = "all";
      state.catchSearchQuery = "";
      state.catchVisibleLimit = 100;
      render();
    });
  });

  document.querySelectorAll("[data-filter-tier]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.catchFilterTier = btn.getAttribute("data-filter-tier");
      state.catchVisibleLimit = 100;
      render();
    });
  });

  const loadMoreBtn = document.getElementById("catch-load-more-btn");
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", () => {
      state.catchVisibleLimit += 100;
      render();
    });
  }

  const cloudExBtn = document.getElementById("catch-cloud-examples-btn");
  if (cloudExBtn) {
    cloudExBtn.addEventListener("click", async () => {
      const pid = cloudExBtn.getAttribute("data-prompt-id");
      const prompt = state.game.prompts.find((p) => p.id === pid);
      if (!prompt) return;
      cloudExBtn.disabled = true;
      cloudExBtn.textContent = "Consultando la nube…";
      prompt._cloudWarmed = false;
      await ensurePromptBank(prompt, 4800);
      render();
    });
  }

  const searchInput = document.getElementById("catch-search-input");
  if (searchInput) {
    searchInput.focus();
    const len = searchInput.value.length;
    searchInput.setSelectionRange(len, len);
    searchInput.addEventListener("input", (e) => {
      state.catchSearchQuery = e.target.value;
      state.catchVisibleLimit = 100;
      render();
    });
  }
}

function openRulesModal() {
  const dialog = document.getElementById("rules-dialog");
  const body = document.getElementById("rules-dialog-body");
  const tiersHtml = TIERS_BY_DEPTH.slice()
    .reverse()
    .map(
      (t) => `
      <li class="band-item">
        <span aria-hidden="true">${t.emoji}</span>
        <span class="band-range" style="color:${tierColor(t.id)}">${t.score} pts</span>
        <span class="band-verdict"><strong>${escapeHtml(t.name)}:</strong> ${escapeHtml(t.blurb)}</span>
      </li>`
    )
    .join("");

  const savedKey = (() => {
    try { return localStorage.getItem(STORAGE_KEYS.geminiKey) || ""; } catch { return ""; }
  })();

  body.innerHTML = `
    <p style="margin-top:0; color:var(--text-secondary)">
      <strong>Gambón</strong> es la adaptación española 1-a-1 de <em>Krillion</em>: cada día a medianoche (<code>Europe/Madrid</code>) se publican las mismas <strong>7 consignas</strong> para todo el mundo, sin guardar bancos de respuestas en tu equipo.
    </p>
    <ul class="rules-summary" style="margin-bottom:18px">
      <li><span class="rule-bullet">⏱</span><span>Dispones de <strong>25 segundos</strong> en cada consigna para escribir una respuesta válida (el reloj empieza al cargarse la pregunta).</span></li>
      <li><span class="rule-bullet">↻</span><span>Si no está en la caché en RAM, el reloj <strong>se pausa</strong> y el radar verifica tu respuesta en directo con Wikipedia, Wikidata, REST Countries, iTunes y TVMaze, puntuándola según su popularidad real.</span></li>
      <li><span class="rule-bullet">⚓</span><span>Tu primera respuesta válida cierra la ronda. Cada punto equivale a <strong>10 metros</strong> de profundidad (máximo <strong>700 pts / 7.000 m</strong>).</span></li>
    </ul>
    <p class="section-heading"><span>Niveles de rareza</span><span>6 categorías</span></p>
    <ul class="bands-list" style="margin-bottom:18px">${tiersHtml}</ul>
    <p class="section-heading"><span>Motor Google Search + IA (opcional)</span><span>Solo en tu navegador</span></p>
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap">
      <input
        type="password"
        id="gemini-key-input"
        class="catch-search"
        style="margin:0; flex:1; min-width:190px"
        placeholder="Clave API de Gemini (opcional, usa Google Search en vivo)"
        value="${escapeHtml(savedKey)}"
        aria-label="Clave API de Gemini opcional"
      />
      <button type="button" id="save-gemini-key-btn" class="btn-secondary" style="padding:8px 12px; font-size:0.8rem">Guardar</button>
    </div>
    <p id="gemini-key-status" style="margin:6px 0 0; font-size:0.75rem; color:var(--text-muted)">
      ${savedKey ? "Clave guardada en este navegador." : "No es necesaria para jugar: Wikipedia, Wikidata, REST Countries, iTunes y TVMaze funcionan gratis sin clave."}
    </p>
  `;
  const saveKeyBtn = document.getElementById("save-gemini-key-btn");
  const keyInput = document.getElementById("gemini-key-input");
  const keyStatus = document.getElementById("gemini-key-status");
  if (saveKeyBtn && keyInput && keyStatus) {
    saveKeyBtn.addEventListener("click", () => {
      const val = keyInput.value.trim();
      try {
        if (val) {
          localStorage.setItem(STORAGE_KEYS.geminiKey, val);
          keyStatus.textContent = "Clave guardada localmente en tu navegador ✓";
        } else {
          localStorage.removeItem(STORAGE_KEYS.geminiKey);
          keyStatus.textContent = "Clave eliminada.";
        }
      } catch {
        keyStatus.textContent = "No se pudo guardar en localStorage.";
      }
    });
  }
  dialog.showModal();
}

function openStatsModal() {
  const dialog = document.getElementById("stats-dialog");
  const body = document.getElementById("stats-dialog-body");
  const stats = computeStats(loadHistory());
  const maxTierCount = Math.max(1, ...Object.values(stats.tierCounts));

  const distRows = [...TIERS_BY_DEPTH, { id: "miss", name: "Sin captura", emoji: MISS_EMOJI }]
    .map((t) => {
      const count = stats.tierCounts[t.id] ?? 0;
      const pct = Math.round((count / maxTierCount) * 100);
      return `
        <div class="tier-dist-row">
          <span>${t.emoji} ${escapeHtml(t.name)}</span>
          <div class="tier-dist-bar-bg">
            <div class="tier-dist-bar-fill" style="width:${pct}%; background:${tierColor(t.id)}"></div>
          </div>
          <span style="text-align:right; font-family:var(--font-mono); font-weight:700">${count}</span>
        </div>
      `;
    })
    .join("");

  body.innerHTML = `
    <div class="stats-grid">
      <div class="stat-box">
        <div class="stat-val">${stats.gamesPlayed}</div>
        <div class="stat-lbl">Partidas</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${stats.averageScore}</div>
        <div class="stat-lbl">Media</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${stats.bestScore}</div>
        <div class="stat-lbl">Mejor marca</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${stats.currentStreak}</div>
        <div class="stat-lbl">Racha actual</div>
      </div>
    </div>
    <p class="section-heading"><span>Distribución histórica de capturas</span><span>${stats.gamesPlayed * ROUNDS_PER_DAY} rondas</span></p>
    <div class="tier-dist-list">${distRows}</div>
  `;
  dialog.showModal();
}

async function init() {
  syncThemeIcon();
  themeToggleBtn.addEventListener("click", toggleTheme);
  modeDailyBtn.addEventListener("click", () => switchMode("daily"));
  modePracticeBtn.addEventListener("click", () => switchMode("practice"));
  document.getElementById("brand-home-btn").addEventListener("click", () => switchMode("daily"));
  document.getElementById("rules-btn").addEventListener("click", openRulesModal);
  document.getElementById("stats-btn").addEventListener("click", openStatsModal);

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-close-dialog");
      document.getElementById(id)?.close();
    });
  });

  document.querySelectorAll("dialog.editorial-dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (state.game?.phase === "feedback") {
      const active = document.activeElement;
      if (active && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(active.tagName)) return;
      e.preventDefault();
      advanceAfterFeedback();
    }
  });

  const loadFreshIndex = async () => {
    const dayKey = getMadridDateString();
    const resp = await fetch(`./data/questions.json?d=${encodeURIComponent(dayKey)}`, {
      cache: "no-cache",
    });
    if (!resp.ok) throw new Error("No se pudo cargar el banco de preguntas.");
    const data = await resp.json();
    state.questions = data.questions;
  };

  let checkingRollover = false;
  const checkMidnightRollover = async () => {
    if (checkingRollover || state.mode !== "daily") return;
    if (state.game && (state.game.phase === "preview" || state.game.phase === "answering")) return;
    const currentDay = getMadridDateString();
    if (currentDay === state.todayStr) return;
    checkingRollover = true;
    try {
      await loadFreshIndex();
      state.game = buildDailyGame();
      render();
      preloadBanksInBackground(state.game.prompts);
    } catch {} finally {
      checkingRollover = false;
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkMidnightRollover();
  });
  window.addEventListener("focus", checkMidnightRollover);

  try {
    await loadFreshIndex();
    state.game = buildDailyGame();
    render();
    preloadBanksInBackground(state.game.prompts);
  } catch (err) {
    appEl.innerHTML = `
      <section class="editorial-card">
        <h2 class="prompt-text">Error al cargar Gambón</h2>
        <p style="color:var(--text-secondary)">${escapeHtml(err.message)}</p>
      </section>
    `;
  }
}

init();
