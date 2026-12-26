"""Fetch ~100 live recipes across ploetzblog.de, homebaking.at, and theperfectloaf.com
for parser benchmarking."""

import json
import os
import re
import urllib.request
from fetch_audit_recipes import SnapshotParser, fetch

OUT_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "_audit_new_sites.json")


def discover_urls(sitemap_candidates, include_re, exclude_re=None, limit=80):
    for sm in sitemap_candidates:
        try:
            xml = fetch(sm, timeout=15)
        except Exception:
            continue
        sub = re.findall(r"<loc>\s*(https?://[^<]+sitemap[^<]*\.xml)\s*</loc>", xml, re.I)
        urls = []
        if sub:
            for s in sub:
                if any(k in s.lower() for k in ("post", "recipe", "rezept", "wprm", "blog")):
                    try:
                        sxml = fetch(s, timeout=15)
                        urls.extend(re.findall(r"<loc>\s*(https?://[^<]+)\s*</loc>", sxml, re.I))
                    except Exception:
                        pass
            if not urls:
                for s in sub[:4]:
                    try:
                        sxml = fetch(s, timeout=15)
                        urls.extend(re.findall(r"<loc>\s*(https?://[^<]+)\s*</loc>", sxml, re.I))
                    except Exception:
                        pass
        else:
            urls = re.findall(r"<loc>\s*(https?://[^<]+)\s*</loc>", xml, re.I)

        if not urls:
            continue
        urls = list(reversed(urls))
        seen = set()
        out = []
        for u in urls:
            u = u.strip()
            if u in seen:
                continue
            if not re.search(include_re, u, re.I):
                continue
            if exclude_re and re.search(exclude_re, u, re.I):
                continue
            seen.add(u)
            out.append(u)
            if len(out) >= limit:
                break
        if out:
            return out
    return []


def fetch_batch(name, urls, target=34):
    results = []
    for u in urls:
        if len(results) >= target:
            break
        try:
            html = fetch(u, timeout=15)
            p = SnapshotParser()
            p.feed(html)
            snap = p.to_snapshot(u)
            has_recipe_ld = any('"Recipe"' in j or "'Recipe'" in j for j in snap["jsonLd"])
            if has_recipe_ld or len(snap["sections"]) >= 2:
                results.append(snap)
        except Exception as e:
            print(f"[{name}] SKIP {u}: {e}")
    return results


def main():
    pb_urls = discover_urls(
        ["https://www.ploetzblog.de/sitemap.xml", "https://www.ploetzblog.de/sitemap_index.xml"],
        include_re=r"^https://www\.ploetzblog\.de/rezepte/[^/]+/$|^https://www\.ploetzblog\.de/\d{4}/\d{2}/\d{2}/[^/]+/$",
        exclude_re=r"/(kategorie|category|tag|page|shop|kurse|buecher)/",
        limit=70,
    )
    print(f"ploetzblog URLs: {len(pb_urls)}")

    hb_urls = discover_urls(
        ["https://www.homebaking.at/sitemap_index.xml", "https://www.homebaking.at/sitemap.xml", "https://www.homebaking.at/post-sitemap.xml"],
        include_re=r"^https://www\.homebaking\.at/[^/]+/$",
        exclude_re=r"/(category|tag|page|impressum|datenschutz|kontakt|shop|kurse|ueber|lexikon|kategorie)/",
        limit=70,
    )
    print(f"homebaking URLs: {len(hb_urls)}")

    tpl_urls = discover_urls(
        ["https://www.theperfectloaf.com/sitemap_index.xml", "https://www.theperfectloaf.com/sitemap.xml"],
        include_re=r"^https://www\.theperfectloaf\.com/[^/]+/$",
        exclude_re=r"/(category|tag|page|about|contact|privacy|shop|guides|courses|book|recipes|newsletter|tools|start-here)/",
        limit=70,
    )
    print(f"theperfectloaf URLs: {len(tpl_urls)}")

    data = {
        "ploetzblog": fetch_batch("ploetzblog", pb_urls, target=34),
        "homebaking": fetch_batch("homebaking", hb_urls, target=34),
        "theperfectloaf": fetch_batch("theperfectloaf", tpl_urls, target=34),
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)
    print(
        f"Saved {len(data['ploetzblog'])} ploetzblog + {len(data['homebaking'])} homebaking + {len(data['theperfectloaf'])} theperfectloaf snapshots"
    )


if __name__ == "__main__":
    main()
