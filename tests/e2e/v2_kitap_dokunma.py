"""
K-46b: oynatıcıda dokunma ve yerleşim. Ölçer:
  1. çift dokunuşta sayfa yakınlaşmaz: görünüm ayarı `maximum-scale=1, user-scalable=no`; ders adımında Almanca metne ve boş alana
     çift dokunuştan sonra `visualViewport.scale` 1,
  2. sıkışan ekranın kök nedeni: yakınlaşmış görünür alan (ölçek 2, yükseklik yarı) klavye sanılmaz; kabuk kısalmaz, "kapat" ve ana
     eylem görünür alanda ve dokunulabilir (iki denetim: taklit edilen yakınlaşma ve rastgele dokunma koşuları),
  3. kayan seçenek listesi oynatıcının ve kırpımın üstüne binmez: gövde kayınca üst kenarı solar, oynatıcının orta noktasında
     oynatıcı durur, gövdenin içeriği gövdenin üst kenarını geçmez,
  4. tam sayfanın kendi büyütmesi: çift dokunuşla 2,5 kat, yeniden çift dokunuşla 1 kat; görünür alan ölçeği hep 1,
  5. "Yavaş" hızı: Ses ve mikrofon ekranında üç seçenek (0,85 · 0,75 · 0,6), varsayılan 0,75,
  6. eski kayıtlı değer (0,4) yeniden açılışta en yakın yeni seçeneğe (0,6) taşınır ve kayda yazılır,
  7. rastgele dokunma (çift dokunuş, hızlı art arda dokunuş, geri hareketi) `--sure` saniye, `--kosu` kez: her adımda "kapat" ve
     ana eylem görünür alanda ve dokunulabilir; konsol hatası 0.
  K-99: 3 ve 4'ün adımı sabit gün yürüyüşüyle değil özelliğiyle aranır (A1 ders 1'in bütün günleri, gün sırasıyla; her aday adım
  doğrudan açılır): gövdesi kayan ilk adım, kırpımı olan ilk adım. Bulunamazsa ✗ değil `not:` satırı yazılır, o denetim atlanır.
  Gerçek rafla (A1 ders 1): python3 tests/e2e/v2_kitap_dokunma.py --raf ../dw-medya --sure 300 --kosu 2 [--browser webkit --device "iPhone 15 Pro Max"]
  Rafsız koşu atlanır (açık depoda paket yok; sahte ünite kayan liste adımı taşımıyor).
"""
import os, json, random, time, mimetypes
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg, login_onboard, raf_bagla

PORT = int(os.environ.get("PORT", "4293"))
BASE = f"http://127.0.0.1:{PORT}/"
OUT = arg("--out", "/tmp/kitap_dokunma")
RAF_KOK = arg("--raf")
if not RAF_KOK:
    print("v2_kitap_dokunma: atlandı (--raf verilmedi; açık depoda kitap paketi yok)")
    raise SystemExit(0)
RAF_KOK = os.path.abspath(RAF_KOK)
SURE = int(arg("--sure", "300" if RAF_KOK else "45"))
KOSU = int(arg("--kosu", "2"))
RAF = "https://raf.test"
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Range", "Access-Control-Expose-Headers": "X-Raf, Content-Length"}
mimetypes.add_type("image/webp", ".webp"); mimetypes.add_type("text/vtt", ".vtt")
BAYRAK = "try { sessionStorage.setItem('e2e-kitap-yolu', '1'); } catch (e) {}"
TANIMA_YOK = "try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) {}"
GUN = BASE + ("#/kitap/A1/1/gun/201" if RAF_KOK else "#/kitap/ornek/1/A")

def raf(route):
    req = route.request
    if req.method == "OPTIONS": return route.fulfill(status=204, headers=CORS)
    yol = req.url[len(RAF) + 1:].split("?")[0]
    if yol == "saglik.txt": return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": "text/plain"}, body="ok")
    tam = os.path.normpath(os.path.join(RAF_KOK, yol))
    if not tam.startswith(RAF_KOK + os.sep) or not os.path.isfile(tam): return route.fulfill(status=404, headers={**CORS, "X-Raf": "1"}, body="")
    return route.fulfill(status=200, headers={**CORS, "X-Raf": "1", "Content-Type": mimetypes.guess_type(tam)[0] or "application/octet-stream"}, body=open(tam, "rb").read())

# "kapat" ve ana eylem: görünür alanın içinde mi, orta noktasında kendisi mi var (üstünü bir şey örtmüyor)
DUGMELER = """() => {
  const vv = window.visualViewport, H = vv ? vv.height : innerHeight, W = vv ? vv.width : innerWidth;
  const gor = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return null;
    const x = r.left + r.width / 2, y = r.top + r.height / 2; const ust = document.elementFromPoint(x, y);
    return r.top >= -1 && r.bottom <= H + 1 && r.left >= -1 && r.right <= W + 1 && !!ust && (ust === e || e.contains(ust)); };
  const ana = [...document.querySelectorAll('.kt [data-test=kontrol], .kt [data-test=devam], .kt [data-test=soyledim], .kt .kt-alt .kt-birincil, .kt [data-test=bolum-bitir]')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; })[0] || null;
  // üstte bir çekmece ya da tam sayfa açıksa ders düğmeleri doğal olarak örtülüdür: o zaman açık katmanın kendi "Kapat"ı ölçülür
  const kat = [...document.querySelectorAll('[role=dialog][aria-modal=true]')].filter((d) => d.getBoundingClientRect().height > 0).pop();
  if (kat) { const kk = kat.querySelector('[aria-label=Kapat], [data-test$=kapat]'); const r = kat.getBoundingClientRect();
    return { katman: kat.dataset.test || kat.className, olcek: vv ? vv.scale : 1, kapat: kk ? gor(kk) && r.bottom <= H + 1 : null, ana: null, anaAd: null, klavye: false,
      adim: document.querySelector('[data-test=kitap-adim]')?.dataset.adim || null }; }
  const kapat = document.querySelector('.kt [data-test=kapat]');
  const ustKim = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h ? (h.dataset?.test || h.className || h.tagName).toString().slice(0, 40) : null; };
  return { ustKapat: ustKim(kapat), ustAna: ustKim(ana), diyalog: [...document.querySelectorAll('[role=dialog], [aria-modal=true]')].map((d) => d.dataset.test || d.className).join(','), olcek: vv ? vv.scale : 1, kapat: kapat ? gor(kapat) : null, ana: ana ? gor(ana) : null, anaAd: ana ? (ana.dataset.test || ana.className) : null,
    klavye: !!document.querySelector('.kt.kt-klavye'), adim: document.querySelector('[data-test=kitap-adim]')?.dataset.adim || null };
}"""
OLCEK = "() => window.visualViewport ? window.visualViewport.scale : 1"

PAKET_YOL = "a1/u01"
_PK = {}
def paket():
    if "pk" not in _PK:
        f = os.path.join(RAF_KOK, PAKET_YOL, "paket.json")
        _PK["pk"] = json.load(open(f, encoding="utf-8")) if os.path.isfile(f) else None
    return _PK["pk"]

def oge_sayisi(g):
    t = g.get("tur")
    if t in ("bosluk", "sec"): return len(g.get("ogeler") or [])
    if t == "dikte": return len(g.get("cumleler") or [])
    if t == "tekrarla": return len(g.get("satirlar") or [])
    return 1

def adaylar(suz=lambda a: True):
    """paketin bütün günlerindeki adımlar, gün ve gün içi sırasıyla (bir kez); her biri (kimlik, bölüm harfi, bölümdeki ekran sırası)"""
    pk = paket()
    if not pk: return []
    yer = {}
    for b0 in pk["bolumler"]:
        n = 0
        for a in b0["adimlar"]:
            yer[a["id"]] = (b0["harf"], n, a); n += oge_sayisi(a["govde"])
    sira, gor = [], set()
    for g in sorted(pk.get("gunler") or [], key=lambda g: g["gun"]):
        for aid in g["adimlar"]:
            if aid in yer and aid not in gor and suz(yer[aid][2]): gor.add(aid); sira.append((aid, yer[aid][0], yer[aid][1]))
    return sira

def adimi_ac(pg, aid, harf, ekran):
    """adımı doğrudan aç (e2e ekran bayrağı; `v2_kitap_k74.py` `ac()` kalıbı); açılmazsa False"""
    pk = paket()
    pg.goto("about:blank"); pg.goto(BASE)
    pg.evaluate(f"() => sessionStorage.setItem('e2e-kitap-ekran', '{ekran}')")
    pg.goto("about:blank"); pg.goto(f"{BASE}#/kitap/{pk['seviye']}/{pk['unite']}/{harf}")
    try: pg.wait_for_selector(f"[data-test=kitap-adim][data-adim='{aid}']", timeout=15000)
    except Exception: return False
    pg.wait_for_timeout(400)
    return True

def cift_dokun(pg, x, y, ara=90):
    pg.touchscreen.tap(x, y); pg.wait_for_timeout(ara); pg.touchscreen.tap(x, y)

def adima(pg):
    pg.goto("about:blank"); pg.goto(GUN)
    pg.wait_for_selector("[data-test=kitap-adim]", timeout=30000); pg.wait_for_timeout(400)

def yakinlasma(pg):
    # 1. görünüm ayarı ve çift dokunuş
    meta = pg.evaluate("() => document.querySelector('meta[name=viewport]')?.content || ''")
    check("maximum-scale=1" in meta and "user-scalable=no" in meta, f"görünüm ayarı sayfa yakınlaşmasını kapatıyor ({meta})")
    adima(pg)
    hedef = pg.locator(".kt .kt-ust").first.bounding_box()
    cift_dokun(pg, hedef["x"] + hedef["width"] / 2, hedef["y"] + hedef["height"] / 2); pg.wait_for_timeout(500)
    o1 = pg.evaluate(OLCEK)
    gov = pg.locator(".kt-govde").bounding_box()
    cift_dokun(pg, gov["x"] + 6, gov["y"] + gov["height"] - 6); pg.wait_for_timeout(500)
    o2 = pg.evaluate(OLCEK)
    check(abs(o1 - 1) < 1e-3 and abs(o2 - 1) < 1e-3, f"çift dokunuşta ölçek 1 kalır (metin {o1}, boş alan {o2})")
    # 2. yakınlaşmış görünür alan klavye sanılmaz (kök neden: kabuk görünür alanın küçülmesini klavye sanıp kısalıyordu)
    d = pg.evaluate("""() => { const vv = window.visualViewport; if (!vv) return null; const H = innerHeight;
      Object.defineProperty(vv, 'scale', { configurable: true, get: () => 2 }); Object.defineProperty(vv, 'height', { configurable: true, get: () => H / 2 });
      vv.dispatchEvent(new Event('resize')); const kt = document.querySelector('.kt');
      const r = { klavye: kt.classList.contains('kt-klavye'), kb: getComputedStyle(kt).getPropertyValue('--kt-kb').trim(), alt: Math.round(kt.getBoundingClientRect().bottom), H };
      delete vv.scale; delete vv.height; vv.dispatchEvent(new Event('resize')); return r; }""")
    b = pg.evaluate(DUGMELER)
    check(d is not None and not d["klavye"] and d["kb"] in ("0px", "") and d["alt"] >= d["H"] - 1 and b["kapat"] and (b["ana"] in (True, None)),
          f"yakınlaşmış görünür alan klavye sayılmaz: kabuk kısalmaz, kapat ve ana eylem dokunulabilir ({d}; {b})")

def liste(pg, w, h):
    # 3. uzun liste: gövdesi kayan ilk adımı özelliğiyle bul (dar ekranda; bilgi adımları hariç, en çok 60 aday), sonuna kaydır
    pg.set_viewport_size({"width": w, "height": h})
    bulundu, bakilan = None, 0
    for aid, harf, ekran in adaylar(lambda a: a["govde"].get("tur") != "bilgi")[:60]:
        if not adimi_ac(pg, aid, harf, ekran): continue
        bakilan += 1
        kay = pg.evaluate("() => { const g = document.querySelector('.kt-govde'); return g ? g.scrollHeight - g.clientHeight : 0; }")
        if kay > 8: bulundu = aid; break
    if not bulundu:
        print(f"   not: 3. {w}×{h}: {PAKET_YOL} günlerinde gövdesi kayan adım yok ({bakilan} adım açıldı); liste denetimi atlandı")
        pg.set_viewport_size({"width": 430, "height": 932}); return
    check(True, f"{w}×{h}: gövdesi kayan bir adım bulundu ({bulundu}; {bakilan}. açılan adım)")
    pg.evaluate("() => { const g = document.querySelector('.kt-govde'); g.scrollTop = g.scrollHeight; }"); pg.wait_for_timeout(250)
    r = pg.evaluate("""() => { const g = document.querySelector('.kt-govde'), gr = g.getBoundingClientRect(); const cs = getComputedStyle(g);
      const mask = cs.webkitMaskImage || cs.maskImage || 'none';
      const ust = [document.querySelector('.kt-medya-cubuk'), document.querySelector('.kt-sahne')].filter(Boolean).map((e) => { const r = e.getBoundingClientRect();
        const x = r.left + r.width / 2, y = Math.min(r.bottom - 4, gr.top - 4); const h = document.elementFromPoint(x, y); return { alt: Math.round(r.bottom), ustte: !!h && (e === h || e.contains(h) || !g.contains(h)) }; });
      return { kaydi: g.dataset.kaydi, mask, govdeUst: Math.round(gr.top), ust }; }""")
    check(r["kaydi"] == "1" and "gradient" in r["mask"] and all(u["ustte"] and u["alt"] <= r["govdeUst"] + 1 for u in r["ust"]),
          f"{w}×{h} {bulundu}: liste oynatıcıya ve kırpıma binmez, üst kenar solar ({r})")
    if OUT: pg.screenshot(path=os.path.join(OUT, f"liste-{w}x{h}.png"))
    pg.set_viewport_size({"width": 430, "height": 932})

def tam_sayfa(pg):
    # 4. tam sayfanın kendi büyütmesi: kırpımı olan ilk adımı özelliğiyle bul (kitap sayfası ve kutusu olan adımlar, en çok 20 aday)
    bulundu = None
    for aid, harf, ekran in adaylar(lambda a: a.get("sayfa") and a.get("kutu"))[:20]:
        if not adimi_ac(pg, aid, harf, ekran): continue
        try: pg.wait_for_selector("[data-test=kirpim]", timeout=4000); bulundu = aid; break
        except Exception: pass
    if not bulundu:
        print(f"   not: 4. {PAKET_YOL} günlerinde kırpımlı adım yok; tam sayfa denetimi atlandı"); return
    pg.tap("[data-test=kirpim]"); pg.wait_for_selector("[data-test=tam-sayfa-alan]")
    a = pg.locator("[data-test=tam-sayfa-alan]").bounding_box()
    cift_dokun(pg, a["x"] + a["width"] / 2, a["y"] + a["height"] / 3); pg.wait_for_timeout(300)
    o1 = pg.get_attribute("[data-test=tam-sayfa-alan]", "data-olcek"); en1 = pg.evaluate("() => { const e = document.querySelector('[data-test=tam-sayfa-alan]'); return e.scrollWidth > e.clientWidth + 10; }")
    s1 = pg.evaluate(OLCEK)
    if OUT: pg.screenshot(path=os.path.join(OUT, "tam-sayfa-buyuk.png"))
    cift_dokun(pg, a["x"] + a["width"] / 2, a["y"] + a["height"] / 3); pg.wait_for_timeout(300)
    o2 = pg.get_attribute("[data-test=tam-sayfa-alan]", "data-olcek")
    check(o1 == "2.50" and en1 and o2 == "1.00" and abs(s1 - 1) < 1e-3, f"tam sayfa kendi büyür: çift dokunuş {o1} (yana kayar {en1}), yeniden {o2}; görünür alan ölçeği {s1}")
    pg.tap("[data-test=tam-sayfa-kapat]"); pg.wait_for_selector("[data-test=tam-sayfa]", state="detached")

def hiz(pg):
    # 5–6. Yavaş hızı: üç seçenek, varsayılan; eski değer taşınır
    pg.goto(BASE + "#/ses"); pg.wait_for_selector("[data-test=yavas-oran]")
    sec = pg.eval_on_selector_all("[data-test=yavas-oran] button", "(l) => l.map((b) => [b.dataset.oran, b.innerText.trim()])")
    basili = pg.get_attribute("[data-test=yavas-oran] button[aria-pressed=true]", "data-oran")
    check(sec == [["0.85", "Biraz yavaş"], ["0.75", "Yavaş"], ["0.6", "Çok yavaş"]] and basili == "0.75", f"üç hız seçeneği 0,85 · 0,75 · 0,6, varsayılan 0,75 ({sec}; {basili})")
    pg.evaluate("""() => new Promise((ok, no) => { const q = indexedDB.open('dw2'); q.onerror = () => no(q.error); q.onsuccess = () => { const db = q.result;
      const t = db.transaction('profile', 'readwrite'), s = t.objectStore('profile'); const g = s.get('me');
      g.onsuccess = () => { const p = g.result; p.listening = { ...(p.listening || {}), slowRate: 0.4 }; s.put(p); }; t.oncomplete = () => { db.close(); ok(); }; t.onerror = () => no(t.error); }; })""")
    pg.reload(); pg.wait_for_selector("[data-test=yavas-oran]")
    basili = pg.get_attribute("[data-test=yavas-oran] button[aria-pressed=true]", "data-oran")
    kayit = pg.evaluate("""() => new Promise((ok) => { const q = indexedDB.open('dw2'); q.onsuccess = () => { const db = q.result; const g = db.transaction('profile').objectStore('profile').get('me');
      g.onsuccess = () => { ok(g.result.listening.slowRate); db.close(); }; }; })""")
    check(basili == "0.6" and kayit == 0.6, f"eski değer 0,4 en yakın yeni seçeneğe taşınır (seçili {basili}, kayıt {kayit})")
    if OUT: pg.locator("[data-test=yavas-oran]").scroll_into_view_if_needed(); pg.screenshot(path=os.path.join(OUT, "hiz.png"))

def rastgele(pg, kosu, konsol):
    # 7. rastgele dokunma: tek, çift, art arda dokunuş ve geri hareketi; her adımda düğmeler ölçülür
    rnd = random.Random(4600 + kosu)
    adima(pg)
    t0 = time.time(); n = {"eylem": 0, "olcum": 0, "kotu": [], "cikis": 0, "olcek": []}
    while time.time() - t0 < SURE:
        if "#/kitap/" not in pg.url or not pg.locator(".kt").count():
            n["cikis"] += 1; adima(pg); continue
        b = pg.evaluate(DUGMELER)
        if b["adim"]:
            n["olcum"] += 1
            if abs(b["olcek"] - 1) > 1e-3: n["olcek"].append(b["olcek"])
            if b["kapat"] is False or b["ana"] is False:
                # bir an (geçiş hareketi) değil, gerçekten sıkışma mı: biraz bekleyip yeniden ölç
                pg.wait_for_timeout(700); b = pg.evaluate(DUGMELER)
                if b["kapat"] is False or b["ana"] is False:
                    n["kotu"].append({k: b.get(k) for k in ("adim", "kapat", "ana", "anaAd", "klavye", "ustKapat", "ustAna", "diyalog", "katman")})
                    if OUT and len(n["kotu"]) <= 3: pg.screenshot(path=os.path.join(OUT, f"kotu-{kosu}-{len(n['kotu'])}.png"))
        hedefler = pg.evaluate("""() => [...document.querySelectorAll('.kt button:not([disabled]), .kt a[href], .kt [role=button], .kt input, .kt textarea, .kt-tam button')]
          .map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight).map((r) => [r.left + r.width / 2, r.top + r.height / 2])""")
        z = rnd.random()
        try:
            if z < 0.06: pg.evaluate("history.back()")
            elif not hedefler or z < 0.16:
                x, y = rnd.uniform(10, pg.viewport_size["width"] - 10), rnd.uniform(60, pg.viewport_size["height"] - 10); cift_dokun(pg, x, y, rnd.choice([60, 120, 200]))
            else:
                x, y = rnd.choice(hedefler)
                if z < 0.30: cift_dokun(pg, x, y, rnd.choice([40, 90]))
                elif z < 0.38:
                    for _ in range(3): pg.touchscreen.tap(x, y); pg.wait_for_timeout(25)
                elif z < 0.45 and pg.locator(".kt input:not([disabled]), .kt textarea").count():
                    f = pg.locator(".kt input:not([disabled]), .kt textarea").first; f.tap(); f.type(rnd.choice(["ich", "Guten Tag", "bin", "x"]), delay=10)
                else: pg.touchscreen.tap(x, y)
        except Exception: pass
        n["eylem"] += 1
        pg.wait_for_timeout(rnd.choice([30, 80, 150, 300]))
    check(not n["kotu"] and not n["olcek"] and n["olcum"] > 20,
          f"rastgele dokunma {kosu}. koşu ({SURE} sn, {n['eylem']} eylem, {n['olcum']} ölçüm, {n['cikis']} çıkış): dokunulamayan düğme {len(n['kotu'])} {n['kotu'][:3]}, ölçek ≠ 1 {len(n['olcek'])}")
    check(not konsol, f"rastgele dokunma {kosu}. koşu: konsol hatası 0 ({konsol[:3]})")
    konsol.clear()

def main():
    os.makedirs(OUT, exist_ok=True)
    with sync_playwright() as p:
        serve(PORT)
        b, ctx = launch(p, viewport={"width": 430, "height": 932})
        for s in (BAYRAK, TANIMA_YOK): ctx.add_init_script(s)
        pg = new_page(ctx)
        konsol = []
        pg.on("console", lambda m: konsol.append(m.text[:160]) if m.type == "error" and "Failed to load resource" not in m.text else None)
        pg.on("pageerror", lambda e: konsol.append(str(e)[:160]))
        if RAF_KOK: pg.route(f"{RAF}/**", raf)
        login_onboard(pg, PORT)
        if RAF_KOK: check(raf_bagla(pg, BASE, RAF) == "bagli", "sahte raf bağlandı")
        konsol.clear()
        yakinlasma(pg)
        liste(pg, 430, 932 if RAF_KOK else 667)
        tam_sayfa(pg)
        hiz(pg)
        check(not konsol, f"denetimlerde konsol hatası 0 ({konsol[:3]})"); konsol.clear()
        for k in range(1, KOSU + 1): rastgele(pg, k, konsol)
        b.close()
    finish()

if __name__ == "__main__":
    main()
