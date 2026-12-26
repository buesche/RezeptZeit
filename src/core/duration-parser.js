/**
 * German & English duration / range parser tailored for baking & bread recipes.
 * Understands expressions like:
 * - "12-16 Stunden", "12 bis 16 Std.", "40–50 Minuten", "1,5 - 2 h"
 * - "ca. 30 Min.", "2 Std.", "1 Std. 30 Min.", "über Nacht"
 * - ISO 8601 durations from JSON-LD (e.g. "PT1H30M", "P1DT2H")
 * - Fold / stretch patterns like "3-mal im Abstand von 30 Minuten dehnen und falten"
 */

/**
 * Convert a numeric string with optional German comma to float.
 * @param {string} raw
 * @returns {number}
 */
function parseNumber(raw) {
  return parseFloat(String(raw).replace(",", "."));
}

/**
 * Convert a unit string to minutes multiplier.
 * @param {string} unit
 * @returns {number}
 */
function unitToMinutes(unit) {
  const u = unit.toLowerCase().replace(/\.$/, "");
  if (["tag", "tage", "tagen", "day", "days", "d"].includes(u)) return 1440;
  if (["stunde", "stunden", "std", "h", "hr", "hrs", "hour", "hours"].includes(u)) return 60;
  if (["minute", "minutes", "minuten", "min", "m", "mins"].includes(u)) return 1;
  return 1;
}

/**
 * Parse an ISO 8601 duration string (e.g. "PT1H30M", "PT45M", "P1D") to minutes.
 * @param {string} iso
 * @returns {number|null}
 */
export function parseIsoDuration(iso) {
  if (!iso || typeof iso !== "string") return null;
  const m = iso.trim().match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return null;
  const days = Number(m[1] || 0);
  const hours = Number(m[2] || 0);
  const mins = Number(m[3] || 0);
  const secs = Number(m[4] || 0);
  const total = days * 1440 + hours * 60 + mins + Math.round(secs / 60);
  return total > 0 ? total : null;
}

/**
 * Parse all duration mentions in a text snippet and return minute ranges.
 * @param {string} text
 * @returns {Array<{ min: number, max: number, raw: string, index: number }>}
 */
export function extractDurations(text) {
  if (!text || typeof text !== "string") return [];
  const results = [];
  const consumed = [];

  const isConsumed = (start, end) =>
    consumed.some(([cs, ce]) => start < ce && end > cs);

  // 0. Clock-style hour:minute ranges & singles, e.g. "0:45 bis 1 Stunde", "1:15 bis 1:45 Stunden", "5 bis 5:30 Stunden"
  const hmRangeRe =
    /(\d+)(?::(\d{2}))?\s*(?:-|–|—|bis|to)\s*(\d+):(\d{2})\s*(Stunden?|Std\.?|hours?|hrs?|h)\b/gi;
  let match;
  while ((match = hmRangeRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const a = Number(match[1]) * 60 + Number(match[2] || 0);
    const b = Number(match[3]) * 60 + Number(match[4]);
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (max > 0) {
      results.push({ min, max, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  const hmSingleRangeRe =
    /(\d+):(\d{2})\s*(?:-|–|—|bis|to)\s*(\d+(?:[.,]\d+)?)\s*(Stunden?|Std\.?|hours?|hrs?|h)\b/gi;
  while ((match = hmSingleRangeRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (isConsumed(start, end)) continue;
    const a = Number(match[1]) * 60 + Number(match[2]);
    const b = Math.round(parseNumber(match[3]) * 60);
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (max > 0) {
      results.push({ min, max, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  const hmSingleRe = /(\d+):(\d{2})\s*(Stunden?|Std\.?|hours?|hrs?|h)\b/gi;
  while ((match = hmSingleRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (isConsumed(start, end)) continue;
    const total = Number(match[1]) * 60 + Number(match[2]);
    if (total > 0) {
      results.push({ min: total, max: total, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  // 1. Combined hours + minutes, e.g. "1 Std. 30 Min." or "2 hours and 15 minutes"
  const comboRe =
    /(\d+(?:[.,]\d+)?)\s*(Stunden?|Std\.?|hours?|hrs?|h)\s*(?:und\s*|and\s*)?(\d+(?:[.,]\d+)?)\s*(Minuten?|minutes?|Min\.?|mins?|m)\b/gi;
  while ((match = comboRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (isConsumed(start, end)) continue;
    const total = Math.round(parseNumber(match[1]) * 60 + parseNumber(match[3]));
    if (total > 0) {
      results.push({ min: total, max: total, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  // 2. Ranges, e.g. "12-16 Stunden", "12 bis 16 Std.", "40–50 Min.", "1,5-2 h", "20-25 minutes"
  const rangeRe =
    /(\d+(?:[.,]\d+)?)\s*(?:-|–|—|bis|to)\s*(\d+(?:[.,]\d+)?)\s*(Tagen?|Tage|Tag|days?|Stunden?|Std\.?|hours?|hrs?|h|Minuten?|minutes?|Min\.?|mins?)\b/gi;
  while ((match = rangeRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (isConsumed(start, end)) continue;
    const mult = unitToMinutes(match[3]);
    const a = Math.round(parseNumber(match[1]) * mult);
    const b = Math.round(parseNumber(match[2]) * mult);
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (max > 0) {
      results.push({ min, max, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  // 3. Single durations, e.g. "ca. 30 Min.", "2 Std.", "1,5 Stunden", "25 minutes"
  const singleRe =
    /(\d+(?:[.,]\d+)?)\s*(Tagen?|Tage|Tag|days?|Stunden?|Std\.?|hours?|hrs?|h|Minuten?|minutes?|Min\.?|mins?)\b/gi;
  while ((match = singleRe.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (isConsumed(start, end)) continue;
    const mult = unitToMinutes(match[2]);
    const mins = Math.round(parseNumber(match[1]) * mult);
    if (mins > 0) {
      results.push({ min: mins, max: mins, raw: match[0], index: start });
      consumed.push([start, end]);
    }
  }

  // 4. "über Nacht" / "overnight" if no long duration already found nearby
  const hasLong = results.some((r) => r.max >= 360);
  if (!hasLong) {
    const overnightRe = /(?:^|[^\p{L}])(über\s+nacht|overnight)(?=$|[^\p{L}])/giu;
    while ((match = overnightRe.exec(text)) !== null) {
      results.push({ min: 600, max: 720, raw: match[1], index: match.index });
    }
  }

  results.sort((a, b) => a.index - b.index);
  return results;
}

/**
 * Return true if the text describes storage / shelf life / freezing rather than active recipe prep.
 * Prevents "10 Tage haltbar" from inflating a cookie timeline to 240+ hours!
 * @param {string} text
 * @returns {boolean}
 */
export function isStorageSentence(text) {
  if (!text) return false;
  return /(haltbar|aufbewahr|einfrier|gefrier|tiefkühl|tiefgefrier|frisch\s+bleib|frisch\s+halt|lagerung|lagern|luftdicht\s+verpackt|keksdose|blechdose|brotkasten|erst\s+nach\s+\d+[^.]*anschneiden|shelf\s*life|store\s+for|freeze\s+for)/i.test(
    text
  );
}

/**
 * Pick the most representative duration for a recipe instruction step.
 * Ignores shelf-life / storage mentions such as "luftdicht verpackt 10 Tage haltbar".
 * @param {string} text
 * @returns {{ min: number, max: number, raw: string }|null}
 */
export function extractPrimaryDuration(text) {
  if (!text || typeof text !== "string") return null;
  // Filter out individual sentences about storage/shelf-life before extracting durations
  const sentences = text.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => !isStorageSentence(s)).join(" ").trim();
  const source = kept || (isStorageSentence(text) ? "" : text);
  if (!source) return null;

  const all = extractDurations(source);
  if (all.length === 0) return null;
  // Prefer the longest baking/fermentation duration in the step
  return all.reduce((best, cur) => (cur.max > best.max ? cur : best), all[0]);
}

/**
 * Detect baking step category from German/English instruction text.
 * Categories: 'active' | 'rest' | 'fridge' | 'bake'
 * @param {string} text
 * @returns {'active'|'rest'|'fridge'|'bake'}
 */
export function classifyStepType(text) {
  const t = (text || "").toLowerCase();
  const primary = extractPrimaryDuration(t);

  // Cold proof / fridge BEFORE bake so "bis zum Backen in den Kühlschrank" stays fridge!
  const hasFridge = /(kühlschrank|kühl\s+stell|kalt\s+stell|kalte\s+führung|übernachtgare|refrigerat|fridge|cold\s+proof)/i.test(t);
  if (hasFridge) return "fridge";

  // Bake — require genuine baking context, not just "bis zum Backen" or "morgens backen" on a 14h ferment
  const hasExplicitBakeDuration =
    /(\d+\s*(?:min|minuten|std|stunden)\s*(?:lang\s*)?(?:im\s+ofen\s*|im\s+topf\s*)?(?:backen|anbacken|ausbacken|fertigbacken))|(?:backen|anbacken|ausbacken|fertigbacken)\s*(?:für\s+|etwa\s+|ca\.?\s*)?\d+/i.test(
      t
    );
  const hasFermentPhrase =
    /(fermentier|reif|reifezeit|ruhen\s+lassen|gehen\s+lassen|aufgehen|stockgare|stückgare|endgare|teigruhe|über\s+nacht|quellen)/i.test(
      t
    );
  const hasBakeWord = /\b(backen|einschießen|einschiessen|anbacken|ausbacken|fertigbacken|ofenhitze|bake|baking|roast)\b/i.test(
    t
  );

  if (hasExplicitBakeDuration) return "bake";
  if (hasBakeWord && !hasFermentPhrase && (!primary || primary.max <= 120)) {
    return "bake";
  }

  // Rest / Fermentation (passive)
  const hasRestVerb =
    /(ruhen|gehen|aufgehen|gare|stockgare|stückgare|endgare|ferment|teigruhe|standzeit|reifen|reifezeit|stehen\s+lassen|abgedeckt|zugedeckt|raumtemperatur|kellertemperatur|akklimatisier|entspannen|quellen|ziehen\s+lassen|abkühlen|auskühlen|\brest\b|\brise\b|\bproof\b|\bcool\b)/i.test(
      t
    );
  const hasActiveVerb =
    /\b(mischen|vermischen|verrühren|kneten|verkneten|dehnen|falten|formen|vorformen|wirken|rundwirken|langwirken|teilen|abstechen|einschneiden|einschiessen|einschießen|abwiegen|schneiden|vorbereiten|mix|knead|fold|shape|score)\b/i.test(
      t
    );

  // Guardrail: no bread recipe step >= 90 min (outside bake/fridge) is continuous hands-on work
  if (primary && primary.max >= 90) return "rest";
  // If a step lasts >= 20 min and mentions resting/covering/fermenting/temp, it is passive rest
  if (hasRestVerb && primary && primary.max >= 20) return "rest";
  if (hasRestVerb && !hasActiveVerb) return "rest";
  if (hasActiveVerb && !hasRestVerb) return "active";

  return hasActiveVerb ? "active" : hasRestVerb ? "rest" : "active";
}

/**
 * Try to detect a "stretch & fold" repeating pattern inside a single text block.
 * Example: "3-mal im Abstand von 30 Minuten dehnen und falten"
 * @param {string} text
 * @returns {Array<{ title: string, type: string, minDuration: number, maxDuration: number, note: string }>|null}
 */
export function expandFoldPattern(text) {
  if (!text) return null;
  const re =
    /(\d+)[- ]?(?:mal|x)\s+(?:im\s+abstand\s+von|alle)\s+(?:jeweils\s+)?(?:ca\.?\s*)?(\d+)\s*(minuten?|min\.?)\s+[^.]*?(dehnen\s+und\s+falten|falten|stretch\s+and\s+fold)/i;
  const m = text.match(re);
  if (!m) return null;
  const count = Math.min(Math.max(parseInt(m[1], 10), 1), 8);
  const interval = Math.max(parseInt(m[2], 10), 5);
  const action = /stretch/i.test(m[3]) ? "Dehnen & Falten" : "Dehnen & Falten";

  const steps = [];
  for (let i = 1; i <= count; i++) {
    steps.push({
      title: `Ruhezeit vor ${i}. Falten`,
      type: "rest",
      minDuration: interval,
      maxDuration: interval,
      note: "Teig abgedeckt bei Raumtemperatur ruhen lassen."
    });
    steps.push({
      title: `${action} (${i}/${count})`,
      type: "active",
      minDuration: 3,
      maxDuration: 5,
      note: "Mit leicht befeuchteten Händen rundherum dehnen und zur Mitte falten."
    });
  }
  return steps;
}

/**
 * Format minutes cleanly in German (e.g. 90 -> "1 Std. 30 Min.", 1440 -> "24 Std.").
 * @param {number} minutes
 * @returns {string}
 */
export function formatDuration(minutes) {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} Min.`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (rem === 0) return `${h} Std.`;
  return `${h} Std. ${rem} Min.`;
}

/**
 * Format a duration range cleanly (e.g. 720..960 -> "12–16 Std.").
 * @param {number} minMinutes
 * @param {number} maxMinutes
 * @returns {string}
 */
export function formatDurationRange(minMinutes, maxMinutes) {
  const a = Math.max(0, Math.round(minMinutes));
  const b = Math.max(a, Math.round(maxMinutes));
  if (a === b) return formatDuration(a);
  if (a >= 60 && b >= 60 && a % 60 === 0 && b % 60 === 0) {
    return `${a / 60}–${b / 60} Std.`;
  }
  if (a < 60 && b < 60) {
    return `${a}–${b} Min.`;
  }
  return `${formatDuration(a)} – ${formatDuration(b)}`;
}
