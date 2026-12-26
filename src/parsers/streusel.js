/**
 * Site-specific recipe parser for streusel.ch (Judith Erdin, Schweizer Backblog).
 * Handles Swiss German orthography ("anschliessend", "einschiessen") and
 * compound multi-phase sentences such as:
 * "1 Stunde bei Raumtemperatur und anschliessend ca. 10–12 Stunden im Kühlschrank ruhen lassen."
 */

import {
  classifyStepType,
  expandFoldPattern,
  extractDurations,
  extractPrimaryDuration
} from "../core/duration-parser.js";
import { parseJsonLd } from "./jsonld.js";

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function summarizeTitle(text, fallback = "Schritt") {
  const cleaned = clean(text);
  const colon = cleaned.indexOf(":");
  if (colon > 2 && colon <= 44) return cleaned.slice(0, colon).trim();
  const first = cleaned.split(/[.!?]/)[0].trim();
  if (!first) return fallback;
  return first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…";
}

/**
 * Split a sentence containing two sequential phases connected by
 * "anschliessend" / "anschließend" / "danach" / "dann" if each clause has its own duration.
 * Example: "1 Std. bei Raumtemperatur und anschliessend 10–12 Std. im Kühlschrank ruhen lassen."
 */
function splitCompoundPhases(text, heading) {
  const splitRe = /\s*(?:,|;)?\s*(?:und\s+)?(?:anschliessend|anschließend|danach|daraufhin)\s+(?:für\s+|noch\s+|weitere\s+|ca\.?\s*|etwa\s+)?/i;
  if (!splitRe.test(text)) return null;

  const parts = text.split(splitRe).map(clean).filter((p) => p.length > 6);
  if (parts.length < 2) return null;

  const phases = parts
    .map((part) => {
      const dur = extractPrimaryDuration(part);
      return { part, dur };
    })
    .filter((p) => p.dur !== null);

  if (phases.length < 2) return null;

  return phases.map((p, idx) => {
    const isFridge = /kühlschrank|kühl\s+stell|kalt\s+stell/i.test(p.part);
    const isBake = /backen|ofen|einschiessen|einschießen/i.test(p.part);
    const isRoom = /raumtemperatur|zimmer/i.test(p.part);
    const type = isBake
      ? "bake"
      : isFridge
      ? "fridge"
      : isRoom && p.dur.max >= 20
      ? "rest"
      : classifyStepType(`${heading} ${p.part}`);

    let title = summarizeTitle(p.part);
    if (isFridge) title = heading ? `${heading}: Kühlschrank` : "Ruhezeit im Kühlschrank";
    else if (isRoom && type === "rest") title = heading ? `${heading}: Raumtemperatur` : "Ruhezeit (Raumtemperatur)";
    else if (isBake) title = "Backen";
    else if (idx === 0 && heading && heading.length <= 36) title = heading;

    return {
      title,
      type,
      minDuration: p.dur.min,
      maxDuration: p.dur.max,
      note: p.part
    };
  });
}

function isNoiseLine(text) {
  // Ingredient lines (e.g. "500 g Weizen-Weissmehl", "12 g Salz", "1 TL Zucker")
  if (/^\d+(?:[.,]\d+)?\s*(?:–|-|bis)?\s*\d*\s*(?:g|kg|ml|dl|l|cl|EL|TL|Prise|Stk\.?|Stück|Zehe|Zehen|Bund)\b/i.test(text)) {
    return true;
  }
  // Metadata labels, breadcrumbs, shop items, cookie banner
  if (/^(menge|aktive zubereitungszeit|zeit total|ofentemperatur|betriebsart|position|backform|privatsphäre|historie der privatsphäre|einwilligung|drucken|teilen|rezept\s+bewerten|video|werbung|folge\s+mir|brotmesser|käsemesser)/i.test(text)) {
    return true;
  }
  if (/•/.test(text) && text.length < 70) return true;
  if (/(ofentemperatur und backdauer können je nach|die zubereitungsdauer für etwaige teilrezepte|privatsphäre-einstellungen|einwilligungen widerrufen)/i.test(text)) {
    return true;
  }
  return false;
}

function buildStepsFromSections(sections) {
  const steps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    if (/kommentar|bewertung|zutaten|newsletter|fragen|ähnliche|drucken|merkliste|aufbewahrung|haltbarkeit|lagerung|tipp|nährwert|über\s+mich|zubehör|produkte|privatsphäre/i.test(heading)) {
      continue;
    }

    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 8) : [];
    for (const text of items) {
      if (isNoiseLine(text)) continue;

      const fold = expandFoldPattern(text);
      if (fold && fold.length > 0) {
        for (const fs of fold) {
          steps.push({ id: `st-${seq++}`, ...fs });
        }
        continue;
      }

      const compound = splitCompoundPhases(text, heading);
      if (compound && compound.length >= 2) {
        for (const phase of compound) {
          steps.push({ id: `st-${seq++}`, ...phase });
        }
        continue;
      }

      const dur = extractPrimaryDuration(text);
      // Skip prose/product/link items without any duration or baking verb
      if (!dur && !/(mischen|vermischen|verrühren|kneten|verkneten|dehnen|falten|formen|wirken|teilen|abstechen|einschneiden|einschiessen|einschießen|besprühen|vorheizen|backen|ruhen|aufgehen|kühlschrank)/i.test(text)) {
        continue;
      }

      const type = classifyStepType(`${heading} ${text}`);
      const defaultDur = type === "active" ? 3 : type === "bake" ? 25 : 30;
      const minDuration = dur ? dur.min : defaultDur;
      const maxDuration = dur ? dur.max : defaultDur;

      // Avoid tagging a long fermentation paragraph as short active prep
      const finalType =
        type === "active" && maxDuration >= 60
          ? /kühlschrank|kalt|kühl/i.test(text)
            ? "fridge"
            : "rest"
          : type === "bake" && !dur
          ? "active"
          : type;

      steps.push({
        id: `st-${seq++}`,
        title: heading && heading.length <= 36 && items.length === 1 ? heading : summarizeTitle(text, `Schritt ${seq}`),
        type: finalType,
        minDuration,
        maxDuration,
        note: text
      });
    }
  }

  return steps;
}

/**
 * Parse a page snapshot captured from streusel.ch.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseStreusel(snapshot) {
  const url = snapshot?.url || "";
  if (!/streusel\.ch/i.test(url)) return null;

  const sections = Array.isArray(snapshot.sections) ? snapshot.sections : [];
  const jsonLd = parseJsonLd(snapshot.jsonLd || [], url);

  // Always prefer structured JSON-LD Recipe data when present (avoids blog prose/tips)
  if (jsonLd && jsonLd.steps.length >= 2) {
    const expandedJsonLdSteps = [];
    let seq = 1;
    for (const s of jsonLd.steps) {
      const compound = splitCompoundPhases(s.note || s.title, "");
      if (compound && compound.length >= 2) {
        for (const p of compound) expandedJsonLdSteps.push({ id: `st-${seq++}`, ...p });
      } else {
        expandedJsonLdSteps.push({ ...s, id: `st-${seq++}` });
      }
    }
    const rawTitle = clean(jsonLd.title || snapshot.title || "Streusel.ch Rezept");
    return {
      title: rawTitle.replace(/\s*[-|–]\s*Streusel(?:\.ch)?.*$/i, ""),
      source: "streusel.ch",
      parser: "streusel.ch (JSON-LD)",
      url,
      steps: expandedJsonLdSteps
    };
  }

  const domSteps = buildStepsFromSections(sections);
  if (domSteps.length === 0) return null;

  const rawTitle = clean(jsonLd?.title || snapshot.title || "Streusel.ch Rezept");
  return {
    title: rawTitle.replace(/\s*[-|–]\s*Streusel(?:\.ch)?.*$/i, ""),
    source: "streusel.ch",
    parser: "streusel.ch",
    url,
    steps: domSteps
  };
}
