/**
 * K-6c3: tekrar ailesinin kit parçaları (Kelime Bahçesi, ısınma sonu, ileride Ben'deki ölçü). Önek `kit-tekrar-`.
 * Üç sayı sırası (renkli kutular) ve altı basamaklı merdiven (kelimenin hangi basamakta olduğu).
 */
import type { ComponentChildren } from "preact";

export type TekrarRenk = "mavi" | "mor" | "turuncu" | "altin";

/** Üç sayının sırası (eşit sütunlar) */
export function TekrarSayilari({ children, test }: { children: ComponentChildren; test?: string }) {
  return <div class="kit-tekrar-sayilar" data-test={test}>{children}</div>;
}
/** Tek sayı kutusu: büyük sayı, altında kısa ad */
export function TekrarSayi({ deger, ad, renk, test }: { deger: string | number; ad: string; renk: TekrarRenk; test?: string }) {
  return <div class={`kit-tekrar-sayi ${renk}`} data-test={test}><b>{deger}</b><span>{ad}</span></div>;
}
/** Altı basamaklı merdiven: dolu basamaklar yeşil */
export function TekrarMerdiven({ basamak, sinif }: { basamak: number; /** ekranın kendi seçicisi (test ve yerleşim) */ sinif?: string }) {
  return <span class={`kit-tekrar-merdiven${sinif ? ` ${sinif}` : ""}`} role="img" aria-label={`Altı basamağın ${basamak}. basamağında`} data-basamak={basamak}>
    {[1, 2, 3, 4, 5, 6].map((n) => <i key={n} class={n <= basamak ? "dolu" : ""} />)}</span>;
}
