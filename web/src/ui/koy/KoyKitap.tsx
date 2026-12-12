/**
 * K-14b Köy (kitap yolu açıkken eski dükkân listesinin yerine; hedef 10) ve Mekân (hedef 11). Köy "kullan"dır: her ünite bir mekân
 * açar, mekânda o ünitenin konuşmaları partner ekranıyla (K-6b; ekrana dokunulmaz) oynanır, sonuç yıldıza ve kelime merdiveninin
 * 6. basamağına yazılır. Veri rafta `kitap/koy.json` (K-14a); yoksa Köy yalnız Bahçe kısayoluyla ve "ilk mekân" satırıyla çalışır.
 * Gelen arama (K-14e) ile Radyo, Kino, Sözlük (K-14d) bu işte yok.
 */
import { useEffect, useMemo, useState } from "preact/hooks";
import { useApp } from "../../state.ts";
import { KOY_ADI } from "../../core/koy.ts";
import { haptic } from "../../services/haptics.ts";
import { efekt } from "../../services/efekt.ts";
import { merdivenOku } from "../../services/tekrar.ts";
import { vadeliMi } from "../../core/merdiven.ts";
import { bitenUniteler, konusmaBitti, koyOku, yildizOku } from "../../services/koyKitap.ts";
import { konusmaAdimi, mekanKaliplari, mekanKartlari, mekanKonusmalari, mekanAcik, konusmaAcik, uniteEtiketi, type KoyDosya, type KoyKonusma, type KoyMekan, type Yildizlar } from "../../core/koyKitap.ts";
import { KoyKonusmaSatiri, KoyMekanBasi, KoyMekanKarti, KoySatir, RauteYildiz } from "../kitap/kit/koy.tsx";
import { AnaEylem, Cip, Konfeti } from "../kitap/kit/index.ts";
import { AdimKabugu } from "../kitap/AdimKabugu.tsx";
import { PartnerGovde } from "../kitap/govdeler.tsx";
import type { Cevap } from "../../core/kitapOyna.ts";
import { karakterBul } from "../tasarim/secim.ts";

type Veri = { d: KoyDosya | null; biten: Set<string>; y: Yildizlar; vadeli: number };
const BOS_BITEN = new Set<string>();

/** Köy verisi, biten üniteler, yıldızlar, Bahçe'nin bekleyen sayısı; hiçbiri ekranı bekletmez (hata → boş) */
function useKoy(): Veri | null {
  const [v, setV] = useState<Veri | null>(null);
  useEffect(() => {
    let canli = true;
    void (async () => {
      const [d, biten, y, m] = await Promise.all([koyOku(), bitenUniteler().catch(() => BOS_BITEN), yildizOku().catch(() => ({})), merdivenOku().catch(() => ({}))]);
      const simdi = new Date();
      const vadeli = Object.values(m).filter((k) => k.basamak < 6 && vadeliMi(k, simdi)).length;
      if (canli) setV({ d, biten, y, vadeli });
    })();
    return () => { canli = false; };
  }, []);
  return v;
}

function KoyCatisi() {
  return <svg aria-hidden="true" width="150" height="48" viewBox="0 0 150 48">
    <path class="kit-koy-cati" d="M0 48V34l14-10 14 10v14zM34 48V26l16-12 16 12v22zM72 48V10l8-10 8 10v38zM94 48V30l13-9 13 9v18zM126 48V36l12-8 12 8v12z" />
    <rect class="kit-koy-pencere" x="46" y="32" width="8" height="16" /><rect class="kit-koy-pencere" x="77" y="18" width="6" height="8" /><rect class="kit-koy-pencere sicak" x="103" y="34" width="8" height="8" />
  </svg>;
}

export function KoyKitapEkrani() {
  const { toast } = useApp();
  const v = useKoy();
  const kartlar = useMemo(() => (v?.d ? mekanKartlari(v.d, v.biten, v.y) : []), [v]);
  const acikVar = kartlar.some((k) => k.hal !== "kilitli");
  return (
    <div class="kit-koy-sayfa" data-test="koy-kitap" aria-busy={v ? undefined : "true"}>
      <header class="kit-koy-ust">
        <div><h1 lang="de">{KOY_ADI}</h1><p>Öğrendiğini burada kullan.</p></div>
        <KoyCatisi />
      </header>
      <KoySatir simge="filiz" tur="bahce" test="koy-bahce" href="#/isinma" baslik="Kelime Bahçesi" rozet={v?.vadeli ?? 0}
        alt={v && v.vadeli > 0 ? `Bugün ${v.vadeli} kelime seni bekliyor.` : "Bugün bekleyen kelime yok."} />
      {v && <>
        <h2 class="kit-koy-h2">Konuşma mekânları</h2>
        {v.d && kartlar.length ? <div class="kit-koy-izgara" data-test="koy-izgara">
          {kartlar.map((k) => <KoyMekanKarti key={k.m.id} id={k.m.id} ad={k.m.ad_de} alt={k.alt} hal={k.hal} renk={k.m.renk} href={`#/koy/m/${encodeURIComponent(k.m.id)}`}
            onKilitli={() => { haptic("selection"); toast(`${k.m.ad_de}: ${k.alt}.`); }} />)}
        </div>
          : <p class="kit-koy-bos" data-test="koy-bos"><b>Köy henüz uyuyor</b>İlk mekân Ders 1 bitince açılır.</p>}
        {acikVar && <KoySatir simge="mik" tur="pazar" test="koy-pazar" href="#/koy/s/pazar" baslik={<><span lang="de">Marktplatz</span>: serbest konuş</>} alt="Bildiğin her şeyle konuş; konuyu sen seç." />}
      </>}
    </div>
  );
}

const yuzlerOf = (m: KoyMekan) => [...new Set([m.karakter, ...(m.karakterler ?? [])].filter((x): x is string => !!x && !!karakterBul(x)))];

export function KoyMekanEkrani({ id }: { id: string }) {
  const v = useKoy();
  if (!v) return <div class="kit-koy-mekan" aria-busy="true" data-test="mekan-yukleniyor" />;
  const m = v.d?.mekanlar.find((x) => x.id === id);
  if (!v.d || !m) return <div class="kit-koy-sayfa" data-test="mekan-yok"><p class="kit-koy-bos"><b>Bu mekân bulunamadı</b>Köy'e dönüp başka bir mekân seç.</p><AnaEylem metin="Köy'e dön" onClick={() => { location.hash = "#/koy"; }} test="mekan-yok-don" /></div>;
  const acik = mekanAcik(m, v.biten);
  const ks = acik ? mekanKonusmalari(v.d, m.id, v.biten, v.y) : [];
  const kaliplar = acik ? mekanKaliplari(v.d, m.id, v.biten) : [];
  return (
    <div class="kit-koy-mekan" data-test="koy-mekan-ekrani" data-mekan={m.id}>
      <KoyMekanBasi id={m.id} sahne={m.sahne} ad={m.ad_de} renk={m.renk} yuzler={yuzlerOf(m)} geri="#/koy"
        alt={acik ? `${uniteEtiketi(m.acilis.seviye, m.acilis.unite)} ile açıldı` : `${uniteEtiketi(m.acilis.seviye, m.acilis.unite)} bitince açılır`} />
      {!acik ? <p class="kit-koy-bos" data-test="mekan-kilitli"><b>Bu mekân henüz kapalı</b>{uniteEtiketi(m.acilis.seviye, m.acilis.unite)} bitince burada konuşabilirsin.</p> : <>
        <div class="kit-koy-liste" data-test="mekan-konusmalar" style={{ "--koy-yazi": m.renk.yazi, "--koy-zemin": m.renk.zemin } as Record<string, string>}>
          {ks.map((k) => {
            const y = v.y[k.id];
            return <KoyKonusmaSatiri key={k.id} id={k.id} mekan={m.id} ad={k.ad_tr} yildiz={y?.yildiz ?? 0} arama={k.arama} yeni={!y} href={`#/koy/k/${encodeURIComponent(k.id)}`}
              alt={`${y ? "" : "Yeni · "}${k.arama ? "telefonda · " : ""}en az ${k.en_az_tur} tur`} />;
          })}
        </div>
        {kaliplar.length > 0 && <>
          <h2 class="kit-koy-h2">Burada kullandığın kalıplar</h2>
          <div class="kit-koy-kaliplar" data-test="mekan-kaliplar">{kaliplar.map((p) => <Cip key={p} metin={p} de tur="dogru" simge={undefined} />)}</div>
        </>}
        <div class="kit-koy-alt"><AnaEylem metin="Serbest konuş" onClick={() => { location.hash = `#/koy/s/${encodeURIComponent(m.id)}`; }} test="mekan-serbest" /></div>
      </>}
    </div>
  );
}

/** Serbest konuşmanın açılışı: mekânın bağlamında kısa, doğal bir selam (yapay zekâ cümlesi değil, sabit) */
const SERBEST_ACILIS: Record<string, string> = {
  kurs: "Hallo! Wie war dein Wochenende?", arbeit: "Guten Morgen! Wie geht's dir heute?", kafe: "Hallo! Was darf es sein?", amt: "Guten Tag. Wie kann ich Ihnen helfen?",
  wohnung: "Hallo! Na, wie geht's?", baeckerei: "Guten Morgen! Was darf's sein?", markt: "Hallo! Was möchten Sie heute?", bahnhof: "Guten Tag. Wohin möchten Sie fahren?",
  praxis: "Guten Tag. Was fehlt Ihnen denn?", pazar: "Hallo! Schön, dich zu sehen. Was gibt's Neues?",
};

/** Serbest konuşma: o mekânın (ya da bütün açık mekânların) kalıplarıyla, konusu öğrencide */
export function serbestKonusma(d: KoyDosya, yer: string, biten: ReadonlySet<string>): KoyKonusma | null {
  const m = d.mekanlar.find((x) => x.id === yer);
  const acikM = d.mekanlar.filter((x) => mekanAcik(x, biten));
  if (yer !== "pazar" && (!m || !mekanAcik(m, biten))) return null;
  if (!acikM.length) return null;
  const kaliplar = m ? mekanKaliplari(d, m.id, biten, 4) : acikM.flatMap((x) => mekanKaliplari(d, x.id, biten, 1)).slice(0, 4);
  if (!kaliplar.length) return null;
  const ilk = d.konusmalar.find((k) => konusmaAcik(k, biten) && (!m || k.mekan === m.id));
  const kisi = karakterBul(m?.karakter ?? "")?.ad;
  return {
    id: `serbest:${yer}`, mekan: m?.id ?? "pazar", paket: ilk?.paket ?? "", adim: ilk?.adim ?? "ek-00-serbest", seviye: ilk?.seviye ?? "A1", unite: ilk?.unite ?? 1, arama: false,
    ad_tr: m ? `${m.yer_tr}: serbest konuşma` : "Marktplatz: serbest konuşma",
    durum_tr: m ? `${m.yer_tr}'dasın. ${kisi ? `${kisi} seninle konuşuyor.` : ""} Konuyu sen seç; aşağıdaki kalıplardan birkaçını kullan.`.replace(/\s+/g, " ")
      : "Köyün meydanındasın; bir komşu seni görüp yanına geliyor. Konuyu sen seç; aşağıdaki kalıplardan birkaçını kullan.",
    rol_ogrenci_tr: "Kendin olarak konuşursun.", rol_partner_tr: m ? `${m.yer_tr} çalışanı; kısa cümlelerle cevap verir, soru sorar.` : "Köyden bir komşu; kısa cümlelerle cevap verir, soru sorar.",
    acilis_de: SERBEST_ACILIS[yer] ?? SERBEST_ACILIS.pazar!, hedef_kalip_de: kaliplar, en_az_tur: 4,
  };
}

export function KoyKonusmaEkrani({ id, serbest = false }: { id: string; serbest?: boolean }) {
  const { api, profile } = useApp();
  const v = useKoy();
  const [sonuc, setSonuc] = useState<{ yildiz: number } | null>(null);
  const k = useMemo(() => (!v?.d ? null : serbest ? serbestKonusma(v.d, id, v.biten) : v.d.konusmalar.find((x) => x.id === id && konusmaAcik(x, v.biten)) ?? null), [v, id, serbest]);
  const geri = serbest ? (id === "pazar" ? "#/koy" : `#/koy/m/${encodeURIComponent(id)}`) : k ? `#/koy/m/${encodeURIComponent(k.mekan)}` : "#/koy";
  if (!v) return <div class="kit-koy-mekan" aria-busy="true" data-test="konusma-yukleniyor" />;
  if (!k) return <div class="kit-koy-sayfa" data-test="konusma-yok"><p class="kit-koy-bos"><b>Bu konuşma şimdi açık değil</b>Ünitesini bitirince burada oynayabilirsin.</p><AnaEylem metin="Geri dön" onClick={() => { location.hash = geri; }} test="konusma-yok-don" /></div>;
  if (sonuc) return <div class="kit-koy-sonuc" data-test="koy-sonuc" data-yildiz={sonuc.yildiz}>
    {sonuc.yildiz === 3 && <Konfeti tohum={k.id} />}
    <RauteYildiz n={sonuc.yildiz} boy="buyuk" />
    <h1>{sonuc.yildiz === 3 ? "Üç yıldız!" : sonuc.yildiz === 2 ? "İki yıldız" : "Bir yıldız"}</h1>
    <p>{sonuc.yildiz === 3 ? "Hedef kalıpların hepsini konuşmada kullandın." : "Kullanmadığın kalıpları bir dahaki konuşmada dene; yıldız artar."}</p>
    <AnaEylem metin={serbest && id === "pazar" ? "Köy'e dön" : "Mekâna dön"} onClick={() => { location.hash = geri; }} test="sonuc-don" />
  </div>;
  const adim = konusmaAdimi(k);
  const onCevap = (c: Cevap) => {
    if (c.tur !== "partner") return;
    // önce kayıt, sonra ekran (BASLAT "Önce kayıt")
    konusmaBitti(k, c.kullanilan ?? []).then((r) => { haptic(r.yildiz === 3 ? "success" : "selection"); efekt(r.yildiz === 3 ? "kutlama" : "dogru"); setSonuc({ yildiz: r.yildiz }); },
      () => setSonuc({ yildiz: 1 }));
  };
  return <AdimKabugu adim={adim} seviye={k.seviye} adimSira={0} adimToplam={1} geri={geri} kirpimSrc={null} medyaSrc={{ ses: null, video: null, altyazi: null }}>
    <PartnerGovde g={adim.govde as Extract<typeof adim.govde, { tur: "partner" }>} oge={0} tohum={k.id} kilit={false} hukum={null} onCevap={onCevap} gorunum={null}
      api={api} kisi={{ address: profile?.address }} />
  </AdimKabugu>;
}
