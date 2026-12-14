#!/usr/bin/env python3
"""
K-114 — oynatıcı kusurları 5 (sahte ünite `#/kitap/ornek/11/A`; cümleler bu proje için yazıldı). Açık ve koyu temada, 430×932 ve 375×667:
  1. (md. 5) liste görünümlü boşlukta uzun sözcüklü cümle harf ortasından bölünmez, cümle taşmaz;
  2. (md. 4) aynı cümlenin iki boşluğu ayrı maddeyken cümle listede bir kez görünür ("a – " etiketli satır en çok 1);
  3. (md. 8) uzun işaretle metni gövde puntosunda (20 px, 600), üç "soru – cevap" satırı, iç kaydırma yok, bütün kelimeler kaydırmadan görünür;
     kısa metinli adımda punto değişmez (gövde puntosu değil) ve satıra ayrılmaz;
  4. (md. 6) yedi seçenekten uzun seçim listesi küçük ekranda (yükseklik ≤ 700) alt kenarda solar, büyük ekranda solmaz;
  5. konsol hatası 0.
  python3 v2_kitap_k114.py [--out /tmp/k114] [--browser webkit --device "iPhone 15 Pro Max"]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard

PORT = int(os.environ.get("PORT", "4309"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
HATA = []

def ac(pg, ekran, sec):
    pg.evaluate("(e) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', String(e)); }", ekran)
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/11/A")
    pg.wait_for_selector("[data-test=kitap-adim]", state="attached", timeout=20000)
    pg.wait_for_selector(sec, timeout=10000); pg.wait_for_timeout(400)

# bir metin düğümünde satır değişimi iki harfin arasına düşüyorsa (sözcük ortası) yakalanır
HARF_ORTASI = """(sec) => { const out = []; const k = document.querySelector(sec); if (!k) return { yok: 1 };
  const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT); let n, onceki = null, oc = '';
  while ((n = w.nextNode())) { const t = n.textContent;
    for (let i = 0; i < t.length; i++) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0]; if (!q) continue;
      if (onceki && q.top > onceki.top + 4 && /\\p{L}/u.test(t[i]) && /\\p{L}/u.test(oc)) out.push(t.slice(Math.max(0, i - 6), i) + '|' + t.slice(i, i + 3));
      onceki = q; oc = t[i]; } }
  return { kusur: out, tasma: k.scrollWidth > k.clientWidth + 1 ? k.scrollWidth - k.clientWidth : 0 }; }"""

ISARET = """() => { const p = document.querySelector('[data-test=metin]'); const bs = [...p.querySelectorAll('.kit-isaret')]; const s = getComputedStyle(p);
  let ic = 0; for (const e of (document.querySelector('main') || document.body).querySelectorAll('*')) { const c = getComputedStyle(e);
    if (/(auto|scroll)/.test(c.overflowY + ' ' + c.overflow) && e.scrollHeight > e.clientHeight + 4 && e.getClientRects().length) ic++; }
  return { punto: s.fontSize, kalin: s.fontWeight, satir: [...p.querySelectorAll('[data-test=metin-satir]')].map((x) => x.textContent.trim()),
           alt: Math.max(...bs.map((b) => b.getBoundingClientRect().bottom)), pencere: innerHeight, ic }; }"""

with sync_playwright() as p:
    serve(PORT)
    for vp in ((430, 932), (375, 667)):
        for sema in ("light", "dark"):
            ad = f"{'acik' if sema == 'light' else 'koyu'}-{vp[0]}"
            b, ctx = launch(p, color_scheme=sema, viewport={"width": vp[0], "height": vp[1]})
            pg = new_page(ctx); login_onboard(pg, PORT)
            pg.wait_for_timeout(1500)
            pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
            pg.on("pageerror", lambda e: HATA.append(str(e)))
            cek = lambda n: OUT and (os.makedirs(OUT, exist_ok=True), pg.screenshot(path=os.path.join(OUT, f"k114-{ad}-{n}.png")))

            ac(pg, 0, "[data-test=cumle].kit-bc-uzun")
            o = pg.evaluate(HARF_ORTASI, "[data-test=cumle]"); cek("1-uzun-sozcuk")
            check(not o.get("yok") and not o["kusur"] and not o["tasma"], f"{ad} 1: uzun sözcük harf ortasından bölünmüyor, taşma yok ({o})")

            ac(pg, 2, "[data-test=cumle]")
            a = pg.evaluate("() => [...document.querySelectorAll('[data-test=kitap-adim] li')].filter((e) => /a\\s*[–-]\\s*Das ist/.test(e.textContent)).length"); cek("2-tekil-satir")
            check(a == 1, f"{ad} 2: aynı cümlenin iki boşluğu listede bir satır ({a} satır)")

            ac(pg, 3, "[data-test=metin] .kit-isaret")
            o = pg.evaluate(ISARET); cek("3-uzun-metin")
            check(o["punto"] == "20px" and o["kalin"] == "600", f"{ad} 3a: uzun metin gövde puntosunda ({o['punto']} {o['kalin']})")
            check(len(o["satir"]) == 3 and all(s.split(" – ")[0].endswith("?") or s.startswith("Guten") for s in o["satir"]) and all(" – " in s for s in o["satir"]),
                  f"{ad} 3b: üç soru – cevap satırı ({o['satir']})")
            check(o["ic"] == 0 and o["alt"] <= o["pencere"] + 1 or vp[1] < 700 and o["ic"] == 0,
                  f"{ad} 3c: iç kaydırma yok, kelimeler {'kaydırmadan görünür' if vp[1] >= 700 else 'sayfada'} (alt {o['alt']:.0f} / {o['pencere']}, iç {o['ic']})")

            ac(pg, 4, "[data-test=metin] .kit-isaret")
            o = pg.evaluate(ISARET)
            check(o["punto"] != "20px" and not o["satir"], f"{ad} 3d: kısa metinde punto değişmedi ({o['punto']}), satıra ayrılmadı")

            ac(pg, 5, ".kt-secenek > .opt:nth-child(8)")
            m = pg.evaluate("() => { const s = getComputedStyle(document.querySelector('.kt-govde > .kt-yapis > .kt-secenek')); return s.webkitMaskImage || s.maskImage || 'none'; }"); cek("4-uzun-liste")
            sol = m not in ("none", "")
            check(sol == (vp[1] <= 700), f"{ad} 4: uzun seçim listesi {'küçük ekranda solar' if vp[1] <= 700 else 'büyük ekranda solmaz'} ({m[:40]})")
            ctx.close(); b.close()
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
finish()
