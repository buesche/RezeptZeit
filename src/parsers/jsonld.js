/**
 * Universal schema.org/Recipe JSON-LD parser.
 * Works across thousands of recipe sites (Chefkoch, WP Recipe Maker, Food blogs, etc.).
 */

import {
  classifyStepType,
  expandFoldPattern,
  extractPrimaryDuration,
  parseIsoDuration
} from "../core/duration-parser.js";

function findRecipeNode(data) {
  if (!data) return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof data !== "object") return null;

  const type = data["@type"];
  const isRecipe =
    type === "Recipe" ||
    (Array.isArray(type) && type.some((t) => String(t).toLowerCase() === "recipe"));
  if (isRecipe) return data;

  if (data["@graph"]) {
    return findRecipeNode(data["@graph"]);
  }
  return null;
}

function cleanText(raw) {
  return String(raw || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function summarizeStepTitle(text, fallbackIndex) {
  const cleaned = cleanText(text);
  // Use heading before colon or first short sentence (avoid breaking on "Min.", "Std.", "ca.")
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx > 2 && colonIdx <= 48) {
    return cleaned.slice(0, colonIdx).trim();
  }
  const firstSentence = cleaned
    .split(/(?<!\b(?:Min|Std|ca|z\.B|bzw|Nr|Dr|evtl|ggf|max|min|inkl|usw|u\.a))\.\s+/i)[0]
    .trim();
  if (firstSentence.length <= 54) return firstSentence || `Schritt ${fallbackIndex}`;
  return firstSentence.slice(0, 51).trimEnd() + "…";
}

function flattenInstructions(instructions, sectionName = "") {
  const out = [];
  if (!instructions) return out;
  if (typeof instructions === "string") {
    instructions
      .split(/\r?\n+/)
      .map(cleanText)
      .filter((l) => l.length > 5)
      .forEach((line) => out.push({ text: line, section: sectionName, name: "" }));
    return out;
  }
  if (!Array.isArray(instructions)) {
    if (instructions.itemListElement) {
      return flattenInstructions(instructions.itemListElement, cleanText(instructions.name));
    }
    if (instructions.text) {
      return [{ text: cleanText(instructions.text), section: sectionName, name: cleanText(instructions.name) }];
    }
    return out;
  }

  for (const item of instructions) {
    if (!item) continue;
    if (typeof item === "string") {
      const t = cleanText(item);
      if (t.length > 5) out.push({ text: t, section: sectionName, name: "" });
    } else if (item["@type"] === "HowToSection" || item.itemListElement) {
      const sec = cleanText(item.name || sectionName);
      out.push(...flattenInstructions(item.itemListElement, sec));
    } else {
      const t = cleanText(item.text || item.name || "");
      if (t.length > 5) {
        out.push({ text: t, section: sectionName, name: cleanText(item.name || "") });
      }
    }
  }
  return out;
}

/**
 * Extract a structured recipe from JSON-LD strings present on the page.
 * @param {string[]} jsonLdBlocks
 * @param {string} url
 * @returns {object|null}
 */
export function parseJsonLd(jsonLdBlocks, url = "") {
  if (!Array.isArray(jsonLdBlocks)) return null;

  let recipeNode = null;
  for (const raw of jsonLdBlocks) {
    try {
      const parsed = JSON.parse(raw);
      const found = findRecipeNode(parsed);
      if (found) {
        recipeNode = found;
        break;
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  if (!recipeNode) return null;

  const rawSteps = flattenInstructions(recipeNode.recipeInstructions);
  const steps = [];
  let seq = 1;

  for (const item of rawSteps) {
    // Skip tip/note sections and pure explanatory prose lines in recipe JSON-LD
    if (/^(tipp|tipps|wichtig|hinweis|notiz|info|merke|bemerkung|faq|fragen|anmerkungen)\b/i.test(item.section)) {
      continue;
    }
    if (/^(tipp|wichtig|hinweis|notiz|merke|info)\s*[:\-!]?$/i.test(item.text)) {
      continue;
    }
    if (/^(während dieser zeit|die genaue dauer hängt|da der teig einen hohen|erst danach anschneiden)/i.test(item.text)) {
      continue;
    }
    if (item.text.length <= 8) continue;

    const foldSteps = expandFoldPattern(item.text);
    if (foldSteps && foldSteps.length > 0) {
      for (const fs of foldSteps) {
        steps.push({ id: `step-${seq++}`, ...fs });
      }
      continue;
    }

    const duration = extractPrimaryDuration(item.text);
    // Skip pure untimed notes/headings (e.g. "Tipp", "Backofen vorheizen" tip without time is kept only if actionable)
    if (!duration && !/(mischen|vermischen|verrühren|kneten|dehnen|falten|formen|vorformen|wirken|teilen|einschneiden|vorheizen|schieben|backen|ruhen|gehen|kühlschrank|mix|knead|fold|shape|score|bake)/i.test(item.text)) {
      continue;
    }

    // Do not pass section name into verb classification — headings like "Teig zubereiten"
    // would otherwise poison resting/fermentation steps underneath them.
    let type = classifyStepType(`${item.name} ${item.text}`);
    // Short bake tip without duration (e.g. "Am Backtag morgens backen") is active prep, NOT a 25-min bake
    if (type === "bake" && !duration) {
      type = "active";
    }
    const defaultMin = type === "active" ? 3 : type === "bake" ? 25 : 30;
    const minDuration = duration ? duration.min : defaultMin;
    const maxDuration = duration ? duration.max : defaultMin;

    // Extra safety guardrail against long durations mislabeled as active hands-on work
    if (type === "active" && maxDuration >= 60) {
      type = /(kühlschrank|kalt|kühl)/i.test(`${item.name} ${item.text}`) ? "fridge" : "rest";
    }
    const title = item.name && item.name.length <= 54
      ? item.name
      : summarizeStepTitle(item.text, seq);

    steps.push({
      id: `step-${seq++}`,
      title,
      type,
      minDuration,
      maxDuration,
      note: item.text
    });
  }

  // Fallback if no instructions were listed, use prepTime / cookTime / totalTime
  if (steps.length === 0) {
    const prep = parseIsoDuration(recipeNode.prepTime);
    const cook = parseIsoDuration(recipeNode.cookTime);
    if (prep) {
      steps.push({
        id: "step-1",
        title: "Vorbereitung",
        type: "active",
        minDuration: prep,
        maxDuration: prep,
        note: "Aus den Rezept-Metadaten übernommen."
      });
    }
    if (cook) {
      steps.push({
        id: "step-2",
        title: "Backen / Kochen",
        type: "bake",
        minDuration: cook,
        maxDuration: cook,
        note: "Aus den Rezept-Metadaten übernommen."
      });
    }
  }

  if (steps.length === 0) return null;

  let host = "JSON-LD";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // keep default
  }

  return {
    title: cleanText(recipeNode.name || "Rezept"),
    source: host,
    parser: "JSON-LD",
    url,
    steps
  };
}
