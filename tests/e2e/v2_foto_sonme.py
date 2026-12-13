"""
K-105: kelime tanıtımında fotoğraf gelince kart "tam" düzenden "kare" düzene geçer; `Photo` sökülüp yeniden kurulur. Yeni bileşen
boş başlayıp fotoğrafı yeniden çözüyordu: resim bir an kayboluyor, yeniden yükleniyordu (göz kırpması; denetimde `v2_foto.py`
"raf-cachesiz açık" savı bu boşluğa denk geldi). Artık çözülmüş sonuç yer anahtarıyla saklanır; yeniden kurulan bileşen ilk çizimde onu kullanır.
  - açık fotoğraf (foto.json) ve raf fotoğrafı (anahtarla, blob:) için: kart açılışından 50 ms aralıkla iz; resim ilk görününce 3 sn daha
  - "tam"dan "kare"ye geçiş izde görülmeli (görülmezse sav düşer: test bir şey sınamamış olur)
  - ilk görünüşten sonra resimsiz an 0; görünür olmuş resmin saydama dönmesi 0; adres değişmez
python3 tests/e2e/v2_foto_sonme.py [--browser webkit] [--device "iPhone 15 Pro Max"]
"""
import base64, json
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, raf_bagla

PORT = 4300
JPEG = base64.b64decode("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=")
KAYIT = {"lx:Montag#kart": {"src": "https://foto.example/montag.jpg", "sinif": "acik", "yazar": "Örnek Yazar", "lisans": "CC BY 2.0",
                            "lisans_url": "https://creativecommons.org/licenses/by/2.0", "sayfa": "https://commons.wikimedia.org/wiki/File:X.jpg"}}
ARALIK, SURE = 50, 3000

# Kart açılır açılmaz 50 ms'de bir kelime tanıtımının fotoğraf alanı okunur; resim ilk görününce 3 sn daha sürer
IZ = """(() => {
  const ARALIK = %d, SURE = %d; let ilk = null, sayac = 0;
  window.__fotoIz = [];
  // 50 ms örnekleme iki çizim arasındaki kısa boşluğu kaçırabilir: her DOM değişikliğinden sonra da bakılır (düzen geçişi, resimsiz an)
  window.__fotoOlay = { duzenler: [], resimsiz: [], gorulen: false };
  const o = new MutationObserver(() => {
    if (window.__fotoIzBitti) { o.disconnect(); return; }
    const kart = document.querySelector('[data-test=garden-intro] [data-duzen]');
    if (!kart) return;
    const ol = window.__fotoOlay, d = kart.dataset.duzen;
    if (ol.duzenler[ol.duzenler.length - 1] !== d) ol.duzenler.push(d);
    const i = kart.querySelector('[data-test=foto] img');
    if (i && i.getAttribute('src')) ol.gorulen = true;
    else if (ol.gorulen) ol.resimsiz.push(Math.round(performance.now()));
  });
  o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-duzen', 'src'] });
  const t = setInterval(() => {
    const kart = document.querySelector('[data-test=garden-intro] [data-duzen]');
    if (!kart) return;
    const f = kart.querySelector('[data-test=foto]'); const i = f && f.querySelector('img');
    if (i && !i.__iz) i.__iz = ++sayac;
    const kayit = { t: Math.round(performance.now()), duzen: kart.dataset.duzen, img: !!i, src: i ? i.getAttribute('src') : null,
      hazir: f ? f.dataset.hazir : null, opak: i ? +getComputedStyle(i).opacity : 0, kimlik: i ? i.__iz : 0, kaynak: f ? f.dataset.kaynak : null };
    if (ilk === null && kayit.img && kayit.src) ilk = kayit.t;
    window.__fotoIz.push(kayit);
    if (ilk !== null && kayit.t - ilk >= SURE) { clearInterval(t); window.__fotoIzBitti = true; }
  }, ARALIK);
})();""" % (ARALIK, SURE)


def raf_isleyici(r):
    u = r.request.url
    if u.endswith("/saglik.txt"):
        return r.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "X-Raf", "X-Raf": "1"}, body="ok")
    if u.endswith("/kayit.json"):
        return r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
                         body=json.dumps({"surum": 1, "kart": {"lx:Montag#kart": {"dosya": "foto/m.jpg", "yazar": "Raf Yazarı", "lisans": "Pixabay İçerik Lisansı", "sayfa": "https://raf-kaynak.example/1", "sinif": "kapali"}}}))
    return r.fulfill(status=200, content_type="image/jpeg", headers={"Access-Control-Allow-Origin": "*"}, body=JPEG)


def incele(ad, iz_tum, olay):
    # kart açılışından itibaren alınır (düzen geçişi görülsün); resim savları ilk görünüşten sonrası için
    ilk = next((i for i, k in enumerate(iz_tum) if k["img"] and k["src"]), len(iz_tum))
    duzenler_tum = [k["duzen"] for k in iz_tum]
    iz = iz_tum[ilk:]
    duzenler = [k["duzen"] for k in iz]
    dz = olay.get("duzenler") or duzenler_tum
    gecis = "tam" in dz and "kare" in dz and dz.index("kare") > dz.index("tam")
    resimsiz = [k["t"] for k in iz if not k["img"] or not k["src"]] + list(olay.get("resimsiz") or [])
    gorundu = False; sondu = []
    for k in iz:
        if k["img"] and k["opak"] >= 0.99: gorundu = True
        elif gorundu: sondu.append(k["t"])
    adresler = sorted({k["src"] for k in iz if k["src"]})
    kimlikler = sorted({k["kimlik"] for k in iz if k["kimlik"]})
    sure = (iz[-1]["t"] - iz[0]["t"]) if iz else 0
    print(f"  {ad}: {len(iz)} örnek, {sure} ms; düzen {duzenler[0] if iz else None} → {duzenler[-1] if iz else None}; resim öğesi {len(kimlikler)}; adres {adresler}")
    check(len(iz) >= SURE // ARALIK // 2 and sure >= SURE - ARALIK, f"{ad}: 3 sn iz alındı ({len(iz)} örnek, {sure} ms)")
    check(gecis, f"{ad}: izde 'tam'dan 'kare'ye geçiş görüldü (yoksa bu test bir şey sınamamış olur; DOM'da düzen sırası {dz}, resimden önce {ilk} örnek)")
    check(not resimsiz, f"{ad}: ilk görünüşten sonra resimsiz an 0 (50 ms örnek + her DOM değişikliği) ({len(resimsiz)} örnek: {resimsiz[:5]})")
    check(not sondu, f"{ad}: görünür olmuş resim saydama dönmedi ({len(sondu)} örnek: {sondu[:5]})")
    check(len(adresler) == 1, f"{ad}: resmin adresi değişmedi ({adresler})")
    return {"gecis": gecis, "resimsiz": len(resimsiz), "sondu": len(sondu), "oge": len(kimlikler)}


def main():
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for durum in ("acik", "raf"):
            b, ctx = launch(p); pg = new_page(ctx)
            hatalar = []
            pg.on("pageerror", lambda e: hatalar.append(str(e)))
            pg.route("**/foto.json", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"surum": 1, "foto": KAYIT})))
            pg.route("https://foto.example/**", lambda r: r.fulfill(status=200, content_type="image/jpeg", body=JPEG))
            rafk = "https://raf-sonme.test"
            if durum == "raf": pg.route(f"{rafk}/**", raf_isleyici)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            if durum == "raf":
                check(raf_bagla(pg, base, rafk) == "bagli", "raf: Profil 'Bağlandı'")
            pg.goto(base + "#/today"); pg.wait_for_selector("[data-tab=today]")
            pg.evaluate(IZ)
            pg.goto(base + "#/garden/1"); pg.wait_for_selector("[data-test=garden-intro]", timeout=15000)
            try: pg.wait_for_function("() => window.__fotoIzBitti === true", timeout=25000)
            except Exception: pass
            iz = pg.evaluate("() => window.__fotoIz || []")
            r = incele(durum, iz, pg.evaluate("() => window.__fotoOlay || {}"))
            if durum == "raf":
                check(any((k["src"] or "").startswith("blob:") and k["kaynak"] == "raf" for k in iz), "raf: resim raftan (blob:, data-kaynak=raf)")
            else:
                check(all(k["kaynak"] == "secim" for k in iz if k["img"]), "açık: resim seçilmiş açık fotoğraf (data-kaynak=secim)")
            check(not hatalar, f"{durum}: sayfa hatası yok ({hatalar[:2]})")
            print(f"  {durum}: {r}")
            b.close()
    srv.shutdown()
    finish()


if __name__ == "__main__":
    main()
