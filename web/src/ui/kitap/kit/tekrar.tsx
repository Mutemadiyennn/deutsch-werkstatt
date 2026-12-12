/**
 * K-6c3: tekrar ailesinin kit parçaları (Kelime Bahçesi, ısınma sonu, ileride Ben'deki ölçü). Önek `kit-tekrar-`.
 * Üç sayı sırası (renkli kutular) ve altı basamaklı merdiven (kelimenin hangi basamakta olduğu).
 * K-6c4: yedi günlük kalıcı kelime çizgisi (Ben) ve dersin içerik çipi (Bugün kartı: "Harf oyunu", "3 dinleme", "Konuşma").
 */
import { Simge, type SimgeAd } from "../../tasarim/simge.tsx";
import type { ComponentChildren } from "preact";

export type TekrarRenk = "mavi" | "mor" | "turuncu" | "altin";

/** Üç sayının sırası (eşit sütunlar) */
export function TekrarSayilari({ children, test }: { children: ComponentChildren; test?: string }) {
  return <div class="kit-tekrar-sayilar" data-test={test}>{children}</div>;
}
/** Tek sayı kutusu: büyük sayı, altında kısa ad */
export function TekrarSayi({ deger, ad, renk, test }: { deger: string | number; ad: string; renk: TekrarRenk; test?: string }) {
  return <div class={`kit-tekrar-sayi ${renk}`} data-test={test}><b>{deger}</b><span>{ad}</span></div>;
}
/** Altı basamaklı merdiven: dolu basamaklar yeşil */
export function TekrarMerdiven({ basamak, sinif }: { basamak: number; /** ekranın kendi seçicisi (test ve yerleşim) */ sinif?: string }) {
  return <span class={`kit-tekrar-merdiven${sinif ? ` ${sinif}` : ""}`} role="img" aria-label={`Altı basamağın ${basamak}. basamağında`} data-basamak={basamak}>
    {[1, 2, 3, 4, 5, 6].map((n) => <i key={n} class={n <= basamak ? "dolu" : ""} />)}</span>;
}

/** K-6c4: yedi günlük çizgi (eskiden yeniye; son sütun bugün, vurgulu). Üstte tek satır ne olduğu ve varsa haftanın artışı (ödül).
 */
export function TekrarCizgi({ gunler, baslik, artis, test }: { gunler: readonly { harf: string; kalici: number; bugun: boolean }[]; baslik: string; artis?: string; test?: string }) {
  // sütun boyu haftanın aralığına göre: büyük ve birbirine yakın sayılarda da artış görünsün (0 → ince çizgi, en küçük → %24, en büyük → %100)
  const d = gunler.map((g) => g.kalici), ust = Math.max(...d), alt = Math.min(...d.filter((x) => x > 0), ust);
  const boy = (k: number) => (k <= 0 ? 8 : ust === alt ? 64 : Math.round(24 + (76 * (k - alt)) / (ust - alt)));
  return <div class="kit-tekrar-cizgi-kap" data-test={test}>
    <p class="kit-tekrar-cizgi-bas"><span>{baslik}</span>{artis && <b data-test="cizgi-artis">{artis}</b>}</p>
    <div class="kit-tekrar-cizgi" role="img" aria-label={`${baslik}: ${gunler.map((g) => `${g.harf} ${g.kalici}`).join(", ")}`}>
      {gunler.map((g, i) => <span key={i} class={`kit-tekrar-cizgi-gun${g.bugun ? " bugun" : ""}`} data-kalici={g.kalici}>
        <span class="kit-tekrar-cizgi-kutu" aria-hidden="true"><i style={{ height: `${boy(g.kalici)}%` }} /></span>
        <small aria-hidden="true">{g.harf}</small></span>)}
    </div>
  </div>;
}

export type DersCipTur = "oyun" | "dinleme" | "konusma" | "yazma" | "okuma" | "alistirma";
const CIP_SIMGE: Record<DersCipTur, SimgeAd | null> = { oyun: null, dinleme: "oynat", konusma: "mik", yazma: "kalem", okuma: "kitap", alistirma: "liste" };
/** K-6c4: dersin içerik çipi (hedef 7): türün rengi ve simgesi; oyunda küçük Raute */
export function DersCipi({ tur, metin }: { tur: DersCipTur; metin: string }) {
  const s = CIP_SIMGE[tur];
  return <span class={`kit-tekrar-cip ${tur}`} data-test="ders-cip" data-tur={tur}>{s ? <Simge ad={s} boy={14} /> : <i aria-hidden="true" />}{metin}</span>;
}

/** K-6c4: tekrar ailesinin kart kabı (Ben'deki "Kelimelerin"): başlık, sağda isteğe bağlı bağlantı, altında içerik */
export function TekrarBolumu({ baslik, bag, children, test }: { baslik: string; bag?: { href: string; metin: string; test?: string }; children: ComponentChildren; test?: string }) {
  return <section class="kit-tekrar-bolum" data-test={test} aria-label={baslik}>
    <div class="kit-tekrar-bolum-bas"><b>{baslik}</b>{bag && <a href={bag.href} data-test={bag.test}>{bag.metin}<Simge ad="ileri" boy={16} /></a>}</div>
    {children}
  </section>;
}
