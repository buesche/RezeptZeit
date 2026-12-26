/**
 * Pure timeline calculation engine.
 * Calculates backward from a target completion time OR forward from a start time,
 * evaluates feasibility against "now", detects quiet-hours conflicts for active steps,
 * and builds a day-by-day overview layout.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

/**
 * Resolve a step's chosen duration in minutes given the range mode.
 * @param {{ minDuration: number, maxDuration: number }} step
 * @param {'min'|'mid'|'max'} rangeMode
 * @returns {number}
 */
export function resolveStepDuration(step, rangeMode = "mid") {
  const min = Math.max(0, Number(step.minDuration) || 0);
  const max = Math.max(min, Number(step.maxDuration ?? min) || min);
  if (step.choice === "min") return Math.round(min);
  if (step.choice === "max") return Math.round(max);
  if (typeof step.choice === "number" && Number.isFinite(step.choice)) {
    return Math.round(Math.max(0, step.choice));
  }
  if (rangeMode === "min") return Math.round(min);
  if (rangeMode === "max") return Math.round(max);
  return Math.round((min + max) / 2);
}

/**
 * Check whether a timestamp falls into quiet/sleep hours (22:30 - 06:30 local time).
 * @param {Date} date
 * @returns {boolean}
 */
export function isQuietHour(date) {
  const mins = date.getHours() * 60 + date.getMinutes();
  return mins >= 22 * 60 + 30 || mins < 6 * 60 + 30;
}

/**
 * Compute full schedule from recipe steps.
 *
 * @param {Array<{
 *   id: string,
 *   title: string,
 *   type: 'active'|'rest'|'fridge'|'bake',
 *   minDuration: number,
 *   maxDuration: number,
 *   note?: string,
 *   remind?: boolean
 * }>} steps
 * @param {object} options
 * @param {'backward'|'forward'} [options.mode='backward']
 * @param {Date|string|number} options.anchorTime - Target finish (backward) or start (forward)
 * @param {'min'|'mid'|'max'} [options.rangeMode='mid']
 * @param {Date|string|number} [options.now=new Date()]
 */
export function calculateTimeline(steps, options = {}) {
  const mode = options.mode === "forward" ? "forward" : "backward";
  const rangeMode = ["min", "mid", "max"].includes(options.rangeMode) ? options.rangeMode : "mid";
  const now = options.now ? new Date(options.now) : new Date();
  const anchor = options.anchorTime ? new Date(options.anchorTime) : new Date(now.getTime() + DAY_MS);

  const safeSteps = Array.isArray(steps) ? steps : [];
  const durations = safeSteps.map((s) => resolveStepDuration(s, rangeMode));
  const totalMinutes = durations.reduce((sum, d) => sum + d, 0);
  const activeMinutes = safeSteps.reduce(
    (sum, s, i) => sum + (s.type === "active" || s.type === "bake" ? durations[i] : 0),
    0
  );
  const passiveMinutes = totalMinutes - activeMinutes;

  const startTime =
    mode === "backward"
      ? new Date(anchor.getTime() - totalMinutes * MIN_MS)
      : new Date(anchor.getTime());
  const endTime =
    mode === "backward"
      ? new Date(anchor.getTime())
      : new Date(anchor.getTime() + totalMinutes * MIN_MS);

  let cursor = startTime.getTime();
  const scheduled = safeSteps.map((step, index) => {
    const duration = durations[index];
    const sStart = new Date(cursor);
    const sEnd = new Date(cursor + duration * MIN_MS);
    cursor = sEnd.getTime();

    const isInteractive = step.type === "active" || step.type === "bake";
    const nightConflict = isInteractive && (isQuietHour(sStart) || isQuietHour(sEnd));

    return {
      ...step,
      index,
      duration,
      start: sStart,
      end: sEnd,
      nightConflict,
      isPast: sEnd.getTime() < now.getTime(),
      isNow: sStart.getTime() <= now.getTime() && sEnd.getTime() >= now.getTime()
    };
  });

  // Evaluate feasibility against current time
  const leadMinutes = Math.round((startTime.getTime() - now.getTime()) / MIN_MS);
  const earliestFinish = new Date(now.getTime() + totalMinutes * MIN_MS);
  let status = "ok"; // 'ok' | 'tight' | 'late'
  if (mode === "backward") {
    if (leadMinutes < 0) status = "late";
    else if (leadMinutes <= 60) status = "tight";
  }

  // Build min/max reference bounds so UI can show both ends of flexible ranges (e.g. 12–24h fridge)
  const minTotalMinutes = safeSteps.reduce((sum, s) => sum + resolveStepDuration(s, "min"), 0);
  const maxTotalMinutes = safeSteps.reduce((sum, s) => sum + resolveStepDuration(s, "max"), 0);
  const hasFlexibleRange = maxTotalMinutes > minTotalMinutes;

  const minStartTime =
    mode === "backward"
      ? new Date(anchor.getTime() - minTotalMinutes * MIN_MS)
      : startTime;
  const maxStartTime =
    mode === "backward"
      ? new Date(anchor.getTime() - maxTotalMinutes * MIN_MS)
      : startTime;
  const canFitWithMin = mode === "backward" ? minStartTime.getTime() >= now.getTime() : true;

  // Build calendar day labels spanned by the schedule + optional "now"
  const nightConflictsCount = scheduled.filter((s) => s.nightConflict).length;
  const activeStepCount = scheduled.filter((s) => s.type === "active" || s.type === "bake").length;

  return {
    mode,
    rangeMode,
    now,
    anchor,
    startTime,
    endTime,
    totalMinutes,
    minTotalMinutes,
    maxTotalMinutes,
    hasFlexibleRange,
    minStartTime,
    maxStartTime,
    activeMinutes,
    passiveMinutes,
    leadMinutes,
    earliestFinish,
    status,
    canFitWithMin,
    nightConflictsCount,
    activeStepCount,
    steps: scheduled
  };
}

/**
 * Format a Date as German short weekday + time, e.g. "Sa, 16:45"
 * @param {Date} date
 * @returns {string}
 */
export function formatWeekdayTime(date) {
  const d = new Date(date);
  const day = d.toLocaleDateString("de-DE", { weekday: "short" });
  const time = d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  return `${day} ${time}`;
}

/**
 * Format a Date as time only, e.g. "16:45"
 * @param {Date} date
 * @returns {string}
 */
export function formatTime(date) {
  return new Date(date).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Format a Date as a full German day heading, e.g. "Sonntag, 27. Dez."
 * @param {Date} date
 * @returns {string}
 */
export function formatDayHeading(date) {
  return new Date(date).toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "short"
  });
}

/**
 * Produce a local ISO string suitable for <input type="datetime-local">.
 * @param {Date} date
 * @returns {string}
 */
export function toDatetimeLocalValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Return the next Sunday at the given hour (default 09:00). If today is Sunday before that hour, returns today.
 * @param {Date} [from=new Date()]
 * @param {number} [hour=9]
 * @returns {Date}
 */
export function getNextSunday(from = new Date(), hour = 9) {
  const d = new Date(from);
  d.setSeconds(0, 0);
  const day = d.getDay(); // 0 = Sun
  let delta = (7 - day) % 7;
  if (delta === 0 && d.getHours() >= hour) delta = 7;
  d.setDate(d.getDate() + delta);
  d.setHours(hour, 0, 0, 0);
  return d;
}
