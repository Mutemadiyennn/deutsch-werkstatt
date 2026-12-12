/**
 * Hedef kiti, partner parçaları (K-6b2; hedef `Partner`): rolden karşıdakinin yüzü ve kısa adı, sahne bandı (ekranın en az dörtte
 * biri), kalıp tiki ve puan uçuşu, kayıtta dalga, konuşma sonu raporunun üç kartı ve "en iyi cümlen". Saf seçimler birim testli
 * (`partner.test.ts`); stil `kit.css`'te yalnız `kit-partner-*`.
 */
import type { ComponentChildren } from "preact";
import { Simge } from "../../tasarim/simge.tsx";
import { MekanCizimi, MEKANLAR } from "../../tasarim/sahne.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { Yuz, Konfeti, dalga, Mikrofon, type MikHal } from "./sahne.tsx";
import { CANLI_KART_SINIRI, type CanliRolKarti } from "@dw/shared";
import type { CanliHataTur, CanliKip } from "../../../services/canliSes.ts";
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
export function PartnerSahnesi({ kim, ad, mekan, tur, pay, konusuyor = false, durum }: {
  kim: string; ad: string; mekan?: string; /** öğrencinin şimdiye kadarki söz sayısı (ekranda "Tur n+1") */ tur: number; pay?: number | null; konusuyor?: boolean;
  /** K-25b: kipin durum yazısı (sol üst; ekranda tek yer) */ durum?: ComponentChildren;
}) {
  const yer = mekan && mekan in MEKANLAR ? MEKANLAR[mekan as keyof typeof MEKANLAR] : undefined;
  return (
    <figure class="kit kit-partner-sahne" data-test="partner-sahne" data-mekan={mekan ?? ""} data-kim={kim}>
      <MekanCizimi mekan={mekan} sinif="kit-partner-cizim" />
      {durum}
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

/* ---------- K-25b: partner ekranında canlı konuşma (isler YZ §3–5) ---------- */
/** Ekranın kipi; düşüş zinciri canlı → yazılı → hazır (YZ §5). Geçiş konuşmayı sıfırlamaz: balonlar kalır. */
export type PartnerKip = "canli" | "yazili" | "hazir";
type CanliSatir = { r: "partner" | "learner"; de: string };

/** Canlı sesin gelen yazısını balona çevirir. `yeni`: o konuşanın yeni turu (balon eklenir); değilse o konuşanın son balonu
 *  güncellenir (yazı parça parça büyür). O konuşanın hiç balonu yoksa eklenir. Boş yazı bir şey değiştirmez. */
export function canliYaz<T extends CanliSatir>(gecmis: readonly T[], r: T["r"], metin: string, yeni: boolean): T[] {
  const de = metin.replace(/\s+/gu, " ").trim();
  if (!de) return gecmis as T[];
  const son = gecmis.map((x) => x.r).lastIndexOf(r);
  if (yeni || son < 0) return [...gecmis, { r, de } as T];
  if (gecmis[son]!.de === de) return gecmis as T[];
  const g = gecmis.slice(); g[son] = { ...g[son]!, de }; return g;
}

/** Canlı konuşma bitti ya da düştü: süre dolunca (ya da öğrenci bitirince) rapor; her hata yazılı partnere düşer (hata penceresi yok) */
export function canliSonrasi(hata: CanliHataTur | null): "rapor" | "yazili" { return hata === null ? "rapor" : "yazili"; }
/** Yazılı partnerin sonucu hazır konuşmaya düşürür mü (pay doldu: "hazir"); başka sonuçta kip yazılı kalır */
export function haziraDuser<T extends { durum: string }>(y: T): y is Extract<T, { durum: "hazir" }> { return y.durum === "hazir"; }

/** Rol kartı (en çok 1.500 karakter; öğrencinin adı gitmez, D-061). Yönergeyi sunucu kurar. */
export function canliKart(g: { durum_tr: string; rol_partner_tr: string; rol_ogrenci_tr: string; hedef_kalip_de: readonly string[]; acilis_de: string }, kim: string, hitap?: "Herr" | "Frau"): CanliRolKarti {
  const kes = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  const kart: CanliRolKarti = {
    durum_tr: kes(g.durum_tr, 500), rol_de: kes(g.rol_partner_tr, 400), ogrenci_rol_tr: kes(g.rol_ogrenci_tr, 200), duzey: "A2",
    hedef_kaliplar: g.hedef_kalip_de.slice(0, 6).map((k) => kes(k, 120)), acilis_de: kes(g.acilis_de, 200), kim: kim.slice(0, 40),
    ...(hitap ? { hitap_de: hitap } : {})
  };
  // sınır aşılırsa önce durum, sonra rol kısalır
  for (const [alan, alt] of [["durum_tr", 120], ["rol_de", 120]] as const) {
    const fazla = JSON.stringify(kart).length - CANLI_KART_SINIRI;
    if (fazla > 0) kart[alan] = kes(kart[alan], Math.max(alt, kart[alan].length - fazla - 2));
  }
  return kart;
}

const YAZILI_NEDEN: Record<CanliHataTur, string> = {
  izin_yok: "Mikrofon izni yok; yazılı partnerle sürüyoruz.",
  baglanti_yok: "Canlı ses açılamadı; yazılı partnerle sürüyoruz.",
  sunucu: "Canlı ses açılamadı; yazılı partnerle sürüyoruz.",
  ilk_ses_gelmedi: "Canlı ses gecikti; yazılı partnerle sürüyoruz.",
  pay_doldu: "Bugünkü canlı konuşma payın doldu; yazılı partnerle sürüyoruz.",
  kesildi: "Bağlantı koptu; yazılı partnerle sürüyoruz."
};
/** Ekrandaki tek durum yazısı (sahne bandının sol üstünde). Kip hiç canlı olmadıysa yazı yok (bugünkü ekran). */
export function partnerKipYazisi(kip: PartnerKip, canli: CanliKip | null, neden: CanliHataTur | null): string | null {
  // canlıda yalnız kip: anlık hâli (bağlanıyor, dinliyor, konuşuyor) mikrofonun altındaki yazı söyler; aynı şey iki yerde yazılmaz
  if (kip === "canli") return canli === "bitti" ? null : "Canlı ses";
  if (kip === "yazili") return neden ? YAZILI_NEDEN[neden] : null;
  return null; // hazır konuşmanın notu ekranda zaten var (`HazirNot`)
}

export function PartnerKipYazisi({ kip, canli, neden }: { kip: PartnerKip; canli: CanliKip | null; neden: CanliHataTur | null }) {
  const yazi = partnerKipYazisi(kip, canli, neden);
  if (!yazi) return null;
  return <p class={`kit-partner-kip ${kip}`} data-test="partner-kip" data-kip={kip} data-canli={canli ?? ""} data-neden={neden ?? ""} role="status" aria-live="polite">
    {kip === "canli" && <i class="kit-partner-kip-nokta" aria-hidden="true" />}<span>{yazi}</span></p>;
}

/** Bas-konuş mikrofonu (kitin 108 px halkası): basılı tut → dinler, bırak → karşıdaki yanıtlar. Klavyede boşluk ya da Enter. */
export function CanliMikrofon({ kip, ad, onBas, onBirak }: { kip: CanliKip; ad: string; onBas: () => void; onBirak: () => void }) {
  const hal: MikHal = kip === "dinliyor" ? "dinliyor" : kip === "baglaniyor" || kip === "yeniden_baglaniyor" ? "isliyor" : "hazir";
  const yazi = kip === "dinliyor" ? "Dinliyorum; bitince bırak" : kip === "karsi_konusuyor" ? `${ad} konuşuyor`
    : hal === "isliyor" ? "Bağlanıyor…" : "Basılı tut ve konuş";
  return <div class="kit kit-tani kit-partner-canli-mik" data-test="canli-mik" data-durum={kip} style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
    onPointerDown={(e) => { e.preventDefault(); onBas(); }} onPointerUp={onBirak} onPointerCancel={onBirak} onPointerLeave={onBirak}
    onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); onBas(); } }}
    onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") onBirak(); }}
    onContextMenu={(e) => e.preventDefault()}>
    <Mikrofon hal={hal} onBas={() => undefined} yazi={yazi} />
  </div>;
}
