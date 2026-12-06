"""
K-4 kitap dersi oynatıcısı: sahte ünite (`#/kitap/ornek/1/A` ve `/TEST`) uçtan uca, gerçek arayüzle.
  1. 11 gövde türünün 11'i oynar (her ekranın doğru cevabı e2e derlemesindeki `data-cevap`tan; partner sahte sunucuyla
     üç tur konuşur ve raporu alır), bölüm sonu çekmecesi ve ünite sonu (kutlama + sandık) açılır,
  2. her ekranda ders ekranı kaydırmasız: sayfa yüksekliği ≤ pencere, gövde kendi içinde de taşmıyor, yatay taşma yok,
  3. her doğru ve yanlışta efekt çalınır (`window.__efekt`),
  4. yarıda yeniden yükleme: kaldığı adımdan sürer,
  5. internet yokken yanlış cevapta "Neden?" yerine "çevrimiçi olunca" notu,
  6. her tür için ekran görüntüsü (--out; varsayılan docs/v2/qa/kitap): 430×932 ve 393×852, açık ve koyu,
  7. tasarım kataloğunun kitap bölümü (`?kitap#/tasarim`): bütün örnekler var; A0 denetimleri (karşıtlık AA, yerleşim
     bekçisi, 44 pt dokunma hedefi, boş düğme, "=", "+", "→" yok) iki temada ve iki boyutta 0 ihlal.
  python3 tests/e2e/v2_kitap.py [--out docs/v2/qa/kitap] [--boy 430x932,393x852] [--yalniz-katalog]
"""
import os, sys, json
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, ERR
from yerlesim_bekcisi import KURALLAR
from v2_tasarim import EK_KURAL, KARSITLIK

PORT = int(os.environ.get("PORT", "4262"))
OUT = arg("--out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "v2", "qa", "kitap"))
BOYLAR = [tuple(int(x) for x in b.split("x")) for b in arg("--boy", "430x932,393x852").split(",")]
# konuşma tanıma ve kayıt yok: tekrarla "Sesli söyledim", partner yazarak (sahte sunucu), konuş kayıtsız yol
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"

OLC = r"""() => {
  const d = document.documentElement, g = document.querySelector('[data-test=govde]');
  const gorunur = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden], [aria-hidden=true]'); };
  // Almanca metin taşıyan öğeler lang="de" içinde (eşleştirmenin Türkçe sütunu hariç)
  const langsiz = [...document.querySelectorAll('.kt-de, .kt-yonerge-de, .kt-govde .opt, .kt-tas:not([data-sag]), .kt-kelime, .kt-kalip, .ds-de, .kt-ipucu, .kt-dizi')]
    .filter((e) => gorunur(e) && !e.closest('[lang=de]')).map((e) => e.innerText.slice(0, 30));
  const kucuk = [...document.querySelectorAll('.kt button, .kt a[href], .kt input, .kt textarea')].filter(gorunur)
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
  return { sayfa: d.scrollHeight, pencere: innerHeight, yatay: d.scrollWidth - innerWidth,
    govde: g ? g.scrollHeight - g.clientHeight : 0, langsiz, kucuk };
}"""

def cevapla(pg, tur, c, basamak):
    if tur == "bilgi": pg.click("[data-test=kontrol]"); return
    if tur == "bosluk":
        m = c["metin"]
        if basamak == 0: pg.click(f".opt[data-secenek={json.dumps(m, ensure_ascii=False)}]")
        elif basamak == 1: pg.click(f".kt-tas[data-tas={json.dumps(m, ensure_ascii=False)}]"); pg.click("[data-test=kontrol]")
        else: pg.fill("[data-test=answer]", m); pg.click("[data-test=submit]")
        return
    if tur == "sec":
        for i in c["secilen"]: pg.click(f".opt[data-secenek='{i}']")
        if pg.locator("[data-test=kontrol]").count(): pg.click("[data-test=kontrol]")
        return
    if tur == "esle":
        for l, r in c["ciftler"]: pg.click(f"[data-sol='{l}']"); pg.click(f"[data-sag='{r}']")
        return
    if tur == "sirala":
        for i in c["sira"]: pg.click(f".kt-taslar [data-parca='{i}']")
        pg.click("[data-test=kontrol]"); return
    if tur == "metinde_isaretle":
        pg.evaluate("""(h) => { const n = (s) => s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
          for (const b of document.querySelectorAll('.kt-kelime')) if (h.includes(n(b.dataset.kelime))) b.click(); }""", c["secilen"])
        pg.click("[data-test=kontrol]"); return
    if tur == "dikte": pg.fill("[data-test=answer]", c["metin"]); pg.click("[data-test=submit]"); return
    if tur == "tekrarla": pg.click("[data-test=soyledim]"); return
    if tur == "yaz": pg.fill("[data-test=yaz-alan]", "Ich hätte gern einen Tee. Was kostet der Kuchen?"); pg.click("[data-test=kontrol]"); return
    if tur == "konus":
        pg.click("[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=kayit-yok], [data-test=kaydi-dinle]", timeout=5000)
        pg.click("[data-test=kontrol]"); return
    if tur == "partner":
        pg.click("[data-test=kontrol]")  # Başla
        for s in ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte."]:
            n = pg.locator("[data-test=partner-sohbet] [data-test=balon]").count()
            pg.fill("[data-test=answer]", s); pg.click("[data-test=submit]")
            pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n + 1)", arg=n)
            pg.wait_for_timeout(150)
        pg.click("[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=partner-rapor] [data-test=kontrol]")
        check(pg.locator("[data-test=duzeltme]").count() >= 1, "partner: rapor düzeltmeyle geldi")
        pg.click("[data-test=kontrol]"); return
    raise RuntimeError("bilinmeyen tür " + tur)

def bolum_oyna(pg, ad, durum, cek, yeniden_yukle=False, cevrimdisi_yanlis=False):
    sayac = 0
    while True:
        pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu]")
        if pg.locator("[data-test=bolum-sonu]").count(): return
        e = pg.locator("[data-test=e2e-cevap]")
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur"); adim = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
        c = json.loads(e.get_attribute("data-cevap")); b = int(e.get_attribute("data-basamak"))
        pg.wait_for_timeout(120)
        o = pg.evaluate(OLC)
        if o["sayfa"] > o["pencere"] or o["govde"] > 1 or o["yatay"] > 0: durum["tasan"].append(f"{ad} {adim} ({tur}) sayfa {o['sayfa']}/{o['pencere']} gövde +{o['govde']} yatay {o['yatay']}")
        durum["ekran"] += 1
        durum["langsiz"] += [f"{adim}: {x}" for x in o["langsiz"]]; durum["kucuk"] += [f"{adim}: {x}" for x in o["kucuk"]]
        durum["turler"].add(tur)
        if tur not in durum["cekilen"]:
            durum["cekilen"].add(tur); cek(f"{tur}")
        if yeniden_yukle and sayac == 4:
            # yeniden yükleme window.__efekt'i siler: efekt sayımı buradan yeniden başlar
            pg.reload(); pg.wait_for_selector("[data-test=kitap-adim]"); durum["dogru"] = 0; durum["yanlis"] = 0
            check(pg.get_attribute("[data-test=kitap-adim]", "data-adim") == adim, f"yeniden yükleme: kaldığı adımdan sürdü ({adim})")
            yeniden_yukle = False
        if cevrimdisi_yanlis and tur == "sec":
            pg.context.set_offline(True)
            pg.click(".opt:not([data-secenek='%d'])" % c["secilen"][0])
            pg.wait_for_selector("[data-test=geri-bildirim]")
            check(pg.locator("[data-test=neden-cevrimdisi]").count() == 1 and pg.locator("[data-test=neden]").count() == 0, "çevrimdışı yanlış: 'Neden?' yerine 'çevrimiçi olunca' notu")
            durum["yanlis"] += 1
            pg.context.set_offline(False); cevrimdisi_yanlis = False
        else:
            cevapla(pg, tur, c, b)
            if tur not in ("bilgi", "konus", "partner"):
                pg.wait_for_selector("[data-test=geri-bildirim]")
                if tur not in ("yaz", "tekrarla"): durum["dogru"] += 1
                o = pg.evaluate(OLC)
                if o["sayfa"] > o["pencere"] or o["yatay"] > 0: durum["tasan"].append(f"{ad} {adim} ({tur}) sonuçta sayfa {o['sayfa']}/{o['pencere']}")
        if pg.locator("[data-test=devam]").count(): pg.click("[data-test=devam]")
        sayac += 1

def kos(p, w, h, tema, yeniden):
    b, ctx = launch(p, color_scheme=tema, viewport={"width": w, "height": h})
    ctx.add_init_script(TANIMA_YOK)
    pg = new_page(ctx)
    login_onboard(pg, PORT)
    pg.evaluate("() => { window.__efekt = []; }")
    durum = {"ekran": 0, "turler": set(), "cekilen": set(), "tasan": [], "dogru": 0, "yanlis": 0, "langsiz": [], "kucuk": []}
    ad = f"{w}x{h}-{'acik' if tema == 'light' else 'koyu'}"
    def cek(isim):
        os.makedirs(OUT, exist_ok=True); pg.wait_for_timeout(250)
        pg.screenshot(path=os.path.join(OUT, f"{isim}-{ad}.png"))
    pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/A")
    bolum_oyna(pg, ad, durum, cek, yeniden_yukle=yeniden)
    check(pg.locator("[data-test=bolum-ozet]").count() == 1, f"{ad}: A bölüm sonu çekmecesi açıldı")
    check(pg.inner_text("[data-test=oran]").strip() == "%100", f"{ad}: A ilk denemede %100 ({pg.inner_text('[data-test=oran]').strip()})")
    cek("bolum-sonu")
    pg.click("[data-test=bolum-bitir]")
    pg.wait_for_function("() => location.hash.includes('/TEST')")
    bolum_oyna(pg, ad, durum, cek, cevrimdisi_yanlis=True)
    pg.click("[data-test=bolum-bitir]")
    pg.wait_for_selector("[data-test=sandik]")
    pg.wait_for_timeout(500)
    cek("unite-sonu")
    ef = pg.evaluate("() => window.__efekt.map((x) => x.split(':')[0])")
    check(ef.count("dogru") == durum["dogru"], f"{ad}: her doğruda efekt ({ef.count('dogru')}/{durum['dogru']})")
    check(ef.count("yanlis") == durum["yanlis"], f"{ad}: her yanlışta efekt ({ef.count('yanlis')}/{durum['yanlis']})")
    check(len(durum["turler"]) == 11, f"{ad}: 11 gövde türünün {len(durum['turler'])}'i oynadı")
    check(not durum["tasan"], f"{ad}: {durum['ekran']} ekranın hepsi kaydırmasız" + ("" if not durum["tasan"] else ": " + "; ".join(durum["tasan"][:6])))
    check(not durum["langsiz"], f"{ad}: Almanca metnin hepsi lang=\"de\" içinde" + ("" if not durum["langsiz"] else ": " + "; ".join(sorted(set(durum["langsiz"]))[:6])))
    check(not durum["kucuk"], f"{ad}: bütün dokunma hedefleri ≥ 44 px" + ("" if not durum["kucuk"] else ": " + "; ".join(sorted(set(durum["kucuk"]))[:6])))
    pg.click("[data-test=unite-devam]")
    pg.wait_for_function("() => location.hash === '#/yol'")
    b.close()
    return durum

KATALOG = ([f"kitap-{x}" for x in ("kirpim", "medya-ses", "medya-video", "sonuc-dogru", "sonuc-yanlis", "sonuc-cevrimdisi", "sonuc-ornek", "bolum-sonu", "unite-sonu")]
  + [f"kitap-govde-{t}" for t in ("bilgi", "bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte", "tekrarla", "yaz", "konus", "partner")]
  + [f"kitap-basamak-{b}" for b in range(4)])

def katalog_denetle(p):
    for tema in ("light", "dark"):
        for w, h in [(390, 844), (430, 932)]:
            b, ctx = launch(p, color_scheme=tema, viewport={"width": w, "height": h}); pg = new_page(ctx)
            pg.goto(f"http://127.0.0.1:{PORT}/?kitap#/tasarim"); pg.wait_for_selector("[data-ornek=kitap-govde-partner]")
            pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(700)
            var = pg.evaluate("() => [...document.querySelectorAll('[data-ornek^=kitap-]')].map((e) => e.getAttribute('data-ornek'))")
            eksik = [x for x in KATALOG if x not in var]
            check(not eksik, f"katalog {tema} {w}×{h}: kitap örneklerinin hepsi var ({len(var)}; eksik {eksik})")
            ihlal = [f"{k} {m}" for k, m in pg.evaluate(KURALLAR, False) + pg.evaluate(EK_KURAL)] + [f"AA {x}" for x in pg.evaluate(KARSITLIK)]
            for x in ihlal[:12]: print("    ", x)
            check(not ihlal, f"katalog {tema} {w}×{h}: karşıtlık + yerleşim + 44 pt + metin: 0 ihlal ({len(ihlal)})")
            b.close()

with sync_playwright() as p:
    serve(PORT)
    katalog_denetle(p)
    for w, h in ([] if "--yalniz-katalog" in sys.argv else BOYLAR):
        for tema in ("light", "dark"):
            kos(p, w, h, tema, True)
    n = len([f for f in os.listdir(OUT) if f.endswith(".png")]) if os.path.isdir(OUT) else 0
    print(f"  görüntü: {n} ({OUT})")
finish()
