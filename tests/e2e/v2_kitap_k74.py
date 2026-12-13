"""
K-74: öğrenci gözü yürüyüşünün oynatıcı bulguları, gerçek rafla (A1 ders 1 ve 2) ve Ayarlar. Her denetim kusurun görüldüğü
adımı doğrudan açar (`#/kitap/<seviye>/<ünite>/<bölüm>` + e2e ekran bayrağı); ekran sırası paketten hesaplanır.
  1. tablo (`kb-01-A-2b`): "Auf Wiedersehen" ve "Hallo!, Willkommen!" tek hücrede; "A" ve "B" sütun başı görünür
  2. kart havuzu (`kb-01-A-2b`): ilk öğe doğru cevaplanınca kullanılan kart ikinci öğenin havuzunda yok
  3. dikte (`ek-01-A-03`): "1 / N. cümle" göstergesi ve kelime sayısı o anki cümleden
  4. yönerge (`ek-01-A-03`): başlık "1.." ya da sayıyla bitmez
  5. soru başlığı (`kb-02-HIKAYE-1b`; `kb-01-HIKAYE-2`nin sorusu K-75'te yönergeye taşındı): seçeneklerin üstünde ve hiçbir seçenek onu örtmez
  6. eşleştirme (`kb-01-HIKAYE-1`): uzun taraf liste, kart öbeğiyle üst üste binmez
  7. gölge tekrar (`ub-01-…` tekrarla): "Söyledim" sonucunda "Örnek cevap"/"Şimdi örneğe bak" yok
  8. Ayarlar: kayıtlı 100 dk en yakın seçenekte (90) seçili, "Şu an 100 dk" yazısı yok
  9. tahmin (rafın A1 derslerinde, ders sırasıyla, çoktan seçmeli İLK tahmin adımı; K-99: sabit kimlik içerik değişince kayboluyordu):
     yanlış tahmin "olmadı" sayılmaz; böyle adım yoksa ya da adım seçim cevabı vermiyorsa `not:` yazılır, denetim atlanır
  python3 tests/e2e/v2_kitap_k74.py --raf ../dw-medya [--browser webkit --device "iPhone 15 Pro Max"]
Açık depoda paket yoktur: `--raf` verilmezse betik "atlandı" der ve başarıyla biter.
"""
import os, sys, re, glob, json, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, BROWSER

RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_k74: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4274"))
OUT = arg("--out")
RAF = "https://raf.test"
BASE = f"http://127.0.0.1:{PORT}/"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
DOKUN = BROWSER == "webkit" or "--dokun" in sys.argv
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}

def raf(route):
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam): return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    with open(tam, "rb") as f: govde = f.read()
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=govde)

def bas(pg, sel):
    if DOKUN: pg.locator(sel).first.tap()
    else: pg.locator(sel).first.click()

PAKET = {}
def paket(yol):
    if yol not in PAKET:
        p = os.path.join(RAF_KOK, yol, "paket.json")
        PAKET[yol] = json.load(open(p, encoding="utf-8")) if os.path.isfile(p) else None
    return PAKET[yol]

def oge_sayisi(g):
    t = g["tur"]
    if t in ("bosluk", "sec"): return len(g["ogeler"])
    if t == "dikte": return len(g["cumleler"])
    if t == "tekrarla": return len(g["satirlar"])
    return 1

def yer(pk, aid, oge=0):
    """adımın bölümü ve bölümdeki ekran sırası (`kitapOyna.ekranlar` ile aynı)"""
    for b in pk["bolumler"]:
        n = 0
        for a in b["adimlar"]:
            if a["id"] == aid: return b["harf"], n + oge, a
            n += oge_sayisi(a["govde"])
    raise KeyError(aid)

def ac(pg, yol, aid, oge=0):
    pk = paket(yol); harf, ekran, a = yer(pk, aid, oge)
    pg.goto("about:blank"); pg.goto(BASE)
    pg.evaluate(f"() => sessionStorage.setItem('e2e-kitap-ekran', '{ekran}')")
    pg.goto("about:blank"); pg.goto(f"{BASE}#/kitap/{pk['seviye']}/{pk['unite']}/{harf}")
    pg.wait_for_selector(f"[data-test=kitap-adim][data-adim='{aid}']", timeout=20000)
    pg.wait_for_timeout(400)
    return a

def cek(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k74-{ad}.png"))

def cevap(pg):
    e = pg.locator("[data-test=e2e-cevap]")
    return json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak"))

def tahmin_adimi():
    """`web/src/core/kitapOyna.ts` `tahminAdimi` kuralı, çoktan seçmeli adımla sınırlı: Türkçe yönerge "tahmin et" der ve Almanca
    yönerge "Was meinen/denken Sie" taşır ya da Türkçe yönerge "dinlemeden" der. Rafın A1 derslerinde ders sırasıyla ilk adım."""
    for p in sorted(glob.glob(os.path.join(RAF_KOK, "a1", "u*", "paket.json"))):
        yol = os.path.relpath(os.path.dirname(p), RAF_KOK).replace(os.sep, "/")
        pk = paket(yol)
        for b0 in (pk or {}).get("bolumler", []):
            for a in b0["adimlar"]:
                if a["govde"].get("tur") != "sec" or not a["govde"].get("ogeler"): continue
                tr = re.sub(r"\[(biçim|oyun):[^\]]*\]", "", a.get("yonerge_tr") or "").lower()
                if not re.search(r"tahmin et\b", tr): continue
                if re.search(r"\bwas (meinen|denken) sie\b", a.get("yonerge_de") or "", re.I) or "dinlemeden" in tr: return yol, a["id"]
    return None

def ayarlar_ac(pg):
    """yeni Ayarlar kitap yolunda (e2e bayrağı, v2_ayarlar.py gibi); raf bağlandıktan sonra ilk adres değişimi Bugün'e dönebiliyor
    (bilinen, kapsam dışı): üç deneme"""
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-yolu', '1')")
    for _ in range(3):
        pg.goto(BASE + "#/ben"); pg.wait_for_timeout(400); pg.goto(BASE + "#/ben/ayarlar")
        try: pg.wait_for_selector("[data-test=ayarlar]", timeout=6000); pg.wait_for_timeout(500); return
        except Exception: pass
    print("   ayarlar açılmadı; adres:", pg.evaluate("location.hash")); cek(pg, "8-ayarlar-acilmadi")
    pg.wait_for_selector("[data-test=ayarlar]", timeout=6000)

def main():
    if not paket("a1/u01"):
        print("v2_kitap_k74: atlandı (rafta a1/u01 yok)"); sys.exit(0)
    srv = serve(PORT)
    with sync_playwright() as p:
        b, ctx = launch(p, viewport={"width": 430, "height": 932})
        ctx.add_init_script(TANIMA_YOK)
        pg = new_page(ctx); konsol = []
        pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" else None)
        pg.route(f"{RAF}/**", raf)
        login_onboard(pg, PORT); pg.wait_for_timeout(2500)
        check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")

        # 1–2. tablo ve kart havuzu
        ac(pg, "a1/u01", "kb-01-A-2b"); cek(pg, "1-tablo")
        # hücre sınırı innerText'te sekme ya da satır sonudur: "Auf | Wiedersehen" diye bölünen hücre bitişik metinde bulunmaz
        t = pg.evaluate("""() => { const g = document.querySelector('[data-test=govde]'); const yap = [...g.querySelectorAll('*')].filter((e) => !e.children.length).map((e) => e.textContent.trim());
          return { yap, metin: g.innerText.replace(/[\\t\\n]+/g, '|').replace(/ +/g, ' ') }; }""")
        tek = lambda s: s in t["metin"]
        check(tek("Auf Wiedersehen") and tek("Hallo!, Willkommen!"), "1. tablo: virgüllü ve boşluklu hücre bölünmez (\"Auf Wiedersehen\", \"Hallo!, Willkommen!\" tek hücrede)")
        check("A" in t["yap"] and "B" in t["yap"], "1. tablo: \"A\" ve \"B\" sütun başı görünür")
        c, bs = cevap(pg)
        if bs == 1 and pg.locator(".kt-tas").count():
            ilk = c["metin"]; bas(pg, f".kt-tas[data-tas={json.dumps(ilk, ensure_ascii=False)}]"); bas(pg, "[data-test=kontrol]")
            pg.wait_for_selector("[data-test=devam]", timeout=8000); bas(pg, "[data-test=devam]")
            pg.wait_for_selector("[data-test=kitap-adim][data-adim='kb-01-A-2b'] .kt-tas", timeout=8000); pg.wait_for_timeout(300)
            kalan = pg.evaluate("() => [...document.querySelectorAll('.kt-tas')].map((e) => e.dataset.tas)")
            check(ilk not in kalan and len(kalan) >= 1, f"2. kart havuzu: kullanılan \"{ilk}\" ikinci öğede yok, kalan {len(kalan)} kart")
        else:
            check(False, f"2. kart havuzu: kb-01-A-2b havuz basamağında açılmadı (basamak {bs})")

        # 3–4. dikte sırası ve yönerge
        a = ac(pg, "a1/u01", "ek-01-A-03", 1); cek(pg, "3-dikte")
        n2 = len([w for w in a["govde"]["cumleler"][1].split() if any(ch.isalnum() for ch in w)])
        ip = pg.inner_text("[data-test=dikte-ipucu]") if pg.locator("[data-test=dikte-ipucu]").count() else ""
        check(pg.locator("[data-test=dikte-sira]").count() == 1 and ip.startswith("2 /") and f"{n2} kelime" in ip,
              f"3. dikte: ikinci cümlede \"2 / N. cümle\" ve o cümlenin kelime sayısı ({n2}): \"{ip}\"")
        bas_metin = pg.evaluate("() => { const h = document.querySelector('.kt-yonerge h1, .kt-yonerge .kt-baslik, [data-test=yonerge] h1, h1'); return h ? h.innerText.trim() : ''; }")
        check(bool(bas_metin) and not bas_metin.endswith("..") and not bas_metin.rstrip(".").endswith("1"), f"4. yönerge başlığı sıra sayısında bölünmez: \"{bas_metin[:70]}\"")

        # 5. soru başlığı seçeneklerin üstünde, tam görünür ve örtülmüyor (bağlamlı liste ve bağlamsız tek soru)
        for yol, aid in (("a1/u02", "kb-02-HIKAYE-1b"), ("a1/u01", "ub-01-A-1")):
            a = ac(pg, yol, aid); cek(pg, f"5-soru-{aid}")
            soru = a["govde"]["ogeler"][0]["soru_de"]
            s5 = pg.evaluate("""(q) => { const n = (x) => x.replace(/\\s+/g, ' ').trim();
              const adaylar = [...document.querySelectorAll('[data-test=govde] *')].filter((e) => !e.closest('.opt') && n(e.innerText || '').includes(n(q)));
              const e = adaylar[adaylar.length - 1]; const o = [...document.querySelectorAll('[data-test=govde] .opt')];
              if (!e || !o.length) return { yok: true, opt: o.length };
              const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + Math.min(r.width / 2, 40), r.top + Math.min(r.height / 2, 12));
              return { ust: r.bottom <= Math.min(...o.map((k) => k.getBoundingClientRect().top)) + 1, ortu: !(x && (e.contains(x) || x.contains(e))),
                kesik: e.scrollWidth > e.clientWidth + 1, gorunur: r.top >= 0 && r.bottom <= innerHeight }; }""", soru)
            check(not s5.get("yok") and s5["ust"] and not s5["ortu"] and not s5["kesik"] and s5["gorunur"], f"5. soru başlığı ({aid}) seçeneklerin üstünde, tam ve örtülmüyor: {s5}")

        # 6. eşleştirme: uzun liste ile kartlar üst üste binmiyor
        ac(pg, "a1/u01", "kb-01-HIKAYE-1"); cek(pg, "6-esle")
        e = pg.evaluate("""() => { const l = document.querySelector('[data-test=esle-liste]'); const k = [...document.querySelectorAll('[data-sag]')];
          if (!l || !k.length) return null; const r = l.getBoundingClientRect();
          const bin = k.filter((x) => { const q = x.getBoundingClientRect(); return q.top < r.bottom - 1 && q.bottom > r.top + 1 && q.left < r.right && q.right > r.left; }).length;
          return { uzun: l.classList.contains('uzun'), bin }; }""")
        check(bool(e) and e["uzun"] and e["bin"] == 0, f"6. eşleştirme: uzun taraf liste, kartlarla çakışan 0: {e}")

        # 7. gölge tekrar: tanımasız "Söyledim" sonucu cümleyi yinelemez
        g = next(a["id"] for b0 in paket("a1/u01")["bolumler"] for a in b0["adimlar"] if a["id"].startswith("ub-01") and a["govde"]["tur"] == "tekrarla")
        ac(pg, "a1/u01", g); bas(pg, "[data-test=soyledim]")
        pg.wait_for_selector("[data-test=devam]", timeout=8000); pg.wait_for_timeout(300); cek(pg, "7-golge")
        sonuc = pg.evaluate("() => { const c = document.querySelector('.kit-cekmece') || document.body; return c.innerText; }")
        check("Örnek cevap" not in sonuc and "Şimdi örneğe bak" not in sonuc, f"7. gölge tekrar ({g}): sonuçta yineleme yok")

        # 9. tahmin adımı puansız: adım özelliğiyle aranır (K-99); bulunamazsa ya da seçim cevabı yoksa not ve atlanır
        th = tahmin_adimi()
        if not th: print("   not: 9. tahmin: rafın A1 derslerinde çoktan seçmeli tahmin adımı yok; denetim atlandı")
        else:
            ac(pg, th[0], th[1])
            c, _ = cevap(pg) if pg.locator("[data-test=e2e-cevap]").count() else (None, 0)
            if not isinstance(c, dict) or not isinstance(c.get("secilen"), list):
                print(f"   not: 9. tahmin ({th[1]}): adım seçim cevabı vermiyor ({str(c)[:60]}); denetim atlandı")
            else:
                yanlis = [i for i in range(2) if i not in c["secilen"]][:1]
                for i in yanlis: bas(pg, f".opt[data-secenek='{i}']")
                if pg.locator("[data-test=kontrol]").count(): bas(pg, "[data-test=kontrol]")
                pg.wait_for_selector("[data-test=devam]", timeout=8000); pg.wait_for_timeout(300); cek(pg, "9-tahmin")
                sonuc = pg.evaluate("() => (document.querySelector('.kit-cekmece') || document.body).innerText")
                check("olmadı" not in sonuc and "Tahminini yaptın" in sonuc, f"9. tahmin ({th[1]}): yanlış tahmin \"olmadı\" sayılmaz, \"Tahminini yaptın.\"")

        # 8. Ayarlar: kurulumdaki 100 dk listede yok → en yakın seçenek (90) seçili
        ayarlar_ac(pg); cek(pg, "8-ayarlar")
        sec = pg.locator("[data-test=ayar-hedef-sec] [role=radio][aria-checked=true]")
        deger = sec.get_attribute("data-deger") if sec.count() else None
        check(deger == "90" and "Şu an 100 dk" not in pg.inner_text("[data-test=ayarlar]"), f"8. Ayarlar: günlük hedef 100 → 90 seçili ({deger})")
        pg.reload(); ayarlar_ac(pg)
        sec = pg.locator("[data-test=ayar-hedef-sec] [role=radio][aria-checked=true]")
        check(sec.count() == 1 and sec.get_attribute("data-deger") == "90", "8. Ayarlar: taşınan hedef kayıtlı (yeniden açılışta 90)")

        check(not konsol, "konsol hatası 0" + ("" if not konsol else f" ({len(konsol)}): " + "; ".join(sorted(set(konsol))[:4])))
        b.close()
    finish()

if __name__ == "__main__":
    main()
