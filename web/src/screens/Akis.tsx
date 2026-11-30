/**
 * AKIS AK-7 durak oynatıcısı — AK-10 4. adımın İSKELETİ (PR'sız; hedef design/TARGET3b). Henüz yönlendirmeye bağlı DEĞİL.
 * Yapı: üstte X + elmas ilerleme (durağın adımları) + "Neden bu?"; ortada adım bileşeni; altta eylem çubuğu (bileşenin kendisi).
 * Bağlı türler: `resimden_sec`, `eslestir` (AK-10 3. adım). Öteki türler, Bahçe'nin `Question` bileşeni `ui/soru/`ya
 * alınınca (AK-7 1. satır) bağlanır; o zamana kadar yer tutucu.
 * Açık işler (4. adımın kabul listesine): genel adlar listesi içerik paketine (kumeDizini istemcide), `halkalar` gun-NN.json'da (İÇ),
 * `policy.akis.gunler` bayrağı ve Yol/Bugün bağlaması, kart kayıtları `srs.review` (source "drill", session "akis@…"),
 * halka sonu ekranı (TARGET3b 6), mini sahne (Ders `Diyalog`), seans halkası (K9).
 */
import { cerceveIpucu, cerceveSozluk } from "../core/ipucu.ts";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { Rich } from "../ui/rich.tsx";
import { hucreDili, sikTablo, tabloBol } from "../core/tablo.ts";
import { bilinmeyenler, kalipOrtu, kalipSecenekleri, kalipToks, kumeDizini, toks, YUVA, type Drill, type Lexeme, type LearnerItem, type SerbestKonus } from "@dw/shared";
import { loadDilNoktalari, loadFoto, loadGenelAdlar, loadResim, loadLexicon, loadM1Gun, loadTemeller, loadWorld, type FotoKayit } from "../services/content.ts";
import { oncekiBilinen } from "../services/onceki.ts";
import { getMeta, itemsMap, putItems, setMeta } from "../data/db.ts";
import { review, yakinTekrar } from "../core/srs.ts";
import { adimXpVer, bahceTamam, gocXpVer, gunBittiYaz, soruXpVer } from "../services/ilerleme.ts";
import { personalizeDeep } from "../core/persona.ts";
import { useApp } from "../state.ts";
import { akisGunu, DIL_NOKTASI, GUN_SINAVI, KIP, planGun, SERBEST_KONUS } from "../core/akis.ts";
import { SerbestKonusAdimi } from "../ui/soru/SerbestKonus.tsx";
import { konusmaYaz, serbestKonusAcik } from "../services/konusma.ts";
import { hakkimdaKaydet, hakkimdaYukle } from "../services/hakkimda.ts";
import type { Hakkimda } from "../core/persona.ts";
import type { ProfilDegerleri } from "../core/serbestKonus.ts";
import { akisAnahtar, yeniKayit } from "../core/akisKayit.ts";
import { ProgressHeader } from "../ui/kit.tsx";
import { ErrorPanel, Loading } from "../ui/components.tsx";
import type { Adim, Durak } from "../core/akis.ts";
import { durakGecisi, halkaOzeti, ilerle, simdiki, type AdimSonucu, type AkisKaydi } from "../core/akisKayit.ts";
import { tekrarSorusu } from "../core/tekrarSoru.ts";
import { ESLESTIR_EN_AZ, resimSecenekleri, tohumluRng } from "../core/halkaTur.ts";
import { ikinciTurVar, ilerlemeAnahtari } from "../core/medya.ts";
import { gocYedekAnahtar, kayitGoc, parcaPayi, planBol } from "../core/durakBol.ts";
import { XP } from "../core/gun.ts";
import { ResimSec } from "../ui/soru/ResimdenSec.tsx";
import { Eslestir } from "../ui/soru/Eslestir.tsx";
import { ActionBar, ListenButton } from "../ui/kit.tsx";
import { Question } from "../ui/soru/Soru.tsx";
import { DrillView } from "../ui/drill.tsx";
import { BoslukAdimi, KalipAdimi, SahneAdimi, TanitAdimi, UretAdimi, YapbozAdimi, type CumleBilgi, type SahneVeri } from "../ui/soru/AkisAdim.tsx";
import { meaningOptions, pathOf, siradakiEx, type QType, type Yakinlik } from "../core/garden.ts";
import { boslukDoldur, eskiDoldurma } from "../core/ikiParca.ts";

/** Bahçe soru bileşeninin karşıladığı tek kartlı adım türleri */
const SORU = new Set<string>(["listen_meaning", "article", "colloc"]);
import { Icon } from "../ui/icons.tsx";
import { donus } from "../services/gezinme.ts";

export interface AkisOynaticiProps {
  kayit: AkisKaydi;
  lex: ReadonlyMap<string, Lexeme>;
  harita: Readonly<Record<string, FotoKayit>>;
  /** kart → Noto Emoji (PM-081 B) */
  emojiHarita: Readonly<Record<string, FotoKayit>>;
  /** cümle/kalıp çözümü ve K10 ipucu (ekran kurar) */
  baglam: AkisBaglam;
  /** kayıt değişti (çağıran `akis:<gün>`e yazar); `eski`: biten durağın eski ilerleme anahtarı (AK-6) */
  kaydet: (k: AkisKaydi, eski: string | null, atla: boolean) => void;
  cik: () => void;
}

/** Adımsız durağın var olan ekranı ve bitiş anahtarı (AK-6): ses/video → medya, prova, okuma */
export interface DurakHedef { href: string; /** hepsi bitince durak biter (ses durağında günün bütün sesleri) */ anahtarlar: string[] }

/** Planın cümlesinden ekranda çözülenler: Türkçe + kabul (halka görev cümleleri → kart örnekleri), kalıbın Türkçesi, K10 ipucu */
/** Dil noktası durağının gövdesi (grammar.json / dn-HH.json biçimi; PM-092 md. 1) */
export interface DilNoktasiVeri { h_tr: string; tr: string; table?: { head: string[]; rows: string[][] }; ex: { de: string; tr: string }[] }

export interface AkisBaglam { dilNoktasi: (id: string) => DilNoktasiVeri | undefined; gorev: (dersId: string) => string | undefined; hatirlatma: (dersId: string, adimId: string) => { de: string; tr: string }[]; adGerekli: (a: Adim) => boolean; tablo: (dersId: string) => { baslik_tr: string; sutunlar: string[]; satirlar: string[][] } | undefined; kalipOrnek: (kalip: string, d: Durak, adimId: string) => CumleBilgi[]; yakin: (adimId: string, d: Durak) => Yakinlik; teach: (dersId: string, oge: string) => { de: string; tr: string; ipucu?: string } | undefined; hedef: (d: Durak) => DurakHedef | null; cumle: (de: string) => CumleBilgi; sahne: (satirlar: string[]) => SahneVeri | undefined; isaretli: (de: string, adimId: string) => { sozcuk: string; tr?: string }[]; vurgu: (kart: string) => string[]; drill: (dersId: string, oge: string) => Drill | undefined; kalipTr: (de: string) => string; ipucu: (sozcuk: string, cumle?: { de: string; tr: string }, basta?: boolean, konum?: number) => string | undefined; gordu: (sozcukler: string[]) => void;
  /** PM-148 serbest konuşma: günün maddesi, profil yuvaları (yalnız cihazda) ve konuşma kaydı (karar 4) */
  serbest: (oge: string) => SerbestKonus | undefined; profil: ProfilDegerleri; konustu: (adimId: string, sesli: boolean) => void; profilKaydet: (v: Hakkimda) => Promise<void>;
  /** kartın cihazdaki kaydı (tekrar adımının soru türü vadesi gelen yoldan; D-1 P0-1) */
  kartKaydi: (id: string) => LearnerItem | undefined }

export function AkisOynatici({ kayit, lex, harita, emojiHarita, baglam, kaydet, cik }: AkisOynaticiProps) {
  const [neden, setNeden] = useState(false);
  const son = useRef<string | null>(null);
  /** az önce biten halka (halka sonu ekranı; TARGET3b 6) */
  const [ozet, setOzet] = useState<{ durak: Durak; kayit: AkisKaydi } | null>(null);
  const s = simdiki(kayit);
  if (ozet) return <HalkaSonu parca={ozet.durak.bolum} ozet={halkaOzeti(ozet.kayit, ozet.durak)} lex={lex} sonraki={ozet.kayit.plan.duraklar[ozet.kayit.durak]} gun={{ biten: ozet.kayit.biten.length, toplam: ozet.kayit.plan.duraklar.length }}
    devam={() => setOzet(null)} mola={cik} />;
  // gün bitti: çıkmaz sayfa yok — tek birincil eylem Bugün'e döner; gün sonu özeti (kurduğun cümle, yeni kelimeler) orada (#58 B3)
  if (!s) return (
    <section class="stack fade" data-test="akis-bitti">
      <div class="kicker icerik" style={{ color: "var(--accent)" }}>Gün sonu</div>
      <h2 style={{ margin: 0 }}>Bugünün durakları bitti</h2>
      <p class="muted" style={{ margin: 0 }}>Bugün kurduğun cümleyi ve yeni kelimelerini Bugün ekranında görürsün.</p>
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-bugune" onClick={() => { location.hash = "#/today"; }}>Bugün'e dön</button></ActionBar>
    </section>
  );
  /** `atla`: adımsız durak "şimdi geç" ile geçildi — o durağın anahtarı yazılmaz (öğrenci sonra yine ulaşır; inceleme #184 P1-2) */
  const bitir = (sonuc: Omit<AdimSonucu, "adim">[], atla = false) => {
    // çift dokunuşta aynı adım iki kez işlenmez (inceleme #184 P2)
    if (son.current === s.adim.id) return; son.current = s.adim.id;
    const r = ilerle(kayit, sonuc); setNeden(false);
    if (s.durak.tur === "halka" && r.kayit.durak !== kayit.durak) setOzet({ durak: s.durak, kayit: r.kayit });
    kaydet(r.kayit, atla ? null : r.yazilacak, atla);
  };
  return (
    <section class="stack" data-test="akis" data-durak={s.durak.id} data-adim={s.adim.id} data-tur={s.adim.tur}>
      <header class="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
        <button class="iconbtn plain" aria-label="Kapat" data-test="akis-cik" onClick={cik}><Icon name="x" /></button>
        {/* PM 7055715440 md. 1: en çok 8 adımda elmas, fazlasında dolan çubuk (yapılanla kalan ayırt edilsin) */}
        {s.toplam <= 8
          ? <div class="akis-elmaslar" role="progressbar" aria-label="Durağın adımları" aria-valuemin={0} aria-valuemax={s.toplam} aria-valuenow={s.sira}>
              {Array.from({ length: s.toplam }, (_, i) => <i class={`akis-elmas${i < s.sira ? " dolu" : i === s.sira ? " simdi" : ""}`} />)}
            </div>
          : <div class="akis-cubuk" role="progressbar" aria-label="Durağın adımları" aria-valuemin={0} aria-valuemax={s.toplam} aria-valuenow={s.sira} data-test="akis-cubuk"><i style={{ width: `${Math.round((s.sira / s.toplam) * 100)}%` }} /></div>}
        <button class="ikincil-eylem tiny" style={{ flex: "none", whiteSpace: "nowrap" }} data-test="akis-neden" aria-expanded={neden} onClick={() => setNeden((x) => !x)}>Neden bu?</button>
      </header>
      {neden && <p class="small muted" data-test="akis-neden-metin" style={{ margin: 0 }}>{s.adim.neden}</p>}
      <AdimGovdesi key={s.adim.id} adim={s.adim} durakOf={() => s.durak} lex={lex} harita={harita} emojiHarita={emojiHarita} baglam={baglam} tohum={`${kayit.plan.tohum}|${s.adim.id}`} bitir={bitir} />
    </section>
  );
}

function AdimGovdesi({ adim, durakOf, lex, harita, emojiHarita, baglam, tohum, bitir }: { adim: Adim; durakOf: (a: Adim) => Durak; lex: ReadonlyMap<string, Lexeme>; harita: Readonly<Record<string, FotoKayit>>; emojiHarita: Readonly<Record<string, FotoKayit>>; baglam: AkisBaglam; tohum: string; bitir: (s: Omit<AdimSonucu, "adim">[], atla?: boolean) => void }) {
  // kancalar koşulsuz en üstte (adımsız durağın erken dönüşünden önce)
  const kartlar = adim.kartlar.map((k) => lex.get(k)).filter((x): x is Lexeme => !!x);
  const [gorselYok, setGorselYok] = useState(false);
  // PM 7059008858 md. 5: dörtlü tek üslupta — önce dört fotoğraf, olmazsa dört emoji (karışık dörtlü yok)
  const resim = useMemo(() => {
    if (adim.tur !== "resimden_sec" || !kartlar[0]) return null;
    for (const h of [harita, emojiHarita]) { const q = resimSecenekleri(kartlar[0], [...lex.values()], h, tohum); if (q) return { soru: q, h }; }
    return null;
  }, [adim.id]);
  const soru = resim?.soru ?? null;
  // vadesi gelen kartın tekrarı (AK-2.6; D-1 P0-1): vadesi gelen yolun sorusu, Bahçe'nin soru bileşeniyle; tohumlu (yeniden açılışta aynı soru)
  const tekrar = useMemo(() => {
    const l0 = kartlar[0];
    if (adim.tur !== "tekrar" || !l0) return null;
    const yakin = baglam.yakin(adim.id, durakOf(adim)), it = baglam.kartKaydi(l0.id);
    const anlamYok = meaningOptions(l0, [...lex.values()], () => 0.5, yakin).opts.length < 3;
    const q = tekrarSorusu(l0, it, new Date(), tohumluRng(tohum), { anlamYok });
    return q && { ...q, l: l0, yakin, ex: siradakiEx(it) };
  }, [adim.id]);
  // PM 7055715440 md. 3 (D-122): ad girilmemişse adlı cümle sorulmaz/gösterilmez; `_adsiz` biçimi gelene kadar o madde geçilir (sonuç yazılmaz)
  const adli = baglam.adGerekli(adim);
  useEffect(() => { if (adli) bitir([]); }, [adim.id]);  // atla değil: durağın son adımıysa durak anahtarı yine yazılır (inceleme #186 P2-1)
  if (adli) return null;
  // adımsız durak (ses, video, prova, okuma): var olan ekrana gider, dönüşte akış ilerler (AK-6)
  if (durakGecisi(adim)) return <DurakGecis adim={adim} tur={durakOf(adim).tur} baslik={durakOf(adim).title_tr} dk={durakOf(adim).tahmini_dk} hedef={baglam.hedef(durakOf(adim))} bitir={() => bitir([], true)} />;
  if (adim.tur === "eslestir" && kartlar.length >= ESLESTIR_EN_AZ) return <Eslestir kartlar={kartlar} tohum={tohum} onBitti={bitir} />;
  // görsel gelmezse (çevrimdışı, önbellekte yok) resimden seç o adımda dinle-anlam sorusuna düşer (tek doğru cevap; inceleme #183 P1-2)
  if (adim.tur === "resimden_sec" && soru && !gorselYok) return <ResimSec soru={soru} lex={lex} harita={resim!.h} onYok={() => setGorselYok(true)} onBitti={(ok) => bitir([{ kart: soru.kart, dogru: ok }])} />;
  // serbest konuşma (PM-148): kart sonucu yok; yalnız mikrofonla yapıldıysa konuşma sayılır (karar 4)
  if (adim.tur === "serbest_konus" && adim.ders?.id === SERBEST_KONUS) {
    const k = baglam.serbest(adim.ders.oge);
    if (k) return <SerbestKonusAdimi key={adim.id} k={k} profil={baglam.profil} onProfil={baglam.profilKaydet} onBitti={(sesli) => { baglam.konustu(adim.id, sesli); bitir([]); }} />;
    // eski planın maddesi içerikten kalktıysa boş kart yok: adım kendiliğinden geçer (inceleme #281 P2-3)
    return <Gec bitir={() => bitir([])} />;
  }
  if (adim.tur === "tekrar") {
    // sorulamayan kart (kartı içerikten kalkmış, ya da hiçbir soru türü yok): boş kart yok, kanıt yok, adım kendiliğinden geçer
    if (!tekrar) return <Gec bitir={() => bitir([])} />;
    const t = tekrar;
    return <div class="akis-soru" data-test="akis-tekrar" data-tekrar-yol={t.yol}><Question key={adim.id} akis q={{ lexId: t.l.id, type: t.tip, ex: t.ex }} l={t.l} all={[...lex.values()]} yakin={t.yakin}
      onDone={(r, _o, _e, m) => bitir([{ kart: t.l.id, dogru: r.ok, yol: m?.tip ? pathOf(m.tip) : t.yol }])} /></div>;
  }
  // dersin alıştırma maddesi (K8 `kaynak: "ders"`): Ders oynatıcısının bileşeniyle, aynı denetimle
  const drill = adim.ders ? baglam.drill(adim.ders.id, adim.ders.oge) : undefined;
  if (drill && adim.tur !== "kalip" && adim.tur !== "tanit") return <div class="akis-soru"><DrillView key={adim.id} d={drill} onDone={(r) => bitir(adim.kartlar.map((kart) => (r === "claimed" ? { kart, dogru: false, kanit: false as const } : { kart, dogru: r === "correct" })))} /></div>;
  // halka cümlesiyle çalışan adımlar (TARGET3c 1–3): cümle planlayıcının kapıdan geçirdiği cümle
  const hepsi = (ok: boolean) => bitir(adim.kartlar.map((kart) => ({ kart, dogru: ok })));
  // halka cümlesi her zaman planın kapıdan geçirdiği cümledir; Bahçe sorusuna düşülmez (inceleme #184 P0: düşünce kendi cümlesini seçiyordu)
  const b = adim.cumle ? baglam.cumle(adim.cumle) : null;
  if (b && (adim.tur === "tr_de" || adim.tur === "soyle" || adim.tur === "dikte"))
    return <UretAdimi key={adim.id} bilgi={b} kip={adim.tur === "dikte" || !b.tr ? "duy" : adim.tur === "soyle" ? "soyle" : "yaz"} onBitti={hepsi} />;
  if (b && adim.tur === "order")
    return <YapbozAdimi key={adim.id} bilgi={b} tohum={tohum} ipucu={baglam.ipucu} onBitti={(ok, notr) => { baglam.gordu(b.de.split(/\s+/)); if (notr) bitir(adim.kartlar.map((kart) => ({ kart, dogru: false, kanit: false as const }))); else hepsi(ok); }} />;
  if (b && adim.tur === "gap") {
    const l0 = kartlar[0];
    return <BoslukAdimi key={adim.id} bilgi={b} bosluk={l0 ? [l0.de, ...(l0.forms ?? []).map((f) => f.answer)] : []} formlar={l0?.forms ?? []} onBitti={hepsi} />;
  }
  // dil noktası durağı (`gr:`/`dn:`; PM 7087668356 md. 7): başlık, açıklama, tablo, sesli örnekler; soru yok
  if (adim.ders?.oge === DIL_NOKTASI) {
    const n = baglam.dilNoktasi(adim.ders.id);
    if (n) return <DilNoktasiAdimi n={n} onBitti={() => bitir([])} />;
  }
  // dil noktasının tablo ve hatırlatma öğesi: dersin öğretim öğesi (iç tür adı ekranda görünmez; inceleme #184 P1-4)
  if (adim.tur === "tablo" && adim.ders) {
    const tb = baglam.tablo(adim.ders.id);
    if (tb) return (
      <section class="stack fade" data-test="akis-tablo">
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Dil noktası</div>
        <h2 style={{ margin: 0 }}>{tb.baslik_tr}</h2>
        <AkisTablo sutunlar={tb.sutunlar} satirlar={tb.satirlar} />
        <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => bitir([])}>Anladım</button></ActionBar>
      </section>);
  }
  // dersin görevi: gerçek hayatta yapılacak iş (değerlendirme yok)
  if (adim.ders?.oge === "gorev") {
    const g = baglam.gorev(adim.ders.id);
    if (g) return (
      <section class="stack fade" data-test="akis-gorev">
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Bugünün görevi</div>
        <h2 style={{ margin: 0 }}><Rich text={g} /></h2>
        <p class="small muted" style={{ margin: 0 }}>Bunu bugün gerçek hayatta bir kez dene.</p>
        <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => bitir([])}>Tamam</button></ActionBar>
      </section>);
  }
  // dil noktasının ikinci parçasına giriş: ilk parçada görülenlerin kısa hatırlatması
  if (adim.ders?.oge === "hatirlatma") {
    const h = baglam.hatirlatma(adim.ders.id, adim.id);
    // hatırlatacak öğe yoksa boş kart gösterilmez: adım kendiliğinden geçer (fark doğrulaması #186 Y-P2-6)
    if (!h.length) return <Gec bitir={() => bitir([])} />;
    return (
      <section class="stack fade" data-test="akis-hatirlatma">
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Hatırla</div>
        <h2 style={{ margin: 0 }}>İlk parçada bunları gördün</h2>
        <section class="card stack" style={{ gap: 6 }}>{h.map((x) => <div><b lang="de">{x.de}</b><br /><span class="small muted">{x.tr}</span></div>)}</section>
        <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => bitir([])}>Devam et</button></ActionBar>
      </section>);
  }
  if (adim.tur === "tablo" || adim.tur === "hatirlat") {
    const t = adim.ders ? baglam.teach(adim.ders.id, adim.ders.oge) : undefined;
    return (
      <section class="stack fade" data-test="akis-dil-oge">
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Dil noktası</div>
        {t ? <><div class="de-lg" lang="de">{t.de}</div><p class="small muted" style={{ margin: 0 }}>{t.tr}</p>{t.ipucu && <p class="small" style={{ margin: 0 }}>{t.ipucu}</p>}</>
          : <p style={{ margin: 0 }}>{adim.neden}</p>}
        <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => bitir([])}>Anladım</button></ActionBar>
      </section>);
  }
  if (adim.tur === "kalip" && adim.cumle) {
    const parcalar = adim.cumle.split(/\s[–—]\s/);
    return <KalipAdimi key={adim.id} kalip={parcalar.map((de) => ({ de, tr: baglam.kalipTr(de) }))} ornekler={baglam.kalipOrnek(adim.cumle, durakOf(adim), adim.id)} onBitti={() => hepsi(true)} />;
  }
  // mini sahne (TARGET3b 5, K6)
  if (adim.tur === "sahne" && adim.satirlar) { const sv = baglam.sahne(adim.satirlar); if (sv) return <SahneAdimi key={adim.id} sahne={sv} onBitti={hepsi} />; }
  // yeni kelime (TARGET3b 2): planın seçtiği cümleyle; cümlesiz tanıtımda Bahçe'nin tanıtımı
  if (adim.tur === "tanit" && kartlar[0] && adim.cumle && baglam.cumle(adim.cumle).tr) {
    const l0 = kartlar[0];
    return <TanitAdimi key={adim.id} bilgi={baglam.cumle(adim.cumle)} kelime={l0.art && l0.pos === "noun" ? `${l0.art} ${l0.de}` : l0.de} tr={l0.tr}
      vurgu={baglam.vurgu(l0.id)} isaretli={baglam.isaretli(adim.cumle, adim.id)} onBitti={() => hepsi(true)} />;
  }
  // Bahçe'nin soru bileşeni (AK-7 ortak): tanıtım ve tek kartlı soru türleri; cümle, kartın örneklerinden seçilir (planlayıcının seçtiği)
  const l = kartlar[0];
  if (l && (adim.tur === "tanit" || SORU.has(adim.tur) || adim.tur === "resimden_sec" || adim.tur === "tr_de" || adim.tur === "gap" || adim.tur === "order" || adim.tur === "soyle" || adim.tur === "dikte")) {
    const ex = Math.max(0, l.examples.findIndex((e) => e.de === adim.cumle));
    const tur: QType = adim.tur === "tanit" || !(SORU.has(adim.tur) || adim.tur === "tr_de") ? "listen_meaning" : (adim.tur as QType);
    const yakin = baglam.yakin(adim.id, durakOf(adim)), hepsiL = [...lex.values()];
    // akışta çeldirici yalnız halkadan ve bilinenlerden: 3 şık çıkmıyorsa anlam sorusu sorulmaz, kart tanıtımla dinlenir, kanıt yazılmaz (inceleme #186 P1-1)
    const azSik = adim.tur !== "tanit" && tur === "listen_meaning" && meaningOptions(l, hepsiL, () => 0.5, yakin).opts.length < 3;
    const tanit = adim.tur === "tanit" || azSik;
    return <div class="akis-soru" data-az-sik={azSik ? "1" : undefined}><Question key={adim.id} akis q={{ lexId: l.id, type: tur, intro: tanit, ex }} l={l} all={hepsiL}
      yakin={yakin}
      onTanitimBitti={tanit ? () => bitir(azSik ? [] : [{ kart: l.id, dogru: true }]) : undefined}
      onDone={(r) => bitir([{ kart: l.id, dogru: r.ok }])} /></div>;
  }
  // İSKELET: bileşeni olmayan tür. Soru sorulmadı: kart kaydına HİÇBİR kanıt yazılmaz (D-1 P0-1: eskiden `dogru: true` yazıyordu)
  return (
    <section class="card stack" data-test="akis-yer-tutucu">
      <div class="kicker icerik">{adim.kaynak === "ders" ? "Dil noktası" : "Sıradaki adım"}</div>
      {adim.cumle && <div class="de-lg" lang="de">{adim.cumle}</div>}
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={() => bitir([])}>Devam et</button></ActionBar>
    </section>
  );
}

/**
 * `#/akis/<gün>`: akış günü (AK-1). Plan bir kez kurulur ve `akis:<gün>`de konumla saklanır; yarıda kalan gün aynı planla sürer (AK-6).
 * Kart sonuçları `srs.review`'a gider (source "drill", session "akis@<gün>"); kip → yol: gör/duy edilgen, kur/söyle etkin.
 * 4a: eski ilerleme anahtarları (Yol, Bugün) ve Bugün/Yol bağlaması 4b'de.
 */
export function AkisEkrani({ day }: { day: number }) {
  const { profile, toast } = useApp();
  const [v, setV] = useState<{ kayit: AkisKaydi; lex: Map<string, Lexeme>; harita: Record<string, FotoKayit>; emojiHarita: Record<string, FotoKayit>; items: Map<string, LearnerItem>; baglam: AkisBaglam } | null | "degil">(null);
  const [hata, setHata] = useState<string | null>(null);
  useEffect(() => {
    void (async () => {
      try {
        const [gun, { lexemes }, temel, world, genel, harita, dilNoktalari, emojiHarita] = await Promise.all([loadM1Gun(day), loadLexicon(), loadTemeller(), loadWorld(), loadGenelAdlar(), loadFoto(), loadDilNoktalari(), loadResim()]);
        if (!akisGunu(gun)) { setV("degil"); return; }
        const lex = new Map(lexemes.map((l) => [l.id, l]));
        const ids = [...new Set([...gun.yeni_kartlar, ...lexemes.filter((l) => l.card !== false).map((l) => l.id)])];
        const items = await itemsMap(ids);
        // K(t): dosyalı önceki gün cihazda görülenle, dosyasız gün kesin tablodan (PM-100 md. 2); dil noktaları kume dizininde (PM-092 md. 1)
        const onceki = await oncekiBilinen(day, items);
        const dizin = kumeDizini(lexemes, temel, world, genel, [...dilNoktalari.values()]);
        // PM-192 göç (`kayitGoc`, istisna fırlatmaz): bölünmemiş eski kayıt parçalı olur (biten durağın parçaları biter, yarım durak
        // kaldığı parçadan sürer); eskiden yarım olan durağın göçle biten parçaları puan payını bir kez, tarihsiz alır (seri ve bugünkü
        // sayaçlar değişmez). Bozuk ya da tanınmayan kayıt yazılmadan önce bir kez yedeklenir (kanıt silinmez).
        const ham = await getMeta<unknown>(akisAnahtar(day));
        const g = kayitGoc(ham);
        if (g.yedek && !(await getMeta(gocYedekAnahtar(day)))) await setMeta(gocYedekAnahtar(day), ham);
        let kayit = g.kayit;
        if (kayit && g.yaz) await setMeta(akisAnahtar(day), kayit);
        for (const p of g.tamamlanan) void gocXpVer(`akis:${day}:${p.id}`, parcaPayi(p, XP.adim));
        if (!kayit) {
          const plan = planGun({ gun, dersler: new Map(temel.map((t) => [t.id, t])), dizin, items, oncekiKartlar: onceki.kartlar, dilNoktalari,
            bitenDersler: onceki.dersler, tohum: `akis:${day}`, simdi: new Date(), serbestKonus: serbestKonusAcik(),
            gorselli: new Set([...Object.keys(harita), ...Object.keys(emojiHarita)].filter((k) => k.endsWith("#kart")).map((k) => k.slice(0, -"#kart".length))) });
          if (!plan) { setV("degil"); return; }
          kayit = yeniKayit(planBol(plan)); await setMeta(akisAnahtar(day), kayit);
        }
        // cümle bilgisi: halka görev cümleleri (Türkçe + kabul ≥ 3) → kart örnekleri; kalıp Türkçesi: halka kalıpları → ders teach
        const cumleler = new Map<string, CumleBilgi>();
        for (const l of lexemes) for (const e of l.examples) if (!cumleler.has(e.de)) cumleler.set(e.de, { de: e.de, tr: e.tr, accepted: [e.de], dinamik: true });
        // kartın biçim cümleleri: planlayıcının boşluk adımı `form.de`yi cevabıyla doldurup sorar (inceleme #184 P0)
        // iki parçalı boşluk (DENETİM-A1 P1-1): her "___" kendi parçasıyla; cihazda kalmış eski plandaki hatalı cümle de doğrusuna bağlanır
        for (const l of lexemes) for (const f of l.forms ?? []) {
          const de = boslukDoldur(f.de, f.answer); if (de === null) continue;
          const bilgi = cumleler.get(de) ?? { de, tr: f.tr ?? "", accepted: [de], dinamik: true };
          cumleler.set(de, bilgi);
          const eski = eskiDoldurma(f.de, f.answer); if (eski !== de && !cumleler.has(eski)) cumleler.set(eski, bilgi);
        }
        for (const h of gun.halkalar) for (const g of h.gorev_cumleleri) cumleler.set(g.de, { de: g.de, tr: g.tr, accepted: [g.de, ...g.accepted] });
        const kaliplar = new Map<string, string>();
        for (const t of temel) for (const x of t.teach) kaliplar.set(x.de, x.tr);
        for (const h of gun.halkalar) for (const k of h.kaliplar ?? []) { const de = k.de.split(/\s[–—]\s/), tr = k.tr.split(/\s[–—]\s/); de.forEach((d, i) => kaliplar.set(d, tr[i] ?? k.tr)); kaliplar.set(k.de, k.tr); }
        // K10: kartsız küçük sözcüğün Türkçesi yapbozda ilk iki görüşte (sayaç cihazda)
        // eş yazılışlı çerçeve sözcüğü (als, denn, sie): harita büyük/küçük harfe duyarlı, anlam cümleye göre (D-2b P1-2, #332)
        const cerceveS = cerceveSozluk(lexemes);
        const cerceve = cerceveS.kucuk;
        const k10 = (await getMeta<Record<string, number>>("akis:k10")) ?? {};
        const kisi = { name: profile.displayName, address: profile.address };
        const hk = await hakkimdaYukle();
        const bittiMi = async (k: string) => { const m = await getMeta<{ bitti?: unknown; ilkBitti?: unknown }>(k); return !!(m && (m.bitti || m.ilkBitti)); };
        const sesler = gun.sesler.map((x) => x.id);
        const sesBitti = new Set<string>(), sesBitti1 = new Set<string>(), sesBitti2 = new Set<string>();
        for (const id of sesler) { if (await bittiMi(`m1:medya:${id}`)) sesBitti.add(id); if (await bittiMi(ilerlemeAnahtari(id, "ilk"))) sesBitti1.add(id); if (await bittiMi(ilerlemeAnahtari(id, "ikinci"))) sesBitti2.add(id); }
        const hedef = (d: Durak): DurakHedef | null => {
          if (d.tur === "prova") return { href: `#/prova/${day}`, anahtarlar: [`m1:prova:${day}`] };
          if (d.tur === "okuma") return { href: `#/okuma/${day}`, anahtarlar: [`m1:okuma:${day}`] };
          if (d.tur === "video" && gun.video) return { href: `#/m1/${day}/${encodeURIComponent(gun.video.id)}`, anahtarlar: [`m1:medya:${gun.video.id}`] };
          // ses durağı günün bütün seslerini kapsar; sıradaki bitmemiş sese gider (inceleme #184 P1-3). İki tur (PM-097 md. 1):
          // ilk tur bütün sesler (/1), ikinci tur yalnız üretim basamağı olanlar (/2); turların ilerlemesi ayrı anahtarda
          if (d.tur === "ses" && sesler.length) {
            const t = d.ses_turu === "ikinci" ? "ikinci" : d.ses_turu === "ilk" ? "ilk" : undefined;
            const ids = t === "ikinci" ? gun.sesler.filter((s) => ikinciTurVar(s)).map((s) => s.id) : sesler;
            const bitti = t === "ikinci" ? sesBitti2 : t === "ilk" ? sesBitti1 : sesBitti;
            const s1 = ids.find((x) => !bitti.has(x)) ?? ids[0]!; const ek = t === "ikinci" ? "/2" : t === "ilk" ? "/1" : "";
            return { href: `#/m1/${day}/${encodeURIComponent(s1)}${ek}`, anahtarlar: ids.map((x) => ilerlemeAnahtari(x, t)) };
          }
          return null;
        };
        // dönüş: şimdiki adım bir durak geçişiyse ve o ekran bitmişse akış kendiliğinden ilerler (AK-6)
        for (let n = 0; n < 8; n++) {
          const s0 = simdiki(kayit); if (!s0 || !durakGecisi(s0.adim)) break;
          const h = hedef(s0.durak); if (!h) break;
          let hepsi = true; for (const k of h.anahtarlar) if (!(await bittiMi(k))) { hepsi = false; break; }
          if (!hepsi) break;
          kayit = ilerle(kayit, []).kayit; await setMeta(akisAnahtar(day), kayit);
        }
        // gösterimde K(t): bu adımdan önceki tanıtım ve kalıp adımları + önceki günler (planlayıcının kapısıyla aynı kaynak, yaklaşık)
        const sira = kayit.plan.duraklar.flatMap((d) => d.adimlar);
        const oncekiK = onceki.kartlar;
        // biten dersler o adımda: önceki günler + bugün bu adımdan önce sunulan dil noktaları (planlayıcının kapısıyla aynı)
        const bitenOnce = (adimId: string) => { const i = sira.findIndex((a) => a.id === adimId); return new Set([...onceki.dersler, ...(i < 0 ? sira : sira.slice(0, i)).filter((a) => a.ders?.oge === DIL_NOKTASI).map((a) => a.ders!.id)]); };
        const adsiz = !profile.displayName;
        const hamDrill = (id: string, oge: string) => temel.find((t) => t.id === id)?.drills.find((x) => x.id === oge);
        const kartlarOnce = (adimId: string) => {
          const i = sira.findIndex((a) => a.id === adimId); const once = i < 0 ? sira : sira.slice(0, i + 1);
          return new Set([...oncekiK, ...once.filter((a) => a.tur === "tanit").flatMap((a) => a.kartlar)]);
        };
        const baglam: AkisBaglam = {
          kartKaydi: (id) => items.get(id),
          dilNoktasi: (id) => { const n = dilNoktalari.get(id); return n && personalizeDeep({ h_tr: n.h_tr, tr: n.tr, ...(n.table ? { table: n.table } : {}), ex: n.ex }, kisi); },
          // ad girilmemişse adlı madde geçilir (tanıtım ve kalıp hariç: kalıpta {name} yuva olarak çizilir; D-122, PM 7055715440 md. 3)
          adGerekli: (a) => adsiz && a.tur !== "kalip" && a.tur !== "tanit" && [a.cumle ?? "", ...(a.satirlar ?? []), a.ders ? JSON.stringify(hamDrill(a.ders.id, a.ders.oge) ?? "") : ""].some((x) => x.includes("{name}")),
          gorev: (id) => { const t = temel.find((x) => x.id === id)?.mission?.task_tr; return t && personalizeDeep(t, kisi); },
          // bu adımdan önce akışta tanıtılan, bu dersin öğretim öğeleri (en çok 4)
          hatirlatma: (id, adimId) => {
            const once = new Set(sira.slice(0, Math.max(0, sira.findIndex((a) => a.id === adimId))).filter((a) => a.ders?.id === id).flatMap((a) => [a.ders!.oge, ...(a.ders!.ogeler ?? [])]));
            const t = temel.find((x) => x.id === id);
            return (t?.teach ?? []).filter((x) => once.has(x.id) && !x.de.includes("{name}")).slice(0, 4).map((x) => personalizeDeep({ de: x.de, tr: x.tr }, kisi));
          },
          tablo: (id) => { const t = temel.find((x) => x.id === id)?.table; return t && personalizeDeep(t, kisi); },
          // kalıbın altında bu halkanın görev cümlelerinden kalıbı taşıyan 1–2 örnek (PM 7055715440 md. 2); yuvaya giren sözcük vurgulu
          kalipOrnek: (kalip, d, adimId) => {
            const parcalar = kalip.split(/\s[–—]\s/).map((x) => kalipToks(x));
            const durakCumle = new Set(d.adimlar.map((a) => a.cumle).filter((x): x is string => !!x));
            // önce halka görev cümleleri, yoksa planın kendi (kapıdan geçmiş) cümleleri — Türkçesi bilinenler
            const planCumle = sira.map((a) => a.cumle).filter((x): x is string => !!x).map((de) => cumleler.get(de)).filter((x): x is CumleBilgi => !!x && !!x.tr);
            // son sırada sözlük kartlarının örnek cümleleri: günün havuzunda kapıdan geçen örnek yoksa çerçeve yine örneksiz kalmasın (PM 7059008858 md. 2)
            const kartOrnek = [...lex.values()].flatMap((l) => (l.examples ?? []).filter((e) => e.de && e.tr).map((e) => ({ de: e.de, tr: e.tr })));
            const kartCumle = new Set(kartOrnek.map((g) => g.de).filter((de) => !gun.halkalar.some((h) => h.gorev_cumleleri.some((x) => x.de === de))));
            // planın derslerinin öğretim cümleleri ("Gestern war Montag." r0-01-tage'de): K(t) süzgeci aşağıda aynen işler
            const dersIds = new Set(sira.map((a) => a.ders?.id).filter((x): x is string => !!x));
            const dersCumle = temel.filter((t) => dersIds.has(t.id)).flatMap((t) => t.teach).filter((x) => x.de && x.tr).map((x) => ({ de: x.de, tr: x.tr }));
            // ad yuvalı cümle ("Guten Tag, hier ist {name}." r0-01-tage) öğrencinin adı biliniyorsa adıyla örnek olur; ad bilinen sayılır.
            // (1. gün öğrenci simülasyonu P1-3)
            // adsız profilde günün ilk karakterinin adı (dünya adları bilinen kümede; PM 7062986071 md. 2: "Guten Tag, hier ist Tobi." türü)
            const ad = kisi.name || world?.characters.find((c) => c.id === gun.characters?.[0])?.name.split(" ")[0];
            const adli = (x: { de: string; tr: string }) => (!x.de.includes("{name}") ? x : ad ? { de: x.de.replace(/\{name\}/g, ad), tr: x.tr.replace(/\{name\}/g, ad) } : null);
            const adTok = new Set(ad ? toks(ad) : []);
            const tekil = new Map([...gun.halkalar.flatMap((h) => h.gorev_cumleleri).map((g) => ({ de: g.de, tr: g.tr })), ...planCumle.map((g) => ({ de: g.de, tr: g.tr })), ...dersCumle, ...kartOrnek]
              .map(adli).filter((g): g is { de: string; tr: string } => !!g).map((g) => [g.de, g]));
            // kalıbın sabit sözcüklerinin hepsi cümlede geçiyorsa örnek; sıra şart değil (devrik sıra kalıbın konusu olabilir: "Im Frühling habe ich …")
            const kapsar = (de: string, kp: string[]) => { const w = new Set(toks(de)); const sb = kp.filter((x) => x !== YUVA); return sb.length > 0 && sb.every((t) => w.has(t)); };
            // örnek o adımda bilinenlerle kurulmuş olmalı: bu kalıp dahil K(t) dışında sözcük 0 (inceleme #186 P1-2)
            const kNow = { kart: kartlarOnce(adimId), biten: bitenOnce(adimId), kaliplar: [...sira.slice(0, Math.max(0, sira.findIndex((a) => a.id === adimId)) + 1).filter((a) => a.tur === "kalip" && a.cumle).flatMap((a) => kalipSecenekleri(a.cumle))] };
            // vurgu: yalnız yuvanın yerine giren sözcük — sabit parçanın bitişik geçtiği yerde yuvanın komşusu ("im …" → "im"den sonraki sözcük)
            const temiz = (x: string) => x.replace(/^[„“"»«(]+|[.,!?;:„“"»«)]+$/g, "");  // vurgu noktalamasız (inceleme #186 P2-3)
            const yuvaKp = (de: string, kp: string[]): string[] => {
              const w = de.split(/\s+/), n = w.map((x) => x.replace(/[.,!?;:„“"]/g, "").toLowerCase());
              const y = kp.indexOf(YUVA); if (y < 0) return [];
              const once = kp.slice(0, y), sonra = kp.slice(y + 1).filter((t) => t !== YUVA);
              for (let i = 0; i + once.length <= n.length; i++) {
                if (!once.every((t, k) => n[i + k] === t)) continue;
                const j = i + once.length; if (j >= w.length) continue;
                if (!sonra.length) return [temiz(w[j]!)];
                const son = n.indexOf(sonra[0]!, j + 1); if (son > j) return w.slice(j, son).map(temiz);
              }
              return [];
            };
            // PM 7059008858 md. 2: her çerçeveye kendi örneği. Örnek o adımda bilinenlerle kurulur (inceleme #186 P1-2); tek istisna yuvaya giren
            // sözcük: K(t) dışında olabilir, altında Türkçesiyle, örnek başına en çok bir tane ve sorulmaz. Bilinenle kurulan örnek önce gelir.
            const ornek: CumleBilgi[] = [];
            // çerçevenin kendi sırasıyla geçen cümle önce gelir; başka bir çerçeveye sırasıyla uyan cümle bu çerçeveye örnek olmaz
            // ("Gestern war … – War gestern …?": soru cümlesi düz çerçeveyi değil soru çerçevesini örnekler; bayrak PR'ı, 1. gün e2e)
            const sirali = (de: string, kp: string[]) => (kp.includes(YUVA) ? yuvaKp(de, kp).length > 0 : ` ${toks(de).join(" ")} `.includes(` ${kp.join(" ")} `));
            for (const kp of parcalar) {
              const tamAyni = (de: string) => kp.every((t) => t !== YUVA) && toks(de).join(" ") === kp.join(" ");
              const baskasinin = (de: string) => !sirali(de, kp) && parcalar.some((p2) => p2 !== kp && sirali(de, p2));
              const adaylar = [...tekil.values()].filter((g) => !g.de.includes("{name}") && kapsar(g.de, kp) && !tamAyni(g.de) && !baskasinin(g.de) && !ornek.some((o) => o.de === g.de))
                .map((g) => {
                  const yuva = yuvaKp(g.de, kp).map((x) => x.toLowerCase()), bil = bilinmeyenler(dizin, g.de, kNow).filter((b) => !adTok.has(b.sozcuk.toLowerCase()));
                  const uygun = bil.length === 0 || (bil.length === 1 && yuva.includes(bil[0]!.sozcuk.toLowerCase()));
                  return { g, bil, uygun, yuva };
                }).filter((x) => x.uygun)
                .sort((a, b) => Number(sirali(b.g.de, kp)) - Number(sirali(a.g.de, kp)) || a.bil.length - b.bil.length || Number(durakCumle.has(b.g.de)) - Number(durakCumle.has(a.g.de)) || Number(kartCumle.has(a.g.de)) - Number(kartCumle.has(b.g.de)));
              const x = adaylar[0];
              if (x) {
                const yeni = x.bil[0] ? { sozcuk: x.bil[0].sozcuk, tr: x.bil[0].adaylar?.map((id) => lex.get(id)?.tr).find(Boolean) } : undefined;
                ornek.push({ de: x.g.de, tr: x.g.tr, accepted: [x.g.de], vurgu: yuvaKp(x.g.de, kp), ...(yeni ? { yeni } : {}) });
              } else {
                // örneksiz çerçeve kalmaz: yuvasız tam ifade ("Wir haben November.", "Anfang Mai") kendi sesli örneği olur
                const ham = kalip.split(/\s[–—]\s/)[parcalar.indexOf(kp)] ?? "";
                if (ham && !/…|\{/.test(ham)) ornek.push({ de: ham, tr: kaliplar.get(ham) ?? "", accepted: [ham], vurgu: [] });
              }
            }
            return ornek.slice(0, 3).map((o) => personalizeDeep(o, kisi));
          },
          yakin: (adimId, d) => ({ tur: new Set(d.adimlar.flatMap((a) => a.kartlar)), bilinen: kartlarOnce(adimId), yalniz: true }),
          hedef,
          teach: (id, oge) => { const t = temel.find((x) => x.id === id)?.teach.find((x) => x.id === oge); return t && personalizeDeep({ de: t.de, tr: t.tr, ipucu: t.exp?.ipucu_tr }, kisi); },
          // gösterimde ad ve hitap yerleşir (Ders ekranıyla aynı: personalizeDeep); plan ham metinle kurulur (yer tutucu sayılmaz)
          cumle: (de) => personalizeDeep(cumleler.get(de) ?? { de, tr: "", accepted: [de] }, kisi),
          // gün sonu "kendini dene": günün sınav maddesi (PM 7059008858 md. 4)
          drill: (id, oge) => { const d = id === GUN_SINAVI ? gun.gun_sinavi?.maddeler.find((x) => x.id === oge) : temel.find((t) => t.id === id)?.drills.find((x) => x.id === oge); return d && personalizeDeep(d, kisi); },
          // kalıbın Türkçesinde yer tutucu çıplak görünmez: {name} yuva "…", {a|b} hitaba göre (inceleme #186 P1-3)
          kalipTr: (de) => personalizeDeep((kaliplar.get(de) ?? "").replace(/\(adın\)|\{name\}/g, "…"), kisi),  // ad yuvası iki satırda da boş (Y-P2-5)
          sahne: (satirlar) => { const h = gun.halkalar.find((x) => x.sahne && x.sahne.satirlar.map((y) => y.de).join("\n") === satirlar.join("\n")); return h?.sahne && personalizeDeep(h.sahne, kisi); },
          vurgu: (kart) => [...(dizin.yuzey.get(kart) ?? [])],
          isaretli: (de, adimId) => {
            const i = sira.findIndex((a) => a.id === adimId); const once = i < 0 ? sira : sira.slice(0, i + 1);
            const kart = new Set([...oncekiK, ...once.filter((a) => a.tur === "tanit").flatMap((a) => a.kartlar)]);
            const kaliplarK = once.filter((a) => a.tur === "kalip" && a.cumle).flatMap((a) => kalipSecenekleri(a.cumle));
            return bilinmeyenler(dizin, de, { kart, biten: bitenOnce(adimId), kaliplar: kaliplarK }).map((u) => ({ sozcuk: u.sozcuk, tr: u.adaylar?.map((x) => lex.get(x)?.tr).find(Boolean) }));
          },
          // K10 ipucu tek ve kısa anlam: "veya, ya da, değil mi" → "veya" (PM 7055715440 md. 8)
          ipucu: (w, cumle, basta, konum) => { const k = w.toLowerCase(); return (k10[k] ?? 0) < 2 ? cerceveIpucu(cerceveS, w, cumle, basta, konum) : undefined; },
          gordu: (ws) => { for (const w of ws) { const k = w.replace(/[.,!?;:]/g, "").toLowerCase(); if (cerceve.has(k)) k10[k] = (k10[k] ?? 0) + 1; } void setMeta("akis:k10", k10); },
          serbest: (oge) => gun.serbest_konus?.find((x) => x.id === oge),
          profil: { name: kisi.name, ...hk },
          profilKaydet: async (v) => { Object.assign(hk, await hakkimdaKaydet({ ...hk, ...v })); },
          konustu: (adimId, sesli) => { void konusmaYaz({ id: adimId, gun: day, sesli }); }
        };
        setV({ kayit, lex, harita, emojiHarita, items, baglam });
      } catch (e) { setHata(e instanceof Error ? e.message : String(e)); }
    })();
  }, [day]);
  if (hata) return <ErrorPanel message={hata} onRetry={() => location.reload()} />;
  if (!v) return <Loading />;
  // halkasız gün (ör. Yol'da atlanan haftadan "Gir"; inceleme #245 2. tur P1-1): çıkmaz sokak değil, günün parçalarına yol
  if (v === "degil") return (
    <section class="stack"><ProgressHeader title={`${day}. gün`} back="#/yol" />
      <div class="card stack" data-test="akis-degil"><p class="small" style={{ margin: 0 }}>Bu gün henüz yeni akışla açılmıyor. Parçalarına buradan girebilirsin:</p>
        <a class="btn block" href={`#/garden/${day}`} data-test="degil-bahce">Kelime Bahçesi</a>
        <a class="btn block" href={`#/m1/${day}`} data-test="degil-kayitlar">Günün kayıtları</a>
        <a class="btn block" href={`#/rehber/${day}`} data-test="degil-rehber">Rehber</a>
        <a class="btn ghost block" href="#/yol" data-test="degil-yol">Yol'a dön</a></div>
    </section>);
  const kaydet = async (k: AkisKaydi, eski: string | null, atla = false) => {
    // yeni sonuçlar kart kaydına: son ilerleme ile önceki arasındaki fark
    const yeni = k.sonuclar.slice(v.kayit.sonuclar.length);
    const adim = v.kayit.plan.duraklar[v.kayit.durak]?.adimlar.find((a) => yeni[0] && a.id === yeni[0].adim);
    // etkin kanıt yalnız gerçekten üretim istenen adımda: cümlesiz yedeği anlama sorusu olan adım edilgen yazılır (inceleme #184 Y-1)
    const yol = adim && (KIP[adim.tur] === "kur" || KIP[adim.tur] === "soyle") && (adim.cumle || adim.tur === "tr_de" || adim.ders) ? "active" : "passive";
    const degisen: LearnerItem[] = [];
    for (const r of yeni) {
      // XP: her doğru cevap bir kez (akış adımı + kart); tanıtım değerlendirme değildir, kart kaydına yazılmaz (Bahçe gibi; inceleme #184 P1-5, P2)
      if (r.dogru && adim?.tur !== "tanit") void soruXpVer(`akis:${day}:${r.adim}:${r.kart}`);
      if (!v.lex.has(r.kart) || adim?.tur === "tanit") continue;
      // itiraz: kanıt yok, yalnız yakın tekrar (PM-185 P0-6)
      if (r.kanit === false) { const it = yakinTekrar(v.items.get(r.kart), { itemId: r.kart, kind: "lexeme", path: r.yol ?? yol }); v.items.set(r.kart, it); degisen.push(it); continue; }
      const it = review(v.items.get(r.kart), { itemId: r.kart, kind: "lexeme", path: r.yol ?? yol, outcome: r.dogru ? "correct" : "wrong", session: `akis@${day}`, source: "drill", ctx: adim?.tur });
      v.items.set(r.kart, it); degisen.push(it);
    }
    await putItems(degisen);
    await setMeta(akisAnahtar(day), k);
    // durak bitişi bir adım XP'si (Yol/Bugün'deki adım XP'siyle aynı ölçü; seri bugünkü etkinlikten sayılır)
    if (k.durak !== v.kayit.durak && !atla) { const biten = v.kayit.plan.duraklar[v.kayit.durak]; if (biten) void adimXpVer(`akis:${day}:${biten.id}`, parcaPayi(biten, XP.adim)); }
    // AK-6 uyumluluk: biten durağın eski anahtarı (Yol, Bugün, XP, seri, gün sonu değişmeden çalışsın)
    if (eski) {
      if (eski.startsWith("m1:bahce:")) await bahceTamam(day);
      else if (eski.startsWith("m1:gun:")) await gunBittiYaz(day);
      else { const m = await getMeta<{ bitti?: unknown }>(eski); if (!m?.bitti) await setMeta(eski, { ...(m ?? {}), bitti: new Date().toISOString(), akis: true }); }
    }
    setV({ ...v, kayit: k });
  };
  return <AkisOynatici kayit={v.kayit} lex={v.lex} harita={v.harita} emojiHarita={v.emojiHarita} baglam={v.baglam} kaydet={(k, e, a) => void kaydet(k, e, a)} cik={() => { if (v.kayit.durak > 0 || v.kayit.adim > 0) toast("Kaldığın yerden sürer."); location.hash = donus("#/today"); }} />;
}

/**
 * Dil noktası durağı (PM-092 md. 1, PM 7087668356 md. 7): başlık, Türkçe açıklama, tablo (bugünkü tablo gövdesi), sesli örnekler;
 * tek birincil "Anladım". Soru yok: alıştırma halkadan gelir. Öğretilmemiş sözcüklü örnek de yalnız Türkçesiyle gösterilir.
 */
function DilNoktasiAdimi({ n, onBitti }: { n: DilNoktasiVeri; onBitti: () => void }) {
  return (
    <section class="stack fade" data-test="akis-dil-noktasi">
      <div class="kicker icerik" style={{ color: "var(--accent)" }}>Dil noktası</div>
      <h2 style={{ margin: 0 }}>{n.h_tr}</h2>
      <p style={{ margin: 0 }} data-test="dil-noktasi-aciklama"><Rich text={n.tr} /></p>
      {/* "örnek" sütunu tam cümle: satırın altında tam genişlikte (dört sütun telefona sığmıyordu; 29. gün dikey dilimi) */}
      {n.table && n.table.rows.length > 0 && <AkisTablo sutunlar={n.table.head} satirlar={n.table.rows} alt={ornekSutunu(n.table.head)} dar />}
      {n.ex.length > 0 && <section class="card stack" style={{ gap: 6 }} data-test="dil-noktasi-ornekler">
        {n.ex.map((o) => <div class="row" data-test="dil-noktasi-ornek" style={{ flexWrap: "nowrap", gap: 10, alignItems: "center" }}><span class="grow"><b lang="de">{o.de}</b><br /><span class="small muted">{o.tr}</span></span><ListenButton text={o.de} small slowToggle={false} /></div>)}
      </section>}
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onBitti}>Anladım</button></ActionBar>
    </section>
  );
}

/**
 * Halka sonu (TARGET3b 6): beş elmas dolu, başlık, kelime başına dört nokta; sıradaki durak ve günün durak satırı; Filiz yok.
 * D1-13 (PM-148 [ANA-T] md. 2): akış "seans" saymaz (tek seans sayacı odak süresi); günün durakları "Bugün: b/N". PM-145 md. 2:
 * "Devam et" ya da "Bugünlük yeter" (zorlamadan; çıkınca akış kaldığı yerden sürer).
 */
function HalkaSonu({ parca, ozet, lex, sonraki, gun, devam, mola }: { parca?: Durak["bolum"]; ozet: ReturnType<typeof halkaOzeti>; lex: ReadonlyMap<string, Lexeme>; sonraki?: Durak; gun: { biten: number; toplam: number }; devam: () => void; mola: () => void }) {
  return (
    <section class="stack fade" data-test="halka-sonu">
      <div class="row" style={{ justifyContent: "center", gap: 6 }} aria-hidden="true">{[0, 1, 2, 3, 4].map(() => <i class="akis-elmas dolu" style={{ flex: "none", width: 18 }} />)}</div>
      <h1 style={{ textAlign: "center", margin: 0 }} data-test="halka-sonu-baslik">{parca && parca.no < parca.toplam ? `${parca.no}/${parca.toplam} tamam` : "Halka tamam"}</h1>
      <p class="small muted" style={{ textAlign: "center", margin: 0 }}>Her nokta bir beceri: gördün, duydun, kurdun, söyledin.</p>
      <section class="card stack" style={{ gap: 0 }} data-test="halka-sonu-liste">
        {/* dört noktanın adı sütun başlığında (PM 7055715440 md. 12) */}
        <div class="row" style={{ flexWrap: "nowrap", gap: 8 }} aria-hidden="true" data-test="halka-sonu-basliklar">
          <span class="grow" />
          <span class="row" style={{ gap: 0 }}>{["gör", "duy", "kur", "söyle"].map((x) => <span class="kip-hucre tiny muted">{x}</span>)}</span>
        </div>
        {ozet.map((o) => { const l = lex.get(o.kart); return (
          <div class="row" style={{ flexWrap: "nowrap", alignItems: "center", minHeight: 44, gap: 8 }} data-kart={o.kart}>
            <span class="grow"><b lang="de">{l ? (l.art && l.pos === "noun" ? `${l.art} ${l.de}` : l.de) : o.kart}</b> <span class="small muted">{l?.tr}</span></span>
            <span class="row" style={{ gap: 0 }} aria-label={`gördün ${o.kip.gor ? "evet" : "henüz değil"}, duydun ${o.kip.duy ? "evet" : "henüz değil"}, kurdun ${o.kip.kur ? "evet" : "henüz değil"}, söyledin ${o.kip.soyle ? "evet" : "henüz değil"}`}>
              {(["gor", "duy", "kur", "soyle"] as const).map((k) => <span class="kip-hucre"><i class={`kip-nokta${o.kip[k] ? " dolu" : ""}`} data-kip={k} /></span>)}
            </span>
          </div>); })}
      </section>
      <p class="tiny muted" style={{ margin: 0 }}>Boş kalan nokta bugün sonraki duraklarda dolacak.</p>
      {sonraki && <section class="card row" style={{ flexWrap: "nowrap", gap: 10 }} data-test="halka-sonu-sonraki"><span class="grow"><b>Sıradaki durak: {sonraki.title_tr}</b><br /><span class="small muted">Yaklaşık {Math.max(1, Math.round(sonraki.tahmini_dk))} dakika.</span></span></section>}
      <p class="small muted" style={{ margin: 0 }} data-test="halka-sonu-gun">Bugün: {gun.biten}/{gun.toplam} durak tamam.</p>
      <ActionBar>
        <button class="btn primary" style={{ width: "100%" }} data-test="halka-sonu-devam" onClick={devam}>Devam et</button>
        <div style={{ textAlign: "center" }}><button class="ikincil-eylem" style={{ alignSelf: "center" }} data-test="halka-sonu-mola" onClick={mola}>Bugünlük yeter</button></div>
      </ActionBar>
    </section>
  );
}

/** Adımsız durak (AK-6): var olan ekrana gider; o ekran bitince (`bitti`/`ilkBitti`) akış dönüşte kendiliğinden ilerler */
/**
 * Dil noktası tablosu (PM 7059008858 md. 1): 4 sütundan genişse sabit sütunlar + seçilen tek sütun; üstte sütun seçici.
 * Telefonda yatay kaydırma gerekmez; başlıklar ve "Türkçe" sütunu Türkçe, öteki hücreler Almanca.
 */
function AkisTablo({ sutunlar, satirlar, alt, dar }: { sutunlar: string[]; satirlar: string[][]; /** dil noktası: başlık satır kırar, hücre boşluğu dar */ dar?: boolean; /** bu sütun (dil noktasının "örnek" cümlesi) satırın altında tam genişlikte */ alt?: number }) {
  const ana = sutunlar.map((_, i) => i).filter((i) => i !== alt);
  // dil noktası tablosu bölünmez (5 sütunlu cümle dizilişi tek bakışta okunmalı; inceleme #231 P1-2): hücre satır kırar
  const bol0 = dar ? null : tabloBol(ana.map((i) => sutunlar[i]!));
  const bol = bol0 && { sabit: bol0.sabit.map((i) => ana[i]!), secilebilir: bol0.secilebilir.map((i) => ana[i]!) };
  const [sec, setSec] = useState(bol?.secilebilir[0] ?? -1);
  const goster = bol ? [...bol.sabit, sec] : ana;
  // dil noktası tablosu büyük yazıda ya da dar ekranda (320 pt, %130) yine taşarsa sözcük içinden de kırılır (inceleme #231 2. tur P1-1);
  // normal durumda sözcükler bütün kalır ("fern." bölünmesin)
  const tref = useRef<HTMLTableElement>(null);
  const [kir, setKir] = useState(false);
  useLayoutEffect(() => {
    const t = tref.current; const ust = t?.parentElement;
    if (!dar || !t || !ust || typeof ResizeObserver === "undefined") return;
    const tasar = () => t.getBoundingClientRect().width > ust.getBoundingClientRect().width + 0.5;
    if (tasar()) { setKir(true); return; }
    // gözlemci içinden sınıf değiştirmek WebKit'te "ResizeObserver loop" hatası verir (KAPI-İŞ 7118350740: iPhone 15, %130):
    // ölçüm bir sonraki kareye ertelenir, kare başına tek ölçüm; "kir" tek yönlü, bir kez kurulunca gözlemci bırakılır (titreme yok)
    let kare = 0;
    const ro = new ResizeObserver(() => {
      if (kare) return;
      kare = requestAnimationFrame(() => { kare = 0; if (tasar()) { ro.disconnect(); setKir(true); } });
    });
    ro.observe(t); ro.observe(ust);
    return () => { ro.disconnect(); cancelAnimationFrame(kare); };
  }, [dar]);
  return (
    <>
      {bol && <div class="row akis-tablo-sec" role="group" aria-label="Sütun seç" data-test="akis-tablo-sec">
        {bol.secilebilir.map((i) => <button type="button" lang="de" class={`chip${i === sec ? " on" : ""}`} aria-pressed={i === sec} data-sutun={i} onClick={() => setSec(i)}>{sutunlar[i]}</button>)}
      </div>}
      <table ref={tref} class={`akis-tablo-t${dar ? " dar" : ""}${dar && sikTablo(sutunlar, satirlar, ana) ? " genis" : ""}${kir ? " kir" : ""}`} data-test="akis-tablo-t"><thead><tr>{goster.map((i) => <th lang={bol && !bol.sabit.includes(i) ? "de" : undefined}>{sutunlar[i]}</th>)}</tr></thead>
        <tbody>{satirlar.map((r) => alt !== undefined && r[alt]
          ? <><tr class="ust">{goster.map((i) => <td lang={hucreDili(sutunlar[i] ?? "")}>{r[i]}</td>)}</tr>
              <tr class="alt"><td colSpan={goster.length} lang="de" data-test="akis-tablo-ornek">{r[alt]}</td></tr></>
          : <tr>{goster.map((i) => <td lang={hucreDili(sutunlar[i] ?? "")}>{r[i]}</td>)}</tr>)}</tbody></table>
    </>
  );
}

/** yalnız e2e: dil noktası durağının gövdesi tek başına (`#/__dil-noktasi/<id>`) */
export function DilNoktasiVitrin({ id }: { id: string }) {
  const [n, setN] = useState<DilNoktasiVeri | null | "yok">(null);
  useEffect(() => { void loadDilNoktalari().then((m) => { const x = m.get(id); setN(x ? { h_tr: x.h_tr, tr: x.tr, ...(x.table ? { table: x.table } : {}), ex: x.ex } : "yok"); }); }, [id]);
  if (n === "yok") return <p data-test="dil-noktasi-yok">yok</p>;
  return n ? <section class="stack" data-test="akis" data-dil-noktasi={id}><DilNoktasiAdimi n={n} onBitti={() => undefined} /></section> : <Loading />;
}

/** dil noktası tablosunun örnek cümle sütunu ("örnek", "örnek cevap", "örnek (Wo?)"); yoksa undefined */
export const ornekSutunu = (head: readonly string[]) => { const i = head.findIndex((h) => /^örnek/i.test(h.trim())); return i < 0 ? undefined : i; };

export { ilkAnlam } from "../core/ipucu.ts";

/** gösterilecek bir şeyi olmayan adım: ekran çizmeden geçer */
function Gec({ bitir }: { bitir: () => void }) { useEffect(() => { bitir(); }, []); return null; }

/** "önce duy: sesleri ayırt et" → "Önce duy: sesleri ayırt et." */
const cumleYap = (t: string) => { const x = t.trim(); return x ? x[0]!.toLocaleUpperCase("tr") + x.slice(1) + (/[.!?]$/.test(x) ? "" : ".") : ""; };

/** durak girişinin öğrenciye dönük tek cümlesi (planlayıcının iç notu değil; PM 7055715440 md. 4, inceleme #186 P1-4) */
const DURAK_CUMLE: Record<string, string> = {
  ses: "Bugünün kısa ses kayıtlarını dinleyeceksin.", video: "Günün kısa videosunu izleyeceksin.",
  prova: "Bugünkü kelimelerle kısa bir konuşma yapacaksın.", okuma: "Kısa bir metin okuyup birkaç cümle yazacaksın.",
  dil: "Bugünün dil noktasını göreceksin.",
  // geçiş adımı yalnız boş gün sonu durağında çizilir (sınama maddesi o güne kadar öğretilenler kapısından geçmedi): sınama vaat edilmez (PM-191 md. 1)
  gunsonu: "Bugünün durakları bitti; günü kapatabilirsin."
};

function DurakGecis({ adim, tur, baslik, dk, hedef, bitir }: { adim: Adim; tur: string; baslik: string; dk: number; hedef: DurakHedef | null; bitir: () => void }) {
  return (
    <section class="card stack" data-test="akis-durak-gecis" data-hedef={hedef?.href} data-neden={adim.neden}>
      <div class="kicker icerik">Sıradaki durak</div>
      <h2 style={{ margin: 0 }}>{baslik}</h2>
      {/* PM 7055715440 md. 4: tek cümle (büyük harfle başlar, noktayla biter) ve yaklaşık süre; iç not değil */}
      <p class="small muted" style={{ margin: 0 }} data-test="durak-cumle">{DURAK_CUMLE[tur] ?? cumleYap(adim.neden)}{tur === "gunsonu" ? "" : ` Yaklaşık ${Math.max(1, Math.round(dk))} dakika.`}</p>
      <ActionBar>
        {hedef
          ? <a class="btn primary" style={{ width: "100%" }} href={hedef.href} data-test="akis-durak-basla">Başla</a>
          : <button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={bitir}>{tur === "gunsonu" ? "Günü bitir" : "Devam et"}</button>}
        {hedef && <div style={{ textAlign: "center" }}><button class="ikincil-eylem" style={{ alignSelf: "center" }} data-test="akis-durak-gec" onClick={bitir}>Bu durağı şimdi geç</button></div>}
      </ActionBar>
    </section>
  );
}
