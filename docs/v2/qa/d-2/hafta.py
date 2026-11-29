"""D-2b: hafta sonu testi (35/42/49. gün = 5/6/7. hafta). Günler 1..N ogrenci_devam.tohumla ile bitmiş; Bugün ve Yol'da test girişi,
#/hafta/<H> açılıyor mu, maddeler doğru cevapla bitiyor mu (doğru cevap reddi), sonuç kartı.  python3 hafta.py --gun 35 --port 4690 --out DIR"""
import sys, os, json, re
E2E = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "..", "tests", "e2e"))
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", "/opt/pw-browsers")
sys.argv += ["--browser", "chromium", "--device", "iPhone 15"]
sys.path.insert(0, E2E); os.chdir(E2E)
import common
from common import serve, launch, new_page
from ogrenci_devam import tohumla
from playwright.sync_api import sync_playwright
def arg(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
G = int(arg("--gun")); H = (G - 1) // 7 + 1; PORT = int(arg("--port", 4690)); OUT = arg("--out", f"/tmp/d2b/h{G}"); os.makedirs(OUT, exist_ok=True)
R = {"gun": G, "hafta": H, "maddeler": [], "red": []}
def sot(pg, ad): pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, ad + ".png"))
srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
with sync_playwright() as p:
    b, ctx = launch(p)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-akis-gunler', '\"hepsi\"'); sessionStorage.setItem('e2e-gun-kilidi', 'acik'); } catch (e) {}")
    pg = new_page(ctx); common.login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
    tohumla(pg, G + 1, 0)
    pg.goto(base + "#/learn"); pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=bugun-yol]", timeout=15000); pg.wait_for_timeout(1500)
    R["bugun_test_baglanti"] = pg.evaluate("() => [...document.querySelectorAll('main a[href*=\"#/hafta/\"]')].map(a => [a.getAttribute('href'), a.innerText.slice(0,60)])")
    R["bugun_basla"] = pg.get_attribute("[data-test=m1-devam]", "href") if pg.locator("[data-test=m1-devam]").count() else None
    sot(pg, "bugun")
    pg.click("[data-tab=yol]"); pg.wait_for_timeout(1500)
    sel = f"[data-test=hafta-testi-{H}]"
    R["yol_test_dugmesi"] = pg.locator(sel).count()
    if R["yol_test_dugmesi"]: pg.locator(sel).first.scroll_into_view_if_needed(); sot(pg, "yol"); pg.locator(sel).first.click()
    else: sot(pg, "yol-test-yok"); pg.goto(base + f"#/hafta/{H}")
    pg.wait_for_selector("[data-test=hafta-testi], [data-test=gun-kilitli], [data-test=hafta-testi-sonuc]", timeout=15000)
    sot(pg, "test-ilk")
    for i in range(80):
        if pg.locator("[data-test=hafta-testi-sonuc]").count(): break
        pg.wait_for_timeout(250)
        q = pg.get_attribute("[data-test=hafta-testi]", "data-q")
        kap = "[data-test=hafta-testi]"
        dr = pg.locator(f"{kap} [data-test^=drill-]").first
        k = (dr.get_attribute("data-test") or "").replace("drill-", ""); cev = dr.get_attribute("data-cevap") or ""
        soru = pg.inner_text(f"{kap} [data-test^=drill-]")[:120].replace("\n", " | ")
        if pg.locator(f"{kap} button.opt[data-right]").count(): pg.locator(f"{kap} button.opt[data-right]").first.click()
        elif k == "order":
            norm = lambda x: re.sub(r"[.,!?;:]", "", x).lower().strip()
            rest = norm(cev); secilen = 0
            for _ in range(30):
                c = pg.locator(f"{kap} button.wchip[data-chip]:not([disabled])"); best = None
                for j in range(c.count()):
                    t = norm(c.nth(j).get_attribute("data-chip") or "")
                    if t and (rest == t or rest.startswith(t + " ")) and (best is None or len(t) > best[1]): best = (j, len(t))
                if best is None: break
                c.nth(best[0]).click(); secilen += 1; rest = rest[best[1]:].strip()
                if not rest: break
            if not secilen: pg.locator(f"{kap} button.wchip[data-chip]:not([disabled])").first.click(); R.setdefault("betik", []).append(f"q{q} sıralama eşleşmedi: {cev}")
            pg.locator(f"{kap} [data-test=submit]").first.click()
        elif pg.locator(f"{kap} [data-test=answer]").count():
            if pg.locator(f"{kap} [data-test=akis-yazarak], {kap} [data-test=yazarak]").count(): pg.locator(f"{kap} [data-test=akis-yazarak], {kap} [data-test=yazarak]").first.click()
            pg.locator(f"{kap} [data-test=answer]").first.fill(cev.replace("{name}", "Ayşe").replace("{yas}", "35").replace("{ulke}", "der Türkei").replace("{sehir}", "Landshut").replace("{meslek}", "Koch").replace("{diller}", "Türkisch").replace("{hobi}", "Fußball").replace("{aile}", "verheiratet")); pg.locator(f"{kap} [data-test=submit]").first.click()
        else:
            bt = pg.locator(f"{kap} .btn.primary:not([disabled])").first
            if bt.count(): bt.click()
        pg.wait_for_selector(f"{kap} [data-test=next], [data-test=hafta-testi-sonuc]", timeout=6000)
        fb = pg.inner_text(f"{kap} .actionbar")[:160].replace("\n", " | ") if pg.locator(f"{kap} .actionbar").count() else ""
        ok = "Doğru" in fb or pg.locator(f"{kap} .feedback.ok, {kap} [data-test=feedback].ok").count() > 0
        R["maddeler"].append({"q": q, "tur": k, "soru": soru, "cevap": cev, "ok": ok, "geri": fb})
        if not ok: R["red"].append(R["maddeler"][-1]); sot(pg, f"red-{q}")
        if pg.locator(f"{kap} [data-test=next]").count(): pg.locator(f"{kap} [data-test=next]").first.click()
    R["sonuc"] = pg.inner_text("[data-test=hafta-testi-sonuc]")[:400] if pg.locator("[data-test=hafta-testi-sonuc]").count() else None
    sot(pg, "sonuc")
    R["sayfa_hatasi"] = common.ERR
    b.close()
srv.shutdown()
json.dump(R, open(os.path.join(OUT, "sonuc.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in R.items() if k != "maddeler"}, ensure_ascii=False, indent=1)[:2500]); print("madde:", len(R["maddeler"]), "red:", len(R["red"]))
