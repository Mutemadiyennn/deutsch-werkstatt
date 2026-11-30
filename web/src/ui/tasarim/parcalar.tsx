/**
 * Aşama A ortak parçalar (A0; PM-198, hedef TARGET4 G1/G3/G6/G8). Hepsi saf sunum: iç durum yok, olay yalnız çağırana
 * bildirilir. Kök öğe `.ds` taşır (styles.css Aşama A belirteçleri). Eski ekranlar bunları henüz kullanmaz.
 */
import type { ComponentChildren } from "preact";
import { useRef } from "preact/hooks";
import { Simge, type SimgeAd } from "./simge.tsx";
import { KarakterYuzu } from "./karakter.tsx";
import { Brezi } from "./brezi.tsx";
import { useKatman } from "./katman.ts";
import { BALON_YER_TUTUCU, geriBildirimBasligi, mikrofonMetni, type BalonDurum, type BalonKimin, type BreziPoz, type GeriBildirimTur, type MikDurum } from "./secim.ts";

/* ---------- Konuşma balonu ---------- */
/** Karakter balonu: Almanca söz (`de`, lang="de") + Türkçesi. Öğrenci balonu: boş yer tutucu, yazılıyor (imleç), doğru, yanlış. */
export function KonusmaBalonu({ kimin = "karakter", durum = "normal", de, tr, kim, ad, ek, alt }: {
  kimin?: BalonKimin; durum?: BalonDurum; de?: string; tr?: string;
  /** karakter balonunda yüz ve ad */
  kim?: string | null; ad?: string;
  /** balonun yanında (öğrenci: küçük mikrofon gibi) */
  ek?: ComponentChildren;
  /** balonun altında (Yeniden, Yavaş, "çalıyor") */
  alt?: ComponentChildren;
}) {
  const ben = kimin === "ogrenci";
  const bos = ben && durum === "bos";
  const sinif = `ds-balon${ben ? " ben" : ""}${ben && durum !== "normal" ? ` ${durum}` : ""}`;
  const rozet = ben && (durum === "dogru" || durum === "yanlis");
  return (
    <div class={`ds ds-satir${ben ? " ben" : ""}`} data-test="balon" data-kimin={kimin} data-durum={durum} data-adli={!ben && ad ? "1" : undefined}>
      {!ben && kim !== undefined && <KarakterYuzu kim={kim} boy={40} susle={!!ad} ad={ad} />}
      <div class="ds-balon-kol">
        {!ben && ad && <p class="ds-ad">{ad}</p>}
        <div class={sinif} aria-live={ben && durum === "yaziliyor" ? "polite" : undefined}>
          {bos ? <span class="ds-yer-tutucu">{BALON_YER_TUTUCU}</span> : <>
            {de && <p class="ds-de" lang="de">{de}{ben && durum === "yaziliyor" && <i class="ds-imlec" aria-hidden="true" />}</p>}
            {tr && <p class="ds-tr">{tr}</p>}
          </>}
          {rozet && <span class={`ds-rozet ${durum}`} role="img" aria-label={durum === "dogru" ? "Doğru" : "Yanlış"}><Simge ad={durum === "dogru" ? "tik" : "kapat"} boy={16} /></span>}
        </div>
        {alt && <div class="ds-balon-alt">{alt}</div>}
      </div>
      {ek}
    </div>
  );
}

/* ---------- Mikrofon düğmesi (72 px) ---------- */
/** Nabız halkası yalnız dinlerken; "hareketi azalt" açıkken halka durağan (CSS).
 *  Erişilebilirlik (inceleme #349 P2-2): düğmenin adı yalnız eylemi söyler (`aria-label`, duruma göre değişir; `aria-pressed`
 *  yok, ikisi birlikte "…, seçili" diye okunuyordu). Görünen durum yazısı `aria-live="polite"`: dinliyor / işliyor / hata
 *  değişince ekran okuyucu duyurur. İşlerken ya da `kapali`yken `disabled` değil `aria-disabled`: odak düğmede kalır (iOS'ta
 *  kapanan düğmeden odak sayfa başına atlıyordu), dokunuş yok sayılır. */
export function MikrofonDugmesi({ durum = "bos", onBas, etiket, kapali = false }: { durum?: MikDurum; onBas?: () => void; etiket?: string; kapali?: boolean }) {
  const m = mikrofonMetni(durum);
  const pasif = kapali || m.mesgul;
  return (
    <div class="ds ds-mik-alan" data-test="mikrofon" data-durum={durum}>
      <button type="button" class={`ds-mik ${durum}`} aria-label={m.aria} aria-busy={m.mesgul || undefined} aria-disabled={pasif || undefined}
        onClick={() => { if (!pasif) onBas?.(); }}>
        {durum === "isliyor" ? <span class="ds-donen" aria-hidden="true" /> : <Simge ad={m.simge} boy={32} />}
      </button>
      <p class="ds-mik-etiket" aria-live="polite" data-test="mikrofon-durum">{etiket ?? m.etiket}</p>
    </div>
  );
}

/* ---------- Geri bildirim paneli ---------- */
export function GeriBildirimPaneli({ tur, baslik, dogrusu, neden, ek, children }: {
  tur: GeriBildirimTur;
  /** başlığın yerine (ör. doğru cevapta kısa övgü) */
  baslik?: string;
  /** doğru söyleniş (Almanca) */
  dogrusu?: ComponentChildren;
  /** tek cümle neden (Türkçe, terimsiz) */
  neden?: ComponentChildren;
  /** başlık satırının sağı (puan çipi) */
  ek?: ComponentChildren;
  /** eylem yuvaları (Tekrar söyle, Devam) */
  children?: ComponentChildren;
}) {
  const g = geriBildirimBasligi(tur);
  return (
    <section class={`ds ds-gb ${g.sinif}`} role={g.rol} data-test="geri-bildirim" data-tur={tur}>
      <div class="ds-gb-ust"><span class="ds-gb-simge" aria-hidden="true"><Simge ad={g.simge} boy={20} /></span><h2>{baslik ?? g.baslik}</h2>{ek && <span class="ds-gb-ek">{ek}</span>}</div>
      {dogrusu && <div><p class="ds-gb-etiket">Doğrusu</p><p class="ds-dogrusu" lang="de">{dogrusu}</p></div>}
      {neden && <p class="ds-neden">{neden}</p>}
      {children && <div class="ds-eylem">{children}</div>}
    </section>
  );
}

/* ---------- Alt çekmece ---------- */
/** Haritada durak sonu, altın seviye (PM-198 G6). Örtüye dokunmak, Kapat, Esc ya da tarayıcının geri hareketi çekmeceyi
 *  kapatır (onKapat). Kipli hâlde (`yerinde` değilken) açılınca odak çekmecenin ilk düğmesine geçer, Tab içeride döner,
 *  kapanınca odak açan öğeye döner (`useKatman`). Ad başlıktan (`aria-labelledby`). Katalogdaki `yerinde` örnek kipli değildir. */
let kimlikSayac = 0;
export function AltCekmece({ baslik, onKapat, children, yerinde = false, gizliBaslik = false }: { baslik: string; onKapat?: () => void; children?: ComponentChildren; yerinde?: boolean;
  /** A1 durak sonu (G6-2): başlık görünür içerikte (çocuklarda) çizilir; burada yalnız erişilebilir ad, Kapat düğmesi yok (Esc/örtü/geri yine onKapat) */
  gizliBaslik?: boolean }) {
  const kok = useKatman<HTMLDivElement>(!yerinde, onKapat);
  const id = useRef(`ds-cekmece-${++kimlikSayac}`).current;
  return (
    <div class={`ds ds-cekmece-kok${yerinde ? " yerinde" : ""}`} data-test="alt-cekmece">
      <div class="ds-cekmece-ort" aria-hidden="true" onClick={onKapat} />
      <div class="ds-cekmece" role="dialog" aria-modal={yerinde ? undefined : "true"} aria-labelledby={id} tabIndex={-1} ref={kok}>
        <span class="ds-tutamak" aria-hidden="true" />
        {gizliBaslik ? <h2 id={id} class="sr-only">{baslik}</h2>
          : <div class="ds-cekmece-bas"><h2 id={id}>{baslik}</h2>{onKapat && <button type="button" class="ds-ikon-dugme" aria-label="Kapat" onClick={onKapat}><Simge ad="kapat" boy={22} /></button>}</div>}
        {children}
      </div>
    </div>
  );
}

/* ---------- Kutlama katmanı ---------- */
/** Kısa (≤ 600 ms giriş) ve atlanabilir: süsün (Brezi, başlık, alt yazı) üstüne dokunmak alttaki geçiş düğmesine düşer ve
 *  onGec'i çağırır; `children` eylem yuvasıdır ve tıklanır (inceleme #349 P2-1). Esc ve geri de geçer; kipli hâlde odak
 *  katmana taşınır, kapanınca döner. Tam ekran yalnız bölünmüş konunun son parçasında ve sandıkta (PM-198). Süre çağıranda;
 *  bu bileşen zamanlayıcı kurmaz. */
export function KutlamaKatmani({ baslik, alt, poz = "sevinen", onGec, brezi = true, yerinde = false, children }: {
  baslik: string; alt?: string; poz?: BreziPoz; onGec?: () => void;
  /** Ayarlar → Kutlamalar → "Brezi görünsün" */
  brezi?: boolean; yerinde?: boolean;
  /** eylem düğmeleri (tıklanır) */
  children?: ComponentChildren;
}) {
  const kok = useKatman<HTMLDivElement>(!yerinde, onGec);
  return (
    <div class={`ds ds-kutlama${yerinde ? " yerinde" : ""}`} data-test="kutlama" role="dialog" aria-modal={yerinde ? undefined : "true"} aria-label={baslik} tabIndex={-1} ref={kok}>
      {/* eylem yuvası varsa geçiş katmanı düğme değil (ekran okuyucu ve klavye eylem düğmelerini ve Esc'i kullanır; iki düğme üst üste binmez) */}
      {children
        ? <div class="ds-kutlama-gec" aria-hidden="true" onClick={onGec} />
        : <button type="button" class="ds-kutlama-gec" aria-label={`${baslik}. Devam etmek için dokun.`} onClick={onGec} />}
      <div class="ds-kutlama-ic">
        {brezi && <Brezi poz={poz} boy={150} />}
        <h2>{baslik}</h2>
        {alt && <p>{alt}</p>}
        {children && <div class="ds-kutlama-eylem" data-test="kutlama-eylem">{children}</div>}
      </div>
    </div>
  );
}

/* ---------- İpucu kartı ---------- */
export function IpucuKarti({ children, simge = "ampul" }: { children: ComponentChildren; simge?: SimgeAd }) {
  return <div class="ds ds-ipucu" data-test="ipucu"><Simge ad={simge} boy={20} /><p>{children}</p></div>;
}

/* ---------- Boş durum kartı ---------- */
/** Brezi işaret eder (ayardan kapalıysa yalnız metin); başlık + tek açıklama + isteğe bağlı eylem. */
export function BosDurumKarti({ baslik, aciklama, brezi = true, children }: { baslik: string; aciklama?: string; brezi?: boolean; children?: ComponentChildren }) {
  return (
    <section class="ds ds-bos" data-test="bos-durum">
      {brezi && <Brezi poz="isaretEden" boy={120} />}
      <h2>{baslik}</h2>
      {aciklama && <p>{aciklama}</p>}
      {children}
    </section>
  );
}

/* ---------- Durum satırı (işlem sonucu) ---------- */
/** Satır içi sonuç ("Kaydedildi", "Bağlantı yok"). #343'teki SonucSatiri birleşince onunla birleştirilecek; ad çakışmasın diye ayrı. */
export type DurumTur = "ok" | "bad" | "uyari" | "bilgi";
const DURUM_SIMGE: Record<DurumTur, SimgeAd> = { ok: "tik", bad: "kapat", uyari: "soru", bilgi: "ampul" };
export function DurumSatiri({ tur = "bilgi", children }: { tur?: DurumTur; children: ComponentChildren }) {
  return <p class={`ds ds-durum ${tur}`} role={tur === "bad" ? "alert" : "status"} data-test="durum-satiri" data-tur={tur}><Simge ad={DURUM_SIMGE[tur]} boy={20} /><span>{children}</span></p>;
}

