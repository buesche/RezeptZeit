# Chrome Web Store Listing — RezeptZeit – Back- & Rezept-Zeitplaner

> Last Updated: 2026-12-26

## Store Listing

**Extension Name** [REQUIRED]
RezeptZeit – Back- & Rezept-Zeitplaner

**Short Description** [REQUIRED]
Rechnet Brot- und Backrezepte von deiner Wunsch-Fertigzeit zurück und zeigt visuell, wann du aktiv werden musst.

**Detailed Description** [REQUIRED]
RezeptZeit hilft dir beim Timing von Brot- und Backrezepten: Stelle deine gewünschte Fertigzeit ein (zum Beispiel Sonntag 09:00 Uhr) und sieh sofort auf einer übersichtlichen Zeitleiste, wann du beginnen musst und welche Schritte deine aktive Aufmerksamkeit brauchen.

Wichtige Funktionen
Rückwärts- und Vorwärtsplanung: Berechne vom gewünschten Fertigtermin rückwärts oder starte jetzt und sieh die Endzeit.
Sofort-Check „Habe ich genug Zeit?": Klare Statusanzeige (Grün, Gelb, Rot) inklusive Ein-Klick-Option für die kürzesten Gärzeiten oder einen sofortigen Start.
Zeitspannen flexibel wählen: Bei Angaben wie 12–16 Stunden oder 40–50 Minuten wechselst du direkt zwischen Kurz, Mittel und Max.
Visuelle Zeitleiste: Kompakte Gesamtübersicht mit „JETZT"-Markierung und farbiger Trennung zwischen Aktiv, Ruhezeit, Kühlschrank und Backen.
Nacht-Hinweis: Warnt dich, wenn ein aktiver Arbeitsschritt in deine Schlafenszeit (22:30–06:30 Uhr) fallen würde.
Voll anpassbar: Bearbeite, ergänze oder verschiebe jeden Schritt direkt im Zeitplan und speichere deine Lieblingsrezepte lokal.
Erinnerungen & Export: Setze Browser-Erinnerungen für aktive Schritte, lade deinen Plan als .ics-Kalenderdatei herunter oder kopiere ihn als Text.

So funktioniert es
1. Öffne ein Rezept auf marcelpaa.com oder einer anderen Rezept-Website.
2. Klicke auf das RezeptZeit-Symbol, um die Seitenleiste neben dem Rezept zu öffnen.
3. Wähle deine Zielzeit (z. B. Sonntag 09:00 Uhr) – dein persönlicher Back-Zeitplan erscheint sofort.
4. Bei anderen Rezeptseiten fragt dich RezeptZeit einmalig nach deiner Erlaubnis für genau diese Domain.

Datenschutz
Alle Berechnungen, gespeicherten Rezepte und Erinnerungen bleiben vollständig auf deinem Gerät. Es werden keine Daten an externe Server übertragen und kein Tracking eingesetzt.

Open Source & Support
RezeptZeit ist kostenlos und unter der MIT-Lizenz veröffentlicht. Fehler und Ideen kannst du im GitHub-Repository melden.

**Category** [REQUIRED]
Workflow & Planung (Produktivität)

**Single Purpose** [REQUIRED]
Calculates backward and forward baking timelines from online recipes and visualizes when active steps are required.

**Primary Language** [REQUIRED]
German

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 | ✅ Ready | `store-assets/screenshot-1.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 | ✅ Ready | `store-assets/screenshot-2.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ✅ Ready | `store-assets/promo-440x280.png` |

### Screenshot Notes
- Screenshot 1: RezeptZeit side panel open next to `marcelpaa.com/rezepte/alltags-baguette/` showing Sunday 09:00 target time, green status banner, horizontal mini-map overview, and color-coded timeline.
- Screenshot 2: Expanded step editor showing editable min/max durations and type selector (`Aktiv` / `Ruhezeit` / `Kühlschrank` / `Backen`).

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `sidePanel` | permissions | Displays the interactive baking timeline side-by-side next to the recipe page without covering the instructions. |
| `tabs` | permissions | Reads the active tab's URL to detect `marcelpaa.com` or check whether the user has already granted access to another recipe site. |
| `scripting` | permissions | Reads recipe title, structured metadata, and instruction text on demand after the user grants permission for a specific website. |
| `storage` | permissions | Stores saved recipes, edited step durations, last selected target time, and scheduled local reminder metadata on the user's device. |
| `alarms` | permissions | Schedules local reminder timers for upcoming active baking steps when the user clicks "Erinnerungen setzen". |
| `notifications` | permissions | Shows desktop notifications when a scheduled active baking step starts. |
| `https://*.marcelpaa.com/*` | host_permissions | Enables automatic recipe timeline extraction on Marcel Paa recipe pages without an extra permission prompt. |
| `https://*.streusel.ch/*` | host_permissions | Enables automatic recipe timeline extraction on Streusel.ch recipe pages without an extra permission prompt. |
| `https://*.brooot.de/*` | host_permissions | Enables automatic recipe timeline extraction on brooot.de recipe pages without an extra permission prompt. |
| `https://*.ploetzblog.de/*` | host_permissions | Enables automatic recipe timeline extraction on Plötzblog recipe pages without an extra permission prompt. |
| `https://*.homebaking.at/*` | host_permissions | Enables automatic recipe timeline extraction on Homebaking.at recipe pages without an extra permission prompt. |
| `https://*.theperfectloaf.com/*` | host_permissions | Enables automatic recipe timeline extraction on The Perfect Loaf recipe pages without an extra permission prompt. |
| `https://*/*`, `http://*/*` | optional_host_permissions | Allows users to opt in per website to parse recipes on other cooking and baking sites; never requested or used without explicit user click. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

All recipe parsing, timeline calculation, saved recipes, and reminders stay exclusively on the user's device. Nothing is transmitted to external servers.

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://github.com/buesche/RezeptZeit/blob/main/PRIVACY.md

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Item ID**
`hagaanijioiijcgellmdkaealegjkhjl`

**Publisher Name** [REQUIRED]
Fabian (`buesche`)

**Contact Email** [REQUIRED]
Verified in Chrome Web Store Developer Dashboard Settings

**Support URL / Email** [RECOMMENDED]
https://github.com/buesche/RezeptZeit/issues

**Homepage URL** [RECOMMENDED]
https://github.com/buesche/RezeptZeit

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.1.0 | 2026-12-26 | Added built-in support & dedicated parsers for ploetzblog.de, homebaking.at, and theperfectloaf.com; includes 150-recipe live audit fixes (H:MM durations, fridge/rest vs bake priority, 25m default fix, storage filtering). | Ready to submit |
| 1.0.0 | 2026-12-26 | Initial submission with marcelpaa.com, streusel.ch & brooot.de parsers, universal JSON-LD/DOM fallback, in-page Shadow-DOM button, scrollable Zeit-Rad, process-guided minimalist light UI, day/night & 00:00 dividers, 12–24h dual start window, per-step range choice, .ics export, local reminders, and 60-recipe audit fixes (26/30 marcelpaa, 28/30 streusel clean; 13/13 tests passing). | Submitted / In Review |

## Review Notes

### Known Issues / Limitations
- Recipe text parsing is heuristic for free-text blogs; users can manually adjust any step duration or category directly in the timeline.
- Run `python scripts/build_release_zip.py` to generate `dist/rezeptzeit-v1.0.0.zip` (excludes `.git/`, `scripts/`, `tests/`, `CHROMEWEBSTORE.md`, `PRIVACY.md`, `README.md`, and `LICENSE`).
