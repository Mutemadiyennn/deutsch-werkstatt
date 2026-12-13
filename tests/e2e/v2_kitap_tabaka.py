"""
K-4 tasarım kapısı tabakası (PM 6 Ara, md. 6): her ekran ailesi için tek birleşik görüntü. Aileler: ders adımı (kabuk), 11
gövde, bölüm sonu, ünite sonu. Durumlar: boş, seçili, doğru, yanlış, yükleniyor, çevrimdışı, hata; açık ve koyu; 430×932
(iPhone 15 Pro Max), güvenli alanlar (üst 59, alt 34) açık. Her kare gerçek ekrandan (e2e derlemesi, sahte ünite, sahte
sunucu) gerçek dokunuşlarla çekilir; o türde bulunmayan durumun karesi gri, nedeni yazılı. "Hareketi azalt" açık (sayaçlar
son değerinde). Sonuç: <out>/<aile>.png (üst sıra açık, alt sıra koyu) ve <out>/kareler/.
  python3 tests/e2e/v2_kitap_tabaka.py [--out docs/v2/qa/kitap/tabaka] [--aile bosluk,sec]
"""
import os, sys, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
from common import serve, new_page, login_onboard, arg, check, finish, default_ai, HELD
from v2_kitap_ortak import mikrofon_bas

PORT = int(os.environ.get("PORT", "4263"))
OUT = arg("--out", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "docs", "v2", "qa", "kitap", "tabaka"))
W, H = 430, 932
DURUMLAR = [("bos", "Boş"), ("secili", "Seçili"), ("dogru", "Doğru"), ("yanlis", "Yanlış"), ("yukleniyor", "Yükleniyor"), ("cevrimdisi", "Çevrimdışı"), ("hata", "Hata")]
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
MIK_YOK = "try { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('izin yok'), { name: 'NotAllowedError' })); } catch (e) {}"
# sahte ünitenin A bölümündeki ekran sırası (kitapOyna.ekranlar)
EKRAN = {"bilgi": 0, "bosluk": 1, "sec": 4, "esle": 6, "sirala": 7, "metinde_isaretle": 8, "dikte": 11, "tekrarla": 13, "yaz": 15, "konus": 17, "partner": 18}
AI = {"kip": "normal"}
def ai(task, v):
    if AI["kip"] == "hata": return 500, {"error": {"code": "internal", "message_tr": "Sunucu şu an yanıt vermiyor."}}
    if AI["kip"] == "bekle": return "hold", None
    return default_ai(task, v)

def git(pg, ekran, bolum="A", ek=None):
    pg.evaluate("(x) => { for (const k of ['e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); sessionStorage.setItem('e2e-kitap-ekran', String(x)); }", ekran)
    if ek: pg.evaluate("(k) => sessionStorage.setItem(k, '1')", ek)
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/{bolum}")
    pg.wait_for_selector("[data-test=kitap-adim], [data-test=kitap-yukleniyor], [data-test=kitap-hata]")
    pg.wait_for_timeout(200)

def cevap(pg):
    e = pg.locator("[data-test=e2e-cevap]")
    return json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak"))

def dogru_cevapla(pg, tur):
    c, b = cevap(pg)
    if tur == "bosluk":
        if b == 1: pg.tap(f".kt-tas[data-tas={json.dumps(c['metin'], ensure_ascii=False)}]"); pg.tap("[data-test=kontrol]")
        elif b == 0: pg.tap(f".opt[data-secenek={json.dumps(c['metin'], ensure_ascii=False)}]")
        else: pg.fill("[data-test=answer]", c["metin"]); pg.tap("[data-test=submit]")
    elif tur == "sec": pg.tap(f".opt[data-secenek='{c['secilen'][0]}']")
    elif tur == "esle":
        for l, r in c["ciftler"]: pg.tap(f"[data-sol='{l}']"); pg.tap(f"[data-sag='{r}']")
    elif tur == "sirala":
        for i in c["sira"]: pg.tap(f".kt-taslar [data-parca='{i}']")
        pg.tap("[data-test=kontrol]")
    elif tur == "metinde_isaretle":
        pg.evaluate("""(h) => { const n = (s) => s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
          for (const b of document.querySelectorAll('.kt-kelime')) if (h.includes(n(b.dataset.kelime))) b.click(); }""", c["secilen"])
        pg.tap("[data-test=kontrol]")
    elif tur == "dikte": pg.fill("[data-test=answer]", c["metin"]); pg.tap("[data-test=submit]")
    elif tur == "tekrarla": pg.tap("[data-test=soyledim]")
    pg.wait_for_selector("[data-test=geri-bildirim]")

def yanlis_cevapla(pg, tur):
    c, b = cevap(pg)
    if tur == "bosluk":
        if b == 1: pg.evaluate("(m) => { const t = [...document.querySelectorAll('.kt-tas[data-tas]')].find((x) => x.dataset.tas !== m); t.click(); }", c["metin"]); pg.tap("[data-test=kontrol]")
        elif b == 0: pg.evaluate("(m) => { [...document.querySelectorAll('.opt[data-secenek]')].find((x) => x.dataset.secenek !== m).click(); }", c["metin"])
        else: pg.fill("[data-test=answer]", "falsch"); pg.tap("[data-test=submit]")
    elif tur == "sec": pg.tap(f".opt:not([data-secenek='{c['secilen'][0]}'])")
    elif tur == "esle":
        l0, r0 = c["ciftler"][0]
        yanlis = next(r for l, r in c["ciftler"] if r != r0)
        pg.tap(f"[data-sag='{yanlis}']")
        for l, r in c["ciftler"]: pg.tap(f"[data-sol='{l}']"); pg.tap(f"[data-sag='{r}']")
    elif tur == "sirala":
        for i in reversed(c["sira"]): pg.tap(f".kt-taslar [data-parca='{i}']")
        pg.tap("[data-test=kontrol]")
    elif tur == "metinde_isaretle": pg.tap(".kt-kelime >> nth=1"); pg.tap("[data-test=kontrol]")
    elif tur == "dikte": pg.fill("[data-test=answer]", "Die Rechnung bitte schnell"); pg.tap("[data-test=submit]")
    pg.wait_for_selector("[data-test=geri-bildirim]")
    # K-100: ilk yanlışta cevap gizli; tabakanın yanlış hâli cevabı ve "Neden?"i açık çekmecedir
    if pg.locator("[data-test=cevabi-goster]").count(): pg.tap("[data-test=cevabi-goster]"); pg.wait_for_selector("[data-test=geri-bildirim] .kit-cekmece-dogrusu")

def secili(pg, tur):
    c, b = cevap(pg)
    if tur == "bosluk": pg.tap(".kt-tas[data-tas] >> nth=0")
    elif tur == "esle":
        l, r = c["ciftler"][0]; pg.tap(f"[data-sol='{l}']"); pg.tap(f"[data-sag='{r}']"); pg.tap(f"[data-sol='{c['ciftler'][2][0]}']")
    elif tur == "sirala":
        for i in c["sira"][:2]: pg.tap(f".kt-taslar [data-parca='{i}']")
    elif tur == "metinde_isaretle": pg.tap(".kt-kelime >> nth=1"); pg.tap(".kt-kelime >> nth=4")
    elif tur == "dikte": pg.fill("[data-test=answer]", "Die Rech")
    elif tur == "yaz":
        pg.tap("[data-test=kalip] >> nth=0"); pg.wait_for_timeout(150); pg.keyboard.type("einen Kaffee. ")
        pg.tap("[data-test=kalip] >> nth=1"); pg.wait_for_timeout(150); pg.keyboard.type("der Kuchen?")
    pg.wait_for_timeout(150)

def yaziya_gec(pg):
    """Partner sohbeti sesli kipte açılırsa (mikrofon ana eylem) yazı alanı "Yazarak"la gelir; yazılı kipte zaten açıktır"""
    pg.wait_for_selector("[data-test=answer], [data-test=yazarak]")
    if not pg.locator("[data-test=answer]").count(): pg.tap("[data-test=yazarak]")
    pg.wait_for_selector("[data-test=answer]")

YOK = {}  # (aile, durum) → neden
def yok(aile, durum, neden): YOK[(aile, durum)] = neden

def kapali_tur(pg, aile, tur, kare):
    """Kapalı türler (bosluk, sec, esle, sirala, metinde_isaretle, dikte): yedi durum"""
    git(pg, EKRAN[tur]); kare("bos")
    if tur == "sec": yok(aile, "secili", "Tek dokunuşla cevaplanır; ayrı seçili hâli yok (çoklu seçimde var: Kontrol et).")
    else: secili(pg, tur); kare("secili")
    git(pg, EKRAN[tur]); dogru_cevapla(pg, tur); pg.wait_for_timeout(250); kare("dogru")
    git(pg, EKRAN[tur]); yanlis_cevapla(pg, tur); pg.wait_for_timeout(250); kare("yanlis")
    git(pg, EKRAN[tur], ek="e2e-kitap-kirpim-bekle"); kare("yukleniyor")
    git(pg, EKRAN[tur]); pg.context.set_offline(True); yanlis_cevapla(pg, tur); pg.wait_for_timeout(250); kare("cevrimdisi"); pg.context.set_offline(False)
    if tur == "esle": return yok(aile, "hata", "Yanlış dokunuş yerinde düzeltilir; sonuç \"İkinci denemede tamamladın\" (doğru sayılır): \"Neden?\" yok, yapay zekâya gidilmez.")
    git(pg, EKRAN[tur]); yanlis_cevapla(pg, tur); AI["kip"] = "hata"; pg.tap("[data-test=neden]"); pg.wait_for_selector("[data-test=neden-cevrimdisi], [data-test=neden-metin]"); AI["kip"] = "normal"; pg.wait_for_timeout(200); kare("hata")

def aile_cek(pg, aile, kare):
    if aile in ("bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte"): return kapali_tur(pg, aile, aile, kare)
    if aile == "kabuk":
        # ders adımı: kabuğun kendi hâlleri (adım: boşluk doldurma)
        git(pg, 1); kare("bos")
        pg.tap(".kt-tas[data-tas] >> nth=0"); pg.wait_for_timeout(120); kare("secili")
        git(pg, 1); dogru_cevapla(pg, "bosluk"); pg.wait_for_timeout(250); kare("dogru")
        git(pg, 1); yanlis_cevapla(pg, "bosluk"); pg.tap("[data-test=neden]"); pg.wait_for_selector("[data-test=neden-metin]"); pg.wait_for_timeout(150); kare("yanlis")
        git(pg, 1, ek="e2e-kitap-bekle"); kare("yukleniyor")
        git(pg, 1); pg.context.set_offline(True); yanlis_cevapla(pg, "bosluk"); pg.wait_for_timeout(200); kare("cevrimdisi"); pg.context.set_offline(False)
        pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/a2/99/A"); pg.wait_for_selector("[data-test=kitap-hata]"); pg.wait_for_timeout(200); kare("hata")
        return
    if aile == "bilgi":
        git(pg, 0); kare("bos")
        yok(aile, "secili", "Okuma ekranı; seçim yok."); yok(aile, "dogru", "Puansız; \"Anladım\" sonraki adıma geçer."); yok(aile, "yanlis", "Puansız; cevap yok.")
        git(pg, 0, ek="e2e-kitap-bekle"); kare("yukleniyor")
        git(pg, 0); pg.context.set_offline(True); pg.wait_for_timeout(150); kare("cevrimdisi"); pg.context.set_offline(False)
        yok(aile, "hata", "Ağ ve yapay zekâ kullanmaz; hata yolu yok (ünite açılamazsa kabuğun hata ekranı).")
        return
    if aile == "tekrarla":
        git(pg, EKRAN["tekrarla"]); kare("bos")
        yok(aile, "secili", "Tek eylem: sesli söyle; seçim yok.")
        dogru_cevapla(pg, "tekrarla"); pg.wait_for_timeout(250); kare("dogru")
        yok(aile, "yanlis", "Tanıma yokken \"Sesli söyledim\" puansız; tanımayla düşük puan \"Olmadı\" panelidir (kabuk tabakası).")
        git(pg, EKRAN["tekrarla"], ek="e2e-kitap-kirpim-bekle"); kare("yukleniyor")
        git(pg, EKRAN["tekrarla"]); pg.context.set_offline(True); pg.wait_for_timeout(150); kare("cevrimdisi"); pg.context.set_offline(False)
        yok(aile, "hata", "Mikrofon/tanıma hatası ortak mikrofon parçasında (K-0, ayrı testli).")
        return
    if aile == "yaz":
        git(pg, EKRAN["yaz"]); kare("bos")
        secili(pg, "yaz"); kare("secili")
        pg.tap("[data-test=kontrol]"); pg.wait_for_selector("[data-test=yaz-sonuc]"); pg.wait_for_selector("[data-test=yaz-bekliyor]", state="detached"); pg.wait_for_timeout(250); kare("dogru")
        yok(aile, "yanlis", "Açık uçlu: doğru/yanlış yok; model cevap ve düzeltmeler (Doğru karesi).")
        git(pg, EKRAN["yaz"]); secili(pg, "yaz"); AI["kip"] = "bekle"; pg.tap("[data-test=kontrol]"); pg.wait_for_selector("[data-test=yaz-bekliyor]"); pg.wait_for_timeout(150); kare("yukleniyor")
        AI["kip"] = "normal"; HELD.clear()
        git(pg, EKRAN["yaz"]); secili(pg, "yaz"); pg.context.set_offline(True); pg.tap("[data-test=kontrol]"); pg.wait_for_selector("[data-test=yaz-cevrimdisi]"); pg.wait_for_timeout(150); kare("cevrimdisi"); pg.context.set_offline(False)
        git(pg, EKRAN["yaz"]); secili(pg, "yaz"); AI["kip"] = "hata"; pg.tap("[data-test=kontrol]"); pg.wait_for_selector("[data-test=yaz-cevrimdisi]"); AI["kip"] = "normal"; pg.wait_for_timeout(150); kare("hata")
        return
    if aile == "konus":
        git(pg, EKRAN["konus"]); kare("bos")
        if mikrofon_bas(pg, pg.tap):  # kayıt alınamayan cihazda gövde baştan "kayıt yok": kayıt sürerken karesi yok
            pg.wait_for_timeout(500); kare("secili")
            if pg.locator("[data-test=mikrofon] button").count(): pg.tap("[data-test=mikrofon] button")
        else: yok(aile, "secili", "Kayıt alınamayan cihaz: mikrofon düğmesi yok, gövde baştan 'kayıt yok' hâlinde.")
        pg.wait_for_selector("[data-test=kaydi-dinle], [data-test=kayit-yok]"); pg.wait_for_timeout(250)
        kare("dogru")  # kayıt hazır: örnek cevap görünür, "Tamam" etkin (açık uçlu adım sonuç paneli açmadan sürer)
        yok(aile, "yanlis", "Açık uçlu: kayıt örnek cevapla karşılaştırılır; puan yok. Doğru karesi: kayıt hazır, örnek cevap açık.")
        git(pg, EKRAN["konus"], ek="e2e-kitap-kirpim-bekle"); kare("yukleniyor")
        git(pg, EKRAN["konus"]); pg.context.set_offline(True); pg.wait_for_timeout(150); kare("cevrimdisi"); pg.context.set_offline(False)
        pg.add_init_script(MIK_YOK); git(pg, EKRAN["konus"]); mikrofon_bas(pg, pg.tap); pg.wait_for_selector("[data-test=kayit-yok]"); pg.wait_for_timeout(150); kare("hata")
        return
    if aile == "partner":
        git(pg, EKRAN["partner"]); kare("bos")
        pg.tap("[data-test=kontrol]"); yaziya_gec(pg)
        pg.fill("[data-test=answer]", "Ich hätte gern einen Tee."); pg.tap("[data-test=submit]")
        pg.wait_for_function("() => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= 3"); pg.wait_for_timeout(200)
        pg.fill("[data-test=answer]", "Was kostet"); kare("secili")
        pg.fill("[data-test=answer]", "Was kostet der Tee?"); pg.tap("[data-test=submit]"); pg.wait_for_timeout(300)
        pg.fill("[data-test=answer]", "Zahlen, bitte."); pg.tap("[data-test=submit]"); pg.wait_for_selector("[data-test=partner-bitir]")
        pg.tap("[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=duzeltme]"); pg.wait_for_timeout(250); kare("dogru")
        yok(aile, "yanlis", "Açık uçlu konuşma; düzeltmeler raporda (Doğru karesi).")
        git(pg, EKRAN["partner"]); pg.tap("[data-test=kontrol]"); yaziya_gec(pg)
        AI["kip"] = "bekle"; pg.fill("[data-test=answer]", "Ich hätte gern einen Tee."); pg.tap("[data-test=submit]"); pg.wait_for_selector("[data-durum=yaziliyor]"); pg.wait_for_timeout(200); kare("yukleniyor")
        AI["kip"] = "normal"; HELD.clear()
        git(pg, EKRAN["partner"]); pg.context.set_offline(True); pg.tap("[data-test=kontrol]"); yaziya_gec(pg)
        pg.fill("[data-test=answer]", "Ich hätte gern einen Tee."); pg.tap("[data-test=submit]"); pg.wait_for_timeout(250); kare("cevrimdisi"); pg.context.set_offline(False)
        git(pg, EKRAN["partner"]); pg.tap("[data-test=kontrol]"); yaziya_gec(pg)
        AI["kip"] = "hata"; pg.fill("[data-test=answer]", "Ich hätte gern einen Tee."); pg.tap("[data-test=submit]")
        # K-6b3: sunucu hatasında karar alanı (Tekrar dene, Yapay zekâsız devam)
        pg.wait_for_selector("[data-test=partner-hata], [data-test=ipucu]"); AI["kip"] = "normal"; pg.wait_for_timeout(200); kare("hata")
        return
    if aile == "bolum-sonu":
        # A bölümü baştan sona (doğru) → çekmece; TEST bölümü yanlışlarla → eşik altı
        oyna(pg, "A", dogru=True); kare("bos")
        pg.tap("[data-test=uc-cumle] button[aria-pressed=true] >> nth=0"); pg.tap("[data-test=uc-cumle] button[aria-pressed=false] >> nth=0"); pg.wait_for_timeout(150); kare("secili")
        yok(aile, "dogru", "Boş karesi: %100, puan, üç cümle hazır seçili.")
        oyna(pg, "TEST", dogru=False); kare("yanlis")
        yok(aile, "yukleniyor", "Çekmece cihazdaki sonuçtan anında açılır; bekleme yok.")
        yok(aile, "cevrimdisi", "Ağ kullanmaz; çevrimdışında aynı görünür.")
        yok(aile, "hata", "Kayıt yazılamazsa ilerleme bu oturumda sürer; ayrı ekran yok.")
        return
    if aile == "unite-sonu":
        oyna(pg, "A", dogru=True); pg.tap("[data-test=bolum-bitir]"); pg.wait_for_function("() => location.hash.includes('/TEST')")
        oyna(pg, "TEST", dogru=True)
        pg.evaluate("() => { window.__kapali = true; }")
        pg.tap("[data-test=bolum-bitir]"); pg.wait_for_selector("[data-test=sandik]"); kare("bos")
        pg.wait_for_selector("[data-test=sandik][data-durum=acik]"); pg.wait_for_timeout(700); kare("dogru")
        for d, n in (("secili", "Tek eylem (Devam); seçim yok."), ("yanlis", "Ünite bütün bölümler bitince açılır; başarısız hâli yok."),
                     ("yukleniyor", "Bekleme yok."), ("cevrimdisi", "Ağ kullanmaz."), ("hata", "Hata yolu yok.")): yok(aile, d, n)
        return
    raise RuntimeError(aile)

def oyna(pg, bolum, dogru=True):
    pg.evaluate("() => { for (const k of ['e2e-kitap-ekran', 'e2e-kitap-bekle', 'e2e-kitap-kirpim-bekle']) sessionStorage.removeItem(k); }")
    # açık çekmece adres değişimini "geri" sayar: yeni belgeyle açılır
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/{bolum}")
    while True:
        pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu]")
        if pg.locator("[data-test=bolum-sonu]").count(): pg.wait_for_timeout(400); return
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
        if tur == "bilgi": pg.tap("[data-test=kontrol]"); continue
        if tur in ("yaz", "konus", "partner"):
            if tur == "yaz": pg.fill("[data-test=yaz-alan]", "Ich hätte gern einen Tee."); pg.tap("[data-test=kontrol]")
            elif tur == "konus":
                if mikrofon_bas(pg, pg.tap):
                    pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]"); pg.wait_for_timeout(300)
                    if not pg.locator("[data-test=kayit-yok]").count() and pg.locator("[data-test=mikrofon] button").count(): pg.tap("[data-test=mikrofon] button")
                pg.wait_for_selector("[data-test=kaydi-dinle], [data-test=kayit-yok]"); pg.tap("[data-test=kontrol]")
            else:
                pg.tap("[data-test=kontrol]"); yaziya_gec(pg)
                for s in ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte."]:
                    pg.fill("[data-test=answer]", s); pg.tap("[data-test=submit]"); pg.wait_for_timeout(250)
                pg.tap("[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=duzeltme], [data-test=rapor-yerel]"); pg.tap("[data-test=kontrol]"); continue
            if pg.locator("[data-test=devam]").count(): pg.tap("[data-test=devam]")
            continue
        (dogru_cevapla if dogru else yanlis_cevapla)(pg, tur)
        pg.tap("[data-test=devam]")

ETIKET = {"kabuk": "Ders adımı (kabuk)", "bilgi": "bilgi", "bosluk": "bosluk", "sec": "sec", "esle": "esle", "sirala": "sirala", "metinde_isaretle": "metinde_isaretle",
          "dikte": "dikte", "tekrarla": "tekrarla", "yaz": "yaz", "konus": "konus", "partner": "partner", "bolum-sonu": "Bölüm sonu", "unite-sonu": "Ünite sonu"}

def font(boy, kalin=False):
    for f in (["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"] if kalin else []) + ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(f): return ImageFont.truetype(f, boy)
    return ImageFont.load_default()

def sar(metin, f, en, d):
    satir, out = "", []
    for k in metin.split():
        t = (satir + " " + k).strip()
        if d.textlength(t, font=f) > en and satir: out.append(satir); satir = k
        else: satir = t
    return out + ([satir] if satir else [])

def birlestir(aile, kare_dir):
    s = 0.5; tw, th = int(W * s), int(H * s); bosluk = 16; ust = 96; sol = 70
    img = Image.new("RGB", (sol + len(DURUMLAR) * (tw + bosluk), ust + 2 * (th + bosluk) + 10), (246, 248, 252))
    d = ImageDraw.Draw(img)
    d.text((sol, 14), f"K-4 tabaka · {ETIKET[aile]} · 430×932, güvenli alan 59/34 · üst sıra açık, alt sıra koyu", fill=(20, 35, 59), font=font(22, True))
    for i, (k, ad) in enumerate(DURUMLAR):
        d.text((sol + i * (tw + bosluk), 60), ad, fill=(20, 35, 59), font=font(20, True))
    for j, tema in enumerate(("acik", "koyu")):
        y = ust + j * (th + bosluk)
        d.text((10, y + th // 2 - 10), "Açık" if tema == "acik" else "Koyu", fill=(20, 35, 59), font=font(18, True))
        for i, (k, ad) in enumerate(DURUMLAR):
            x = sol + i * (tw + bosluk)
            yol = os.path.join(kare_dir, f"{aile}-{k}-{tema}.png")
            if os.path.exists(yol):
                img.paste(Image.open(yol).convert("RGB").resize((tw, th)), (x, y))
                # güvenli alan çizgileri (pembe kesik)
                for yy in (int(59 * s), int((H - 34) * s)):
                    for xx in range(0, tw, 8): d.line([(x + xx, y + yy), (x + min(xx + 4, tw), y + yy)], fill=(236, 72, 153), width=1)
            else:
                d.rectangle([x, y, x + tw, y + th], fill=(226, 231, 238))
                f = font(16)
                for n, satir in enumerate(["Bu türde yok:"] + sar(YOK.get((aile, k), "—"), f, tw - 24, d)):
                    d.text((x + 12, y + 20 + n * 22), satir, fill=(60, 72, 90), font=font(16, n == 0))
    img.save(os.path.join(OUT, f"{aile}.png"))

AILELER = ["kabuk", "bilgi", "bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte", "tekrarla", "yaz", "konus", "partner", "bolum-sonu", "unite-sonu"]
SECIM = arg("--aile")
if SECIM: AILELER = [a for a in AILELER if a in SECIM.split(",")]

with sync_playwright() as p:
    serve(PORT)
    kare_dir = os.path.join(OUT, "kareler"); os.makedirs(kare_dir, exist_ok=True)
    tarayici = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    sayim = {}
    for aile in AILELER:
        for tema, sema in (("acik", "light"), ("koyu", "dark")):
            ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
            ctx.add_init_script(GUVENLI); ctx.add_init_script(TANIMA_YOK)
            if aile != "konus": ctx.add_init_script(MIK_YOK)
            ctx.grant_permissions(["microphone"])
            AI["kip"] = "normal"; HELD.clear()  # önceki ailede yarıda kalan hata kipi sonrakine geçmesin
            pg = new_page(ctx, ai); login_onboard(pg, PORT)
            def kare(durum, aile=aile, tema=tema, pg=pg):
                pg.evaluate("() => document.fonts && document.fonts.ready"); pg.wait_for_timeout(120)
                pg.screenshot(path=os.path.join(kare_dir, f"{aile}-{durum}-{tema}.png"))
                sayim[(aile, tema)] = sayim.get((aile, tema), 0) + 1
            try: aile_cek(pg, aile, kare)
            except Exception as e: check(False, f"{aile} {tema}: tabaka çekilemedi: {str(e)[:160]}")
            ctx.close()
        birlestir(aile, kare_dir)
        n = sayim.get((aile, "acik"), 0); m = sayim.get((aile, "koyu"), 0)
        yokn = len([1 for (a, d) in YOK if a == aile])
        check(n + yokn == len(DURUMLAR) and m + yokn == len(DURUMLAR), f"tabaka {aile}: açık {n} + koyu {m} kare, {yokn} durum bu türde yok (gerekçeli) → {len(DURUMLAR)} durum")
    tarayici.close()
    print(f"  tabaka: {len(AILELER)} aile, {sum(sayim.values())} kare ({OUT})")
finish()
