"""
K-19b "Rol al" provası uçtan uca (sahte ünite `#/kitap/ornek/1/gun/1`; açık depoda kitap içeriği yok). Gün sonunda bölüm sonundan
önce "Bugünün sahnesi" kartı; beş tur baştan sona, sahte konuşma tanıma ve sahte cihaz sesiyle üç yol:
  - tanındı: her öğrenci satırı tanınır, tur sonu → sonraki tur; 5. turda ekranda Almanca yok; sayaç "Bugün N satır söyledin" artar,
  - tutmadı: yanlış söz → "Bir kez daha" → ikinci yanlış → "kendin karar ver" (Örneği dinle · Bir daha · Oldu); kilitleyen satır yok,
  - izin yok: tanıma izni reddedilir → "kendin karar ver" yolu, prova sonuna kadar yürür,
  - "Bugün atla": kart kapanır, gün sonu gelir; aynı gün yeniden açılınca kart yok,
  - yarıda kapat → yeniden aç: kaldığı tur ve satırdan sürer.
Her ekranda: yatay taşma yok, 44 px altı hedef yok, konsol hatası 0. K-93: kart, dinle ve sıra ekranı güvenli alan 59 / 34 iken
430×932, 393×852, 375×667'de sığar (taşma 0, içerik çentiğin altında, son düğme ev çubuğunun üstünde). Kareler `--out` altına (açık ve koyu, 430×932).
  python3 tests/e2e/v2_kitap_prova.py [--out /tmp/kitap-prova] [--browser webkit]
"""
import json, os
from playwright.sync_api import sync_playwright
from common import serve, new_page, login_onboard, arg, check, finish, default_ai
from v2_kitap_ortak import cevapla_basit, gez, yoksun_ekle

PORT = int(os.environ.get("PORT", "4271"))
OUT = arg("--out", "/tmp/kitap-prova")
TARAYICI = arg("--browser", "chromium")
W, H = 430, 932
# sahte tanıma: kip 'aynen' ekrandaki hedef satırı duyar; 'yanlis' başka bir şey; 'izin' izin reddi
SAHTE_SR = """
window.__sr = { kip: 'aynen' };
class SahteSR {
  start() {
    const k = window.__sr.kip;
    if (k === 'izin') { setTimeout(() => this.onerror && this.onerror({ error: 'not-allowed' }), 40); return; }
    setTimeout(() => { const r = [{ transcript: 'ähm' }]; r.isFinal = false; this.onresult && this.onresult({ results: [r] }); }, 60);
  }
  stop() { setTimeout(() => { const h = document.querySelector('[data-test=e2e-prova-hedef]');
    const t = window.__sr.kip === 'aynen' ? (h ? h.dataset.de : '') : 'Kartoffel Fahrrad Wolke';
    const r = [{ transcript: t }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); this.onend && this.onend(); }, 80); }
  abort() { setTimeout(() => this.onend && this.onend(), 10); }
}
// gün boyunca tanıma yok (konuşma adımları "Sesli söyledim" yoluyla geçilir); gün bitince `e2e-sr` bayrağıyla sayfa yeniden açılır
let srAcik = false; try { srAcik = sessionStorage.getItem('e2e-sr') === '1'; } catch (e) {}
if (srAcik) { window.webkitSpeechRecognition = SahteSR; window.SpeechRecognition = SahteSR; }
else { try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {} }
"""
SES_SAHTE = """(() => { const b = new Set(); const ss = { speaking: false, pending: false, paused: false, getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {},
  speak(u) { const k = { u, t: setTimeout(() => { b.delete(k); u.onstart && u.onstart(); u.onend && u.onend(); }, 120) }; b.add(k); },
  cancel() { for (const k of [...b]) { clearTimeout(k.t); b.delete(k); k.u.onerror && k.u.onerror({ error: 'interrupted' }); } } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => ss }); })();"""
BAYRAK = "try { sessionStorage.setItem('e2e-prova', '1'); localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {}"
OLC = """() => { const k = document.querySelector('[data-test=prova], [data-test=prova-karti]'); if (!k) return null;
  const g = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const kucuk = [...k.querySelectorAll('button, a[href]')].filter(g).filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; })
    .map((e) => (e.innerText || e.getAttribute('aria-label') || '').slice(0, 20));
  // yazının dili: en yakın lang özniteliği (Almanca balonun içindeki Türkçe ipucu lang=tr)
  const yazi = []; const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.textContent.trim() && n.parentElement && g(n.parentElement)) yazi.push(n); }
  const almanca = yazi.filter((n) => n.parentElement.closest('[lang]')?.getAttribute('lang') === 'de').map((n) => n.textContent.trim());
  return { yatay: document.documentElement.scrollWidth - innerWidth, kucuk, almanca, yonerge: k.querySelectorAll('[data-test=prova-yonerge]').length }; }"""

# K-93: güvenli alan (iPhone çentiği 59, ev çubuğu 34) değişkenle taklit edilir (Playwright'ta env() 0 döner); üç telefon ölçüsünde
# ekran sığar: taşma 0, içerik çentiğin hemen altında başlar, son düğme ev çubuğunun üstünde kalır
SIGMA_STIL = """() => { if (document.getElementById('e2e-sigma')) return; const s = document.createElement('style'); s.id = 'e2e-sigma';
  s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); }"""
SIGMA_OLC = """(sel) => { const k = document.querySelector(sel); if (!k) return null;
  const g = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const se = document.scrollingElement, cs = getComputedStyle(k), r = k.getBoundingClientRect();
  const ilk = [...k.children].find(g);
  const dug = [...k.querySelectorAll('button, a[href]')].filter(g).map((b) => b.getBoundingClientRect());
  return { sayfa: se.scrollHeight - innerHeight, ic: k.scrollHeight - k.clientHeight, ust: Math.round(r.top + parseFloat(cs.paddingTop)),
    ilk: ilk ? Math.round(ilk.getBoundingClientRect().top) : null, alt: dug.length ? Math.round(Math.max(...dug.map((b) => b.bottom))) : null,
    h: innerHeight, gorunen: dug.filter((b) => b.top >= 0 && b.bottom <= innerHeight + 0.5).length, dugme: dug.length }; }"""
OLCULER = ((430, 932), (393, 852), (375, 667))

def sigma(pg, ad, sel, kare=None, kad=None):
    pg.evaluate(SIGMA_STIL)
    for w, h in OLCULER:
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(200)
        o = pg.evaluate(SIGMA_OLC, sel)
        if not o: check(False, f"{ad} {w}×{h}: ekran yok"); continue
        print(f"  ölçü {ad} {w}×{h}: {o}")
        check(max(o["sayfa"], o["ic"]) <= 0, f"{ad} {w}×{h}: taşma yok (sayfa {o['sayfa']}, iç {o['ic']})")
        check(59 <= o["ust"] <= 59 + 24 and (o["ilk"] or 0) >= 59, f"{ad} {w}×{h}: içerik çentiğin altında başlar (üst {o['ust']}, ilk öğe {o['ilk']})")
        check(o["alt"] is not None and o["alt"] <= h - 34, f"{ad} {w}×{h}: son düğme ev çubuğunun üstünde (alt {o['alt']} ≤ {h - 34})")
        check(o["gorunen"] == o["dugme"], f"{ad} {w}×{h}: bütün düğmeler görünür ({o['gorunen']}/{o['dugme']})")
        if kare and kad and (w, h) == (430, 932): kare(f"sigma-{kad}")
    pg.set_viewport_size({"width": W, "height": H})
    pg.evaluate("() => document.getElementById('e2e-sigma')?.remove()")

# K-93 md. 11: doğru cevaptaki "+10" zeminiyle en az 4,5 kontrast (açık ve koyu tema)
KONTRAST = """() => { const e = document.querySelector('[data-test=prova-tanindi] span'); if (!e) return null;
  const rgb = (c) => { const v = (c.match(/[\\d.]+/g) || []).map(Number); return c.startsWith('color(') ? v.map((x, i) => i < 3 ? x * 255 : x) : v; };
  let z = e, bg = null; while (z) { const v = rgb(getComputedStyle(z).backgroundColor); if (v.length >= 3 && (v.length < 4 || v[3] > 0.5)) { bg = v; break; } z = z.parentElement; }
  return { fg: rgb(getComputedStyle(e).color), bg: bg || [255, 255, 255] }; }"""
def kontrast(o):
    def L(c):
        c = [x / 255 for x in c[:3]]; c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    a, b = sorted((L(o["fg"]), L(o["bg"])), reverse=True)
    return round((a + 0.05) / (b + 0.05), 2)

def olc(pg, ad, metinsiz=False):
    o = pg.evaluate(OLC)
    if not o: check(False, f"{ad}: prova ekranı yok"); return
    check(o["yatay"] <= 0, f"{ad}: yatay taşma yok ({o['yatay']})")
    check(not o["kucuk"], f"{ad}: 44 px altı hedef yok ({o['kucuk']})")
    check(o["yonerge"] <= 1, f"{ad}: yönerge tek yerde")
    if metinsiz: check(not o["almanca"], f"{ad}: metinsiz turda Almanca metin yok ({o['almanca'][:2]})")

def gun_bitir(pg):
    for _ in range(80):
        pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu], [data-test=prova-karti], [data-test=kitap-hata]", timeout=20000)
        if pg.locator("[data-test=bolum-sonu], [data-test=prova-karti]").count(): return True
        if pg.locator("[data-test=kitap-hata]").count(): return False
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur")
        e = pg.locator("[data-test=e2e-cevap]")
        cevapla_basit(pg, tur, json.loads(e.get_attribute("data-cevap")), int(e.get_attribute("data-basamak")))
        if tur not in ("bilgi", "konus", "partner"): pg.wait_for_selector("[data-test=geri-bildirim]", timeout=15000)
        if pg.locator("[data-test=devam]").count(): pg.click("[data-test=devam]")
    return False

def gun_ac(pg, gun=1):
    pg.evaluate("() => sessionStorage.setItem('e2e-sr', '0')")
    gez(pg, f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/gun/{gun}")
    if not gun_bitir(pg): return False
    # gün bitti (kaldığı yer kayıtlı): tanımalı sayfa yeniden açılır, gün sonu (ve prova kapısı) yeniden gelir
    pg.evaluate("() => sessionStorage.setItem('e2e-sr', '1')")
    gez(pg, f"http://127.0.0.1:{PORT}/#/kitap/ornek/1/gun/{gun}")
    pg.wait_for_selector("[data-test=bolum-sonu], [data-test=prova-karti]", timeout=20000)
    return True

def sira_oyna(pg, kip, kare=None):
    """o anki sıra: öğrencinin sırasıysa söyler (kip), karşı rolse kendiliğinden geçmesini bekler. Dönüş: yeni hal"""
    hal = pg.get_attribute("[data-test=prova]", "data-hal")
    if hal == "karsi":
        s = pg.get_attribute("[data-test=prova]", "data-sira")
        pg.wait_for_function("(s) => { const e = document.querySelector('[data-test=prova]'); return !e || e.dataset.sira !== s || e.dataset.hal === 'tur-sonu'; }", arg=s, timeout=5000)
        return "gecti"
    if hal == "kendin":
        pg.click("[data-test=prova-oldu]"); return "oldu"
    pg.evaluate("(k) => { window.__sr.kip = k; }", kip)
    s = pg.get_attribute("[data-test=prova]", "data-sira"); dn = pg.get_attribute("[data-test=prova]", "data-deneme")
    pg.click("[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=mikrofon][data-durum=dinliyor], [data-test=prova-kendin]", timeout=4000)
    if kip == "izin": pg.wait_for_selector("[data-test=prova-kendin]", timeout=4000)
    if pg.locator("[data-test=prova-kendin]").count(): return "kendin"
    if kare: kare("dinliyor")
    pg.click("[data-test=mikrofon] button")
    pg.wait_for_function("([s, dn]) => { const e = document.querySelector('[data-test=prova]'); return !e || e.dataset.sira !== s || (e.dataset.deneme !== dn && ['tanindi','tutmadi','kendin','tur-sonu'].includes(e.dataset.hal)); }", arg=[s, dn], timeout=6000)
    return pg.get_attribute("[data-test=prova]", "data-hal")

def tur_oyna(pg, tur, kip, kare=None):
    check(pg.get_attribute("[data-test=prova]", "data-tur") == str(tur), f"tur {tur} açıldı")
    if tur == 1:
        if kare: kare("tur1-dinle"); sigma(pg, "tur 1 dinle", "[data-test=prova]", kare, "dinle")
        pg.click("[data-test=prova-devam]"); return
    ilk = True
    for _ in range(40):
        if pg.get_attribute("[data-test=prova]", "data-hal") == "tur-sonu": break
        if ilk and pg.get_attribute("[data-test=prova]", "data-hal") == "sira":
            if kare: kare(f"tur{tur}-sira")
            olc(pg, f"tur {tur} sıra sende", metinsiz=(tur == 5)); ilk = False
            if kare and tur == 3: sigma(pg, "tur 3 sıra", "[data-test=prova]", kare, "sira")
        h = sira_oyna(pg, kip)
        if h == "tanindi" and kare and tur == 3:
            kare("tur3-tanindi"); o = pg.evaluate(KONTRAST)
            check(bool(o) and kontrast(o) >= 4.5, f"'+10' kontrastı ≥ 4,5 ({kontrast(o) if o else 'yok'}; yazı {o and o['fg']}, zemin {o and o['bg']})")
        if h in ("tanindi",):
            pg.wait_for_function("() => { const e = document.querySelector('[data-test=prova]'); return !e || e.dataset.hal !== 'tanindi'; }", timeout=4000)
    check(pg.get_attribute("[data-test=prova]", "data-hal") == "tur-sonu", f"tur {tur} sonu")
    if kare and tur in (3, 5): kare(f"tur{tur}-sonu")
    pg.click("[data-test=prova-sonraki-tur]")

with sync_playwright() as p:
    serve(PORT)
    os.makedirs(OUT, exist_ok=True)
    tarayici = getattr(p, TARAYICI).launch()
    for tema, sema in (("acik", "light"), ("koyu", "dark")):
        ctx = tarayici.new_context(viewport={"width": W, "height": H}, device_scale_factor=1, has_touch=True, color_scheme=sema, reduced_motion="reduce", locale="tr-TR", service_workers="block")
        yoksun_ekle(ctx); ctx.add_init_script(SAHTE_SR); ctx.add_init_script(SES_SAHTE); ctx.add_init_script(BAYRAK)
        hatalar = []
        pg = new_page(ctx, default_ai)
        pg.on("console", lambda m: hatalar.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: hatalar.append(str(e)))
        login_onboard(pg, PORT)
        kare = lambda ad: pg.screenshot(path=os.path.join(OUT, f"prova-{ad}-{tema}.png"))

        # 1. tanındı yolu: kart → beş tur → gün sonu
        check(gun_ac(pg, 1), f"{tema}: gün 1 sonuna gelindi")
        check(pg.locator("[data-test=prova-karti]").count() == 1, f"{tema}: gün sonunda önce 'Bugünün sahnesi' kartı")
        check("Bugünün sahnesi" in pg.inner_text("[data-test=prova-karti]"), f"{tema}: kart başlığı")
        olc(pg, f"{tema} kart"); kare("kart"); sigma(pg, f"{tema} kart", "[data-test=prova-karti]", kare, "kart")
        pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova]")
        for t in (1, 2, 3, 4, 5): tur_oyna(pg, t, "aynen", kare if t in (1, 3, 4, 5) else None)
        pg.wait_for_selector("[data-test=bolum-sonu]", timeout=5000)
        check(True, f"{tema}: prova bitince gün sonu")
        # aynı gün yeniden: kart yok (bitti)
        check(gun_ac(pg, 1) and pg.locator("[data-test=prova-karti]").count() == 0, f"{tema}: biten provada kart yeniden çıkmaz")

        if tema == "acik":
            # 2. tutmadı yolu ve izin yok: gün 2 (başka sahne)
            check(gun_ac(pg, 2), "gün 2 sonuna gelindi")
            pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova]")
            tur_oyna(pg, 1, "aynen")
            # 2. turun ilk öğrenci satırı: iki yanlış → kendin karar ver
            h1 = sira_oyna(pg, "yanlis"); check(h1 == "tutmadi", f"ilk yanlışta 'bir kez daha' ({h1})"); kare("tutmadi")
            h2 = sira_oyna(pg, "yanlis"); check(h2 == "kendin", f"ikinci yanlışta 'kendin karar ver' ({h2})"); kare("kendin")
            check(pg.locator("[data-test=prova-ornek]").count() == 1 and pg.locator("[data-test=prova-oldu]").count() == 1, "örneği dinle ve oldu düğmeleri")
            olc(pg, "kendin karar ver")
            pg.click("[data-test=prova-oldu]")
            # yarıda kapat → yeniden aç: kaldığı yerden
            s0 = pg.get_attribute("[data-test=prova]", "data-sira")
            pg.click("[data-test=prova-kapat]"); pg.wait_for_selector("[data-test=bolum-sonu]")
            check(gun_ac(pg, 2) and pg.locator("[data-test=prova-karti]").count() == 1, "yarıda kalan provada kart yeniden çıkar")
            pg.click("[data-test=prova-basla]"); pg.wait_for_selector("[data-test=prova]")
            check(pg.get_attribute("[data-test=prova]", "data-tur") == "2" and pg.get_attribute("[data-test=prova]", "data-sira") == s0, f"kaldığı tur ve satırdan sürer (sıra {s0})")
            # izin yok: kalan bütün satırlar "kendin karar ver" ile; hiçbir satır kilitlemez
            pg.evaluate("() => { window.__sr.kip = 'izin'; }")
            for t in (2, 3, 4, 5): tur_oyna(pg, t, "izin", kare if t == 3 else None)
            pg.wait_for_selector("[data-test=bolum-sonu]", timeout=5000)
            check(True, "izin yokken prova sonuna kadar yürür (kilitleyen satır 0)")
            # 3. atla: yeni bağlamda gün 1 → atla → gün sonu
            pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
              await new Promise((ok, no) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').delete('kitap:prova:ornek:u01:g1'); t.oncomplete = ok; t.onerror = no; }); d.close(); }""")
            check(gun_ac(pg, 1) and pg.locator("[data-test=prova-karti]").count() == 1, "kart yeniden (kayıt silindi)")
            pg.click("[data-test=prova-atla]"); pg.wait_for_selector("[data-test=bolum-sonu]")
            check(gun_ac(pg, 1) and pg.locator("[data-test=prova-karti]").count() == 0, "atlanan gün kartı yeniden çıkmaz")
            # sayaç: konuşma kaydına süre ve satır yazıldı
            k = pg.evaluate("""async () => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
              const v = await new Promise((ok, no) => { const r = d.transaction('meta').objectStore('meta').get('kitap:konusma'); r.onsuccess = () => ok(r.result); r.onerror = no; }); d.close(); return v ? v.value : null; }""")
            gun = list((k or {}).values())[0] if k else {}
            check(bool(k) and gun.get("satir", 0) > 0 and gun.get("ms", 0) > 0, f"konuşma sayacı yazıldı ({gun})")
        check(not hatalar, f"{tema}: konsol hatası yok ({hatalar[:3]})")
        ctx.close()
    tarayici.close()
finish()
