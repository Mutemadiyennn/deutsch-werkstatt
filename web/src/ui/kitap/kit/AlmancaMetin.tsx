/**
 * Almanca metin (K-13 md. 2; HEDEF kural 9): punto ezbere verilmez. Kabın genişliği ölçülür (ResizeObserver), `almancaBoyut`
 * en büyük uygun basamağı seçer; `lang="de"`, `text-wrap: balance`, `hyphens: auto` tarayıcıda kırılımı tamamlar.
 * Türkçesi (`tr`) isteğe bağlı, soluk ve küçük; `trGizli` girdi adımında cevaptan önce Türkçeyi saklar (yer kaplamaz).
 */
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { almancaBoyut, metinGenisligi, tuvalOlcer, type AlmancaBaglam, type Olcer } from "./almancaBoyut.ts";

/** ölçülemeyen ortamda (test, ilk çizim) 390 px ekranda kahraman kartının iç genişliği */
export const VARSAYILAN_GENISLIK = 314;

export function AlmancaMetin({ metin, baglam = "kahraman", tr, trGizli = false, genislik, test, sinif = "" }: {
  metin: string; baglam?: AlmancaBaglam; tr?: string | null; trGizli?: boolean;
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
    const ro = new ResizeObserver(al);
    ro.observe(el);
    return () => ro.disconnect();
  }, [genislik]);
  const b = almancaBoyut(metin, olcu, baglam, olcer);
  return (
    <div ref={ref} class={`kit-de-kap kit-de-${baglam}${sinif ? ` ${sinif}` : ""}`} data-test={test} data-px={b.px} data-satir={b.satirlar.length}
      data-uyari={b.uyari ?? undefined} data-kirilim={b.satirlar.join(" | ")}>
      <p class="kit-de" lang="de" style={{ fontSize: `${b.px}px`, lineHeight: b.satirYuk }}>{metin}</p>
      {tr && !trGizli && <p class="kit-tr">{tr}</p>}
    </div>
  );
}
