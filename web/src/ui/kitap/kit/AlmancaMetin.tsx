/**
 * Almanca metin (K-13 md. 2; HEDEF kural 9): punto ezbere verilmez. Kabın genişliği ölçülür (ResizeObserver), `almancaBoyut`
 * en büyük uygun basamağı seçer; `lang="de"`, `text-wrap: balance`, `hyphens: auto` tarayıcıda kırılımı tamamlar.
 * Türkçesi (`tr`) isteğe bağlı, soluk ve küçük; `trGizli` girdi adımında cevaptan önce Türkçeyi saklar (yer kaplamaz).
 */
import { createContext, type ComponentChildren } from "preact";
import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { almancaBoyut, metinGenisligi, tuvalOlcer, type AlmancaBaglam, type Olcer } from "./almancaBoyut.ts";

type Grup = { bildir: (id: number, px: number | null) => void; px: number | null };
const BoyGrubu = createContext<Grup | null>(null);
let sayac = 0;

/**
 * Yan yana duran Almanca örnekler (kural kartı, ders örnekleri) aynı boyda: her `AlmancaMetin` kendi en büyük basamağını bildirir,
 * grup en küçüğünü üst sınır yapar (bir örnek 30, öteki 26 px durmaz). Sınır altında da yetim ve taşma kuralları geçerli.
 */
export function AyniBoy({ children }: { children: ComponentChildren }) {
  const [boylar, setBoylar] = useState<Record<number, number>>({});
  const bildir = useCallback((id: number, px: number | null) => setBoylar((o) => {
    if (px === null) { if (!(id in o)) return o; const { [id]: _, ...k } = o; return k; }
    return o[id] === px ? o : { ...o, [id]: px };
  }), []);
  const degerler = Object.values(boylar);
  const px = degerler.length ? Math.min(...degerler) : null;
  const grup = useMemo(() => ({ bildir, px }), [bildir, px]);
  return <BoyGrubu.Provider value={grup}>{children}</BoyGrubu.Provider>;
}

/** ölçülemeyen ortamda (test, ilk çizim) 390 px ekranda kahraman kartının iç genişliği */
export const VARSAYILAN_GENISLIK = 314;

export function AlmancaMetin({ metin, baglam = "kahraman", tr, trGizli = false, genislik, test, sinif = "", parcalar }: {
  metin: string; baglam?: AlmancaBaglam; tr?: string | null; trGizli?: boolean;
  /** vurgulu çizim (hedef 16: ek ve zamir); birleşince `metin`in kendisi olmalı, değilse düz metin çizilir. Ölçü `metin`le. */
  parcalar?: readonly { t: string; tur?: "ek" | "zamir" }[];
  /** ölçüm yerine sabit genişlik (katalog, test) */
  genislik?: number; test?: string; sinif?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [olcu, setOlcu] = useState<number>(genislik ?? VARSAYILAN_GENISLIK);
  const [olcer, setOlcer] = useState<Olcer>(() => metinGenisligi);
  useLayoutEffect(() => {
    const p = ref.current?.querySelector(".kit-de");
    if (!p || typeof getComputedStyle === "undefined") return;
    const st = getComputedStyle(p);
    setOlcer(() => tuvalOlcer(st.fontFamily, Number(st.fontWeight) || 900, parseFloat(st.letterSpacing) || 0));
  }, []);
  useLayoutEffect(() => {
    if (genislik !== undefined) { setOlcu(genislik); return; }
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const al = () => { const w = el.clientWidth; if (w > 0) setOlcu(w); };
    al();
    // K-130: balonda kabın eni yazının boyuna bağlı; gözlemcinin içinde boy değişince düzen aynı karede yeniden değişir ve WebKit
    // "ResizeObserver loop" sayfa hatası verir (gerçek rafla prova ve konuş adımı). Ölçüm sonraki kareye, kare başına tek ölçüm.
    let kare = 0;
    const ro = new ResizeObserver(() => { if (!kare) kare = requestAnimationFrame(() => { kare = 0; al(); }); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(kare); };
  }, [genislik]);
  const grup = useContext(BoyGrubu);
  const kimlik = useRef(0);
  if (!kimlik.current) kimlik.current = ++sayac;
  const kendi = almancaBoyut(metin, olcu, baglam, olcer);
  useLayoutEffect(() => { grup?.bildir(kimlik.current, kendi.px); }, [grup?.bildir, kendi.px]);
  useLayoutEffect(() => () => grup?.bildir(kimlik.current, null), [grup?.bildir]);
  const b = grup?.px && grup.px < kendi.px ? almancaBoyut(metin, olcu, baglam, olcer, grup.px) : kendi;
  return (
    <div ref={ref} class={`kit-de-kap kit-de-${baglam}${sinif ? ` ${sinif}` : ""}`} data-test={test} data-px={b.px} data-satir={b.satirlar.length}
      data-uyari={b.uyari ?? undefined} data-kirilim={b.satirlar.join(" | ")}>
      <p class="kit-de" lang="de" style={{ fontSize: `${b.px}px`, lineHeight: b.satirYuk }}>
        {parcalar && parcalar.some((p) => p.tur) && parcalar.map((p) => p.t).join("") === metin
          ? parcalar.map((p, i) => (p.tur ? <span key={i} class={`kit-vurgu-${p.tur}`} data-vurgu={p.tur}>{p.t}</span> : p.t)) : (b.metin ?? metin)}</p>
      {tr && !trGizli && <p class="kit-tr">{tr}</p>}
    </div>
  );
}
