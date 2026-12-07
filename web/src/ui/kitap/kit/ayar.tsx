/**
 * K-14c: Ayarlar ekranının kit parçaları (hedef 14, `Ayarlar.dc.html`). Öbek başlığı, yuvarlak öbek kartı, satır (ad + alt satır + sağda
 * değer ya da ok), bölümlü seçim (seçili dilim mavi ve kabartmalı), anahtar (iOS gibi), pay çubuğu. Her dokunulan öğe ≥ 44 px.
 */
import type { ComponentChildren } from "preact";
import { Simge } from "../../tasarim/simge.tsx";

/** Ekranın başı: geri (44 px yumuşak kare) + başlık (24 px, 900) */
export function AyarBasligi({ baslik, geri }: { baslik: string; geri: string }) {
  return <div class="kit kit-ayar-bas">
    <a class="kit-kapat" href={geri} aria-label="Geri" data-test="geri"><Simge ad="geri" boy={22} /></a>
    <h1 class="kit-ayar-h1">{baslik}</h1>
  </div>;
}

/** Bir öbek: küçük soluk başlık ve altında yuvarlak kart; satırlar arasına ayraç kendiliğinden girer */
export function AyarGrubu({ baslik, test, children }: { baslik: string; test?: string; children: ComponentChildren }) {
  return <section class="kit kit-ayar-grup" data-test={test} aria-label={baslik}>
    <h2 class="kit-ayar-h2">{baslik}</h2>
    <div class="kit-ayar-kart">{children}</div>
  </section>;
}

export type AltTon = "soluk" | "uyari" | "iyi";
/**
 * Satır: solda ad (16 px, 900) ve isteğe bağlı alt satır; sağda değer/denetim. `href` ya da `onClick` verilirse bütün satır dokunulur
 * ve sağda ok çıkar.
 */
export function AyarSatiri({ ad, alt, altTon = "soluk", deger, sag, href, onClick, test, ust, solUst }: {
  ad: string; alt?: ComponentChildren; altTon?: AltTon; deger?: ComponentChildren; sag?: ComponentChildren; href?: string; onClick?: () => void; test?: string;
  /** satırın altında tam genişlikte duran parça (bölümlü seçim, çubuk) */
  ust?: ComponentChildren;
  /** sol bloğun üstüne binen görünmez denetim (ör. saat seçimi: bütün sol blok dokunulur) */
  solUst?: ComponentChildren;
}) {
  const ic = <>
    <span class="kit-ayar-sol">
      <span class="kit-ayar-ad">{ad}</span>
      {alt && <span class={`kit-ayar-alt ${altTon}`} data-test={test ? `${test}-alt` : undefined}>{alt}</span>}
      {solUst}
    </span>
    {deger !== undefined && <span class="kit-ayar-deger" data-test={test ? `${test}-deger` : undefined}>{deger}</span>}
    {(href || onClick) && <Simge ad="ileri" boy={16} class="kit-ayar-ok" />}
  </>;
  const satir = href
    ? <a class="kit-ayar-satir dokun" href={href} data-test={test}>{ic}</a>
    : onClick ? <button type="button" class="kit-ayar-satir dokun" data-test={test} onClick={onClick}>{ic}</button>
      : <div class="kit-ayar-satir" data-test={test}>{ic}{sag}</div>;
  return ust ? <div class="kit-ayar-blok">{satir}{ust}</div> : satir;
}

/** Bölümlü seçim (radyo grubu): seçili dilim mavi, altında koyu kenar. `genis` → dilimler eşit ve tam genişlik */
export function Bolumlu<T extends string | number>({ etiket, secenekler, secili, onSec, genis = false, test }: {
  etiket: string; secenekler: readonly { deger: T; ad: string }[]; secili: T | undefined; onSec: (d: T) => void; genis?: boolean; test?: string;
}) {
  return <div class={`kit kit-ayar-bolumlu${genis ? " genis" : ""}`} role="radiogroup" aria-label={etiket} data-test={test}>
    {secenekler.map((s) => <button type="button" role="radio" aria-checked={s.deger === secili} key={String(s.deger)} data-deger={String(s.deger)}
      class={`kit-ayar-dilim${s.deger === secili ? " secili" : ""}`}
      // yerine oturma hareketi yalnız öğrencinin dokunduğu dilimde (açılışta değil): işaret çizimin dışında, öğede kalır
      onClick={(e) => { if (s.deger !== secili) { (e.currentTarget as HTMLElement).dataset.dokunuldu = "1"; onSec(s.deger); } }}>{s.ad}</button>)}
  </div>;
}

/** Anahtar (56 × 34; dokunma alanı 44 px yüksekliğe tamamlanır) */
export function Anahtar({ acik, etiket, onDegis, test }: { acik: boolean; etiket: string; onDegis: (a: boolean) => void; test?: string }) {
  return <button type="button" role="switch" aria-checked={acik} aria-label={etiket} class={`kit kit-ayar-anahtar${acik ? " acik" : ""}`} data-test={test}
    onClick={() => onDegis(!acik)}><span class="kit-ayar-topuz" /></button>;
}

/** Yüzde çubuğu (10 px); `az` → turuncu */
export function PayCubugu({ yuzde, etiket, az = false }: { yuzde: number; etiket: string; az?: boolean }) {
  const y = Math.max(0, Math.min(100, Math.round(yuzde)));
  return <div class={`kit-ayar-cubuk${az ? " az" : ""}`} role="img" aria-label={etiket}><div class="kit-ayar-cubuk-dolu" style={{ width: `${y}%` }} /></div>;
}
