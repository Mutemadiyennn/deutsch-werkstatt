"""
Tasarım kataloğu (A0; PM-198, D-131): `#/tasarim` (yalnız geliştirme/e2e derlemesi) Aşama A ortak parçalarının bütün
durumlarını açık ve koyu temada gösterir. Bu test:
  1. her örneğin (`[data-ornek]`) iki temada ekran görüntüsünü alır (--out, varsayılan /tmp/shots/tasarim),
  2. yerleşim bekçisinin kurallarını (yerlesim_bekcisi.KURALLAR: binme, taşma, tek birincil …) 390×844 ve 430×932'de koşar,
  3. ek kurallar: her etkileşimli öğe ≥ 44×44 pt, boş düğme yok (görünür metin ya da aria-label), öğrenciye görünen metinde
     "=", "+", "→" yok,
  4. parçaların durumlarını denetler (12 yüz + nötr yüz, Brezi'nin beş duruşu ve sade sürümü, mikrofonun dört durumu ve
     "hareketi azalt"ta nabız halkasının durması, Brezi kapalıyken çizimin yokluğu),
  5. --tabaka <klasör> verilirse açık ve koyu temas tabakasını yazar (tabaka-acik.png, tabaka-koyu.png; üç sütun).
  python3 tests/e2e/v2_tasarim.py [--browser webkit] [--device "iPhone 15"] [--out /tmp/shots/tasarim] [--tabaka docs/v2/qa/tasarim-a0]
"""
import os, io
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg
from yerlesim_bekcisi import KURALLAR

PORT = 4251
BOYUTLAR = [{"width": 390, "height": 844}, {"width": 430, "height": 932}]
BEKLENEN = (["renk-durum", "renk-hafta"]
  + [f"brezi-{p}" for p in ("bekleyen", "isaretEden", "sevinen", "cesaretVeren", "dinleyen", "isaretEden-sol", "boylar", "soz", "kapali")]
  + ["yuz-hepsi", "yuz-haller", "yuz-notr", "sahne-buyuk", "sahne-kucuk"]
  + [f"balon-{d}" for d in ("karakter", "bos", "yaziliyor", "dogru", "yanlis")]
  + [f"mikrofon-{d}" for d in ("bos", "dinliyor", "isliyor", "hata")]
  + [f"gb-{t}" for t in ("dogru", "yakin", "yanlis", "denetlenemedi")]
  + ["cekmece-durak", "kutlama-konu", "kutlama-brezisiz", "ipucu", "bos-durum", "bos-durum-brezisiz"]
  + [f"durum-{t}" for t in ("ok", "bad", "uyari", "bilgi")] + ["simge-hepsi"])

EK_KURAL = r"""() => {
  const ihlal = [];
  const gorunur = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    if (e.closest('[aria-hidden=true], [hidden]')) return false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none') return false; } return true; };
  const ad = (e) => (e.closest('[data-ornek]')?.getAttribute('data-ornek') || '?') + ' ' + (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30);
  for (const e of document.querySelectorAll('button, a[href], [role=button], input, select, textarea')) {
    if (!gorunur(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) ihlal.push(['H44', `dokunma hedefi küçük: ${ad(e)} (${Math.round(r.width)}×${Math.round(r.height)})`]);
    const metin = (e.innerText || '').trim(), etiket = (e.getAttribute('aria-label') || e.getAttribute('title') || '').trim();
    if (!metin && !etiket) ihlal.push(['BOS', `boş düğme: ${ad(e)}`]);
  }
  const yazi = document.body.innerText;
  for (const k of ['=', '+', '→']) if (yazi.includes(k)) ihlal.push(['METIN', `görünen metinde "${k}"`]);
  return ihlal;
}"""

def katalog(pg, base):
    pg.goto(base + "#/tasarim"); pg.wait_for_selector("[data-test=tasarim-katalog]")
    pg.evaluate("() => document.fonts && document.fonts.ready")

def durum_denetimi(pg, tema):
    var = pg.evaluate("() => [...document.querySelectorAll('[data-ornek]')].map((e) => e.getAttribute('data-ornek'))")
    eksik = [x for x in BEKLENEN if x not in var]
    check(not eksik, f"{tema}: katalogda bütün örnekler var ({len(var)}; eksik {eksik})")
    yuz = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=yuz-hepsi] svg.ds-yuz')].map((e) => e.getAttribute('data-yuz'))")
    check(len(yuz) == 12 and len(set(yuz)) == 12 and "notr" not in yuz, f"{tema}: 12 karakterin 12 ayrı yüzü ({len(set(yuz))})")
    check(pg.locator("[data-ornek=yuz-notr] svg[data-yuz=notr]").count() == 1, f"{tema}: bilinmeyen konuşanda nötr yüz")
    hal = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=yuz-haller] svg')].map((e) => e.getAttribute('data-hal'))")
    check(hal == ["normal", "konusuyor", "gulumsuyor"], f"{tema}: yüzün üç hâli ({hal})")
    sade = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=brezi-boylar] svg')].map((e) => [e.getAttribute('width'), e.getAttribute('data-sade')].join(':'))")
    check(sade == ["150:0", "64:0", "32:1", "24:1"], f"{tema}: Brezi 150/64 ayrıntılı, 32/24 sade ({sade})")
    check(pg.locator("[data-ornek=brezi-isaretEden-sol] svg[data-ayna='1']").count() == 1, f"{tema}: sola işaret aynalanır")
    check(pg.locator("[data-ornek=brezi-kapali] svg").count() == 0 and pg.locator("[data-ornek=brezi-kapali] [data-test=brezi-soz]").count() == 1,
          f"{tema}: Brezi kapalı: çizim yok, sözü sade satır")
    check(pg.locator("[data-ornek=kutlama-brezisiz] .ds-brezi").count() == 0 and pg.locator("[data-ornek=bos-durum-brezisiz] .ds-brezi").count() == 0,
          f"{tema}: kutlama ve boş durum Brezi'siz de çizilir")
    m = pg.evaluate("""() => [...document.querySelectorAll('[data-test=mikrofon]')].map((e) => { const b = e.querySelector('button'), r = b.getBoundingClientRect();
      return [e.dataset.durum, Math.round(r.width), b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.disabled]; })""")
    check([x[0] for x in m] == ["bos", "dinliyor", "isliyor", "hata"] and all(x[1] == 72 for x in m), f"{tema}: mikrofon dört durum, 72 px ({m})")
    check(len({x[2] for x in m}) == 4 and m[1][3] == "true" and m[2][4], f"{tema}: mikrofon durumlarının ayrı erişilebilir adı; dinlerken basılı, işlerken kapalı")
    nabiz = pg.evaluate("() => getComputedStyle(document.querySelector('[data-ornek=mikrofon-dinliyor] .ds-mik'), '::before').animationName")
    check(nabiz != "none", f"{tema}: dinlerken nabız halkası döner ({nabiz})")
    gb = pg.evaluate("() => [...document.querySelectorAll('[data-test=geri-bildirim]')].map((e) => e.dataset.tur + ':' + e.querySelector('h2').innerText)")
    check(gb == ["dogru:Çok iyi! Tam böyle söylenir.", "yakin:Az kaldı", "yanlis:Olmadı, birlikte bakalım", "denetlenemedi:Bunu şimdi denetleyemedim"], f"{tema}: geri bildirim başlıkları ({gb})")
    ton = pg.evaluate("() => [...document.querySelectorAll('.kat-hafta i')].map((e) => getComputedStyle(e).backgroundColor)")
    check(len(set(ton)) == 8, f"{tema}: sekiz hafta tonu ayrı ({len(set(ton))})")

def tabaka(png, yol, sutun=3):
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = im.size; boy = -(-h // sutun); ara = 24
    out = Image.new("RGB", (w * sutun + ara * (sutun - 1), boy), (42, 47, 58))
    for i in range(sutun):
        parca = im.crop((0, i * boy, w, min(h, (i + 1) * boy)))
        out.paste(parca, (i * (w + ara), 0))
    out.save(yol, optimize=True)
    print(f"  tabaka → {yol} ({out.size[0]}×{out.size[1]})")

def main():
    out = arg("--out", "/tmp/shots/tasarim"); tabaka_dir = arg("--tabaka")
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            b, ctx = launch(p, color_scheme=tema, viewport=BOYUTLAR[1]); pg = new_page(ctx)
            katalog(pg, base)
            durum_denetimi(pg, tema)
            d = os.path.join(out, tema); os.makedirs(d, exist_ok=True)
            pg.add_style_tag(content="*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}")
            n = 0
            for e in pg.locator("[data-ornek]").all():
                e.screenshot(path=os.path.join(d, e.get_attribute("data-ornek") + ".png")); n += 1
            check(n >= len(BEKLENEN), f"{tema}: her örneğin görüntüsü alındı ({n})")
            if tabaka_dir:
                os.makedirs(tabaka_dir, exist_ok=True)
                tabaka(pg.screenshot(full_page=True, scale="css"), os.path.join(tabaka_dir, f"tabaka-{'acik' if tema == 'light' else 'koyu'}.png"))
            # hareketi azalt: nabız halkası ve dönen gösterge durur
            pg.emulate_media(reduced_motion="reduce")
            az = pg.evaluate("() => [getComputedStyle(document.querySelector('[data-ornek=mikrofon-dinliyor] .ds-mik'), '::before').animationName, getComputedStyle(document.querySelector('.ds-donen')).animationName]")
            check(az == ["none", "none"], f"{tema}: hareketi azaltta nabız ve dönen gösterge yok ({az})")
            b.close()
            for boy in BOYUTLAR:
                b, ctx = launch(p, color_scheme=tema, viewport=boy); pg = new_page(ctx)
                katalog(pg, base); pg.wait_for_timeout(700)   # giriş hareketleri (≤ 600 ms) bitsin
                ihlal = pg.evaluate(KURALLAR, False) + pg.evaluate(EK_KURAL)
                for k, m in ihlal: print(f"    {k} {boy['width']}×{boy['height']} {tema}: {m}")
                check(not ihlal, f"{tema} {boy['width']}×{boy['height']}: yerleşim bekçisi + 44 pt + boş düğme + metin: 0 ihlal ({len(ihlal)})")
                b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
