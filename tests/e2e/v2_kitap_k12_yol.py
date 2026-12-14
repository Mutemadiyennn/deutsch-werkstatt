"""
K-12 md. 3–6 uçtan uca (sahte raf, sahte ünite; açık depoda kitap içeriği yok):
  - Yol: dizinde `kapak` olan ünitenin kartında kapak dolu; kapak dosyası gelmeyen ünitede renkli yer tutucu; sürüyor kartında halka
  - ünite ekranı: kapak üstte (ekranın en az dörtte biri), Almanca başlık altında; biten günde puan; 45 dk'yı aşan günde "uzun gün"
  - Bugün: hafta şeridi (bugün çalışıldıysa dolu), "yolda dinle" (biten gün yoksa yok; ses açılmazsa ileti, çark yok)
  - Ben: bayrak açıkken üstte kitap yolu (ünite, gün, yüzde)
  - K-6c4: Bugün kartı (hedef 7) kapaklı; yer ve dakika satırı, Almanca ad kapağın altında, en çok üç içerik çipi; 375×667'de
    ana düğme kaydırmadan sekme çubuğunun üstünde
  - hareketi azalt: halka geçişi yok
  - rastgele dokunma: Yol, ünite ekranı, Bugün ve Ben'de `--sure` saniye (varsayılan 300) dokunma; konsol hatası ve sayfa hatası 0
  python3 tests/e2e/v2_kitap_k12_yol.py [--sure 300] [--browser webkit]
"""
import os, random, re, sys, time
from playwright.sync_api import sync_playwright
from v2_kitap_ortak import KAYDIR, hep

_yol = os.path.join(os.path.dirname(os.path.abspath(__file__)), "v2_kitap_yol.py")
_g = {"__file__": _yol, "__name__": "k5_yol"}
_kaynak = open(_yol, encoding="utf-8").read().split("\ndef main():")[0]
exec(compile(_kaynak, _yol, "exec"), _g)
check, finish, arg, serve, login_onboard, raf_bagla = (_g[k] for k in ("check", "finish", "arg", "serve", "login_onboard", "raf_bagla"))
Raf, dizin, baglam, harita, ilerleme_yaz, gun_ids, tum_ids, PAKETLER, META_YAZ, RAF = (_g[k] for k in ("Raf", "dizin", "baglam", "harita", "ilerleme_yaz", "gun_ids", "tum_ids", "PAKETLER", "META_YAZ", "RAF"))
PORT = int(os.environ.get("PORT", "4273")); BASE = f"http://127.0.0.1:{PORT}/"
_g["PORT"] = PORT; _g["BASE"] = BASE
SURE = float(arg("--sure", "300"))
A1 = PAKETLER["a1/u01/paket.json"]

def kapakli_dizin():
    dz = dizin()
    for u in dz["uniteler"]:
        if u["seviye"] == "A1" and u["unite"] == 1: u["kapak"] = {"yol": "a1/cilt1b/sayfa/p010.webp", "kutu": [0.05, 0.1, 0.9, 0.3]}
        if u["seviye"] == "A1" and u["unite"] == 2: u["kapak"] = {"yol": "a1/cilt1b/sayfa/yok-404.png", "kutu": [0, 0, 1, 0.4]}
    return dz

def konum(puan):
    return {"surum": 1, "ekran": 0, "sonuc": {}, "puan": puan, "basamak": 0, "cumleler": [], "bitti": True}

RASTGELE = """() => {
  const h = [...document.querySelectorAll('a[href], button, summary, [role=tab]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
  if (!h.length) return null;
  const e = h[Math.floor(Math.random() * h.length)]; const r = e.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2, (e.getAttribute('href') || '') + ' ' + (e.dataset.test || '')];
}"""

def rastgele(pg, ekran, adres, konsol, sure):
    """`sure` saniye boyunca görünen hedeflere rastgele dokunur; ekran dışına çıkarsa adrese döner. Dışa giden bağlantı (ayarlar, gün) ekran sayılır."""
    random.seed(12); son = time.time() + sure; n = 0; once = len(konsol)
    pg.goto(BASE + adres); pg.wait_for_timeout(800)
    while time.time() < son:
        if not pg.url.endswith(adres) and random.random() < 0.6:
            pg.goto(BASE + adres); pg.wait_for_timeout(300)
        h = pg.evaluate(RASTGELE)
        if h is None:
            pg.goto(BASE + adres); pg.wait_for_timeout(300); continue
        x, y, _ = h
        try: pg.mouse.click(x, y)
        except Exception: pass
        n += 1
        pg.wait_for_timeout(random.choice((40, 120, 250)))
        if random.random() < 0.15: pg.evaluate(KAYDIR, random.choice((-400, 400)))
    yeni = [x for x in konsol[once:] if "yok-404" not in x]  # testin kendi koyduğu eksik kapak dosyası
    check(not yeni, f"rastgele dokunma {ekran}: {n} dokunma, {sure:.0f} sn, konsol hatası {len(yeni)} {yeni[:2]}")
    pg.goto(BASE + adres); pg.wait_for_timeout(600)
    bos = pg.evaluate("() => (document.querySelector('.ds, .ben')?.innerText || '').trim().length")
    check(bos > 0, f"rastgele dokunma {ekran}: ekran boş kalmadı ({bos} harf)")

def main():
    with sync_playwright() as p:
        serve(PORT)
        raf = Raf(kapakli_dizin())
        b, ctx, pg, konsol = baglam(p, raf)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        hatalar = []; pg.on("pageerror", lambda e: hatalar.append(str(e)[:160]))
        # ilerleme: A1 ders 1'in ilk iki günü bitti (bugün), ders 2 sürüyor; gün 1 puanı 40
        simdi = pg.evaluate("() => Date.now()")
        pg.evaluate(META_YAZ, ["kitap:A1:u01", {"surum": 1, "adimlar": {i: {"tamam": True, "deneme": 1, "sure_sn": 90, "ilk": simdi, "son": simdi} for i in gun_ids(A1, 0) + gun_ids(A1, 1)}}])
        ilerleme_yaz(pg, "A1", 2, gun_ids(A1, 0))
        g1 = sorted(A1["gunler"], key=lambda g: g["gun"])[0]["gun"]
        pg.evaluate(META_YAZ, [f"kitap-oyna:A1:u01:gun{g1}", konum(40)])
        pg.evaluate(META_YAZ, ["xp", {"toplam": 50, "gunler": {pg.evaluate("() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }"): 50}}])
        # Yol: kapak dolu / yer tutucu, sürüyor halkası
        harita(pg, "A1")
        pg.wait_for_selector("[data-test=unite-karti][data-unite='1'] [data-test=kart-kapak][data-dolu='1']", timeout=15000)
        check(pg.get_attribute("[data-test=unite-karti][data-unite='1'] [data-test=kart-kapak]", "data-dolu") == "1", "Yol: kapaklı ünitede kapak dolu")
        check(hep(pg, """() => document.querySelector("[data-test=unite-karti][data-unite='2'] [data-test=kart-kapak]")?.dataset.dolu === '0'""", 800), "Yol: kapak dosyası gelmeyen ünitede renkli yer tutucu")
        check(pg.locator("[data-test=unite-karti][data-unite='2'] .ky-halka").count() == 1, "Yol: sürüyor kartında ilerleme halkası")
        metin = pg.inner_text("[data-test=kitap-yuzde]")
        check(bool(re.search(r"%\d+'(s?[ıiuü]) sende", metin)), f"Yol: kitap yüzdesi eki okunuşa göre ({metin!r})")
        # ünite ekranı: kapak yüksekliği, başlık altta, puan, uzun gün yok (kısa günler)
        pg.goto(BASE + "#/kitap/A1/1"); pg.wait_for_selector("[data-test=unite-ekrani]"); pg.wait_for_selector("[data-test=unite-kapak][data-dolu='1']", timeout=15000)
        k = pg.evaluate("() => { const a = document.querySelector('[data-test=unite-kapak]').getBoundingClientRect(); const h = document.querySelector('[data-test=unite-ekran-baslik]').getBoundingClientRect(); return [a.height, a.bottom, h.top]; }")
        check(k[0] >= 932 / 4, f"ünite ekranı: kapak ekranın en az dörtte biri ({k[0]:.0f} px)")
        check(k[2] >= k[1], f"ünite ekranı: Almanca başlık kapağın altında, üstüne binmiyor ({k[2]:.0f} ≥ {k[1]:.0f})")
        pg.wait_for_selector("[data-test=gun-puan]", timeout=10000)
        check(pg.inner_text(f"[data-test=gun-satiri][data-gun='{g1}'] [data-test=gun-puan]").strip() == "40", "ünite ekranı: biten günde puan (40)")
        check(pg.locator("[data-test=uzun-gun]").count() == 0, "ünite ekranı: kısa günde 'uzun gün' satırı yok")
        b.close()
        # uzun gün: A1 ders 3'ün ilk gününün adımları uzatılır (sahte paket, yalnız bu bağlam)
        P3 = PAKETLER["a1/u03/paket.json"]; uzun = set(gun_ids(P3, 0))
        for bl in P3["bolumler"]:
            for a in bl["adimlar"]:
                if a["id"] in uzun: a["sure_sn"] = 48 * 60 // len(uzun) + 60
        raf = Raf(kapakli_dizin()); b, ctx, pg, konsol = baglam(p, raf)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        pg.goto(BASE + "#/kitap/A1/3"); pg.wait_for_selector("[data-test=unite-ekrani]")
        check(pg.locator("[data-test=gun-satiri] >> nth=0").locator("[data-test=uzun-gun]").count() == 1 and pg.locator("[data-test=uzun-gun]").count() == 1, "ünite ekranı: 45 dk'yı aşan günde tek 'uzun gün' satırı")
        # Bugün: biten gün yok → yolda dinle yok
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=bugun-dersi]", timeout=20000); pg.wait_for_selector("[data-test=hafta-seridi]")
        check(hep(pg, "() => !document.querySelector('[data-test=yolda-dinle]')", 600), "Bugün: biten gün yokken 'yolda dinle' kartı yok")
        check(pg.locator("[data-test=hafta-seridi] li").count() == 7, "Bugün: hafta şeridi yedi gün")
        b.close()
        # Bugün: yolda dinle; ses açılmaz (sahte bayt) → ileti, çark yok
        raf = Raf(kapakli_dizin()); b, ctx, pg, konsol = baglam(p, raf)
        login_onboard(pg, PORT); raf_bagla(pg, BASE, RAF)
        hatalar = []; pg.on("pageerror", lambda e: hatalar.append(str(e)[:160]))
        ilerleme_yaz(pg, "A1", 1, gun_ids(A1, 0))
        pg.evaluate(META_YAZ, ["xp", {"toplam": 50, "gunler": {pg.evaluate("() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }"): 50}}])
        pg.goto(BASE + "#/today"); pg.wait_for_selector("[data-test=yolda-dinle]", timeout=20000)
        check(pg.locator("[data-test=hafta-seridi] li.bugun[data-dolu='1']").count() == 1, "Bugün: bugün çalışıldı, şeritte dolu")
        pg.click("[data-test=yolda-dinle-dugme]")
        pg.wait_for_function("() => /açılamadı/.test(document.querySelector('[data-test=yolda-dinle]').innerText)", timeout=20000)
        check(True, "Bugün: yolda dinle, ses açılmayınca ileti (çark ya da sessiz bekleme yok)")
        # K-124: karta dokununca kayıt listesi; listeden seçilen kayıttan çalar; yeniden açınca kaldığı yerden
        # (sahte A1 dersinde 1. ve 3. gün ayrı kayıt taşır: ikisi bitmiş sayılır, sonunda ilerleme eski hâline döner)
        ilerleme_yaz(pg, "A1", 1, gun_ids(A1, 0) + gun_ids(A1, 2))
        pg.reload(); pg.wait_for_selector("[data-test=yolda-dinle][data-ses='2']", timeout=20000)
        n_ses = int(pg.get_attribute("[data-test=yolda-dinle]", "data-ses") or 0)
        pg.click("[data-test=yolda-dinle-ac]"); pg.wait_for_selector("[data-test=yolda-dinle-liste]", timeout=5000)
        srcs = pg.eval_on_selector_all("[data-test=yolda-dinle-kayit]", "l => l.map((e) => e.dataset.src)")
        adlar = pg.eval_on_selector_all("[data-test=yolda-dinle-kayit] .kb-dinle-ad", "l => l.map((e) => e.innerText.trim())")
        check(n_ses >= 2 and len(srcs) == n_ses and len(adlar) == n_ses and all(re.match(r"\d+\. gün", a) for a in adlar),
              f"K-124: karta dokununca kayıt listesi açılır ({len(srcs)} / {n_ses} kayıt, başlıklı: {adlar[:2]})")
        pg.evaluate("""() => { window.__k124 = []; const o = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) { if (k === 'yolda-dinle:konum') window.__k124.push(JSON.parse(v).src); return o.call(this, k, v); }; }""")
        pg.click("[data-test=yolda-dinle-kayit] >> nth=1")
        pg.wait_for_function("() => (window.__k124 || []).length > 0", timeout=5000)
        ilk = pg.evaluate("() => window.__k124[0]")
        check(ilk == srcs[1] and pg.locator("[data-test=yolda-dinle-liste]").count() == 0, f"K-124: listeden seçilen kayıttan çalar ({ilk!r}), liste kapanır")
        pg.wait_for_function("() => /açılamadı/.test(document.querySelector('[data-test=yolda-dinle]').innerText)", timeout=20000)
        pg.evaluate("([s, a]) => localStorage.setItem('yolda-dinle:konum', JSON.stringify({ src: s, sn: 3, dinlenen: [a], sure: { [a]: 75 } }))", [srcs[1], srcs[0]])
        pg.reload(); pg.wait_for_selector("[data-test=yolda-dinle]", timeout=20000)
        metin = pg.inner_text("[data-test=yolda-dinle-metin]").strip()
        pg.click("[data-test=yolda-dinle-ac]"); pg.wait_for_selector("[data-test=yolda-dinle-liste]", timeout=5000)
        k0 = pg.locator("[data-test=yolda-dinle-kayit] >> nth=0")
        check(metin == f"Kaldığın yerden: 2 / {n_ses}" and k0.get_attribute("data-dinlendi") == "1" and "1:15" in k0.inner_text(),
              f"K-124: yeniden açınca kaldığı yer ({metin!r}), dinlenen kayıt işaretli, süresi yazılı")
        ilerleme_yaz(pg, "A1", 1, gun_ids(A1, 0))
        pg.reload(); pg.wait_for_selector("[data-test=yolda-dinle]", timeout=20000)
        # K-6c4 md. 2 (hedef 7): kapak üstte, altında yer ve dakika, Almanca ad, derste ne olduğunu söyleyen en çok üç çip
        pg.wait_for_selector("[data-test=bugun-kapak][data-dolu='1']", timeout=15000)
        kb = pg.evaluate("""() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const k = r('[data-test=bugun-kapak]'), b = r('[data-test=bugun-baslik]');
          return { kapak: k.height, kapakAlt: k.bottom, baslik: b.top, yer: document.querySelector('[data-test=bugun-yer]')?.innerText || '', dk: document.querySelector('[data-test=bugun-dk]')?.innerText || '' }; }""")
        check(kb["kapak"] >= 90 and kb["baslik"] >= kb["kapakAlt"] and bool(re.fullmatch(r"A1 · Ders 1 · \d+\. gün", kb["yer"])) and bool(re.fullmatch(r"\d+ dk", kb["dk"])),
              f"Bugün kartı: kapak üstte ({kb['kapak']:.0f} px), Almanca ad altında, yer ve dakika ({kb['yer']!r}, {kb['dk']!r})")
        cip = pg.eval_on_selector_all("[data-test=bugun-dersi] [data-test=ders-cip]", "l => l.map((e) => [e.dataset.tur, e.innerText.trim()])")
        SIRA = ["oyun", "dinleme", "konusma", "yazma", "okuma", "alistirma"]
        check(1 <= len(cip) <= 3 and all(t for _, t in cip) and [SIRA.index(x) for x, _ in cip] == sorted(SIRA.index(x) for x, _ in cip) and len({x for x, _ in cip}) == len(cip),
              f"Bugün kartı: en çok üç içerik çipi, tür başına bir, sırayla ({cip})")
        # 375×667: ana düğme kaydırmasız, sekme çubuğunun üstünde
        pg.set_viewport_size({"width": 375, "height": 667}); pg.reload(); pg.wait_for_selector("[data-test=bugun-surdur]", timeout=20000); pg.wait_for_selector("[data-test=isinma-duragi], [data-test=bugun-cipler]", timeout=8000)
        d = pg.evaluate("() => { const b = document.querySelector('[data-test=bugun-surdur]').getBoundingClientRect(); const t = document.querySelector('.tabbar')?.getBoundingClientRect(); return [b.bottom, t ? t.top : innerHeight, scrollY]; }")
        check(d[2] == 0 and d[0] <= d[1], f"375×667: Bugün kartının ana düğmesi kaydırmasız görünüyor (alt {d[0]:.0f} ≤ sekme çubuğu {d[1]:.0f})")
        pg.set_viewport_size({"width": 430, "height": 932})
        # Ben: kitap yolu üstte
        pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben-kitap]", timeout=20000)
        t = pg.inner_text("[data-test=ben-kitap]")
        check("Probe: Hallo" in t and "Ders 1" in t, f"Ben: üstte kitap yolu ({t.splitlines()[:2]})")
        ust = pg.evaluate("() => [...document.querySelectorAll('[data-test=ben] > *')].findIndex((e) => e.dataset.test === 'ben-kitap')")
        check(0 <= ust <= 1, f"Ben: kitap özeti başlığın hemen altında (sıra {ust})")
        # rastgele dokunma
        for ekran, adres in (("Yol", "#/yol"), ("ünite ekranı", "#/kitap/A1/1"), ("Bugün", "#/today"), ("Ben", "#/ben")):
            rastgele(pg, ekran, adres, konsol, SURE)
        check(not hatalar, f"sayfa hatası 0 ({hatalar[:2]})")
        check(not [x for x in konsol if "yok-404" not in x], f"konsol hatası 0 ({konsol[:2]})")
        b.close()
        # Bayrak kapalı: Ben'de kitap özeti yok
        b, ctx, pg, konsol = baglam(p, Raf(), bayrak=False)
        login_onboard(pg, PORT)
        pg.goto(BASE + "#/ben"); pg.wait_for_selector("[data-test=ben]", timeout=20000)
        check(hep(pg, "() => !document.querySelector('[data-test=ben-kitap]')", 500), "bayrak kapalı: Ben'de kitap özeti yok")
        b.close()

main()
finish()
