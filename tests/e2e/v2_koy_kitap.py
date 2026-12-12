"""
K-14b Köy ve Mekân (kitap yolu) uçtan uca (sahte raf, sahte `kitap/koy.json`; açık depoda kitap içeriği yok). Altı akış:
  1. Köy → mekân → konuşma → yıldız → Köy (yıldız mekânda ve Köy kartında görünür; merdiven kaydı birim testinde)
  2. kilitli mekân neyle açılacağını söyler (kartta, dokununca ve adresle açılınca)
  3. yapay zekâ payı dolu → hazır konuşma; yıldız yine verilir
  4. çevrimdışı: Köy ve mekân cihazdaki kopyayla açılır, konuşma görev kartı çevrimdışı notuyla
  5. `koy.json` yok: Köy yalnız Bahçe kısayolu ve "İlk mekân Ders 1 bitince açılır" ile; Marktplatz yok
  6. kitap yolu açıkken eski dükkânlar yok; sekme çubuğu yalnız dört ana ekranda (Bugün, Yol, Köy, Ben)
  Ayrıca: 375×667'de mekânın ana eylemi kaydırmasız; ölçü (taşma, 44 px, kontrast); konsol hatası 0.
  --out DIR: k14b-koy-{light,dark}.png, k14b-mekan-{light,dark}.png (430×932)
  python3 tests/e2e/v2_koy_kitap.py [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k14b]
"""
import json, os, sys
from playwright.sync_api import sync_playwright

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_yol.py")
_g = {"__file__": _yol, "__name__": "k5_yol"}
_kaynak = open(_yol, encoding="utf-8").read().split("\ndef main():")[0]
exec(compile(_kaynak, _yol, "exec"), _g)
check, finish, arg, serve, login_onboard, raf_bagla, launch, new_page = (_g[k] for k in ("check", "finish", "arg", "serve", "login_onboard", "raf_bagla", "launch", "new_page"))
Raf, baglam, ilerleme_yaz, tum_ids, PAKETLER, META_OKU, RAF, CORS, olc, DENETIM, ERR = (_g[k] for k in ("Raf", "baglam", "ilerleme_yaz", "tum_ids", "PAKETLER", "META_OKU", "RAF", "CORS", "olc", "DENETIM", "ERR"))
PORT = int(os.environ.get("PORT", "4277")); BASE = f"http://127.0.0.1:{PORT}/"
_g["PORT"] = PORT; _g["BASE"] = BASE
OUT = arg("--out", None)
A1 = PAKETLER["a1/u01/paket.json"]

KALIP = ["Ich nehme einen Tee.", "Was kostet das?", "Zahlen, bitte."]
def kon(i, mekan, unite, ad):
    return {"id": f"a1-u{unite:02d}-k{i}", "mekan": mekan, "paket": f"a1-u{unite:02d}", "adim": f"kb-{unite:02d}-A-{i}", "seviye": "A1", "unite": unite,
            "ad_tr": ad, "durum_tr": f"{ad}. Sahte durum.", "rol_ogrenci_tr": "Müşterisin; sipariş verirsin.", "rol_partner_tr": "Garsondur; siparişi alır.",
            "acilis_de": "Hallo! Was darf es sein?", "hedef_kalip_de": KALIP, "en_az_tur": 2, "arama": False, "sure_sn": 150}
KOY = {"surum": 1, "konusmalar": [kon(1, "kafe", 1, "Kafede sipariş ver"), kon(2, "praxis", 3, "Randevu al")], "mekanlar": [
    {"id": "kafe", "ad_de": "Café", "yer_tr": "Kafe", "acilis": {"seviye": "A1", "unite": 1}, "renk": {"yazi": "#F5C98A", "zemin": "#3A2A16"}, "sahne": "kafe",
     "karakter": "ch:kraus", "karakterler": ["ch:kraus", "ch:popescu"], "konusma": ["a1-u01-k1"], "kalip": []},
    {"id": "praxis", "ad_de": "Praxis", "yer_tr": "Muayenehane", "acilis": {"seviye": "A1", "unite": 3}, "renk": {"yazi": "#7BE3D4", "zemin": "#12544D"}, "sahne": "praxis",
     "karakter": "ch:weber", "karakterler": ["ch:weber"], "konusma": ["a1-u03-k2"], "kalip": []}]}

class KoyRaf(Raf):
    def __init__(self, koy=KOY):
        super().__init__(); self.koy = koy
    def __call__(self, route):
        yol = route.request.url[len(RAF) + 1:].split("?")[0]
        if yol == "kitap/koy.json" and not self.kapali:
            if self.koy is None: return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")   # 5. akış: rafta Köy dosyası yok
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(self.koy))
        return super().__call__(route)

def hazirla(p, tema="light", koy=KOY, on=None, vp=None):
    raf = KoyRaf(koy)
    b, ctx, pg, konsol = baglam(p, raf, tema=tema)
    if on: ctx.add_init_script(on)
    if vp: pg.set_viewport_size(vp)
    login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
    ilerleme_yaz(pg, "A1", 1, tum_ids(A1))   # A1 ders 1 bitti → Café açık, Praxis (ders 3) kilitli
    return raf, b, ctx, pg, konsol

def git(pg, adres, sec):
    pg.goto(BASE + "#/" + adres); pg.wait_for_selector(sec, timeout=20000)
def sekme(pg): return pg.locator(".tabbar").count()
def foto(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(OUT, ad))
def konsol_temiz(konsol, ne):
    check(not konsol, f"{ne}: konsol hatası 0 ({konsol[:2]})")

def akis1(p, tema):
    raf, b, ctx, pg, konsol = hazirla(p, tema)
    git(pg, "koy", "[data-test=koy-izgara]")
    kafe = pg.locator("[data-test=koy-mekan][data-mekan=kafe]")
    check(kafe.get_attribute("data-hal") == "yeni" and "1 konuşma · yeni" in kafe.inner_text(), f"{tema}/1: Café açık ve yeni ({kafe.inner_text()!r})")
    check(sekme(pg) == 1, f"{tema}/1: Köy'de sekme çubuğu var")
    check(pg.locator("[data-test=koy-pazar]").count() == 1 and pg.locator("[data-test=koy-bahce]").count() == 1, f"{tema}/1: Bahçe ve Marktplatz satırı")
    olc(pg, "[data-test=koy-kitap]", f"{tema}/Köy")
    foto(pg, f"k14b-koy-{tema}.png")
    kafe.click(); pg.wait_for_selector("[data-test=koy-mekan-ekrani][data-mekan=kafe]")
    check(sekme(pg) == 0, f"{tema}/1: mekânda sekme çubuğu yok, geri düğmesi var ({pg.locator('[data-test=mekan-geri]').count()})")
    check(pg.locator("[data-test=koy-konusma]").count() == 1 and pg.locator("[data-test=mekan-kaliplar] .kit-cip").count() == 3, f"{tema}/1: bir konuşma, üç kalıp")
    check(pg.locator("[data-test=mekan-bas] .kit-yuz").count() >= 1, f"{tema}/1: konuşanın yüzü var")
    olc(pg, "[data-test=koy-mekan-ekrani]", f"{tema}/Mekân")
    foto(pg, f"k14b-mekan-{tema}.png")
    pg.click("[data-test=koy-konusma]")
    pg.wait_for_selector("[data-test=kitap-adim][data-tur=partner]", timeout=20000)
    pg.click("[data-test=kontrol]")
    for s in KALIP[:2]:
        pg.fill("[data-test=answer]", s); pg.click("[data-test=submit]"); pg.wait_for_timeout(400)
    pg.wait_for_selector("[data-test=partner-bitir]", timeout=15000); pg.click("[data-test=partner-bitir]")
    pg.wait_for_selector("[data-test=partner-rapor]", timeout=20000); pg.click("[data-test=kontrol]:has-text('Devam')", timeout=20000)
    pg.wait_for_selector("[data-test=koy-sonuc]", timeout=15000)
    y = int(pg.get_attribute("[data-test=koy-sonuc]", "data-yildiz"))
    check(1 <= y <= 3 and pg.locator("[data-test=koy-sonuc] [data-test=yildiz] i.dolu").count() == y, f"{tema}/1: sonuçta {y} yıldız")
    kayit = pg.evaluate(META_OKU, "koy:yildiz") or {}
    check((kayit.get("a1-u01-k1") or {}).get("yildiz") == y, f"{tema}/1: yıldız kaydı ekrandan önce yazıldı ({kayit})")
    pg.click("[data-test=sonuc-don]"); pg.wait_for_selector("[data-test=koy-mekan-ekrani]")
    check(pg.get_attribute("[data-test=koy-konusma] [data-test=yildiz]", "data-yildiz") == str(y), f"{tema}/1: mekânda konuşmanın yıldızı {y}")
    pg.click("[data-test=mekan-geri]"); pg.wait_for_selector("[data-test=koy-izgara]")
    check(f"{y} yıldız" in pg.inner_text("[data-test=koy-mekan][data-mekan=kafe]"), f"{tema}/1: Köy kartında {y} yıldız")
    # 2: kilitli mekân
    pr = pg.locator("[data-test=koy-mekan][data-mekan=praxis]")
    check(pr.get_attribute("data-hal") == "kilitli" and "Ders 3 bitince açılır" in pr.inner_text(), f"{tema}/2: kilitli kart neyle açılacağını söylüyor")
    pr.click(); pg.wait_for_selector("[data-test=bildirim]")
    check("Ders 3 bitince açılır" in pg.inner_text("[data-test=bildirim]") and "/koy" in pg.url and "/m/" not in pg.url, f"{tema}/2: dokununca tek satır, sayfa değişmedi")
    git(pg, "koy/m/praxis", "[data-test=mekan-kilitli]")
    check(pg.locator("[data-test=koy-konusma]").count() == 0 and pg.locator("[data-test=mekan-serbest]").count() == 0, f"{tema}/2: kilitli mekânda konuşma ve ana eylem yok")
    git(pg, "koy/k/a1-u03-k2", "[data-test=konusma-yok]")
    check(True, f"{tema}/2: kilitli konuşma adresle açılmaz")
    # 6: eski akışlar ve sekme çubuğu
    git(pg, "koy", "[data-test=koy-izgara]")
    check(pg.locator(".koy-izgara, [data-test=koy-telefon], a[href^='#/learn'], a[href^='#/scenario']").count() == 0, f"{tema}/6: eski dükkân ve gün akışı bağlantısı 0")
    for adres, sec, var in (("", "[data-test=bugun-bos], [data-test=bugun-ders], .kb-bas", 1), ("yol", ".ky-bas", 1), ("ben", ".ben", 1), ("koy/m/kafe", "[data-test=koy-mekan-ekrani]", 0), ("isinma", "[data-test=bahce]", 0)):
        git(pg, adres, sec); pg.wait_for_timeout(200)
        check(sekme(pg) == var, f"{tema}/6: #/{adres} sekme çubuğu {'var' if var else 'yok'}")
    konsol_temiz(konsol, f"{tema}/1-2-6"); b.close()

def akis3(p):
    az = "try { localStorage.setItem('dw:yzpay', JSON.stringify({ pay: { gun: new Date().toISOString().slice(0, 10), istek: 360, sinir: 400, kalan: 40 } })); } catch (e) {}"
    raf, b, ctx, pg, konsol = hazirla(p, on=az)
    git(pg, "koy/k/a1-u01-k1", "[data-test=kitap-adim][data-tur=partner]")
    check(pg.locator("[data-test=gorev-karti] [data-test=hazir-not]").count() == 1, "3: pay dolu → görev kartında hazır konuşma notu")
    pg.click("[data-test=kontrol]")
    for _ in range(4):
        if pg.locator("[data-test=hazir-bitti]").count(): break
        pg.wait_for_selector("[data-test=hazir-tur]")
        k = pg.get_attribute("[data-test=hazir-tur]", "data-kalip")
        pg.fill("[data-test=answer]", k); pg.click("[data-test=submit]")
        pg.wait_for_function("(k) => { const e = document.querySelector('[data-test=hazir-tur]'); return !e || e.dataset.kalip !== k; }", arg=k, timeout=10000)
    pg.wait_for_selector("[data-test=hazir-bitti]"); pg.click("[data-test=kontrol]")
    pg.wait_for_selector("[data-test=partner-rapor] [data-test=rapor-yerel]", timeout=15000)
    pg.click("[data-test=kontrol]:has-text('Devam')"); pg.wait_for_selector("[data-test=koy-sonuc]", timeout=15000)
    check(pg.get_attribute("[data-test=koy-sonuc]", "data-yildiz") == "3", f"3: hazır konuşmada da yıldız verildi ({pg.get_attribute('[data-test=koy-sonuc]', 'data-yildiz')})")
    konsol_temiz(konsol, "3"); b.close()

def akis4(p):
    raf, b, ctx, pg, konsol = hazirla(p)
    git(pg, "koy", "[data-test=koy-izgara]")   # çevrimiçi ilk açılış: koy.json ve dizin cihaza yazılır
    raf.kapali = True; ctx.set_offline(True)
    pg.evaluate("() => { location.hash = '#/yol'; }"); pg.wait_for_timeout(300)
    pg.evaluate("() => { location.hash = '#/koy'; }"); pg.wait_for_selector("[data-test=koy-izgara]", timeout=20000)
    check(pg.get_attribute("[data-test=koy-mekan][data-mekan=kafe]", "data-hal") == "yeni", "4: çevrimdışı Köy cihazdaki kopyayla, Café açık")
    pg.evaluate("() => { location.hash = '#/koy/k/a1-u01-k1'; }"); pg.wait_for_selector("[data-test=gorev-karti]", timeout=20000)
    check("İnternet yok" in pg.inner_text("[data-test=gorev-karti]"), "4: çevrimdışı konuşma: görev kartında tek satır not, kart açık")
    ctx.set_offline(False)
    yeni = [x for x in konsol if "raf.test" not in x and "Failed to load resource" not in x]
    check(not yeni, f"4: uygulama konsol hatası 0 ({yeni[:2]})"); b.close()

def akis5(p):
    raf, b, ctx, pg, konsol = hazirla(p, koy=None)
    git(pg, "koy", "[data-test=koy-bos]")
    check("İlk mekân Ders 1 bitince açılır" in pg.inner_text("[data-test=koy-bos]"), "5: koy.json yok → ilk mekân satırı")
    check(pg.locator("[data-test=koy-bahce]").count() == 1 and pg.locator("[data-test=koy-pazar]").count() == 0 and pg.locator("[data-test=koy-mekan]").count() == 0, "5: yalnız Bahçe kısayolu")
    yeni = [x for x in konsol if "koy.json" not in x and "404" not in x]
    check(not yeni, f"5: konsol hatası 0 ({yeni[:2]})"); b.close()

def kucuk_ekran(p):
    raf, b, ctx, pg, konsol = hazirla(p, vp={"width": 375, "height": 667})
    git(pg, "koy/m/kafe", "[data-test=mekan-serbest]")
    r = pg.evaluate("() => { const e = document.querySelector('[data-test=mekan-serbest]').getBoundingClientRect(); return [e.top, e.bottom, innerHeight, document.documentElement.scrollWidth - innerWidth]; }")
    check(r[0] >= 0 and r[1] <= r[2] and r[3] <= 0, f"375×667: mekânın ana eylemi kaydırmasız görünür, yatay taşma yok ({r})")
    git(pg, "koy", "[data-test=koy-izgara]")
    check(pg.evaluate("() => document.documentElement.scrollWidth - innerWidth") <= 0, "375×667: Köy'de yatay taşma yok")
    konsol_temiz(konsol, "375×667"); b.close()

def main():
    with sync_playwright() as p:
        serve(PORT)
        for tema in ("light", "dark"): akis1(p, tema)
        akis3(p); akis4(p); akis5(p); kucuk_ekran(p)
        d = DENETIM
        check(not d["kucuk"], f"44 px altı hedef 0 ({d['kucuk'][:3]})")
        check(not d["yatay"], f"yatay taşma 0 ({d['yatay']})")
        check(not d["kontrast"], f"kontrast AA ({d['kontrast'][:4]})")
        print(f"ölçülen ekran {d['ekran']}, Almanca en büyük {d['almanca_en_buyuk']}, tek eylem {d['tek_eylem']}, boş bant {d['bos_bant']}")
    finish()

if __name__ == "__main__":
    main()
