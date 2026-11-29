/**
 * İŞLEM SONUCU şeridi (#343 2. tur, PM tasarım kararı): sonuç hiçbir koşulda bir giriş alanının ya da düğmenin üstünde durmaz.
 *  - eylem çubuğu olan ekranda: eylem çubuğunun İÇİNDE, düğmenin hemen üstünde tek satır;
 *  - eylem çubuğu yoksa: başlığın altında, akışta yer kaplayan şerit (içeriği aşağı iter, örtmez);
 *  - başlık da yoksa: sayfanın en üstünde, akışta.
 * Başarı: yeşil onay + kısa metin, policy süresinde solar. Hata: kırmızı + "Tekrar dene", kendiliğinden kapanmaz.
 * Sonuç doğduğu rotaya bağlıdır; rota değişince görünmez. Yüzen balon yalnız sekme sayfalarındaki BİLGİ bildirimi içindir (app.tsx).
 */
import { useEffect, useRef, useState } from "preact/hooks";
import POLICY from "../policy.json" with { type: "json" };

export interface IslemSonucu { m: string; hata: boolean; rota: string; tekrar?: () => void; n: number }
type Yer = "ab" | "bas" | "kok";

let su: IslemSonucu | null = null;
const sayac: Record<Yer, number> = { ab: 0, bas: 0, kok: 0 };
const dinleyen = new Set<() => void>();
const yay = () => dinleyen.forEach((f) => f());

export function sonucKur(x: IslemSonucu | null): void { su = x; yay(); }
export function sonucSil(n?: number): void { if (su && (n === undefined || su.n === n)) { su = null; yay(); } }

function useSonuc(yer: Yer): IslemSonucu | null {
  const [, ciz] = useState(0);
  useEffect(() => {
    const f = () => ciz((k) => k + 1);
    dinleyen.add(f); sayac[yer]++; yay();
    return () => { dinleyen.delete(f); sayac[yer]--; yay(); };
  }, []);
  if (!su || su.rota !== location.hash) return null;
  // öncelik: eylem çubuğu > başlık > sayfa üstü (tek yerde görünür)
  if (yer === "bas" && sayac.ab > 0) return null;
  if (yer === "kok" && (sayac.ab > 0 || sayac.bas > 0)) return null;
  return su;
}

export function SonucSatiri({ yer }: { yer: Yer }) {
  const s = useSonuc(yer);
  const ref = useRef<HTMLDivElement>(null);
  // akıştaki şerit görünür alanın dışında doğduysa (sayfa aşağı kaydırılmışken) görünür alana getirilir
  useEffect(() => {
    const e = ref.current; if (!e || yer === "ab") return;
    const r = e.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) e.scrollIntoView({ block: "nearest" });
  }, [s?.n]);
  if (!s) return null;
  return (
    <div ref={ref} key={s.n} class={`sonuc-satir ${s.hata ? "hata" : "tamam"} yer-${yer}`} role={s.hata ? "alert" : "status"}
      data-test="sonuc" data-tur={s.hata ? "hata" : "sonuc"} data-yer={yer} style={{ "--sonuc-ms": `${POLICY.bildirim.sonuc_ms}ms` }}>
      <span class="sonuc-isaret" aria-hidden="true">{s.hata ? "!" : "✓"}</span>
      <span class="sonuc-metin">{s.m}</span>
      {s.hata && <button type="button" class="sonuc-tekrar" data-test="sonuc-tekrar" onClick={() => { const t = s.tekrar; sonucSil(s.n); t?.(); }}>Tekrar dene</button>}
    </div>
  );
}
