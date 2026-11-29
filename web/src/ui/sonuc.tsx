/**
 * İŞLEM SONUCU şeridi (#343 2. tur, PM tasarım kararı): sonuç hiçbir koşulda bir giriş alanının ya da düğmenin üstünde durmaz.
 *  - eylem çubuğu olan ekranda: eylem çubuğunun İÇİNDE, düğmenin hemen üstünde tek satır;
 *  - eylem çubuğu yoksa: eylemi tetikleyen denetimin (düğme/alan/satır) hemen altında, akışta tek satır (PM 7259230716: sayfa asla sıçramaz);
 *  - tetikleyen denetim yoksa (ör. otomatik kayıt): yapışkan başlığın altına sabitlenen şerit; başlık da yoksa sayfanın üstünde (yapışkan).
 * Hiçbir durumda sayfa kaydırılmaz (yalnız eylem çubuğu büyüdüğünde, çubuğun üstündeki içerik örtülmesin diye ActionBar kaydırır).
 * Başarı: yeşil onay + kısa metin, policy süresinde solar. Hata: kırmızı + "Tekrar dene", kendiliğinden kapanmaz.
 * Sonuç doğduğu rotaya bağlıdır; rota değişince görünmez. Yüzen balon yalnız sekme sayfalarındaki BİLGİ bildirimi içindir (app.tsx).
 */
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import POLICY from "../policy.json" with { type: "json" };

export interface IslemSonucu { m: string; hata: boolean; rota: string; tekrar?: () => void; n: number; /** eylemi tetikleyen denetim */ kaynak?: Element | null }
type Yer = "ab" | "bas" | "kok";

let su: IslemSonucu | null = null;
const sayac: Record<Yer, number> = { ab: 0, bas: 0, kok: 0 };
const dinleyen = new Set<() => void>();
const yay = () => dinleyen.forEach((f) => f());

// son dokunulan/değiştirilen denetim: sonucun satır içi yeri (eylem çubuğu olmayan ekranda)
const DENETIM = "button, a[href], [role=button], input, select, textarea, summary";
let sonTetik: Element | null = null;
if (typeof document !== "undefined") {
  const izle = (e: Event) => { const t = e.target instanceof Element ? e.target.closest(DENETIM) : null; if (t && !t.closest("[data-test=sonuc]")) sonTetik = t; };
  document.addEventListener("pointerdown", izle, true); document.addEventListener("change", izle, true); document.addEventListener("keydown", izle, true);
}
/** satırın kendisi: yatay dizilimin (flex satır, ızgara) içindeki denetim için o dizilimin tamamı; sütun yığını (.stack) içinde kalınır */
function satirOf(el: Element): Element {
  let x = el;
  for (let p = x.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) {
    const cs = getComputedStyle(p);
    const yatay = (/flex/.test(cs.display) && cs.flexDirection.startsWith("row")) || /grid/.test(cs.display) || /^inline/.test(getComputedStyle(x).display) && cs.display === "block" && p.tagName === "LABEL";
    if (!yatay) break;
    x = p;
  }
  return x;
}
let kap: HTMLElement | null = null;
const kapKaldir = () => { if (kap) { render(null, kap); kap.remove(); kap = null; } };
/** solan sonuç kalkarken üstteki satır kapanırsa görünen içerik yerinde kalır */
const kapSol = () => { if (!kap) return; const r = kap.getBoundingClientRect(); const ustte = r.bottom <= 0; const h = r.height + 16; kapKaldir(); if (ustte) window.scrollBy(0, -h); };
function satirCiz(): void {
  const k = su?.kaynak && su.kaynak.isConnected && su.kaynak.closest("main") && sayac.ab === 0 ? su.kaynak : null;
  // eski satırın kalkışı ya da yenisinin açılışı tetikleyen denetimi ekranda oynatmasın (sayfa sıçramaz; WebKit'te kaydırma çapası yok)
  const once = k ? k.getBoundingClientRect().top : 0;
  kapKaldir();
  if (!su || !k) return;
  kap = document.createElement("div"); kap.className = "sonuc-kap";
  satirOf(k).insertAdjacentElement("afterend", kap);
  render(<Govde s={su} yer="satir" />, kap);
  const fark = k.getBoundingClientRect().top - once;
  if (Math.abs(fark) >= 1) window.scrollBy(0, fark);
}

export function sonucKur(x: IslemSonucu | null): void {
  su = x ? { ...x, kaynak: x.kaynak === undefined ? (sonTetik?.isConnected && !sonTetik.closest(".actionbar") ? sonTetik : null) : x.kaynak } : null;
  satirCiz(); yay();
}
export function sonucSil(n?: number): void { if (su && (n === undefined || su.n === n)) { su = null; kapSol(); yay(); } }
const satirda = () => !!kap && !!su && sayac.ab === 0;

function useSonuc(yer: Yer): IslemSonucu | null {
  const [, ciz] = useState(0);
  useEffect(() => {
    const f = () => ciz((k) => k + 1);
    dinleyen.add(f); sayac[yer]++; yay();
    return () => { dinleyen.delete(f); sayac[yer]--; yay(); };
  }, []);
  if (!su || su.rota !== location.hash) return null;
  // öncelik: eylem çubuğu > başlık > sayfa üstü (tek yerde görünür)
  if (yer === "bas" && (sayac.ab > 0 || satirda())) return null;
  if (yer === "kok" && (sayac.ab > 0 || sayac.bas > 0 || satirda())) return null;
  return su;
}

export function SonucSatiri({ yer }: { yer: Yer }) {
  const s = useSonuc(yer);
  return s ? <Govde s={s} yer={yer} /> : null;
}

function Govde({ s, yer }: { s: IslemSonucu; yer: Yer | "satir" }) {
  return (
    <div key={s.n} class={`sonuc-satir ${s.hata ? "hata" : "tamam"} yer-${yer}`} role={s.hata ? "alert" : "status"} aria-live={s.hata ? "assertive" : "polite"}
      data-test="sonuc" data-tur={s.hata ? "hata" : "sonuc"} data-yer={yer} style={{ "--sonuc-ms": `${POLICY.bildirim.sonuc_ms}ms` }}>
      <span class="sonuc-isaret" aria-hidden="true">{s.hata ? "!" : "✓"}</span>
      <span class="sonuc-metin">{s.m}</span>
      {s.hata && <button type="button" class="sonuc-tekrar" data-test="sonuc-tekrar" onClick={() => { const t = s.tekrar; sonucSil(s.n); t?.(); }}>Tekrar dene</button>}
    </div>
  );
}
