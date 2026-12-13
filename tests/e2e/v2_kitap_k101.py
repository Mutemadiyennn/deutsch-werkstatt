"""
K-101: oynatıcı kusurları 2, gerçek rafla. Her denetim kusurun görüldüğü adımı doğrudan açar (`#/kitap/<seviye>/<ünite>/<bölüm>`
+ e2e ekran bayrağı; ekran sırası paketten hesaplanır). Etiketler ve kelimeler paketten okunur (açık depoda ders metni yok).
  2. sohbet dışında "Etiket:" düşmez: tablo (a1/u01 `ub-01-E-29`), liste (a2/u04 `ub-04-YAZIM-1`), metin (a1/u03 `kb-03-E-3a`),
     iki sözcüklü tablo etiketi (a2/u06 `kb-06-A-1d`): o anki ve öteki satırların etiketi gövdede görünür
  3. bağlamsız çok maddeli boşlukta öğenin numarası boşluğun başında (a2/u04 `ub-04-B-W`)
  4. dikte ipucu tek satır (a1/u01 `ub-01-D-21b`, a2/u05 `ek-05-A-04`): yükseklik ≤ iki satır, genişlik ≥ 200 px
  1. paketin havuzu olan boşlukta (a2/u04 `ub-04-A-2.3`) 2. basamakta da taşlar görünür; taşa dokununca yazma alanı dolar, doğru sayılır
  5. kelime avı sürerken (a2/u06 `kb-06-D-2a`) üstte tek yönerge avınkidir; "Yazmaya geç"ten sonra kitabın yönergesi gelir
  python3 tests/e2e/v2_kitap_k101.py --raf ../dw-medya [--browser webkit --device "iPhone 15 Pro Max"] [--out /tmp/k101]
Açık depoda paket yoktur: `--raf` verilmezse betik "atlandı" der ve başarıyla biter.
"""
import os, sys, re, glob, json, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, BROWSER

RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_k101: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4281"))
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

def ac(pg, yol, aid, oge=0, destek=None):
    pk = paket(yol); harf, ekran, a = yer(pk, aid, oge)
    pg.goto("about:blank"); pg.goto(BASE)
    pg.evaluate(f"() => sessionStorage.setItem('e2e-kitap-ekran', '{ekran}')")
    pg.goto("about:blank"); pg.goto(f"{BASE}#/kitap/{pk['seviye']}/{pk['unite']}/{harf}" + (f"/{destek}" if destek is not None else ""))
    pg.wait_for_selector(f"[data-test=kitap-adim][data-adim='{aid}']", timeout=20000)
    pg.wait_for_timeout(400)
    return a

def cek(pg, ad):
    if OUT: os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"k101-{ad}.png"))

def cevap(pg):
    e = pg.locator("[data-test=e2e-cevap]")
    return json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak"))

def etiket(t):
    m = re.match(r"^\s*([^:]{1,40}):", t or "")
    return m.group(1).strip() if m else None

def main():
    if not paket("a1/u01"):
        print("v2_kitap_k101: atlandı (rafta a1/u01 yok)"); sys.exit(0)
    srv = serve(PORT)
    with sync_playwright() as p:
        b, ctx = launch(p, viewport={"width": 430, "height": 932})
        ctx.add_init_script(TANIMA_YOK)
        pg = new_page(ctx); konsol = []
        pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" else None)
        pg.route(f"{RAF}/**", raf)
        pg.on("response", lambda r: print("   404:", r.url[:120]) if r.status == 404 and os.environ.get("K101_IZ") else None)
        login_onboard(pg, PORT); pg.wait_for_timeout(2500)
        check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")

        # 2. etiketler gövdede (o anki öğe ve bağlamdaki öteki satırlar)
        for yol, aid in (("a1/u01", "ub-01-E-29"), ("a2/u04", "ub-04-YAZIM-1"), ("a1/u03", "kb-03-E-3a"), ("a2/u06", "kb-06-A-1d")):
            if not paket(yol): print(f"   not: rafta {yol} yok, atlandı"); continue
            try: a = ac(pg, yol, aid)
            except KeyError: print(f"   not: {yol} {aid} pakette yok, atlandı"); continue
            cek(pg, f"2-{aid}")
            etiketler = [e for e in (etiket(o.get("once")) for o in a["govde"]["ogeler"][:3]) if e]
            govde = re.sub(r"\s+", " ", pg.inner_text("[data-test=govde]"))
            eksik = [e for e in etiketler if e not in govde]
            check(etiketler and not eksik, f"2. {aid}: satır etiketleri görünür ({len(etiketler) - len(eksik)}/{len(etiketler)})" + (f", eksik: {len(eksik)}" if eksik else ""))

        # 3. bağlamsız çok maddeli boşlukta öğe numarası boşluğun başında (a2/u04 `ub-04-B-W`, ikinci öğe)
        if paket("a2/u04"):
            a = ac(pg, "a2/u04", "ub-04-B-W", 1); cek(pg, "3-ub-04-B-W")
            no = a["govde"]["ogeler"][1]["no"]
            n = pg.inner_text("[data-test=oge-no]").strip() if pg.locator("[data-test=oge-no]").count() else ""
            check(n.startswith(no) and "·" in n, f"3. ub-04-B-W: öğe numarası boşluğun başında (\"{n}\", beklenen {no})")

        # 4. dikte ipucu tek satır, kutunun üstünde
        for yol, aid in (("a1/u01", "ub-01-D-21b"), ("a2/u05", "ek-05-A-04")):
            if not paket(yol): print(f"   not: rafta {yol} yok, atlandı"); continue
            ac(pg, yol, aid); cek(pg, f"4-{aid}")
            o = pg.evaluate("""() => { const e = document.querySelector('[data-test=dikte-ipucu]'); if (!e) return null;
              const r = e.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(e).lineHeight) || 20;
              const g = document.querySelector('[data-test=answer]'); const gr = g ? g.getBoundingClientRect() : null;
              return { h: r.height, w: r.width, lh, ust: gr ? r.bottom <= gr.top + 1 : true }; }""")
            check(bool(o) and o["h"] <= 2 * o["lh"] + 1 and o["w"] >= 200 and o["ust"],
                  f"4. {aid}: dikte ipucu en çok iki satır, en az 200 px, kutunun üstünde ({o})")

        # 1. paketin havuzu her basamakta: 2. basamakta (ilk harf ipucu) taşlar da görünür, yazma alanı isteğe bağlı
        if paket("a2/u04"):
            try: a = ac(pg, "a2/u04", "ub-04-A-2.3", 0, destek=2)
            except KeyError: a = None; print("   not: a2/u04 ub-04-A-2.3 pakette yok, atlandı")
            if a and a["govde"].get("havuz"):
                c, bs = cevap(pg); cek(pg, "1-ub-04-A-2.3")
                taslar = pg.locator("[data-test=basamak-tas] [data-tas]")
                check(bs == 2 and taslar.count() >= 2 and pg.locator("[data-test=answer]").count() == 1 and pg.locator("[data-test=basamak-ipucu]").count() == 1,
                      f"1. ub-04-A-2.3: 2. basamakta taşlar ({taslar.count()}), yazma alanı ve ilk harf ipucu birlikte (basamak {bs})")
                dogru = [t for t in taslar.evaluate_all("(es) => es.map((e) => e.dataset.tas)") if t.lower() == c["metin"].lower()]
                if dogru:
                    bas(pg, f"[data-test=basamak-tas] [data-tas='{dogru[0]}']")
                    deger = pg.input_value("[data-test=answer]")
                    check(deger == dogru[0], f"1. taşa dokununca yazma alanı doldu ({deger == dogru[0]})")
                    bas(pg, "[data-test=submit]"); pg.wait_for_selector("[data-test=geri-bildirim]", timeout=5000)
                    check(pg.locator("[data-test=bir-daha-dene]").count() == 0, "1. taşla verilen doğru cevap doğru sayıldı")
                    cek(pg, "1-ub-04-A-2.3-dogru")
                else: check(False, "1. doğru cevabın taşı havuzda")

        # 5. kelime avı: üstte tek yönerge (avınki); tahtada görev satırı yok; yazmaya geçince kitabın yönergesi
        if paket("a2/u06"):
            try: a = ac(pg, "a2/u06", "kb-06-D-2a")
            except KeyError: a = None; print("   not: a2/u06 kb-06-D-2a pakette yok, atlandı")
            if a and pg.locator("[data-test=oyun-izgara][data-kip=av]").count():
                cek(pg, "5-kb-06-D-2a")
                ust = re.sub(r"\s+", " ", pg.inner_text(".kt-ust"))
                check("saklı" in ust and pg.locator("[data-test=izgara-gorev]").count() == 0,
                      f"5. kb-06-D-2a: üstte avın yönergesi, tahtada ikinci görev satırı yok ({ust[:70]})")
                bas(pg, "[data-test=izgara-yaz]"); pg.wait_for_timeout(400)
                ust2 = re.sub(r"\s+", " ", pg.inner_text(".kt-ust"))
                check("saklı" not in ust2 and pg.locator("[data-test=oyun-izgara]").count() == 0,
                      f"5. yazmaya geçince kitabın yönergesi ({ust2[:70]})")
                cek(pg, "5-kb-06-D-2a-yaz")
            elif a: print("   not: kb-06-D-2a'da ızgara kurulmadı, atlandı")

        check(not konsol, "konsol hatası 0" + ("" if not konsol else f" ({len(konsol)}): " + "; ".join(sorted(set(konsol))[:4])))
        b.close()
    finish()

if __name__ == "__main__":
    main()
