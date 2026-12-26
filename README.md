# RezeptZeit – Back- & Rezept-Zeitplaner

Eine kostenlose Open-Source **Chrome-Erweiterung** (Manifest V3), die Brot- und Backrezepte von deiner gewünschten **Fertigzeit** (z. B. *Sonntag 09:00*) **rückwärts berechnet** und dir visuell auf einer Zeitleiste zeigt, **wann du aktiv etwas tun musst** und ob die Zeit noch reicht.

Optimiert für **[marcelpaa.com](https://www.marcelpaa.com/)**, **[streusel.ch](https://streusel.ch/)** und **[brooot.de](https://www.brooot.de/)**, sowie erweiterbar auf **alle anderen Rezept-Webseiten** (via `schema.org/Recipe` JSON-LD & DOM-Erkennung).

## Features

- **Rückwärts- & Vorwärtsplanung:** Gib deine Zielzeit (z. B. *So 09:00*) ein und sieh sofort, wann du beginnen musst – oder starte *Jetzt* und sieh, wann das Brot fertig ist.
- **Ampel-Status („Habe ich genug Zeit?“):** Grün (passt), Gelb (knapp – bald starten), Rot (zu spät + Ein-Klick-Option auf *frühestmöglich* oder *kürzeste Gärzeiten*).
- **Zeitspannen-Umschalter:** Für Angaben wie `12–16 Std.` oder `40–50 Min.` per Klick zwischen **Kurz**, **Mittel** und **Max** wechseln.
- **Visuelle Zeitleiste + Gesamtübersicht:** Kompakte Balken-Übersicht mit roter **JETZT**-Markierung und farblich getrennten Phasen:
  - 👐 **Aktiv** (Mischen, Dehnen & Falten, Formen, Einschneiden)
  - ⏳ **Ruhezeit** (Stockgare, Stückgare)
  - ❄️ **Kühlschrank** (kalte Führung / Übernachtgare)
  - 🔥 **Backen**
- **Nacht-Warnung:** Zeigt ein 🌙-Symbol, falls ein aktiver Schritt zwischen 22:30 und 06:30 Uhr liegen würde.
- **Voll editierbar:** Jeder Schritt lässt sich anklicken, um Titel, Dauer (Min/Max), Typ oder Notiz anzupassen, zu verschieben oder neue Schritte hinzuzufügen.
- **Export & Erinnerungen:**
  - Browser-Erinnerungen (`chrome.alarms` + Benachrichtigungen)
  - `.ics`-Kalenderexport für Google Calendar, Apple Kalender & Outlook
  - Kopierbare Text-Zusammenfassung
- **100 % lokal & privat:** Keine Server, kein Tracking, keine Werbung.

## Installation (Entwicklermodus)

Dieses Projekt benötigt **keinen Build-Schritt** (reines HTML/CSS/JS mit ES Modules):

1. Repository klonen oder herunterladen.
2. In Chrome `chrome://extensions` öffnen.
3. Oben rechts **Entwicklermodus** aktivieren.
4. Auf **Entpackte Erweiterung laden** klicken und diesen Projektordner auswählen.
5. Ein Rezept auf `marcelpaa.com` öffnen (z. B. [Alltags-Baguette](https://www.marcelpaa.com/rezepte/alltags-baguette/)) und auf das **RezeptZeit**-Symbol klicken.

## Tests ausführen

Voraussetzung: Node.js 20+ (nutzt den eingebauten Test-Runner, keine externen Abhängigkeiten):

```bash
node --test tests/core.test.mjs
```

## Release-ZIP für Chrome Web Store erstellen

```bash
python scripts/build_release_zip.py
```

Erstellt `dist/rezeptzeit-v<version>.zip` nur mit den benötigten Laufzeitdateien (`manifest.json`, `service-worker.js`, `icons/`, `src/`).

## Architektur

- `manifest.json` – Manifest V3 (Side Panel, `host_permissions` nur für `marcelpaa.com`, `optional_host_permissions` für beliebige andere Rezeptseiten auf Anfrage)
- `service-worker.js` – Öffnet das Side Panel und steuert Erinnerungen
- `src/core/` – Reine, testbare Logik (`duration-parser.js`, `timeline-engine.js`, `ics-exporter.js`, `sample-recipes.js`)
- `src/parsers/` – Modulare Rezept-Parser (`marcelpaa.js`, `jsonld.js`, `generic-dom.js`, `index.js`)
- `src/content/content-script.js` – Liest Rezeptdaten lokal aus dem aktiven Tab aus
- `src/sidepanel/` – UI im Chrome Side Panel (Light & Dark Mode)

## Neue Rezept-Website hinzufügen

Erstelle einfach eine neue Datei unter `src/parsers/<site>.js`, die einen `snapshot` (`{ url, title, jsonLd, sections }`) entgegennimmt, und registriere sie in `src/parsers/index.js`.

## Lizenz

MIT – frei nutzbar, änderbar und veröffentlichbar.
