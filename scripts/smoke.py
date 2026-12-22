#!/usr/bin/env python3
"""Program Builder check: plays the game in a real browser. Exits 1 on any failure.

  python3 scripts/smoke.py [--shots DIR] [--quick]

Opens the demo career, visits every tab on a phone and a desktop, runs the game's own QA
checks, sims a full season and opens every tab again. Then starts a 2015 career.
--quick stops after the first tab pass (about 15 seconds) for a wording or style edit."""
import argparse, pathlib, shutil, sys
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser(); ap.add_argument("--shots"); ap.add_argument("--quick", action="store_true")
A = ap.parse_args()
page_url = (pathlib.Path(__file__).resolve().parent.parent / "index.html").as_uri()
shots = pathlib.Path(A.shots) if A.shots else None
if shots: shots.mkdir(parents=True, exist_ok=True)
fails = 0


def report(ok, what, detail=""):
    global fails
    fails += not ok
    print("ok  " if ok else "FAIL", what, detail)


def tabs(pg, errs, label, width):
    names = pg.evaluate("[...new Set([...document.querySelectorAll('nav [data-act=tab],[data-act=tab][data-tab]')].map(b=>b.dataset.tab))]")
    bad = []
    for t in names:
        before = len(errs)
        pg.evaluate("t=>document.querySelector(`[data-act=tab][data-tab=\"${t}\"]`)?.click()", t); pg.wait_for_timeout(180)
        wide = pg.evaluate("document.documentElement.scrollWidth")
        text = pg.inner_text("body")
        if len(errs) > before: bad.append(f"{t}: {errs[-1]}")
        if wide > width + 1: bad.append(f"{t}: scrolls sideways ({wide}px)")
        for junk in ("undefined", "NaN", "[object Object]"):
            if junk in text: bad.append(f"{t}: shows {junk}")
        if shots: pg.screenshot(path=str(shots / f"{label}-{t}.png"), full_page=True)
    report(len(names) > 8 and not bad, f"{label}: {len(names)} tabs open", "; ".join(bad))


with sync_playwright() as p:
    exe = shutil.which("google-chrome") or shutil.which("chromium")
    b = p.chromium.launch(executable_path=exe, args=["--no-sandbox"]) if exe else p.chromium.launch()
    for label, w, h in (("phone", 390, 844), ("desktop", 1280, 900)):
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e, errs=errs: errs.append(str(e).split("\n")[0]))
        pg.on("dialog", lambda d: d.accept())
        pg.goto(page_url); pg.wait_for_timeout(600)
        pg.click("text=PLAY THE DEMO CAREER"); pg.wait_for_timeout(900)
        tabs(pg, errs, label, w)
        if A.quick or label == "phone": pg.close(); continue
        qa = pg.evaluate("Prog.qa(PB.G)")
        report(all(x["ok"] for x in qa), f"game's own QA: {len(qa)} checks", "; ".join(f"{x['t']} ({x['d']})" for x in qa if not x["ok"]))
        week = pg.evaluate("PB.G.week")
        pg.evaluate("document.querySelector('[data-act=tab][data-tab=hub]').click()"); pg.click("[data-act=sim]"); pg.wait_for_timeout(4000)
        report(not errs and pg.evaluate("PB.G.week") > week, "sim to offseason", f"week {week} to {pg.evaluate('PB.G.week')} {errs[:1] or ''}")
        tabs(pg, errs, "after season", w)
        pg.close()
        pg = b.new_page(viewport={"width": w, "height": h}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e).split("\n")[0]))
        pg.goto(page_url); pg.wait_for_timeout(600)
        pg.click("button.chip:text-is('2015')"); pg.wait_for_timeout(400); pg.click("text=TAKE THE JOB >> nth=0"); pg.wait_for_timeout(900)
        report(not errs and pg.evaluate("!!PB.G && PB.G.startYear") not in (False, None), "2015 career starts", f"startYear {pg.evaluate('PB.G && PB.G.startYear')} {errs[:1] or ''}")
        tabs(pg, errs, "2015 career", w)
        pg.close()
    b.close()
print("SMOKE", "FAILED" if fails else "PASSED"); sys.exit(1 if fails else 0)
