"""
Yarıda bırakılan ses durağı tik almaz (PM P0-1, gerçek telefon; inceleme #333 P1-5). 1. günün akışı: ilk ses tam bitirilir, ikinci ses
(sesli mesaj) iki adım çözülüp X ile bırakılır → Bugün'de ikinci sesin düğümü "bitti" değil, akışta tamam değil, BAŞLA onda.
Ayrıca eski cihaz kaydı: aynı sesin eksiz bitiş anahtarı (Köy'den, önceki bir gün) varken bugünkü tur yarımsa yine tik yok.
  python3 tests/e2e/v2_yarim_ses.py [--browser webkit]
"""
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish

PORT = 4253
ESKI = """async (k) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: k, value: { b: 0, s: 0, k: 0, dogru: 1, toplam: 1, bitti: true, ilkBitti: true } }); t.oncomplete = ok; }); d.close(); }"""

def medya(pg, n):
    for _ in range(n):
        pg.wait_for_timeout(350)
        if pg.locator("[data-test=medya-bitti]").count(): return "bitti"
        if pg.get_attribute("[data-test=medya]", "data-adim") == "dinle":
            if pg.locator("text=Sorulara geç").count(): pg.locator("text=Sorulara geç").first.click()
            continue
        if pg.locator("[data-right='1']").count(): pg.locator("[data-right='1']").first.click()
        elif pg.locator("[role=group] button.opt").count(): pg.locator("[role=group] button.opt").first.click()
        pg.wait_for_timeout(250)
        if pg.locator("[data-test=next]").count(): pg.locator("[data-test=next]").first.click()
    return pg.get_attribute("[data-test=medya]", "data-adim")

def dugum(pg, base, sira):
    pg.goto(base + "#/today"); pg.wait_for_selector("[data-test=adim]"); pg.wait_for_timeout(800)
    return pg.evaluate("(i) => { const e = [...document.querySelectorAll('[data-test=adim][data-tur=medya][data-alt=ses]')][i]; return e && { id: e.dataset.id, bitti: e.dataset.bitti, tamam: e.dataset.akisTamam, durum: e.dataset.durum }; }", sira)

def main():
    serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for eski in (False, True):
            b, ctx = launch(p); pg = new_page(ctx)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            ikinci = dugum(pg, base, 1)
            if eski: pg.evaluate(ESKI, f"m1:medya:{ikinci['id']}")
            pg.goto(base + "#/akis/1"); pg.wait_for_selector("[data-test=akis-durak-basla]", timeout=20000)
            pg.click("[data-test=akis-durak-basla]"); pg.wait_for_selector("[data-test=medya]", timeout=20000)
            check(medya(pg, 40) == "bitti", f"{'eski kayıt: ' if eski else ''}ilk ses sonuna kadar")
            pg.click("[data-test=medya-sonraki]"); pg.wait_for_selector("[data-test=akis-durak-basla]", timeout=20000)
            pg.click("[data-test=akis-durak-basla]"); pg.wait_for_selector("[data-test=medya]", timeout=20000)
            medya(pg, 3); pg.click("[data-test=kapat], [data-test=geri]"); pg.wait_for_timeout(800)
            ilk, ik = dugum(pg, base, 0), dugum(pg, base, 1)
            check(ilk["bitti"] == "1", f"{'eski kayıt: ' if eski else ''}bitirilen ilk ses ✓ ({ilk})")
            check(ik["bitti"] == "0" and ik["tamam"] == "0" and ik["durum"] == "simdi", f"{'eski kayıt: ' if eski else ''}yarıda bırakılan ikinci ses tiksiz, BAŞLA onda ({ik})")
            b.close()
    finish()

if __name__ == "__main__":
    main()
