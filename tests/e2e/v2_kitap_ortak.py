"""K-5: kitap oynatıcısında e2e cevabıyla bir ekranı geçmek (v2_kitap_gercek.py'deki cevaplama kuralı; dokunma bulgusu toplamaz)."""
import json, sys
from playwright.sync_api import TimeoutError as SureDoldu
from common import check

def cevapla_basit(pg, tur, c, basamak):
    if tur == "bilgi":
        # K-13 Ek md. 5: "Ders: …" kartı sayfa sayfa ("Devam"), son sayfada "Anladım"
        while pg.locator(".kt-govde [data-test=ders-devam]").count(): pg.click(".kt-govde [data-test=ders-devam]")
        pg.click("[data-test=kontrol]"); return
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
        for l, r in c["ciftler"]:
            if pg.get_attribute(f"[data-sol='{l}']", "aria-pressed") != "true": pg.click(f"[data-sol='{l}']")
            pg.click(f"[data-sag='{r}']")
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
        # kayıt alınamayan ortamda gövde baştan "kayıt yok" hâlinde açılır: mikrofon düğmesi yoktur
        pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]", timeout=10000)
        if pg.locator("[data-test=kayit-yok]").count() == 0:
            pg.click("[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=kayit-yok], [data-test=kaydi-dinle]", timeout=5000)
        pg.click("[data-test=kontrol]"); return
    if tur == "partner":
        pg.click("[data-test=kontrol]")
        cumleler = ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte.", "Na klar, mache ich.", "Das finde ich prima.", "Super, danke dir.", "Wir sehen uns später.", "Keine Ahnung, ehrlich."]
        for i in range(max(3, c["ogrenciTur"]) + 2):
            if i >= 3 and pg.locator("[data-test=partner-bitir]").count(): break
            n = pg.locator("[data-test=partner-sohbet] [data-test=balon]").count()
            pg.fill("[data-test=answer]", cumleler[i % len(cumleler)]); pg.click("[data-test=submit]")
            pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n + 1)", arg=n)
            pg.wait_for_timeout(150)
        pg.click("[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=partner-rapor] [data-test=duzeltme], [data-test=rapor-yerel]"); pg.wait_for_selector("[data-test=kontrol]")
        pg.click("[data-test=kontrol]"); return
    raise RuntimeError("bilinmeyen tür " + tur)

# kaydırma: mobil WebKit'te fare tekerleği yok (Mouse.wheel hata verir); ekranın ortasındaki öğenin kaydırılabilen atası (yoksa sayfa) kaydırılır
KAYDIR = """(d) => { let e = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  while (e && e !== document.body) { const s = getComputedStyle(e); if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight) break; e = e.parentElement; }
  (e && e !== document.body ? e : (document.scrollingElement || document.documentElement)).scrollBy(0, d); }"""

def gez(pg, adres):
    """about:blank üstünden temiz gezinme. İki çekirdekli denetim ortamında WebKit, önceki sayfanın yarıda kesilen istekleri sahte sunucuda
    kapanırken (günlükte BrokenPipe) yeni gezinmeyi ara sıra "WebKit encountered an internal error" ile düşürüyor: sunucuyla tarayıcı
    arasındaki taşıma kusuru, uygulama değil (6 Aralık: kitap kılığı testinde beş koşunun ikisi). Yalnız bu hata için bir kez yeniden
    denenir ve satır günlüğe yazılır; başka her hata ve ikinci düşüş yukarı çıkar."""
    pg.goto("about:blank")
    try: pg.goto(adres)
    except Exception as e:
        if "internal error" not in str(e): raise
        print("    yeniden gezinme (taşıma kusuru): " + str(e).split("\n")[0][:90])
        pg.wait_for_timeout(300); pg.goto("about:blank"); pg.goto(adres)

def bekle_kosul(pg, js, arg=None, sure=5000):
    """Sabit bekleme yerine koşul beklenir; süre dolarsa sessiz geçer (ardından gelen denetim satırı kırmızıyı yazar)"""
    try: pg.wait_for_function(js, arg=arg, timeout=sure); return True
    except Exception: return False

def hep(pg, js, sure, arg=None):
    """Yokluk denetimi: koşul `sure` ms boyunca hiç bozulmadı mı (tek okuma yerine süre boyunca gözlenir; bozulduğu an False).
    Yalnız sürenin dolması "bozulmadı" sayılır: koşulun kendisi hata verirse (öğe yok, sayfa değişti) hata yukarı çıkar, yeşil sayılmaz."""
    try: pg.wait_for_function(f"(a) => !(({js})(a))", arg=arg, timeout=sure, polling=50); return False
    except SureDoldu: return True

def mikrofon_bas(pg, bas):
    """Konuşma gövdesi: mikrofon düğmesi ya da kayıt alınamayan cihazın "kayıt yok" hâli beklenir; düğme varsa dokunulur (koşulsuz dokunuş yok).
    Düğmeye dokunulduysa True."""
    pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]", timeout=10000)
    if pg.locator("[data-test=kayit-yok]").count(): return False
    bas("[data-test=mikrofon] button"); return True

# Yoksunluk kipleri (K-22): denetim ortamında olmayan cihaz yeteneği yerel tarayıcıda da kaldırılır; o kipte de her ekran kaydırmasız,
# akış sonuna kadar yürür, konsol hatası 0. `--yoksun kayit,titresim,tanima` (denetimin `ortam:` satırında false olanlar); `--kayitsiz` = kayit.
_YOKSUN_BETIK = {
    "kayit": "delete window.MediaRecorder;",
    "titresim": "delete Navigator.prototype.vibrate; delete navigator.vibrate;",
    "tanima": "delete window.webkitSpeechRecognition; delete window.SpeechRecognition;",
    "ses": "delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; delete Window.prototype.speechSynthesis;",
    "mikrofon": "if (window.MediaDevices) delete MediaDevices.prototype.getUserMedia; if (navigator.mediaDevices) delete navigator.mediaDevices.getUserMedia;",
}
def _yoksun(argv):
    out = []
    if "--kayitsiz" in argv: out.append("kayit")
    if "--yoksun" in argv:
        i = argv.index("--yoksun")
        for x in (argv[i + 1] if i + 1 < len(argv) else "").split(","):
            x = x.strip()
            if not x: continue
            if x not in _YOKSUN_BETIK: raise SystemExit(f"--yoksun: bilinmeyen yetenek '{x}' (bilinenler: {', '.join(_YOKSUN_BETIK)})")
            if x not in out: out.append(x)
    return out
YOKSUN = _yoksun(sys.argv)
YOKSUN_BETIK = " ".join(f"try {{ {_YOKSUN_BETIK[x]} }} catch (e) {{}}" for x in YOKSUN)
if YOKSUN: print("  yoksunluk kipi:", ", ".join(YOKSUN))
def yoksun_ekle(ctx):
    """bağlama yoksunluk betiği (kip yoksa hiçbir şey eklemez)"""
    if YOKSUN_BETIK: ctx.add_init_script(YOKSUN_BETIK)
