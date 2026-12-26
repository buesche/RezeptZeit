/**
 * Site-specific recipe parser for marcelpaa.com.
 * Marcel Paa recipes typically use WordPress + structured baking sections
 * (Teigherstellung, Stockgare, Dehnen & Falten, Formen, Stückgare, Backen)
 * and/or WP Recipe Maker JSON-LD blocks.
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

/**
 * Determine whether a heading/step text belongs to baking preparation sections.
 */
function isRelevantHeading(text) {
  return /zubereitung|teigherstellung|vorteig|hauptteig|sauerteig|stockgare|teigruhe|dehnen|falten|formen|stückgare|aufarbeiten|backen|anleitung|schritt/i.test(
    text
  );
}

/**
 * Build steps from a page snapshot of marcelpaa.com.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseMarcelPaa(snapshot) {
  const url = snapshot?.url || "";
  if (!/marcelpaa\.com/i.test(url)) return null;

  // 1. Prefer structured DOM sections captured from marcelpaa.com if they contain rich time hints
  const sections = Array.isArray(snapshot.sections) ? snapshot.sections : [];
  const domSteps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 8) : [];
    if (items.length === 0) continue;

    // Skip unrelated blog sections like comments, FAQ, nutrition, equipment links, storage
    if (/kommentar|bewertung|ähnliche|newsletter|zubehör|fragen|empfehlung|zutaten|haltbarkeit|aufbewahrung|lagerung|tipp|produkt|über\s+mich|fazit/i.test(heading)) {
      continue;
    }

    for (const rawText of items) {
      // Skip boilerplate promo or storage lines
      if (/^(drucken|teilen|merkzettel|video|hier geht|folge uns|tipp:|werbung|aufbewahr|haltbar)/i.test(rawText)) {
        continue;
      }

      // Check for repeating stretch & fold pattern inside a step
      const foldExpanded = expandFoldPattern(rawText);
      if (foldExpanded && foldExpanded.length > 0) {
        // Keep a brief note for the first part before folding if present
        const leadSentence = rawText.split(/[.!?]/)[0]?.trim() || "";
        if (leadSentence && !/falten/i.test(leadSentence) && leadSentence.length > 12) {
          domSteps.push({
            id: `mp-${seq++}`,
            title: heading && heading.length <= 42 ? heading : leadSentence.slice(0, 48),
            type: classifyStepType(leadSentence),
            minDuration: 10,
            maxDuration: 15,
            note: leadSentence
          });
        }
        for (const fs of foldExpanded) {
          domSteps.push({ id: `mp-${seq++}`, ...fs });
        }
        // Check if there is also a long fermentation mentioned in the same paragraph
        const longDur = extractPrimaryDuration(rawText);
        if (longDur && longDur.max >= 180) {
          domSteps.push({
            id: `mp-${seq++}`,
            title: /kühl|kalt/i.test(rawText) ? "Kalte Gare (Kühlschrank)" : "Lange Teigruhe (Stockgare)",
            type: /kühl|kalt/i.test(rawText) ? "fridge" : "rest",
            minDuration: longDur.min,
            maxDuration: longDur.max,
            note: rawText
          });
        }
        continue;
      }

      const combined = heading ? `${heading}: ${rawText}` : rawText;
      const duration = extractPrimaryDuration(rawText);
      const type = classifyStepType(combined);

      // Compute sensible default duration if none explicitly stated in this line
      let minDuration = duration ? duration.min : type === "active" ? 10 : type === "bake" ? 25 : 30;
      let maxDuration = duration ? duration.max : minDuration;

      // Guardrail: short active mixing steps should not accidentally grab a 1h+ fermentation sentence
      if (type === "active" && maxDuration >= 60) {
        // Re-classify as rest/fridge because it's describing a long proof
        domSteps.push({
          id: `mp-${seq++}`,
          title: heading && isRelevantHeading(heading) ? heading : rawText.slice(0, 48).trim() + "…",
          type: /kühl|kalt/i.test(rawText) ? "fridge" : "rest",
          minDuration,
          maxDuration,
          note: rawText
        });
        continue;
      }

      const title = (() => {
        if (heading && heading.length <= 42 && items.length === 1) return heading;
        const colon = rawText.indexOf(":");
        if (colon > 2 && colon <= 44) return rawText.slice(0, colon).trim();
        const first = rawText.split(/[.!?]/)[0].trim();
        return first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…";
      })();

      domSteps.push({
        id: `mp-${seq++}`,
        title: title || `Schritt ${seq}`,
        type,
        minDuration,
        maxDuration,
        note: rawText
      });
    }
  }

  // 2. Always prefer structured JSON-LD Recipe data when present (avoids scraping blog prose/tips)
  const jsonLdResult = parseJsonLd(snapshot.jsonLd || [], url);
  if (jsonLdResult && jsonLdResult.steps.length >= 2) {
    return {
      ...jsonLdResult,
      source: "marcelpaa.com",
      parser: "Marcel Paa (JSON-LD)"
    };
  }

  const countTimed = (arr) => arr.filter((s) => s.minDuration > 0).length;
  if (domSteps.length > 0 && countTimed(domSteps) > 0) {
    return {
      title: clean(snapshot.title || "Marcel Paa Rezept").replace(/\s*[-|–]\s*Marcel Paa.*$/i, ""),
      source: "marcelpaa.com",
      parser: "Marcel Paa",
      url,
      steps: domSteps
    };
  }

  return jsonLdResult
    ? { ...jsonLdResult, source: "marcelpaa.com", parser: "Marcel Paa (JSON-LD)" }
    : null;
}
