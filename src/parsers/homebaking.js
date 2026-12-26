/**
 * Site-specific recipe parser for homebaking.at (Dietmar Kappl).
 * Prefers structured JSON-LD Recipe data when present and supports
 * Austrian/German sourdough terminology (Kochstück, Brühstück, Quellstück,
 * Teigreife, Stockgare, Stückgare, Kaltgare, Kühlschrank, Backen).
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
  const first = c
    .split(/(?<!\b(?:Min|Std|ca|z\.B|bzw|Nr|Dr|evtl|ggf|max|min|inkl|usw|u\.a))\.\s+/i)[0]
    .trim();
  return first.length <= 52 ? first : first.slice(0, 49).trimEnd() + "…";
}

function isIgnoredHeading(heading) {
  return /kommentar|bewertung|zutaten|newsletter|fragen|faq|tipp|ähnliche|zubehör|werbung|shop|impressum|datenschutz|nährwert|einleitung|vorwort|lagerung|haltbarkeit|aufbewahrung|fazit/i.test(
    heading
  );
}

function buildStepsFromSections(sections) {
  const steps = [];
  let seq = 1;

  for (const sec of sections) {
    const heading = clean(sec.heading);
    if (isIgnoredHeading(heading)) continue;

    const items = Array.isArray(sec.items) ? sec.items.map(clean).filter((i) => i.length > 8) : [];
    for (const text of items) {
      if (/^(drucken|teilen|rezept\s+bewerten|video|werbung|hinweis:|tipp:|eingereicht|foto)/i.test(text)) continue;
      if (/^\d+(?:[.,]\d+)?\s*(?:g|kg|ml|dl|l|cl|EL|TL|Prise|Stk\.?|Stück)\b/i.test(text)) continue;
      // Ignore long multi-day commentary/storage mentions in blog prose
      if (/\b(tagen|tage|wochen|woche|monat)\b/i.test(text) && /(haltbar|frisch|kühlschrank|aufbewahr|einfrier|ansatz|anstellgut|sauerteig\s+füttern)/i.test(text)) {
        continue;
      }

      const folds = expandFoldPattern(text);
      if (folds && folds.length > 0) {
        for (const f of folds) steps.push({ id: `hb-${seq++}`, ...f });
        continue;
      }

      const dur = extractPrimaryDuration(text);
      if (
        !dur &&
        !/(mischen|vermischen|verrühren|kneten|dehnen|falten|formen|vorformen|wirken|rundwirken|langwirken|teilen|einschneiden|vorheizen|schieben|backen|ruhen|reifen|teigreife|gehen|aufgehen|kaltgare|kühlschrank)/i.test(
          text
        )
      ) {
        continue;
      }

      let type = classifyStepType(`${heading} ${text}`);
      if (/kaltgare/i.test(`${heading} ${text}`)) type = "fridge";
      if (type === "bake" && !dur) type = "active";

      const defaultDur = type === "active" ? 3 : type === "bake" ? 45 : 30;
      const minDuration = dur ? dur.min : defaultDur;
      const maxDuration = dur ? dur.max : defaultDur;
      if (type === "active" && maxDuration >= 60) {
        type = /(kühlschrank|kaltgare|kalt|kühl)/i.test(`${heading} ${text}`) ? "fridge" : "rest";
      }

      steps.push({
        id: `hb-${seq++}`,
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
 * Parse a page snapshot captured from homebaking.at.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseHomebaking(snapshot) {
  const url = snapshot?.url || "";
  if (!/homebaking\.at/i.test(url)) return null;

  const jsonLd = parseJsonLd(snapshot.jsonLd || [], url);
  if (jsonLd && jsonLd.steps.length >= 2) {
    const rawTitle = clean(jsonLd.title || snapshot.title || "Homebaking Rezept");
    return {
      title: rawTitle.replace(/\s*[-|–]\s*Homebaking.*$/i, ""),
      source: "homebaking.at",
      parser: "Homebaking (JSON-LD)",
      url,
      steps: jsonLd.steps.map((s, i) => ({
        ...s,
        id: `hb-${i + 1}`,
        type: /kaltgare/i.test(`${s.title} ${s.note || ""}`) ? "fridge" : s.type
      }))
    };
  }

  const domSteps = buildStepsFromSections(Array.isArray(snapshot.sections) ? snapshot.sections : []);
  if (domSteps.length === 0) return null;

  const rawTitle = clean(snapshot.title || "Homebaking Rezept");
  return {
    title: rawTitle.replace(/\s*[-|–]\s*Homebaking.*$/i, ""),
    source: "homebaking.at",
    parser: "Homebaking",
    url,
    steps: domSteps
  };
}
