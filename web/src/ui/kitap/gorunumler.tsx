/**
 * K-8a: altı kitap biçiminin görünümü. Görünüm yalnız gövdenin sahnesini çizer (görev çeşitlenir); ana eylem, ses, ipucu ve
 * geri bildirim gövdenin `Alt`ında ve kabukta, her görünümde aynı yerde kalır (kumanda sabit).
 * - sohbet: konuşma satır satır, konuşmacı başına balon (yüz ve ad), kendi kutusunda kayar; o anki satır büyük.
 * - liste: kitap sırasıyla madde kartları; çözülen madde yerinde yeşil, o anki madde büyük.
 * - tablo: satır başlıklı ızgara (sütun başlıkları varsa üstte); boşluk hücrenin içinde; dar ekranda yatay kaydırma yok.
 * - metin: kâğıt kartında akan metin; o anki yer metnin içinde işaretli.
 * Yalnız Almanca `lang="de"`; ham renk yok (kitap.css).
 */
import { createContext, type ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Gorunum } from "../../core/kitapGorunum.ts";
import { kartMaddeleri } from "../../core/kitapGorunum.ts";
import { alintilar } from "../../core/kitapOyna.ts";
import { Brezi, Simge } from "../tasarim/index.ts";
import { Yuz, type Rol } from "./kit/sahne.tsx";
import { AlmancaMetin } from "./kit/AlmancaMetin.tsx";

/** konuşmacının sırası rengini verir (ilk konuşan "karşı", ikinci "partner", sonrakiler "anlatıcı"); aynı kişi hep aynı renkte */
export function konusanRolu(kimler: readonly (string | null | undefined)[]): (kim?: string | null) => Rol {
  const sira = [...new Set(kimler.filter((k): k is string => !!k))];
  const roller: Rol[] = ["karsi", "partner", "anlatici"];
  return (kim) => (kim ? roller[Math.min(sira.indexOf(kim), roller.length - 1)] ?? "karsi" : "anlatici");
}

export type BaglamGorunum = Extract<Gorunum, "sohbet" | "liste" | "tablo" | "metin">;
export const baglamli = (g: Gorunum | null | undefined): g is BaglamGorunum => g === "sohbet" || g === "liste" || g === "tablo" || g === "metin";

export interface BaglamSatir {
  no: string;
  /** konuşmacı (sohbet) */ kim?: string | null;
  /** satır başı (tablo) */ bas?: string;
  /** çözülmüş hâli (önceki maddeler) */ de: string;
  /** çözülmemiş hâli (sonraki maddeler; boşluk "…") */ bos: string;
  /** tablo + seçim: doğru sütunlar */ sutun?: number[];
}

/** O anki satır görünür kalsın (kutunun içinde kayar; sayfa kaymaz) */
function useGorunurTut(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const kutu = ref.current; const s = kutu?.querySelector<HTMLElement>("[data-simdi='1']");
    if (!kutu || !s) return;
    const ust = s.offsetTop - kutu.offsetTop;
    if (ust < kutu.scrollTop || ust + s.offsetHeight > kutu.scrollTop + kutu.clientHeight) kutu.scrollTop = Math.max(0, ust - 8);
  }, [dep]);
  return ref;
}

/**
 * Çok maddeli gövdenin kitap biçimindeki bağlamı: önceki maddeler çözülmüş, o anki madde (`children`, büyük) yerinde,
 * sonrakiler soluk. `sutunlar`: tablo + seçimde sütun başlıkları (seçenekler).
 */
export function OgeBaglami({ gorunum, satirlar, simdiki, kilit, children, sutunlar }: {
  gorunum: BaglamGorunum; satirlar: BaglamSatir[]; simdiki: number; kilit: boolean; children: ComponentChildren; sutunlar?: string[];
}) {
  const ref = useGorunurTut(`${simdiki}:${kilit}`);
  const durum = (i: number) => (i < simdiki ? "cozuldu" : i === simdiki ? "simdi" : "sonra");
  if (gorunum === "sohbet") {
    // K-13 (HEDEF kural 3): konuşan herkesin yüzü var; bilinmeyen konuşmacı sırasına göre kendi rengiyle (gri kişi simgesi yok)
    const rol = konusanRolu(satirlar.map((s) => s.kim));
    return <div class="kt-g kt-g-sohbet" data-test="gorunum-sohbet" ref={ref} role="log" aria-label="Konuşma">
      {satirlar.slice(0, simdiki + 1).map((s, i) => {
        const simdi = i === simdiki;
        return <div key={s.no} class={`kt-g-balon${simdi ? " simdi" : ""}`} data-simdi={simdi ? "1" : undefined} data-durum={durum(i)}>
          <span class="kt-g-yuz"><Yuz kim={s.kim} rol={rol(s.kim)} boy={44} ad={s.kim ?? "Konuşan"} konusuyor={simdi} /></span>
          <div class="kt-g-balon-kol">
            {s.kim && <p class="kt-g-ad">{s.kim}</p>}
            <div class="kt-g-balon-ic">{simdi ? children : <AlmancaMetin metin={s.de} baglam="liste" sinif="kt-g-satir-de" />}</div>
          </div>
        </div>;
      })}
    </div>;
  }
  if (gorunum === "metin") {
    return <div class="kt-g kt-g-metin" data-test="gorunum-metin" ref={ref}>
      <div class="kt-kagit">
        {satirlar.map((s, i) => i === simdiki
          ? <div key={s.no} class="kt-g-metin-simdi" data-simdi="1">{children}</div>
          : <span key={s.no} lang="de" class={`kt-g-metin-parca ${durum(i)}`}>{i < simdiki ? s.de : s.bos} </span>)}
      </div>
    </div>;
  }
  if (gorunum === "tablo") {
    const sutunVar = !!sutunlar?.length;
    const basVar = satirlar.some((s) => s.bas);
    return <div class="kt-g kt-g-tablo" data-test="gorunum-tablo" ref={ref} role="table" aria-label="Tablo"
      style={{ "--kt-sutun": String(sutunVar ? sutunlar!.length : 1) }} data-sutun={sutunVar ? "coklu" : "tek"}>
      {sutunVar && <div class="kt-g-tsatir kt-g-tbaslik" role="row">
        <span role="columnheader" class="kt-g-tbas" />
        {sutunlar!.map((c) => <span key={c} role="columnheader" lang="de">{c}</span>)}
      </div>}
      {satirlar.map((s, i) => {
        const simdi = i === simdiki;
        return <div key={s.no} class={`kt-g-tsatir ${durum(i)}`} role="row" data-simdi={simdi ? "1" : undefined} data-durum={durum(i)}>
          {(basVar || sutunVar) && <span role="rowheader" class="kt-g-tbas" lang="de">{s.bas || s.no}</span>}
          {sutunVar
            ? (simdi && !kilit ? <span role="cell" class="kt-g-thucre simdi" style={{ gridColumn: `span ${sutunlar!.length}` }}>{children}</span>
              : sutunlar!.map((_, k) => <span key={k} role="cell" class={`kt-g-thucre${i < simdiki || (simdi && kilit) ? (s.sutun?.includes(k) ? " isaret" : "") : ""}`}>
                {(i < simdiki || (simdi && kilit)) && s.sutun?.includes(k) && <Simge ad="tik" boy={18} />}</span>))
            : <span role="cell" class={`kt-g-thucre${simdi ? " simdi" : ""}`}>{simdi ? children : <AlmancaMetin metin={i < simdiki ? s.de : s.bos} baglam="liste" />}</span>}
        </div>;
      })}
    </div>;
  }
  return <ol class="kt-g kt-g-liste" data-test="gorunum-liste" ref={ref as unknown as { current: HTMLOListElement | null }}>
    {satirlar.map((s, i) => {
      const simdi = i === simdiki;
      return <li key={s.no} class={`kt-g-madde ${durum(i)}`} data-simdi={simdi ? "1" : undefined} data-durum={durum(i)}>
        <span class="kt-g-no" aria-hidden="true">{i < simdiki ? <Simge ad="tik" boy={16} /> : s.no}</span>
        {simdi ? <div class="kt-g-madde-ic">{children}</div> : <AlmancaMetin metin={i < simdiki ? s.de : s.bos} baglam="liste" sinif="kt-g-madde-de" />}
      </li>;
    })}
  </ol>;
}

/** Açıklamadaki Almanca alıntıları çıkarır (alıntılar yukarıda büyük satır olarak durur; aynı cümle iki kez görünmesin) */
const alintisiz = (m?: string) => m?.replace(/\s*[„"“][^„"“”]{2,80}[“”"]\s*/gu, " ").replace(/\s+([.,:;!?])/g, "$1").replace(/\s{2,}/g, " ").trim();

/** Kart görünümü (bilgi): başlık, maddelere bölünmüş Türkçe açıklama, büyük Almanca örnekler; Brezi küçük anlatıcı. Üstten başlar. */
export function BilgiKarti({ metin, dinle }: { metin?: string; dinle: (de: string) => ComponentChildren }) {
  const ornek = alintilar(metin);
  const madde = kartMaddeleri(alintisiz(metin));
  return <div class="kt-g kt-g-kart" data-test="gorunum-kart">
    <div class="kt-bilgi-kart">
      <div class="kt-bilgi-bas"><Brezi poz="isaretEden" boy={44} /><p class="kt-bilgi-baslik">Kural</p></div>
      {ornek.map((a) => <div key={a} class="kt-satir kt-bilgi-ornek"><div class="grow"><AlmancaMetin metin={a} baglam="balon" /></div>{dinle(a)}</div>)}
      {madde.length > 0 && <ul class="kt-bilgi-maddeler">{madde.map((m) => <li key={m}>{m}</li>)}</ul>}
    </div>
  </div>;
}

/** Metin görünümü (bilgi): okuma metni kâğıt kartında; Almanca alıntılar büyük, açıklama geniş satır aralığıyla */
export function BilgiMetni({ metin, dinle }: { metin?: string; dinle: (de: string) => ComponentChildren }) {
  const ornek = alintilar(metin);
  return <div class="kt-g kt-g-metin" data-test="gorunum-metin">
    <div class="kt-kagit">
      {ornek.map((a) => <div key={a} class="kt-satir"><div class="grow"><AlmancaMetin metin={a} baglam="balon" /></div>{dinle(a)}</div>)}
      {alintisiz(metin) && <p class="kt-kagit-metin">{alintisiz(metin)}</p>}
    </div>
  </div>;
}

/** K-8a düzeltme md. 1: ekranın verdiği kitap görünümü (gövdenin `Sahne`si okur; katalogda yok) */
export const CerceveGorunum = createContext<Gorunum | null>(null);

/**
 * Kendi düzeni olmayan gövdenin (konuş, yaz, eşle, sırala, dikte, işaretle, tek maddeli boşluk, partner görev kartı…) sahnesi
 * kitabın biçimiyle: sohbet balonlu sahne ve öğrencinin boş balonu; liste madde kartı; metin kâğıt; kart kural kartı; tablo
 * ızgara hücresi. Kumanda (`Alt`) çerçevenin dışında kalır; yeri değişmez.
 */
export function GorunumCercevesi({ gorunum, children }: { gorunum: Exclude<Gorunum, "resimli">; children: ComponentChildren }) {
  // görev ekranında süs yok (HEDEF kural 8, BASLAT "Brezi'nin yeri"): içerik üstte, kalan boşluk ana eylemin üstünde
  if (gorunum === "sohbet") return <div class="kt-cerceve kt-cerceve-sohbet" data-test="gorunum-sohbet">
    <div class="kt-cerceve-ic">{children}</div>
    <div class="kt-g-balon ogrenci" data-test="sira-balon">
      <div class="kt-g-balon-kol"><p class="kt-g-ad">Sen</p><div class="kt-g-balon-ic kt-g-balon-bos">Senin sıran</div></div>
      <span class="kt-g-yuz" aria-hidden="true"><Yuz rol="ogrenci" boy={44} /></span>
    </div>
  </div>;
  if (gorunum === "kart") return <div class="kt-cerceve kt-bilgi-kart" data-test="gorunum-kart">
    <div class="kt-bilgi-bas"><Brezi poz="isaretEden" boy={40} /><p class="kt-bilgi-baslik">Kart</p></div>{children}
  </div>;
  if (gorunum === "metin") return <div class="kt-cerceve kt-kagit" data-test="gorunum-metin">{children}</div>;
  if (gorunum === "liste") return <div class="kt-cerceve kt-g-madde simdi" data-test="gorunum-liste">
    <span class="kt-g-no" aria-hidden="true"><Simge ad="liste" boy={16} /></span><div class="kt-g-madde-ic">{children}</div>
  </div>;
  return <div class="kt-cerceve kt-cerceve-tablo" data-test="gorunum-tablo" role="group" aria-label="Tablo">{children}</div>;
}
