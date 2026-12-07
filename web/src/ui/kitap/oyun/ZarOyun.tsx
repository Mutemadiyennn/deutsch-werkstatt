/**
 * K-8b md. 4: zar oyunu (gövde `esle`; not zar ya da çark). Gövdenin çiftleri görev havuzudur (en çok 8). Sıra öğrencide:
 * "Zar at" (600 ms dönme; "hareketi azalt"ta dönmeden sonuç), gelen sayı kalan görevlerden birini seçer, öğrenci sol öğeye
 * uyan karşılığı seçer; doğruysa zarın sayısı kadar puan. Sonra karşı oyuncu Brezi kendi zarını atar ve hazır cevabını söyler
 * (yapay zekâ çağrısı yok). Havuz bitince puan tablosu ve cevap gövdenin cevabı olarak (`esle`) gider.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { zarAtis, zarGorevSec, zarHavuzu } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { speak } from "../../../services/speech.ts";
import { hareketAzalt } from "../../../services/efekt.ts";
import { Brezi } from "../../tasarim/index.ts";
import { AnaEylem, Secenek, Secenekler } from "../kit/parcalar.tsx";
import { OyunKutlama } from "../kit/oyun.tsx";
import { Alt, Sahne } from "../govdeler.tsx";

type G = Extract<Govde, { tur: "esle" }>;
type Evre = "atis" | "donuyor" | "gorev" | "sonuc" | "rakip" | "bitti";
const DONME_MS = 600, BEKLE_MS = 1100;

export function ZarOyun({ g, tohum, kilit, hukum, onCevap }: { g: G; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void }) {
  const havuz = useMemo(() => zarHavuzu(g, tohum), [g, tohum]);
  const [kalan, setKalan] = useState<number[]>(() => (havuz ?? []).map((_, i) => i));
  const [atis, setAtis] = useState(0);
  const [evre, setEvre] = useState<Evre>("atis");
  const [zar, setZar] = useState<number | null>(null);
  const [gorev, setGorev] = useState<number | null>(null);
  const [secilen, setSecilen] = useState<number | null>(null);
  const [puan, setPuan] = useState({ sen: 0, brezi: 0 });
  const [cevaplar, setCevaplar] = useState<Map<number, number>>(new Map());
  const [rakip, setRakip] = useState<{ zar: number; gorev: number } | null>(null);
  const zaman = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => zaman.current.forEach(clearTimeout), []);
  const sonra = (ms: number, f: () => void) => { zaman.current.push(setTimeout(f, hareketAzalt() ? Math.min(ms, 300) : ms)); };
  if (!havuz) return null;

  const bitir = (c: Map<number, number>) => {
    setEvre("bitti");
    // öğrencinin seçtikleri kendi cevabıdır; Brezi'nin aldığı görevler hazır cevabıyla
    const ciftler = g.ciftler.map(([l, r]) => { const i = havuz.findIndex((x) => x.sol === l && x.dogru === r); return [l, i >= 0 && c.has(i) ? c.get(i)! : r] as [number, number]; });
    onCevap({ tur: "esle", ciftler });
  };
  const zarAt = () => {
    if (evre !== "atis" || kilit) return;
    haptic("selection");
    const n = zarAtis(tohum, atis); setAtis(atis + 1); setZar(n); setEvre("donuyor");
    sonra(DONME_MS, () => { setGorev(zarGorevSec(kalan, n)); setSecilen(null); setEvre("gorev"); });
  };
  const sec = (s: number) => {
    if (evre !== "gorev" || gorev === null) return;
    const gv = havuz[gorev]!, dogru = s === gv.dogru;
    haptic(dogru ? "success" : "error");
    if (dogru) { setPuan((p) => ({ ...p, sen: p.sen + zar! })); void speak(g.sol[gv.sol]!, "de"); }
    const c = new Map(cevaplar); c.set(gorev, s); setCevaplar(c);
    const k = kalan.filter((x) => x !== gorev); setKalan(k); setSecilen(s); setEvre("sonuc");
    sonra(BEKLE_MS, () => {
      if (!k.length) return bitir(c);
      // karşı oyuncu: Brezi kendi zarını atar, gelen görevi hazır cevabıyla alır
      const bz = zarAtis(`${tohum}:brezi`, atis), bg = zarGorevSec(k, bz);
      setRakip({ zar: bz, gorev: bg }); setEvre("rakip");
      sonra(BEKLE_MS + DONME_MS, () => {
        setPuan((p) => ({ ...p, brezi: p.brezi + bz }));
        const k2 = k.filter((x) => x !== bg); setKalan(k2); setRakip(null);
        if (!k2.length) return bitir(c);
        setGorev(null); setZar(null); setEvre("atis");
      });
    });
  };

  const gv = gorev !== null ? havuz[gorev]! : null;
  const sira = evre === "rakip" ? "brezi" : "sen";
  const breziPoz = evre === "bitti" || kilit ? (puan.sen >= puan.brezi ? "sevinen" : "cesaretVeren") : evre === "rakip" ? "isaretEden" : evre === "sonuc" && secilen !== null && gv && secilen === gv.dogru ? "sevinen" : "bekleyen";
  const rg = rakip ? havuz[rakip.gorev]! : null;
  return <>
    <Sahne kendi test="oyun-tahta">
      <div class="kit-oyun" data-test="oyun-zar" data-evre={kilit ? "bitti" : evre} data-kalan={kalan.length}>
        <div class="kit-oyun-skor" data-test="oyun-skor">
          <div class={sira === "sen" && !kilit ? "sira" : ""} data-test="oyun-skor-sen">Sen<b>{puan.sen}</b></div>
          <div class={sira === "brezi" && !kilit ? "sira" : ""} data-test="oyun-rakip"><Brezi poz={breziPoz} boy={40} />Brezi<b>{puan.brezi}</b></div>
        </div>
        <div class={`kit-oyun-tahta${kilit && hukum?.dogru ? " dogru" : ""}`}>
          {evre === "rakip" && rg ? <>
            <span class="kit-oyun-zar rakip donuyor" data-test="oyun-zar-rakip" aria-label={`Brezi ${rakip!.zar} attı`}>{rakip!.zar}</span>
            <p class="kt-de kit-oyun-gorev" lang="de">{g.sol[rg.sol]}</p>
            <p class="kt-de orta kit-oyun-gorev" lang="de" data-test="oyun-rakip-cevap">{g.sag[rg.dogru]}</p>
          </> : evre === "gorev" || evre === "sonuc" ? <>
            <span class="kit-oyun-zar" aria-label={`${zar} attın`} data-test="oyun-zar-sayi">{zar}</span>
            <p class="kt-de kit-oyun-gorev" lang="de" data-test="oyun-gorev">{gv && g.sol[gv.sol]}</p>
          </> : evre === "bitti" || kilit ? <>
            {/* K-8c1: zar sonu kutlama anı; Brezi sonuca tepki verir (kazandıysan sevinir, kaybettiysen bir dahaki tura çağırır) */}
            <OyunKutlama baslik={puan.sen > puan.brezi ? "Kazandın!" : puan.sen === puan.brezi ? "Berabere!" : "Brezi kazandı."} skor={`${puan.sen} – ${puan.brezi}`} sevindi={puan.sen >= puan.brezi}>
              <Brezi poz={breziPoz} boy={112} />
            </OyunKutlama>
          </> : <>
            <button type="button" class={`kit-oyun-zar${evre === "donuyor" ? " donuyor" : ""}`} data-test="oyun-zar-at" aria-label="Zar at" onClick={zarAt}>{zar ?? "?"}</button>
            <p class="kit-oyun-sayac">{kalan.length} görev kaldı</p>
          </>}
        </div>
      </div>
    </Sahne>
    {!kilit && evre === "atis" && <Alt test="oyun-alt"><AnaEylem metin="Zar at" onClick={zarAt} test="oyun-zar-dugme" /></Alt>}
    {!kilit && (evre === "gorev" || evre === "sonuc") && gv && <Alt test="oyun-alt">
      <Secenekler etiket="Uyan cevabı seç" test="oyun-secenekler">
        {gv.secenek.map((s) => {
          const durum = evre === "sonuc" ? (s === gv.dogru ? "dogru" : s === secilen ? "yanlis" : "normal") : "normal";
          return <Secenek key={s} metin={g.sag[s]!} durum={durum} kapali={evre === "sonuc"} veri={{ "data-secenek": s }} onClick={() => sec(s)} />;
        })}
      </Secenekler>
    </Alt>}
  </>;
}
