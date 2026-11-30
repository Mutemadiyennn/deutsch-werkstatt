/**
 * Harita ailesi parçaları (Aşama A1; PM-198, hedef TARGET4 G5 + G6-2): gün kartı, yol yerleşimi (düğüm, çizgi, etiket, balon),
 * yol boyunca karakter, Brezi, hafta kartı. Saf sunum: veri ve bağlantılar çağırandan (screens/Yol.tsx, screens/Today.tsx).
 */
import "./harita.css";
import type { ComponentChildren, JSX } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Brezi, KarakterYuzu, Simge, type SimgeAd } from "./tasarim/index.ts";
import { KAYMA, SATIR, sahneYeri, type GorselDurum } from "../core/harita.ts";

export type YolGorsel = GorselDurum | "sandik" | "sandik-acik" | "sandik-gelmemis";

/** Düğümün içi: tür simgesi (altında yıldız), tik rozeti, ilerleme halkası */
export function DugumIci({ gorsel, simge, oran = 0 }: { gorsel: YolGorsel; simge: SimgeAd; oran?: number }) {
  const c = 2 * Math.PI * 44;
  return <>
    <Simge ad={gorsel === "altin" ? "yildiz" : simge} boy={gorsel === "altin" ? 32 : 30} />
    {(gorsel === "tamam" || gorsel === "altin") && <span class="hr-tik" aria-hidden="true"><Simge ad="tik" boy={19} /></span>}
    {(gorsel === "etkin" || gorsel === "yarim") && (
      <svg class="hr-halka" viewBox="0 0 94 88" preserveAspectRatio="none" aria-hidden="true">
        <ellipse class="iz" cx="47" cy="44" rx="44" ry="41" fill="none" stroke-width="6" />
        {oran > 0 && <ellipse class="dolu" cx="47" cy="44" rx="44" ry="41" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray={`${c * Math.min(1, oran)} ${c}`} transform="rotate(-90 47 44)" />}
      </svg>)}
  </>;
}

/** Yolun bir satırı: düğüm öğesi (bağlantı/düğme/görüntü, çağıran kurar), etiket, balon; `li` öznitelikleri (sözleşme) */
export interface YolSatiri {
  anahtar: string; gorsel: YolGorsel;
  dugum: JSX.Element;
  ad: string; alt?: string; /** alt satır Almanca kelimeler (biten parçanın ilk kelimeleri) */ altDe?: boolean;
  balon?: { metin: string; ac?: boolean };
  li?: Record<string, string | undefined>;
}
/** yan sahne: günün konuşan karakteri (PM-191 eki md. 3) */
export interface YanSahne { kim: string; soz?: string; nesne?: SimgeAd }

const UST = 60;
const BALON_EK = 40;

/**
 * Yol yerleşimi (G5-1/2): satırlar zikzakta (`KAYMA`), arkada çizgi (tamamlanan kısım dolu ton, kalan gri kesik), Brezi etkin
 * satırın boş yanında, karakter sahnesi düğümlerin aynı yanda kaldığı iki satırın öbür yanında. `kayma`: ilk satırın döngüdeki yeri.
 */
export function HaritaYolu({ satirlar, brezi, sahne, baslangic = 0, test }: { satirlar: YolSatiri[]; brezi?: { soz: string; acik: boolean } | null; sahne?: YanSahne | null; baslangic?: number; test?: string }) {
  const kok = useRef<HTMLOListElement>(null);
  const [w, setW] = useState(398);
  useLayoutEffect(() => {
    const el = kok.current; if (!el) return;
    const olc = () => setW(el.clientWidth || 398);
    olc();
    if (typeof ResizeObserver === "undefined") return;
    const r = new ResizeObserver(olc); r.observe(el); return () => r.disconnect();
  }, []);
  const kay = satirlar.map((_, i) => KAYMA[(i + baslangic) % KAYMA.length]!);
  // balonlu satırın üstünde ek boşluk: "Başla"/"Devam et" balonu üstteki etiketi örtmez (hedef G5-1: 142 px)
  const ust: number[] = [];
  satirlar.forEach((s, i) => ust.push(i === 0 ? UST : ust[i - 1]! + SATIR + (s.balon ? BALON_EK : 0)));
  const yuk = (ust[ust.length - 1] ?? 0) + SATIR;
  const x = (i: number) => w / 2 + kay[i]!;
  const y = (i: number) => ust[i]! + 33;
  const bitti = (g: YolGorsel) => g === "tamam" || g === "altin" || g === "sandik-acik";
  let yol = "";
  const cizgiler: JSX.Element[] = [];
  for (let i = 0; i + 1 < satirlar.length; i++) {
    const a = satirlar[i]!, b = satirlar[i + 1]!, my = (y(i) + y(i + 1)) / 2;
    const dolu = bitti(a.gorsel) && b.gorsel !== "gelmemis" && b.gorsel !== "sandik-gelmemis";
    const d = `M${x(i)} ${y(i)}C${x(i)} ${my + 20} ${x(i + 1)} ${my + 10} ${x(i + 1)} ${y(i + 1)}`;
    yol += d;
    cizgiler.push(<path d={d} fill="none" stroke={dolu ? "var(--ton)" : "var(--gri)"} stroke-width={dolu ? 8 : 6} stroke-linecap="round" stroke-dasharray={dolu ? undefined : "2 14"} />);
  }
  const bSatir = satirlar.findIndex((s) => s.gorsel === "etkin" || s.gorsel === "yarim");
  const sYer = sahne ? sahneYeri(kay, bSatir >= 0 && brezi ? bSatir : null) : null;
  let breziEl: JSX.Element | null = null;
  if (brezi && bSatir >= 0) {
    const k = kay[bSatir]!, sag = k < 0;
    const alan = sag ? w / 2 - k - 44 : w / 2 + k - 44;
    // dar ekranda (390) Brezi küçülür: söz balonu en çok iki satır kalır (TS-4 Y6)
    const boy = alan < 200 ? 56 : 72, soz = Math.max(100, Math.min(150, alan - boy - 4));
    const st: Record<string, string> = { top: `${ust[bSatir]! - 4}px` };
    if (sag) st.left = `${w / 2 + k + 42}px`; else st.right = `${w - (w / 2 + k - 42)}px`;
    breziEl = (
      <div class={`hr-brezi ${sag ? "sag" : "sol"}`} style={st} data-test="harita-brezi" data-yan={sag ? "sag" : "sol"}>
        {brezi.acik && <Brezi poz="isaretEden" yon={sag ? "sol" : "sag"} boy={boy} />}
        <div class="hr-brezi-soz" style={{ maxWidth: `${soz}px` }} data-test="brezi-soz"><p>{brezi.soz}</p></div>
      </div>);
  }
  return (
    <ol class="hr-yol" ref={kok} style={{ height: `${yuk}px` }} data-test={test} data-yol={yol ? "1" : "0"}>
      <svg class="hr-cizgi" width={w} height={yuk} aria-hidden="true">{cizgiler}</svg>
      {sYer && sahne && (
        <li class={`hr-sahne ${sYer.yan}`} aria-hidden="true" data-test="yan-sahne" data-kim={sahne.kim}
          style={{ top: `${(ust[sYer.satir]! + ust[sYer.satir + 1]!) / 2 - 33}px`, ...(sYer.yan === "sol" ? { left: "4px" } : { right: "4px" }) }}>
          <KarakterYuzu kim={sahne.kim} boy={96} hal="gulumsuyor" susle />
          {sahne.nesne && <span class="hr-sahne-nesne"><Simge ad={sahne.nesne} boy={26} /></span>}
          {sahne.soz && <p class="hr-sahne-soz" lang="de">{sahne.soz}</p>}
        </li>)}
      {breziEl && <li style={{ display: "contents" }}>{breziEl}</li>}
      {satirlar.map((s, i) => (
        <li key={s.anahtar} class={`hr-yer ${s.gorsel}`} style={{ top: `${ust[i]}px`, left: `calc(50% + ${kay[i]}px)` }} data-gorsel={s.gorsel} {...(s.li ?? {})}>
          {s.balon && <span class={`hr-balon${s.balon.ac ? " ac" : ""}`} aria-hidden="true">{s.balon.metin}</span>}
          {s.dugum}
          <span class="hr-etiket"><b>{s.ad}</b>{s.alt && <span {...(s.altDe ? { lang: "de" } : {})}>{s.alt}</span>}</span>
        </li>))}
    </ol>
  );
}

/** Gün kartı (G5-1): hafta · gün, haftanın Almanca adı, konu · süre, görevler satırı, Rehber. Yapışkan (G5-2). */
export function GunKarti({ hafta, gun, bas, alt, gorev, rehber, cipler, altinSerit, yapiskan = true, test }: {
  hafta: number; gun: number;
  /** başlık: `de` ise haftanın Almanca adı (`lang="de"`); null: dünya verisi yüklenmedi, aynı yükseklikte yer tutucu (inceleme #355 P2-9) */
  bas: { metin: string; de: boolean } | null; alt?: string;
  gorev?: ComponentChildren; rehber?: { href: string; etiket: string; test: string }; cipler?: ComponentChildren; altinSerit?: boolean; yapiskan?: boolean; test?: string }) {
  const kart = (
    <section class={`hr-gun-kart${altinSerit ? " altin-serit" : ""}`} data-test={test}>
      <div class="hr-gk-metin">
        <p class="hr-gk-ust">{hafta}. hafta · {gun}. gün</p>
        {bas ? <h2 class="hr-gk-bas" {...(bas.de ? { lang: "de" } : {})}>{bas.metin}</h2> : <p class="hr-gk-bas hr-gk-yer" aria-hidden="true" data-test="gun-karti-yer">{"\u00a0"}</p>}
        {alt && <p class="hr-gk-alt">{alt}</p>}
        {gorev}
        {cipler && <div class="hr-gk-cipler">{cipler}</div>}
      </div>
      {rehber && <a class="hr-rehber" href={rehber.href} data-test={rehber.test} aria-label={rehber.etiket}><Simge ad="rehber" boy={24} /></a>}
    </section>);
  return yapiskan ? <div class="hr-gun-kap">{kart}</div> : kart;
}

/** Hafta kartının 7 gün hapı */
export type HapDurum = "t" | "a" | "s" | "e" | "g";
export interface Hap { gun: number; no: number; durum: HapDurum; href?: string; etiket: string; test?: string; secili?: boolean; onSec?: () => void }
export function GunHaplari({ haplar }: { haplar: Hap[] }) {
  // inceleme #355 P2-2: liste öğesi sarmalayıcıda; bağlantı bağlantı, gün haritasını açıp kapatan hap `button` + `aria-expanded`
  return (
    <div class="hr-haplar" role="list">
      {haplar.map((h) => h.onSec
        ? <span role="listitem" class="hr-hap-kap"><button type="button" class={`hr-hap ${h.durum}`} aria-label={h.etiket} aria-expanded={h.secili ? "true" : "false"} data-test={h.test} data-durum={h.durum}
            onClick={() => h.onSec!()}>{h.no}</button></span>
        : h.href
        ? <span role="listitem" class="hr-hap-kap"><a class={`hr-hap ${h.durum}`} href={h.href} aria-label={h.etiket} aria-current={h.secili ? "true" : undefined} data-test={h.test} data-durum={h.durum}>{h.no}</a></span>
        : <span role="listitem" class={`hr-hap ${h.durum}`} aria-label={h.etiket} data-test={h.test} data-durum={h.durum}>{h.no}</span>)}
    </div>
  );
}
