/**
 * K-8a: altı kitap biçiminin görünümü. Görünüm yalnız gövdenin sahnesini çizer (görev çeşitlenir); ana eylem, ses, ipucu ve
 * geri bildirim gövdenin `Alt`ında ve kabukta, her görünümde aynı yerde kalır (kumanda sabit).
 * - sohbet: konuşma satır satır, konuşmacı başına balon (yüz ve ad), kendi kutusunda kayar; o anki satır büyük.
 * - liste: kitap sırasıyla madde kartları; çözülen madde yerinde yeşil, o anki madde büyük.
 * - tablo: satır başlıklı ızgara (sütun başlıkları varsa üstte); boşluk hücrenin içinde; dar ekranda yatay kaydırma yok.
 * - metin: kâğıt kartında akan metin; o anki yer metnin içinde işaretli.
 * Kaplar kitte (`kit/baglam.tsx`, `kit/kagit.tsx`); burada yalnız hangi kabın hangi durumla çizileceği.
 */
import { createContext, type ComponentChildren, type Ref } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Gorunum } from "../../core/kitapGorunum.ts";
import { kartMaddeleri } from "../../core/kitapGorunum.ts";
import { alintilar, tekilSatirlar } from "../../core/kitapOyna.ts";
import type { Rol } from "./kit/sahne.tsx";
import { ListeKutusu, ListeMaddesi, MaddeCercevesi, SiraBalonu, SohbetKutusu, SohbetSatiri, Tablo, TabloCercevesi, TabloHucre, TabloSatiri } from "./kit/baglam.tsx";
import { AlmancaMetin, AyniBoy } from "./kit/AlmancaMetin.tsx";
import { Kagit, KagitNotu, KuralKarti, KuralMaddeleri, KuralOrnegi, MetinParcasi, MetinSimdi } from "./kit/kagit.tsx";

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
  /** K-114 md. 4: önceki maddenin cümlesinin devamı (liste ve sohbette cümle bir kez çizilir) */ devam?: boolean;
}

/** O anki satır görünür kalsın (kutunun içinde kayar; sayfa kaymaz) */
function useGorunurTut(dep: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const kutu = ref.current;
    if (!kutu) return;
    // K-94: kutunun boyu sonradan da değişir (kırpım yüklenir, sonuç çekmecesi açılır, klavye kapanır); o anki satır her seferinde
    // bütünüyle görünür kalır (telefonda satır mikrofonun arkasında kesik kalıyordu). Öğrencinin elle kaydırması bozulmaz.
    const tut = () => {
      const s = kutu.querySelector<HTMLElement>("[data-simdi='1']");
      if (!s) return;
      const k = kutu.getBoundingClientRect(), r = s.getBoundingClientRect();
      if (r.top < k.top || r.height > k.height) kutu.scrollTop += r.top - k.top - 8;
      else if (r.bottom > k.bottom) kutu.scrollTop += r.bottom - k.bottom + 8;
    };
    tut();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(tut);
    ro.observe(kutu);
    const s = kutu.querySelector<HTMLElement>("[data-simdi='1']");
    if (s) ro.observe(s);
    return () => ro.disconnect();
  }, [dep]);
  return ref;
}

/**
 * Çok maddeli gövdenin kitap biçimindeki bağlamı: önceki maddeler çözülmüş, o anki madde (`children`, büyük) yerinde,
 * sonrakiler soluk. `sutunlar`: tablo + seçimde sütun başlıkları (seçenekler).
 */
export function OgeBaglami({ gorunum, satirlar, simdiki, kilit, children, sutunlar, izgara }: {
  gorunum: BaglamGorunum; satirlar: BaglamSatir[]; simdiki: number; kilit: boolean; children: ComponentChildren; sutunlar?: string[];
  /** K-119: "kim söylüyor" ızgarası: satır `i`, sütun `k` hücresinin kutusu (verilirse o anki satır da sütunlara bölünür; `children` çizilmez) */
  izgara?: (i: number, k: number) => ComponentChildren;
}) {
  const ref = useGorunurTut(`${simdiki}:${kilit}`);
  const durum = (i: number) => (i < simdiki ? "cozuldu" : i === simdiki ? "simdi" : "sonra");
  if (gorunum === "sohbet") {
    // K-13 (HEDEF kural 3): konuşan herkesin yüzü var; bilinmeyen konuşmacı sırasına göre kendi rengiyle (gri kişi simgesi yok)
    const rol = konusanRolu(satirlar.map((s) => s.kim));
    // K-114 md. 4: bir cümlenin boşlukları ayrı maddeyken cümle bir kez çizilir
    const ciz = new Set(tekilSatirlar(satirlar.map((s) => !!s.devam), simdiki));
    return <SohbetKutusu kutu={ref}>
      {satirlar.slice(0, simdiki + 1).map((s, i) => !ciz.has(i) ? null : <SohbetSatiri key={s.no} kim={s.kim} rol={rol(s.kim)} durum={i === simdiki ? "simdi" : "cozuldu"} de={s.de}>
        {i === simdiki ? children : null}</SohbetSatiri>)}
    </SohbetKutusu>;
  }
  if (gorunum === "metin") {
    return <div class="kt-g kt-g-metin" data-test="gorunum-metin" ref={ref}>
      <Kagit>
        {satirlar.map((s, i) => i === simdiki
          ? <MetinSimdi key={s.no}>{children}</MetinSimdi>
          : <MetinParcasi key={s.no} metin={i < simdiki ? s.de : s.bos} durum={i < simdiki ? "cozuldu" : "sonra"} />)}
      </Kagit>
    </div>;
  }
  if (gorunum === "tablo") {
    const n = sutunlar?.length ?? 0;
    const basVar = satirlar.some((s) => s.bas);
    // K-13 (yarım 10): satır başı cümleyse (kitabın richtig/falsch tablosu) o anki satırın cümlesi baş sütununda bir kez durur,
    // satır boyunca tek hücre (önceden cümle bir de sütunlar boyunca kahraman boyunda yineleniyor, alttaki satırların üstüne taşıyordu)
    const uzunBas = n > 0 && satirlar.some((s) => (s.bas ?? "").length > 24);
    // K-119: ızgarada satır adı yalnız satır başında; her sütunun altında kutu (o anki satırda adı hücrede yinelenmez)
    if (n && izgara) return <Tablo sutunlar={sutunlar} kutu={ref} uzunBas={uzunBas} izgara>
      {satirlar.map((s, i) => <TabloSatiri key={s.no} durum={durum(i)} bas={s.bas || s.no}>
        {sutunlar!.map((_, k) => <TabloHucre key={k}>{izgara(i, k)}</TabloHucre>)}</TabloSatiri>)}
    </Tablo>;
    return <Tablo sutunlar={sutunlar} kutu={ref} uzunBas={uzunBas}>
      {satirlar.map((s, i) => {
        const simdi = i === simdiki; const gecti = i < simdiki || (simdi && kilit);
        if (n && uzunBas && simdi && !kilit) return <TabloSatiri key={s.no} durum="simdi" bas={null}>
          <TabloHucre simdi yayil={n + 1}>{children}</TabloHucre></TabloSatiri>;
        return <TabloSatiri key={s.no} durum={durum(i)} bas={basVar || n ? (s.bas || s.no) : null}>
          {n
            ? (simdi && !kilit ? <TabloHucre simdi yayil={n}>{children}</TabloHucre>
              : sutunlar!.map((_, k) => <TabloHucre key={k} isaret={gecti && !!s.sutun?.includes(k)} />))
            : <TabloHucre simdi={simdi}>{simdi ? children : <AlmancaMetin metin={i < simdiki ? s.de : s.bos} baglam="liste" />}</TabloHucre>}
        </TabloSatiri>;
      })}
    </Tablo>;
  }
  const ciz = new Set(tekilSatirlar(satirlar.map((s) => !!s.devam), simdiki));
  return <ListeKutusu kutu={ref as unknown as Ref<HTMLOListElement>}>
    {satirlar.map((s, i) => !ciz.has(i) ? null : <ListeMaddesi key={s.no} no={s.no} durum={durum(i)} metin={i < simdiki ? s.de : s.bos}>{i === simdiki ? children : null}</ListeMaddesi>)}
  </ListeKutusu>;
}

/** Açıklamadaki Almanca alıntıları çıkarır (alıntılar yukarıda büyük satır olarak durur; aynı cümle iki kez görünmesin) */
const alintisiz = (m?: string) => m?.replace(/\s*[„"“][^„"“”]{2,80}[“”"]\s*/gu, " ").replace(/\s+([.,:;!?])/g, "$1").replace(/\s{2,}/g, " ").trim();

/** Kart görünümü (bilgi): başlık, maddelere bölünmüş Türkçe açıklama, büyük Almanca örnekler; Brezi küçük anlatıcı. Üstten başlar. */
export function BilgiKarti({ metin, dinle }: { metin?: string; dinle: (de: string) => ComponentChildren }) {
  const ornek = alintilar(metin);
  const madde = kartMaddeleri(alintisiz(metin));
  return <div class="kt-g kt-g-kart" data-test="gorunum-kart">
    <KuralKarti baslik="Kural">
      <AyniBoy>{ornek.map((a) => <KuralOrnegi key={a} dinle={dinle(a)}><AlmancaMetin metin={a} baglam="balon" /></KuralOrnegi>)}</AyniBoy>
      <KuralMaddeleri maddeler={madde} />
    </KuralKarti>
  </div>;
}

/** Metin görünümü (bilgi): okuma metni kâğıt kartında; Almanca alıntılar büyük, açıklama geniş satır aralığıyla */
export function BilgiMetni({ metin, dinle }: { metin?: string; dinle: (de: string) => ComponentChildren }) {
  const ornek = alintilar(metin);
  return <div class="kt-g kt-g-metin" data-test="gorunum-metin">
    <Kagit akis>
      <AyniBoy>{ornek.map((a) => <div key={a} class="kt-satir"><div class="grow"><AlmancaMetin metin={a} baglam="balon" /></div>{dinle(a)}</div>)}</AyniBoy>
      {alintisiz(metin) && <KagitNotu metin={alintisiz(metin)!} />}
    </Kagit>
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
    <SiraBalonu />
  </div>;
  if (gorunum === "kart") return <KuralKarti baslik="Kart" brezi={40} kanca="kt-cerceve" test="gorunum-kart">{children}</KuralKarti>;
  if (gorunum === "metin") return <Kagit kanca="kt-cerceve" test="gorunum-metin">{children}</Kagit>;
  if (gorunum === "liste") return <MaddeCercevesi>{children}</MaddeCercevesi>;
  return <TabloCercevesi>{children}</TabloCercevesi>;
}
