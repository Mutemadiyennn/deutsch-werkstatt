#!/usr/bin/env python3
"""
K-13 md. 5 — "Bu adımda hata var" uçtan uca: kitap adımında üst sıradaki adım menüsü (44 px) açılır, kısa not yazılır,
tek dokunuşla kaydedilir; sayfa yenilenince menü işaretli görünür; Ben'deki yedek bölümünde sayaç 1. Açık ve koyu tema,
konsol hatası 0. Sahte ünite (`#/kitap/ornek/...`), yapay zekâ yok.
  python v2_kitap_hata.py [--browser webkit --device "iPhone 15"]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard

PORT = int(os.environ.get("PORT", "4271"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)

def kos(p, tema):
    b, ctx = launch(p, color_scheme=tema, viewport={"width": 430, "height": 932})
    hatalar = []
    pg = new_page(ctx)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" else None)
    login_onboard(pg, PORT)
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-yolu', '1')")
    pg.goto(BASE + "#/kitap/ornek/1/A"); pg.wait_for_selector("[data-test=kitap-adim]", timeout=20000)
    adim = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
    m = pg.locator("[data-test=adim-menu]")
    kutu = m.bounding_box()
    check(kutu and kutu["width"] >= 44 and kutu["height"] >= 44, f"{tema}: adım menüsü üst sırada, 44 px ({kutu and round(kutu['width'])})")
    m.click(); pg.wait_for_selector("[data-test=hata-bildir]")
    pg.fill("[data-test=hata-not]", "Cevap anahtarı sayfayla tutmuyor")
    pg.wait_for_timeout(600)
    if OUT: os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k13-hata-{tema}.png"))
    pg.click("[data-test=hata-kaydet]"); pg.wait_for_selector("[data-test=hata-tamam]")
    kayit = pg.evaluate(f"""() => new Promise((r) => {{ const q = indexedDB.open('dw2'); q.onsuccess = () => {{
        try {{ const s = q.result.transaction('meta').objectStore('meta'); const ks = s.getAllKeys(); ks.onerror = () => r(null);
          ks.onsuccess = () => {{
            // K-43: işaret seviyeli anahtarda durur (kitap-hata:<A1|A2>:<adım>); seviyesiz pakette eski biçim (kitap-hata:<adım>)
            const k = ['kitap-hata:A1:{adim}', 'kitap-hata:A2:{adim}', 'kitap-hata:{adim}'].find((x) => ks.result.includes(x));
            if (!k) return r(null);
            const t = s.get(k); t.onsuccess = () => r(t.result ? t.result.value : null); t.onerror = () => r(null); }};
        }} catch (e) {{ r(String(e)); }} }}; q.onerror = () => r(null); }})""")
    check(isinstance(kayit, dict) and kayit.get("not") == "Cevap anahtarı sayfayla tutmuyor" and kayit.get("adim") == adim, f"{tema}: kayıt cihazda (adım, not, tarih) — {kayit}")
    pg.click("[data-test=hata-kaydet]")
    check(pg.locator("[data-test=hata-bildir]").count() == 0, f"{tema}: 'Derse dön' çekmeceyi kapatır")
    pg.reload(); pg.wait_for_selector("[data-test=adim-menu]")
    pg.wait_for_timeout(300)
    check("isaretli" in (pg.get_attribute("[data-test=adim-menu]", "class") or ""), f"{tema}: yenilenince adım işaretli görünür")
    pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=yedek]", timeout=20000)
    pg.wait_for_selector("[data-test=hata-sayaci]", timeout=5000)
    check("1" in pg.inner_text("[data-test=hata-sayaci]"), f"{tema}: Ben'de sayaç 1")
    check(not hatalar, f"{tema}: konsol hatası 0 ({hatalar[:2]})")
    b.close()

with sync_playwright() as p:
    serve(PORT)
    for tema in ("light", "dark"): kos(p, tema)
finish()
