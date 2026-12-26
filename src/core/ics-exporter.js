/**
 * Export a calculated timeline as an iCalendar (.ics) file or shareable plain text.
 */

import { formatDuration } from "./duration-parser.js";
import { formatDayHeading, formatTime, formatWeekdayTime } from "./timeline-engine.js";

function pad(n) {
  return String(n).padStart(2, "0");
}

function toIcsUtc(date) {
  const d = new Date(date);
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

function escapeIcs(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Generate an RFC 5545 iCalendar string for the timeline.
 * @param {{ title: string, url?: string }} recipe
 * @param {ReturnType<import('./timeline-engine.js').calculateTimeline>} timeline
 * @param {object} [options]
 * @param {boolean} [options.activeOnly=true]
 * @returns {string}
 */
export function generateIcs(recipe, timeline, options = {}) {
  const activeOnly = options.activeOnly !== false;
  const stamp = toIcsUtc(new Date());
  const selected = activeOnly
    ? timeline.steps.filter((s) => s.type === "active" || s.type === "bake")
    : timeline.steps;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RezeptZeit//Back- & Rezept-Zeitplaner//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(recipe.title || "RezeptZeit")}`
  ];

  for (const step of selected) {
    const uid = `rezeptzeit-${step.id || step.index}-${step.start.getTime()}@rezeptzeit.local`;
    const typeLabel =
      step.type === "bake"
        ? "🔥 Backen"
        : step.type === "active"
        ? "👐 Aktiv"
        : step.type === "fridge"
        ? "❄️ Kühlschrank"
        : "⏳ Ruhezeit";
    const summary = `${typeLabel}: ${step.title} (${recipe.title || "Rezept"})`;
    const descParts = [];
    if (step.note) descParts.push(step.note);
    if (recipe.url) descParts.push(`Rezept: ${recipe.url}`);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${toIcsUtc(step.start)}`);
    lines.push(`DTEND:${toIcsUtc(step.end)}`);
    lines.push(`SUMMARY:${escapeIcs(summary)}`);
    if (descParts.length) {
      lines.push(`DESCRIPTION:${escapeIcs(descParts.join("\n"))}`);
    }
    if (step.type === "active" || step.type === "bake") {
      lines.push("BEGIN:VALARM");
      lines.push("TRIGGER:-PT5M");
      lines.push("ACTION:DISPLAY");
      lines.push(`DESCRIPTION:${escapeIcs(summary)}`);
      lines.push("END:VALARM");
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

/**
 * Format the timeline as a readable plain-text summary (e.g. for Notes or WhatsApp).
 * @param {{ title: string, url?: string }} recipe
 * @param {ReturnType<import('./timeline-engine.js').calculateTimeline>} timeline
 * @returns {string}
 */
export function formatTimelineText(recipe, timeline) {
  const lines = [
    `🥖 ${recipe.title || "Rezept"}`,
    `Start: ${formatWeekdayTime(timeline.startTime)} → Fertig: ${formatWeekdayTime(timeline.endTime)}`,
    `Gesamtzeit: ${formatDuration(timeline.totalMinutes)} (davon aktiv: ${formatDuration(timeline.activeMinutes)})`,
    ""
  ];

  let lastDay = "";
  for (const step of timeline.steps) {
    const day = formatDayHeading(step.start);
    if (day !== lastDay) {
      lines.push(`— ${day} —`);
      lastDay = day;
    }
    const icon =
      step.type === "bake"
        ? "🔥"
        : step.type === "active"
        ? "👐"
        : step.type === "fridge"
        ? "❄️"
        : "⏳";
    lines.push(`${formatTime(step.start)}–${formatTime(step.end)}  ${icon} ${step.title} (${formatDuration(step.duration)})`);
  }

  if (recipe.url) {
    lines.push("", recipe.url);
  }
  return lines.join("\n");
}
