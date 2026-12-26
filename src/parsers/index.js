/**
 * Orchestrates all available recipe parsers in priority order:
 * 1. Site-specific parser (currently marcelpaa.com)
 * 2. Universal schema.org/Recipe JSON-LD
 * 3. Generic DOM instruction heuristic
 */

import { parseMarcelPaa } from "./marcelpaa.js";
import { parseStreusel } from "./streusel.js";
import { parseBrooot } from "./brooot.js";
import { parsePloetzblog } from "./ploetzblog.js";
import { parseHomebaking } from "./homebaking.js";
import { parseThePerfectLoaf } from "./theperfectloaf.js";
import { parseJsonLd } from "./jsonld.js";
import { parseGenericDom } from "./generic-dom.js";

/**
 * Parse a lightweight page snapshot captured from the active browser tab.
 * @param {object} snapshot
 * @returns {object|null}
 */
export function parseRecipeSnapshot(snapshot) {
  if (!snapshot) return null;

  const mp = parseMarcelPaa(snapshot);
  if (mp && mp.steps.length > 0) return mp;

  const st = parseStreusel(snapshot);
  if (st && st.steps.length > 0) return st;

  const br = parseBrooot(snapshot);
  if (br && br.steps.length > 0) return br;

  const pb = parsePloetzblog(snapshot);
  if (pb && pb.steps.length > 0) return pb;

  const hb = parseHomebaking(snapshot);
  if (hb && hb.steps.length > 0) return hb;

  const tpl = parseThePerfectLoaf(snapshot);
  if (tpl && tpl.steps.length > 0) return tpl;

  const jsonld = parseJsonLd(snapshot.jsonLd || [], snapshot.url || "");
  if (jsonld && jsonld.steps.length > 0) return jsonld;

  const dom = parseGenericDom(snapshot);
  if (dom && dom.steps.length > 0) return dom;

  return null;
}
