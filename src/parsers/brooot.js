/**
 * Site-specific recipe parser for brooot.de.
 * Handles typical sourdough & artisan bread phases:
 * Sauerteig, Vorteig, Autolyse, Quellstück/Brühstück, Hauptteig,
 * Stockgare (with Stretch & Fold), Stückgare/Endgare (incl. 12–24h Kühlschrank), Backen.
 */

import {
  classifyStepType,
  expandFoldPattern,
  extractPrimaryDuration
} from "../core/duration-parser.js";
import { parseJsonLd } from "./jsonld.js";

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function summarizeTitle(text, heading = "") {
  const c = clean(text);
  const colon = c.indexOf(":");
  if (colon > 2 && colon <= 44) return c.slice(0, colon).trim();
  if (heading && heading.length <= 36) return heading;
  const first = c.split(/[.!?]/)[0].trim();
  return first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…";
}

function isIgnoredHeading(heading) {
  return /kommentar|bewertung|zutaten|newsletter|fragen|faq|tipp|ähnliche|zubehör|werbung|inhaltsverzeichnis|backzeit-rechner/i.test(
    heading
  );
}

/**
 * Also handle ranges in stretch-and-fold like "2- bis 4-mal alle 30 Minuten dehnen und falten".
 */
function expandBroootFold(text) {
  const direct = expandFoldPattern(text);
  if (direct) return direct;

  const m = text.match(
    /(\d+)\s*[-–]?\s*(?:bis|-)\s*(\d+)\s*[- ]?(?:mal|x)\s+(?:im\s+abstand\s+von|alle)\s+(?:je(?:weils)?\s+)?(?:ca\.?\s*)?(\d+)\s*(minuten?|min\.?)\s+[^.]*?(?:dehnen\s+und\s+falten|stretch\s+and\s+fold|falten)/i
  );
  if (!m) return null;

  const count = Math.min(Math.max(parseInt(m[2], 10), 1), 6);
  const interval = Math.max(parseInt(m[3], 10), 5);
  const steps = [];
  for (let i = 1; i <= count; i++) {
    steps.push({
      title: `Ruhezeit vor ${i}. Falten`,
      type: "rest",
      minDuration: interval,
      maxDuration: interval,
      note: "Teig abgedeckt ruhen lassen."
    });
    steps.push({
      title: `Dehnen & Falten (${i}/${count})`,
      type: "active",
      minDuration: 3,
      maxDuration: 5,
      note: "Teig rundherum dehnen und zur Mitte falten."
    });
  }
  return steps;
}

function classifyBroootStep(heading, text, duration) {
  const h = (heading || "").toLowerCase();
  const t = (text || "").toLowerCase();

  if (/backen|einschießen|anbacken|ausbacken/.test(h) || /\bbacken\b/.test(t)) return "bake";
  if (/kühlschrank|kalte\s+gare|kühl\s+stell|kalt\s+stell|übernachtgare/.test(`${h} ${t}`)) return "fridge";
  if (/autolyse|fermentolyse|quellstück|brühstück|sauerteig|vorteig|stockgare|stückgare|endgare|kesselgare/.test(h)) {
    if (duration && duration.max >= 20) return "rest";
  }
  return classifyStepType(`${heading} ${text}`);
}

function buildStepsFromSections(sections) {
  const steps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    if (isIgnoredHeading(heading)) continue;

    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 8) : [];
    for (const text of items) {
      if (/^(drucken|teilen|rezept\s+bewerten|video|werbung|hinweis:)/i.test(text)) continue;

      const folds = expandBroootFold(text);
      if (folds && folds.length > 0) {
        for (const f of folds) {
          steps.push({ id: `br-${seq++}`, ...f });
        }
        continue;
      }

      const dur = extractPrimaryDuration(text);
      const type = classifyBroootStep(heading, text, dur);
      const defaultDur = type === "active" ? 10 : type === "bake" ? 45 : 30;
      const minDuration = dur ? dur.min : defaultDur;
      const maxDuration = dur ? dur.max : defaultDur;

      // Guardrail: long duration mentioned in a paragraph indicates passive fermentation
      const finalType =
        type === "active" && maxDuration >= 60
          ? /kühlschrank|kalt|kühl/i.test(`${heading} ${text}`)
            ? "fridge"
            : "rest"
          : type;

      steps.push({
        id: `br-${seq++}`,
        title: summarizeTitle(text, items.length === 1 ? heading : ""),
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
 * Parse a page snapshot captured from brooot.de.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseBrooot(snapshot) {
  const url = snapshot?.url || "";
  if (!/brooot\.de/i.test(url)) return null;

  const sections = Array.isArray(snapshot.sections) ? snapshot.sections : [];
  const jsonLd = parseJsonLd(snapshot.jsonLd || [], url);

  // Always prefer structured JSON-LD Recipe data when present
  if (jsonLd && jsonLd.steps.length >= 2) {
    const expandedJsonLd = [];
    let seq = 1;
    for (const s of jsonLd.steps) {
      const folds = expandBroootFold(s.note || s.title);
      if (folds && folds.length > 0) {
        for (const f of folds) expandedJsonLd.push({ id: `br-${seq++}`, ...f });
      } else {
        expandedJsonLd.push({ ...s, id: `br-${seq++}` });
      }
    }
    const rawTitle = clean(jsonLd.title || snapshot.title || "brooot.de Rezept");
    return {
      title: rawTitle.replace(/\s*[-|–]\s*brooot(?:\.de)?.*$/i, ""),
      source: "brooot.de",
      parser: "brooot.de (JSON-LD)",
      url,
      steps: expandedJsonLd
    };
  }

  const domSteps = buildStepsFromSections(sections);
  if (domSteps.length === 0) return null;

  const rawTitle = clean(jsonLd?.title || snapshot.title || "brooot.de Rezept");
  return {
    title: rawTitle.replace(/\s*[-|–]\s*brooot(?:\.de)?.*$/i, ""),
    source: "brooot.de",
    parser: "brooot.de",
    url,
    steps: domSteps
  };
}
