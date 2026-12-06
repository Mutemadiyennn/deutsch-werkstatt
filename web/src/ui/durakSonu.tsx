/**
 * Durak sonu (Aşama A1; PM-192 md. 3, PM-198 "durak sonu = haritada alt çekmece", hedef TARGET4 G6-2): arkada gün kartı ve biten
 * düğüm (tamam), önde kipli alt çekmece — Brezi sevinir, "Durak tamam!", kazanılan puan yukarı sayar, gerçek başarı varsa tek
 * çip (içerik genişliğinde), parçalı durakta durağın kendi parçaları nokta olarak (PM-205 md. 3: günün toplamı gösterilmez), sıradaki
 * durak, tek birincil "Devam" ve "Bugünlük yeter". Metin duvarı yok; yarım durakta çıkmaz.
 * Puan: bu durakta gerçekten yazılan puan (`dw:xp` olayları; yanlış cevap puan vermez, tekrar çalışma ikinci kez vermez).
 * "Hareketi azalt"ta sayaç ve giriş hareketi yok (değer hemen).
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { AltCekmece, Brezi, Simge } from "./tasarim/index.ts";
import { DugumIci, GunKarti } from "./harita.tsx";
import { hareketAzalt } from "../services/efekt.ts";
import { katmandanCik } from "./tasarim/katman.ts";
import { UST_USTE_SATIR } from "../core/harita.ts";
import type { SimgeAd } from "./tasarim/index.ts";

export interface DurakSonuProps {
  baslik: string;
  /** çekmece açıldığında bu durakta yazılmış puan; açıkken gelen `dw:xp` olayları eklenir (durak sonu adım puanı) */
  puan: number;
  ustUste: number;
  gun: { no: number; hafta: number; haftaAdi?: string; title_tr: string };
  /** parçalı durağın kendi parçaları (PM-205 md. 3): ad ("Kelimeler"), biten ve toplam parça; tek parçalı durakta yok */
  parcalar?: { ad: string; biten: number; toplam: number };
  /** sıradaki durak (yoksa ya da gün sonuysa günün kapanışı) */
  sonraki?: { /** haritadaki düğüm adıyla aynı kural (`durakAdi`; inceleme #355 P2-1) */ ad: string; dk: number; gunSonu: boolean };
  simge: SimgeAd;
  devam: () => void; mola: () => void;
  brezi?: boolean;
}

/** sayı sayacı (≤ 600 ms; hareketi azaltta hemen); kitap oynatıcısının bölüm ve ünite sonu da kullanır */
export function useSayac(hedef: number): number {
  const [n, setN] = useState(() => (hareketAzalt() ? hedef : 0));
  const bas = useRef<{ t: number; from: number } | null>(null);
  useEffect(() => {
    if (hareketAzalt() || typeof requestAnimationFrame === "undefined") { setN(hedef); return; }
    bas.current = { t: performance.now(), from: n };
    let id = 0;
    const adim = (t: number) => { const b = bas.current!; const p = Math.min(1, (t - b.t) / 500); setN(Math.round(b.from + (hedef - b.from) * (1 - (1 - p) ** 3))); if (p < 1) id = requestAnimationFrame(adim); };
    id = requestAnimationFrame(adim);
    return () => cancelAnimationFrame(id);
  }, [hedef]);
  return n;
}

export function DurakSonu({ baslik, puan, ustUste, gun, parcalar, sonraki, simge, devam, mola, brezi = true }: DurakSonuProps) {
  const [ek, setEk] = useState(0);
  useEffect(() => {
    const al = (e: Event) => setEk((x) => x + ((e as CustomEvent<{ n: number }>).detail?.n ?? 0));
    window.addEventListener("dw:xp", al);
    return () => window.removeEventListener("dw:xp", al);
  }, []);
  const toplam = puan + ek;
  const n = useSayac(toplam);
  return (
    <section class="ds hr-ds" data-test="halka-sonu" data-hafta={((gun.hafta - 1) % 8) + 1} data-puan={toplam}>
      {/* arkada harita: gün kartı ve biten düğüm (G6-2) */}
      <div class="hr-ds-arka" aria-hidden="true">
        <GunKarti hafta={gun.hafta} gun={((gun.no - 1) % 7) + 1} bas={gun.haftaAdi ? { metin: gun.haftaAdi, de: true } : { metin: gun.title_tr, de: false }} yapiskan={false} />
        <span class="hr-dugum tamam"><DugumIci gorsel="tamam" simge={simge} /></span>
      </div>
      <AltCekmece baslik={baslik} onKapat={devam} gizliBaslik>
        <div class="hr-ds-ust hr-ds-giris">
          {brezi && <Brezi poz="sevinen" boy={84} />}
          <div>
            <p class="hr-ds-bas" aria-hidden="true" data-test="halka-sonu-baslik">{baslik}</p>
            <p class="hr-ds-puan" data-test="halka-sonu-puan"><Simge ad="puan" boy={28} /><b aria-hidden="true">{n}</b><span aria-hidden="true">puan</span><span class="sr-only">{`${toplam} puan`}</span></p>
          </div>
        </div>
        {ustUste >= UST_USTE_SATIR && <p class="hr-ds-cip" data-test="halka-sonu-basari"><Simge ad="alev" boy={18} />{ustUste} cevap üst üste doğru</p>}
        <div>
          {parcalar && parcalar.toplam > 1 && <p class="hr-ds-ilerleme" data-test="halka-sonu-parcalar" data-biten={parcalar.biten} data-toplam={parcalar.toplam}>
            <span class="hr-ds-noktalar" aria-hidden="true">{Array.from({ length: parcalar.toplam }, (_, i) => <i class={i < parcalar.biten ? "d" : ""} />)}</span>
            <span class="sr-only">{`${parcalar.ad}: ${parcalar.toplam} parçadan ${parcalar.biten} tamam.`}</span></p>}
          {sonraki && <p class="hr-ds-sonraki" data-test="halka-sonu-sonraki">{sonraki.gunSonu ? <>Sıradaki: <b>günün kapanışı</b></> : <>Sıradaki: <b data-test="halka-sonu-sonraki-ad">{sonraki.ad}</b>, yaklaşık {Math.max(1, Math.round(sonraki.dk))} dk</>}</p>}
        </div>
        <div class="hr-ds-eylem">
          <button type="button" class="hr-birincil" data-test="halka-sonu-devam" onClick={devam}>Devam</button>
          <button type="button" class="hr-ikincil" data-test="halka-sonu-mola" onClick={() => katmandanCik(mola)}>Bugünlük yeter</button>
        </div>
      </AltCekmece>
    </section>
  );
}
