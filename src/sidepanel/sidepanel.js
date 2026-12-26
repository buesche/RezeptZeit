import {
  formatDuration,
  formatDurationRange
} from "../core/duration-parser.js";
import {
  calculateTimeline,
  formatDayHeading,
  formatTime,
  formatWeekdayTime,
  getNextSunday,
  toDatetimeLocalValue
} from "../core/timeline-engine.js";
import { formatTimelineText, generateIcs } from "../core/ics-exporter.js";
import { SAMPLE_RECIPES } from "../core/sample-recipes.js";
import { parseRecipeSnapshot } from "../parsers/index.js";
import { createIcon, hydrateIcons } from "./icons.js";

const STORAGE_SAVED = "rezeptzeit_saved_recipes";
const STORAGE_LAST = "rezeptzeit_last_state";

const TYPE_META = {
  active: { label: "Aktiv", icon: "active" },
  rest: { label: "Ruhezeit", icon: "rest" },
  fridge: { label: "Kühlschrank", icon: "fridge" },
  bake: { label: "Backen", icon: "bake" }
};

const state = {
  recipe: null,
  mode: "backward",
  rangeMode: "mid",
  anchorTime: getNextSunday(new Date(), 9),
  activeOnly: false,
  expandedStepId: null,
  pendingOriginPattern: null,
  pendingTabId: null
};

const els = {
  sourceLabel: document.getElementById("source-label"),
  btnScan: document.getElementById("btn-scan"),
  btnSaved: document.getElementById("btn-saved"),
  bannerPermission: document.getElementById("banner-permission"),
  permissionText: document.getElementById("permission-text"),
  btnGrantOrigin: document.getElementById("btn-grant-origin"),
  btnLoadSample: document.getElementById("btn-load-sample"),
  bannerEmpty: document.getElementById("banner-empty"),
  btnEmptySample: document.getElementById("btn-empty-sample"),
  btnEmptyManual: document.getElementById("btn-empty-manual"),
  plannerView: document.getElementById("planner-view"),
  recipeTitleInput: document.getElementById("recipe-title-input"),
  parserBadgeText: document.getElementById("parser-badge-text"),
  btnSaveRecipe: document.getElementById("btn-save-recipe"),
  modeBackward: document.getElementById("mode-backward"),
  modeForward: document.getElementById("mode-forward"),
  anchorLabel: document.getElementById("anchor-label"),
  anchorTime: document.getElementById("anchor-time"),
  btnToggleExact: document.getElementById("btn-toggle-exact"),
  wheelDay: document.getElementById("wheel-day"),
  wheelHour: document.getElementById("wheel-hour"),
  wheelMin: document.getElementById("wheel-min"),
  statusCard: document.getElementById("status-card"),
  statusHeadline: document.getElementById("status-headline"),
  statusDetail: document.getElementById("status-detail"),
  flexWindow: document.getElementById("flex-window"),
  btnStartMax: document.getElementById("btn-start-max"),
  btnStartMin: document.getElementById("btn-start-min"),
  flexStartMax: document.getElementById("flex-start-max"),
  flexStartMin: document.getElementById("flex-start-min"),
  statusActions: document.getElementById("status-actions"),
  btnFitEarliest: document.getElementById("btn-fit-earliest"),
  btnTryMin: document.getElementById("btn-try-min"),
  statTotal: document.getElementById("stat-total"),
  statActive: document.getElementById("stat-active"),
  statPassive: document.getElementById("stat-passive"),
  statCount: document.getElementById("stat-count"),
  nightWarning: document.getElementById("night-warning"),
  nightWarningText: document.getElementById("night-warning-text"),
  overviewDays: document.getElementById("overview-days"),
  overviewTrack: document.getElementById("overview-track"),
  overviewNowPin: document.getElementById("overview-now-pin"),
  axisStart: document.getElementById("axis-start"),
  axisEnd: document.getElementById("axis-end"),
  filterActiveOnly: document.getElementById("filter-active-only"),
  btnAddStep: document.getElementById("btn-add-step"),
  timelineList: document.getElementById("timeline-list"),
  btnNotify: document.getElementById("btn-notify"),
  btnIcs: document.getElementById("btn-ics"),
  btnCopy: document.getElementById("btn-copy"),
  savedView: document.getElementById("saved-view"),
  savedList: document.getElementById("saved-list"),
  btnCloseSaved: document.getElementById("btn-close-saved"),
  toast: document.getElementById("toast")
};

const WHEEL_ITEM_H = 32;
const WHEEL_MINUTES = [0, 15, 30, 45];
let wheelSyncLocked = false;
let wheelScrollTimers = new Map();

function buildWheelDays() {
  const days = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const label =
      i === 0
        ? "Heute"
        : i === 1
        ? "Morgen"
        : d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
    days.push({ value: d.toISOString().slice(0, 10), date: d, label });
  }
  return days;
}

function nearestMinuteStep(min) {
  return WHEEL_MINUTES.reduce(
    (best, cur) => (Math.abs(cur - min) < Math.abs(best - min) ? cur : best),
    0
  );
}

function attachWheelScroll(col, values, onPick) {
  col.addEventListener("scroll", () => {
    if (wheelSyncLocked) return;
    clearTimeout(wheelScrollTimers.get(col));
    wheelScrollTimers.set(
      col,
      setTimeout(() => {
        const idx = Math.max(0, Math.min(values.length - 1, Math.round(col.scrollTop / WHEEL_ITEM_H)));
        onPick(values[idx]);
      }, 90)
    );
  });
}

function populateWheels() {
  const days = buildWheelDays();
  els.wheelDay.innerHTML = "";
  days.forEach((d, i) => {
    const el = document.createElement("div");
    el.className = "wheel-item";
    el.dataset.value = d.value;
    el.textContent = d.label;
    el.addEventListener("click", () => {
      const next = new Date(state.anchorTime);
      next.setFullYear(d.date.getFullYear(), d.date.getMonth(), d.date.getDate());
      state.anchorTime = next;
      els.wheelDay.scrollTo({ top: i * WHEEL_ITEM_H, behavior: "smooth" });
      persistLastState();
      render();
    });
    els.wheelDay.appendChild(el);
  });

  els.wheelHour.innerHTML = "";
  const hours = Array.from({ length: 24 }, (_, h) => h);
  hours.forEach((h) => {
    const el = document.createElement("div");
    el.className = "wheel-item";
    el.dataset.value = String(h);
    el.textContent = String(h).padStart(2, "0");
    el.addEventListener("click", () => {
      const next = new Date(state.anchorTime);
      next.setHours(h);
      state.anchorTime = next;
      els.wheelHour.scrollTo({ top: h * WHEEL_ITEM_H, behavior: "smooth" });
      persistLastState();
      render();
    });
    els.wheelHour.appendChild(el);
  });

  els.wheelMin.innerHTML = "";
  WHEEL_MINUTES.forEach((m, i) => {
    const el = document.createElement("div");
    el.className = "wheel-item";
    el.dataset.value = String(m);
    el.textContent = String(m).padStart(2, "0");
    el.addEventListener("click", () => {
      const next = new Date(state.anchorTime);
      next.setMinutes(m, 0, 0);
      state.anchorTime = next;
      els.wheelMin.scrollTo({ top: i * WHEEL_ITEM_H, behavior: "smooth" });
      persistLastState();
      render();
    });
    els.wheelMin.appendChild(el);
  });

  attachWheelScroll(els.wheelDay, days, (d) => {
    const next = new Date(state.anchorTime);
    next.setFullYear(d.date.getFullYear(), d.date.getMonth(), d.date.getDate());
    state.anchorTime = next;
    persistLastState();
    render();
  });

  attachWheelScroll(els.wheelHour, hours, (h) => {
    const next = new Date(state.anchorTime);
    next.setHours(h);
    state.anchorTime = next;
    persistLastState();
    render();
  });

  attachWheelScroll(els.wheelMin, WHEEL_MINUTES, (m) => {
    const next = new Date(state.anchorTime);
    next.setMinutes(m, 0, 0);
    state.anchorTime = next;
    persistLastState();
    render();
  });
}

function syncWheelsToAnchor() {
  const days = buildWheelDays();
  const targetDayKey = toDatetimeLocalValue(state.anchorTime).slice(0, 10);
  const foundDayIdx = days.findIndex((d) => d.value === targetDayKey);
  const hourIdx = state.anchorTime.getHours();
  const minVal = nearestMinuteStep(state.anchorTime.getMinutes());
  const minIdx = Math.max(0, WHEEL_MINUTES.indexOf(minVal));

  wheelSyncLocked = true;
  if (foundDayIdx >= 0) {
    els.wheelDay.scrollTop = foundDayIdx * WHEEL_ITEM_H;
  }
  els.wheelHour.scrollTop = hourIdx * WHEEL_ITEM_H;
  els.wheelMin.scrollTop = minIdx * WHEEL_ITEM_H;
  setTimeout(() => {
    wheelSyncLocked = false;
  }, 60);

  els.wheelDay.querySelectorAll(".wheel-item").forEach((el, i) => {
    el.classList.toggle("is-selected", i === foundDayIdx);
  });
  els.wheelHour.querySelectorAll(".wheel-item").forEach((el, i) => {
    el.classList.toggle("is-selected", i === hourIdx);
  });
  els.wheelMin.querySelectorAll(".wheel-item").forEach((el, i) => {
    el.classList.toggle("is-selected", i === minIdx);
  });
}

hydrateIcons(document);
populateWheels();

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2600);
}

function showView(name) {
  els.bannerPermission.classList.toggle("hidden", name !== "permission");
  els.bannerEmpty.classList.toggle("hidden", name !== "empty");
  els.plannerView.classList.toggle("hidden", name !== "planner");
  els.savedView.classList.toggle("hidden", name !== "saved");
}

function cloneRecipe(r) {
  return JSON.parse(JSON.stringify(r));
}

async function persistLastState() {
  if (!state.recipe) return;
  try {
    await chrome.storage.local.set({
      [STORAGE_LAST]: {
        recipe: state.recipe,
        mode: state.mode,
        rangeMode: state.rangeMode,
        anchorTime: state.anchorTime.toISOString()
      }
    });
  } catch {
    // ignore storage errors
  }
}

function getCurrentTimeline() {
  return calculateTimeline(state.recipe?.steps || [], {
    mode: state.mode,
    rangeMode: state.rangeMode,
    anchorTime: state.anchorTime,
    now: new Date()
  });
}

/**
 * Compute quiet-hour intervals (22:30 - 06:30) overlapping [startMs, endMs].
 */
function getNightBands(startMs, endMs) {
  const bands = [];
  const d = new Date(startMs);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - 1);

  while (d.getTime() < endMs + 86400000) {
    const nightStart = new Date(d);
    nightStart.setHours(22, 30, 0, 0);
    const nightEnd = new Date(d);
    nightEnd.setDate(nightEnd.getDate() + 1);
    nightEnd.setHours(6, 30, 0, 0);

    const a = Math.max(startMs, nightStart.getTime());
    const b = Math.min(endMs, nightEnd.getTime());
    if (b > a) bands.push([a, b]);
    d.setDate(d.getDate() + 1);
  }
  return bands;
}

/**
 * Compute midnight (00:00) boundaries falling strictly inside (startMs, endMs).
 */
function getMidnightBoundaries(startMs, endMs) {
  const out = [];
  const d = new Date(startMs);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  while (d.getTime() < endMs) {
    out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function overlapsNight(start, end) {
  return getNightBands(start.getTime(), end.getTime()).length > 0;
}

function renderOverviewBar(timeline) {
  els.overviewTrack.innerHTML = "";
  els.overviewDays.innerHTML = "";
  const sMs = timeline.startTime.getTime();
  const eMs = timeline.endTime.getTime();
  const totalMs = Math.max(1, eMs - sMs);

  // Colored phase segments
  for (const step of timeline.steps) {
    const seg = document.createElement("div");
    seg.className = `ov-seg type-${step.type}`;
    const pct = Math.max(0.6, ((step.end.getTime() - step.start.getTime()) / totalMs) * 100);
    seg.style.width = `${pct}%`;
    seg.title = `${TYPE_META[step.type]?.label || step.type}: ${step.title} (${formatWeekdayTime(step.start)}–${formatTime(step.end)})`;
    els.overviewTrack.appendChild(seg);
  }

  // Clearly shaded night bands (22:30 - 06:30)
  for (const [na, nb] of getNightBands(sMs, eMs)) {
    const band = document.createElement("div");
    band.className = "ov-night";
    band.style.left = `${((na - sMs) / totalMs) * 100}%`;
    band.style.width = `${((nb - na) / totalMs) * 100}%`;
    band.title = "Nacht (22:30–06:30)";
    els.overviewTrack.appendChild(band);
  }

  // Start day label
  const startDayLbl = document.createElement("span");
  startDayLbl.className = "ov-day-label is-start";
  startDayLbl.style.left = "0%";
  startDayLbl.textContent = timeline.startTime.toLocaleDateString("de-DE", { weekday: "short" });
  els.overviewDays.appendChild(startDayLbl);

  // Crisp midnight (00:00) day-transition markers
  for (const mid of getMidnightBoundaries(sMs, eMs)) {
    const pct = ((mid.getTime() - sMs) / totalMs) * 100;
    const line = document.createElement("div");
    line.className = "ov-midnight";
    line.style.left = `${pct}%`;
    line.title = `Tageswechsel: ${formatDayHeading(mid)}`;
    els.overviewTrack.appendChild(line);

    const lbl = document.createElement("span");
    lbl.className = "ov-day-label";
    lbl.style.left = `${pct}%`;
    lbl.textContent = `${mid.toLocaleDateString("de-DE", { weekday: "short" })} 00:00`;
    els.overviewDays.appendChild(lbl);
  }

  // "JETZT" pin above & across the ribbon
  const nowMs = timeline.now.getTime();
  if (nowMs >= sMs && nowMs <= eMs) {
    els.overviewNowPin.classList.remove("hidden");
    els.overviewNowPin.style.left = `${((nowMs - sMs) / totalMs) * 100}%`;
  } else {
    els.overviewNowPin.classList.add("hidden");
  }

  els.axisStart.textContent = formatWeekdayTime(timeline.startTime);
  els.axisEnd.textContent = formatWeekdayTime(timeline.endTime);
}

function renderStatus(timeline) {
  els.statusCard.classList.remove("status-ok", "status-tight", "status-late");
  els.statusCard.classList.add(`status-${timeline.status}`);

  if (timeline.mode === "forward") {
    els.statusHeadline.textContent = "Vorwärts";
    els.statusDetail.textContent = `Fertig ${formatWeekdayTime(timeline.endTime)} Uhr`;
    els.statusActions.classList.add("hidden");
  } else if (timeline.status === "ok") {
    els.statusHeadline.textContent = `Passt · Start in ${formatDuration(timeline.leadMinutes)}`;
    els.statusDetail.textContent = `Start ${formatWeekdayTime(timeline.startTime)} → ${formatWeekdayTime(timeline.endTime)} Uhr`;
    els.statusActions.classList.add("hidden");
  } else if (timeline.status === "tight") {
    els.statusHeadline.textContent = `Knapp · in ${formatDuration(timeline.leadMinutes)}`;
    els.statusDetail.textContent = `Start ${formatWeekdayTime(timeline.startTime)} Uhr`;
    els.statusActions.classList.remove("hidden");
    els.btnTryMin.classList.toggle("hidden", state.rangeMode === "min" || !timeline.canFitWithMin);
  } else {
    els.statusHeadline.textContent = `Zu spät · −${formatDuration(Math.abs(timeline.leadMinutes))}`;
    els.statusDetail.textContent = `Frühestens fertig: ${formatWeekdayTime(timeline.earliestFinish)} Uhr`;
    els.statusActions.classList.remove("hidden");
    els.btnTryMin.classList.toggle("hidden", state.rangeMode === "min" || !timeline.canFitWithMin);
  }

  els.statTotal.textContent = formatDuration(timeline.totalMinutes);
  els.statActive.textContent = formatDuration(timeline.activeMinutes);
  els.statPassive.textContent = formatDuration(timeline.passiveMinutes);
  els.statCount.textContent = String(timeline.activeStepCount);

  if (timeline.nightConflictsCount > 0) {
    els.nightWarningText.textContent = `${timeline.nightConflictsCount} aktive(r) Schritt(e) zwischen 22:30 und 06:30 Uhr`;
    els.nightWarning.classList.remove("hidden");
  } else {
    els.nightWarning.classList.add("hidden");
  }

  // Always show BOTH bounds (e.g. 12–24h fridge) when the recipe has flexible durations
  if (timeline.mode === "backward" && timeline.hasFlexibleRange) {
    els.flexWindow.classList.remove("hidden");
    els.flexStartMax.textContent = `${formatWeekdayTime(timeline.maxStartTime)} Uhr`;
    els.flexStartMin.textContent = `${formatWeekdayTime(timeline.minStartTime)} Uhr`;
    els.btnStartMax.classList.toggle("active", state.rangeMode === "max");
    els.btnStartMin.classList.toggle("active", state.rangeMode === "min");
  } else {
    els.flexWindow.classList.add("hidden");
  }
}

function createStepEditor(step, idx) {
  const editor = document.createElement("div");
  editor.className = "step-editor";
  editor.addEventListener("click", (e) => e.stopPropagation());

  const titleWrap = document.createElement("div");
  const titleLbl = document.createElement("label");
  titleLbl.className = "editor-label";
  titleLbl.textContent = "Titel";
  const titleInput = document.createElement("input");
  titleInput.className = "editor-input";
  titleInput.type = "text";
  titleInput.value = step.title;
  titleWrap.append(titleLbl, titleInput);

  const grid = document.createElement("div");
  grid.className = "editor-grid";

  const minWrap = document.createElement("div");
  const minLbl = document.createElement("label");
  minLbl.className = "editor-label";
  minLbl.textContent = "Min (Min.)";
  const minInput = document.createElement("input");
  minInput.className = "editor-input";
  minInput.type = "number";
  minInput.min = "0";
  minInput.value = String(step.minDuration);
  minWrap.append(minLbl, minInput);

  const maxWrap = document.createElement("div");
  const maxLbl = document.createElement("label");
  maxLbl.className = "editor-label";
  maxLbl.textContent = "Max (Min.)";
  const maxInput = document.createElement("input");
  maxInput.className = "editor-input";
  maxInput.type = "number";
  maxInput.min = "0";
  maxInput.value = String(step.maxDuration ?? step.minDuration);
  maxWrap.append(maxLbl, maxInput);

  const typeWrap = document.createElement("div");
  const typeLbl = document.createElement("label");
  typeLbl.className = "editor-label";
  typeLbl.textContent = "Kategorie";
  const typeSel = document.createElement("select");
  typeSel.className = "editor-input";
  for (const [val, meta] of Object.entries(TYPE_META)) {
    const opt = document.createElement("option");
    opt.value = val;
    opt.textContent = meta.label;
    if (step.type === val) opt.selected = true;
    typeSel.appendChild(opt);
  }
  typeWrap.append(typeLbl, typeSel);

  grid.append(minWrap, maxWrap, typeWrap);

  const noteWrap = document.createElement("div");
  const noteLbl = document.createElement("label");
  noteLbl.className = "editor-label";
  noteLbl.textContent = "Notiz";
  const noteInput = document.createElement("textarea");
  noteInput.className = "editor-input";
  noteInput.rows = 2;
  noteInput.value = step.note || "";
  noteWrap.append(noteLbl, noteInput);

  const actions = document.createElement("div");
  actions.className = "editor-actions";

  const leftBtns = document.createElement("div");
  leftBtns.className = "btn-row";

  const btnApply = document.createElement("button");
  btnApply.className = "btn btn-primary btn-xs";
  btnApply.append(createIcon("check", { size: 12 }), document.createTextNode("Speichern"));
  btnApply.addEventListener("click", () => {
    const target = state.recipe.steps[idx];
    target.title = titleInput.value.trim() || target.title;
    const minVal = Math.max(0, Number(minInput.value) || 0);
    const maxVal = Math.max(minVal, Number(maxInput.value) || minVal);
    target.minDuration = minVal;
    target.maxDuration = maxVal;
    target.type = typeSel.value;
    target.note = noteInput.value.trim();
    state.expandedStepId = null;
    persistLastState();
    render();
  });

  const btnUp = document.createElement("button");
  btnUp.className = "btn btn-ghost btn-xs";
  btnUp.disabled = idx === 0;
  btnUp.title = "Nach oben";
  btnUp.append(createIcon("chevronUp", { size: 13 }));
  btnUp.addEventListener("click", () => {
    if (idx === 0) return;
    const arr = state.recipe.steps;
    [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
    persistLastState();
    render();
  });

  const btnDown = document.createElement("button");
  btnDown.className = "btn btn-ghost btn-xs";
  btnDown.disabled = idx === state.recipe.steps.length - 1;
  btnDown.title = "Nach unten";
  btnDown.append(createIcon("chevronDown", { size: 13 }));
  btnDown.addEventListener("click", () => {
    const arr = state.recipe.steps;
    if (idx >= arr.length - 1) return;
    [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
    persistLastState();
    render();
  });

  leftBtns.append(btnApply, btnUp, btnDown);

  const btnDel = document.createElement("button");
  btnDel.className = "btn btn-ghost btn-xs";
  btnDel.title = "Schritt löschen";
  btnDel.append(createIcon("trash", { size: 13 }));
  btnDel.addEventListener("click", () => {
    state.recipe.steps.splice(idx, 1);
    state.expandedStepId = null;
    persistLastState();
    render();
  });

  actions.append(leftBtns, btnDel);
  editor.append(titleWrap, grid, noteWrap, actions);
  return editor;
}

function render() {
  if (!state.recipe) {
    showView("empty");
    return;
  }

  showView("planner");
  els.recipeTitleInput.value = state.recipe.title || "Rezept";
  els.parserBadgeText.textContent = state.recipe.parser || state.recipe.source || "Manuell";
  els.sourceLabel.textContent = state.recipe.source || "Zeitplan aktiv";

  els.modeBackward.classList.toggle("active", state.mode === "backward");
  els.modeForward.classList.toggle("active", state.mode === "forward");
  els.anchorLabel.textContent = state.mode === "backward" ? "Zielzeit" : "Startzeit";
  els.anchorTime.value = toDatetimeLocalValue(state.anchorTime);
  syncWheelsToAnchor();

  document.querySelectorAll("[data-range]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.range === state.rangeMode);
  });

  const timeline = getCurrentTimeline();
  renderStatus(timeline);
  renderOverviewBar(timeline);

  // Build connected vertical timeline
  els.timelineList.innerHTML = "";
  let lastDay = "";
  const visibleSteps = state.activeOnly
    ? timeline.steps.filter((s) => s.type === "active" || s.type === "bake")
    : timeline.steps;

  visibleSteps.forEach((step, vIdx) => {
    const day = formatDayHeading(step.start);
    if (day !== lastDay) {
      const h = document.createElement("div");
      h.className = "day-divider";
      h.appendChild(document.createTextNode(day));
      if (lastDay !== "") {
        const tag = document.createElement("span");
        tag.className = "day-divider-tag";
        tag.textContent = "Neuer Tag";
        h.appendChild(tag);
      }
      els.timelineList.appendChild(h);
      lastDay = day;
    }

    const isNight = overlapsNight(step.start, step.end);
    const isInteractive = step.type === "active" || step.type === "bake";
    const row = document.createElement("div");
    row.className = `timeline-item${isInteractive ? " is-interactive" : ""}${isNight ? " is-night" : ""}${vIdx === 0 ? " is-first" : ""}${vIdx === visibleSteps.length - 1 ? " is-last" : ""}${step.isPast ? " is-past" : ""}`;

    // Left: clean time column
    const timeCol = document.createElement("div");
    timeCol.className = "tl-time";
    const startEl = document.createElement("span");
    startEl.className = "tl-start";
    startEl.textContent = formatTime(step.start);
    const endEl = document.createElement("span");
    endEl.className = "tl-end";
    endEl.textContent = formatTime(step.end);
    timeCol.append(startEl, endEl);

    // Center: hairline spine + small crisp vector icon
    const rail = document.createElement("div");
    rail.className = "tl-rail";
    const lineTop = document.createElement("div");
    lineTop.className = "tl-line tl-line-top";
    const node = document.createElement("div");
    node.className = `tl-node type-${step.type}`;
    const meta = TYPE_META[step.type] || TYPE_META.active;
    node.appendChild(createIcon(meta.icon, { size: 12.5, strokeWidth: 1.9 }));
    const lineBottom = document.createElement("div");
    lineBottom.className = "tl-line tl-line-bottom";
    rail.append(lineTop, node, lineBottom);

    // Right: flat minimalist step row
    const card = document.createElement("article");
    card.className = "step-card";
    card.addEventListener("click", () => {
      state.expandedStepId = state.expandedStepId === step.id ? null : step.id;
      render();
    });

    const top = document.createElement("div");
    top.className = "step-top";

    const title = document.createElement("p");
    title.className = "step-title";
    title.textContent = step.title;

    const dur = document.createElement("span");
    dur.className = "step-dur";
    dur.textContent =
      step.minDuration !== step.maxDuration
        ? formatDurationRange(step.minDuration, step.maxDuration)
        : formatDuration(step.duration);

    top.append(title, dur);
    card.appendChild(top);

    const sub = document.createElement("div");
    sub.className = "step-sub";
    sub.appendChild(document.createTextNode(meta.label));
    if (step.nightConflict || isNight) {
      const nc = document.createElement("span");
      nc.className = "step-night";
      nc.append(
        createIcon("moon", { size: 10 }),
        document.createTextNode(step.nightConflict ? "Nacht (aktiv)" : "Nacht")
      );
      sub.appendChild(nc);
    }

    // For range steps (e.g. 12–24h fridge), offer direct per-step min & max buttons
    if (step.minDuration !== step.maxDuration) {
      const toggle = document.createElement("span");
      toggle.className = "step-range-toggle";
      toggle.addEventListener("click", (e) => e.stopPropagation());

      const rawStep = state.recipe.steps[step.index];
      const activeIsMin =
        rawStep.choice === "min" || (!rawStep.choice && state.rangeMode === "min");
      const activeIsMax =
        rawStep.choice === "max" || (!rawStep.choice && state.rangeMode === "max");

      const btnMin = document.createElement("button");
      btnMin.type = "button";
      btnMin.className = `range-link${activeIsMin ? " active" : ""}`;
      btnMin.textContent = formatDuration(step.minDuration);
      btnMin.title = "Nur diesen Schritt auf kürzeste Dauer setzen";
      btnMin.addEventListener("click", () => {
        rawStep.choice = rawStep.choice === "min" ? null : "min";
        persistLastState();
        render();
      });

      const btnMax = document.createElement("button");
      btnMax.type = "button";
      btnMax.className = `range-link${activeIsMax ? " active" : ""}`;
      btnMax.textContent = formatDuration(step.maxDuration);
      btnMax.title = "Nur diesen Schritt auf längste Dauer setzen";
      btnMax.addEventListener("click", () => {
        rawStep.choice = rawStep.choice === "max" ? null : "max";
        persistLastState();
        render();
      });

      toggle.append(btnMin, btnMax);
      sub.appendChild(toggle);
    }

    card.appendChild(sub);

    if (step.note && state.expandedStepId !== step.id) {
      const note = document.createElement("p");
      note.className = "step-note-preview";
      note.textContent = step.note;
      card.appendChild(note);
    }

    if (state.expandedStepId === step.id) {
      card.appendChild(createStepEditor(state.recipe.steps[step.index], step.index));
    }

    row.append(timeCol, rail, card);
    els.timelineList.appendChild(row);
  });
}

async function scanActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      els.sourceLabel.textContent = "Keine Rezept-Webseite";
      if (!state.recipe) showView("empty");
      return;
    }

    const parsedUrl = new URL(tab.url);
    const originPattern = `${parsedUrl.origin}/*`;
    const isBuiltInSite = /(^|\.)(marcelpaa\.com|streusel\.ch|brooot\.de)$/i.test(parsedUrl.hostname);

    const hasPerm = isBuiltInSite || (await chrome.permissions.contains({ origins: [originPattern] }));
    if (!hasPerm) {
      state.pendingOriginPattern = originPattern;
      state.pendingTabId = tab.id;
      els.permissionText.textContent = `Möchtest du "${parsedUrl.hostname}" einmalig auslesen, um das Rezept zu planen?`;
      showView("permission");
      return;
    }

    await extractFromTab(tab.id);
  } catch (err) {
    console.error("Scan failed:", err);
    if (!state.recipe) showView("empty");
  }
}

async function extractFromTab(tabId) {
  let snapshot = null;
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "CAPTURE_RECIPE_SNAPSHOT" });
    if (res?.ok) snapshot = res.snapshot;
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["src/content/content-script.js"]
    });
    const res = await chrome.tabs.sendMessage(tabId, { type: "CAPTURE_RECIPE_SNAPSHOT" });
    if (res?.ok) snapshot = res.snapshot;
  }

  const parsed = parseRecipeSnapshot(snapshot);
  if (parsed) {
    state.recipe = parsed;
    state.expandedStepId = null;
    await persistLastState();
    render();
    showToast(`Rezept erkannt (${parsed.steps.length} Schritte)`);
  } else {
    showToast("Kein Rezept automatisch erkannt – Beispiel oder manuell nutzen.");
    if (!state.recipe) showView("empty");
  }
}

function loadSampleRecipe() {
  state.recipe = cloneRecipe(SAMPLE_RECIPES[0]);
  state.mode = "backward";
  state.rangeMode = "mid";
  state.anchorTime = getNextSunday(new Date(), 9);
  state.expandedStepId = null;
  persistLastState();
  render();
  showToast("Beispiel geladen: Alltags-Baguette");
}

function createManualRecipe() {
  state.recipe = {
    id: `manual-${Date.now()}`,
    title: "Mein Brot-Rezept",
    source: "Manuell",
    parser: "Manuell",
    url: "",
    steps: [
      { id: "m-1", title: "Teig mischen & kneten", type: "active", minDuration: 15, maxDuration: 15, note: "" },
      { id: "m-2", title: "Stockgare (aufgehen lassen)", type: "rest", minDuration: 120, maxDuration: 120, note: "" },
      { id: "m-3", title: "Formen", type: "active", minDuration: 15, maxDuration: 15, note: "" },
      { id: "m-4", title: "Kalte Gare im Kühlschrank", type: "fridge", minDuration: 720, maxDuration: 1440, note: "" },
      { id: "m-5", title: "Herausnehmen & akklimatisieren", type: "rest", minDuration: 120, maxDuration: 120, note: "" },
      { id: "m-6", title: "Backen", type: "bake", minDuration: 35, maxDuration: 45, note: "" }
    ]
  };
  persistLastState();
  render();
}

async function saveCurrentRecipe() {
  if (!state.recipe) return;
  const data = await chrome.storage.local.get(STORAGE_SAVED);
  const list = Array.isArray(data[STORAGE_SAVED]) ? data[STORAGE_SAVED] : [];
  const entry = {
    id: state.recipe.id || `saved-${Date.now()}`,
    savedAt: Date.now(),
    recipe: cloneRecipe(state.recipe),
    mode: state.mode,
    rangeMode: state.rangeMode,
    anchorTime: state.anchorTime.toISOString()
  };
  const idx = list.findIndex((i) => i.id === entry.id || (i.recipe?.url && i.recipe.url === entry.recipe.url));
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  await chrome.storage.local.set({ [STORAGE_SAVED]: list.slice(0, 30) });
  els.btnSaveRecipe.classList.add("is-saved");
  els.btnSaveRecipe.replaceChildren(createIcon("starFilled", { size: 16 }));
  showToast("Rezept gespeichert");
}

async function openSavedDrawer() {
  const data = await chrome.storage.local.get(STORAGE_SAVED);
  const list = Array.isArray(data[STORAGE_SAVED]) ? data[STORAGE_SAVED] : [];
  els.savedList.innerHTML = "";
  if (list.length === 0) {
    const p = document.createElement("p");
    p.className = "empty-desc";
    p.textContent = "Noch keine gespeicherten Rezepte. Klicke auf den Stern neben einem Rezeptnamen.";
    els.savedList.appendChild(p);
  } else {
    for (const item of list) {
      const card = document.createElement("div");
      card.className = "saved-item";
      const info = document.createElement("div");
      info.className = "saved-item-info";
      const st = document.createElement("strong");
      st.textContent = item.recipe.title;
      const sp = document.createElement("span");
      sp.textContent = `${item.recipe.source || "Lokal"} · ${item.recipe.steps?.length || 0} Schritte`;
      info.append(st, sp);

      const btns = document.createElement("div");
      btns.className = "btn-row";
      const btnOpen = document.createElement("button");
      btnOpen.className = "btn btn-primary btn-xs";
      btnOpen.textContent = "Öffnen";
      btnOpen.addEventListener("click", () => {
        state.recipe = cloneRecipe(item.recipe);
        state.mode = item.mode || "backward";
        state.rangeMode = item.rangeMode || "mid";
        if (item.anchorTime) state.anchorTime = new Date(item.anchorTime);
        render();
      });
      const btnDel = document.createElement("button");
      btnDel.className = "btn btn-ghost btn-xs";
      btnDel.append(createIcon("trash", { size: 13 }));
      btnDel.addEventListener("click", async () => {
        const next = list.filter((x) => x.id !== item.id);
        await chrome.storage.local.set({ [STORAGE_SAVED]: next });
        openSavedDrawer();
      });
      btns.append(btnOpen, btnDel);
      card.append(info, btns);
      els.savedList.appendChild(card);
    }
  }
  showView("saved");
}

function downloadIcs() {
  if (!state.recipe) return;
  const timeline = getCurrentTimeline();
  const ics = generateIcs(state.recipe, timeline, { activeOnly: true });
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const slug = (state.recipe.title || "rezeptzeit").toLowerCase().replace(/[^a-z0-9äöüß]+/gi, "-");
  a.href = url;
  a.download = `${slug}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Kalenderdatei (.ics) heruntergeladen");
}

async function copyPlan() {
  if (!state.recipe) return;
  const text = formatTimelineText(state.recipe, getCurrentTimeline());
  await navigator.clipboard.writeText(text);
  showToast("Zeitplan kopiert");
}

async function scheduleReminders() {
  if (!state.recipe) return;
  const timeline = getCurrentTimeline();
  const items = timeline.steps
    .filter((s) => (s.type === "active" || s.type === "bake") && s.start.getTime() > Date.now() + 10000)
    .map((s) => ({
      id: `${state.recipe.id || "rz"}-${s.id}`,
      when: s.start.getTime(),
      title: s.title,
      message: `${state.recipe.title} · Jetzt starten (${formatDuration(s.duration)})`
    }));

  if (items.length === 0) {
    showToast("Keine zukünftigen aktiven Schritte.");
    return;
  }

  const res = await chrome.runtime.sendMessage({ type: "SCHEDULE_REMINDERS", items });
  if (res?.ok) {
    showToast(`${res.scheduled} Erinnerung(en) gesetzt`);
  } else {
    showToast("Erinnerungen konnten nicht gesetzt werden.");
  }
}

// Event bindings
els.btnScan.addEventListener("click", scanActiveTab);
els.btnSaved.addEventListener("click", openSavedDrawer);
els.btnCloseSaved.addEventListener("click", () => (state.recipe ? render() : showView("empty")));
els.btnLoadSample.addEventListener("click", loadSampleRecipe);
els.btnEmptySample.addEventListener("click", loadSampleRecipe);
els.btnEmptyManual.addEventListener("click", createManualRecipe);
els.btnSaveRecipe.addEventListener("click", saveCurrentRecipe);

els.btnGrantOrigin.addEventListener("click", async () => {
  if (!state.pendingOriginPattern || !state.pendingTabId) return;
  const granted = await chrome.permissions.request({ origins: [state.pendingOriginPattern] });
  if (granted) {
    await extractFromTab(state.pendingTabId);
  } else {
    showToast("Zugriff nicht erlaubt.");
  }
});

els.recipeTitleInput.addEventListener("change", () => {
  if (!state.recipe) return;
  state.recipe.title = els.recipeTitleInput.value.trim() || "Rezept";
  persistLastState();
});

els.modeBackward.addEventListener("click", () => {
  state.mode = "backward";
  persistLastState();
  render();
});

els.modeForward.addEventListener("click", () => {
  state.mode = "forward";
  state.anchorTime = new Date();
  persistLastState();
  render();
});

els.anchorTime.addEventListener("change", () => {
  if (!els.anchorTime.value) return;
  const d = new Date(els.anchorTime.value);
  if (!Number.isNaN(d.getTime())) {
    state.anchorTime = d;
    persistLastState();
    render();
  }
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const p = btn.dataset.preset;
    const now = new Date();
    if (p === "sun9") {
      state.mode = "backward";
      state.anchorTime = getNextSunday(now, 9);
    } else if (p === "tomorrow9") {
      state.mode = "backward";
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      state.anchorTime = d;
    } else if (p === "today18") {
      state.mode = "backward";
      const d = new Date(now);
      d.setHours(18, 0, 0, 0);
      state.anchorTime = d;
    } else if (p === "now") {
      state.mode = "forward";
      state.anchorTime = new Date();
    }
    persistLastState();
    render();
  });
});

els.btnToggleExact.addEventListener("click", () => {
  els.anchorTime.classList.toggle("hidden");
});

document.querySelectorAll("[data-range]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.rangeMode = btn.dataset.range;
    if (state.recipe?.steps) {
      state.recipe.steps.forEach((s) => {
        delete s.choice;
      });
    }
    persistLastState();
    render();
  });
});

els.btnFitEarliest.addEventListener("click", () => {
  state.mode = "forward";
  state.anchorTime = new Date();
  persistLastState();
  render();
});

els.btnTryMin.addEventListener("click", () => {
  state.rangeMode = "min";
  persistLastState();
  render();
});

els.btnStartMax.addEventListener("click", () => {
  state.rangeMode = "max";
  state.recipe?.steps?.forEach((s) => delete s.choice);
  persistLastState();
  render();
});

els.btnStartMin.addEventListener("click", () => {
  state.rangeMode = "min";
  state.recipe?.steps?.forEach((s) => delete s.choice);
  persistLastState();
  render();
});

els.filterActiveOnly.addEventListener("change", () => {
  state.activeOnly = els.filterActiveOnly.checked;
  render();
});

els.btnAddStep.addEventListener("click", () => {
  if (!state.recipe) return;
  const id = `custom-${Date.now()}`;
  state.recipe.steps.push({
    id,
    title: "Neuer Schritt",
    type: "active",
    minDuration: 15,
    maxDuration: 15,
    note: ""
  });
  state.expandedStepId = id;
  persistLastState();
  render();
});

els.btnNotify.addEventListener("click", scheduleReminders);
els.btnIcs.addEventListener("click", downloadIcs);
els.btnCopy.addEventListener("click", copyPlan);

async function init() {
  try {
    const saved = await chrome.storage.local.get(STORAGE_LAST);
    if (saved[STORAGE_LAST]?.recipe) {
      state.recipe = saved[STORAGE_LAST].recipe;
      state.mode = saved[STORAGE_LAST].mode || "backward";
      state.rangeMode = saved[STORAGE_LAST].rangeMode || "mid";
      if (saved[STORAGE_LAST].anchorTime) {
        state.anchorTime = new Date(saved[STORAGE_LAST].anchorTime);
      }
      render();
    }
  } catch {
    // ignore
  }
  await scanActiveTab();
}

init();
