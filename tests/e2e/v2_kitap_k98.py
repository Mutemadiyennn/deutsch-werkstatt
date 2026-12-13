#!/usr/bin/env python3
"""
K-98 — çok seçenekli seçim adımında "Kontrol et" hep görünür (sahte ünite `#/kitap/ornek/8/A`: on seçenekli tek seçim adımı).
Ölçer, 430×932 ve 375×667'de, açık ve koyu temada:
  1. adım açıldı, seçenek sayısı 10;
  2. 375×667'de seçenek listesi kendi içinde kayıyor (scrollHeight > clientHeight); 430×932'de ya kayıyor ya da tam sığıp düğmenin üstünde bitiyor;
  3. "Kontrol et" düğmesinin kutusu görünür alanın içinde (üstü ≥ 0, altı ≤ innerHeight), kaydırmadan;
  4. listenin son seçeneğine liste içinde kaydırınca dokunulabilir, düğme yine görünür alanda;
  5. gövde ve sayfa yatay taşmıyor; altıdan çok seçenekte satır sıkı (yazı 17 px, yükseklik ≥ 44 px);
  6. Kontrol et'e basınca sonuç çekmecesi açılır; konsol hatası 0.
  python3 v2_kitap_k98.py [--out /tmp/k98] [--browser webkit --device "iPhone 15 Pro Max"]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard

PORT = int(os.environ.get("PORT", "4298"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
HATA = []

def ac(pg):
    pg.evaluate("() => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', '0'); }")
    pg.goto(BASE + "#/kitap/ornek/8/A")
    pg.wait_for_selector("[data-test=kitap-adim]", state="attached", timeout=20000)
    pg.wait_for_selector(".kt-secenek .opt[data-secenek]", timeout=10000); pg.wait_for_timeout(300)

OLCU = """() => {
  const l = document.querySelector('.kt-secenek'), k = document.querySelector('[data-test=kontrol]'), g = document.querySelector('.kt-govde');
  const opts = [...l.querySelectorAll('.opt[data-secenek]')], kb = k ? k.getBoundingClientRect() : null, o0 = opts[0];
  return { tur: document.querySelector('[data-test=kitap-adim]').dataset.tur, n: opts.length,
    lsh: l.scrollHeight, lch: l.clientHeight, ih: innerHeight, iw: innerWidth,
    kust: kb ? kb.top : -1, kalt: kb ? kb.bottom : 1e9, kgor: !!kb && kb.height > 0,
    gyatay: g ? g.scrollWidth - g.clientWidth : 0, syatay: document.documentElement.scrollWidth - innerWidth,
    px: o0 ? parseFloat(getComputedStyle(o0).fontSize) : 0, minh: Math.min(...opts.map((o) => o.getBoundingClientRect().height)), sonalt: opts.length ? opts[opts.length - 1].getBoundingClientRect().bottom : 1e9 };
}"""

with sync_playwright() as p:
    serve(PORT)
    for sema in ("light", "dark"):
        for (w, h) in ((430, 932), (375, 667)):
            ad = f"{'acik' if sema == 'light' else 'koyu'} {w}×{h}"
            b, ctx = launch(p, color_scheme=sema, viewport={"width": w, "height": h})
            pg = new_page(ctx); login_onboard(pg, PORT)
            pg.wait_for_timeout(1500)  # kurulumun son kaydı yazılsın (hemen gidilirse kurulum yeniden açılır)
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            ac(pg)
            pg.click(".kt-secenek .opt[data-secenek]:nth-child(2)"); pg.wait_for_timeout(200)
            o = pg.evaluate(OLCU)
            check(o["tur"] == "sec" and o["n"] == 10, f"{ad} 1: seçim adımı, 10 seçenek ({o['tur']}, {o['n']})")
            if h <= 700:
                check(o["lsh"] > o["lch"] + 1, f"{ad} 2: seçenek listesi kendi içinde kayıyor ({o['lsh']} > {o['lch']})")
            else:  # büyük ekranda on seçenek sığabilir: o zaman liste kesiksiz görünür ve son seçenek düğmenin üstünde biter
                check(o["lsh"] > o["lch"] + 1 or (o["lsh"] <= o["lch"] + 1 and o["sonalt"] <= o["kust"] + 0.5),
                      f"{ad} 2: liste ya kendi içinde kayıyor ya da tam sığıyor ({o['lsh']} / {o['lch']}, son seçeneğin altı {o['sonalt']:.0f} ≤ düğme {o['kust']:.0f})")
            check(o["kgor"] and o["kust"] >= 0 and o["kalt"] <= o["ih"] + 0.5,
                  f"{ad} 3: Kontrol et görünür alanda, kaydırmadan (üst {o['kust']:.0f}, alt {o['kalt']:.0f} ≤ {o['ih']})")
            check(o["gyatay"] <= 1 and o["syatay"] <= 1, f"{ad} 5: yatay taşma yok (gövde {o['gyatay']}, sayfa {o['syatay']})")
            check(abs(o["px"] - 17) < 0.5 and o["minh"] >= 44 - 0.5, f"{ad} 5: sıkı satır (yazı {o['px']} px, en kısa satır {o['minh']:.0f} px)")
            if OUT:
                os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k98-{'acik' if sema == 'light' else 'koyu'}-{w}x{h}.png"))
            son = pg.locator(".kt-secenek .opt[data-secenek]").last
            son.scroll_into_view_if_needed(); son.click(); pg.wait_for_timeout(200)
            o2 = pg.evaluate(OLCU)
            sb = son.bounding_box()
            check(sb is not None and sb["y"] >= 0 and sb["y"] + sb["height"] <= o2["ih"] + 0.5 and o2["kalt"] <= o2["ih"] + 0.5 and o2["kust"] >= 0,
                  f"{ad} 4: son seçenek liste içinde kaydırınca dokunulur, Kontrol et yine görünür (alt {o2['kalt']:.0f})")
            pg.click("[data-test=kontrol]")
            pg.wait_for_selector("[data-test=geri-bildirim]", timeout=5000)
            check(pg.locator("[data-test=geri-bildirim]").count() == 1, f"{ad} 6: Kontrol et'e basınca sonuç çekmecesi açıldı")
            ctx.close(); b.close()
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
finish()
