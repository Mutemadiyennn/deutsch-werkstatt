/**
 * SahneBandi (A0; PM-198 Konuş ailesi): konuşan karakter + mekân çizimi, hafta tonunda. Büyük hâl ilk soruda
 * (168 px resim, 112 px yüz); küçük hâl ilk sorudan sonra (PM kararı 2): tek satır bant, 44 px yüz, ad ve yer.
 * Mekân çizimleri taslak `parca.js` SAHNE'den (özgün, sade). Saf sunum.
 */
import type { JSX } from "preact";
import { karakterBul, type YuzHal } from "./secim.ts";
import { KarakterYuzu } from "./karakter.tsx";

const CIZIM: Record<string, JSX.Element> = {
  praxis: <><rect x="300" y="22" width="88" height="64" rx="8" opacity=".9" style="fill:var(--card)"/><path d="M300 54h88M344 22v64" stroke-width="3" opacity=".35" style="stroke:var(--ton)"/> <rect x="150" y="100" width="230" height="14" rx="4" opacity=".55" style="fill:var(--ton)"/><rect x="170" y="114" width="10" height="40" opacity=".4" style="fill:var(--ton)"/><rect x="350" y="114" width="10" height="40" opacity=".4" style="fill:var(--ton)"/> <rect x="292" y="80" width="40" height="20" rx="5" style="fill:var(--ton)"/><path d="M298 80c0-10 28-10 28 0" stroke-width="6" fill="none" stroke-linecap="round" style="stroke:var(--ton)"/> <rect x="200" y="74" width="54" height="26" rx="3" style="fill:var(--card)"/><path d="M208 82h30M208 90h20" stroke-width="3" opacity=".5" stroke-linecap="round" style="stroke:var(--ton)"/> <path d="M362 100c-4-14 0-30 10-34-2 12 0 24-4 34z" fill="#2F9E6B" opacity=".8"/></>,
  baeckerei: <><path d="M262 20h128v26c-10 8-22 8-32 0-10 8-22 8-32 0-10 8-22 8-32 0-10 8-22 8-32 0z" opacity=".5" style="fill:var(--ton)"/> <rect x="140" y="96" width="250" height="60" rx="6" opacity=".45" style="fill:var(--ton)"/><rect x="140" y="92" width="250" height="10" rx="4" opacity=".75" style="fill:var(--ton)"/> <g fill="#C98234" stroke="#6B3A10" stroke-width="2.5"><ellipse cx="200" cy="82" rx="20" ry="10"/><ellipse cx="246" cy="82" rx="20" ry="10"/><path d="M290 84c-10-20 16-24 18-8 2-16 28-12 18 8z"/></g> <path d="M197 76l6 10M243 76l6 10" stroke="#6B3A10" stroke-width="2"/></>,
  haus: <><rect x="250" y="16" width="80" height="140" rx="6" opacity=".9" style="fill:var(--card)"/><rect x="262" y="28" width="56" height="52" rx="4" opacity=".25" style="fill:var(--ton)"/><circle cx="318" cy="94" r="4" style="fill:var(--ton)"/> <rect x="150" y="60" width="70" height="56" rx="6" opacity=".35" style="fill:var(--ton)"/><path d="M160 74h50M160 86h50M160 98h50" stroke-width="4" style="stroke:var(--card)"/><rect x="345" y="50" width="34" height="26" rx="4" opacity=".5" style="fill:var(--ton)"/><path d="M352 60h20M352 67h12" stroke-width="3" style="stroke:var(--card)"/></>,
  buero: <><rect x="160" y="18" width="200" height="70" rx="10" opacity=".85" style="fill:var(--card)"/><path d="M180 62l30-22 26 16 30-28 32 20 34-10" stroke-width="4" fill="none" stroke-linecap="round" opacity=".6" style="stroke:var(--ton)"/> <rect x="150" y="104" width="240" height="12" rx="4" opacity=".55" style="fill:var(--ton)"/><rect x="230" y="74" width="70" height="30" rx="4" style="fill:var(--ton)"/><circle cx="340" cy="94" r="10" stroke-width="4" style="fill:var(--card);stroke:var(--ton)"/></>,
  kafe: <><circle cx="300" cy="44" r="26" opacity=".85" style="fill:var(--card)"/><path d="M300 30v14l9 6" stroke-width="4" stroke-linecap="round" fill="none" style="stroke:var(--ton)"/> <rect x="160" y="104" width="220" height="12" rx="4" opacity=".55" style="fill:var(--ton)"/><path d="M210 80h36v12a12 12 0 0 1-12 12h-12a12 12 0 0 1-12-12z" stroke-width="4" style="fill:var(--card);stroke:var(--ton)"/><path d="M220 64c-4 6 4 8 0 14M234 64c-4 6 4 8 0 14" stroke-width="3" fill="none" opacity=".6" style="stroke:var(--ton)"/></>,
};
/** K-6b2: mekânın çizimi tek başına (partner sahne bandı); `--ton` ve `--card` belirteçleriyle boyanır */
export function MekanCizimi({ mekan, sinif }: { mekan?: string; sinif?: string }) {
  // bant yükseldikçe çizim yakın plan olur ve tabana oturur (tezgâh görünür kalır)
  return <svg class={sinif} viewBox="0 0 398 150" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">{mekan && mekan in CIZIM ? CIZIM[mekan] : null}</svg>;
}
export const MEKANLAR = { praxis: "Muayenehane", baeckerei: "Fırın", haus: "Ev", buero: "İş yeri", kafe: "Kafe" } as const;
export type Mekan = keyof typeof MEKANLAR;

export function SahneBandi({ kim, mekan, ad, yer, kucuk = false, hal = "normal", hafta }: {
  kim?: string | null; mekan?: Mekan; hal?: YuzHal; hafta?: number;
  /** görünen ad (yoksa karakterin kısa adı) ve yer satırı (yoksa mekânın adı) */
  ad?: string; yer?: string;
  /** ilk sorudan sonra true */
  kucuk?: boolean;
}) {
  const gorunenAd = ad ?? karakterBul(kim)?.ad ?? "";
  const yerAd = yer ?? (mekan ? MEKANLAR[mekan] : "");
  const yazi = (gorunenAd || yerAd) && <div class="ds-sahne-yazi"><b>{gorunenAd}</b>{yerAd && <span>{yerAd}</span>}</div>;
  if (kucuk) {
    return (
      <div class="ds ds-sahne-bant" data-test="sahne" data-kucuk="1" data-hafta={hafta}>
        <KarakterYuzu kim={kim} hal={hal} boy={44} susle={!!gorunenAd} ad={gorunenAd || undefined} />
        {yazi}
      </div>
    );
  }
  return (
    <div class="ds ds-sahne-resim" data-test="sahne" data-kucuk="0" data-hafta={hafta}>
      <svg class="ds-sahne-cizim" viewBox="0 0 398 150" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" focusable="false">{mekan ? CIZIM[mekan] : null}</svg>
      <span class="ds-sahne-kim"><KarakterYuzu kim={kim} hal={hal} boy={112} susle={!!gorunenAd} ad={gorunenAd || undefined} /></span>
      {yazi}
    </div>
  );
}
