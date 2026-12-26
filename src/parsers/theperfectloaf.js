/**
 * Site-specific recipe parser for theperfectloaf.com (Maurizio Leo).
 * Handles English artisan sourdough terminology:
 * Levain, Autolyse, Mix, Bulk Fermentation, Stretch and Fold / Coil Fold,
 * Divide and Preshape, Bench Rest, Shape, Cold Proof / Fridge, Preheat, Bake.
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
  const first = c.split(/\.\s+/)[0].trim();
  return first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…";
}

function isIgnoredHeading(heading) {
  return /comment|review|ingredient|newsletter|faq|question|equipment|tools|nutrition|notes|store|storage|intro|why|what is|about|conclusion|takeaway|result|testing|experiment|tips|how to keep|maintain|troubleshooting/i.test(
    heading
  );
}

function isStoryProse(text) {
  // First-person essay paragraphs in English food blogs aren't executable recipe steps
  if (text.length > 220 && /\b(I |I've|I'm|my |we |our )\b/.test(text)) return true;
  if (/\b(up to \d+ days|for weeks|for a few days|for months|discard)\b/i.test(text)) return true;
  return false;
}

function classifyEnglishStep(heading, text, dur) {
  const combined = `${heading} ${text}`.toLowerCase();
  if (/refrigerat|fridge|cold\s+proof|overnight\s+in\s+the\s+fridge/.test(combined)) return "fridge";
  if (/\b(bake|baking|dutch\s+oven|uncover|score\s+and\s+bake)\b/.test(combined)) {
    if (!dur && /preheat/i.test(combined)) return "active";
    if (dur && dur.max <= 120) return "bake";
  }
  if (/autolyse|bulk\s+fermentation|bench\s+rest|proof|rise|rest|ferment/.test(combined)) {
    if (dur && dur.max >= 15) return "rest";
  }
  return classifyStepType(combined);
}

function buildStepsFromSections(sections) {
  const steps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    if (isIgnoredHeading(heading)) continue;

    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 8) : [];
    for (const text of items) {
      if (/^(print|share|pin|save|skip|jump to|notes?:|tip:|read more)/i.test(text)) continue;
      if (isStoryProse(text)) continue;

      const folds = expandFoldPattern(text);
      if (folds && folds.length > 0) {
        for (const f of folds) steps.push({ id: `tpl-${seq++}`, ...f });
        continue;
      }

      const dur = extractPrimaryDuration(text);
      // Skip overly long untimed prose or implausible multi-day maintenance durations (> 48h per step)
      if (dur && dur.max > 2880) continue;
      if (
        !dur &&
        !/(mix|knead|fold|coil|stretch|divide|preshape|shape|score|preheat|bake|rest|proof|bulk|fridge|refrigerat)/i.test(
          text
        )
      ) {
        continue;
      }

      let type = classifyEnglishStep(heading, text, dur);
      if (type === "bake" && !dur) type = "active";
      const defaultDur = type === "active" ? 3 : type === "bake" ? 40 : 30;
      const minDuration = dur ? dur.min : defaultDur;
      const maxDuration = dur ? dur.max : defaultDur;
      if (type === "active" && maxDuration >= 60) {
        type = /fridge|refrigerat|cold/i.test(`${heading} ${text}`) ? "fridge" : "rest";
      }

      steps.push({
        id: `tpl-${seq++}`,
        title: summarizeTitle(text, items.length === 1 ? heading : ""),
        type,
        minDuration,
        maxDuration,
        note: text
      });
    }
  }

  return steps;
}

/**
 * Parse a page snapshot captured from theperfectloaf.com.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseThePerfectLoaf(snapshot) {
  const url = snapshot?.url || "";
  if (!/theperfectloaf\.com/i.test(url)) return null;

  const jsonLd = parseJsonLd(snapshot.jsonLd || [], url);
  if (jsonLd && jsonLd.steps.length >= 2) {
    const rawTitle = clean(jsonLd.title || snapshot.title || "The Perfect Loaf Recipe");
    return {
      title: rawTitle.replace(/\s*[-|–]\s*The Perfect Loaf.*$/i, ""),
      source: "theperfectloaf.com",
      parser: "The Perfect Loaf (JSON-LD)",
      url,
      steps: jsonLd.steps.map((s, i) => ({ ...s, id: `tpl-${i + 1}` }))
    };
  }

  const domSteps = buildStepsFromSections(Array.isArray(snapshot.sections) ? snapshot.sections : []);
  if (domSteps.length === 0) return null;

  const rawTitle = clean(snapshot.title || "The Perfect Loaf Recipe");
  return {
    title: rawTitle.replace(/\s*[-|–]\s*The Perfect Loaf.*$/i, ""),
    source: "theperfectloaf.com",
    parser: "The Perfect Loaf",
    url,
    steps: domSteps
  };
}
