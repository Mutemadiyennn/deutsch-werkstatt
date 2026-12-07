/**
 * K-6b "Öğretmene sor" çekmecesi (kit parçası). Brezi öğretmen olarak başta (bekliyorken düşünür, cevapta sevinir); öğrenci
 * Türkçe sorusunu yazar (en çok 200, sayaçlı) ya da üç hazır sorudan birine dokunur. Cevapta iki kısa Türkçe paragraf, altında
 * ekranın kahramanı Almanca örnek (dinlenir) ve Türkçesi. Durumlar: boş · yazıyor · bekliyor · uzun sürüyor (12 sn: Bekle,
 * Tekrar dene, Vazgeç; istek kesilmez) · cevap · hata · çevrimdışı. Ağ kapısı çağıranda (`sor`), burada yalnız görünüm ve sıra.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { AltCekmece } from "../../tasarim/parcalar.tsx";
import { Brezi } from "../../tasarim/brezi.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { AnaEylem, Cip, IkincilDugme } from "./parcalar.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { HAZIR_SORULAR, SORU_EN_COK } from "../../../core/kitapYardim.ts";
import type { SorSonuc } from "../yz.ts";

export const UZUN_SURUYOR_MS = 12_000;
export type SorHal = "bos" | "yaziyor" | "bekliyor" | "uzun" | "cevap" | "hata" | "cevrimdisi";
export const sorHali = (soru: string, sonuc: SorSonuc | "bekliyor" | "uzun" | null): SorHal =>
  sonuc === "bekliyor" ? "bekliyor" : sonuc === "uzun" ? "uzun"
    : sonuc?.durum === "tamam" ? "cevap" : sonuc?.durum === "cevrimdisi" ? "cevrimdisi" : sonuc?.durum === "hata" || sonuc?.durum === "tanimsiz" ? "hata"
    : soru.trim() ? "yaziyor" : "bos";

export function OgretmeneSor({ sor, onKapat, dinle, cevrimici = true, baslangic, yerinde = false, bekleMs = UZUN_SURUYOR_MS }: {
  sor: (soru: string) => Promise<SorSonuc>; onKapat: () => void;
  /** Almanca örneği seslendirir */ dinle?: (de: string) => void;
  /** çevrimdışıyken çekmece soru almaz; tek satır ve "Derse dön" */ cevrimici?: boolean;
  /** katalog ve tabaka: hazır durum */ baslangic?: { soru?: string; sonuc?: SorSonuc | "bekliyor" | "uzun" };
  yerinde?: boolean; bekleMs?: number;
}) {
  const [soru, setSoru] = useState(baslangic?.soru ?? "");
  const [sonuc, setSonuc] = useState<SorSonuc | "bekliyor" | "uzun" | null>(baslangic?.sonuc ?? (cevrimici ? null : { durum: "cevrimdisi" }));
  const no = useRef(0);
  const zaman = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { no.current++; if (zaman.current) clearTimeout(zaman.current); }, []);
  const gonder = (metin = soru) => {
    const s = metin.trim().slice(0, SORU_EN_COK);
    if (!s) return;
    const n = ++no.current;
    setSoru(s); setSonuc("bekliyor");
    if (zaman.current) clearTimeout(zaman.current);
    zaman.current = setTimeout(() => { if (n === no.current) setSonuc((x) => (x === "bekliyor" ? "uzun" : x)); }, bekleMs);
    // istek kesilmez: "Tekrar dene" yeni istek açar, eskisinin cevabı yalnız hâlâ son istekse ekrana gelir
    void sor(s).then((r) => { if (n === no.current) { if (zaman.current) clearTimeout(zaman.current); setSonuc(r); } },
      () => { if (n === no.current) setSonuc({ durum: "hata", ileti: "Cevap şu an gelmedi." }); });
  };
  const hal = sorHali(soru, sonuc);
  const poz = hal === "cevap" ? "sevinen" : hal === "bekliyor" || hal === "uzun" ? "dinleyen" : "bekleyen";
  const formda = hal === "bos" || hal === "yaziyor";
  return (
    <AltCekmece baslik="Öğretmene sor" onKapat={onKapat} yerinde={yerinde}>
      <div class={`kit kit-sor ${hal}`} data-test="sor-cekmece" data-hal={hal}>
        {/* öğrencinin sorusu sağda kendi balonunda; öğretmen (Brezi) solda, söylediği yanında balonda (HEDEF kural 3) */}
        {!formda && hal !== "cevrimdisi" && <p class="kit-sor-soru" data-test="sor-soru">{soru}</p>}
        <div class="kit-sor-ogretmen">
          <span class="kit-sor-brezi"><Brezi poz={poz} boy={56} /></span>
          <div class="kit-sor-balon">
            {formda && <p class="kit-sor-giris">Takıldığın yeri Türkçe sor; kısa ve örnekli anlatayım.</p>}
            {hal === "cevrimdisi" && <p class="kit-sor-giris" data-test="sor-cevrimdisi">Çevrimiçi olunca sorabilirsin.</p>}
            {(hal === "bekliyor" || hal === "uzun") && <div class="kit-sor-bekle" role="status" aria-live="polite" aria-busy="true" data-test="sor-bekliyor">
              <span class="kit-sor-noktalar" aria-hidden="true"><i /><i /><i /></span>
              <p class="kit-sor-durum" data-test={hal === "uzun" ? "sor-uzun" : undefined}>{hal === "bekliyor" ? "Düşünüyorum…" : "Biraz uzun sürüyor."}</p>
            </div>}
            {sonuc && typeof sonuc === "object" && sonuc.durum === "tamam" && <div class="kit-sor-aciklama" data-test="sor-cevap">{sonuc.paragraflar.map((p, i) => <p key={i}>{p}</p>)}</div>}
            {sonuc && typeof sonuc === "object" && (sonuc.durum === "hata" || sonuc.durum === "tanimsiz") && <p class="kit-sor-hata" role="alert" data-test="sor-hata">
              {sonuc.durum === "hata" ? sonuc.ileti : "Bu özellik şu an kullanılamıyor."}</p>}
          </div>
        </div>

        {formda && <>
          <div class="kit-sor-cipler" role="group" aria-label="Hazır sorular">
            {HAZIR_SORULAR.map((h) => <Cip key={h} metin={h} test="sor-cip" onClick={() => gonder(h)} />)}
          </div>
          <label class="kit-sor-alan">
            <span class="sr-only">Sorun</span>
            <textarea class="kit-sor-metin" data-test="sor-metin" aria-label="Sorunu yaz" rows={2} maxLength={SORU_EN_COK} value={soru} placeholder="Sorunu yaz…"
              onInput={(e) => setSoru(e.currentTarget.value.slice(0, SORU_EN_COK))} />
            <span class={`kit-sor-sayac${soru.length >= SORU_EN_COK ? " dolu" : ""}`} data-test="sor-sayac" aria-live="polite">{soru.length}/{SORU_EN_COK}</span>
          </label>
          <AnaEylem metin="Sor" hazir={!!soru.trim()} test="sor-gonder" onClick={() => gonder()} />
        </>}

        {hal === "uzun" && <div class="kit-sor-uc">
          <IkincilDugme metin="Bekle" test="sor-bekle" onClick={() => setSonuc((x) => (x === "uzun" ? "bekliyor" : x))} />
          <IkincilDugme metin="Tekrar dene" simge="yenile" test="sor-tekrar" onClick={() => gonder()} />
          <IkincilDugme metin="Vazgeç" test="sor-vazgec" onClick={() => { no.current++; setSonuc(null); }} />
        </div>}

        {sonuc && typeof sonuc === "object" && sonuc.durum === "tamam" && <div class="kit-sor-ornek" data-test="sor-ornek">
          <AlmancaMetin metin={sonuc.ornek_de} baglam="kahraman" tr={sonuc.ornek_tr} test="sor-ornek-de" />
          {dinle && <button type="button" class="kit-sor-dinle" aria-label="Örneği dinle" data-test="sor-dinle" onClick={() => dinle(sonuc.ornek_de)}><Simge ad="hoparlor" boy={24} /></button>}
        </div>}

        {!formda && hal !== "bekliyor" && hal !== "uzun" && <div class="kit-sor-eylem">
          {hal === "cevap" && <IkincilDugme metin="Başka soru" simge="soru" test="sor-yeni" onClick={() => { setSoru(""); setSonuc(null); }} />}
          {hal === "hata" && <IkincilDugme metin="Yeniden dene" simge="yenile" test="sor-yeniden" onClick={() => gonder()} />}
          <AnaEylem metin="Derse dön" test="sor-kapat" onClick={onKapat} />
        </div>}
      </div>
    </AltCekmece>
  );
}
