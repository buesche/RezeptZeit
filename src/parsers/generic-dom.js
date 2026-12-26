/**
 * Generic fallback DOM parser for recipe pages that don't expose JSON-LD.
 */

import {
  classifyStepType,
  expandFoldPattern,
  extractPrimaryDuration
} from "../core/duration-parser.js";

function clean(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

export function parseGenericDom(snapshot) {
  const sections = Array.isArray(snapshot?.sections) ? snapshot.sections : [];
  const url = snapshot?.url || "";
  const steps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 10) : [];
    if (items.length === 0) continue;

    for (const text of items) {
      const dur = extractPrimaryDuration(text);
      const foldSteps = expandFoldPattern(text);
      if (foldSteps) {
        for (const fs of foldSteps) {
          steps.push({ id: `dom-${seq++}`, ...fs });
        }
        continue;
      }

      // In fallback mode, only include items that look like recipe instructions (have a duration or action verb)
      const isActionable =
        Boolean(dur) ||
        /\b(mischen|kneten|falten|ruhen|gehen|formen|backen|vorheizen|mix|knead|rest|rise|shape|bake|preheat)\b/i.test(
          text
        );
      if (!isActionable) continue;

      const type = classifyStepType(`${heading} ${text}`);
      const defaultDur = type === "active" ? 10 : type === "bake" ? 25 : 30;
      const first = text.split(/[.!?]/)[0].trim();

      steps.push({
        id: `dom-${seq++}`,
        title: first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…",
        type,
        minDuration: dur ? dur.min : defaultDur,
        maxDuration: dur ? dur.max : defaultDur,
        note: text
      });
    }
  }

  if (steps.length < 2) return null;

  let host = "Website";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep default
  }

  return {
    title: clean(snapshot.title || "Erkanntes Rezept"),
    source: host,
    parser: "DOM-Analyse",
    url,
    steps
  };
}
