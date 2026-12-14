/**
 * Bağlam ailesi (K-13 md. 1 ve 3; yarım 9): sohbet, liste ve tablo görünümlerinin kapları kitte. Çok maddeli adımda önceki maddeler
 * çözülmüş (yeşil), o anki madde yerinde büyük, sonrakiler soluk durur; kap kendi içinde kayar, sayfa kaymaz. Sohbette konuşan herkesin
 * yüzü var (HEDEF kural 3), balon kitin balon biçiminde. Stil yalnız `kit.css`'te, yalnız belirteçlerle.
 */
import type { ComponentChildren, Ref } from "preact";
import { Simge } from "../../tasarim/simge.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { Yuz, type Rol } from "./sahne.tsx";
import type { ParcaDurum } from "./kagit.tsx";
import "./kit.css";

const simdiVeri = (durum: ParcaDurum) => ({ "data-simdi": durum === "simdi" ? "1" : undefined, "data-durum": durum });

/** Sohbet kutusu: satırlar alt alta, kendi içinde kayar (`kutu` görünür tutma için) */
export function SohbetKutusu({ children, test = "gorunum-sohbet", kutu }: { children: ComponentChildren; test?: string; kutu?: Ref<HTMLDivElement> }) {
  return <div class="kit kit-baglam kit-sohbet" data-test={test} ref={kutu} role="log" aria-label="Konuşma">{children}</div>;
}

/** Sohbetin bir satırı: yüz solda, ad üstte, balon; geçmiş satır küçük Almanca, o anki satır gövdenin maddesi (`children`) */
export function SohbetSatiri({ kim, rol, durum, de, children }: {
  kim?: string | null; rol: Rol; durum: Exclude<ParcaDurum, "sonra">; /** geçmiş satırın Almancası */ de?: string; children?: ComponentChildren;
}) {
  const simdi = durum === "simdi";
  return <div class={`kit-sohbet-satir ${durum}`} {...simdiVeri(durum)}>
    <Yuz kim={kim} rol={rol} boy={44} ad={kim ?? "Konuşan"} konusuyor={simdi} />
    <div class="kit-sohbet-kol">
      {kim && <p class="kit-sohbet-ad">{kim}</p>}
      {/* geçmiş satır kitin küçük balon yazısıyla (o anki satırla yarışmaz; kit `Balon` `kucuk` ile aynı) */}
      <div class="kit-sohbet-balon">{simdi ? children : <p class="kit-sohbet-gecmis" lang="de">{de}</p>}</div>
    </div>
  </div>;
}

/** Öğrencinin sırası: sağda boş balon ve öğrencinin yüzü (sohbet çerçeveli gövde) */
export function SiraBalonu({ metin = "Senin sıran" }: { metin?: string }) {
  return <div class="kit-sohbet-satir ben" data-test="sira-balon">
    <div class="kit-sohbet-kol"><p class="kit-sohbet-ad">Sen</p><div class="kit-sohbet-balon bos">{metin}</div></div>
    <span aria-hidden="true"><Yuz rol="ogrenci" boy={44} /></span>
  </div>;
}

/** Liste kutusu: kitap sırasıyla madde kartları */
export function ListeKutusu({ children, test = "gorunum-liste", kutu }: { children: ComponentChildren; test?: string; kutu?: Ref<HTMLOListElement> }) {
  return <ol class="kit kit-baglam kit-liste" data-test={test} ref={kutu}>{children}</ol>;
}

/** Liste maddesi: numara rozeti (çözülünce tik), Almanca satır ya da o anki madde (`children`) */
export function ListeMaddesi({ no, durum, metin, children }: { no: string; durum: ParcaDurum; metin?: string; children?: ComponentChildren }) {
  return <li class={`kit-madde ${durum}`} {...simdiVeri(durum)}>
    <span class="kit-madde-no" aria-hidden="true">{durum === "cozuldu" ? <Simge ad="tik" boy={16} /> : no}</span>
    {durum === "simdi" ? <div class="kit-madde-ic">{children}</div> : <AlmancaMetin metin={metin ?? ""} baglam="liste" />}
  </li>;
}

/** Tek maddeli gövdenin liste çerçevesi (o anki madde kartı; numara yerine liste simgesi) */
export function MaddeCercevesi({ children, test = "gorunum-liste" }: { children: ComponentChildren; test?: string }) {
  return <div class="kit-madde simdi kit-madde-cerceve kt-cerceve" data-test={test}>
    <span class="kit-madde-no" aria-hidden="true"><Simge ad="liste" boy={16} /></span><div class="kit-madde-ic">{children}</div>
  </div>;
}

/** Tablo: satır başlıklı ızgara; `sutunlar` varsa üstte sütun başlıkları (tablo + seçim) */
export function Tablo({ children, sutunlar, test = "gorunum-tablo", kutu, uzunBas = false, izgara = false }: {
  children: ComponentChildren; sutunlar?: readonly string[]; test?: string; kutu?: Ref<HTMLDivElement>;
  /** satır başları cümle (kitabın "richtig / falsch" tablosu): baş sütunu geniş, işaret sütunları dar */ uzunBas?: boolean;
  /** K-119: kitabın "kim söylüyor" ızgarası: her satırda her sütunun altında dokunulur kutu (`IzgaraKutu`) */ izgara?: boolean;
}) {
  const coklu = !!sutunlar?.length;
  return <div class={`kit kit-baglam kit-tablo${izgara ? " kit-izgara" : ""}`} data-test={test} ref={kutu} role="table" aria-label="Tablo"
    style={{ "--kit-sutun": String(coklu ? sutunlar!.length : 1) }} data-sutun={coklu ? "coklu" : "tek"} data-bas={coklu && uzunBas ? "uzun" : undefined}>
    {coklu && <div class="kit-tsatir kit-tbaslik" role="row">
      <span role="columnheader" class="kit-tbas" />
      {sutunlar!.map((c) => <span key={c} role="columnheader" lang="de">{c}</span>)}
    </div>}
    {children}
  </div>;
}

/** Tablo satırı: satır başı (varsa) ve hücreler (`children`) */
export function TabloSatiri({ durum, bas, children }: { durum: ParcaDurum; bas?: string | null; children: ComponentChildren }) {
  return <div class={`kit-tsatir ${durum}`} role="row" {...simdiVeri(durum)}>
    {bas != null && tabloBasi(bas)}
    {children}
  </div>;
}

/** K-108 md. 1: satır başındaki en uzun sözcüğün harf sayısı; 8 ve üstünde baş dar sütuna sığacak kadar küçülür (harf ortasından bölünmez) */
export const enUzunSozcuk = (metin: string): number => Math.max(0, ...metin.split(/[\s/–-]+/u).map((w) => [...w].length));

/** satır başı hücresi (düz işlev: satırın doğrudan çocuğu kalır) */
function tabloBasi(bas: string) {
  const uz = enUzunSozcuk(bas);
  if (uz < 8) return <span role="rowheader" class="kit-tbas" lang="de">{bas}</span>;
  return <span role="rowheader" class="kit-tbas kit-tbas-uzun" lang="de" style={{ "--uz": String(uz) }}><span>{bas}</span></span>;
}

/** Tablo hücresi: o anki madde (`simdi`, sütunlar boyunca), işaret (tik) ya da Almanca */
export function TabloHucre({ children, simdi = false, isaret = false, yayil }: { children?: ComponentChildren; simdi?: boolean; isaret?: boolean; yayil?: number }) {
  return <span role="cell" class={`kit-thucre${simdi ? " simdi" : ""}${isaret ? " isaret" : ""}`} style={yayil ? { gridColumn: `span ${yayil}` } : undefined}>
    {isaret ? <Simge ad="tik" boy={18} /> : children}
  </span>;
}

/** K-119: ızgara kutusunun hâli: boş · seçili (dolu) · doğru (yeşil, tik) · yanlış (kırmızı çerçeve) */
export type IzgaraDurum = "bos" | "secili" | "dogru" | "yanlis";
/**
 * K-119: "kim söylüyor" ızgarasının kutusu (en az 44×44). Etkin satırda dokunulur ve seçenek kancasını taşır (`opt`, `data-secenek`);
 * biten ve sıradaki satırlarda kapalıdır (kanca yok: testler ve yürüyüş yalnız etkin satırın kutusuna dokunur).
 */
export function IzgaraKutu({ durum = "bos", etkin, etiket, onClick, veri }: { durum?: IzgaraDurum; etkin: boolean; etiket: string; onClick?: () => void; veri?: Record<string, string | number> }) {
  return <button type="button" class={`kit kit-izgara-kutu${etkin ? " opt" : ""} ${durum}`} disabled={!etkin} aria-label={etiket}
    aria-pressed={durum === "secili" || durum === "dogru" ? true : durum === "bos" ? false : undefined} data-durum={durum} {...(etkin ? veri : undefined)} onClick={() => onClick?.()}>
    {durum === "dogru" ? <Simge ad="tik" boy={20} /> : durum === "yanlis" ? <Simge ad="kapat" boy={18} /> : null}
  </button>;
}

/** Tek maddeli gövdenin tablo çerçevesi (ızgara hücresi gibi; vurgu bantlı) */
export function TabloCercevesi({ children, test = "gorunum-tablo" }: { children: ComponentChildren; test?: string }) {
  return <div class="kit kit-tablo-cerceve kt-cerceve" data-test={test} role="group" aria-label="Tablo">{children}</div>;
}
