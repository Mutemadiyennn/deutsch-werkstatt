/**
 * Hedef kiti, partner parçaları (K-6b2; hedef `Partner`): rolden karşıdakinin yüzü ve kısa adı, sahne bandı (ekranın en az dörtte
 * biri), kalıp tiki ve puan uçuşu, kayıtta dalga, konuşma sonu raporunun üç kartı ve "en iyi cümlen". Saf seçimler birim testli
 * (`partner.test.ts`); stil `kit.css`'te yalnız `kit-partner-*`.
 */
import type { ComponentChildren } from "preact";
import { Simge } from "../../tasarim/simge.tsx";
import { MekanCizimi, MEKANLAR } from "../../tasarim/sahne.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { Yuz, Konfeti, dalga } from "./sahne.tsx";
import { PayHalka } from "./PayHalka.tsx";
import "./kit.css";

/* ---------- Rolden karşıdaki (saf) ---------- */
/** Rol yazısının başındaki anahtar sözcükten kalıcı karakterlerden biri; bilinmeyen rolde Brezi partner olur. Yalnız rolün baş kısmına
 *  (ilk ":" öncesi) bakılır: rol yazısının devamı partnerin yönergesidir ve orada geçen "doktor" karşıdakini doktor yapmaz. */
const ROL_KARAKTER: [RegExp, string][] = [
  [/(doktor|hekim|arzt|ärzt)/u, "ch:weber"],
  [/(sekreter|resepsiyon|danışma)/u, "ch:huber"],
  [/(kuaför|berber)/u, "ch:petrovic"],
  [/(fırın|satıcı|kasiyer|tezgâh|tezgah)/u, "ch:stadler"],
  [/(komşu)/u, "ch:brandl"],
  [/(şef|işveren|patron|müdür|amir|personel)/u, "ch:wimmer"],
  [/(iş arkadaş|meslektaş|kolleg)/u, "ch:lechner"],
  [/(kapıcı|hausmeister|apartman görevli)/u, "ch:pichler"],
  [/(memur|sigorta|belediye|daire görevli|görevli|çalışan)/u, "ch:schneider"],
  [/(kursiyer|sınıf arkadaş|arkadaş|partner)/u, "ch:popescu"],
];
export type PartnerKimlik = { kim: string; ad: string };
const kucukTr = (s: string) => s.toLocaleLowerCase("tr");
/** Rol yazısından yüz ve ekranda görünen kısa ad (en çok 26 harf; uzun yönerge ad olarak görünmez). */
export function partnerKimlik(rol: string | null | undefined): PartnerKimlik {
  const ham = (rol ?? "").trim();
  const bas = ham.split(/[:;.]/u)[0]!.trim();
  const b = kucukTr(bas);
  const kim = ROL_KARAKTER.find(([r]) => r.test(b))?.[1] ?? "brezi";
  // "Partner (Ad)" → "Ad"; "Satıcı ol" → "Satıcı"; "Önce öğretmen (Sie)" → "Öğretmen"
  const parantez = /\(([^)]{2,24})\)/u.exec(bas)?.[1]?.trim();
  let ad = bas.replace(/\([^)]*\)/gu, " ").replace(/\s+/gu, " ").trim().replace(/^(önce|sonra)\s+/iu, "").replace(/\s+ol$/iu, "").trim();
  // "Satıcı tezgâhını bilir" gibi cümle başı: yalnız ilk sözcük (rol) kalır
  const sozler = ad.split(" ");
  const son = sozler[sozler.length - 1]!;
  if (sozler.length >= 3 && /^\p{Ll}/u.test(son) && /(ir|ır|ur|ür|er|ar|yor)$/u.test(son)) ad = ROL_KARAKTER.some(([r]) => r.test(kucukTr(sozler[0]!))) ? sozler[0]! : "";
  if (/^(sen|sende|senin)$/iu.test(ad)) ad = "";
  if (parantez && /^\p{Lu}/u.test(parantez) && !/\b(Sie|du)\b/u.test(parantez) && (/^partner$/iu.test(ad) || !ad)) ad = parantez;
  else if (parantez && /^\p{Lu}/u.test(parantez) && !/\b(Sie|du)\b/u.test(parantez) && ad.split(/\s+/u).length <= 2 && ad.length + parantez.length < 26) ad = `${ad} ${parantez}`;
  if (!ad || ad.length > 26 || ad.split(/\s+/u).length > 4) ad = kim === "brezi" ? "Konuşma partnerin" : "Karşındaki";
  ad = ad.charAt(0).toLocaleUpperCase("tr") + ad.slice(1);
  // kadın hitabıyla gelen rolde aynı işi yapan kadın karakter (yüz ile hitap çelişmesin)
  const kadin = /\b(Frau|Bayan|Hanım)\b/u.test(ham.split(":")[0]!) ? KADIN[kim] : undefined;
  return { kim: kadin ?? kim, ad };
}
const KADIN: Record<string, string> = { "ch:lechner": "ch:aksoy", "ch:wimmer": "ch:aksoy", "ch:pichler": "ch:brandl", "ch:kraus": "ch:popescu", "ch:petrovic": "ch:popescu" };

/** Öğrencinin her sözü bir öncekilere göre yeni bir hedef kalıp kullandı mı (balonda tik ve puan uçuşu bunun için) */
export function yeniKaliplar(kaliplar: readonly string[], ogrenci: readonly string[], kullanildi: (k: readonly string[], s: readonly string[]) => { kalip: string; kullandi: boolean }[]): string[][] {
  const sonuc: string[][] = [];
  let once = new Set<string>();
  for (let i = 0; i < ogrenci.length; i++) {
    const simdi = new Set(kullanildi(kaliplar, ogrenci.slice(0, i + 1)).filter((k) => k.kullandi).map((k) => k.kalip));
    sonuc.push([...simdi].filter((k) => !once.has(k)));
    once = simdi;
  }
  return sonuc;
}

/** "En iyi cümlen": içinde en çok hedef kalıp geçen söz (`kalipSayisi[i]`); eşitlikte daha uzun olan; hiç kalıp yoksa en uzun söz (en az
 *  üç kelime; "Ja." kutlanmaz). */
export function enIyiCumle(ogrenci: readonly string[], kalipSayisi: readonly number[]): string | null {
  let en: { s: string; p: number } | null = null;
  ogrenci.forEach((s, i) => {
    const t = s.trim(); if (!t) return;
    const p = (kalipSayisi[i] ?? 0) * 1000 + t.split(/\s+/u).length;
    if (!en || p > en.p) en = { s: t, p };
  });
  const e = en as { s: string; p: number } | null;
  return e && (e.p >= 1000 || e.s.split(/\s+/u).length >= 3) ? e.s : null;
}

/* ---------- Sahne bandı (hedef: ekranın en az dörtte biri; yüz, ad, yer, tur, pay) ---------- */
export function PartnerSahnesi({ kim, ad, mekan, tur, pay, konusuyor = false }: {
  kim: string; ad: string; mekan?: string; /** öğrencinin şimdiye kadarki söz sayısı (ekranda "Tur n+1") */ tur: number; pay?: number | null; konusuyor?: boolean;
}) {
  const yer = mekan && mekan in MEKANLAR ? MEKANLAR[mekan as keyof typeof MEKANLAR] : undefined;
  return (
    <figure class="kit kit-partner-sahne" data-test="partner-sahne" data-mekan={mekan ?? ""} data-kim={kim}>
      <MekanCizimi mekan={mekan} sinif="kit-partner-cizim" />
      <div class="kit-partner-ust">
        <span class="kit-partner-tur" data-test="partner-tur">Tur {tur + 1}</span>
        {pay !== null && pay !== undefined && <PayHalka yuzde={pay} />}
      </div>
      <figcaption class="kit-partner-kim">
        <span class="kit-partner-yuz"><Yuz kim={kim} rol="partner" boy={96} ad={ad} konusuyor={konusuyor} /></span>
        <span class="kit-partner-ad"><b>{ad}</b>{yer && <span>{yer}</span>}</span>
      </figcaption>
    </figure>
  );
}

/* ---------- Kalıp tiki ve puan uçuşu (öğrencinin balonunun yanında) ---------- */
export function KalipOdulu({ yeni, uc = false }: { yeni: number; /** son söz: puan uçar */ uc?: boolean }) {
  if (yeni <= 0) return null;
  return <span class="kit-partner-odul" data-test="kalip-tik" data-yeni={yeni}>
    <span class="kit-partner-tik" aria-label="Hedef kalıbı kullandın" role="img"><Simge ad="tik" boy={16} /></span>
    {uc && <span class="kit-partner-puan" data-test="puan-ucus" aria-hidden="true">+{10 * yeni}</span>}
  </span>;
}

/* ---------- Kayıtta dalga (hareketi azalt'ta durur) ---------- */
export function KayitDalgasi({ tohum = "partner" }: { tohum?: string }) {
  return <div class="kit-partner-dalga" data-test="kayit-dalga" aria-hidden="true">{dalga(tohum, 17).map((h, i) => <i key={i} style={{ height: `${h}px`, animationDelay: `${(i % 6) * 90}ms` }} />)}</div>;
}

/* ---------- Konuşma sonu raporu: en iyi cümlen + üç kart ---------- */
export function PartnerRaporu({ enIyi, iyi, duzeltmeler, dene, yerel, children }: {
  enIyi: string | null; /** iyi söylediğin (Türkçe) */ iyi: string;
  duzeltmeler: { said: string; better: string; why_tr: string }[];
  /** bir sonraki sefer dene: kullanılmayan kalıp (Almanca) ya da Türkçe öneri */ dene: { de?: string; tr: string };
  yerel: boolean; children?: ComponentChildren;
}) {
  return <div class="kit kit-partner-rapor" data-test="partner-rapor-kartlar">
    {enIyi && <section class="kit-partner-eniyi" data-test="en-iyi-cumle">
      <Konfeti adet={12} tohum={enIyi} />
      <p class="kit-partner-etiket"><Simge ad="yildiz" boy={18} />En iyi cümlen</p>
      <AlmancaMetin metin={enIyi} baglam="liste" />
    </section>}
    {children}
    <section class="kit-partner-kart iyi" data-test="rapor-iyi"><p class="kit-partner-etiket"><Simge ad="tik" boy={18} />İyi söylediğin</p><p class="kit-partner-tr">{iyi}</p></section>
    <section class="kit-partner-kart denir" data-test="rapor-denir"><p class="kit-partner-etiket"><Simge ad="ampul" boy={18} />Şöyle de denir</p>
      {duzeltmeler.length === 0
        ? <p class="kit-partner-tr">{yerel ? "Düzeltmeler çevrimiçi olunca gelir." : "Bu konuşmada düzeltilecek bir cümlen yok."}</p>
        : duzeltmeler.slice(0, 2).map((d) => <div key={d.said} class="kit-partner-duz" data-test="duzeltme">
          <p lang="de" class="kit-partner-said">{d.said}</p>
          <AlmancaMetin metin={d.better} baglam="liste" />
          {d.why_tr && <p class="kit-partner-tr">{d.why_tr}</p>}
        </div>)}
    </section>
    <section class="kit-partner-kart dene" data-test="rapor-dene"><p class="kit-partner-etiket"><Simge ad="hedef" boy={18} />Bir sonraki sefer dene</p>
      {dene.de && <AlmancaMetin metin={dene.de} baglam="liste" />}<p class="kit-partner-tr">{dene.tr}</p></section>
  </div>;
}

/* ---------- K-6b3: düzeltme üslubu ve sağlamlık ---------- */
export type DuzeltmeNotu = { tur: "dogal" | "anlasilmadi" | "turkce"; de: string; ikinci_de?: string };
/** Balonun altında tek satır: partner rolünü bozmaz, öğretir. "anlaşılmadı"da iki seçenek: dokununca o cümle öğrencinin sözü olur. */
export function DuzeltmeSatiri({ d, dinle, onSec }: { d: DuzeltmeNotu; dinle: (de: string) => void; onSec?: (de: string) => void }) {
  if (d.tur === "anlasilmadi" && d.ikinci_de) return <div class="kit-partner-duzeltme" data-test="partner-duzeltme" data-tur={d.tur} role="status">
    <p class="kit-partner-duzeltme-etiket">Bunu mu demek istedin?</p>
    <div class="kit-partner-duzeltme-secenek">{[d.de, d.ikinci_de].map((x) =>
      <button type="button" key={x} lang="de" data-test="duzeltme-secenek" disabled={!onSec} onClick={() => onSec?.(x)}>{x}</button>)}</div>
  </div>;
  // tek satır: etiket ve Almanca aynı akışta, dinle düğmesi sağda
  return <div class="kit-partner-duzeltme kit-partner-duzeltme-tek" data-test="partner-duzeltme" data-tur={d.tur} role="status">
    <p class="kit-partner-duzeltme-satir"><span class="kit-partner-duzeltme-etiket">{d.tur === "turkce" ? "Almancası şöyle, şimdi sen söyle:" : "Şöyle dersen daha doğal:"}</span>{" "}
      <span lang="de" class="kit-partner-duzeltme-de" data-test="duzeltme-de">{d.de}</span></p>
    <button type="button" class="kit-partner-duzeltme-dinle" data-test="duzeltme-dinle" aria-label="Doğru hâlini dinle" onClick={() => dinle(d.de)}><Simge ad="hoparlor" boy={20} /></button>
  </div>;
}

export type BeklemeHal = "uzun" | "zaman" | "bozuk" | "sunucu";
const BEKLEME_METNI: Record<BeklemeHal, string> = {
  uzun: "Biraz uzun sürüyor.",
  zaman: "Cevap zamanında gelmedi.",
  bozuk: "Gelen cevap okunamadı.",
  sunucu: "Şu an bağlantıda bir sorun var."
};
/** 12 sn kuralı (D-RP1) ve hata yolları: istek kesilmez; öğrenci bekler, yeniden dener ya da yapay zekâsız (hazır konuşmayla) sürdürür */
export function PartnerBekleme({ hal, onBekle, onTekrar, onYapayZekasiz }: { hal: BeklemeHal; onBekle?: () => void; onTekrar: () => void; onYapayZekasiz: () => void }) {
  return <div class="kit-partner-bekleme" aria-live="polite" data-test={hal === "uzun" ? "partner-uzun" : "partner-hata"} data-hal={hal} role="status">
    <p class="kit-partner-bekleme-yazi">{BEKLEME_METNI[hal]}</p>
    <div class="kit-partner-bekleme-dugmeler">
      {hal === "uzun" && onBekle && <button type="button" class="kit kit-ikincil kucuk" data-test="partner-bekle" onClick={onBekle}><span>Bekle</span></button>}
      <button type="button" class="kit kit-ikincil kucuk" data-test="partner-tekrar" onClick={onTekrar}><Simge ad="yenile" boy={16} /><span>Tekrar dene</span></button>
      <button type="button" class="kit kit-ikincil kucuk" data-test="partner-yzsiz" onClick={onYapayZekasiz}><span>Yapay zekâsız devam</span></button>
    </div>
  </div>;
}
