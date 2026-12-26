"""Generate Chrome Web Store screenshots (1280x800) and small promo tile (440x280) using headless Chrome."""

import os
import struct
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "store-assets")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def png_size(path):
    with open(path, "rb") as f:
        header = f.read(24)
    return struct.unpack(">II", header[16:24])


def render_html(html_path, out_png, width, height):
    url = "file:///" + html_path.replace("\\", "/")
    cmd = [
        CHROME,
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--hide-scrollbars",
        f"--window-size={width},{height}",
        f"--screenshot={out_png}",
        url,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    w, h = png_size(out_png)
    print(f"Created {os.path.relpath(out_png, ROOT)} ({w}x{h})")


SVG_CLOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c24f22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'
SVG_HAND = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>'
SVG_REST = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.17L12 12l-5 5.83V22"/><path d="M7 2v4.17L12 12l5-5.83V2"/></svg>'
SVG_FRIDGE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/></svg>'
SVG_BAKE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>'
SVG_MOON = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'


def screenshot_1_html():
    css_url = "file:///" + os.path.join(ROOT, "src", "sidepanel", "sidepanel.css").replace("\\", "/")
    return f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8"><link rel="stylesheet" href="{css_url}">
<style>
  html, body {{ margin: 0; width: 1280px; height: 800px; overflow: hidden; background: #efefec; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }}
  .frame {{ display: grid; grid-template-columns: 1fr 410px; width: 1280px; height: 800px; }}
  .browser {{ background: #ffffff; border-right: 1px solid #dcdcd8; padding: 28px 54px; display: flex; flex-direction: column; }}
  .urlbar {{ display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 8px; background: #f3f3f1; color: #5f5f66; font-size: 13px; margin-bottom: 36px; }}
  .url-dot {{ width: 9px; height: 9px; border-radius: 50%; background: #d4d4d0; }}
  .kicker {{ font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: #c24f22; margin-bottom: 8px; }}
  .page-h1 {{ font-size: 38px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 14px; color: #18181b; }}
  .injected-btn {{ display: inline-flex; align-items: center; gap: 7px; padding: 8px 13px; border: 1px solid #d4d4d0; border-radius: 6px; background: #fff; color: #18181b; font-size: 13px; font-weight: 500; width: fit-content; margin-bottom: 24px; }}
  .lead {{ font-size: 16px; line-height: 1.55; color: #52525b; max-width: 600px; margin: 0 0 28px; }}
  .recipe-box {{ border-top: 1px solid #e5e5e3; padding-top: 22px; display: grid; grid-template-columns: 1fr 1.2fr; gap: 36px; }}
  .recipe-box h3 {{ font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #71717a; margin: 0 0 12px; }}
  .recipe-box ul, .recipe-box ol {{ margin: 0; padding-left: 18px; color: #27272a; font-size: 14px; line-height: 1.7; }}
  .panel-wrap {{ background: #fafafa; padding: 14px 18px; overflow: hidden; }}
</style></head>
<body>
<div class="frame">
  <div class="browser">
    <div class="urlbar">
      <span class="url-dot"></span><span class="url-dot"></span><span class="url-dot"></span>
      <span style="margin-left:8px;">marcelpaa.com/rezepte/alltags-baguette/</span>
    </div>
    <div class="kicker">Rezeptseite · Beispiel</div>
    <h1 class="page-h1">Alltags-Baguette (No-Knead)</h1>
    <div class="injected-btn">{SVG_CLOCK}<span>Zeitplan berechnen</span></div>
    <p class="lead">Einfaches Baguette ohne langes Kneten: Zutaten mischen, dreimal dehnen und falten, über Nacht ruhen lassen und knusprig ausbacken.</p>
    <div class="recipe-box">
      <div>
        <h3>Zutaten</h3>
        <ul>
          <li>500 g Weizenmehl (Typ 550)</li>
          <li>350 g kaltes Wasser</li>
          <li>10 g Salz</li>
          <li>2 g Frischhefe</li>
        </ul>
      </div>
      <div>
        <h3>Zubereitung</h3>
        <ol>
          <li>Alle Zutaten von Hand klumpenfrei vermischen.</li>
          <li>3-mal im Abstand von 30 Minuten dehnen und falten.</li>
          <li>12–16 Stunden zugedeckt ruhen lassen.</li>
          <li>Teilen, vorformen und zu Baguettes formen.</li>
          <li>40–50 Minuten zur Stückgare ruhen lassen.</li>
          <li>Bei 250 °C ca. 20–25 Minuten backen.</li>
        </ol>
      </div>
    </div>
  </div>
  <div class="panel-wrap">
    <header class="app-header">
      <div class="brand">
        <span class="brand-title">RezeptZeit</span>
        <span class="brand-subtitle">marcelpaa.com</span>
      </div>
      <div class="header-actions"><span class="icon-btn">↻</span><span class="icon-btn">☆</span></div>
    </header>
    <section class="section">
      <div class="recipe-head">
        <div class="recipe-title-wrap">
          <div class="recipe-title-input">Alltags-Baguette (No-Knead)</div>
          <span class="meta-source">Marcel Paa</span>
        </div>
      </div>
      <div class="segmented"><span class="seg-btn active">Rückwärts</span><span class="seg-btn">Vorwärts</span></div>
      <div class="field-group">
        <span class="field-label">Fertig am</span>
        <div class="datetime-input">27.12.2026, 09:00</div>
      </div>
      <div class="preset-row">
        <span class="text-btn">So 09:00</span><span class="text-btn">Morgen 09:00</span><span class="text-btn">Heute 18:00</span><span class="text-btn">Jetzt starten</span>
      </div>
      <div class="range-row">
        <span class="field-label-inline">Gärzeiten</span>
        <div class="segmented segmented-sm"><span class="seg-btn">Kurz</span><span class="seg-btn active">Mittel</span><span class="seg-btn">Max</span></div>
      </div>
    </section>
    <section class="section status-ok">
      <div class="status-line"><span class="status-dot"></span><span class="status-headline">Passt · Start in 2 Std. 15 Min.</span></div>
      <p class="status-detail">Sa. 13:30 – So. 09:00 Uhr</p>
      <div class="flex-window">
        <div class="flex-option"><span class="flex-option-label">Frühestens (Max)</span><strong>Sa. 11:00 Uhr</strong></div>
        <div class="flex-option"><span class="flex-option-label">Spätestens (Min)</span><strong>Sa. 15:45 Uhr</strong></div>
      </div>
      <div class="stats-row">
        <div class="stat"><span class="stat-label">Gesamt</span><strong>19 Std. 30 Min.</strong></div>
        <div class="stat"><span class="stat-label">Aktiv</span><strong>1 Std. 10 Min.</strong></div>
        <div class="stat"><span class="stat-label">Ruhe</span><strong>18 Std. 20 Min.</strong></div>
        <div class="stat"><span class="stat-label">Aktionen</span><strong>7</strong></div>
      </div>
    </section>
    <section class="section">
      <div class="overview-wrap">
        <div class="overview-days">
          <span class="ov-day-label is-start" style="left:0%;">Sa</span>
          <span class="ov-day-label" style="left:54%;">So 00:00</span>
        </div>
        <div class="overview-track-wrap">
          <div class="overview-track">
            <div class="ov-seg type-active" style="width:3%;"></div>
            <div class="ov-seg type-rest" style="width:12%;"></div>
            <div class="ov-seg type-rest" style="width:72%;"></div>
            <div class="ov-seg type-active" style="width:4%;"></div>
            <div class="ov-seg type-rest" style="width:5%;"></div>
            <div class="ov-seg type-bake" style="width:4%;"></div>
            <div class="ov-night" style="left:46%;width:41%;"></div>
            <div class="ov-midnight" style="left:54%;"></div>
          </div>
          <div class="overview-now-pin" style="left:10%;"></div>
        </div>
      </div>
      <div class="overview-axis">
        <span>Sa. 13:30</span>
        <div class="legend">
          <span><i class="dot dot-active"></i>Aktiv</span>
          <span><i class="dot dot-rest"></i>Ruhe</span>
          <span><i class="dot dot-fridge"></i>Kühl</span>
          <span><i class="dot dot-bake"></i>Backen</span>
          <span><i class="dot dot-night"></i>Nacht</span>
        </div>
        <span>So. 09:00</span>
      </div>
    </section>
    <div class="timeline-list">
      <div class="day-divider">Samstag, 26. Dez.</div>
      <div class="timeline-item is-interactive is-first">
        <div class="tl-time"><span class="tl-start">13:30</span><span class="tl-end">13:45</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-active">{SVG_HAND}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Zutaten mischen</p><span class="step-dur">15 Min.</span></div><div class="step-sub">Aktiv</div></div>
      </div>
      <div class="timeline-item is-night">
        <div class="tl-time"><span class="tl-start">15:30</span><span class="tl-end">07:30</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-fridge">{SVG_FRIDGE}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Lange Teigführung</p><span class="step-dur">12–16 Std.</span></div><div class="step-sub">Ruhezeit <span class="step-night">{SVG_MOON}Nacht</span> <span class="step-range-toggle"><span class="range-link">12 Std.</span><span class="range-link">16 Std.</span></span></div></div>
      </div>
      <div class="day-divider">Sonntag, 27. Dez.<span class="day-divider-tag">Neuer Tag</span></div>
      <div class="timeline-item is-interactive is-last">
        <div class="tl-time"><span class="tl-start">08:35</span><span class="tl-end">09:00</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-bake">{SVG_BAKE}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Backen bei 250 °C</p><span class="step-dur">20–25 Min.</span></div><div class="step-sub">Backen</div></div>
      </div>
    </div>
  </div>
</div>
</body></html>"""


def screenshot_2_html():
    css_url = "file:///" + os.path.join(ROOT, "src", "sidepanel", "sidepanel.css").replace("\\", "/")
    return f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8"><link rel="stylesheet" href="{css_url}">
<style>
  html, body {{ margin: 0; width: 1280px; height: 800px; overflow: hidden; background: #f2f2ef; display: flex; align-items: center; justify-content: center; gap: 64px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }}
  .copy {{ max-width: 440px; }}
  .tag {{ font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #c24f22; margin-bottom: 12px; }}
  .copy h1 {{ font-size: 36px; line-height: 1.12; letter-spacing: -0.025em; margin: 0 0 16px; color: #18181b; }}
  .copy p {{ font-size: 16px; line-height: 1.55; color: #5f5f66; margin: 0 0 22px; }}
  .sites {{ display: flex; flex-wrap: wrap; gap: 8px; }}
  .site-pill {{ padding: 6px 12px; border: 1px solid #d4d4d0; border-radius: 999px; background: #fff; font-size: 13px; font-weight: 500; color: #18181b; }}
  .mock-panel {{ width: 420px; background: #fafafa; border: 1px solid #dcdcd8; border-radius: 12px; padding: 18px 20px; box-shadow: 0 12px 32px rgba(0,0,0,0.06); }}
</style></head>
<body>
  <div class="copy">
    <div class="tag">12–24 Std. Kühlschrank</div>
    <h1>Beide Optionen<br>sofort im Blick.</h1>
    <p>Flexible Gärzeiten werden klar als Startfenster angezeigt – mit direkter Umschaltung zwischen kürzester und längster Ruhezeit.</p>
    <div class="sites">
      <span class="site-pill">marcelpaa.com</span>
      <span class="site-pill">streusel.ch</span>
      <span class="site-pill">brooot.de</span>
      <span class="site-pill">+ JSON-LD</span>
    </div>
  </div>
  <div class="mock-panel">
    <section class="section status-ok">
      <div class="status-line"><span class="status-dot"></span><span class="status-headline">Passt · Startfenster offen</span></div>
      <p class="status-detail">Ziel: Sonntag, 09:00 Uhr</p>
      <div class="flex-window">
        <div class="flex-option active"><span class="flex-option-label">Frühestens (Max · 24 Std.)</span><strong>Fr. 23:00 Uhr</strong></div>
        <div class="flex-option"><span class="flex-option-label">Spätestens (Min · 12 Std.)</span><strong>Sa. 11:00 Uhr</strong></div>
      </div>
    </section>
    <div class="timeline-list">
      <div class="day-divider">Freitag, 25. Dez.</div>
      <div class="timeline-item is-interactive is-first">
        <div class="tl-time"><span class="tl-start">23:00</span><span class="tl-end">23:15</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-active">{SVG_HAND}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Teig mischen &amp; formen</p><span class="step-dur">15 Min.</span></div><div class="step-sub">Aktiv <span class="step-night">{SVG_MOON}Nacht (aktiv)</span></div></div>
      </div>
      <div class="day-divider">Samstag, 26. Dez.<span class="day-divider-tag">Neuer Tag</span></div>
      <div class="timeline-item is-night">
        <div class="tl-time"><span class="tl-start">23:15</span><span class="tl-end">23:15</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-fridge">{SVG_FRIDGE}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Kalte Gare im Kühlschrank</p><span class="step-dur">12–24 Std.</span></div><div class="step-sub">Kühlschrank <span class="step-night">{SVG_MOON}Nacht</span> <span class="step-range-toggle"><span class="range-link">12 Std.</span><span class="range-link active">24 Std.</span></span></div></div>
      </div>
      <div class="day-divider">Sonntag, 27. Dez.<span class="day-divider-tag">Neuer Tag</span></div>
      <div class="timeline-item">
        <div class="tl-time"><span class="tl-start">06:30</span><span class="tl-end">08:15</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-rest">{SVG_REST}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Herausnehmen &amp; Stückgare</p><span class="step-dur">1 Std. 45 Min.</span></div><div class="step-sub">Ruhezeit</div></div>
      </div>
      <div class="timeline-item is-interactive is-last">
        <div class="tl-time"><span class="tl-start">08:15</span><span class="tl-end">09:00</span></div>
        <div class="tl-rail"><div class="tl-line tl-line-top"></div><div class="tl-node type-bake">{SVG_BAKE}</div><div class="tl-line tl-line-bottom"></div></div>
        <div class="step-card"><div class="step-top"><p class="step-title">Backen</p><span class="step-dur">45 Min.</span></div><div class="step-sub">Backen</div></div>
      </div>
    </div>
  </div>
</body></html>"""


def promo_html():
    icon_url = "file:///" + os.path.join(ROOT, "icons", "icon-128.png").replace("\\", "/")
    return f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<style>
  html, body {{ margin: 0; padding: 0; width: 440px; height: 280px; overflow: hidden; background: #fafafa; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; display: flex; flex-direction: column; justify-content: center; box-sizing: border-box; }}
  .promo-inner {{ padding: 0 38px; }}
  .head {{ display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }}
  .head img {{ width: 52px; height: 52px; border-radius: 12px; }}
  .title {{ font-size: 28px; font-weight: 700; letter-spacing: -0.02em; color: #18181b; margin: 0; }}
  .sub {{ font-size: 14px; color: #5f5f66; margin: 0 0 22px; line-height: 1.4; }}
  .bar {{ display: flex; height: 10px; border-radius: 5px; overflow: hidden; background: #ecece9; position: relative; }}
  .s1 {{ width: 8%; background: #c24f22; }}
  .s2 {{ width: 16%; background: #c7ccd4; }}
  .s3 {{ width: 54%; background: #3f6ab3; opacity: 0.78; }}
  .s4 {{ width: 12%; background: #c7ccd4; }}
  .s5 {{ width: 10%; background: #a63420; }}
  .axis {{ display: flex; justify-content: space-between; font-size: 11px; color: #8d8d94; margin-top: 7px; font-variant-numeric: tabular-nums; }}
</style></head>
<body>
  <div class="promo-inner">
  <div class="head"><img src="{icon_url}" alt="RezeptZeit"><h1 class="title">RezeptZeit</h1></div>
  <p class="sub">Rückwärts-Zeitplan für Brot- &amp; Backrezepte.<br>marcelpaa.com · streusel.ch · brooot.de</p>
  <div class="bar"><div class="s1"></div><div class="s2"></div><div class="s3"></div><div class="s4"></div><div class="s5"></div></div>
  <div class="axis"><span>Sa. 13:30</span><span>So. 00:00</span><span>So. 09:00</span></div>
  </div>
</body></html>"""


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        specs = [
            ("screenshot-1.html", screenshot_1_html(), "screenshot-1.png", 1280, 800),
            ("screenshot-2.html", screenshot_2_html(), "screenshot-2.png", 1280, 800),
            ("promo-440x280.html", promo_html(), "promo-440x280.png", 440, 280),
        ]
        for html_name, content, png_name, w, h in specs:
            hp = os.path.join(tmp, html_name)
            with open(hp, "w", encoding="utf-8") as f:
                f.write(content)
            render_html(hp, os.path.join(OUT_DIR, png_name), w, h)


if __name__ == "__main__":
    main()
