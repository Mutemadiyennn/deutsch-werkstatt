#!/usr/bin/env python3
"""
K-128 — eşleştirmede uzun cevap kartları (sahte ünite `#/kitap/ornek/9/A`: sağ tarafı tam cevap cümlesi olan eşleştirme).
Ölçer, 430×932 ve 375×667'de, açık ve koyu temada:
  1. adım eşleştirme, sağda 6 kart; sağ küme tek sütun (bütün kartlar aynı sol kenarda, kart genişliği kümenin genişliğinde);
  2. kartların yazısı sol öğelerle aynı punto (sol çip ile sağ kart font-size eşit);
  3. kesilen yazı 0 (her kartta scrollWidth <= clientWidth) ve kartlar üst üste binmez (ardışık kartların kutusu kesişmez);
  4. kart yazısı Almanca olduğu için düğmenin `lang` değeri `de`;
  5. doğru karta dokununca eşleşme ilerler; gövde ve sayfa yatay taşmıyor; konsol hatası 0.
  python3 v2_kitap_k128.py [--out /tmp/k128] [--browser webkit --device "iPhone 15 Pro Max"]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard

PORT = int(os.environ.get("PORT", "4299"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
HATA = []

def ac(pg):
    pg.evaluate("() => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '0'); }")
    pg.goto(BASE + "#/kitap/ornek/9/A")
    pg.wait_for_selector("[data-test=kitap-adim]", state="attached", timeout=20000)
    pg.wait_for_selector(".kt-esle-sag-kume .opt[data-sag]", timeout=10000); pg.wait_for_timeout(300)

OLCU = """() => {
  const k = document.querySelector('.kt-esle-sag-kume'), g = document.querySelector('.kt-govde');
  const kartlar = [...k.querySelectorAll('.opt[data-sag]')], sol = document.querySelector('[data-sol]');
  const kb = k.getBoundingClientRect(), r = kartlar.map((o) => o.getBoundingClientRect());
  let bin = 0; for (let i = 1; i < r.length; i++) if (r[i].top < r[i - 1].bottom - 0.5 && r[i].left < r[i - 1].right - 0.5) bin++;
  return { tur: document.querySelector('[data-test=kitap-adim]').dataset.tur, n: kartlar.length, tek: k.classList.contains('kt-esle-sag-uzun'),
    soller: new Set(r.map((x) => Math.round(x.left))).size, genis: Math.min(...r.map((x) => x.width)) / (kb.width - parseFloat(getComputedStyle(k).paddingLeft) - parseFloat(getComputedStyle(k).paddingRight)),
    kesik: kartlar.filter((o) => o.scrollWidth > o.clientWidth + 1 || [...o.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1)).length,
    bin, langlar: [...new Set(kartlar.map((o) => o.lang))].join(','),
    pxSag: parseFloat(getComputedStyle(kartlar[0]).fontSize), pxSol: sol ? parseFloat(getComputedStyle(sol).fontSize) : 0,
    gyatay: g ? g.scrollWidth - g.clientWidth : 0, syatay: document.documentElement.scrollWidth - innerWidth };
}"""

with sync_playwright() as p:
    serve(PORT)
    for sema in ("light", "dark"):
        for (w, h) in ((430, 932), (375, 667)):
            ad = f"{'acik' if sema == 'light' else 'koyu'} {w}×{h}"
            b, ctx = launch(p, color_scheme=sema, viewport={"width": w, "height": h})
            pg = new_page(ctx); login_onboard(pg, PORT)
            pg.wait_for_timeout(1500)  # kurulumun son kaydı yazılsın
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            ac(pg)
            o = pg.evaluate(OLCU)
            check(o["tur"] == "esle" and o["n"] == 6, f"{ad} 1: eşleştirme adımı, sağda 6 kart ({o['tur']}, {o['n']})")
            check(o["tek"] and o["soller"] == 1 and o["genis"] > 0.95, f"{ad} 1: sağ küme tek sütun (sol kenar {o['soller']}, genişlik oranı {o['genis']:.2f})")
            check(abs(o["pxSag"] - o["pxSol"]) < 0.5, f"{ad} 2: sağ kart sol öğeyle aynı punto ({o['pxSag']} = {o['pxSol']} px)")
            check(o["kesik"] == 0 and o["bin"] == 0, f"{ad} 3: kesilen yazı 0 ({o['kesik']}), üst üste binen kart 0 ({o['bin']})")
            check(o["langlar"] == "de", f"{ad} 4: Almanca kartların dili de ({o['langlar']})")
            check(o["gyatay"] <= 1 and o["syatay"] <= 1, f"{ad} 5: yatay taşma yok (gövde {o['gyatay']}, sayfa {o['syatay']})")
            if OUT:
                os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k128-{'acik' if sema == 'light' else 'koyu'}-{w}x{h}.png"))
            once = pg.locator(".kt-esle-sag-kume .opt.dogru").count()
            kart = pg.locator(".kt-esle-sag-kume .opt[data-sag='0']")
            kart.scroll_into_view_if_needed(); kart.click(); pg.wait_for_timeout(300)
            check(pg.locator(".kt-esle-sag-kume .opt.dogru").count() == once + 1, f"{ad} 5: doğru karta dokununca eşleşme ilerledi")
            ctx.close(); b.close()
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
finish()
