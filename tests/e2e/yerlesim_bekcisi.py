"""
Yerleşim bekçisi (PM-079 md. 4; hazır tanımı #12 7047348069, PM ✓ 7047456551).
Gezginin yürüdüğü her ekranı (gezgin.screens(), kopya liste yok) iki boyutta açar: 390×844 ve 430×932.
Her ekranda on kural:
  B1 birincil düğme (.btn.primary) görüş alanına getirildiğinde tam görünür, kırpan atası yok ve üstüne hiçbir öğe binmez
     (5 nokta elementFromPoint: köşelerden 2 px + yuvarlaklığın 0,3'ü içeride, ve merkez)
  B2 etkileşimli öğeler (button, a[href], [role=button], input, select, textarea) üst üste değil (ata/çocuk hariç; kesişim > 1 px²;
     kayan içerik sabit çubuğun altından geçiyorsa öğe ortaya getirilip yeniden ölçülür; yalnız kalıcı binme sayılır)
  B3 ≥ 3 sözcüklü aynı metin bir ekranda iki ayrı blokta yok (aynı listenin kardeş satırlarındaki yineleme bir kez sayılır;
     kardeş satır = aynı etiket + sınıf ve satır yinelenen metinden fazlasını taşıyor; yinelenen metin kart başlığıysa muafiyet yok)
  B4 ana ekranlarda (dört sekme: Bugün, Yol, Köy, Ben; ve Ben'in ayarları) açıklama (main p.muted, main p.small, [data-aciklama]) ≤ 2 satır
  B5 "·" satır başında ya da sonunda yalnız kalmaz (önceki ve sonraki görünür karakter aynı satırda)
  B6 yatay taşma yok: belge (scrollWidth ≤ innerWidth + 1) ve öğe (kutusu ekran dışına taşan öğe; overflow-x:clip altında da; yatay kaydırmalı şerit hariç)
  B7 başlık sözcüğü (h1–h3; .de, .de-lg, [lang=de] ≥ kök yazının 1,15 katı) iki satıra bölünmez (heceleme ya da kırma; kısa çizgide kırılma serbest)
  B9 üst güvenli alanda (durum çubuğu) metin okunmaz: --safe-top 47 px'e zorlanır, sayfa kaydırılmış hâle getirilir (html.kaydi;
     uygulamada kaydırma dinleyicisi koyar) ve güvenli alana giren her metin öğesinin orada üstte olmadığı denetlenir (PM 7061304527 Bulgu 2)
  B10 yatay kaydırma kabı (overflow-x auto/scroll, içerik kabın genişliğinden geniş) görünür bir işaret taşır: kabın içinde ya da
     ebeveyninde görünür `.kaydir-ipucu` (PM 7059008858 md. 1; işaretsiz kaydırılabilir tablo öğrenciye "kesik" görünür)
  B8 görüş alanında aynı anda en çok bir birincil düğme (açık pencere/alt sayfa varsa yalnız onun içi) — yalnız ilk konumda (scrollY = 0)
Kip (PM 7047456551): main'de ilk ölçümde ihlal 5'ten çoksa bekçi RAPOR kipinde girer (ihlal listesi yazılır, çıkış 0);
düzeltmeler ≤ 5'lik PR'larla gelir, sayı sıfıra inince KIP = "kirmizi" yapılır. İstisna dosyası yoktur.
Kuralların kendisi her koşuda önce sentetik sayfalarla sınanır (--oz-sina; ihlalli → yakalanmalı, temiz → yakalanmamalı);
bu öz-sınama her kipte kırmızı verebilir.
  python3 tests/e2e/yerlesim_bekcisi.py [--browser webkit] [--device "iPhone 15"] [--out /tmp/shots/yerlesim.json] [--oz-sina] [--oz-goruntu <klasör>] [--kip rapor|kirmizi]
"""
import json, os, re, sys
from playwright.sync_api import sync_playwright
from common import serve, launch, new_page, login_onboard, check, finish, arg, BROWSER, DEVICE, SHOTS, content_file
import gezgin

KIP = "rapor"   # PM 7047456551: ilk ölçüm > 5 ihlal → rapor kipi; sıfıra inince "kirmizi"
PORT = 4237
# T-B: üç iPhone genişliği (15 · 15 Pro Max · 16 Pro Max); büyük yazı (iOS Dynamic Type karşılığı: kök yazı --ts) en dar genişlikte
BOYUTLAR = [{"width": 393, "height": 852}, {"width": 430, "height": 932}, {"width": 440, "height": 956}]
YAZI = [1.2, 1.35]
KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# rotası olan ama bekçinin açamadığı ekranlar: gerekçesiyle raporda "bakılamayan" sayılır (sessizce atlanmaz)
BAKILAMAYAN = {
    "onboarding": "ilk kurulum: profilsiz oturum ister (v2_core.py kurulumu ayrıca yürür)",
    "progress": "eski adres, #/ben'e yönlenir (ben ekranında bakıldı)",
    "profile": "eski adres, #/ben/ayarlar'a yönlenir (orada bakıldı)",
    "__crash": "yalnız hata sınırı denemesi (kasıtlı çökme)",
}
ANA = {"#/today", "#/yol", "#/koy", "#/ben", "#/ben/ayarlar"}

KURALLAR = r"""(ana) => {
  const ihlal = [];
  const ad = (e) => (e.getAttribute('data-test') ? '[' + e.getAttribute('data-test') + ']' : '') + (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const gorunur = (e) => {
    if (!e || !e.getClientRects().length) return false;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false;
    if (e.closest('[aria-hidden=true], .sr-only, [hidden]')) return false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none' || parseFloat(s.opacity) === 0) return false; }
    return true;
  };
  const ust = (r, s) => Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left)) * Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top));
  const pencere = [...document.querySelectorAll('dialog[open], [role=dialog], [aria-modal=true], .sheet, .modal')].filter(gorunur).pop() || null;
  const kapsam = pencere || document;

  // B6 yatay taşma: belge düzeyinde ve öğe düzeyinde (overflow-x: clip/hidden ata taşmayı gizleyebilir; yatay kaydırmalı şerit hariç)
  if (document.documentElement.scrollWidth > innerWidth + 1) ihlal.push(['B6', `yatay taşma ${document.documentElement.scrollWidth} > ${innerWidth}`]);
  const kaydirmali = (e) => { for (let x = e.parentElement; x; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll') return true; } return false; };
  const tasan = [];
  for (const e of document.body.querySelectorAll('*')) {
    if (!gorunur(e) || getComputedStyle(e).position === 'fixed') continue;
    const r = e.getBoundingClientRect(); if (r.right <= innerWidth + 1 && r.left >= -1) continue;
    if (kaydirmali(e) || tasan.some((t) => t.contains(e))) continue;
    tasan.push(e);
  }
  for (const e of tasan.slice(0, 5)) { const r = e.getBoundingClientRect(); ihlal.push(['B6', `öğe ekran dışına taşıyor: ${ad(e)} (${Math.round(r.left)}–${Math.round(r.right)} / ${innerWidth})`]); }

  // B8 tek birincil (görüş alanında, ilk konumda)
  const birincil = [...kapsam.querySelectorAll('.btn.primary')].filter(gorunur);
  const alanda = birincil.filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; });
  if (alanda.length > 1) ihlal.push(['B8', `görüş alanında ${alanda.length} birincil düğme: ` + alanda.map(ad).join(' | ')]);

  // B1 birincil düğme tam görünür, üstüne binen yok
  const sy = scrollY;
  for (const b of birincil) {
    b.scrollIntoView({ block: 'center', inline: 'nearest' });
    const r = b.getBoundingClientRect();
    if (r.top < -0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5) { ihlal.push(['B1', `birincil düğme görüş alanına sığmıyor: ${ad(b)} (${Math.round(r.top)}–${Math.round(r.bottom)} / ${innerHeight})`]); continue; }
    // kırpan ata (overflow ≠ visible): düğme atanın kutusundan taşıyorsa kesik
    let kesik = null;
    // eksen eksen: yalnız o eksende kırpan ata o eksendeki taşmayla karşılaştırılır; fixed düğme ata kutusuna bağlı değildir
    if (getComputedStyle(b).position !== 'fixed') for (let x = b.parentElement; x && x !== document.body; x = x.parentElement) {
      const st = getComputedStyle(x), a = x.getBoundingClientRect();
      const kx = st.overflowX !== 'visible' && (r.left < a.left - 0.5 || r.right > a.right + 0.5);
      const ky = st.overflowY !== 'visible' && (r.top < a.top - 0.5 || r.bottom > a.bottom + 0.5);
      if (kx || ky) { kesik = x; break; }
    }
    if (kesik) { ihlal.push(['B1', `birincil düğme atası tarafından kırpılıyor: ${ad(b)} ⊄ ${ad(kesik)}`]); continue; }
    // 5 nokta: dört köşe (2 px + köşe yuvarlaklığının 0,3'ü içeriden; yay dışı nokta düğmeye düşmez) ve merkez
    const yc = Math.min(parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0, r.height / 2, r.width / 2), ic = 2 + yc * 0.3;
    const n = [[r.left + ic, r.top + ic], [r.right - ic, r.top + ic], [r.left + ic, r.bottom - ic], [r.right - ic, r.bottom - ic], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
    const ortu = n.map(([x, y]) => document.elementFromPoint(x, y)).find((e) => e && e !== b && !b.contains(e));
    if (ortu) ihlal.push(['B1', `birincil düğmenin üstünde öğe: ${ad(b)} ← ${ad(ortu)}`]);
  }
  scrollTo(0, sy);

  // B2 etkileşimli öğeler üst üste değil
  const dok = [...document.querySelectorAll('button, a[href], [role=button], input:not([type=hidden]), select, textarea')].filter(gorunur);
  const kutu = dok.map((e) => e.getBoundingClientRect());
  // sabit katman: fixed/sticky ata (sekme çubuğu, eylem çubuğu); kayan içeriğin sabit çubuğun altından geçmesi ihlal değildir
  const katman = (e) => { for (let x = e; x; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return x; } return null; };
  const kat = dok.map(katman);
  for (let i = 0; i < dok.length; i++) for (let j = i + 1; j < dok.length; j++) {
    if (dok[i].contains(dok[j]) || dok[j].contains(dok[i])) continue;
    if ((kat[i] === null) !== (kat[j] === null)) {
      // akıştaki öğe sabit çubuğun altında: öğe görüş alanının ortasına getirilince hâlâ binme varsa ihlal (kısa sayfa, son satır)
      // yatayda örtüşmüyorsa kaydırma binme yaratamaz; örtüşüyorsa (ilk konumda görüş alanı dışında olsa da) yeniden ölçülür
      if (Math.min(kutu[i].right, kutu[j].right) - Math.max(kutu[i].left, kutu[j].left) <= 1) continue;
      const akis = kat[i] === null ? dok[i] : dok[j], sabit = akis === dok[i] ? dok[j] : dok[i];
      const y0 = scrollY; akis.scrollIntoView({ block: 'center' });
      const o = ust(akis.getBoundingClientRect(), sabit.getBoundingClientRect()); scrollTo(0, y0);
      if (o > 1) ihlal.push(['B2', `sabit çubuk kalıcı biniyor: ${ad(akis)} × ${ad(sabit)}`]);
      continue;
    }
    if (ust(kutu[i], kutu[j]) > 1) ihlal.push(['B2', `üst üste: ${ad(dok[i])} × ${ad(dok[j])}`]);
  }

  // B3 aynı metin iki ayrı blokta (kardeş satırlar bir kez)
  const norm = (t) => t.replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr');
  const tasiyan = new Map();
  for (const e of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION'].includes(e.tagName) || !gorunur(e)) continue;
    const t = norm(e.innerText || ''); if (t.split(' ').length < 3) continue;
    // en derin taşıyıcı: aynı metni taşıyan görünür çocuğu yoksa
    if ([...e.children].some((c) => norm(c.innerText || '') === t)) continue;
    if (!tasiyan.has(t)) tasiyan.set(t, []); tasiyan.get(t).push(e);
  }
  // başlık (PM 7048319359 D1; inceleme #175 P1-1): h1–h6 / [role=heading] ya da kartın ilk BAŞLIK adayı — önde gelen kısa ya da küçük yazılı
  // öğeler (numara, çip, simge, kicker: ≤ 3 karakter ya da kök yazının altında) atlanır; kalınlık/büyüklük yinelenen metni taşıyan öğede ölçülür
  const baslik = (e, kart) => {
    const H = 'h1, h2, h3, h4, h5, h6, [role=heading]';
    if (e.closest(H)) return true;
    const kok = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const ilk = [...kart.querySelectorAll('*')].find((x) => gorunur(x) && norm(x.innerText || '') && ![...x.children].some((c) => norm(c.innerText || ''))
      && (x.closest(H) || (norm(x.innerText || '').length > 3 && parseFloat(getComputedStyle(x).fontSize) >= kok * 0.95)));
    if (!ilk || !(ilk === e || e.contains(ilk))) return false;
    const st = getComputedStyle(e); return parseInt(st.fontWeight, 10) >= 600 || parseFloat(st.fontSize) >= kok * 1.05;
  };
  const satir = (a, b) => {   // a ile b aynı listenin kardeş satırlarında mı
    let x = a; const atalar = new Set(); while (x) { atalar.add(x); x = x.parentElement; }
    let y = b, oy = null; while (y && !atalar.has(y)) { oy = y; y = y.parentElement; }
    let z = a, oz = null; while (z && z !== y) { oz = z; z = z.parentElement; }
    // kardeş satır: aynı etiket + sınıf, ve satır yinelenen metinden fazlasını taşıyor (ör. "1. bölüm" + "Önceki bölüm bitince açılır");
    // art arda iki özdeş <p> ya da yalnız başlığı taşıyan iki sarmalayıcı satır sayılmaz
    if (!(oy && oz && oy !== oz && oy.tagName === oz.tagName && oy.className === oz.className)) return false;
    // PM 7048319359 D1: yinelenen metin kartın BAŞLIĞIYSA muafiyet yok (aynı başlıklı iki kart ayırt edilemez)
    if (baslik(a, oz) || baslik(b, oy)) return false;
    const t = norm(a.innerText || '');
    return norm(oy.innerText || '') !== t && norm(oz.innerText || '') !== t;
  };
  for (const [t, es] of tasiyan) {
    if (es.length < 2) continue;
    let ayri = false;
    for (let i = 0; i < es.length && !ayri; i++) for (let j = i + 1; j < es.length; j++) if (!satir(es[i], es[j])) { ayri = true; break; }
    if (ayri) ihlal.push(['B3', `aynı metin ${es.length} kez: "${(es[0].innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60)}"`]);
  }

  // satır sayısı: metin kutularının farklı satır ortaları
  const satirlar = (rects) => { const m = []; for (const r of rects) { if (r.width < 0.5 || r.height < 0.5) continue; const c = (r.top + r.bottom) / 2; if (!m.some((x) => Math.abs(x - c) < r.height / 2)) m.push(c); } return m.length; };
  const kutular = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); return [...rg.getClientRects()]; };

  // B4 açıklama ≤ 2 satır (yalnız ana ekranlar)
  if (ana) for (const p of document.querySelectorAll('main p.muted, main p.small, main [data-aciklama]')) {
    if (!gorunur(p)) continue; const n = satirlar(kutular(p));
    if (n > 2) ihlal.push(['B4', `açıklama ${n} satır: "${(p.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50)}"`]);
  }

  // B5 "·" satır başında/sonunda yalnız
  const blok = (n) => { let e = n.parentElement; while (e && e.parentElement && /^(inline|contents)/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  const gorulen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode; if (!n.textContent.includes('·') || !gorunur(n.parentElement)) continue;
    let b = blok(n);
    // yalnız "·" taşıyan kendi blok/flex öğesi: karakter dizisi bir üst blokta kurulur
    while (b && b.parentElement && b !== document.body && !/[^\s·]/.test(b.innerText || '')) b = blok(b);
    if (!b || gorulen.has(b)) continue; gorulen.add(b);
    const harf = [];   // [düğüm, sıra] görünür, boşluk olmayan karakterler
    const w2 = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    while (w2.nextNode()) { const m = w2.currentNode; if (!gorunur(m.parentElement)) continue; for (let i = 0; i < m.textContent.length; i++) if (!/\s/.test(m.textContent[i])) harf.push([m, i]); }
    const kutu1 = ([m, i]) => { const rg = document.createRange(); rg.setStart(m, i); rg.setEnd(m, i + 1); return rg.getClientRects()[0] || null; };
    const ayniSatir = (r, s) => r && s && Math.abs((r.top + r.bottom) / 2 - (s.top + s.bottom) / 2) < Math.max(r.height, s.height) / 2;
    for (let k = 0; k < harf.length; k++) {
      const [m, i] = harf[k]; if (m.textContent[i] !== '·') continue;
      const r = kutu1(harf[k]); if (!r) continue;
      const once = k > 0 ? kutu1(harf[k - 1]) : null, sonra = k < harf.length - 1 ? kutu1(harf[k + 1]) : null;
      const ozet = (b.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50);
      if (!ayniSatir(r, once)) ihlal.push(['B5', `"·" satır başında: "${ozet}"`]);
      else if (!ayniSatir(r, sonra)) ihlal.push(['B5', `"·" satır sonunda: "${ozet}"`]);
    }
  }

  // B7 başlık sözcüğü bölünmez
  const b7 = new Set();
  for (const h of document.querySelectorAll('h1, h2, h3, .de, .de-lg, [lang=de]')) {
    // h1–h3 her boyutta; .de/.de-lg/[lang=de] yalnız başlık boyunda: kök yazının ≥ 1,15 katı (PM 7049695521 C; 17 px gövde başlık değil)
    if (!gorunur(h) || (!/^H[1-3]$/.test(h.tagName) && parseFloat(getComputedStyle(h).fontSize) < 1.15 * parseFloat(getComputedStyle(document.documentElement).fontSize))) continue;
    const w3 = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    while (w3.nextNode()) {
      // sözcük: harf/rakam/yumuşak tire; kısa çizgi (Schleswig-Holstein) sözcük sınırıdır, orada kırılma serbest
      const m = w3.currentNode; const re = /[\p{L}\p{N}\u00AD]{4,}/gu; let x;
      while ((x = re.exec(m.textContent))) {
        const rg = document.createRange(); rg.setStart(m, x.index); rg.setEnd(m, x.index + x[0].length);
        const sz = x[0].replace(/\u00AD/g, '');
        if (satirlar([...rg.getClientRects()]) > 1 && !b7.has(sz)) { b7.add(sz); ihlal.push(['B7', `başlık sözcüğü bölünmüş: "${sz}"`]); }
      }
    }
  }
  // B10 yatay kaydırma kabında görünür işaret
  for (const e of document.querySelectorAll('main *, .callscreen *')) {
    const cs = getComputedStyle(e);
    if (!/(auto|scroll)/.test(cs.overflowX) || e.scrollWidth <= e.clientWidth + 1 || !gorunur(e)) continue;
    const ipucu = [...e.querySelectorAll('.kaydir-ipucu'), ...(e.parentElement ? e.parentElement.querySelectorAll(':scope > .kaydir-ipucu') : [])].some(gorunur);
    if (!ipucu) ihlal.push(['B10', `işaretsiz yatay kaydırma kabı (${e.scrollWidth} > ${e.clientWidth} px): ${ad(e)}`]);
  }
  // --- T-B (PM sıra değişikliği, sahibinin "yazılar birbirine giriyor" şikâyeti): B11–B14 ---
  // sabit katman (fixed/sticky ata): kayan içerik sabit çubuğun altından geçebilir; o çift metin kesişmesi sayılmaz (B2 kalıcı binmeyi ölçer)
  const katmanM = (e) => { for (let x = e; x; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed' || p === 'sticky') return x; } return null; };
  // metin parçaları: görünür, boş olmayan her metin düğümünün satır kutuları (sayfa koordinatı)
  const parca = [];
  const wm = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (wm.nextNode()) {
    const t = wm.currentNode, e = t.parentElement;
    if (!t.textContent.trim() || !e || ['SCRIPT', 'STYLE', 'OPTION', 'TEXTAREA'].includes(e.tagName) || !gorunur(e)) continue;
    const rg = document.createRange(); rg.selectNodeContents(t);
    const rs = [...rg.getClientRects()].filter((r) => r.width >= 1 && r.height >= 1).map((r) => ({ l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY }));
    if (rs.length) parca.push({ e, t, rs, kat: katmanM(e) });
  }
  // B11 metin kutuları birbirini kesmez: iki ayrı metnin satır kutuları ≥ 3×3 px ve küçüğün alanının %15'inden çok örtüşüyorsa
  const b11 = new Set();
  for (let i = 0; i < parca.length; i++) for (let j = i + 1; j < parca.length; j++) {
    const a = parca[i], c = parca[j];
    if (a.kat !== c.kat) continue;
    let en = 0;
    for (const r of a.rs) for (const q of c.rs) {
      const w = Math.min(r.r, q.r) - Math.max(r.l, q.l), h = Math.min(r.b, q.b) - Math.max(r.t, q.t);
      if (w < 3 || h < 3) continue;
      const k = Math.min((r.r - r.l) * (r.b - r.t), (q.r - q.l) * (q.b - q.t));
      en = Math.max(en, (w * h) / k);
    }
    if (en < 0.15) continue;
    const anahtar = ad(a.e) + '×' + ad(c.e); if (b11.has(anahtar)) continue; b11.add(anahtar);
    ihlal.push(['B11', `metinler birbirine biniyor (%${Math.round(en * 100)}): "${a.t.textContent.trim().slice(0, 30)}" × "${c.t.textContent.trim().slice(0, 30)}"`]);
  }
  // B12 metin kırpılıyor (üç nokta olmadan): metin, overflow'u hidden/clip olan bir atanın kutusundan taşıyor;
  // text-overflow: ellipsis (tek satır) ve -webkit-line-clamp (çok satır) bilerek kısaltmadır; kaydırılabilir kap (auto/scroll) B10'un işi
  const b12 = new Set();
  for (const pc of parca) {
    for (let x = pc.e; x && x !== document.body; x = x.parentElement) {
      const st = getComputedStyle(x);
      const kx = /hidden|clip/.test(st.overflowX), ky = /hidden|clip/.test(st.overflowY);
      if (!kx && !ky) continue;
      if (st.textOverflow === 'ellipsis' || (st.webkitLineClamp && st.webkitLineClamp !== 'none')) break;
      const a = x.getBoundingClientRect(), A = { l: a.left + scrollX, t: a.top + scrollY, r: a.right + scrollX, b: a.bottom + scrollY };
      const tas = pc.rs.some((r) => (kx && (r.l < A.l - 1 || r.r > A.r + 1)) || (ky && (r.t < A.t - 1 || r.b > A.b + 1)));
      if (tas && !b12.has(x)) { b12.add(x); ihlal.push(['B12', `metin kırpılıyor: "${pc.t.textContent.trim().slice(0, 40)}" ⊄ ${ad(x)}`]); }
      break;
    }
  }
  // B13 dokunma hedefi ≥ 44×44 pt (Apple HIG): düğme, bağlantı, seçenek; metin içindeki satır içi bağlantı ve gizli alan hariç
  const b13 = [];
  for (const e of document.querySelectorAll('button, a[href], [role=button], input:not([type=hidden]), select, summary')) {
    if (!gorunur(e) || e.disabled) continue;
    const st = getComputedStyle(e);
    if (e.tagName === 'A' && /^inline/.test(st.display) && e.parentElement && (e.parentElement.innerText || '').trim().length > (e.innerText || '').trim().length + 3) continue;
    if (e.tagName === 'INPUT' && /checkbox|radio/.test(e.type) && e.closest('label') && e.closest('label').getBoundingClientRect().height >= 44) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) b13.push(`${ad(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  if (b13.length) ihlal.push(['B13', `44 pt altı dokunma hedefi ${b13.length}: ` + b13.slice(0, 6).join(' | ')]);
  // B14 metin kendi kartının (yuvarlak köşeli kutu: .card, .actionbar, dialog) dışına taşıyor (overflow: visible iken de)
  const b14 = new Set();
  for (const pc of parca) {
    const k = pc.e.closest('.card, .actionbar, dialog, [role=dialog]'); if (!k || b14.has(k)) continue;
    const a = k.getBoundingClientRect(), A = { l: a.left + scrollX, t: a.top + scrollY, r: a.right + scrollX, b: a.bottom + scrollY };
    if (pc.rs.some((r) => r.l < A.l - 1 || r.r > A.r + 1 || r.t < A.t - 1 || r.b > A.b + 1)) { b14.add(k); ihlal.push(['B14', `metin kartının dışına taşıyor: "${pc.t.textContent.trim().slice(0, 40)}" ⊄ ${ad(k)}`]); }
  }
  // B9 üst güvenli alanda metin yok (kaydırılmış hâl): en son; kaydırma, sınıf ve değişken geri alınır
  const kok = document.documentElement, sy9 = window.scrollY, vardi = kok.classList.contains('kaydi'), eskiSafe = kok.style.getPropertyValue('--safe-top');
  const SAFE = 47;
  if (document.scrollingElement.scrollHeight > innerHeight + 2 * SAFE) {
    kok.style.setProperty('--safe-top', SAFE + 'px'); window.scrollTo(0, Math.min(240, document.scrollingElement.scrollHeight - innerHeight)); kok.classList.add('kaydi');
    const b9 = new Set();
    const w9 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w9.nextNode()) {
      const t = w9.currentNode, e = t.parentElement; if (!t.textContent.trim() || !e || !gorunur(e)) continue;
      const rg = document.createRange(); rg.selectNodeContents(t);
      for (const r of rg.getClientRects()) {
        if (r.bottom <= 1 || r.top >= SAFE - 1 || r.width < 1) continue;
        const x = r.left + r.width / 2, y = Math.max(1, (Math.max(0, r.top) + Math.min(SAFE, r.bottom)) / 2);
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === e || e.contains(hit)) && !b9.has(e)) { b9.add(e); ihlal.push(['B9', `üst güvenli alanda metin görünüyor: ${ad(e)}`]); }
      }
    }
    window.scrollTo(0, sy9); if (!vardi) kok.classList.remove('kaydi');
    if (eskiSafe) kok.style.setProperty('--safe-top', eskiSafe); else kok.style.removeProperty('--safe-top');
  }
  return ihlal;
}"""

# --- öz-sınama: her kural için ihlalli ve temiz sentetik sayfa ---
CSS = "<style>body{margin:0;font:16px system-ui;width:100%}main{padding:16px}.btn{display:block;height:48px;width:200px;border:0}.primary{background:#1C6FD6;color:#fff}p{margin:0 0 8px}</style>"
def sayfa(govde): return f"<!doctype html><html lang=tr><head><meta name=viewport content='width=device-width'>{CSS}</head><body>{govde}</body></html>"
OZ = [
  # (kural, ana_ekran, sayfa, ihlal beklenir mi)
  ("B1", False, sayfa("<main><button class='btn primary'>Devam</button><div style='position:fixed;top:0;left:0;width:300px;height:100px;background:red'></div></main>"), True),
  ("B1", False, sayfa("<main><button class='btn primary'>Devam</button></main>"), False),
  ("B1", False, sayfa("<main><div style='height:30px;overflow:hidden'><button class='btn primary'>Devam</button></div></main>"), True),
  ("B1", False, sayfa("<main style='padding-bottom:200px'><button class='btn primary' style='border-radius:24px'>Devam</button><nav style='position:fixed;bottom:0;left:0;right:0;height:60px;background:#eee'><a href='#'>Bugün</a></nav></main>"), False),
  ("B2", False, sayfa("<main><button class=btn style='position:absolute;top:10px'>A</button><button class=btn style='position:absolute;top:30px'>B</button></main>"), True),
  ("B2", False, sayfa("<main><button class=btn>A</button><button class=btn style='margin-top:12px'>B</button></main>"), False),
  ("B2", False, sayfa("<main><button class=btn style='margin-top:30px'>Son</button><nav style='position:fixed;top:20px;left:0;right:0;height:60px'><a href='#' style='display:block;height:60px'>Sekme</a></nav></main>"), True),
  ("B2", False, sayfa("<main style='padding:0'><div style='height:1500px'></div><button class=btn>Son</button><nav style='position:fixed;bottom:0;left:0;right:0;height:60px'><a href='#' style='display:block;height:60px'>Sekme</a></nav></main>"), True),
  ("B2", False, sayfa("<main><div style='height:2000px'></div><button class=btn>Liste</button><div style='height:400px'></div><nav style='position:fixed;bottom:0;left:0;right:0;height:60px'><a href='#' style='display:block;height:60px'>Sekme</a></nav></main>"), False),
  ("B3", False, sayfa("<main><h2>Bugün üç kelime var</h2><section><p>Bugün üç kelime var</p></section></main>"), True),
  ("B3", False, sayfa("<main><ul><li><b>1. bölüm</b><span class=k>Önceki bölüm bitince açılır</span></li><li><b>2. bölüm</b><span class=k>Önceki bölüm bitince açılır</span></li></ul></main>"), False),
  ("B3", False, sayfa("<main><p>Bugün üç kelime var</p><p>Bugün üç kelime var</p></main>"), True),
  ("B3", False, sayfa("<main><section class=card><h3>Doktordan randevu almak</h3><p>Telefonla</p></section><section class=card><h3>Doktordan randevu almak</h3><p>Yüz yüze</p></section></main>"), True),
  ("B3", False, sayfa("<main><a class=tile href='#'><span class=num style='font-size:12px'>1</span><b>Doktordan randevu almak</b></a><a class=tile href='#'><span class=num style='font-size:12px'>2</span><b>Doktordan randevu almak</b></a></main>"), True),
  ("B3", False, sayfa("<main><ul><li><p><b>Not:</b> önceki bölüm bitince açılır</p><span>1. bölüm</span></li><li><p><b>Not:</b> önceki bölüm bitince açılır</p><span>2. bölüm</span></li></ul></main>"), False),
  ("B3", False, sayfa("<main><section class=card><h3>Telefonla</h3><p>Önceki bölüm bitince açılır</p></section><section class=card><h3>Yüz yüze</h3><p>Önceki bölüm bitince açılır</p></section></main>"), False),
  ("B3", False, sayfa("<main><div><b>Doktordan telefonla randevu</b></div><div><h1>Doktordan telefonla randevu</h1></div></main>"), True),
  ("B4", True, sayfa("<main><p class=muted style='width:120px'>Bu açıklama çok uzun olduğu için dar bir kutuda üç satırdan fazla yer kaplar ve kırmızı verir.</p></main>"), True),
  ("B4", True, sayfa("<main><p class=muted>Kısa açıklama.</p></main>"), False),
  ("B5", False, sayfa("<main><p>aaaa<br>· bbbb</p></main>"), True),
  ("B5", False, sayfa("<main><p>aaaa ·<br>bbbb</p></main>"), True),
  ("B5", False, sayfa("<main><p>aaa · bbb · ccc</p></main>"), False),
  ("B5", False, sayfa("<main><div style='display:flex;gap:6px'><span>aaa</span><span>·</span><span>bbb</span></div></main>"), False),
  # B5 düzeltmesi (core/ayrac.ts): dar kutuda düz boşluklu ayraç satır başına düşer; bölünmez boşluklu ayraç (ayrac()) düşmez
  ("B5", False, sayfa("<main><p style='font:16px monospace;width:8ch'>cc aaaa · bbbb</p></main>"), True),
  ("B5", False, sayfa("<main><p style='font:16px monospace;width:8ch'>cc aaaa\u00A0·\u00A0bb</p></main>"), False),
  ("B5", False, sayfa("<main><button style='display:flex;font:16px monospace;width:12ch;padding:0;border:0'><span>aaaa bbbb\u00A0·\u00A0<b>cccc</b> dd</span></button></main>"), False),
  ("B6", False, sayfa("<main><div style='width:2000px;height:10px'></div></main>"), True),
  ("B6", False, sayfa("<main><div style='width:100px;height:10px'></div></main>"), False),
  ("B6", False, sayfa("<main style='overflow-x:clip'><div style='width:2000px;height:10px;background:#ccc'></div></main>"), True),
  ("B6", False, sayfa("<main><div style='overflow-x:auto'><div style='width:2000px;height:10px'></div></div></main>"), False),
  ("B7", False, sayfa("<main><h1 lang=de style='width:120px;font-size:28px;hyphens:auto;-webkit-hyphens:auto;overflow-wrap:anywhere'>Krankenversicherungskarte</h1></main>"), True),
  ("B7", False, sayfa("<main><h1 lang=de style='font-size:28px'>Die Karte</h1></main>"), False),
  ("B7", False, sayfa("<main><h1 lang=de style='width:150px;font-size:24px'>Schleswig-Holstein</h1></main>"), False),
  ("B7", False, sayfa("<main><div class=de lang=de style='width:120px;font-size:17px'>Können Sie das bitte einfacher sagen?</div></main>"), False),
  ("B8", False, sayfa("<main><button class='btn primary'>Bir</button><button class='btn primary' style='margin-top:12px'>İki</button></main>"), True),
  ("B8", False, sayfa("<main><button class='btn primary'>Bir</button><button class=btn style='margin-top:12px'>İki</button></main>"), False),
  ("B10", False, sayfa("<main><div style='overflow-x:auto;width:200px'><table><tr><td style='min-width:600px'>Montag Dienstag</td></tr></table></div></main>"), True),
  ("B10", False, sayfa("<main><div><div style='overflow-x:auto;width:200px'><table><tr><td style='min-width:600px'>Montag Dienstag</td></tr></table></div><span class=kaydir-ipucu>Kaydır →</span></div></main>"), False),
  ("B10", False, sayfa("<main><div style='overflow-x:auto;width:200px'><p>Kısa</p></div></main>"), False),
  ("B9", False, sayfa("<style>:root{--safe-top:0px}.app{padding-top:var(--safe-top)}</style><div class=app><main><p>Satır 0 burada uzun bir metin</p><p>Satır 1 burada uzun bir metin</p><p>Satır 2 burada uzun bir metin</p><p>Satır 3 burada uzun bir metin</p><p>Satır 4 burada uzun bir metin</p><p>Satır 5 burada uzun bir metin</p><p>Satır 6 burada uzun bir metin</p><p>Satır 7 burada uzun bir metin</p><p>Satır 8 burada uzun bir metin</p><p>Satır 9 burada uzun bir metin</p><p>Satır 10 burada uzun bir metin</p><p>Satır 11 burada uzun bir metin</p><p>Satır 12 burada uzun bir metin</p><p>Satır 13 burada uzun bir metin</p><p>Satır 14 burada uzun bir metin</p><p>Satır 15 burada uzun bir metin</p><p>Satır 16 burada uzun bir metin</p><p>Satır 17 burada uzun bir metin</p><p>Satır 18 burada uzun bir metin</p><p>Satır 19 burada uzun bir metin</p><p>Satır 20 burada uzun bir metin</p><p>Satır 21 burada uzun bir metin</p><p>Satır 22 burada uzun bir metin</p><p>Satır 23 burada uzun bir metin</p><p>Satır 24 burada uzun bir metin</p><p>Satır 25 burada uzun bir metin</p><p>Satır 26 burada uzun bir metin</p><p>Satır 27 burada uzun bir metin</p><p>Satır 28 burada uzun bir metin</p><p>Satır 29 burada uzun bir metin</p><p>Satır 30 burada uzun bir metin</p><p>Satır 31 burada uzun bir metin</p><p>Satır 32 burada uzun bir metin</p><p>Satır 33 burada uzun bir metin</p><p>Satır 34 burada uzun bir metin</p><p>Satır 35 burada uzun bir metin</p><p>Satır 36 burada uzun bir metin</p><p>Satır 37 burada uzun bir metin</p><p>Satır 38 burada uzun bir metin</p><p>Satır 39 burada uzun bir metin</p><p>Satır 40 burada uzun bir metin</p><p>Satır 41 burada uzun bir metin</p><p>Satır 42 burada uzun bir metin</p><p>Satır 43 burada uzun bir metin</p><p>Satır 44 burada uzun bir metin</p><p>Satır 45 burada uzun bir metin</p><p>Satır 46 burada uzun bir metin</p><p>Satır 47 burada uzun bir metin</p><p>Satır 48 burada uzun bir metin</p><p>Satır 49 burada uzun bir metin</p><p>Satır 50 burada uzun bir metin</p><p>Satır 51 burada uzun bir metin</p><p>Satır 52 burada uzun bir metin</p><p>Satır 53 burada uzun bir metin</p><p>Satır 54 burada uzun bir metin</p><p>Satır 55 burada uzun bir metin</p><p>Satır 56 burada uzun bir metin</p><p>Satır 57 burada uzun bir metin</p><p>Satır 58 burada uzun bir metin</p><p>Satır 59 burada uzun bir metin</p><p>Satır 60 burada uzun bir metin</p><p>Satır 61 burada uzun bir metin</p><p>Satır 62 burada uzun bir metin</p><p>Satır 63 burada uzun bir metin</p><p>Satır 64 burada uzun bir metin</p><p>Satır 65 burada uzun bir metin</p><p>Satır 66 burada uzun bir metin</p><p>Satır 67 burada uzun bir metin</p><p>Satır 68 burada uzun bir metin</p><p>Satır 69 burada uzun bir metin</p><p>Satır 70 burada uzun bir metin</p><p>Satır 71 burada uzun bir metin</p><p>Satır 72 burada uzun bir metin</p><p>Satır 73 burada uzun bir metin</p><p>Satır 74 burada uzun bir metin</p><p>Satır 75 burada uzun bir metin</p><p>Satır 76 burada uzun bir metin</p><p>Satır 77 burada uzun bir metin</p><p>Satır 78 burada uzun bir metin</p><p>Satır 79 burada uzun bir metin</p></main></div>"), True),
  ("B9", False, sayfa("<style>:root{--safe-top:0px}.app{padding-top:var(--safe-top)}html.kaydi .app::before{content:'';position:fixed;top:0;left:0;right:0;height:var(--safe-top);background:#fff;z-index:60}</style><div class=app><main><p>Satır 0 burada uzun bir metin</p><p>Satır 1 burada uzun bir metin</p><p>Satır 2 burada uzun bir metin</p><p>Satır 3 burada uzun bir metin</p><p>Satır 4 burada uzun bir metin</p><p>Satır 5 burada uzun bir metin</p><p>Satır 6 burada uzun bir metin</p><p>Satır 7 burada uzun bir metin</p><p>Satır 8 burada uzun bir metin</p><p>Satır 9 burada uzun bir metin</p><p>Satır 10 burada uzun bir metin</p><p>Satır 11 burada uzun bir metin</p><p>Satır 12 burada uzun bir metin</p><p>Satır 13 burada uzun bir metin</p><p>Satır 14 burada uzun bir metin</p><p>Satır 15 burada uzun bir metin</p><p>Satır 16 burada uzun bir metin</p><p>Satır 17 burada uzun bir metin</p><p>Satır 18 burada uzun bir metin</p><p>Satır 19 burada uzun bir metin</p><p>Satır 20 burada uzun bir metin</p><p>Satır 21 burada uzun bir metin</p><p>Satır 22 burada uzun bir metin</p><p>Satır 23 burada uzun bir metin</p><p>Satır 24 burada uzun bir metin</p><p>Satır 25 burada uzun bir metin</p><p>Satır 26 burada uzun bir metin</p><p>Satır 27 burada uzun bir metin</p><p>Satır 28 burada uzun bir metin</p><p>Satır 29 burada uzun bir metin</p><p>Satır 30 burada uzun bir metin</p><p>Satır 31 burada uzun bir metin</p><p>Satır 32 burada uzun bir metin</p><p>Satır 33 burada uzun bir metin</p><p>Satır 34 burada uzun bir metin</p><p>Satır 35 burada uzun bir metin</p><p>Satır 36 burada uzun bir metin</p><p>Satır 37 burada uzun bir metin</p><p>Satır 38 burada uzun bir metin</p><p>Satır 39 burada uzun bir metin</p><p>Satır 40 burada uzun bir metin</p><p>Satır 41 burada uzun bir metin</p><p>Satır 42 burada uzun bir metin</p><p>Satır 43 burada uzun bir metin</p><p>Satır 44 burada uzun bir metin</p><p>Satır 45 burada uzun bir metin</p><p>Satır 46 burada uzun bir metin</p><p>Satır 47 burada uzun bir metin</p><p>Satır 48 burada uzun bir metin</p><p>Satır 49 burada uzun bir metin</p><p>Satır 50 burada uzun bir metin</p><p>Satır 51 burada uzun bir metin</p><p>Satır 52 burada uzun bir metin</p><p>Satır 53 burada uzun bir metin</p><p>Satır 54 burada uzun bir metin</p><p>Satır 55 burada uzun bir metin</p><p>Satır 56 burada uzun bir metin</p><p>Satır 57 burada uzun bir metin</p><p>Satır 58 burada uzun bir metin</p><p>Satır 59 burada uzun bir metin</p><p>Satır 60 burada uzun bir metin</p><p>Satır 61 burada uzun bir metin</p><p>Satır 62 burada uzun bir metin</p><p>Satır 63 burada uzun bir metin</p><p>Satır 64 burada uzun bir metin</p><p>Satır 65 burada uzun bir metin</p><p>Satır 66 burada uzun bir metin</p><p>Satır 67 burada uzun bir metin</p><p>Satır 68 burada uzun bir metin</p><p>Satır 69 burada uzun bir metin</p><p>Satır 70 burada uzun bir metin</p><p>Satır 71 burada uzun bir metin</p><p>Satır 72 burada uzun bir metin</p><p>Satır 73 burada uzun bir metin</p><p>Satır 74 burada uzun bir metin</p><p>Satır 75 burada uzun bir metin</p><p>Satır 76 burada uzun bir metin</p><p>Satır 77 burada uzun bir metin</p><p>Satır 78 burada uzun bir metin</p><p>Satır 79 burada uzun bir metin</p></main></div>"), False),
  ("B8", False, sayfa("<main><button class='btn primary'>Arka</button><div role=dialog><button class='btn primary'>Tamam</button></div></main>"), False),
  # T-B: B11–B14
  ("B11", False, sayfa("<main><div style='position:relative;height:60px'><p style='position:absolute;top:0'>Kabuk eklentileri ve sürümü</p><p style='position:absolute;top:6px'>Mikrofon izni verildi</p></div></main>"), True),
  ("B11", False, sayfa("<main><p>Kabuk eklentileri ve sürümü</p><p>Mikrofon izni verildi</p></main>"), False),
  ("B11", False, sayfa("<main><p>Kabuk <b>eklentileri</b> ve <i>sürümü</i> aynı satırda</p></main>"), False),
  ("B11", False, sayfa("<main><p style='height:16px;line-height:16px'>Mikrofon izni: verilmedi ve buraya uzun bir açıklama gelir ki satır kaysın aşağıya doğru taşsın</p><p style='margin-top:-14px'>Söyle düğmesinin yazısı</p></main>"), True),
  ("B12", False, sayfa("<main><div style='width:120px;overflow:hidden;white-space:nowrap'>Kabuk 2026.11.29 · eklentiler: konuşma tanıma, ses kaydı</div></main>"), True),
  ("B12", False, sayfa("<main><div style='width:120px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis'>Kabuk 2026.11.29 · eklentiler: konuşma tanıma, ses kaydı</div></main>"), False),
  ("B12", False, sayfa("<main><div style='width:120px;height:20px;overflow:hidden'>Kabuk 2026.11.29 eklentiler konuşma tanıma ses kaydı titreşim</div></main>"), True),
  ("B12", False, sayfa("<main><div style='width:200px;overflow:hidden'>Kısa metin</div></main>"), False),
  ("B13", False, sayfa("<main><button style='width:60px;height:28px'>İzin iste</button></main>"), True),
  ("B13", False, sayfa("<main><button style='width:120px;height:44px'>İzin iste</button></main>"), False),
  ("B13", False, sayfa("<main><p>Ayrıntı için <a href='#'>buraya</a> bak, sonra geri dön.</p></main>"), False),
  ("B14", False, sayfa("<main><section class=card style='width:150px;border:1px solid'><p style='white-space:nowrap'>@capacitor-community/speech-recognition</p></section></main>"), True),
  ("B14", False, sayfa("<main><section class=card style='width:150px;border:1px solid'><p style='overflow-wrap:anywhere'>@capacitor-community/speech-recognition</p></section></main>"), False),
]

def oz_sina(pg, goruntu=None):
    for n, (kural, ana, html, beklenir) in enumerate(OZ):
        pg.set_content(html); pg.wait_for_timeout(50)
        bulunan = [k for k, _ in pg.evaluate(KURALLAR, ana) if k == kural]
        if goruntu and beklenir:
            os.makedirs(goruntu, exist_ok=True); pg.screenshot(path=os.path.join(goruntu, f"{kural}-ihlal-{n}.png"))
        check(bool(bulunan) == beklenir, f"öz-sınama {kural} {'ihlalli sayfayı yakalar' if beklenir else 'temiz sayfada sessiz'} ({len(bulunan)})")

def tur_ekranlari():
    """Gezginin ekranları + rotası olan öbür ekranlar (state.ts parseHash'in her dalı; T-B: ezberden değil rotadan)"""
    idx = content_file("index.json")
    gunler = sorted(int(k) for k in idx["files"]["m1"])
    g = 2 if 2 in gunler else gunler[0]
    gun = content_file(idx["files"]["m1"][str(g)])
    ses = (gun.get("sesler") or [{}])[0].get("id")
    dn = (content_file(idx["files"]["dn"]) or [{}])[0].get("id") if idx["files"].get("dn") else None
    ek = ["#/ses", "#/ben/kurs", "#/ben/hakkimda", "#/ben/ayarlar/raf", "#/odak", "#/gorevler", "#/sozluk", f"#/rehber/{g}",
          "#/hafta/1", "#/hafta/1/sonuc", "#/hafta/1/tekrar/1,2", f"#/prova/{g}", f"#/okuma/{g}", f"#/sinav/{g}", f"#/m1/{g}",
          "#/garden", f"#/garden/{g}", f"#/ders/{idx['temel'][0]['id']}", "#/assess/result", "#/seviye/tekrar/1,2"]
    if ses: ek += [f"#/m1/{g}/{ses}", f"#/m1/{g}/{ses}/1", f"#/m1/{g}/{ses}/2"]
    if dn: ek.append(f"#/__dil-noktasi/{dn}")
    out = list(gezgin.screens())
    return out + [x for x in ek if x not in out]

def rota_kapsami(ekranlar):
    """state.ts parseHash'in her `case "x"` dalı listede en az bir ekranla temsil edilir ya da BAKILAMAYAN'da gerekçelidir"""
    src = open(os.path.join(KOK, "web/src/state.ts"), encoding="utf-8").read()
    govde = src[src.index("export function parseHash"):]; govde = govde[:govde.index("\n}\n")]
    dallar = re.findall(r'case "([^"]+)":', govde)
    app = open(os.path.join(KOK, "web/src/app.tsx"), encoding="utf-8").read()
    dallar += sorted(set(re.findall(r'"#/(__[a-z-]+)', app)))
    ilk = {e.split("/")[1].split("?")[0] for e in ekranlar if e.startswith("#/")}
    bakilan = [d for d in dallar if d in ilk]
    eksik = [d for d in dallar if d not in ilk and d not in BAKILAMAYAN]
    return dallar, bakilan, eksik

def olc(pg, base, scr):
    pg.goto(base + scr); gezgin.settle(pg, scr)
    onceki = None
    for _ in range(20):
        pg.wait_for_timeout(150); simdi = pg.evaluate("(document.querySelector('main, .callscreen') || document.body).innerText")
        if simdi == onceki: break
        onceki = simdi
    pg.evaluate("""() => Promise.race([new Promise((ok) => setTimeout(ok, 2000)),
      Promise.all(document.getAnimations().filter((a) => (a.effect?.getTiming?.().iterations ?? 1) !== Infinity).map((a) => a.finished.catch(() => null)))])""")
    return onceki or ""

def main():
    out = arg("--out", "/tmp/shots/yerlesim.json"); kip = arg("--kip", KIP); yalniz_oz = "--oz-sina" in sys.argv
    # --tam: her genişlikte açık + koyu ve büyük yazı (T-B bütün ekranlar turu); --goruntu DIR: her ekranın tam sayfa görüntüsü
    tam = "--tam" in sys.argv; goruntu = arg("--goruntu")
    with sync_playwright() as p:
        b, ctx = launch(p); pg = new_page(ctx); oz_sina(pg, arg("--oz-goruntu")); b.close()
        if yalniz_oz: finish()
        ekranlar = tur_ekranlari()
        dallar, bakilan, eksik = rota_kapsami(ekranlar)
        check(not eksik, f"rota kapsamı: state.ts'in {len(dallar)} dalından {len(bakilan)}'i listede, {len(BAKILAMAYAN)} gerekçeli bakılamayan; eksik: {eksik}")
        srv = serve(PORT); base = f"http://127.0.0.1:{PORT}/"
        rap = {"browser": BROWSER, "device": DEVICE or "-", "kip": kip, "ekran": 0, "ekran_listesi": len(ekranlar), "rota_dali": len(dallar),
               "bakilan_dal": len(bakilan), "bakilamayan": BAKILAMAYAN, "acilmayan": [], "ihlal": []}
        kosular = [(boy, sema, 1.0) for boy in BOYUTLAR for sema in (("light", "dark") if tam else ("light",))]
        kosular += [(BOYUTLAR[0], "light", ts) for ts in YAZI] + ([(BOYUTLAR[1], "dark", ts) for ts in YAZI] if tam else [])
        for boy, sema, ts in kosular:
            etiket = f"{boy['width']}x{boy['height']}" + ("" if sema == "light" else "-koyu") + ("" if ts == 1.0 else f"-yazi{int(ts * 100)}")
            b, ctx = launch(p, color_scheme=sema, viewport=boy)
            if ts != 1.0: ctx.add_init_script(f"document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--ts', '{ts}'))")
            pg = new_page(ctx)
            login_onboard(pg, PORT); pg.wait_for_selector("[data-tab=today]")
            acilan = 0
            for scr in ekranlar:
                metin = olc(pg, base, scr)
                if len(metin.strip()) <= 20:
                    rap["acilmayan"].append({"kosu": etiket, "ekran": scr}); continue
                acilan += 1
                if goruntu:
                    os.makedirs(os.path.join(goruntu, etiket), exist_ok=True)
                    pg.screenshot(path=os.path.join(goruntu, etiket, re.sub(r"[^A-Za-z0-9_.,-]+", "_", scr.strip("#/")) + ".png"), full_page=True, mask=[pg.locator("[data-test=uid]")])
                for k, m in pg.evaluate(KURALLAR, scr in ANA):
                    rap["ihlal"].append({"boy": etiket, "ekran": scr, "kural": k, "ayrinti": m})
            rap["ekran"] += acilan
            print(f"  {etiket}: {acilan}/{len(ekranlar)} ekran açıldı")
            gz = set(gezgin.screens()); kayip = [x["ekran"] for x in rap["acilmayan"] if x["kosu"] == etiket and x["ekran"] in gz]
            check(not kayip, f"{etiket}: gezginin ekranlarının hepsi açıldı (açılmayan: {kayip})")
            b.close()
        srv.shutdown()
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    json.dump(rap, open(out, "w"), ensure_ascii=False, indent=1)
    sayi = {}
    for x in rap["ihlal"]: sayi[x["kural"]] = sayi.get(x["kural"], 0) + 1
    print(f"rota: {rap['bakilan_dal']}/{rap['rota_dali']} dal bakıldı, {len(BAKILAMAYAN)} bakılamayan (gerekçeli); açılmayan ekran: {len(rap['acilmayan'])}")
    for x in rap["acilmayan"]: print(f"  açılmadı {x['kosu']} {x['ekran']}")
    print(f"yerleşim bekçisi: {rap['ekran']} ekran×boy, {len(rap['ihlal'])} ihlal {dict(sorted(sayi.items()))} → {out} (kip: {kip})")
    for x in rap["ihlal"]: print(f"  {x['kural']} {x['boy']} {x['ekran']}: {x['ayrinti']}")
    if kip == "kirmizi":
        check(not rap["ihlal"], f"yerleşim bekçisi: ihlal yok ({len(rap['ihlal'])})")
    finish()

if __name__ == "__main__":
    main()
