/**
 * Bölüm sonu (alt çekmece: doğru oranı, puan sayımı, "bugünün üç cümlesi" seçimi) ve ünite sonu (tam ekran kutlama:
 * büyüyen Brezi ve sandık, puan sayımı; düzeltme md. 5). Puan sayacı durak sonunun sayacıdır (`useSayac`; "hareketi
 * azalt"ta değer hemen gelir, büyüme hareketi yoktur).
 */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { TEST_ALANI_TR, ucSec, type Ozet, type TestPuani } from "../../core/kitapOyna.ts";
import { AltCekmece, KutlamaKatmani, Simge } from "../tasarim/index.ts";
import { Sandik } from "../gorev.tsx";
import { useSayac } from "../durakSonu.tsx";
import { efekt, kutlamaAcik } from "../../services/efekt.ts";
import { haptic } from "../../services/haptics.ts";
import { speak } from "../../services/speech.ts";

const sayi = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const ISIK_TR = { yesil: "iyi", sari: "biraz daha", kirmizi: "tekrar et" } as const;
/** Test sonucu: kitap puanı ve eşik; A1'de üç alan ayrı (yeşil, sarı, kırmızı); geçilemezse açıkça söylenir (K-4b md. 5) */
export function TestSonucu({ t }: { t: TestPuani }) {
  return (
    <div class="kt-test" data-test="test-sonucu" data-gecti={t.gecti ? "1" : "0"} data-puan={t.puan} data-toplam={t.toplam} data-esik={t.esik}>
      <p class="kt-test-cumle" data-test="test-cumle">{t.gecti
        ? `Testi geçtin: ${sayi(t.puan)} / ${t.toplam} puan (geçmek için ${t.esik}).`
        : `Testi bu sefer geçemedin: ${sayi(t.puan)} / ${t.toplam} puan, geçmek için ${t.esik} gerekiyor. Eksik kalan alıştırmalara dönüp yeniden dene.`}</p>
      {t.alanlar.length > 0 && <ul class="kt-test-alan" data-test="test-alanlar">
        {t.alanlar.map((a) => <li key={a.alan} data-alan={a.alan} data-isik={a.isik}><span class={`kt-isik ${a.isik}`} aria-hidden="true" /><b>{TEST_ALANI_TR[a.alan]}</b><span>{sayi(a.puan)} / {a.toplam}</span><span class="kt-not">{ISIK_TR[a.isik]}</span></li>)}
      </ul>}
    </div>
  );
}

export function BolumSonu({ baslik, o, test, cumleler, secili: ilk = [], sonraki, sonrakiMetin = "Sonraki bölüm", onBitir, onKapat, yerinde = false, not }: {
  baslik: string; o: Ozet; cumleler: string[]; secili?: string[]; /** K-5: tek satır not (yedek hatırlatması) */ not?: ComponentChildren;
  /** TEST adımı varsa kitap puanı */ test?: TestPuani | null; sonrakiMetin?: string;
  /** sıradaki bölüm varsa düğme metni */ sonraki?: string | null;
  onBitir: (uc: string[]) => void; onKapat?: () => void; yerinde?: boolean;
}) {
  const [uc, setUc] = useState<string[]>(ilk.length ? ilk : cumleler.slice(0, 3));
  const yuzde = Math.round(o.oran * 100);
  const puan = useSayac(o.puan);
  return (
    <AltCekmece baslik={`${baslik} bitti`} onKapat={onKapat} yerinde={yerinde}>
      <div class="ds kt-ozet" data-test="bolum-ozet">
        <div><b data-test="oran">%{yuzde}</b><span>ilk denemede doğru</span></div>
        <div class="puan"><b data-test="puan" data-puan={o.puan}><Simge ad="puan" boy={22} />{puan}</b><span>puan</span></div>
        {o.gecti !== undefined && <div><b>{o.gecti ? "Geçtin" : "Tekrar"}</b><span>{o.gecti ? "eşiği aştın" : "biraz daha çalış"}</span></div>}
      </div>
      {test && <TestSonucu t={test} />}
      {cumleler.length > 0 && <>
        <p class="kt-yonerge" style={{ margin: "12px 0 8px" }}>Bugünün üç cümlesini seç</p>
        <div class="kt-uc" role="group" aria-label="Bugünün üç cümlesi" data-test="uc-cumle">
          {cumleler.map((c) => <button type="button" key={c} lang="de" aria-pressed={uc.includes(c)} disabled={!uc.includes(c) && uc.length >= 3}
            onClick={() => { haptic("selection"); if (!uc.includes(c)) void speak(c, "de"); setUc(ucSec(uc, c)); }}>{uc.includes(c) && <Simge ad="tik" boy={18} />}{c}</button>)}
        </div>
      </>}
      {not}
      <div class="kt-alt" style={{ marginTop: 12 }}>
        <button type="button" class="btn primary kt-birincil" data-test="bolum-bitir" onClick={() => onBitir(uc)}>{sonraki ? sonrakiMetin : "Bitir"}</button>
      </div>
    </AltCekmece>
  );
}

/**
 * Ünite sonu: var olan kutlama katmanı; Brezi sevinir ve büyür, sandık büyüyerek gelir ve açılır, puan sayılır.
 * Kutlama efekti ve başarı titreşimi bir kez (açılışta). `yerinde`: katalog ve tabaka (hareketsiz, sandık açık).
 */
export function UniteSonu({ baslik, puan, onGec, yerinde = false }: { baslik: string; puan: number; onGec: () => void; yerinde?: boolean }) {
  const [acik, setAcik] = useState(yerinde);
  useEffect(() => { if (yerinde) return; efekt("kutlama"); haptic("success"); const t = setTimeout(() => setAcik(true), 350); return () => clearTimeout(t); }, []);
  const n = useSayac(acik ? puan : 0);
  return (
    <div class={`kt-unite${yerinde ? " yerinde" : ""}`} data-test="unite-sonu">
      <KutlamaKatmani baslik="Ünite bitti" alt={`${baslik}: bütün bölümler tamam.`} brezi={kutlamaAcik()} yerinde={yerinde} onGec={onGec}>
        <div class={`kt-sandik${acik ? " acik" : ""}`} data-test="sandik" data-durum={acik ? "acik" : "hazir"}><Sandik durum={acik ? "acik" : "hazir"} boy={152} /></div>
        <p class="kt-unite-puan" data-test="unite-puan" data-puan={puan}><Simge ad="puan" boy={32} /><b aria-hidden="true">{n}</b><span aria-hidden="true">puan</span><span class="sr-only">{`${puan} puan topladın`}</span></p>
        <button type="button" class="btn primary kt-birincil" data-test="unite-devam" onClick={onGec}>Devam</button>
      </KutlamaKatmani>
    </div>
  );
}
