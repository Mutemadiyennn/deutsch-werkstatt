#!/usr/bin/env python3
"""
K-108 — oynatıcı kusurları 4 (sahte ünite `#/kitap/ornek/10/A`; cümleler bu proje için yazıldı). 430×932, açık ve koyu temada:
  1. ızgaralı tabloda satır başındaki uzun Almanca sözcük harf ortasından bölünmez: satır başlarındaki hiçbir sözcük iki satıra
     ayrılmış değil (ayrılan parça varsa en az üç harf) ve satır başı taşmıyor (`scrollWidth <= clientWidth`);
  2. metni olmayan bilgi adımında gövde kutusu (boş kâğıt ya da kart) yok; yönerge ve "Anladım" var;
  3. metinde işaretle: aynı satırdaki komşu iki sözcüğün yazıları arası en çok 12 px, metin sola yaslı, kelime kutusu en az 44 px yüksek;
  4. konsol hatası 0.
  python3 v2_kitap_k108.py [--out /tmp/k108] [--browser webkit --device "iPhone 15 Pro Max"]
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard

PORT = int(os.environ.get("PORT", "4308"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", None)
HATA = []

def ac(pg, ekran, sec):
    pg.evaluate("(e) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-yolu', '1'); sessionStorage.setItem('e2e-kitap-ekran', String(e)); }", ekran)
    pg.goto("about:blank"); pg.goto(BASE + "#/kitap/ornek/10/A")
    pg.wait_for_selector("[data-test=kitap-adim]", state="attached", timeout=20000)
    pg.wait_for_selector(sec, timeout=10000); pg.wait_for_timeout(400)

BOLUNME = """() => { const out = [];
  for (const sp of document.querySelectorAll('.kit-tsatir > .kit-tbas')) {
    const w = document.createTreeWalker(sp, NodeFilter.SHOW_TEXT); let n; const harf = [];
    while ((n = w.nextNode())) for (let i = 0; i < n.textContent.length; i++) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
      const b = r.getClientRects()[0]; if (b) harf.push({ c: n.textContent[i], ust: Math.round(b.top) }); }
    let parca = '', ust = null, parcalar = [];
    const bitir = () => { if (parcalar.length) { parcalar.push(parca); out.push({ metin: sp.textContent, parcalar: parcalar.slice() }); } parca = ''; parcalar = []; };
    for (const h of harf) { if (/\\s/.test(h.c)) { bitir(); ust = h.ust; continue; }
      if (ust !== null && h.ust !== ust && parca) { parcalar.push(parca); parca = ''; } parca += h.c; ust = h.ust; }
    bitir();
    if (sp.scrollWidth > sp.clientWidth + 1) out.push({ metin: sp.textContent, tasma: sp.scrollWidth - sp.clientWidth });
  }
  return { bas: document.querySelectorAll('.kit-tsatir > .kit-tbas').length, kusur: out }; }"""

ARALIK = """() => { const p = document.querySelector('[data-test=metin]'); const bs = [...p.querySelectorAll('.kit-isaret')];
  const yazi = (b) => { const r = document.createRange(); r.selectNodeContents(b); return r.getClientRects()[0]; }; const ara = [];
  for (let i = 1; i < bs.length; i++) { const a = yazi(bs[i - 1]), b = yazi(bs[i]); if (a && b && Math.abs(a.top - b.top) < 4) ara.push(b.left - a.right); }
  return { n: ara.length, enCok: Math.max(...ara), hiza: getComputedStyle(p).textAlign, boy: Math.min(...bs.map((b) => b.getBoundingClientRect().height)) }; }"""

with sync_playwright() as p:
    serve(PORT)
    for sema in ("light", "dark"):
        ad = "acik" if sema == "light" else "koyu"
        b, ctx = launch(p, color_scheme=sema, viewport={"width": 430, "height": 932})
        pg = new_page(ctx); login_onboard(pg, PORT)
        pg.wait_for_timeout(1500)
        pg.on("console", lambda m: HATA.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: HATA.append(str(e)))
        cek = lambda n: OUT and (os.makedirs(OUT, exist_ok=True), pg.screenshot(path=os.path.join(OUT, f"k108-{ad}-{n}.png")))

        ac(pg, 0, ".kit-tsatir > .kit-tbas-uzun")
        o = pg.evaluate(BOLUNME); cek("1-tablo")
        kotu = [k for k in o["kusur"] if "tasma" in k or any(len(x) < 3 for x in k["parcalar"])]
        bolunen = [k for k in o["kusur"] if "parcalar" in k]
        check(o["bas"] >= 4 and not kotu and not bolunen,
              f"{ad} 1: satır başlarında harf ortasından bölünen sözcük ve taşma yok ({o['bas']} satır başı; kusur {o['kusur'][:2]})")

        ac(pg, 4, "[data-test=kitap-adim][data-adim='ek-10-TEST-01']")
        pg.wait_for_selector("[data-test=kontrol]", timeout=5000); cek("2-bilgi")
        kutu = pg.evaluate("() => [...document.querySelectorAll('[data-test=bilgi-metin] .kit-kagit, [data-test=bilgi-metin] .kt-kart, [data-test=bilgi-metin] [data-test=bilgi-kart]')].filter((e) => e.getBoundingClientRect().height > 0).length")
        check(kutu == 0 and pg.locator("[data-test=kontrol]").count() == 1, f"{ad} 2: metinsiz bilgi adımında gövde kutusu yok ({kutu}), Anladım var")

        ac(pg, 5, "[data-test=metin] .kit-isaret")
        o = pg.evaluate(ARALIK); cek("3-isaretle")
        check(o["n"] >= 10 and o["enCok"] <= 12 and o["hiza"] in ("start", "left") and o["boy"] >= 44 - 0.5,
              f"{ad} 3: komşu sözcük arası en çok 12 px ({o['enCok']:.1f} px, {o['n']} ara), sola yaslı ({o['hiza']}), kutu ≥ 44 px ({o['boy']:.0f})")
        ctx.close(); b.close()
    check(not HATA, f"konsol hatası 0 ({HATA[:3]})")
finish()
