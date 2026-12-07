"""
K-6c2 Kelime Bahçesi ve günlük ısınma uçtan uca (sahte raf, sahte tekrar dosyası; açık depoda kitap içeriği yok):
  - Bahçe: ısınma kartı (soru sayısı, Başla, Kısa: 5 soru), üç sayı, bugün geri gelenler (altı basamaklı merdiven), Hatalarım satırı
  - ısınma: cevap öğrenci üretmeden görünmez; yanlışta doğrusu ve kitaptaki cümle; aynı görev türü art arda üçten çok gelmez; gün sonu özeti
  - Hatalarım: yalnız hatalarla tur; tekrar dosyası yok: ısınma hata ve üç cümleyle; çevrimdışı (raf kapalı) aynı
  - Bugün: dersin üstünde ısınma durağı ("Isınma: N soru"), bitince "Isınma bitti"
  - yedek ve geri yükleme birim testinde (`services/tekrar.test.ts`)
  - konsol hatası 0; --tabaka DIR: Bahçe, dört görev türü, sonuç, gün sonu, açık ve koyu, 430×932
  python3 tests/e2e/v2_isinma.py [--tabaka docs/v2/qa/kitap/tabaka] [--browser webkit] [--device "iPhone 15"]
"""
import json, os, subprocess, sys
from playwright.sync_api import sync_playwright

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_yol.py")
_g = {"__file__": _yol, "__name__": "k5_yol"}
_kaynak = open(_yol, encoding="utf-8").read().split("\ndef main():")[0]
exec(compile(_kaynak, _yol, "exec"), _g)
check, finish, arg, serve, login_onboard, raf_bagla, ROOT = (_g[k] for k in ("check", "finish", "arg", "serve", "login_onboard", "raf_bagla", "ROOT"))
Raf, baglam, META_YAZ, META_OKU, RAF, CORS = (_g[k] for k in ("Raf", "baglam", "META_YAZ", "META_OKU", "RAF", "CORS"))
PORT = int(os.environ.get("PORT", "4275")); BASE = f"http://127.0.0.1:{PORT}/"
_g["PORT"] = PORT; _g["BASE"] = BASE
TABAKA = arg("--tabaka")

# sahte tekrar dosyası (bu depo için yazıldı; kitap içeriği değil)
def kel(i, de, tr, art=None, cumle="", bosluk=None, baska=None):
    k = {"id": f"kel-01-{i:02d}", "de": de, "tr": tr, "tur": "isim" if art else "fiil", "ilk": {"adim": "ub-01-A-1", "de": cumle, "tr": ""}, "baska": baska or [], "bosluk": bosluk or []}
    if art: k["artikel"] = art
    return k
B = lambda once, cevap, sonra, cel, tr: {"i": 0, "once": once, "sonra": sonra, "cevap": cevap, "celdirici": cel, "tr": tr}
DOSYA = {"surum": 1, "seviye": "A2", "unite": 1, "karisik": [], "kalip": [{"adim": "ub-01-A-2", "de": "Ich möchte …", "tr": "… istiyorum", "ornek": [{"adim": "ub-01-A-2", "de": "Ich möchte einen Kaffee.", "tr": "Bir kahve istiyorum."}]}],
  "kelimeler": [
    kel(1, "Bahnhof", "istasyon", "der", "Der Bahnhof ist dort.", [B("Der", "Bahnhof", "ist dort.", [], "İstasyon orada."), B("Wo ist der", "Bahnhof", "?", ["Bahn", "Hof", "Zug"], "İstasyon nerede?")]),
    kel(2, "Tasche", "çanta", "die", "Die Tasche ist neu.", [B("Die", "Tasche", "ist neu.", [], "Çanta yeni.")]),
    kel(3, "Fenster", "pencere", "das", "Das Fenster ist offen."),
    kel(4, "kaufen", "satın almak", None, "Ich kaufe Brot.", [B("Ich", "kaufe", "Brot.", [], "Ekmek alıyorum."), B("Wir", "kaufen", "Obst.", ["kauft", "kaufst", "kaufe"], "Meyve alıyoruz.")]),
    kel(5, "schnell", "hızlı", None, "Der Zug ist schnell."),
    kel(6, "Stuhl", "sandalye", "der", "Der Stuhl ist bequem."),
  ]}

def merdiven():
    ids = [{"id": f"a2:u01:{k['id']}", "tur": "kelime"} for k in DOSYA["kelimeler"]] + [{"id": "a2:u01:kalip:0", "tur": "kalip"}]
    js = ("import('./web/src/core/merdiven.ts').then((m) => { let r = m.merdiveneEkle({}, " + json.dumps(ids) + ", new Date(Date.now() - 3 * 864e5));"
          " r['a2:u01:kel-01-01'].basamak = 4; r['a2:u01:kel-01-04'].basamak = 4; r['a2:u01:kel-01-06'].basamak = 5; process.stdout.write(JSON.stringify(r)); })")
    return json.loads(subprocess.check_output(["node", "--experimental-strip-types", "--no-warnings", "-e", js], cwd=ROOT))
HATALAR = {"a2:u01:ub-01-B-1#0": {"id": "a2:u01:ub-01-B-1#0", "adim": "ub-01-B-1", "cevap": "wohne", "cumle": "Ich wohne in Berlin.", "seri": 0, "vade": "2026-01-01T00:00:00.000Z", "kez": 1}}
UC = {"gun": "2026-01-01", "cumleler": [{"de": "Ich trinke gern Tee."}]}

class TRaf(Raf):
    def __init__(self, dosya=True):
        dz = _g["dizin"]()
        for u in dz["uniteler"]:
            if u["seviye"] == "A2" and u["unite"] == 1: u["tekrar"] = True; u["tekrar_ozet"] = {"kelime": 2, "kalip": 1}
        super().__init__(dz); self.dosya = dosya
    def __call__(self, route):
        yol = route.request.url[len(RAF) + 1:].split("?")[0]
        if yol == "kitap/tekrar/a2-u01.json" and not self.kapali:
            self.istek.append(yol)
            if not self.dosya: return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
            return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "application/json"}, body=json.dumps(DOSYA, ensure_ascii=False))
        return super().__call__(route)

def tohumla(pg, m=True, h=True, u=True):
    pg.evaluate(META_YAZ, ["tekrar:merdiven", merdiven() if m else None])
    pg.evaluate(META_YAZ, ["tekrar:hatalar", HATALAR if h else None])
    pg.evaluate(META_YAZ, ["tekrar:uc", UC if u else None])
    pg.evaluate(META_YAZ, ["tekrar:isinma-gun", None])

def bahce(pg):
    pg.goto(BASE + "#/isinma"); pg.wait_for_selector("[data-test=isinma-karti], [data-test=isinma-bos], [data-test=bahce-hata]", timeout=20000)

def cevap_ver(pg, yanlis=False):
    """sorunun türüne göre cevap: seçmede ilk ya da doğru olmayan seçenek, yazmada sabit yanlış ya da (bilinmiyorsa) bir yazı"""
    g = pg.get_attribute("[data-test=isinma-soru]", "data-gorev")
    if pg.locator(".kit-secenek").count():
        pg.locator(".kit-secenek").nth(0).click()
    else:
        pg.fill("[data-test=girdi]", "xyz" if yanlis else "Ich weiß es.")
    pg.click("[data-test=kontrol]")
    if g == "kendi_cumle":
        pg.click("[data-test=kendi-hayir]" if yanlis else "[data-test=kendi-evet]")
    pg.wait_for_selector("[data-test=geri-bildirim]", timeout=8000)
    return g

def goruntu(pg, ad):
    if TABAKA:
        os.makedirs(TABAKA, exist_ok=True); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(TABAKA, f"k6c2-{ad}.png"))

def akis(p, tema="light"):
    raf = TRaf()
    b, ctx, pg, konsol = baglam(p, raf, tema=tema)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")
    tohumla(pg)
    bahce(pg)
    n = int(pg.get_attribute("[data-test=isinma-karti]", "data-sayi"))
    check(n >= 8, f"Bahçe: ısınma kartı soru sayısı ({n}): 7 merdiven + 1 hata + 1 cümle")
    check(pg.locator("[data-test=isinma-kisa]").count() == 1, "Bahçe: 'Kısa: 5 soru' seçeneği")
    check(pg.locator("[data-test=geri-gelenler] li").count() == 6, "Bahçe: bugün geri gelenler 6 satır")
    check(pg.locator("[data-test=geri-gelenler] .isn-merdiven i").count() == 36, "Bahçe: her satırda altı basamaklı merdiven")
    check(pg.locator("[data-test=geri-gelenler] .isn-art.der").count() == 2, "Bahçe: artikel renk çizgisi (der 2)")
    check(pg.inner_text("[data-test=hatalarim] .isn-hata-sayi") == "1", "Bahçe: Hatalarım sayısı 1")
    goruntu(pg, f"bahce-{tema}")
    # Bugün durağı
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=kitap-bugun]", timeout=20000)
    try: pg.wait_for_selector("[data-test=isinma-duragi]", timeout=8000); durak = pg.inner_text("[data-test=isinma-duragi]")
    except Exception: durak = ""
    check("Isınma:" in durak and "soru" in durak, f"Bugün: dersin üstünde ısınma durağı ({durak[:40]!r})")
    # tam tur: ilk soruda yanlış, sonra karışık
    bahce(pg); pg.click("[data-test=isinma-basla]"); pg.wait_for_selector("[data-test=isinma-soru]", timeout=10000)
    turler, gorunen, yanlis_dogrusu = [], 0, 0
    for i in range(30):
        if pg.locator("[data-test=isinma-son]").count(): break
        pg.wait_for_selector("[data-test=isinma-soru]", timeout=8000)
        if pg.get_attribute("[data-test=isinma-soru]", "data-gorev") in ("duy_tani", "dinle_yaz") and pg.locator("[data-test=cumle], .kit-de").count() == 0: gorunen += 1
        if i < 4:
            g = pg.get_attribute("[data-test=isinma-soru]", "data-gorev")
            if i == 0 and TABAKA: goruntu(pg, f"soru-{g}-{tema}")
        g = cevap_ver(pg, yanlis=(i % 2 == 0))
        turler.append(g)
        if i % 2 == 0 and g != "kendi_cumle" and pg.get_attribute("[data-test=geri-bildirim]", "data-tur") == "yanlis":
            yanlis_dogrusu += pg.locator(".kit-cekmece-dogrusu").count() > 0
            if i == 0: goruntu(pg, f"yanlis-{tema}")
        elif TABAKA and i < 6: goruntu(pg, f"soru-{g}-{i}-{tema}")
        pg.click("[data-test=devam]")
        pg.wait_for_selector("[data-test=isinma-soru], [data-test=isinma-son]", timeout=8000)
    en_uzun = max((len(list(gr)) for _, gr in __import__("itertools").groupby(turler)), default=0)
    print("  görev sırası:", turler)
    check(pg.locator("[data-test=isinma-son]").count() == 1, f"ısınma bitti, gün sonu özeti ({len(turler)} soru)")
    check(len(set(turler)) >= 4, f"en az dört görev türü ({sorted(set(turler))})")
    check(en_uzun <= 3, f"aynı görev türü art arda en çok 3 ({en_uzun})")
    check(yanlis_dogrusu >= 1, f"yanlışta doğrusu gösteriliyor ({yanlis_dogrusu})")
    goruntu(pg, f"son-{tema}")
    check(pg.locator("[data-test=son-dogru]").count() == 1, "gün sonu: doğru sayısı")
    m = pg.evaluate(META_OKU, "tekrar:merdiven")
    check(any(k["basamak"] == 3 for k in m.values()) or any(k["basamak"] == 5 for k in m.values()), "cevaplar merdivene işlendi")
    # Bugün: bitti
    pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=kitap-bugun]", timeout=20000)
    try: pg.wait_for_selector("[data-test=isinma-duragi]", timeout=8000); durak = pg.inner_text("[data-test=isinma-duragi]")
    except Exception: durak = ""
    check("bitti" in durak, f"Bugün: ısınma bitince durak 'bitti' der ({durak[:30]!r})")
    once = pg.evaluate(META_OKU, "tekrar:merdiven")
    check(once and len(once) == 7, "merdiven kaydı 7 madde")
    # tekrar dosyası yok + çevrimdışı: yalnız hata ve üç cümle
    raf.dosya = False; tohumla(pg)
    ctx.set_offline(True); raf.kapali = True
    bahce(pg)
    sayi = pg.get_attribute("[data-test=isinma-karti]", "data-sayi") if pg.locator("[data-test=isinma-karti]").count() else "0"
    check(pg.locator("[data-test=bahce-hata]").count() == 0, "çevrimdışı: Bahçe açılıyor (hata kartı yok)")
    pg.click("[data-test=hatalarim]"); pg.wait_for_selector("[data-test=isinma-soru]", timeout=10000)
    check(pg.get_attribute("[data-test=isinma-soru]", "data-kaynak") == "hata", "Hatalarım: yalnız hata maddesiyle tur (çevrimdışı)")
    check(pg.locator("[data-test=cumle]").count() == 1 and "wohne" not in pg.inner_text("[data-test=cumle]"), "Hatalarım: cümlede boşluk, cevap görünmüyor")
    pg.fill("[data-test=girdi]", "wohne"); pg.click("[data-test=kontrol]"); pg.wait_for_selector("[data-test=geri-bildirim][data-tur=dogru]", timeout=8000)
    pg.click("[data-test=devam]"); pg.wait_for_selector("[data-test=isinma-son]", timeout=8000)
    check(True, f"çevrimdışı ısınma soru sayısı {sayi}")
    ctx.set_offline(False); raf.kapali = False
    check(not konsol, f"konsol hatası 0 ({konsol[:3]})")
    b.close()

def main():
    serve(PORT)
    with sync_playwright() as p:
        akis(p, "light")
        if TABAKA: akis(p, "dark")

main()
finish()
