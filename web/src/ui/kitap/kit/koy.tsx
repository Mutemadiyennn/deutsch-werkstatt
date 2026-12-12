/**
 * K-14b Köy parçaları (hedef 10 Köy, 11 Mekân): mekân kartı, Raute yıldızları, konuşma satırı, geniş kısayol satırı, mekân başı.
 * Saf sunum; stil `kit.css`'te yalnız `kit-koy-*`. Mekân rengi veriden (`koy.json` `renk`) gelir; yazı/zemin kontrastı veride ölçülü.
 */
import type { ComponentChildren } from "preact";
import { Simge, type SimgeAd } from "../../tasarim/simge.tsx";
import { MekanCizimi, MEKANLAR } from "../../tasarim/sahne.tsx";
import { Yuz } from "./sahne.tsx";
import "./kit.css";

/** mekân → simge (hedef 10'daki çizgi simgeler) */
export const KOY_SIMGE: Record<string, SimgeAd> = { kurs: "kitap", arbeit: "canta", kafe: "fincan", amt: "bina", wohnung: "koy", baeckerei: "ekmek", markt: "sandik", bahnhof: "tren", praxis: "kalp", pazar: "balon" };
const simgeOf = (id: string): SimgeAd => KOY_SIMGE[id] ?? "balon";
type Renk = { yazi: string; zemin: string };
const renkStil = (r: Renk) => ({ "--koy-yazi": r.yazi, "--koy-zemin": r.zemin }) as Record<string, string>;

/** Üç Raute yıldız (dolu: kazanılan) */
export function RauteYildiz({ n, boy = "orta" }: { n: number; boy?: "orta" | "buyuk" }) {
  return <span class={`kit-koy-yildiz ${boy}`} role="img" aria-label={`${n} yıldız`} data-test="yildiz" data-yildiz={n}>
    {[0, 1, 2].map((i) => <i key={i} class={i < n ? "dolu" : undefined} aria-hidden="true" />)}
  </span>;
}

export type KoyKartHal = "acik" | "yeni" | "kilitli";
/** Köy ızgarasında mekân: renkli bant + simge, Almanca ad, alt satır (yeni: yeşil; kilitli: neyle açılacağı) */
export function KoyMekanKarti({ id, ad, alt, hal, renk, href, onKilitli }: { id: string; ad: string; alt: string; hal: KoyKartHal; renk: Renk; href: string; onKilitli?: () => void }) {
  const ic = <>
    <span class="kit-koy-bant" aria-hidden="true"><Simge ad={hal === "kilitli" ? "kilit" : simgeOf(id)} boy={40} /></span>
    <span class="kit-koy-kart-yazi"><b lang="de">{ad}</b><span>{alt}</span></span>
  </>;
  // kilitli kart dokununca neyle açılacağını söyler; söyleyecek işlev verilmediyse düğme değildir (basılıp hiçbir şey olmayan düğme yok, K-84)
  if (hal === "kilitli") return onKilitli
    ? <button type="button" class="kit kit-koy-kart kilitli" data-test="koy-mekan" data-mekan={id} data-hal={hal} onClick={onKilitli}>{ic}</button>
    : <div class="kit kit-koy-kart kilitli" data-test="koy-mekan" data-mekan={id} data-hal={hal}>{ic}</div>;
  return <a class={`kit kit-koy-kart ${hal}`} style={renkStil(renk)} href={href} data-test="koy-mekan" data-mekan={id} data-hal={hal}>{ic}</a>;
}

/** Geniş satır (Bahçe kısayolu, Marktplatz): simge dairesi, başlık, alt satır, sağda rozet ya da ok */
export function KoySatir({ simge, baslik, alt, href, rozet, tur = "notr", test }: { simge: SimgeAd; baslik: ComponentChildren; alt: string; href: string; rozet?: number; tur?: "notr" | "bahce" | "pazar"; test?: string }) {
  // Bahçe kısayolu eski Köy'deki dükkânla aynı kancayı taşır (`data-mekan="bahce"`): ısınma testi ve bağlantılar ikisinde de aynı yerden bulur
  return <a class={`kit kit-koy-satir ${tur}`} href={href} data-test={test} data-mekan={tur === "bahce" ? "bahce" : undefined}>
    <span class="kit-koy-satir-simge" aria-hidden="true"><Simge ad={simge} boy={22} /></span>
    <span class="kit-koy-satir-yazi"><b>{baslik}</b><span>{alt}</span></span>
    {rozet ? <span class="kit-koy-rozet" data-test="koy-rozet">{rozet}</span> : <Simge ad="ileri" boy={18} class="kit-koy-ok" />}
  </a>;
}

/** Mekânda konuşma satırı: simge kutusu, Türkçe ad, tur ve durum, sağda üç yıldız */
export function KoyKonusmaSatiri({ id, mekan, ad, alt, yildiz, arama, yeni, href }: { id: string; mekan: string; ad: string; alt: string; yildiz: number; arama: boolean; yeni: boolean; href: string }) {
  return <a class={`kit kit-koy-konusma${yeni ? " yeni" : ""}`} href={href} data-test="koy-konusma" data-konusma={id}>
    <span class="kit-koy-konusma-simge" aria-hidden="true"><Simge ad={arama ? "telefon" : simgeOf(mekan)} boy={20} /></span>
    <span class="kit-koy-konusma-yazi"><b>{ad}</b><span>{alt}</span></span>
    <RauteYildiz n={yildiz} />
  </a>;
}

/** Mekân ekranının başı: sahne çizimi (yoksa mekân renginde bant ve büyük simge), geri düğmesi, Almanca ad, açılış satırı, yüzler */
export function KoyMekanBasi({ id, sahne, ad, alt, renk, yuzler, geri }: { id: string; sahne?: string | null; ad: string; alt: string; renk: Renk; yuzler: readonly string[]; geri: string }) {
  const cizim = sahne && sahne in MEKANLAR;
  return <header class="kit-koy-bas" style={renkStil(renk)} data-test="mekan-bas" data-mekan={id}>
    <div class={`kit-koy-sahne${cizim ? " cizim" : ""}`} aria-hidden="true">
      {cizim ? <MekanCizimi mekan={sahne!} sinif="kit-koy-cizim" /> : <Simge ad={simgeOf(id)} boy={72} />}
    </div>
    <a class="kit-koy-geri" href={geri} aria-label="Köy'e dön" data-test="mekan-geri"><Simge ad="geri" boy={22} /></a>
    <div class="kit-koy-bas-yazi">
      <div><h1 lang="de">{ad}</h1><p>{alt}</p></div>
      <div class="kit-koy-yuzler">{yuzler.slice(0, 3).map((k) => <Yuz key={k} kim={k} boy={44} />)}</div>
    </div>
  </header>;
}
