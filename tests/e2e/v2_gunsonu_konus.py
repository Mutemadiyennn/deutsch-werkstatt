"""
Kod-3 gün sonu sesli konuşma (2. gün, serbest konuşma bayrağı açık: `sessionStorage["e2e-serbest-konus"] = "1"`):
  - planda gün sonu durağının son adımı konuşma (provası olan gün)
  - karakter açar (yazısı görünür); mikrofonla 6 cevap; her cevaptan sonra karakterin yanıtı + en çok 1 düzeltme satırı;
    `duzeltme: null` iken düzeltme metni yok, yalnız onay (kabul 4)
  - 6. cevapta biter → "Raporu gör": en çok 3 + 3 madde ve özet; Almanca yalnız "söylediğin" ve "daha iyisi" (kabul 5)
  - sağlayıcıya giden istek ≤ 9 (kabul 6; burada 6 + 1)
  - 12 sn kuralı: yanıt gelmezse "Biraz uzun sürüyor" + Bekle / Tekrar dene / Yapay zekâsız devam; "Yapay zekâsız devam" günü tamamlatır (kabul 8)
  - sağlayıcı kapalı: adım tek cümle söyler, Devam → gün tamamlanır, hata ekranı yok (kabul 9)
  - yazı boyutları yalnız 24 / 17 / 17 / 15 / 13 (kabul 10; ölçü v2_yazi_olcek.py ile aynı)
python3 tests/e2e/v2_gunsonu_konus.py [--browser webkit] [--device "iPhone 15"] [--scheme dark] [--shots DIR]
"""
import json
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, shot, arg, no_overflow, bekle_kosul, default_ai, API_CALLS
from v2_yazi_olcek import OLC, BASAMAK

PORT = 4273
GUN = 2
SR = """(() => { window.__srSira = ["ich wohne in der Lindenstraße", "ja gern", "heute habe ich Zeit", "ich trinke Kaffee", "danke schön", "bis morgen"]; window.__srNo = 0;
  navigator.mediaDevices = navigator.mediaDevices || {};
  navigator.mediaDevices.getUserMedia = async () => { const ac = new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  window.webkitSpeechRecognition = function () { const r = this; r.start = () => { setTimeout(() => { const t = window.__srSira[window.__srNo++ % window.__srSira.length]; r.onresult && r.onresult({ results: [[{ transcript: t }]] }); r.onend && r.onend(); }, 80); }; r.stop = () => {}; };
  window.SpeechRecognition = window.webkitSpeechRecognition;
  try { localStorage.setItem('dw2-mic-explained', '1'); } catch (e) {} })()"""
META = """async (k) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const m = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result && t.result.value); }); d.close(); return m || null; }"""
# kaydı gün sonu durağının konuşma adımına taşır (önceki adımlar bu testin konusu değil)
KONUSMAYA = """async (gun) => { const d = await new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); });
  const k = await new Promise((ok) => { const t = d.transaction('meta').objectStore('meta').get('akis:' + gun); t.onsuccess = () => ok(t.result.value); });
  k.durak = k.plan.duraklar.findIndex((x) => x.tur === 'gunsonu');
  k.adim = k.plan.duraklar[k.durak].adimlar.findIndex((a) => a.ders && a.ders.id === 'gunsonu_konus');
  await new Promise((ok) => { const t = d.transaction('meta', 'readwrite'); t.objectStore('meta').put({ key: 'akis:' + gun, value: k }); t.oncomplete = ok; }); d.close(); return k.adim; }"""

YZ = {"kip": "varsayilan"}
def yz(task, v):
    if task == "gunsonu_konus" and YZ["kip"] == "yavas": return "hang", {}
    if YZ["kip"] == "kapali" and task in ("gunsonu_konus", "feedback_tr"):
        return 503, {"error": {"code": "not_configured", "message_tr": "Bu özellik şu an kapalı.", "retryable": False}}
    return default_ai(task, v)

def ac(p, sema):
    b, ctx = launch(p, color_scheme=sema)
    ctx.add_init_script("try { sessionStorage.setItem('e2e-serbest-konus', '1'); } catch (e) {}")
    ctx.add_init_script(SR)
    pg = new_page(ctx, yz)
    login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
    pg.goto(f"http://127.0.0.1:{PORT}/#/akis/{GUN}"); pg.wait_for_selector("[data-test=akis]", timeout=20000)
    return b, pg

def konusmaya(pg):
    i = pg.evaluate(KONUSMAYA, GUN); pg.reload(); pg.wait_for_selector("[data-test=akis]", timeout=20000)
    return i

def ai_istek(gorevler):
    return [c for c in API_CALLS if c["url"].endswith("/v1/ai/run") and json.loads(c["body"] or "{}").get("task") in gorevler]

def olcek(pg, ad):
    o = pg.evaluate(OLC)
    bulunan = {tuple(int(float(x)) for x in k.split("/")) for k in o["sonuc"]}
    disari = [f"{k}: {o['sonuc'][k]['ornek']}" for k in o["sonuc"] if tuple(int(float(x)) for x in k.split("/")) not in BASAMAK]
    check(not disari and bulunan, f"{ad}: yazı boyutları yalnız 24/17/17/15/13 ({disari[:3]})")

def gun_bitti(pg):
    return bekle_kosul(pg, f"async () => !!(await ({META})('m1:gun:{GUN}'))", timeout=8000)

def main():
    sema = arg("--scheme") or "light"; shots = arg("--shots")
    srv = serve(PORT)
    with sync_playwright() as p:
        # 1) plan + 6 cevaplık konuşma + rapor
        YZ["kip"] = "varsayilan"
        b, pg = ac(p, sema)
        k = pg.evaluate(META, f"akis:{GUN}")
        gs = [d for d in k["plan"]["duraklar"] if d["tur"] == "gunsonu"][0]
        son = gs["adimlar"][-1]
        check(son.get("ders", {}).get("id") == "gunsonu_konus", f"gün sonu durağının son adımı konuşma ({[a['id'] for a in gs['adimlar']][-3:]})")
        check(sum(1 for a in gs["adimlar"] if a.get("ders", {}).get("id") == "gunsonu_konus") == 1, "konuşma adımı tek")
        konusmaya(pg)
        pg.wait_for_selector("[data-test=akis-gunsonu-konus]", timeout=10000)
        check(pg.locator("[data-test=gk-karsi]").count() == 1 and pg.inner_text("[data-test=gk-karsi]").strip() != "", "karakter konuşmayı açar, yazısı görünür")
        check(pg.inner_text("[data-test=gk-durum]").strip() != "", "durum Türkçe görünür")
        no_overflow(pg, "gün sonu konuşması (açılış)")
        olcek(pg, "gün sonu konuşması (açılış)")
        if shots: shot(pg, f"gunsonu-konus-acilis-{sema}", full=False)
        API_CALLS.clear()
        for n in range(1, 7):
            pg.click("[data-test=mic]")
            ok = bekle_kosul(pg, f"() => document.querySelectorAll('[data-test=gk-tur]').length >= {n + 1} && !document.querySelector('[data-test=gk-bekliyor]')", timeout=8000)
            check(ok, f"{n}. cevap: karakterin yanıtı geldi")
            turlar = pg.locator("[data-test=gk-tur]")
            son_tur = turlar.nth(n)
            dz, on = son_tur.locator("[data-test=gk-duzeltme]").count(), son_tur.locator("[data-test=gk-onay]").count()
            if n % 2 == 1:
                check(dz == 1 and on == 0 and "Daha iyi:" in son_tur.inner_text(), f"{n}. cevap: tek düzeltme satırı ({dz}, {on})")
            else:
                check(dz == 0 and on == 1 and "Daha iyi" not in son_tur.inner_text(), f"{n}. cevap: düzeltme null → yalnız onay ({dz}, {on})")
            check(all(turlar.nth(i).locator("[data-test=gk-duzeltme], [data-test=gk-onay]").count() <= 1 for i in range(turlar.count())), f"{n}. cevap: her yanıtta en çok 1 satır")
            if n == 2:
                no_overflow(pg, "gün sonu konuşması (2 cevap)"); olcek(pg, "gün sonu konuşması (2 cevap)")
                if shots: shot(pg, f"gunsonu-konus-dokum-{sema}", full=False)
        check(pg.get_attribute("[data-test=akis-gunsonu-konus]", "data-bitti") == "1" and pg.get_attribute("[data-test=akis-gunsonu-konus]", "data-cevap") == "6", "6 cevapta konuşma biter")
        check(pg.locator("[data-test=mic]").count() == 0, "bitince mikrofon yok")
        pg.click("[data-test=gk-rapor-ac]"); pg.wait_for_selector("[data-test=gk-rapor]", timeout=8000)
        g, dz = pg.locator("[data-test=gk-guclu-madde]").count(), pg.locator("[data-test=gk-duzeltme-madde]").count()
        check(g <= 3 and dz <= 3 and g + dz >= 1 and pg.inner_text("[data-test=gk-ozet]").strip(), f"rapor: en çok 3 + 3 madde ve özet ({g}, {dz})")
        de = pg.evaluate("() => [...document.querySelectorAll('[data-test=gk-rapor-ekran] [lang=de]')].map((e) => e.dataset.test || e.tagName)")
        check(de and all(x in ("gk-said", "gk-better") for x in de), f"raporda Almanca yalnız 'söylediğin' ve 'daha iyisi' ({de})")
        istek = ai_istek(("gunsonu_konus", "feedback_tr"))
        n_konus = len([c for c in istek if "gunsonu_konus" in c["body"]]); n_rapor = len(istek) - n_konus
        check(len(istek) <= 9 and n_rapor == 1, f"sağlayıcıya giden istek ≤ 9 (konuşma {n_konus} + rapor {n_rapor} = {len(istek)})")
        print(f"   istek sayısı: konuşma {n_konus} + rapor {n_rapor} = {len(istek)}")
        check(bekle_kosul(pg, f"async () => !!(await ({META})('gunsonu-konus:{GUN}'))"), "rapor cihazda saklandı")
        no_overflow(pg, "gün sonu konuşması (rapor)"); olcek(pg, "gün sonu konuşması (rapor)")
        if shots: shot(pg, f"gunsonu-konus-rapor-{sema}", full=False)
        pg.click("[data-test=akis-devam]")
        check(gun_bitti(pg), "rapordan Devam: gün tamamlanır")
        b.close()

        # 2) 12 sn kuralı: üç seçenek; "Yapay zekâsız devam" günü tamamlatır
        YZ["kip"] = "yavas"
        b, pg = ac(p, sema); konusmaya(pg)
        pg.wait_for_selector("[data-test=akis-gunsonu-konus]", timeout=10000)
        pg.click("[data-test=mic]")
        pg.wait_for_selector("[data-test=gk-yavas]", timeout=14000)
        check(all(pg.locator(f"[data-test={x}]").count() == 1 for x in ("gk-bekle", "gk-tekrar", "gk-yzsiz")) and "Biraz uzun sürüyor" in pg.inner_text("[data-test=gk-yavas]"),
              "12 sn: 'Biraz uzun sürüyor' + Bekle / Tekrar dene / Yapay zekâsız devam")
        no_overflow(pg, "gün sonu konuşması (yavaş)"); olcek(pg, "gün sonu konuşması (yavaş)")
        if shots: shot(pg, f"gunsonu-konus-yavas-{sema}", full=False)
        pg.click("[data-test=gk-yzsiz]")
        check(gun_bitti(pg), "Yapay zekâsız devam: gün tamamlanır")
        b.close()

        # 3) sağlayıcı kapalı: tek cümle, Devam → gün tamamlanır, hata ekranı yok
        YZ["kip"] = "kapali"
        b, pg = ac(p, sema); konusmaya(pg)
        pg.wait_for_selector("[data-test=akis-gunsonu-konus], [data-test=gk-kapali]", timeout=10000)
        if pg.locator("[data-test=akis-gunsonu-konus]").count():
            pg.click("[data-test=mic]")
        pg.wait_for_selector("[data-test=gk-kapali]", timeout=8000)
        check("Bugün sesli konuşma yapılamıyor" in pg.inner_text("[data-test=gk-kapali]") and not pg.locator("[data-test=gk-hata], .errorpanel, [data-test=error-panel]").count(),
              "sağlayıcı kapalı: 'Bugün sesli konuşma yapılamıyor', hata ekranı yok")
        no_overflow(pg, "gün sonu konuşması (kapalı)"); olcek(pg, "gün sonu konuşması (kapalı)")
        pg.click("[data-test=akis-devam]")
        check(gun_bitti(pg), "sağlayıcı kapalı: adım geçilir, gün tamamlanır")
        b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
