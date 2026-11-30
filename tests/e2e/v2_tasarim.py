"""
Tasarım kataloğu (A0; PM-198, D-131): `#/tasarim` (yalnız geliştirme/e2e derlemesi) Aşama A ortak parçalarının bütün
durumlarını açık ve koyu temada gösterir. Bu test:
  1. her örneğin (`[data-ornek]`) iki temada ekran görüntüsünü alır (--out, varsayılan /tmp/shots/tasarim),
  2. yerleşim bekçisinin kurallarını (yerlesim_bekcisi.KURALLAR: binme, taşma, tek birincil …) 390×844 ve 430×932'de koşar,
  3. ek kurallar: her etkileşimli öğe ≥ 44×44 pt, boş düğme yok (görünür metin ya da aria-label), öğrenciye görünen metinde
     "=", "+", "→" yok,
  4. parçaların durumlarını denetler (12 yüz + nötr yüz, Brezi'nin beş duruşu ve sade sürümü, mikrofonun dört durumu ve
     erişilebilir adı/canlı durum yazısı, Brezi kapalıyken çizimin yokluğu),
  5. karşıtlık (P1-2): katalogdaki her görünür metnin hesaplanmış rengi, en yakın opak zeminine (yarı saydam katmanlar
     birleştirilerek) karşı ≥ 4,5:1; yalnız ≥ 18,66 px kalın yazıda ≥ 3:1. Ters sınama: yer tutucu eski renge çekilince kırmızı,
  6. hareket (P1-1): enjekte stil OLMADAN, "hareketi azalt" taklidi kapalıyken nabız halkası, dönen gösterge, imleç, çekmece ve
     kutlama hareketlidir; ayrı bağlamda `reduced_motion="reduce"` ile hepsinin süresi 0 ya da hiç yok. Ters sınama: aynı sayfada
     CSS'teki `prefers-reduced-motion` blokları silinince hareket geri gelir (denetim bloğa bağlıdır, boş geçmez),
  7. katmanlar (P2-1, P2-3): kutlamanın eylem düğmesi tıklanır, süsü geçişe düşer; kipli çekmece ve kutlama açılınca odak içeride,
     Tab içeride döner, Esc ve geri kapatır, odak açan düğmeye döner,
  8. --tabaka <klasör> verilirse açık ve koyu temas tabakasını yazar (tabaka-acik.png, tabaka-koyu.png; üç sütun).
  PORT ortam değişkeniyle başka port (paralel yerel koşu).
  python3 tests/e2e/v2_tasarim.py [--browser webkit] [--device "iPhone 15"] [--out /tmp/shots/tasarim] [--tabaka docs/v2/qa/tasarim-a0]
"""
import os, io
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, check, finish, arg
from yerlesim_bekcisi import KURALLAR

PORT = int(os.environ.get("PORT", "4251"))
BOYUTLAR = [{"width": 390, "height": 844}, {"width": 430, "height": 932}]
BEKLENEN = (["renk-durum", "renk-hafta"]
  + [f"brezi-{p}" for p in ("bekleyen", "isaretEden", "sevinen", "cesaretVeren", "dinleyen", "isaretEden-sol", "boylar", "soz", "kapali")]
  + ["yuz-hepsi", "yuz-haller", "yuz-notr", "sahne-buyuk", "sahne-kucuk"]
  + [f"balon-{d}" for d in ("karakter", "bos", "yaziliyor", "dogru", "yanlis")]
  + [f"mikrofon-{d}" for d in ("bos", "dinliyor", "isliyor", "hata")]
  + [f"gb-{t}" for t in ("dogru", "yakin", "yanlis", "denetlenemedi")]
  + ["cekmece-durak", "cekmece-kipli", "kutlama-konu", "kutlama-brezisiz", "kutlama-kipli", "renk-yazi", "ipucu", "bos-durum", "bos-durum-brezisiz"]
  + [f"durum-{t}" for t in ("ok", "bad", "uyari", "bilgi")] + ["simge-hepsi"])

EK_KURAL = r"""() => {
  const ihlal = [];
  const gorunur = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    if (e.closest('[aria-hidden=true], [hidden]')) return false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none') return false; } return true; };
  const ad = (e) => (e.closest('[data-ornek]')?.getAttribute('data-ornek') || '?') + ' ' + (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30);
  for (const e of document.querySelectorAll('button, a[href], [role=button], input, select, textarea')) {
    if (!gorunur(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) ihlal.push(['H44', `dokunma hedefi küçük: ${ad(e)} (${Math.round(r.width)}×${Math.round(r.height)})`]);
    const metin = (e.innerText || '').trim(), etiket = (e.getAttribute('aria-label') || e.getAttribute('title') || '').trim();
    if (!metin && !etiket) ihlal.push(['BOS', `boş düğme: ${ad(e)}`]);
  }
  const yazi = document.body.innerText;
  for (const k of ['=', '+', '→']) if (yazi.includes(k)) ihlal.push(['METIN', `görünen metinde "${k}"`]);
  return ihlal;
}"""

# Karşıtlık (P1-2): doğrudan metin taşıyan her görünür öğe. Renkler 1×1 tuvalde çözülür (color-mix, color(srgb …), yarı saydam);
# zemin: atalardan yukarı, yarı saydam katmanlar alttakiyle birleştirilerek ilk opak zemine kadar. Devre dışı (disabled /
# aria-disabled) öğe WCAG dışı. Büyük yazı yalnız ≥ 18,66 px ve ≥ 700 kalınlık (PM: eşik 3; kalan her yazı 4,5).
KARSITLIK = r"""() => {
  const tv = document.createElement('canvas'); tv.width = tv.height = 1; const c = tv.getContext('2d', { willReadFrequently: true });
  const coz = (s) => { c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const ust = (a, b) => { const al = a[3] + b[3] * (1 - a[3]); if (al === 0) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / al).concat(al); };
  const L = (k) => { const [r, g, b] = k.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const oran = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const zemin = (e) => { let k = [0, 0, 0, 0]; const yigin = [];
    for (let x = e; x; x = x.parentElement) { const z = coz(getComputedStyle(x).backgroundColor); if (z[3] > 0) yigin.push(z); if (z[3] >= 1) break; }
    yigin.push(coz(getComputedStyle(document.body).backgroundColor), [255, 255, 255, 1]);
    for (let i = yigin.length - 1; i >= 0; i--) k = ust(yigin[i], k);
    return k; };
  const gorunur = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none' || s.opacity === '0') return false; } return true; };
  const sonuc = [];
  for (const e of document.querySelectorAll('[data-test=tasarim-katalog] *')) {
    if (e.closest('svg')) continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!gorunur(e) || e.closest(':disabled, [aria-disabled=true]')) continue;
    const s = getComputedStyle(e); let yazi = coz(s.color), op = 1;
    for (let x = e; x; x = x.parentElement) op *= parseFloat(getComputedStyle(x).opacity);
    yazi[3] *= op;
    const z = zemin(e), k = ust(yazi, z), o = oran(k, z);
    const boy = parseFloat(s.fontSize), kalin = parseInt(s.fontWeight, 10) >= 700, buyuk = boy >= 18.66 && kalin;
    const esik = buyuk ? 3 : 4.5;
    if (o < esik) sonuc.push({ ornek: e.closest('[data-ornek]')?.getAttribute('data-ornek') || '?', metin: e.textContent.trim().slice(0, 30), oran: Math.round(o * 100) / 100, esik, boy });
  }
  return sonuc;
}"""

# Hareket (P1-1): hesaplanmış animasyon/geçiş süreleri (sn). Enjekte stil kullanılmaz.
HAREKET = r"""() => {
  const sn = (v) => Math.max(0, ...v.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 0.001 : 1)));
  const anim = (sel, pseudo) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e, pseudo || null);
    return s.animationName === 'none' ? 0 : sn(s.animationDuration); };
  const gecis = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return s.transitionProperty === 'none' ? 0 : sn(s.transitionDuration); };
  return {
    'nabız': anim('[data-ornek=mikrofon-dinliyor] .ds-mik', '::before'), 'nabız dış': anim('[data-ornek=mikrofon-dinliyor] .ds-mik', '::after'),
    'dönen': anim('[data-ornek=mikrofon-isliyor] .ds-donen'), 'imleç (balon)': anim('[data-ornek=balon-yaziliyor] .ds-imlec'),
    'çekmece': anim('[data-ornek=cekmece-durak] .ds-cekmece'), 'kutlama': anim('[data-ornek=kutlama-konu] .ds-kutlama-ic'),
    'mikrofon basma': gecis('[data-ornek=mikrofon-bos] .ds-mik') };
}"""
AZALT_SIL = r"""(yalnizDs) => { let n = 0;
  for (const ss of document.styleSheets) { let kurallar; try { kurallar = ss.cssRules; } catch (e) { continue; }
    for (let i = kurallar.length - 1; i >= 0; i--) { const k = kurallar[i];
      if (k instanceof CSSMediaRule && /prefers-reduced-motion/.test(k.conditionText || k.media.mediaText) && (!yalnizDs || /\.ds-/.test(k.cssText))) { ss.deleteRule(i); n++; } } }
  return n; }"""

def katalog(pg, base):
    pg.goto(base + "#/tasarim"); pg.wait_for_selector("[data-test=tasarim-katalog]")
    pg.evaluate("() => document.fonts && document.fonts.ready")

def durum_denetimi(pg, tema):
    var = pg.evaluate("() => [...document.querySelectorAll('[data-ornek]')].map((e) => e.getAttribute('data-ornek'))")
    eksik = [x for x in BEKLENEN if x not in var]
    check(not eksik, f"{tema}: katalogda bütün örnekler var ({len(var)}; eksik {eksik})")
    yuz = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=yuz-hepsi] svg.ds-yuz')].map((e) => e.getAttribute('data-yuz'))")
    check(len(yuz) == 12 and len(set(yuz)) == 12 and "notr" not in yuz, f"{tema}: 12 karakterin 12 ayrı yüzü ({len(set(yuz))})")
    check(pg.locator("[data-ornek=yuz-notr] svg[data-yuz=notr]").count() == 1, f"{tema}: bilinmeyen konuşanda nötr yüz")
    hal = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=yuz-haller] svg')].map((e) => e.getAttribute('data-hal'))")
    check(hal == ["normal", "konusuyor", "gulumsuyor"], f"{tema}: yüzün üç hâli ({hal})")
    sade = pg.evaluate("() => [...document.querySelectorAll('[data-ornek=brezi-boylar] svg')].map((e) => [e.getAttribute('width'), e.getAttribute('data-sade')].join(':'))")
    check(sade == ["150:0", "64:0", "32:1", "24:1"], f"{tema}: Brezi 150/64 ayrıntılı, 32/24 sade ({sade})")
    check(pg.locator("[data-ornek=brezi-isaretEden-sol] svg[data-ayna='1']").count() == 1, f"{tema}: sola işaret aynalanır")
    check(pg.locator("[data-ornek=brezi-kapali] svg").count() == 0 and pg.locator("[data-ornek=brezi-kapali] [data-test=brezi-soz]").count() == 1,
          f"{tema}: Brezi kapalı: çizim yok, sözü sade satır")
    check(pg.locator("[data-ornek=kutlama-brezisiz] .ds-brezi").count() == 0 and pg.locator("[data-ornek=bos-durum-brezisiz] .ds-brezi").count() == 0,
          f"{tema}: kutlama ve boş durum Brezi'siz de çizilir")
    m = pg.evaluate("""() => [...document.querySelectorAll('[data-test=mikrofon]')].map((e) => { const b = e.querySelector('button'), r = b.getBoundingClientRect(), p = e.querySelector('[data-test=mikrofon-durum]');
      return [e.dataset.durum, Math.round(r.width), b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.disabled, b.getAttribute('aria-disabled'), p.getAttribute('aria-live'), p.getAttribute('aria-hidden')]; })""")
    check([x[0] for x in m] == ["bos", "dinliyor", "isliyor", "hata"] and all(x[1] == 72 for x in m), f"{tema}: mikrofon dört durum, 72 px ({m})")
    check(len({x[2] for x in m}) == 4 and all(x[3] is None for x in m), f"{tema}: mikrofonun adı yalnız eylem, duruma göre değişir; aria-pressed yok")
    check(all(not x[4] for x in m) and m[2][5] == "true" and all(x[5] is None for i, x in enumerate(m) if i != 2),
          f"{tema}: işlerken aria-disabled (disabled değil: odak düğmede kalır); diğer durumlarda etkin")
    check(all(x[6] == "polite" and x[7] is None for x in m), f"{tema}: durum yazısı canlı bölge (aria-live=polite, gizli değil)")
    gb = pg.evaluate("() => [...document.querySelectorAll('[data-test=geri-bildirim]')].map((e) => e.dataset.tur + ':' + e.querySelector('h2').innerText)")
    check(gb == ["dogru:Çok iyi! Tam böyle söylenir.", "yakin:Az kaldı", "yanlis:Olmadı, birlikte bakalım", "denetlenemedi:Bunu şimdi denetleyemedim"], f"{tema}: geri bildirim başlıkları ({gb})")
    ton = pg.evaluate("() => [...document.querySelectorAll('.kat-hafta i')].map((e) => getComputedStyle(e).backgroundColor)")
    check(len(set(ton)) == 8, f"{tema}: sekiz hafta tonu ayrı ({len(set(ton))})")
    # karşıtlık (P1-2) + ters sınama: yer tutucu eski (eşik altı) renge çekilince denetim yakalar. Giriş hareketleri (≤ 600 ms;
    # kutlama ve çekmece saydamdan gelir) bitsin: ölçü durağan hâlin
    pg.wait_for_timeout(700)
    k = pg.evaluate(KARSITLIK)
    for x in k: print(f"    KARSITLIK {tema}: {x}")
    n = pg.evaluate("() => document.querySelectorAll('[data-test=tasarim-katalog] *').length")
    check(not k, f"{tema}: katalogdaki bütün görünür metinler AA (≥ 4,5; ≥ 18,66 px kalında ≥ 3): {len(k)} ihlal")
    eski = "#8A97AA" if tema == "light" else "#34425C"
    pg.evaluate("(r) => document.documentElement.style.setProperty('--gri-ink', r)", eski)
    k2 = pg.evaluate(KARSITLIK)
    pg.evaluate("() => document.documentElement.style.removeProperty('--gri-ink')")
    check(any(x["ornek"] == "balon-bos" for x in k2), f"{tema}: ters sınama: --gri-ink {eski} olunca yer tutucu kırmızı ({len(k2)} ihlal)")
    # kutlama (P2-1): eylem düğmesi tıklanır, süs (başlık) dokunuşu geçiş katmanına düşer
    vur = pg.evaluate("""() => { const k = document.querySelector('[data-ornek=kutlama-konu]'), b = k.querySelector('[data-test=kutlama-devam]'), h = k.querySelector('h2');
      b.scrollIntoView({ block: 'center' }); const at = (e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); };
      const x = at(b), y = at(h); return [!!x && b.contains(x), !!y && y.classList.contains('ds-kutlama-gec'), k.querySelectorAll('button.ds-kutlama-gec').length]; }""")
    check(vur == [True, True, 0], f"{tema}: kutlamada eylem düğmesi tıklanır, başlığa dokunmak geçişe düşer; eylem varken ikinci düğme yok ({vur})")
    check(pg.locator("[data-ornek=kutlama-brezisiz] button.ds-kutlama-gec").count() == 1, f"{tema}: eylemsiz kutlama tek dokunuşla geçilir (geçiş düğmesi)")

def katman_denetimi(pg, tema):
    """P2-3: kipli çekmece ve kutlama: odak içeride, Tab döner, Esc / geri / Kapat kapatır, odak geri döner, geçmiş temiz."""
    odak = "() => { const a = document.activeElement; return a ? (a.getAttribute('data-test') || a.getAttribute('aria-label') || a.tagName) : null; }"
    icerde = "() => { const d = document.querySelector('[role=dialog][aria-modal=true]'); return !!d && d.contains(document.activeElement); }"
    pg.locator("[data-test=cekmece-ac]").scroll_into_view_if_needed()
    hl0 = pg.evaluate("() => history.length")
    pg.focus("[data-test=cekmece-ac]"); pg.keyboard.press("Enter")
    pg.wait_for_selector("[data-test=alt-cekmece] [role=dialog][aria-modal=true]"); pg.wait_for_function(icerde, timeout=3000)
    ad = pg.evaluate("() => { const d = document.querySelector('[role=dialog][aria-modal=true]'); return document.getElementById(d.getAttribute('aria-labelledby'))?.innerText; }")
    check(ad == "Altın seviye", f"{tema}: çekmecenin adı başlığından ({ad!r})")
    check(pg.evaluate(icerde) and pg.evaluate(odak) == "Kapat", f"{tema}: çekmece açılınca odak içeride, ilk düğmede ({pg.evaluate(odak)})")
    dongu = []
    for _ in range(3): pg.keyboard.press("Tab"); dongu.append(pg.evaluate(odak)); check(pg.evaluate(icerde), f"{tema}: Tab ile odak çekmecede kalır ({dongu[-1]})")
    check(dongu == ["cekmece-tamam", "Kapat", "cekmece-tamam"], f"{tema}: Tab sondan başa döner ({dongu})")
    pg.keyboard.press("Shift+Tab"); check(pg.evaluate(odak) == "Kapat", f"{tema}: Shift+Tab baştan sona döner")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    check(pg.locator("[role=dialog][aria-modal=true]").count() == 0 and pg.evaluate(odak) == "cekmece-ac", f"{tema}: Esc kapatır, odak açan düğmeye döner ({pg.evaluate(odak)})")
    pg.wait_for_timeout(200)
    check(not pg.evaluate("() => history.state && history.state.dsKatman"), f"{tema}: Esc'ten sonra geçmişte çekmece kaydı kalmaz")
    pg.click("[data-test=cekmece-ac]"); pg.wait_for_selector("[role=dialog][aria-modal=true]")
    pg.go_back(); pg.wait_for_timeout(200)
    check(pg.locator("[role=dialog][aria-modal=true]").count() == 0 and pg.evaluate("() => location.hash") == "#/tasarim",
          f"{tema}: tarayıcının geri hareketi çekmeceyi kapatır, sayfa yerinde kalır")
    pg.click("[data-test=cekmece-ac]"); pg.wait_for_selector("[role=dialog][aria-modal=true]")
    pg.click("[data-ornek=cekmece-kipli] [aria-label=Kapat]"); pg.wait_for_timeout(250)
    check(pg.locator("[role=dialog][aria-modal=true]").count() == 0 and not pg.evaluate("() => history.state && history.state.dsKatman"),
          f"{tema}: Kapat kapatır, geçmişteki kayıt geri alınır")
    check(pg.evaluate("() => history.length") <= hl0 + 1 and pg.evaluate("() => location.hash") == "#/tasarim", f"{tema}: geçmiş büyümez, adres aynı")
    # kutlama: kipli, eylem düğmesi ilk odak; Esc geçer, odak döner; düğmeye tıklamak kapatır
    pg.locator("[data-test=kutlama-ac]").scroll_into_view_if_needed()
    pg.focus("[data-test=kutlama-ac]"); pg.keyboard.press("Enter"); pg.wait_for_selector("[data-test=kutlama][aria-modal=true]"); pg.wait_for_function(icerde, timeout=3000)
    check(pg.evaluate(odak) == "kutlama-kipli-devam", f"{tema}: kutlama açılınca odak eylem düğmesinde ({pg.evaluate(odak)})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
    check(pg.locator("[data-test=kutlama][aria-modal=true]").count() == 0 and pg.evaluate(odak) == "kutlama-ac", f"{tema}: Esc kutlamayı geçer, odak döner")
    pg.click("[data-test=kutlama-ac]"); pg.wait_for_selector("[data-test=kutlama][aria-modal=true]")
    pg.click("[data-test=kutlama-kipli-devam]"); pg.wait_for_timeout(150)
    check(pg.locator("[data-test=kutlama][aria-modal=true]").count() == 0, f"{tema}: tam ekran kutlamanın eylem düğmesi gerçek tıklamayla çalışır")
    pg.click("[data-test=kutlama-ac]"); pg.wait_for_selector("[data-test=kutlama][aria-modal=true]")
    h = pg.locator("[data-test=kutlama][aria-modal=true] h2").bounding_box()
    pg.mouse.click(h["x"] + h["width"] / 2, h["y"] + h["height"] / 2); pg.wait_for_timeout(150)
    check(pg.locator("[data-test=kutlama][aria-modal=true]").count() == 0, f"{tema}: tam ekran kutlamada süse dokunmak geçer")

def hareket_denetimi(p, base, tema):
    """P1-1: enjekte stil yok. Taklit kapalı → hareket var; reduced_motion=reduce → hepsi 0; ters sınama: blok silinince geri gelir."""
    b, ctx = launch(p, color_scheme=tema, viewport=BOYUTLAR[1]); pg = new_page(ctx)
    pg.emulate_media(reduced_motion="no-preference"); katalog(pg, base)
    h = pg.evaluate(HAREKET)
    check(all(v is not None and v > 0 for v in h.values()), f"{tema}: hareketi azalt KAPALIYKEN nabız, dönen, imleç, çekmece, kutlama ve basma hareketli ({h})")
    b.close()
    b, ctx = launch(p, color_scheme=tema, viewport=BOYUTLAR[1]); pg = new_page(ctx)
    pg.emulate_media(reduced_motion="reduce"); katalog(pg, base)
    check(pg.evaluate("() => matchMedia('(prefers-reduced-motion: reduce)').matches"), f"{tema}: taklit etkin (prefers-reduced-motion: reduce)")
    h = pg.evaluate(HAREKET)
    check(all(v == 0 for v in h.values()), f"{tema}: hareketi azaltta hepsinin süresi 0 ya da hareket yok ({h})")
    # ters sınama 1: yalnız tasarim.css'in bloğu (`.ds-` kuralları) silinince parçaların animasyonları geri gelir
    n = pg.evaluate(AZALT_SIL, True); h2 = pg.evaluate(HAREKET)
    anim = {k: v for k, v in h2.items() if k != "mikrofon basma"}
    check(n >= 1 and all(v and v > 0 for v in anim.values()), f"{tema}: ters sınama: tasarim.css'in 'hareketi azalt' bloğu ({n}) silinince animasyonlar geri gelir ({anim})")
    # ters sınama 2: basma geçişi kök `--t: 0ms` kuralına bağlı; bütün bloklar silinince o da geri gelir
    n2 = pg.evaluate(AZALT_SIL, False); h3 = pg.evaluate(HAREKET)
    check(n2 >= 1 and h3["mikrofon basma"] > 0, f"{tema}: ters sınama: kalan {n2} blok silinince basma geçişi geri gelir ({h3['mikrofon basma']})")
    b.close()

def tabaka(png, yol, sutun=3):
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = im.size; boy = -(-h // sutun); ara = 24
    out = Image.new("RGB", (w * sutun + ara * (sutun - 1), boy), (42, 47, 58))
    for i in range(sutun):
        parca = im.crop((0, i * boy, w, min(h, (i + 1) * boy)))
        out.paste(parca, (i * (w + ara), 0))
    out.save(yol, optimize=True)
    print(f"  tabaka → {yol} ({out.size[0]}×{out.size[1]})")

def main():
    out = arg("--out", "/tmp/shots/tasarim"); tabaka_dir = arg("--tabaka")
    srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
    with sync_playwright() as p:
        for tema in ("light", "dark"):
            hareket_denetimi(p, base, tema)
            b, ctx = launch(p, color_scheme=tema, viewport=BOYUTLAR[1]); pg = new_page(ctx)
            katalog(pg, base)
            durum_denetimi(pg, tema)
            katman_denetimi(pg, tema)
            pg.evaluate("() => scrollTo(0, 0)")
            d = os.path.join(out, tema); os.makedirs(d, exist_ok=True)
            # yalnız görüntü için (denetimlerden SONRA): hareket ortasında kare alınmasın
            pg.add_style_tag(content="*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}")
            n = 0
            for e in pg.locator("[data-ornek]").all():
                e.screenshot(path=os.path.join(d, e.get_attribute("data-ornek") + ".png")); n += 1
            check(n >= len(BEKLENEN), f"{tema}: her örneğin görüntüsü alındı ({n})")
            if tabaka_dir:
                os.makedirs(tabaka_dir, exist_ok=True)
                pg.mouse.move(0, 0); pg.evaluate("() => document.activeElement && document.activeElement.blur()")
                tabaka(pg.screenshot(full_page=True, scale="css"), os.path.join(tabaka_dir, f"tabaka-{'acik' if tema == 'light' else 'koyu'}.png"))
            b.close()
            for boy in BOYUTLAR:
                b, ctx = launch(p, color_scheme=tema, viewport=boy); pg = new_page(ctx)
                katalog(pg, base); pg.wait_for_timeout(700)   # giriş hareketleri (≤ 600 ms) bitsin
                ihlal = pg.evaluate(KURALLAR, False) + pg.evaluate(EK_KURAL)
                for k, m in ihlal: print(f"    {k} {boy['width']}×{boy['height']} {tema}: {m}")
                check(not ihlal, f"{tema} {boy['width']}×{boy['height']}: yerleşim bekçisi + 44 pt + boş düğme + metin: 0 ihlal ({len(ihlal)})")
                b.close()
    srv.shutdown()
    finish()

if __name__ == "__main__":
    main()
