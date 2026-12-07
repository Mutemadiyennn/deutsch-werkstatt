"""
K-4b gerçek paket yürüyüşü: gizli raftaki üç kitap paketinin (A2 ünite 1 ve 2, A1 ders 1) her günü, gün oturumu
(`#/kitap/<seviye>/<unite>/gun/<gün>`) ile baştan sona, e2e derlemesindeki `data-cevap` ile oynanır.
  - raf: `--raf <dw-medya klonu>` klasörünü `https://raf.test` adresinde yerelde sunan küçük sahte raf (Playwright yönlendirmesi;
    parola sahte). Açık depoda paket yoktur: `--raf` verilmezse betik "atlandı" der ve başarıyla biter.
  - her ekranda: sayfa ve yatay taşma, 44 px altı hedef, güvenli alan (v2_kitap.py'nin ölçüsü); konsol hatası ve yakalanmamış hata;
    `kutu`lu adımda kırpımın görüntüsü geldi mi; `medya.ses` ve `medya.video` raftan açıldı mı; ilerleme göstergesi taşmıyor mu.
  - döküm: kapalı adımda cevaptan önce düğme yok, cevaptan sonra açılır; gün sonunda o günün adımlarının hepsi ilerlemede tamam.
  - görüntü: paket başına 6 (açık ve koyu karışık) `--out` klasörüne (gizli rafa konur; açık depoya değil).
  - K-8a: görünüm başına ekran sayısı ve kendi görünümüyle çizilen işaretli ekran (≥ %95); girdi adımında Türkçe özet kapalı
    (çalınacak ses varken açılışta "Özeti göster" yok); görünüm başına iki görüntü `--goruntu` klasörüne (açık ve koyu).
  python3 tests/e2e/v2_kitap_gercek.py --raf ../dw-medya [--out DIR] [--paket a2/u01,a2/u02,a1/u01] [--browser webkit]
"""
import os, sys, json, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla, ERR, BROWSER

RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_gercek: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    sys.exit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
PORT = int(os.environ.get("PORT", "4263"))
OUT = arg("--out", "/tmp/kitap_gercek")
W, H = 430, 932
# K-13 kabul md. 2: üç ekran boyu (`--boy 393x852`, `--boy 375x667`); varsayılan 430×932 değişmez
if arg("--boy"): W, H = (int(x) for x in arg("--boy").split("x"))
PAKETLER = arg("--paket", "a2/u01,a2/u02,a1/u01").split(",")
RAF = "https://raf.test"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
GUVENLI = "document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--safe-top:59px!important;--safe-bottom:34px!important}'; document.head.appendChild(s); });"
UST, ALT = 59, 34
DOKUN = BROWSER == "webkit" or "--dokun" in sys.argv
def bas(pg, sel):
    if DOKUN: pg.locator(sel).first.tap()
    else: pg.click(sel)
DOKUNAMADI = []
def dokun(pg, sel):
    """dokunulamayan hedef (5 sn içinde görünür, etkin ve durgun olmayan) bulgu olarak yazılır; yürüyüş betikle tıklayıp sürer"""
    try:
        if DOKUN: pg.locator(sel).first.tap(timeout=5000)
        else: pg.click(sel, timeout=5000)
    except Exception as e:
        info = pg.evaluate("(s) => { const e = document.querySelector(s); if (!e) return 'yok'; const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${e.disabled ? 'kapalı ' : ''}${Math.round(r.top)}+${Math.round(r.height)} üstünde: ${x ? (x.className || x.tagName) : 'yok'}`; }", sel)
        DOKUNAMADI.append(f"{pg.get_attribute('[data-test=kitap-adim]', 'data-adim')} {sel}: {info}")
        pg.evaluate("(s) => document.querySelector(s).click()", sel)
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}
ISTEK = {"yok": []}
def raf(route):
    """https://raf.test/<yol> → raf klonundaki dosya; saglik.txt her zaman var (X-Raf: 1)"""
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam):
        ISTEK["yok"].append(yol); return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    tur = mimetypes.guess_type(tam)[0] or "application/octet-stream"
    with open(tam, "rb") as f: govde = f.read()
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": tur}, body=govde)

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
    .filter((e) => { if (e.closest('.kt-sahne')) return false; const r = e.getBoundingClientRect();
      // gövdenin kendi içinde kayan (görünmeyen) öğe kesik değil: kaydırınca gelir
      // ölçü görünen kısmı: gövdenin kendi içinde kayan öğe gövdenin kutusuyla kırpılır (kaydırınca gelir; kesik değil)
      const g2 = e.closest('.kt-govde'); let ü = r.top, a = r.bottom;
      if (g2) { const q = g2.getBoundingClientRect(); if (r.top >= q.bottom - 0.5 || r.bottom <= q.top + 0.5) return false; ü = Math.max(ü, q.top); a = Math.min(a, q.bottom); }
      return ü < ust - 0.5 || a > alt + 0.5; })
    .map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().top) + '–' + Math.round(e.getBoundingClientRect().bottom));
  // asıl Almanca metin ve ekranın en büyük yazısı (yalnız yazı taşıyan yaprak öğeler; simge yok)
  const boy = (e) => parseFloat(getComputedStyle(e).fontSize);
  const ilerleme = (() => { const i = document.querySelector('[data-test=kitap-ilerleme]'); if (!i) return null; const r = i.getBoundingClientRect(), p = i.closest('.kt-rauten').getBoundingClientRect(); return { tur: i.dataset.tur || 'raute', tasma: Math.round(Math.max(0, i.scrollWidth - i.clientWidth, r.right - p.right, p.left - r.left)) }; })();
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
  return { ilerleme,  sayfa: d.scrollHeight, pencere: innerHeight, yatay: d.scrollWidth - innerWidth,
    govde: g ? g.scrollHeight - g.clientHeight : 0, langsiz, kucuk, kesik, asilBoy, enBuyukDe, enBuyukMetin: enBuyuk ? enBuyuk.innerText.slice(0, 24) + ' ' + boy(enBuyuk) : '', kirpim, anaBos };
}""").replace("UST_", str(UST)).replace("ALT_", str(ALT))

# K-13 kabul md. 2: yetim satır (Almanca metnin son satırında tek kelime) ve yinelenen yönerge (başlığın metni ekranda ikinci kez)
YETIM = r"""() => {
  const gorunur = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden], [aria-hidden=true]'); };
  const kaplar = [...document.querySelectorAll('.kt [lang=de]')].filter((e) => gorunur(e) && !e.querySelector('[lang=de]') && !e.closest('button, .kt-kelime, [data-test=yaz-alan], input, textarea')
    // satır içi parça (akan metnin cümlesi) yetim sayılmaz: metin onun ardından sürer
    && !getComputedStyle(e).display.startsWith('inline'));
  const yetim = [];
  for (const k of kaplar) {
    const kelimeler = []; const w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.textContent; const re = /\S+/g; let m;
      while ((m = re.exec(t))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); for (const q of r.getClientRects()) if (q.width) kelimeler.push({ s: m[0], y: q.top, h: q.height }); } }
    if (kelimeler.length < 3) continue;
    const satirlar = []; for (const x of kelimeler) { const l = satirlar[satirlar.length - 1]; if (l && Math.abs(x.y - l.y) < x.h * 0.5) l.n.push(x.s); else satirlar.push({ y: x.y, n: [x.s] }); }
    if (satirlar.length > 1 && satirlar[satirlar.length - 1].n.length === 1) yetim.push((k.className || k.tagName) + ': ' + k.innerText.replace(/\s+/g, ' ').slice(-40));
  }
  const y = document.querySelector('[data-test=yonerge]'); const yt = y ? y.innerText.replace(/\s+/g, ' ').trim() : '';
  const tekrar = yt.length < 8 ? [] : [...document.querySelectorAll('.kt *')].filter((e) => gorunur(e) && !e.closest('[data-test=kit-yonerge]') && !e.querySelector('*')
      && e.innerText && e.innerText.replace(/\s+/g, ' ').trim() === yt).map((e) => e.className || e.tagName);
  return { yetim, tekrar };
}"""

DERS_SAYFA = []
def cevapla(pg, tur, c, basamak):
    if tur == "bilgi":
        # K-13 Ek md. 5: "Ders: …" kartı sayfa sayfa ("Devam"), son sayfada "Anladım"
        while pg.locator(".kt-govde [data-test=ders-devam]").count(): bas(pg, ".kt-govde [data-test=ders-devam]"); DERS_SAYFA.append(1)
        bas(pg, "[data-test=kontrol]"); return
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
        for l, r in c["ciftler"]:
            if pg.get_attribute(f"[data-sol='{l}']", "aria-pressed") != "true": dokun(pg, f"[data-sol='{l}']")
            dokun(pg, f"[data-sag='{r}']")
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
        pg.wait_for_selector("[data-test=mikrofon] button, [data-test=kayit-yok]", timeout=10000)
        if pg.locator("[data-test=kayit-yok]").count() == 0:
            bas(pg, "[data-test=mikrofon] button"); pg.wait_for_selector("[data-test=kayit-yok], [data-test=kaydi-dinle]", timeout=5000)
        bas(pg, "[data-test=kontrol]"); return
    if tur == "partner":
        bas(pg, "[data-test=kontrol]")  # Başla
        # gerçek pakette en_az_tur 3'ten çok olabilir: bitir düğmesi gelene kadar (en çok en_az_tur + 2 tur)
        cumleler = ["Ich hätte gern einen Tee.", "Was kostet der Tee?", "Zahlen, bitte.", "Ja, gern.", "Das ist gut.", "Danke schön.", "Bis morgen.", "Ich weiß es nicht."]
        for i in range(max(3, c["ogrenciTur"]) + 2):
            if i >= 3 and pg.locator("[data-test=partner-bitir]").count(): break
            s = cumleler[i % len(cumleler)]
            n = pg.locator("[data-test=partner-sohbet] [data-test=balon]").count()
            pg.fill("[data-test=answer]", s); bas(pg, "[data-test=submit]")
            pg.wait_for_function("(n) => document.querySelectorAll('[data-test=partner-sohbet] [data-test=balon]').length >= Math.min(3, n + 1)", arg=n)
            pg.wait_for_timeout(150)
        bas(pg, "[data-test=partner-bitir]"); pg.wait_for_selector("[data-test=partner-rapor] [data-test=duzeltme], [data-test=rapor-yerel]"); pg.wait_for_selector("[data-test=kontrol]")
        check(pg.locator("[data-test=duzeltme]").count() >= 1, "partner: rapor düzeltmeyle geldi")
        bas(pg, "[data-test=kontrol]"); return
    raise RuntimeError("bilinmeyen tür " + tur)


MEDYA = r"""() => { const k = document.querySelector('[data-test=kirpim]'); const img = k && k.querySelector('img');
  return { kirpim: k ? (k.dataset.durum || '') : null, img: img ? img.naturalWidth : 0, audio: [...document.querySelectorAll('audio')].filter((a) => a.src).length,
    video: document.querySelectorAll('video[data-test=video]').length, videoYok: document.querySelectorAll('[data-test=video-yok]').length,
    dokum: document.querySelectorAll('[data-test=dokum-ac]').length }; }"""
KAPALI = {"bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte"}
# K-8a: görünüm başına iki görüntü (gerçek paket; gizli rafa konur), `--goruntu` klasörüne
GORUNTU = arg("--goruntu", os.path.join(OUT, "gorunum")); GORUNTU_SAY = {}
yol_ad = lambda pk: f"{pk['seviye'].lower()}-u{pk['unite']:02d}"
GORUNUM = r"""() => { const kt = document.querySelector('.kt'); const g = kt ? kt.dataset.gorunum : 'yok';
  const kendi = !!document.querySelector('.kt-govde [data-test^=gorunum-]') || (g === 'resimli' && !!document.querySelector('[data-test=kirpim]'));
  const ok = document.querySelector('[data-test=ozet-kapali]');
  return { gorunum: g || 'yok', kendi, ozetKapali: !!ok, ozetDugme: ok ? !!document.querySelector('[data-test=ozet-goster]') : null,
    oynat: !!document.querySelector('[data-test=medya-oynat], video[data-test=video]') }; }"""

def ilerleme_oku(pg, sv, u):
    return pg.evaluate("""async (k) => { const d = await new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onsuccess = () => ok(q.result); q.onerror = no; });
      const v = await new Promise((ok, no) => { const t = d.transaction('meta').objectStore('meta').get(k); t.onsuccess = () => ok(t.result ? t.result.value : null); t.onerror = no; }); d.close(); return v; }""", f"kitap:{sv}:u{u:02d}")

def gun_oyna(pg, pk, gun, d, cek, sec_ekran, yeniden):
    adimlar = {a["id"]: a for b in pk["bolumler"] for a in b["adimlar"]}
    n = 0; dokum_bakildi = False
    while True:
        pg.wait_for_selector("[data-test=kitap-adim], [data-test=bolum-sonu], [data-test=kitap-hata]", timeout=30000)
        if pg.locator("[data-test=kitap-hata]").count(): d["acilamayan"].append(f"{gun}: {pg.inner_text('[data-test=kitap-hata]')[:80]}"); return n
        if pg.locator("[data-test=bolum-sonu]").count(): return n
        e = pg.locator("[data-test=e2e-cevap]")
        tur = pg.get_attribute("[data-test=kitap-adim]", "data-tur"); aid = pg.get_attribute("[data-test=kitap-adim]", "data-adim")
        if not e.count(): d["acilamayan"].append(f"{gun} {aid}: cevap verisi yok"); return n
        c = json.loads(e.get_attribute("data-cevap")); bs = int(e.get_attribute("data-basamak"))
        a = adimlar.get(aid, {})
        m = a.get("medya") or {}
        # raftan gelenler: kırpım görüntüsü, ses, video (en çok 8 sn)
        try: pg.wait_for_function("""(b) => { const k = document.querySelector('[data-test=kirpim]'); const i = k && k.querySelector('img');
            const kirpim = !b.kutu || (i && i.complete && i.naturalWidth > 0); const ses = !b.ses || [...document.querySelectorAll('audio')].some((a) => a.src);
            const video = !b.video || document.querySelector('video[data-test=video]'); return kirpim && ses && video; }""",
            arg={"kutu": bool(a.get("kutu")), "ses": bool(m.get("ses")), "video": bool(m.get("video"))}, timeout=8000)
        except Exception: pass
        pg.wait_for_timeout(80)
        o = pg.evaluate(OLC); md = pg.evaluate(MEDYA)
        yt = pg.evaluate(YETIM)
        d["yetim"] += [f"{gun} {aid} ({tur}): …{x}" for x in yt["yetim"]]
        if yt["yetim"] and len([f for f in os.listdir(OUT) if f.startswith("yetim-")] if os.path.isdir(OUT) else []) < 6:
            os.makedirs(OUT, exist_ok=True); pg.screenshot(path=os.path.join(OUT, f"yetim-{yol_ad(pk)}-{aid}.png"))
        if yt["tekrar"]: d["yonerge_tekrar"].append(f"{gun} {aid} ({tur}) {yt['tekrar'][:2]}")
        # K-8a: görünüm (işaretli adım kendi görünümüyle mi çizildi) ve girdi adımında kapalı Türkçe özet
        gv = pg.evaluate(GORUNUM)
        if gv["gorunum"] != "yok":
            d["gorunum"].setdefault(gv["gorunum"], [0, 0])[0] += 1
            if gv["kendi"]: d["gorunum"][gv["gorunum"]][1] += 1
            else: d["gorunum_degil"].append(f"{gun} {aid} ({tur}, {gv['gorunum']})")
            if gv["kendi"] and GORUNTU_SAY.get(gv["gorunum"], 0) < 2 and (gv["gorunum"] != "resimli" or md["img"]):
                k = GORUNTU_SAY[gv["gorunum"]] = GORUNTU_SAY.get(gv["gorunum"], 0) + 1
                tema = "light" if k == 1 else "dark"; pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(250)
                os.makedirs(GORUNTU, exist_ok=True)
                pg.screenshot(path=os.path.join(GORUNTU, f"{gv['gorunum']}-{k}-{yol_ad(pk)}-{aid}-{'acik' if k == 1 else 'koyu'}.png"))
                pg.emulate_media(color_scheme="light")
        if gv["ozetKapali"]:
            d["ozet_kapali"] += 1
            if gv["ozetDugme"] and gv["oynat"]: d["ozet_erken"].append(f"{gun} {aid}")
        d["ekran"] += 1; d["gun_ekran"][gun] = d["gun_ekran"].get(gun, 0) + 1; n += 1
        # sayfa taşması: sayfanın kendisi kayar; gövdenin kendi kutusunda kayması (uzun metin, sohbet) ayrı sayılır (tarif md. 7)
        if o["sayfa"] > o["pencere"]: d["tasan"].append(f"{gun} {aid} ({tur}) sayfa {o['sayfa']}/{o['pencere']}")
        if o["govde"] > 1: d["govde_kayan"].append(f"{gun} {aid} ({tur}) +{o['govde']}")
        if pg.evaluate("() => { const g = document.querySelector('.kt-govde'); return !!g && g.children.length > 0 && g.clientHeight < 96; }"): d["sikisan"].append(f"{gun} {aid} ({tur})")
        if o["yatay"] > 0: d["yatay"].append(f"{gun} {aid} ({tur}) yatay {o['yatay']}")
        if o.get("ilerleme") and o["ilerleme"]["tasma"] > 0: d["ilerleme_tasan"].append(f"{gun} {aid} {o['ilerleme']}")
        d["kucuk"] += [f"{aid}: {x}" for x in o["kucuk"]]; d["kesik"] += [f"{aid}: {x}" for x in o["kesik"]]
        if a.get("kutu"):
            d["kutu"] += 1
            if not md["img"]: d["kirpim_yok"].append(f"{gun} {aid}")
        if m.get("ses"):
            d["ses"] += 1
            if not md["audio"]: d["ses_yok"].append(f"{gun} {aid} {m['ses']}")
        if m.get("video"):
            d["video"] += 1
            if not md["video"]: d["video_yok"].append(f"{gun} {aid} {m['video']}")
        if m.get("dokum_de") and tur in KAPALI and md["dokum"]: d["dokum_once"].append(f"{gun} {aid}")
        # K-13 Ek md. 3: döküm yalnız sesi, videosu ya da okuma metni olan adımda; sessiz adımda düğme çizilmez
        okunur = bool(m.get("ses") or m.get("video") or tur in ("bilgi", "metinde_isaretle"))
        if m.get("dokum_de") and tur not in KAPALI and okunur and not md["dokum"]: d["dokum_acik_yok"].append(f"{gun} {aid}")
        if m.get("dokum_de") and not okunur and md["dokum"]: d["dokum_once"].append(f"{gun} {aid} (sessiz adımda döküm)")
        if d["ekran"] in sec_ekran: cek(f"{gun}-{aid}")
        if yeniden and n == 4:
            pg.reload(); pg.wait_for_selector("[data-test=kitap-adim]", timeout=30000)
            d["yeniden"].append((aid, pg.get_attribute("[data-test=kitap-adim]", "data-adim"))); yeniden = False
        cevapla(pg, tur, c, bs)
        if tur not in ("bilgi", "konus", "partner"):
            pg.wait_for_selector("[data-test=geri-bildirim]", timeout=15000)
            o = pg.evaluate(OLC)
            if o["sayfa"] > o["pencere"] or o["yatay"] > 0: d["tasan"].append(f"{gun} {aid} ({tur}) sonuçta sayfa {o['sayfa']}/{o['pencere']} yatay {o['yatay']}")
            if m.get("dokum_de") and tur in KAPALI and okunur:
                if not pg.locator("[data-test=dokum-ac]").count(): d["dokum_sonra_yok"].append(f"{gun} {aid}")
                elif not dokum_bakildi:
                    bas(pg, "[data-test=dokum-ac]"); pg.wait_for_selector("[data-test=dokum]")
                    t = pg.evaluate("() => { const x = document.querySelector('[data-test=dokum]').getBoundingClientRect(); return { alt: Math.round(x.bottom), ust: Math.round(x.top), pencere: innerHeight, sayfa: document.documentElement.scrollHeight }; }")
                    if t["sayfa"] > t["pencere"] or t["alt"] > t["pencere"]: d["tasan"].append(f"{gun} {aid} döküm açık {t}")
                    d["dokum_acildi"] += 1; dokum_bakildi = True
                    if d["dokum_acildi"] == 1: cek(f"{gun}-{aid}-dokum")
                    bas(pg, "[data-test=dokum-kapat]")
        if pg.locator("[data-test=devam]").count(): bas(pg, "[data-test=devam]")

def paket_kos(p, yol, tema_sira):
    pk = json.load(open(os.path.join(RAF_KOK, yol, "paket.json"), encoding="utf-8"))
    sv, u = pk["seviye"], pk["unite"]
    b, ctx = launch(p, viewport={"width": W, "height": H})
    ctx.add_init_script(TANIMA_YOK); ctx.add_init_script(GUVENLI)
    pg = new_page(ctx)
    konsol = []
    pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" else None)
    pg.route(f"{RAF}/**", raf)
    login_onboard(pg, PORT)
    check(raf_bagla(pg, f"http://127.0.0.1:{PORT}/", RAF) == "bagli", f"{yol}: sahte raf bağlandı")
    d = {"ekran": 0, "gun_ekran": {}, "tasan": [], "yatay": [], "ilerleme_tasan": [], "kucuk": [], "kesik": [], "kutu": 0, "kirpim_yok": [],
         "ses": 0, "ses_yok": [], "video": 0, "video_yok": [], "dokum_once": [], "dokum_sonra_yok": [], "dokum_acik_yok": [], "dokum_acildi": 0,
         "acilamayan": [], "yeniden": [], "gun_yuzde": {}, "govde_kayan": [],
         "gorunum": {}, "gorunum_degil": [], "sikisan": [], "ozet_kapali": 0, "ozet_erken": [], "yetim": [], "yonerge_tekrar": []}
    gunler = sorted(g["gun"] for g in pk["gunler"])
    # paket başına 6 görüntü: toplam ekran sayısını bilmeden, gün içinde dağılmış sıralar
    toplam_tahmin = sum(len(g["adimlar"]) for g in pk["gunler"]) * 2
    sec = {max(1, int(toplam_tahmin * k / 6)) for k in range(6)}
    sayac = {"n": 0}
    def cek(isim):
        tema = tema_sira[sayac["n"] % 2]; sayac["n"] += 1
        if sayac["n"] > 5: return
        pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(300)
        os.makedirs(OUT, exist_ok=True)
        pg.screenshot(path=os.path.join(OUT, f"{yol.replace('/', '-')}-{isim}-{'acik' if tema == 'light' else 'koyu'}.png"))
        pg.emulate_media(color_scheme="light")
    for i, gun in enumerate(gunler):
        pg.goto("about:blank"); pg.goto(f"http://127.0.0.1:{PORT}/#/kitap/{sv}/{u}/gun/{gun}")
        gun_oyna(pg, pk, gun, d, cek, sec, yeniden=(i == 0))
        if pg.locator("[data-test=bolum-sonu]").count():
            if i == len(gunler) - 1 or gun == 204:
                pg.emulate_media(color_scheme="dark" if i == len(gunler) - 1 else "light"); pg.wait_for_timeout(400)
                pg.screenshot(path=os.path.join(OUT, f"{yol.replace('/', '-')}-{gun}-gun-sonu-{'koyu' if i == len(gunler) - 1 else 'acik'}.png"))
                pg.emulate_media(color_scheme="light")
            if pg.locator("[data-test=test-sonucu]").count():
                d.setdefault("test", []).append((gun, pg.get_attribute("[data-test=test-sonucu]", "data-puan"), pg.get_attribute("[data-test=test-sonucu]", "data-toplam"),
                    pg.get_attribute("[data-test=test-sonucu]", "data-esik"), pg.locator("[data-test=test-alanlar] li").count()))
            bas(pg, "[data-test=bolum-bitir]"); pg.wait_for_timeout(600)
        il = ilerleme_oku(pg, sv, u) or {"adimlar": {}}
        ids = next(g["adimlar"] for g in pk["gunler"] if g["gun"] == gun)
        d["gun_yuzde"][gun] = round(100 * sum(1 for x in ids if (il["adimlar"].get(x) or {}).get("tamam")) / len(ids))
    unite_sonu = pg.locator("[data-test=unite-sonu]").count() > 0
    b.close()
    return pk, d, konsol, unite_sonu

def main():
    srv = serve(PORT)
    sonuc = []
    with sync_playwright() as p:
        for i, yol in enumerate(PAKETLER):
            pk, d, konsol, us = paket_kos(p, yol, ("light", "dark") if i % 2 == 0 else ("dark", "light"))
            ad = f"{yol} ({BROWSER})"
            print(f"\n== {ad}: {d['ekran']} ekran, {len(d['gun_ekran'])} gün")
            print("   gün başına ekran:", ", ".join(f"{g}: {n}" for g, n in sorted(d["gun_ekran"].items())))
            print("   gün yüzdesi:", ", ".join(f"{g}: %{n}" for g, n in sorted(d["gun_yuzde"].items())))
            if d.get("test"): print("   test (gün, puan, toplam, eşik, alan):", d["test"])
            check(len(d["gun_ekran"]) == len(pk["gunler"]) and not d["acilamayan"], f"{ad}: her gün açıldı, açılamayan adım 0" + ("" if not d["acilamayan"] else ": " + "; ".join(d["acilamayan"][:5])))
            check(all(v == 100 for v in d["gun_yuzde"].values()), f"{ad}: her gün bitince gunYuzde 100")
            check(us, f"{ad}: son gün bitince ünite sonu açıldı")
            check(not konsol, f"{ad}: konsol hatası 0" + ("" if not konsol else f" ({len(konsol)}): " + "; ".join(sorted(set(konsol))[:5])))
            check(not d["tasan"], f"{ad}: sayfa taşması 0 ({d['ekran']} ekran)" + ("" if not d["tasan"] else f" ({len(d['tasan'])}): " + "; ".join(d["tasan"][:6])))
            print(f"   gövdesi kendi kutusunda kayan ekran: {len(d['govde_kayan'])} (sayfa kaymaz):", "; ".join(d["govde_kayan"][:8]))
            check(not d["sikisan"], f"{ad}: gövdesi 96 px'ten kısa kalan (kumandası ekrandan düşen) ekran 0" + ("" if not d["sikisan"] else f" ({len(d['sikisan'])}): " + "; ".join(d["sikisan"][:6])))
            check(not d["yatay"], f"{ad}: yatay taşma 0" + ("" if not d["yatay"] else ": " + "; ".join(d["yatay"][:6])))
            check(not d["ilerleme_tasan"], f"{ad}: ilerleme göstergesi taşmıyor" + ("" if not d["ilerleme_tasan"] else ": " + "; ".join(d["ilerleme_tasan"][:4])))
            check(not d["kucuk"], f"{ad}: 44 px altı hedef 0" + ("" if not d["kucuk"] else f" ({len(set(d['kucuk']))}): " + "; ".join(sorted(set(d["kucuk"]))[:6])))
            check(not d["kesik"], f"{ad}: güvenli alanda kesilen düğme 0" + ("" if not d["kesik"] else ": " + "; ".join(sorted(set(d["kesik"]))[:6])))
            check(not d["kirpim_yok"], f"{ad}: kutulu {d['kutu']} ekranda görüntüsü gelmeyen kırpım 0" + ("" if not d["kirpim_yok"] else f" ({len(d['kirpim_yok'])}): " + "; ".join(d["kirpim_yok"][:6])))
            check(not d["ses_yok"], f"{ad}: sesli {d['ses']} ekranda açılmayan ses 0" + ("" if not d["ses_yok"] else ": " + "; ".join(d["ses_yok"][:6])))
            check(not d["video_yok"], f"{ad}: videolu {d['video']} ekranda açılmayan video 0" + ("" if not d["video_yok"] else ": " + "; ".join(d["video_yok"][:6])))
            check(not d["dokum_once"] and not d["dokum_sonra_yok"] and not d["dokum_acik_yok"] and d["dokum_acildi"] > 0,
                  f"{ad}: döküm kapalı adımda cevaptan önce yok, sonra var; açık adımda baştan ({d['dokum_acildi']} kez açıldı)"
                  + ("" if not (d["dokum_once"] or d["dokum_sonra_yok"] or d["dokum_acik_yok"]) else f": önce {d['dokum_once'][:3]} sonra-yok {d['dokum_sonra_yok'][:3]} açık-yok {d['dokum_acik_yok'][:3]}"))
            gs = d["gorunum"]; isaretli = sum(v[0] for v in gs.values()); kendi = sum(v[1] for v in gs.values())
            print("   görünüm başına ekran (toplam/kendi görünümüyle):", ", ".join(f"{g}: {v[0]}/{v[1]}" for g, v in sorted(gs.items())))
            print(f"   kendi görünümüyle olmayan işaretli ekran: {len(d['gorunum_degil'])}:", "; ".join(d["gorunum_degil"][:8]))
            check(isaretli and kendi / isaretli >= 0.95, f"{ad}: işaretli ekranların kendi görünümüyle çizileni {kendi}/{isaretli} (≥ %95)")
            check(not d["ozet_erken"], f"{ad}: girdi adımında Türkçe özet kapalı ({d['ozet_kapali']} ekran), ses çalınmadan 'Özeti göster' 0" + ("" if not d["ozet_erken"] else ": " + "; ".join(d["ozet_erken"][:5])))
            check(all(x == y for x, y in d["yeniden"]) and d["yeniden"], f"{ad}: yeniden yüklemede kaldığı ekrandan sürdü {d['yeniden']}")
            # K-13 kabul md. 2 (yeni ölçüler; bilgi satırı, eski sınamaları değiştirmez)
            print(f"   yetim satır (Almanca metnin son satırında tek kelime): {len(d['yetim'])}:", "; ".join(d["yetim"][:8]))
            print(f"   yinelenen yönerge: {len(d['yonerge_tekrar'])}:", "; ".join(d["yonerge_tekrar"][:8]))
            sonuc.append((yol, d))
    check(not DOKUNAMADI, f"dokunulamayan hedef 0" + ("" if not DOKUNAMADI else f" ({len(DOKUNAMADI)}): " + "; ".join(DOKUNAMADI[:6])))
    print("\n  raf isteğinde bulunamayan:", sorted(set(ISTEK["yok"]))[:10])
    n = len([f for f in os.listdir(OUT) if f.endswith(".png")]) if os.path.isdir(OUT) else 0
    print(f"  görüntü: {n} ({OUT})")
    json.dump({y: {"gun_ekran": d["gun_ekran"], "ekran": d["ekran"], "govde_kayan": d["govde_kayan"], "tasan": d["tasan"], "kesik": d["kesik"], "gorunum": d["gorunum"], "gorunum_degil": d["gorunum_degil"], "ozet_kapali": d["ozet_kapali"], "yetim": d["yetim"], "yonerge_tekrar": d["yonerge_tekrar"], "boy": f"{W}x{H}"} for y, d in sonuc}, open(os.path.join(OUT, "ozet.json"), "w"), ensure_ascii=False)

main()
finish()
