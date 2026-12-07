"""
K-19b ünite sonu sahnesi, sonuç ve Sesim uçtan uca (sahte ünite `#/kitap/ornek/1`; açık depoda kitap içeriği yok). Ünite bitince
kutlamadan önce "Ünite sonu konuşması" kartı; hedef başına metinsiz görev, sahte konuşma tanıma ve sahte kayıt (MediaRecorder):
  - tanındı: önce bir kalıp (Duyduklarım 1/3), sonra hepsi (3/3) → sonuç: üç yıldız, kayıt saklandı, "Şöyle denebilir" cümle cümle,
  - "Bir daha söyle": ikinci kayıt → "Sesin" kartında ilk gün ve bugün art arda,
  - izin yok: ikinci hedefte mikrofon reddedilir → "Bitir" yine çalışır, sonuçta örnek; kilitleyen adım yok → kutlama (ünite sonu),
  - görev ekranında Almanca metin yok (yalnız tanınan kalıplar), atla kartta var; ses günlüğü ayrı veritabanında (`dw-sesim`), iki kayıt,
  - Ben'de "Sesim": sayılar ve kayıt listesi, "Kayıtlarımı indir".
Her ekranda: yatay taşma yok, 44 px altı hedef yok, konsol hatası 0. Kareler `--out` altına (açık ve koyu, 430×932).
  python3 tests/e2e/v2_kitap_sahne.py [--out /tmp/kitap-sahne] [--browser webkit]
"""
import os, sys
from playwright.sync_api import sync_playwright

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_tabaka.py")
_g = {"__file__": _yol, "__name__": "k4_tabaka"}
exec(compile(open(_yol, encoding="utf-8").read().split("\nAILELER = [")[0], _yol, "exec"), _g)
serve, new_page, login_onboard, check, finish, arg = (_g[k] for k in ("serve", "new_page", "login_onboard", "check", "finish", "arg"))
oyna, ai, GUVENLI = (_g[k] for k in ("oyna", "ai", "GUVENLI"))
from v2_kitap_ortak import yoksun_ekle

PORT = int(os.environ.get("PORT", "4272")); _g["PORT"] = PORT
OUT = arg("--out", "/tmp/kitap-sahne")
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
# sahte tanıma (yalnız `e2e-sr` bayrağıyla; A bölümünün "tekrarla" adımları tanımasız yoldan geçer): kip 'yarim' ilk kalıbı,
# 'hepsi' örnek cevabı duyar, 'izin' izni reddeder
SAHTE = """
window.__sr = { kip: 'hepsi', yarim: 'Ich heiße Jonas.', hepsi: 'Ich heiße Jonas. Ich komme aus Graz. Ich wohne in Linz.' };
class SahteSR {
  start() {
    const k = window.__sr.kip;
    if (k === 'izin') { setTimeout(() => this.onerror && this.onerror({ error: 'not-allowed' }), 40); return; }
    setTimeout(() => { const r = [{ transcript: 'Ich heiße' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60);
  }
  stop() { setTimeout(() => { const t = window.__sr[window.__sr.kip] || '';
    const r = [{ transcript: t }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
let srAcik = false; try { srAcik = sessionStorage.getItem('e2e-sr') === '1'; } catch (e) {}
if (srAcik) { window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR; }
else { try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {} }
// sahte kayıt: akış ve MediaRecorder (dur → küçük bir ses parçası)
class SahteMR { constructor(s) { this.stream = s; this.state = 'inactive'; this.mimeType = 'audio/webm'; }
  start() { this.state = 'recording'; }
  stop() { this.state = 'inactive'; setTimeout(() => { this.ondataavailable && this.ondataavailable({ data: new Blob([new Uint8Array(2048)], { type: 'audio/webm' }) }); this.onstop && this.onstop(); }, 20); } }
window.MediaRecorder = SahteMR;
try { Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop() {} }] }) } }); } catch (e) {}
const ss = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {},
  speak(u) { setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 60); }, cancel() {} };
Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss });
try { sessionStorage.setItem('e2e-prova', '1'); localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {}
"""
OLC = """(kok) => { const k = document.querySelector(kok); if (!k) return null;
  const g = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const kucuk = [...k.querySelectorAll('button, a[href]')].filter(g).filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; })
    .map((e) => (e.innerText || e.getAttribute('aria-label') || '').slice(0, 20));
  const alt = Math.max(...[...k.querySelectorAll('*')].filter(g).map((e) => e.getBoundingClientRect().bottom));
  return { yatay: document.documentElement.scrollWidth - innerWidth, kucuk, alt }; }"""

def olc(pg, kok, ad):
    o = pg.evaluate(OLC, kok)
    if not o: check(False, f"{ad}: {kok} yok"); return
    check(o["yatay"] <= 0, f"{ad}: yatay taşma yok ({o['yatay']})")
    check(not o["kucuk"], f"{ad}: 44 px altı hedef yok ({o['kucuk']})")
    check(o["alt"] <= H + 1, f"{ad}: kaydırmasız ({o['alt']:.0f} ≤ {H})")

def kare(pg, ad):
    for tema in ("light", "dark"):
        pg.emulate_media(color_scheme=tema)
        pg.wait_for_timeout(120)
        pg.screenshot(path=os.path.join(OUT, f"sahne-{ad}-{'acik' if tema == 'light' else 'koyu'}.png"))
    pg.emulate_media(color_scheme="light")

def soyle(pg, kip):
    pg.evaluate("(k) => { window.__sr.kip = k; }", kip)
    t0 = pg.get_attribute("[data-test=sahne]", "data-tani")
    pg.tap("[data-test=mikrofon] button")
    if kip == "izin": pg.wait_for_selector("[data-test=sahne-izin-yok]", timeout=4000); return
    pg.wait_for_selector("[data-test=sahne][data-dinliyor='1']", timeout=4000)
    pg.wait_for_timeout(200)
    return t0

with sync_playwright() as p:
    serve(PORT)
    os.makedirs(OUT, exist_ok=True)
    tarayici = getattr(p, TARAYICI).launch()
    ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme="light", reduced_motion="reduce", locale="tr-TR", service_workers="block")
    ctx.add_init_script(GUVENLI); yoksun_ekle(ctx); ctx.add_init_script(SAHTE)
    hatalar = []
    pg = new_page(ctx, ai)
    pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    pg.on("pageerror", lambda e: hatalar.append(str(e)))
    login_onboard(pg, PORT)

    # ünite sonuna: A tanımasız, TEST tanımalı belgeyle (sahnede sahte tanıma gerekir)
    pg.evaluate("() => sessionStorage.setItem('e2e-sr', '0')")
    oyna(pg, "A", dogru=True); pg.tap("[data-test=bolum-bitir]"); pg.wait_for_function("() => location.hash.includes('/TEST')")
    pg.evaluate("() => sessionStorage.setItem('e2e-sr', '1')")
    oyna(pg, "TEST", dogru=True); pg.tap("[data-test=bolum-bitir]")
    pg.wait_for_selector("[data-test=sahne-karti], [data-test=unite-sonu]", timeout=20000)
    check(pg.locator("[data-test=sahne-karti]").count() == 1, "ünite bitince kutlamadan önce 'Ünite sonu konuşması' kartı")
    check(pg.locator("[data-test=sahne-atla]").count() == 1, "kartta atla düğmesi var")
    olc(pg, "[data-test=sahne-karti]", "kart"); kare(pg, "kart")
    pg.tap("[data-test=sahne-basla]"); pg.wait_for_selector("[data-test=sahne]")

    # hedef 1: görev ekranı metinsiz
    de_gorev = pg.locator("[data-test=sahne-gorev] [lang=de]").count()
    de_bos = pg.evaluate("() => [...document.querySelectorAll('[data-test=sahne-kalip][data-tanindi=\"0\"]')].map((e) => e.innerText.trim()).filter(Boolean).length")
    check(de_gorev == 0 and de_bos == 0, f"görevde Almanca metin yok (görev {de_gorev}, duyulmamış kalıp yazısı {de_bos})")
    check(pg.locator("[data-test=sahne-gorev] li").count() == 3, "görev üç maddeye bölündü")
    olc(pg, "[data-test=sahne]", "görev"); kare(pg, "gorev")
    soyle(pg, "yarim"); kare(pg, "dinliyor")
    pg.tap("[data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=sahne][data-dinliyor='0'][data-tani='1']", timeout=5000)
    check(True, "ilk denemede bir kalıp duyuldu (1/3)")
    soyle(pg, "hepsi"); pg.tap("[data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=sahne][data-dinliyor='0'][data-tani='3']", timeout=5000)
    check(pg.locator("[data-test=sahne-kalip][data-tanindi='1']").count() == 3, "Duyduklarım 3/3 yeşil")
    olc(pg, "[data-test=sahne]", "görev 3/3"); kare(pg, "duyduklarim")
    pg.tap("[data-test=sahne-bitir]"); pg.wait_for_selector("[data-test=sahne-sonuc]")
    check(pg.get_attribute("[data-test=sahne-sonuc]", "data-yildiz") == "3", "üç kalıbın üçü → üç yıldız")
    check(pg.get_attribute("[data-test=sahne-sonuc]", "data-kayit") == "kaydedildi", "kayıt ses günlüğüne yazıldı")
    check(pg.locator("[data-test=sahne-ornek-cumle]").count() == 3, "'Şöyle denebilir' cümle cümle (3)")
    pg.wait_for_selector("[data-test=sesin-son]")
    olc(pg, "[data-test=sahne-sonuc]", "sonuç"); kare(pg, "sonuc")

    # bir daha söyle → ikinci kayıt: ilk gün ve bugün
    pg.tap("[data-test=sahne-bir-daha]"); pg.wait_for_selector("[data-test=sahne][data-hedef='0']")
    soyle(pg, "hepsi"); pg.tap("[data-test=mikrofon] button")
    pg.wait_for_selector("[data-test=sahne][data-dinliyor='0'][data-tani='3']", timeout=5000)
    pg.tap("[data-test=sahne-bitir]"); pg.wait_for_selector("[data-test=sesin-ilk]")
    check(pg.locator("[data-test=sesin-ilk]").count() == 1 and pg.locator("[data-test=sesin-son]").count() == 1 and pg.locator("[data-test=sesin-art-arda]").count() == 1, "Sesin: ilk gün ve bugün art arda")
    olc(pg, "[data-test=sahne-sonuc]", "sonuç ve Sesim"); kare(pg, "sesim")

    # hedef 2: izin yok → yine biter
    pg.tap("[data-test=sahne-sonraki]"); pg.wait_for_selector("[data-test=sahne][data-hedef='1']")
    soyle(pg, "izin"); kare(pg, "izin-yok")
    olc(pg, "[data-test=sahne]", "izin yok")
    pg.tap("[data-test=sahne-bitir]"); pg.wait_for_selector("[data-test=sahne-sonuc]")
    pg.wait_for_timeout(300)
    y0, kd, sy = pg.get_attribute("[data-test=sahne-sonuc]", "data-yildiz"), pg.get_attribute("[data-test=sahne-sonuc]", "data-kayit"), pg.locator("[data-test=sesin-yok]").count()
    check(y0 == "0" and kd == "yok" and sy == 1 and pg.locator("[data-test=sahne-ornek-cumle]").count() == 4, f"izin yokken sonuç: örnek ve kayıt yok notu (yıldız {y0}, kayıt {kd}, not {sy})")
    pg.tap("[data-test=sahne-sonraki]"); pg.wait_for_selector("[data-test=unite-sonu]", timeout=8000)
    check(True, "son hedeften sonra kutlama (ünite sonu); kilitleyen adım 0")

    n = pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw-sesim'); q.onsuccess = () => ok(q.result); q.onerror = no; });
      const v = await new Promise((ok, no) => { const r = d.transaction('kayit').objectStore('kayit').getAll(); r.onsuccess = () => ok(r.result); r.onerror = no; }); d.close();
      return v.map((x) => x.hedef); }""")
    check(n == ["ornek:u01:h0", "ornek:u01:h0"], f"ses günlüğü: hedef 1 için iki kayıt ({n})")

    # Ben'de Sesim
    pg.evaluate("() => sessionStorage.setItem('e2e-kitap-yolu', '1')")
    pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/ben")
    pg.wait_for_selector("[data-test=sesim-ac]", timeout=15000)
    alt = pg.inner_text("[data-test=sesim-alt]")
    check("konuştun" in alt, f"Ben satırı ölçülen süreyi yazar ({alt})")
    pg.tap("[data-test=sesim-ac]"); pg.wait_for_selector("[data-test=sesim-hedef]")
    check(pg.locator("[data-test=sesim-hedef]").count() == 1 and pg.locator("[data-test=sesim-indir]").count() == 1, "Sesim listesi: bir hedef, 'Kayıtlarımı indir'")
    pg.locator("[data-test=sesim]").scroll_into_view_if_needed(); kare(pg, "ben-sesim")
    with pg.expect_download(timeout=5000) as dl:
        pg.tap("[data-test=sesim-indir]")
    check(dl.value.suggested_filename.startswith("sesim-ornek-u01-hedef1-"), f"indirilen dosya adı ({dl.value.suggested_filename})")

    check(not hatalar, f"konsol hatası yok ({hatalar[:3]})")
    ctx.close(); tarayici.close()
finish()
