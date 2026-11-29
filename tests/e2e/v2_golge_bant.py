"""
Gölge adımı geri bildirimi sabit alt çubuğun altında kalmaz (PM acil paketi, gerçek telefon; inceleme #333 P1-4).
2. günün ilk sesinin ikinci turunda (dikte → gölge) gölge cümlesi sahte tanımayla doğru söylenir; "Çok iyi." bandının alt kenarı
eylem çubuğunun üst kenarının üstünde olmalı (getBoundingClientRect). iPhone 15 ve 15 Pro Max ölçüsü, açık + koyu.
  python3 tests/e2e/v2_golge_bant.py [--browser webkit] [--shots DIR] [--gun 2 --ses 0]  (gerçek içerik: E2E_DIST=web/dist-e2e-gercek --gun 1 --ses 1)
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, content_file, arg

PORT = 4251
SR = """(() => { window.webkitSpeechRecognition = function () { const r = this; r.start = () => { setTimeout(() => { r.onresult && r.onresult({ results: [[{ transcript: window.__srMetin || 'Guten Tag' }]] }); r.onend && r.onend(); }, 80); };
  r.stop = () => {}; r.abort = () => {}; }; window.SpeechRecognition = window.webkitSpeechRecognition; })()"""

GUN = int(arg("--gun") or 2); SES = int(arg("--ses") or 0)

def golgeye_git(pg, base, ses):
    pg.goto(base + f"#/m1/{GUN}/{ses}/2"); pg.wait_for_selector("[data-test=medya]", timeout=20000)
    for _ in range(30):
        pg.wait_for_timeout(250)
        if pg.get_attribute("[data-test=medya]", "data-adim") == "golge": return True
        if pg.locator("[data-right='1']").count(): pg.locator("[data-right='1']").first.click()
        elif pg.locator("[data-test=answer]").count():
            cv = pg.locator("[data-cevap]").first.get_attribute("data-cevap"); pg.locator("[data-test=answer]").first.fill(cv or "x"); pg.locator("[data-test=submit]").first.click()
        elif pg.locator("[data-test=banka]").count():
            pg.locator("[data-test=banka]").first.click(); pg.click("[data-test=submit]")
        pg.wait_for_timeout(250)
        if pg.locator("[data-test=next]").count(): pg.locator("[data-test=next]").first.click()
    return False

def main():
    idx = content_file("index.json"); ses = content_file(idx["files"]["m1"][str(GUN)])["sesler"][SES]["id"]
    serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        # kabuktaki güvenli alanlar (durum çubuğu 59 px, ev çubuğu 34 px) zorlanır: telefondaki kesik bant web ölçüsünde çıkmıyordu
        GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.documentElement.style; s.setProperty('--safe-top', '59px'); s.setProperty('--safe-bottom', '34px'); })"
        for cad, vp in {"iphone15": {"width": 393, "height": 852}, "promax": {"width": 430, "height": 932}}.items():
            for sema in ("light", "dark"):
                b, ctx = launch(p, color_scheme=sema, viewport=vp); ctx.add_init_script(SR); ctx.add_init_script(GUVENLI); pg = new_page(ctx)
                login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
                check(golgeye_git(pg, base, ses), f"{cad} {sema}: gölge adımına varıldı")
                pg.evaluate("(m) => { window.__srMetin = m; }", pg.locator("[data-test=adim-golge] .de-lg").inner_text())
                pg.locator(".actionbar button").first.click(); pg.wait_for_timeout(400)
                if pg.locator("text=Tamam, izin ver").count(): pg.click("text=Tamam, izin ver"); pg.wait_for_timeout(300); pg.locator(".actionbar button").first.click()
                pg.wait_for_selector("[data-test=adim-golge] [data-test=feedback]", timeout=5000); pg.wait_for_timeout(900)
                r = pg.evaluate("""() => { const f = document.querySelector('[data-test=adim-golge] [data-test=feedback]').getBoundingClientRect();
                  const a = document.querySelector('.actionbar').getBoundingClientRect(); return { fb: Math.round(f.bottom), bar: Math.round(a.top), ust: Math.round(f.top) }; }""")
                check(r["fb"] <= r["bar"] and r["ust"] >= 0, f"{cad} {sema}: geri bildirim bandı çubuğun üstünde ve görünür ({r})")
                shot(pg, f"golge-bant-{cad}-{sema}", full=False)
                b.close()
    finish()

if __name__ == "__main__":
    main()
