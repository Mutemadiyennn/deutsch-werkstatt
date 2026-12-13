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
  Düzeltme 1. tur (PM 6 Ara): her ekranda güvenli alan (üst 59, alt 34) açık koşar ve hiçbir düğme kesilmez; her gövdede asıl
  Almanca metnin yazı boyu (28–32 px) ve ekranın en büyük yazısı olması; kırpım (≥ 280 px ya da tam genişlik); cevapsız ana
  eylemin boş hâli; ses yalnız dokunuşla; klavye açıkken cevap alanı ve gönder görünür (görünür alan benzetimi); arka plana
  geçip dönünce ses durur ve adım yerinde kalır. WebKit'te (`--browser webkit`) dokunma olaylarıyla (`tap`) koşar.
  python3 tests/e2e/v2_kitap.py [--out docs/v2/qa/kitap] [--boy 430x932,393x852] [--yalniz-katalog] [--browser webkit] [--dokun]
"""
import os, sys, json
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, ERR, BROWSER
from yerlesim_bekcisi import KURALLAR
from v2_tasarim import EK_KURAL, KARSITLIK

PORT = int(os.environ.get("PORT", "4262"))
OUT = arg("--out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "v2", "qa", "kitap"))
BOYLAR = [tuple(int(x) for x in b.split("x")) for b in arg("--boy", "430x932,393x852").split(",")]
# konuşma tanıma ve kayıt yok: tekrarla "Sesli söyledim", partner yazarak (sahte sunucu), konuş kayıtsız yol
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
# --kayitsiz: kayıt alınamayan cihazı benzetir (MediaRecorder yok; konuşma adımı baştan "kayıt yok" hâlinde açılır ve o hâl de kaydırmasız olmalı)
# --yoksun kayit,titresim,…: denetim ortamında olmayan yetenekler burada da kaldırılır (v2_kitap_ortak.YOKSUN; --kayitsiz = kayit)
from v2_kitap_ortak import YOKSUN_BETIK
if YOKSUN_BETIK: TANIMA_YOK = YOKSUN_BETIK + " " + TANIMA_YOK
# iPhone 15 Pro Max güvenli alanları (env() tarayıcıda 0; kabuk belirteçleri üstüne yazılır)
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
UST, ALT = 59, 34
# ses yalnız dokunuşla: her ses başlatma çağrısı son kullanıcı girdisinden (dokunma, tıklama, tuş) sonra ≤ 1,5 sn içinde olmalı
SES_IZ = """(() => { window.__girdi = 0; window.__ses = [];
  for (const t of ['pointerdown', 'touchstart', 'click', 'keydown']) addEventListener(t, () => { window.__girdi = performance.now(); }, true);
  const kaydet = (tur) => window.__ses.push({ tur, t: performance.now(), girdi: window.__girdi });
  // kanca örnekte değil prototipte: WebKit örneğe yazılan özelliği yok sayıyor (kanca hiç çalışmıyor, ses ve iptal 0 sayılıyordu)
  try { const P = window.SpeechSynthesis && SpeechSynthesis.prototype; if (P) { const o = P.speak; P.speak = function (u) { kaydet('konusma'); return o.call(this, u); };
    const c = P.cancel; P.cancel = function () { window.__iptal = (window.__iptal || 0) + 1; return c.call(this); }; } } catch (e) {}
  try { const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { kaydet('medya'); return p.apply(this, arguments); }; } catch (e) {}
})();"""
DOKUN = BROWSER == "webkit" or "--dokun" in sys.argv
# ortamın yetenekleri (WebKit denetim ortamı yerel tarayıcıdan farklı olabilir): koşunun başında bir kez yazılır, kırmızıda tanı içindir
ORTAM = """() => ({ onLine: navigator.onLine, konusmaSesi: 'speechSynthesis' in window, tanima: 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window,
  mikrofon: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia), kayit: typeof MediaRecorder !== 'undefined', titresim: 'vibrate' in navigator,
  depo: !!(navigator.storage && navigator.storage.estimate), onbellek: typeof caches !== 'undefined' })"""
def bekle(pg, kosul, arg, sure=3000):
    """Sabit bekleme yerine koşul beklenir (üç cihaz yan yana koşarken 150–200 ms yetmeyebiliyor); süre dolarsa denetim satırı kırmızıyı yazar."""
    try: pg.wait_for_function(kosul, arg=arg, timeout=sure)
    except Exception: pass
def bas(pg, sel):
    """WebKit'te dokunma olayı (tap); Chromium'da tıklama (--dokun ile orada da dokunma)"""
    if DOKUN: pg.locator(sel).first.tap()
    else: pg.click(sel)

OLC = (r"""() => {
  const d = document.documentElement, g = document.querySelector('[data-test=govde]');
  const gorunur = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden], [aria-hidden=true]'); };
  // Almanca metin taşıyan öğeler lang="de" içinde (eşleştirmenin Türkçe sütunu hariç)
  const langsiz = [...document.querySelectorAll('.kt-de, .kt-yonerge-de, .kt-govde .opt:not([data-sag]), .kt-tas:not([data-sag]), .kt-kelime, .kt-kalip, .ds-de, .kt-ipucu, .kt-dizi')]
    .filter((e) => gorunur(e) && !e.closest('[lang=de]')).map((e) => e.innerText.slice(0, 30));
  const kucuk = [...document.querySelectorAll('.kt button, .kt a[href], .kt input, .kt textarea')].filter(gorunur)
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
  // güvenli alan: görünür düğmelerin hiçbiri üst 59 / alt 34 bandına girmez
  const ust = UST_, alt = innerHeight - ALT_;
  const kesik = [...document.querySelectorAll('.kt button, .kt a[href], .kt input, .kt textarea')].filter(gorunur)
    .filter((e) => { if (e.closest('.kt-sahne')) return false; const r = e.getBoundingClientRect(); return r.top < ust - 0.5 || r.bottom > alt + 0.5; })
    .map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().top) + '–' + Math.round(e.getBoundingClientRect().bottom));
  // asıl Almanca metin ve ekranın en büyük yazısı (yalnız yazı taşıyan yaprak öğeler; simge yok)
  const boy = (e) => parseFloat(getComputedStyle(e).fontSize);
  const asil = [...document.querySelectorAll('.kt-govde .kt-de, .kt-govde .kt-metin, .kt-govde .kt-dizi, .kt-govde .kt-girdi.buyuk, .kt-govde .kt-son .ds-de')].filter(gorunur);
  const asilBoy = asil.length ? Math.max(...asil.map(boy)) : 0;
  const yazili = [...document.querySelectorAll('.kt *')].filter((e) => gorunur(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  let enBuyuk = null; for (const e of yazili) if (!enBuyuk || boy(e) > boy(enBuyuk)) enBuyuk = e;
  const enBuyukDe = !enBuyuk || !!enBuyuk.closest('[lang=de]') || boy(enBuyuk) <= asilBoy;
  const k0 = document.querySelector('[data-test=kirpim]'), k = k0 && gorunur(k0) ? k0 : null, kk = document.querySelector('[data-test=kirpim-kutu]'), sut = document.querySelector('.kt-govde');
  const kirpim = k ? { en: Math.round(k.getBoundingClientRect().width), boy: Math.round(k.getBoundingClientRect().height),
    kutuEn: kk ? Math.round(kk.getBoundingClientRect().width) : 0, kutuBoy: kk ? Math.round(kk.getBoundingClientRect().height) : 0, sutun: Math.round(sut.getBoundingClientRect().width) } : null;
  const ana = document.querySelector('.kt-govde [data-test=kontrol], .kt-govde [data-test=submit]');
  const anaBos = ana ? { hazir: ana.dataset.hazir, bos: ana.classList.contains('bos'), metin: ana.innerText.trim() } : null;
  return { sayfa: d.scrollHeight, pencere: innerHeight, yatay: d.scrollWidth - innerWidth,
    govde: g ? g.scrollHeight - g.clientHeight : 0, langsiz, kucuk, kesik, asilBoy, enBuyukDe, enBuyukMetin: enBuyuk ? enBuyuk.innerText.slice(0, 24) + ' ' + boy(enBuyuk) : '', kirpim, anaBos };
}""").replace("UST_", str(UST)).replace("ALT_", str(ALT))

def cevapla(pg, tur, c, basamak):
    if tur == "bilgi": bas(pg, "[data-test=kontrol]"); return
    if tur == "bosluk":
        m = c["metin"]
        if basamak == 0: bas(pg, f".opt[data-secenek={json.dumps(m, ensure_ascii=False)}]")
        elif basamak == 1: bas(pg, f".kt-tas[data-tas={json.dumps(m, ensure_ascii=False)}]"); bas(pg, "[data-test=kontrol]")
        else: pg.fill("[data-test=answer]", m); bas(pg, "[data-test=submit]")
        return
    if tur == "sec":
        for i in c["secilen"]: bas(pg, f".opt[data-secenek='{i}']")
        if pg.locator("[data-test=kontrol]").count(): bas(pg, "[data-test=kontrol]")
        return
    if tur == "esle":
        for l, r in c["ciftler"]: bas(pg, f"[data-sol='{l}']"); bas(pg, f"[data-sag='{r}']")
        return
    if tur == "sirala":
        for i in c["sira"]: bas(pg, f".kt-taslar [data-parca='{i}']")
        bas(pg, "[data-test=kontrol]"); return
    if tur == "metinde_isaretle":
        pg.evaluate("""(h) => { const n = (s) => s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
          for (const b of document.querySelectorAll('.kt-kelime')) if (h.includes(n(b.dataset.kelime))) b.click(); }""", c["secilen"])
        bas(pg, "[data-test=kontrol]"); return
    if tur == "dikte": pg.fill("[data-test=answer]", c["metin"]); bas(pg, "[data-test=submit]"); return
    if tur == "tekrarla": bas(pg, "[data-test=soyledim]"); return
    if tur == "yaz": pg.fill("[data-test=yaz-alan]", "Ich hätte gern einen Tee. Was kostet der Kuchen?"); bas(pg, "[data-test=kontrol]"); return
    if tur == "konus":
        # kayıt alınamayan ortamda (MediaRecorder ya da getUserMedia yok) gövde baştan "kayıt yok" hâlinde açılır: mikrofon düğmesi yoktur
        pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]", timeout=10000)
        if pg.locator("[data-test=kayit-yok]").count() == 0:
            bas(pg, "[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=kayit-yok], [data-test=kaydi-dinle]", timeout=5000)
        bas(pg, "[data-test=kontrol]"); return
    if tur == "partner":
        bas(pg, "[data-test=kontrol]")  # Başla
        for s in ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte."]:
            n = pg.locator("[data-test=partner-sohbet] [data-test=balon]").count()
            pg.fill("[data-test=answer]", s); bas(pg, "[data-test=submit]")
            pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n + 1)", arg=n)
            pg.wait_for_timeout(150)
        bas(pg, "[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=partner-rapor] [data-test=duzeltme], [data-test=rapor-yerel]"); pg.wait_for_selector("[data-test=kontrol]")
        check(pg.locator("[data-test=duzeltme]").count() >= 1, "partner: rapor düzeltmeyle geldi")
        bas(pg, "[data-test=kontrol]"); return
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
        durum["kesik"] += [f"{adim}: {x}" for x in o["kesik"]]
        # Almancası olmayan ekran (ör. yalnız Türkçe açıklama ve video) ölçüme girmez
        if o["asilBoy"]: durum["almanca"].setdefault(tur, []).append(o["asilBoy"])
        if o["asilBoy"] and not o["enBuyukDe"]: durum["buyuk_tr"].append(f"{adim}: {o['enBuyukMetin']}")
        if o["kirpim"]: durum["kirpim"].append((adim, tur, o["kirpim"]))
        if o["anaBos"] and o["anaBos"]["hazir"] == "0":
            durum["bos_hal"] += 1
            # HEDEF "Ana eylem" ve K-8a inceleme md. 7: boşken soluk ve aynı yazı ("Kontrol et" ya da gövdenin eylemi); yönergeyi yinelemez
            if not (o["anaBos"]["bos"] and not o["anaBos"]["metin"].startswith("Önce")): durum["bos_kotu"].append(f"{adim}: {o['anaBos']}")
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
            # K-100: ilk yanlışta cevap gizli; not ve "Neden?" "Cevabı göster"den sonra gelir
            if pg.locator("[data-test=cevabi-goster]").count(): pg.click("[data-test=cevabi-goster]"); pg.wait_for_selector("[data-test=geri-bildirim] .kit-cekmece-dogrusu")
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
        if pg.locator("[data-test=devam]").count(): bas(pg, "[data-test=devam]")
        sayac += 1

def kos(p, w, h, tema, yeniden):
    b, ctx = launch(p, color_scheme=tema, viewport={"width": w, "height": h})
    ctx.add_init_script(TANIMA_YOK); ctx.add_init_script(GUVENLI); ctx.add_init_script(SES_IZ)
    pg = new_page(ctx)
    login_onboard(pg, PORT)
    pg.evaluate("() => { window.__efekt = []; }")
    durum = {"ekran": 0, "turler": set(), "cekilen": set(), "tasan": [], "dogru": 0, "yanlis": 0, "langsiz": [], "kucuk": [],
             "kesik": [], "almanca": {}, "buyuk_tr": [], "kirpim": [], "bos_hal": 0, "bos_kotu": [], "ses": []}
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
    check(not durum["kesik"], f"{ad}: güvenli alan (üst {UST}, alt {ALT}) içinde hiçbir düğme kesilmedi" + ("" if not durum["kesik"] else ": " + "; ".join(sorted(set(durum["kesik"]))[:6])))
    boylar = {t: (min(v), max(v)) for t, v in durum["almanca"].items()}
    print("     asıl Almanca yazı boyu (px, en az–en çok):", ", ".join(f"{t} {a:g}–{b:g}" for t, (a, b) in sorted(boylar.items())))
    disari = [f"{t} {a:g}–{b:g}" for t, (a, b) in boylar.items() if t != "dikte" and (a < 28 or b > 32)]
    check(not disari, f"{ad}: her gövdede asıl Almanca 28–32 px ({len(boylar)} tür)" + ("" if not disari else ": " + "; ".join(disari)))
    check(not durum["buyuk_tr"], f"{ad}: ekranın en büyük yazısı Almanca" + ("" if not durum["buyuk_tr"] else ": " + "; ".join(durum["buyuk_tr"][:6])))
    kb = [(a, t, k) for a, t, k in durum["kirpim"] if not (k["kutuBoy"] >= 280 or k["kutuEn"] >= k["sutun"] - 1)]
    if durum["kirpim"]:
        print("     kırpım (kutu en×boy / alan en×boy, px):", "; ".join(sorted(set(f"{a} {k['kutuEn']}×{k['kutuBoy']} / {k['en']}×{k['boy']}" for a, t, k in durum["kirpim"]))))
    check(not kb, f"{ad}: kırpım her kutulu adımda ≥ 280 px ya da tam genişlik ({len(durum['kirpim'])} ekran)" + ("" if not kb else ": " + "; ".join(f"{a} {k}" for a, t, k in kb[:4])))
    check(not durum["bos_kotu"] and durum["bos_hal"] > 0, f"{ad}: cevapsız ana eylem {durum['bos_hal']} ekranda soluk boş hâl, yönerge yinelenmiyor ('Önce …' yok)" + ("" if not durum["bos_kotu"] else ": " + "; ".join(durum["bos_kotu"][:4])))
    ses = pg.evaluate("() => window.__ses || []")
    kendi = [x for x in ses if not x["girdi"] or x["t"] - x["girdi"] > 1500]
    check(not kendi, f"{ad}: ses yalnız dokunuşla ({len(ses)} çağrı, dokunuşsuz {len(kendi)})")
    pg.click("[data-test=unite-devam]")
    pg.wait_for_function("() => location.hash === '#/yol'")
    b.close()
    return durum


# klavye benzetimi: iOS'ta klavye açılınca görünür alan (visualViewport) küçülür, düzen alanı küçülmez. Sahte visualViewport
# uygulama açılmadan kurulur; window.__klavye(h) klavyeyi h px açar (0: kapatır).
KLAVYE = """(() => { const vv = new EventTarget(); let h = 0;
  Object.defineProperty(vv, 'height', { get: () => innerHeight - h }); Object.defineProperty(vv, 'width', { get: () => innerWidth });
  Object.defineProperty(vv, 'offsetTop', { get: () => 0 }); Object.defineProperty(vv, 'offsetLeft', { get: () => 0 }); Object.defineProperty(vv, 'scale', { get: () => 1 });
  try { Object.defineProperty(window, 'visualViewport', { get: () => vv, configurable: true }); } catch (e) {}
  window.__klavye = (x) => { h = x; vv.dispatchEvent(new Event('resize')); };
})();"""
# iPhone 15 Pro Max klavyesi (Türkçe, öneri şeridiyle) yaklaşık 336 pt
KLAVYE_BOY = 336

def ekrana_git(pg, bolum, ekran, destek=None):
    pg.evaluate(f"() => sessionStorage.setItem('e2e-kitap-ekran', '{ekran}')")
    # yeni belgeyle açılır (aynı belgede adres değişimi bayrağı yeniden yüklemeden önce tüketebilir)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/{bolum}" + (f"/{destek}" if destek is not None else ""))
    pg.wait_for_selector("[data-test=kitap-adim]")

def iphone_denetle(p, w=430, h=932):
    """Klavye açıkken cevap alanı ve gönder görünür; arka plana geçip dönünce ses durur, adım yerinde kalır."""
    b, ctx = launch(p, viewport={"width": w, "height": h})
    ctx.add_init_script(TANIMA_YOK); ctx.add_init_script(GUVENLI); ctx.add_init_script(KLAVYE); ctx.add_init_script(SES_IZ)
    pg = new_page(ctx); login_onboard(pg, PORT)
    print("  ortam:", json.dumps(pg.evaluate(ORTAM), ensure_ascii=False))
    # sahte ünitede yazı alanı olan ekranlar: dikte (11), yaz (15), partner yazarak (sohbet), boşluk serbest (destek 3)
    olcu = """(kb) => { const g = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { ust: Math.round(r.top), alt: Math.round(r.bottom) }; };
      return { alan: g('[data-test=answer], [data-test=yaz-alan]'), gonder: g('.kt-govde [data-test=submit], .kt-govde [data-test=kontrol]'), sinir: innerHeight - kb,
        klavyeSinifi: !!document.querySelector('.kt.kt-klavye'), kirpim: !!document.querySelector('.kt-klavye [data-test=kirpim]') && getComputedStyle(document.querySelector('.kt-sahne')).display !== 'none' }; }"""
    durumlar = []
    def kb_olc(ad):
        alan = pg.locator("[data-test=answer], [data-test=yaz-alan]").first
        alan.focus(); alan.fill("Ich zahle")
        pg.evaluate(f"() => window.__klavye({KLAVYE_BOY})"); bekle(pg, "() => !!document.querySelector('.kt.kt-klavye')", None)
        o = pg.evaluate(olcu, KLAVYE_BOY)
        ok = o["alan"] and o["gonder"] and o["alan"]["ust"] >= UST and o["gonder"]["alt"] <= o["sinir"] and o["alan"]["alt"] <= o["sinir"] and o["klavyeSinifi"] and not o["kirpim"]
        durumlar.append(ad)
        check(ok, f"klavye ({KLAVYE_BOY} px) açıkken {ad}: cevap alanı {o['alan']} ve gönder {o['gonder']} görünür alanda (sınır {o['sinir']}), kırpım çekildi")
        pg.evaluate("() => window.__klavye(0)"); bekle(pg, "() => !document.querySelector('.kt.kt-klavye')", None)
        check(not pg.evaluate("() => !!document.querySelector('.kt.kt-klavye')"), f"klavye kapanınca {ad}: kabuk eski yerleşimine döndü")
    ekrana_git(pg, "A", 11); kb_olc("dikte")
    ekrana_git(pg, "A", 15); kb_olc("yaz")
    ekrana_git(pg, "TEST", 2, 3)
    check(pg.locator("[data-test=answer]").count() == 1, "boşluk serbest yaz basamağı açıldı"); kb_olc("boşluk (serbest yaz)")
    ekrana_git(pg, "A", 18); bas(pg, "[data-test=kontrol]"); pg.wait_for_selector("[data-test=answer]"); kb_olc("partner (yazarak)")
    # arka plan: dinlerken uygulama arka plana geçer → ses durur; döner → aynı adım, yeniden dinlenebilir
    ekrana_git(pg, "A", 13)
    adim = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
    bas(pg, "[data-test=medya-oynat]"); pg.wait_for_timeout(100)
    iptal0 = pg.evaluate("() => window.__iptal || 0")
    pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
    bekle(pg, "(n) => (window.__iptal || 0) > n", iptal0)
    iptal1 = pg.evaluate("() => window.__iptal || 0")
    pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }")
    bekle(pg, "(a) => document.querySelector('[data-test=kitap-adim]')?.dataset.adim === a && document.querySelector('[data-test=medya-oynat]')?.getAttribute('aria-label') === 'Dinle'", adim)
    check(iptal1 > iptal0, f"arka plana geçince ses durdu (cihaz sesi iptal çağrısı {iptal0} → {iptal1})")
    check(pg.get_attribute("[data-test=kitap-adim]", "data-adim") == adim and pg.get_attribute("[data-test=medya-oynat]", "aria-label") == "Dinle",
          f"arka plandan dönünce aynı adım ({adim}) ve dinle düğmesi yeniden başlatmaya hazır")
    n0 = len(pg.evaluate("() => window.__ses"))
    bas(pg, "[data-test=medya-oynat]"); bekle(pg, "(n) => window.__ses.length > n", n0)
    check(len(pg.evaluate("() => window.__ses")) > n0, "dönüşte ses dokunuşla yeniden başladı")
    # ekran açılışında kendiliğinden ses yok
    ses = pg.evaluate("() => window.__ses")
    check(all(x["girdi"] and x["t"] - x["girdi"] <= 1500 for x in ses), f"klavye/arka plan turu: ses yalnız dokunuşla ({len(ses)} çağrı)")
    b.close()

def durum_denetle(p, w=430, h=932):
    """Yükleniyor ve hata ekranları: kabuğun iskeleti ve tek eylemli hata kartı; düğmeler güvenli alanda"""
    b, ctx = launch(p, viewport={"width": w, "height": h})
    ctx.add_init_script(GUVENLI)
    pg = new_page(ctx); login_onboard(pg, PORT)
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-bekle', '1')")
    pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/A"); pg.reload()
    pg.wait_for_selector("[data-test=kitap-yukleniyor]")
    check(pg.locator("[data-test=kitap-yukleniyor] .kt-isk-sahne").count() == 1, "yükleniyor: kabuk iskeleti (kırpım yeri) ve bekleme yazısı")
    pg.evaluate("() => sessionStorage.removeItem('e2e-kitap-bekle')")
    pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/a2/99/A"); pg.wait_for_selector("[data-test=kitap-hata]")
    r = pg.locator("[data-test=hata-geri]").bounding_box()
    check(r and r["y"] + r["height"] <= h - ALT and r["height"] >= 44, f"hata: tek eylem (Geri dön) güvenli alanda, {round(r['height']) if r else 0} px")
    b.close()

KATALOG = ([f"kitap-{x}" for x in ("kirpim", "medya-ses", "medya-video", "sonuc-dogru", "sonuc-yanlis", "sonuc-cevrimdisi", "sonuc-ornek", "anadugme-bos", "anadugme-hazir", "girdi", "bolum-sonu", "unite-sonu")]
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
    if "--yalniz-katalog" not in sys.argv:
        iphone_denetle(p); durum_denetle(p)
    for w, h in ([] if "--yalniz-katalog" in sys.argv else BOYLAR):
        for tema in ("light", "dark"):
            kos(p, w, h, tema, True)
    n = len([f for f in os.listdir(OUT) if f.endswith(".png")]) if os.path.isdir(OUT) else 0
    print(f"  görüntü: {n} ({OUT})")
finish()
