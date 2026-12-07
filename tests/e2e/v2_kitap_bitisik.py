"""
K-13 Ek 8: bitişik yazım. Boşluk kelimenin parçasıysa („du komm[st]“, „[ein]kaufen“) kutu yapışacağı sözcüğe boşluksuz çizilir ve sözcükle
birlikte bölünmez. Tasarım kataloğunun kitap bölümünde (`?kitap#/tasarim`, örnek `kit-bosluk-bitisik`), e2e derlemesi; açık ve koyu tema,
375 / 393 / 430 px genişlik. Ölçer:
  1. üç örnek (önce, sonra, iki yana dolu) var; her yapışmada kutu ile sözcük arasında boşluk karakteri yok;
  2. yapışan sözcük ve kutu tek satırda (bölünmez); kutunun yapışan yanında dış boşluk 0;
  3. düz boşluk örnekleri (`kit-bosluk-yer`) eski düzende: kutunun iki yanında boşluk karakteri;
  4. hiçbir örnek yatay taşmaz; konsol hatası 0. Görüntü: <out>/k13-bitisik-{acik,koyu}.png.
  python3 tests/e2e/v2_kitap_bitisik.py [--out /tmp/kitap_bitisik] [--browser webkit]
"""
import os
from playwright.sync_api import sync_playwright
from common import serve, arg, check, finish

PORT = int(os.environ.get("PORT", "4273"))
OUT = arg("--out", "/tmp/kitap_bitisik")
TARAYICI = arg("--browser", "chromium")
B = "[data-ornek=kit-bosluk-bitisik]"

OLC = """(s) => [...document.querySelectorAll(s + ' .kit-bitisik')].map((b) => {
  const k = b.querySelector('.kit-bosluk-yer'); const cs = getComputedStyle(k);
  const ust = new Set([...b.childNodes].map((n) => { const r = document.createRange(); r.selectNodeContents(n); const q = r.getBoundingClientRect(); return Math.round(q.top + q.height / 2); }));
  return { metin: b.textContent, yan: k.dataset.bitisik, bosluk: /\\s/.test(b.textContent.replace(k.textContent, '')), satir: ust.size,
           sol: parseFloat(cs.marginLeft), sag: parseFloat(cs.marginRight) };
})"""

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
            pg.evaluate("() => document.fonts && document.fonts.ready")
            et = f"{ad} {gen}"
            r = pg.evaluate(OLC, B)
            check(sorted(x["yan"] for x in r) == ["once", "sonra", "sonra"], f"{et}: üç bitişik örnek ({[x['yan'] for x in r]})")
            check(all(not x["bosluk"] for x in r), f"{et}: kutu ile sözcük arasında boşluk yok ({[x['metin'] for x in r]})")
            check(all(x["satir"] == 1 for x in r), f"{et}: yapışan sözcük ve kutu tek satırda")
            check(all((x["sol"] if x["yan"] in ("once", "iki") else x["sag"]) == 0 for x in r), f"{et}: yapışan yanda dış boşluk 0")
            duz = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=kit-bosluk-yer] p')].map((p) => [...p.childNodes].map((n) => n.nodeType === 3 ? n.textContent : '[]').join(''))")
            check(len(duz) == 4 and all(" [] " in d for d in duz), f"{et}: düz boşlukta eski düzen ({duz[:2]})")
            tas = pg.evaluate("(s) => [...document.querySelectorAll(s + ' p')].filter((e) => e.scrollWidth > e.clientWidth + 1).length", B)
            check(tas == 0, f"{et}: yatay taşma yok")
            if gen == 430:
                pg.locator(B).scroll_into_view_if_needed(); pg.locator(B).screenshot(path=os.path.join(OUT, f"k13-bitisik-{ad}.png"))
            ctx.close()
    tarayici.close()
print(f"konsol hatası: {len(HATA)} {HATA[:3]}")
check(not HATA, "konsol hatası yok")
finish()
