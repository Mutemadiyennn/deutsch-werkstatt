"""
PM 7024150313: Bahçe tanıtım kartı en uzun kartta da (en çok eşdizim, en uzun örnek cümle, görselli) 430×932'de düğmelere
değmeden sığar; kartta en çok 3 eşdizim açık, kalanı "Daha fazla (n)" ile açılır. Tahminen en uzun 40 kart gerçek görsel düzeniyle
(seçilmiş fotoğraf + atıf) ölçülür; görsel gizlenmez, sığmayan kartta kelimenin yanında kare (D-123, #12 7035903811).
python3 tests/e2e/v2_tanitim_sigar.py [--browser webkit] [--device "iPhone 15"] [--shots DIR]
"""
import base64, json, math
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, content_file

PORT = 4216
ADAY = 80  # tahminen en uzun kartlar; her biri görselli ölçülür (inceleme #136 P2-4, #152 P2-5)
PAY = 8    # kart altı ile düğme üstü arasında en az: tam düzende 8 px (eylem çubuğunun saydam geçişi; inceleme #152 P2-6)
PAY_KARE = 4  # kare düzende 4 px (#12 7036694275 md. 3)
pay = lambda r: PAY_KARE if r.get("duzen") == "kare" else PAY
JPEG = base64.b64decode("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=")


def satir(n, w):
    return max(1, math.ceil(n / w))


def tahmin(l):
    """kabaca kart yüksekliği: kelime (büyük yazı, ~13 harf/satır), anlam + çoğul, en uzun örnek, ilk 3 eşdizim (~40 harf/satır)"""
    kelime = satir(len((l.get("art") or "") + " " + l["de"]), 13)
    anlam = satir(len(l.get("tr", "")) + len(l.get("pl") or "") + 12, 40)
    # örnek alanı en uzun örnek kadar yer tutar (#136 C): bütün örneklerin en uzunu
    ornek = max(satir(len(e["de"]), 40) + satir(len(e.get("tr", "")), 40) for e in l["examples"])
    cogul = satir(len(l.get("pl") or ""), 30) if l.get("pl") else 0
    esd = sum(satir(len(c["de"]) + len(c.get("tr", "")) + 3, 40) for c in (l.get("collocations") or [])[:3])
    return 62 * kelime + 24 * (anlam + ornek + esd + cogul) + (40 if len(l.get("collocations") or []) > 3 else 0) + (44 if len(l["examples"]) > 1 else 0)


def adaylar():
    lex = content_file("lexemes.json")["lexemes"]
    kart = [l for l in lex if l.get("card", True) is not False and l.get("tier") != "passive" and l.get("examples")]
    return sorted(kart, key=lambda l: -tahmin(l))[:ADAY]


def en_uzun():
    return max(adaylar(), key=lambda l: (len(l.get("collocations") or []), tahmin(l)))


def ac(pg, base, lid):
    pg.evaluate("(k) => sessionStorage.setItem('e2e-kart', k)", lid)
    # her kart temiz bir yüklemeyle açılır (WebKit'te art arda iki hash geçişi birleşebiliyor; #152 CI zaman aşımı)
    pg.goto(base + "#/garden/1"); pg.reload()
    pg.wait_for_selector("[data-test=garden-intro], [data-test=garden-done], [data-test=garden-empty], [data-test=hizli-oneri]", timeout=15000)
    if not pg.locator("[data-test=garden-intro]").count():
        raise AssertionError(f"{lid}: tanıtım yerine başka ekran ({pg.inner_text('main')[:120]!r})")
    # görsel çizilip kart OTURANA kadar (düzen kararı dahil). Sabit bekleme yok: kart düzen kararını birkaç karede verir ve karar
    # sonradan sıfırlanıp yeniden verilebilir (kök öğenin stili değişince); kare düzene geçerken görsel yeniden çizilir. Yük altında
    # 300 ms bu ara hâllere denk geliyordu (taşan kart ya da 0 boylu görsel; denetimde iki kez). Oturdu sayılır: görsel çizili ve boyu
    # var, kart tam düzende taşmıyor (taşıyorsa kare kararı bekleniyordur) ve ölçüm art arda 20 karede aynı.
    try:
        pg.wait_for_function("""(pay) => { const k = document.querySelector('[data-test=garden-intro] section.card'); if (!k) return false;
          const f = k.querySelector('[data-test=foto] img'); if (!(f && f.complete && f.naturalWidth > 0)) { window.__oturN = 0; return false; }
          const fb = Math.round(f.getBoundingClientRect().height); if (!fb) { window.__oturN = 0; return false; }
          const d = [...document.querySelectorAll('[data-test=garden-intro] .actionbar button')].map((b) => b.getBoundingClientRect()).filter((r) => r.height > 0);
          if (!d.length) { window.__oturN = 0; return false; }
          const alt = Math.round(k.getBoundingClientRect().bottom + scrollY), ust = Math.round(Math.min(...d.map((r) => r.top)));
          if (k.dataset.duzen === 'tam' && alt + pay > ust) { window.__oturN = 0; return false; }
          const o = [alt, ust, k.dataset.duzen, fb].join('|');
          if (window.__otur !== o) { window.__otur = o; window.__oturN = 0; return false; }
          return ++window.__oturN >= 20; }""", arg=PAY, timeout=8000)
    except Exception:
        pass  # oturmadıysa ölçüm aşağıda gerçek durumu yazar (taşan ya da görselsiz kart testi düşürür)
    pg.evaluate("window.scrollTo(0, 0)")


def olc(pg):
    return pg.evaluate("""() => { const k = document.querySelector('[data-test=garden-intro] section.card');
      const ust = Math.min(...[...document.querySelectorAll('[data-test=garden-intro] .actionbar button')].map((b) => b.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top));
      const img = k.querySelector('[data-test=foto] img');
      return { alt: Math.round(k.getBoundingClientRect().bottom + scrollY), ust: Math.round(ust), duzen: k.dataset.duzen,
        img: Math.round(img?.getBoundingClientRect().height || 0), atif: !!k.querySelector('[data-test=foto-atif], figcaption'), ...baslik() };
      // PM 7041856903: başlık (artikel + kelime) tek satır, taşmaz, hecelenmez
      function baslik() { const e = k.querySelector('[data-test=kelime-baslik]'); if (!e) return { satir: 0 };
        const cs = getComputedStyle(e); const fs = parseFloat(cs.fontSize); const lh = parseFloat(cs.lineHeight) || fs * 1.15;
        return { satir: Math.round(e.getBoundingClientRect().height / lh), tasma: e.scrollWidth > e.clientWidth + 0.5, boy: Math.round(fs),
          metin: e.innerText, hy: cs.hyphens || cs.webkitHyphens, ...anlam() }; }
      // PM 7043428377: kare düzende ayraç noktası yok; çoğulun Almanca kelimesi bölünmez
      function anlam() { const sol = k.querySelector('.kk-sol'); if (!sol) return {};
        const pl = sol.querySelector('[data-test=intro-pl] [lang=de]');
        return { solMetin: sol.innerText, plParca: pl ? new Set([...pl.getClientRects()].map((r) => Math.round(r.top))).size : 0 }; } }""")


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    shots = arg("--shots")
    aday = adaylar(); l = en_uzun()
    # her adaya seçilmiş açık fotoğraf (gerçek düzen: görsel; atıf Kaynaklar'da); görsel isteği sahte JPEG
    kayit = {f"{x['id']}#kart": {"src": f"https://foto.example/{i}.jpg", "sinif": "acik", "yazar": "Örnek Yazar", "lisans": "CC BY 2.0",
             "lisans_url": "https://creativecommons.org/licenses/by/2.0", "sayfa": "https://commons.wikimedia.org/wiki/File:X.jpg"} for i, x in enumerate(aday + [{"id": "lx:Montag"}])}
    with sync_playwright() as p:
        # PM ölçütü 430×932 (kabukta tam ekran); cihaz öykünmesinin Safari çubuklu görünümü değil
        b, ctx = launch(p, viewport={"width": 430, "height": 932}); pg = new_page(ctx)
        pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": kayit})))
        pg.route("https://foto.example/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG))
        login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
        # 1) en uzun 80 aday: hepsi düğmelere en az PAY px kala sığar; görsel HİÇ gizlenmez (LS §1); sığmayan kartta kare düzen
        sonuc = []
        for x in aday:
            ac(pg, base, x["id"]); r = olc(pg); sonuc.append((x["id"], r))
        tasan = [(i, r["alt"] + pay(r) - r["ust"]) for i, r in sonuc if r["alt"] + pay(r) > r["ust"]]
        check(not tasan, f"en uzun {len(aday)} aday kart düğmelere en az {PAY} px (kare düzende {PAY_KARE}) kala sığıyor (taşan: {tasan[:6]})")
        gorselsiz = [i for i, r in sonuc if not r["img"]]
        check(not gorselsiz, f"görsel hiçbir kartta gizlenmiyor (görselsiz: {gorselsiz[:6]})")
        # PM #351 bakışı md. 1: kartta atıf satırı yok (atıf Ayarlar › Kaynaklar'da; v2_foto sınar)
        atifli = [i for i, r in sonuc if r["atif"]]
        check(not atifli, f"tanıtım kartında atıf satırı yok (atıflı: {atifli[:6]})")
        kare = [i for i, r in sonuc if r["duzen"] == "kare"]
        check(all(r["img"] <= (104 if r["duzen"] == "kare" else 160) + 1 for _, r in sonuc), "görsel boyu düzenin sınırında (tam 160, kare 104)")
        print(f"  · düzen: tam {len(aday) - len(kare)}, kare {len(kare)} {kare[:8]}")
        # PM 7041856903: başlık her kartta tek satır, taşmaz, tire + satır sonu yok; kare düzende sığmazsa 28 → 24 → 21 px
        bolunen = [(i, r["satir"], r["metin"]) for i, r in sonuc if r["satir"] != 1 or "\n" in r["metin"]]
        check(not bolunen, f"başlık {len(sonuc)} kartın hepsinde tek satır, bölünmez (bölünen: {bolunen[:6]})")
        tasan_b = [(i, r["boy"]) for i, r in sonuc if r.get("tasma")]
        check(not tasan_b, f"başlık hiçbir kartta kesilmiyor; 21 px'te de sığmayan yok (sığmayan: {tasan_b[:6]})")
        check(all(r["hy"] == "none" for i, r in sonuc), "başlık hecelenmez (hyphens: none)")
        nokta = [(i, r["solMetin"]) for i, r in sonuc if r["duzen"] == "kare" and "·" in r.get("solMetin", "")]
        check(not nokta, f"kare düzende anlam ve çoğul ayrı satırda, ayraç noktası yok (noktalı: {nokta[:4]})")
        bolunen_pl = [i for i, r in sonuc if r["duzen"] == "kare" and r.get("plParca", 0) > 1]
        check(not bolunen_pl, f"kare düzende çoğul kelimesi bölünmüyor (bölünen: {bolunen_pl[:6]})")
        boylar = {}
        for i, r in sonuc:
            boylar.setdefault(r["boy"], []).append(i)
        print(f"  · başlık boyu: " + ", ".join(f"{b} px: {len(v)}" + (f" {v[:4]}" if b < 28 else "") for b, v in sorted(boylar.items(), reverse=True)))
        # kısa kart tam düzende 160 px kalır; "Daha fazla" aç/kapat düzeni değiştirmez (inceleme #152 P1-2)
        ac(pg, base, "lx:Montag"); r = olc(pg)
        check(r["duzen"] == "tam" and r["img"] >= 150, f"kısa kart tam düzende, görsel 160 px ({r})")
        # tam düzende kalan, 3'ten çok eşdizimli kart (kare düzende ölçüm zaten kapalı; inceleme #152 2. tur P2)
        uzun_daha = next((i for i, r in sonuc if r["duzen"] == "tam" and len(next(x for x in aday if x["id"] == i).get("collocations") or []) > 3), None)
        check(uzun_daha is not None, f"'Daha fazla' denetimi için tam düzende 3'ten çok eşdizimli kart var ({uzun_daha})")
        if uzun_daha:
            ac(pg, base, uzun_daha); once = olc(pg)
            pg.click("[data-test=esdizim-daha] > summary"); pg.wait_for_timeout(700)
            pg.click("[data-test=esdizim-daha] > summary"); pg.wait_for_timeout(500)
            sonra = olc(pg)
            check(once["duzen"] == sonra["duzen"] and abs(once["img"] - sonra["img"]) <= 1, f"'Daha fazla' aç/kapat düzeni ve görseli değiştirmiyor ({uzun_daha}: {once['duzen']}/{once['img']} → {sonra['duzen']}/{sonra['img']})")
        # 2) eşdizim kuralı ve ayrıntı ölçütleri en çok eşdizimli aday üzerinde
        ac(pg, base, l["id"])
        n_acik = pg.locator("[data-test=intro-colloc] > ul.esdizim-liste > li").count()
        n_top = len(l.get("collocations") or [])
        check(n_acik == min(3, n_top), f"en çok 3 eşdizim açık ({n_acik}/{n_top}; {l['id']})")
        if n_top > 3:
            check(pg.inner_text("[data-test=esdizim-daha] > summary").strip() == f"Daha fazla ({n_top - 3})", "kalanı 'Daha fazla (n)'")
        r = olc(pg)
        check(r["alt"] + pay(r) <= r["ust"], f"tanıtım kartı düğmelere değmeden sığıyor (kart altı {r['alt']} px + {pay(r)} ≤ düğme üstü {r['ust']} px; düzen {r['duzen']}, {l['id']})")
        if shots: shot(pg, "t01-en-uzun-kart", full=False)
        # PM 7026866757: (1) örnek cümle tam genişlikte, hecelenmez; (2) "Başka cümle" ve "Daha fazla" aynı üslup;
        # (3) "Daha fazla" açılınca son satır görünür ve birincil düğmeyle kesişmez
        r = pg.evaluate("""() => { const p = document.querySelector('[data-test=intro-ex]'), k = p.closest('section.card'), cs = getComputedStyle(k);
          const ic = k.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          return { gen: Math.round(p.getBoundingClientRect().width), ic: Math.round(ic), hy: getComputedStyle(p.querySelector('[lang=de]')).webkitHyphens || getComputedStyle(p.querySelector('[lang=de]')).hyphens }; }""")
        check(abs(r["gen"] - r["ic"]) <= 2 and r["hy"] == "manual", f"örnek cümle tam genişlikte ve hecelenmez ({r})")
        if pg.locator("[data-test=baska-cumle]").count() and pg.locator("[data-test=esdizim-daha]").count():
            u = pg.evaluate("""() => ['[data-test=baska-cumle]', '[data-test=esdizim-daha] > summary'].map((q) => { const c = getComputedStyle(document.querySelector(q)); return [c.textDecorationLine, c.fontWeight, c.color]; })""")
            check(u[0] == u[1], f"'Başka cümle' ve 'Daha fazla' aynı üslupta ({u})")
        if pg.locator("[data-test=esdizim-daha]").count():
            pg.click("[data-test=esdizim-daha] > summary"); pg.wait_for_timeout(900)
            k = pg.evaluate("""() => { const li = document.querySelector('[data-test=esdizim-daha] li:last-child').getBoundingClientRect();
              const ust = Math.min(...[...document.querySelectorAll('.actionbar button')].map((b) => b.getBoundingClientRect().top));
              return { alt: Math.round(li.bottom), ust: Math.round(ust), gor: li.top >= 0 && li.bottom <= innerHeight }; }""")
            check(k["gor"] and k["alt"] <= k["ust"], f"'Daha fazla' açıkken son eşdizim satırı görünür, düğmelerin üstünde ({k})")
            if shots: shot(pg, "t02-daha-fazla-acik", full=False)
        b.close()
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
