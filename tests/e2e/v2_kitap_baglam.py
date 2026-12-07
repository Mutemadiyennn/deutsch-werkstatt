"""
K-13 yarım 9: bağlam ailesi (sohbet, liste, tablo kitte) ve hedef 16 vurguları. Tasarım kataloğunun kitap bölümünde (`?kitap#/tasarim`),
e2e derlemesi, sahte sunucu; açık ve koyu tema, 375 / 393 / 430 px genişlik. Ölçer:
  1. sohbet: her satırda yüz (gri kişi simgesi yok), o anki satır tek ve vurgulu, öğrencinin sırası sağda; satır başına ad;
  2. liste: üç durum (çözülen, o anki, sonraki), çözülende tik, her madde ≥ 44 px; tek madde çerçevesi aynı kartta;
  3. tablo: satır başları, o anki satır tek; sütunlu tabloda iki işaretli hücre; hiçbir kap yatay taşmaz;
  4. ders kartı (hedef 16): örnek sayfasında fiil eki ve zamir vurgulu (Wie heiß·t du?), kural sayfasında her biçim karosunda ek
     vurgulu, Türkçe metindeki tek ek („-en“) vurgulu; vurgu yalnız renk değil (alt çizgi ya da zemin);
  5. konsol hatası 0. Görüntüler: <out>/k13-baglam-{acik,koyu}.png, k13-ders-vurgu-{acik,koyu}.png.
  python3 tests/e2e/v2_kitap_baglam.py [--out /tmp/kitap_baglam] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, arg, check, finish

PORT = int(os.environ.get("PORT", "4271"))
OUT = arg("--out", "/tmp/kitap_baglam")
TARAYICI = arg("--browser", "chromium")
B = "[data-ornek=kit-sohbet]"

def tasma(pg, sec):
    return pg.evaluate("(s) => [...document.querySelectorAll(s)].filter((e) => e.scrollWidth > e.clientWidth + 1).length", sec)

os.makedirs(OUT, exist_ok=True)
HATA = []
with sync_playwright() as p:
    serve(PORT)
    tarayici = getattr(p, TARAYICI).launch()
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        for gen in (430, 393, 375):
            ctx = tarayici.new_context(viewport={"width": gen, "height": 932}, device_scale_factor=1, has_touch=True, color_scheme=sema,
                                       reduced_motion="reduce", locale="tr-TR", service_workers="block")
            pg = ctx.new_page()
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("pageerror", lambda e: HATA.append(str(e)))
            pg.goto(f"http://127.0.0.1:{PORT}/?kitap#/tasarim"); pg.wait_for_selector(B)
            pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(200)
            et = f"{ad} {gen}"
            # 1. sohbet
            s = pg.locator("[data-test=kit-sohbet-ornek]")
            satir = s.locator(".kit-sohbet-satir")
            check(satir.count() == 4 and s.locator(".kit-sohbet-satir .kit-yuz").count() == 4, f"{et}: sohbette dört satır, dördünde yüz")
            check(s.locator("[data-simdi='1']").count() == 1 and s.locator(".kit-sohbet-satir.simdi .kit-de").count() == 1, f"{et}: tek o anki satır, Almancası kitin yazısıyla")
            check(s.locator("[data-test=sira-balon].ben").count() == 1, f"{et}: öğrencinin sırası sağda")
            check(s.locator(".kit-sohbet-ad").count() == 4, f"{et}: her satırda konuşanın adı")
            # 2. liste
            l = pg.locator("[data-test=kit-liste-ornek]")
            check([l.locator(f".kit-madde.{d}").count() for d in ("cozuldu", "simdi", "sonra")] == [1, 1, 1], f"{et}: liste üç durum")
            check(l.locator(".kit-madde.cozuldu .kit-madde-no svg").count() == 1, f"{et}: çözülen maddede tik")
            yuk = pg.evaluate("() => Math.min(...[...document.querySelectorAll('[data-test=kit-liste-ornek] .kit-madde, [data-test=kit-madde-ornek]')].map((e) => e.getBoundingClientRect().height))")
            check(yuk >= 44, f"{et}: madde kartı ≥ 44 px ({yuk:.0f})")
            check(pg.locator("[data-test=kit-madde-ornek].kit-madde").evaluate("(e) => getComputedStyle(e).display") == "grid", f"{et}: tek madde çerçevesi madde kartı düzeninde")
            # 3. tablo
            t = pg.locator("[data-test=kit-tablo-ornek]")
            check(t.locator("[role=rowheader]").count() == 3 and t.locator("[data-simdi='1']").count() == 1, f"{et}: tabloda üç satır başı, tek o anki satır")
            check(pg.locator("[data-test=kit-tablo-sutun-ornek] .kit-thucre.isaret svg").count() == 2, f"{et}: sütunlu tabloda iki işaretli hücre")
            check(tasma(pg, "[data-test^=kit-][data-test$=-ornek], .kit-tsatir") == 0, f"{et}: hiçbir kap yatay taşmıyor")
            if gen == 430:
                pg.locator("[data-ornek=kit-sohbet]").scroll_into_view_if_needed()
                kutu = pg.evaluate("() => { const a = document.querySelector('[data-ornek=kit-sohbet]').getBoundingClientRect(); const b = document.querySelector('[data-ornek=kit-tablo-cerceve]').getBoundingClientRect(); return { x: a.left, y: a.top + scrollY, w: a.width, h: b.bottom - a.top }; }")
                pg.set_viewport_size({"width": gen, "height": int(kutu["h"]) + 40})
                pg.screenshot(path=os.path.join(OUT, f"k13-baglam-{ad}.png"), full_page=True, clip={"x": kutu["x"], "y": kutu["y"], "width": kutu["w"], "height": kutu["h"]})
                pg.set_viewport_size({"width": gen, "height": 932})
            # 4. ders kartı vurguları
            d = pg.locator("[data-ornek=kitap-ders-ornek]"); d.scroll_into_view_if_needed()
            ek = d.locator("[data-test=ders-ornek] [data-vurgu=ek]"); zm = d.locator("[data-test=ders-ornek] [data-vurgu=zamir]")
            check(ek.count() == 2 and zm.count() == 2, f"{et}: örnek sayfasında iki ek, iki zamir vurgulu ({ek.count()}, {zm.count()})")
            check(d.locator("[data-test=ders-ornek] .kit-de").first.inner_text().replace("\n", "") == "Wie heißt du?", f"{et}: vurgulu cümle metni bozulmadı")
            alt = ek.first.evaluate("(e) => getComputedStyle(e).borderBottomStyle"); zem = zm.first.evaluate("(e) => getComputedStyle(e).backgroundColor")
            check(alt == "solid" and zem not in ("rgba(0, 0, 0, 0)", "transparent"), f"{et}: vurgu yalnız renk değil (alt çizgi {alt}, zemin)")
            if gen == 430: d.screenshot(path=os.path.join(OUT, f"k13-ders-vurgu-{ad}.png"))
            k = pg.locator("[data-ornek=kitap-ders-kural]"); k.scroll_into_view_if_needed()
            check(k.locator("[data-test=ders-bicim]").count() == 4 and k.locator("[data-test=ders-bicim] [data-vurgu=ek]").count() == 4, f"{et}: dört biçim karosunun dördünde ek vurgulu")
            check(k.locator(".kt-ders-metin .kit-vurgu-ek").count() >= 1, f"{et}: Türkçe metindeki tek ek vurgulu")
            ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)} {HATA[:3]}")
check(not HATA, "konsol hatası yok")
finish()
