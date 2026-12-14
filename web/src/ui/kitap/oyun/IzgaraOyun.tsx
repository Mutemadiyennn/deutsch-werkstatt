/**
 * K-8c1: kelime ızgarası (kelime avı, harf yılanı, harf tablosu, çapraz bulmaca). Adımın kelimeleri adım kimliğiyle tohumlanan
 * sabit ızgarada saklıdır (aynı adım her açılışta aynı). Öğrenci kelimenin üstünden parmağını sürükler ya da ilk ve son harfe
 * dokunur (iki dokunuş yolu); bulunan kelime ızgarada ve listede yeşile döner, Türkçesi görünür ve seslenir.
 * - `bosluk` kipi: sıradaki öğenin cümlesi üstte, öğrenci o cümlenin kelimesini arar; bulunca cevap gövdenin cevabı olarak gider.
 * - `av` kipi (yaz gövdesi, `[oyun: kelime avı]`): örnek metnin kelimeleri; hepsi bulununca (ya da "Yazmaya geç") yazma açılır.
 * 7 sütundan geniş ızgara iki sayfadır (hücre ≥ 44 px); sayfalar arası kaydırma yok, alt şeritte "1/2". Izgaranın üstünde
 * sayfa kaymaz (`touch-action: none`). Yapay zekâ çağrısı yok; çevrimdışı tam çalışır.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { bulmacaCevabi, bulmacaIpucu, izgaraKur, izgaraSecim, type Yerlesim } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { speak } from "../../../services/speech.ts";
import { AnaEylem, BoslukCumle, BoslukYeri, Cip, IkincilDugme } from "../kit/parcalar.tsx";
import { OyunSeridi } from "../kit/oyun.tsx";
import { Alt, Sahne } from "../govdeler.tsx";

type G = Extract<Govde, { tur: "bosluk" }>;
type H = [number, number];
const E2E = import.meta.env.MODE === "e2e";
/** dokunma hedefi: hücrenin en küçük kenarı */
const HUCRE_EN_AZ = 44;

/** Yerleşimin hücreleri ("s,t" anahtarları) */
const hucreler = (y: Yerlesim): string[] => [...y.kelime].map((_, i) => (y.yon === "yatay" ? `${y.satir},${y.sutun + i}` : `${y.satir + i},${y.sutun}`));
/** İki hücre arasındaki düz çizginin hücreleri (düz değilse yalnız ilki) */
function cizgi(a: H, b: H): string[] {
  if (a[0] !== b[0] && a[1] !== b[1]) return [`${a[0]},${a[1]}`];
  const n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  const ds = Math.sign(b[0] - a[0]), dt = Math.sign(b[1] - a[1]);
  return Array.from({ length: n + 1 }, (_, i) => `${a[0] + ds * i},${a[1] + dt * i}`);
}

export function IzgaraOyun({ kip, kelimeler, yazim, anlamlar, tohum, kilit = false, hukum = null, g, oge = 0, onCevap, onBitti }: {
  kip: "bosluk" | "av";
  /** ızgaradaki biçim (büyük harf) ve ekranda yazılışı (artikelli), öğe sırasıyla */ kelimeler: readonly string[]; yazim: readonly string[];
  /** paketin sözlüğünden Türkçesi (yoksa null) */ anlamlar: readonly (string | null)[];
  tohum: string; kilit?: boolean; hukum?: Hukum | null;
  /** bosluk kipi: gövde, sıradaki öğe ve cevap */ g?: G; oge?: number; onCevap?: (c: Cevap) => void;
  /** av kipi: yazmaya geç */ onBitti?: () => void;
}) {
  const iz = useMemo(() => izgaraKur(kelimeler, tohum), [kelimeler, tohum]);
  const [avBulunan, setAvBulunan] = useState<number[]>([]);
  const [sayfa, setSayfa] = useState(0);
  const [capa, setCapa] = useState<H | null>(null);
  const [surukle, setSurukle] = useState<{ bas: H; son: H; kaydi: boolean } | null>(null);
  const [isik, setIsik] = useState<{ h: string[]; tur: "yanlis" | "baska" } | null>(null);
  const [ipucuHucre, setIpucuHucre] = useState<string | null>(null);
  const [hamle, setHamle] = useState(0);
  const [ipucu, setIpucu] = useState(0);
  const [son, setSon] = useState<number | null>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const surukledi = useRef(false);
  const alan = useRef<HTMLDivElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const kapaliRef = useRef(false), olculdu = useRef(false);
  /** ekrana sığan satır sayısı (hücre ≥ 44 px); sığmayan ızgara satır sayfalarına da bölünür. Ölçüm yoksa bütün satırlar. */
  const [satirSigar, setSatirSigar] = useState(99);
  useLayoutEffect(() => {
    const el = alan.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    // Tahta kilitliyken (sonuç çekmecesi açık ya da av bitti) yeniden ölçülmez: çekmece alanı daraltınca tahta yeniden
    // sayfalanıp bulunan kelime başka sayfaya düşüyordu. Kilitliyken sayfa aynı kalır; tahtanın altı çekmecenin arkasında kalır.
    const olc = () => { if (kapaliRef.current && olculdu.current) return; const h = el.clientHeight; if (h > 0) { olculdu.current = true; setSatirSigar(Math.max(4, Math.floor(h / HUCRE_EN_AZ))); } };
    olc();
    // ölçüm bir sonraki karede yazılır (gözlemcinin içinde düzen değişmez: "ResizeObserver loop" uyarısı olmaz)
    let kare = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(kare); kare = requestAnimationFrame(olc); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(kare); };
  }, []);
  // Bulunan kelimeler tek satırlık şeritte durur (yüksekliği sabit): liste uzadıkça tahta küçülmez, sayfa yapısı oyunun ortasında
  // değişmez. Yeni bulunan kelime şeritte görünür yere kayar (yalnız şerit kayar, sayfa kaymaz).
  useEffect(() => {
    const l = liste.current, y = l?.querySelector<HTMLElement>(".kit-izg-yeni");
    if (l && y) l.scrollLeft = Math.max(0, y.offsetLeft - (l.clientWidth - y.offsetWidth) / 2);
  }, [son]);
  if (!iz) return null;

  const bosluk = kip === "bosluk";
  const hedef = bosluk ? oge : null;
  const dogru = kilit && hukum?.dogru === true;
  const bulunan = bosluk ? Array.from({ length: oge + (kilit ? 1 : 0) }, (_, i) => i) : avBulunan;
  const yer = (i: number) => iz.kelimeler.find((y) => y.kelime === kelimeler[i])!;
  const yesil = new Set(bulunan.flatMap((i) => hucreler(yer(i))));
  // sayfa = sütun bandı × satır bandı (satır sırasıyla); bantlar eşit bölünür (12 satır, 7 sığıyorsa 6 + 6)
  const satirBant = Math.ceil(iz.boy / Math.min(iz.boy, satirSigar)), R = Math.ceil(iz.boy / satirBant);
  const sutunBant = Math.ceil(iz.boy / iz.sayfa);
  const sayfaSay = satirBant * sutunBant;
  const sayfasi = (s: number, t: number) => Math.floor(s / R) * sutunBant + Math.floor(t / iz.sayfa);
  const s0 = Math.floor(sayfa / sutunBant) * R, s1 = Math.min(iz.boy, s0 + R);
  const t0 = (sayfa % sutunBant) * iz.sayfa, t1 = Math.min(iz.boy, t0 + iz.sayfa);
  const hepsi = !bosluk && avBulunan.length === kelimeler.length;

  const dene = (a: H, b: H) => {
    const y = izgaraSecim(iz, a, b);
    setHamle((n) => n + 1); setIpucuHucre(null);
    const i = y ? kelimeler.indexOf(y.kelime) : -1;
    if (i < 0) { haptic("error"); setIsik({ h: cizgi(a, b), tur: "yanlis" }); setTimeout(() => setIsik(null), 420); return; }
    if (bulunan.includes(i)) { haptic("selection"); return; }
    if (bosluk && i !== hedef) {
      // ızgarada başka bir kelime: doğru yer, ama bu cümlenin kelimesi değil (kehribar ışık, ceza yok)
      haptic("selection"); setIsik({ h: hucreler(y!), tur: "baska" }); setTimeout(() => setIsik(null), 700); return;
    }
    haptic("success"); setSon(i); void speak(yazim[i]!, "de");
    if (bosluk) onCevap?.({ tur: "bosluk", metin: bulmacaCevabi(g!.ogeler[oge]!.kabul) });
    else setAvBulunan((x) => [...x, i]);
  };
  const hucreAl = (el: Element | null): H | null => {
    const h = el?.closest<HTMLElement>("[data-s]");
    return h && kutu.current?.contains(h) ? [Number(h.dataset.s), Number(h.dataset.t)] : null;
  };
  const kapali = kilit || hepsi;
  kapaliRef.current = kapali;
  const bas = (e: PointerEvent) => {
    if (kapali) return;
    const h = hucreAl(e.target as Element);
    if (!h) return;
    setSurukle({ bas: h, son: h, kaydi: false });
  };
  const kay = (e: PointerEvent) => {
    if (!surukle) return;
    const h = hucreAl(document.elementFromPoint(e.clientX, e.clientY));
    if (!h || (h[0] === surukle.son[0] && h[1] === surukle.son[1])) return;
    // yalnız düz çizgi: satır ya da sütun (çapraz seçim yok)
    if (h[0] !== surukle.bas[0] && h[1] !== surukle.bas[1]) return;
    setSurukle({ ...surukle, son: h, kaydi: true });
  };
  const birak = () => {
    const s = surukle; setSurukle(null);
    if (s?.kaydi && (s.bas[0] !== s.son[0] || s.bas[1] !== s.son[1])) { surukledi.current = true; setCapa(null); dene(s.bas, s.son); }
  };
  // dokunuş yolu (sürüklemesiz): ilk harfe dokun, sonra son harfe
  const dokun = (e: MouseEvent) => {
    if (surukledi.current) { surukledi.current = false; return; }
    if (kapali) return;
    const h = hucreAl(e.target as Element);
    if (!h) return;
    if (!capa) { haptic("selection"); setCapa(h); return; }
    if (capa[0] === h[0] && capa[1] === h[1]) { setCapa(null); return; }
    setCapa(null); dene(capa, h);
  };
  const ipucuVer = () => {
    if (kapali) return;
    const i = bosluk ? hedef! : kelimeler.findIndex((_, k) => !avBulunan.includes(k));
    if (i < 0) return;
    const y = yer(i);
    setIpucu((n) => n + 1); haptic("selection");
    setIpucuHucre(`${y.satir},${y.sutun}`); setSayfa(sayfasi(y.satir, y.sutun));
  };
  const secim = new Set(surukle ? cizgi(surukle.bas, surukle.son) : capa ? [`${capa[0]},${capa[1]}`] : []);
  const isikSet = new Set(isik?.h ?? []);

  const o = bosluk ? g!.ogeler[oge]! : null;
  const cevap = o ? bulmacaCevabi(o.kabul) : "";
  const bag = o ? bulmacaIpucu(o, cevap) : null;
  const harfSay = hedef !== null ? kelimeler[hedef]!.length : 0;
  return <>
    <Sahne kendi test="oyun-tahta">
      <div class="kit-oyun" data-test="oyun-izgara" data-kip={kip} data-boy={iz.boy} data-sayfa={`${Math.min(sayfa, sayfaSay - 1) + 1}/${sayfaSay}`}
        data-bulunan={bulunan.length} data-bitti={kilit || hepsi ? "1" : "0"}
        {...(E2E ? { "data-yer": JSON.stringify(kelimeler.map((k) => { const y = yer(kelimeler.indexOf(k)); return [y.satir, y.sutun, y.yon, k.length]; })), "data-sayfa-sutun": iz.sayfa, "data-sayfa-satir": R, "data-sutun-bant": sutunBant } : {})}>
        <OyunSeridi toplam={kelimeler.length} cozulen={bulunan.length} hamle={hamle} ipucu={ipucu} />
        <div class={`kit-oyun-tahta kit-izg-tahta${dogru || hepsi ? " dogru" : ""}`}>
          {/* K-101 md. 5: avın görevi adımın tek yönergesidir (üstte, `avYonergesi`); tahtada yalnız bitiş durumu */}
          {!bosluk && hepsi && <p class="kit-izg-ara" role="status" data-test="izgara-gorev">Hepsini buldun. Şimdi yazma sırası.</p>}
          {bosluk && <p class="kt-de kit-oyun-ipucu" lang="de" data-test="oyun-ipucu">
            {bag?.sonra || bag?.once ? <BoslukCumle once={bag.once} sonra={bag.sonra}><BoslukYeri metin={kilit ? cevap.replace(/[.!?]$/u, "") : null} durum={dogru ? "dogru" : "bos"} /></BoslukCumle>
              : <span class="kit-izg-ara">{anlamlar[oge] ?? `${harfSay} harf`}</span>}
          </p>}
          <div ref={alan} class="kit-izg-alan">
          <div ref={kutu} class="kit-izg" lang="de" role="grid" aria-label="Harf tablosu" data-test="izgara"
            style={{ gridTemplateColumns: `repeat(${t1 - t0}, minmax(44px, 1fr))`, gridTemplateRows: `repeat(${s1 - s0}, minmax(44px, 1fr))`, maxHeight: `${(s1 - s0) * 64}px` }}
            onPointerDown={bas} onPointerMove={kay} onPointerUp={birak} onPointerCancel={() => setSurukle(null)} onClick={dokun}>
            {iz.hucre.slice(s0, s1).flatMap((satir, ks) => satir.slice(t0, t1).map((harf, k) => {
              const s = s0 + ks;
              const t = t0 + k, a = `${s},${t}`;
              const c = isikSet.has(a) ? ` ${isik!.tur}` : secim.has(a) ? " secim" : yesil.has(a) ? " bulundu" : ipucuHucre === a ? " ipucu" : "";
              return <div key={a} class={`kit-izg-hucre${c}`} role="gridcell" data-s={s} data-t={t} data-test="izgara-hucre">{harf}</div>;
            }))}
          </div>
          </div>
          {/* tarif: sayfa çubuğu tahtanın alt şeridinde ("1/2"); sayfalar düğmeyle değişir, kaydırma yok */}
          {sayfaSay > 1 && <div class="kit-izg-sayfa" data-test="izgara-sayfa">
            <button type="button" class="kit kit-izg-ok" aria-label="Önceki sayfa" disabled={sayfa === 0} onClick={() => { haptic("selection"); setSayfa(Math.min(sayfa, sayfaSay - 1) - 1); }} data-test="izgara-onceki">‹</button>
            <b data-test="izgara-sayfa-no">{Math.min(sayfa, sayfaSay - 1) + 1}/{sayfaSay}</b>
            <button type="button" class="kit kit-izg-ok" aria-label="Sonraki sayfa" disabled={sayfa >= sayfaSay - 1} onClick={() => { haptic("selection"); setSayfa(Math.min(sayfa, sayfaSay - 1) + 1); }} data-test="izgara-sonraki">›</button>
          </div>}
        </div>
        <div ref={liste} class="kit-oyun-cozulen kit-izg-liste" data-test="izgara-liste" aria-live="polite">
          {/* bosluk kipinde yalnız bulunanlar (sıradaki kelimenin yeri cümledeki boşluk); av kipinde arananlar harf sayısıyla */}
          {kelimeler.map((_, i) => bulunan.includes(i)
            ? <Cip key={i} metin={yazim[i]!} tur="dogru" de ek={anlamlar[i]} test="izgara-bulunan" kanca={son === i ? "kit-izg-yeni" : ""} />
            : !bosluk && <Cip key={i} metin={`${kelimeler[i]!.length} harf`} tur="soluk" test="izgara-aranan" />)}
        </div>
      </div>
    </Sahne>
    {!kilit && (hepsi
      ? <Alt test="oyun-alt"><AnaEylem metin="Yazmaya geç" onClick={() => onBitti?.()} test="izgara-yaz" /></Alt>
      : <Alt test="oyun-alt">
        <div class="kit-oyun-kumanda">
          <IkincilDugme metin="İpucu" simge="ampul" onClick={ipucuVer} test="oyun-ipucu-ver" />
          {bosluk
            ? <IkincilDugme metin="Seçimi sil" simge="geri" onClick={() => { setCapa(null); haptic("selection"); }} test="oyun-geri-al" />
            : <IkincilDugme metin="Yazmaya geç" simge="ileri" onClick={() => onBitti?.()} test="izgara-yaz" />}
        </div>
      </Alt>)}
  </>;
}

/** Yaz gövdesinin kelime avı ön ısınması: önce ızgara, sonra adımın kendi yazma alanı (bulunan kelimeler yazmada çip olarak kalmaz; yazma bugünkü gibi) */
/** K-101 md. 5: kelime avı sürerken adımın tek yönergesi (kitabın yazma görevi av bitince yönergeye döner) */
export const avYonergesi = (n: number) => `Tabloda saklı ${n} kelimeyi bul.`;
/**
 * Av sürerken üstteki yönerge avınkidir: adımın Türkçe yönergesinin başındaki `[biçim: …]`, `[oyun: …]` notları korunur; kitabın
 * Almanca yönergesi (yazma görevi) av bitince gelir (yoksa A2'de üstte yazma görevi, tahtada av: iki görev).
 */
export const avAdimi = <A extends { yonerge_tr: string; yonerge_de?: string }>(a: A, n: number): A =>
  ({ ...a, yonerge_de: undefined, yonerge_tr: `${/^(?:\s*\[[^\]]*\])*\s*/.exec(a.yonerge_tr)?.[0] ?? ""}${avYonergesi(n)}` });
export function KelimeAviYaz({ av, yaz, bitti: disBitti, onEvre }: { av: (bitti: () => void) => preact.JSX.Element; yaz: () => preact.JSX.Element;
  /** denetimli kullanım: av bitti mi (çağıran üstteki yönergeyi buna göre seçer) */ bitti?: boolean;
  /** av bitti (yazma açıldı) */ onEvre?: () => void }) {
  const [icBitti, setBitti] = useState(false);
  return (disBitti ?? icBitti) ? yaz() : av(() => { setBitti(true); onEvre?.(); });
}
