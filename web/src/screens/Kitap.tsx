/**
 * Kitap dersi oynatıcısı (K-4): `#/kitap/<seviye>/<unite>/<bolum>[/<destek>]`. Bölümü kitabın sırasıyla, tek adım tek
 * ekran oynatır; kapalı türlerde bir öğe bir ekran. Kaldığı yer her adımda `meta`ya yazılır, açılınca oradan sürer.
 * `<destek>` (0–3) `bosluk`un başlangıç destek basamağıdır (yoksa kayıttaki ya da 1). Sahte ünite: seviye `ornek`.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import "../ui/kitap/kitap.css";
import "../ui/tasarim/index.ts";
import { useApp } from "../state.ts";
import type { Adim, KitapBolumT, Paket } from "../core/kitapTur.ts";
import {
  ACIK_TURLER, degerlendir, dogruCevap, ekranlar, etkinBasamak, ilerle, konumAnahtari, konumUyar, ozet, sonrakiBolum, uniteBitti, yeniKonum,
  type Basamak, type Cevap, type Hukum, type Konum
} from "../core/kitapOyna.ts";
import { AdimKabugu, SonucPaneli } from "../ui/kitap/AdimKabugu.tsx";
import { BilgiGovde, BoslukGovde, DikteGovde, EsleGovde, IsaretleGovde, KonusGovde, PartnerGovde, SecGovde, SiralaGovde, TekrarlaGovde, YazGovde } from "../ui/kitap/govdeler.tsx";
import { BolumSonu, UniteSonu } from "../ui/kitap/sonlar.tsx";
import { konumOku, konumYaz, sonucBildir } from "../ui/kitap/oturum.ts";
import { paketYukle, rafAdresi, sayfaYolu, type Yukleme } from "../ui/kitap/yukle.ts";
import { nedenSor, type Kisi } from "../ui/kitap/yz.ts";
import { speak } from "../services/speech.ts";
import { BosDurumKarti, Brezi, Simge } from "../ui/tasarim/index.ts";
import { kutlamaAcik } from "../services/efekt.ts";
import { go } from "../state.ts";
import { katmandanCik } from "../ui/tasarim/katman.ts";

const E2E = import.meta.env.MODE === "e2e";
const GERI = "#/yol";
const e2eBayrak = (k: string): string | null => { try { return sessionStorage.getItem(k); } catch { return null; } };

/** Ünite hazırlanırken: kabuğun iskeleti (X, Raute yerleri, kırpım ve gövde iskeleti) + bekleyen Brezi; ekran boş kalmaz */
export function KitapYukleniyor({ metin = "Ünite hazırlanıyor…" }: { metin?: string }) {
  return (
    <div class="ds kt kt-iskelet" data-test="kitap-yukleniyor" role="status" aria-live="polite" aria-busy="true">
      <header class="kt-bas"><a class="kt-ikon" href={GERI} aria-label="Kapat"><Simge ad="kapat" boy={24} /></a><div class="kt-rauten"><span class="skeleton kt-isk-raute" aria-hidden="true" /></div><span class="skeleton kt-isk-cip" aria-hidden="true" /></header>
      <section class="kt-ust"><span class="skeleton kt-isk-satir" aria-hidden="true" /></section>
      <section class="kt-sahne"><div class="kt-isk-sahne" aria-hidden="true" /></section>
      <div class="kt-isk-orta">{kutlamaAcik() && <Brezi poz="bekleyen" boy={64} />}<p class="kt-not">{metin}</p></div>
      <main class="kt-govde"><div class="kt-alt kt-yapis"><span class="skeleton kt-isk-dugme" aria-hidden="true" /></div></main>
    </div>
  );
}
/** Ünite açılamadı: Brezi işaret eder, ne olduğu tek cümle, tek eylem (geri) */
export function KitapHata({ baslik, aciklama }: { baslik: string; aciklama: string }) {
  return (
    <div class="ds kt kt-hata" data-test="kitap-hata">
      <header class="kt-bas"><a class="kt-ikon" href={GERI} aria-label="Kapat"><Simge ad="kapat" boy={24} /></a></header>
      <div class="kt-hata-orta"><BosDurumKarti baslik={baslik} aciklama={aciklama} brezi={kutlamaAcik()} /></div>
      <div class="kt-alt"><a class="btn primary kt-birincil" href={GERI} data-test="hata-geri">Geri dön</a></div>
    </div>
  );
}

export function KitapEkrani({ seviye, unite, bolum: harf, destek }: { seviye: string; unite: number; bolum: string; destek?: Basamak }) {
  const [y, setY] = useState<Yukleme | null>(null);
  useEffect(() => {
    let canli = true;
    // e2e tabakası: "yükleniyor" hâlini görüntülemek için paket bekletilir (yalnız e2e derlemesi)
    if (E2E && e2eBayrak("e2e-kitap-bekle")) return;
    void paketYukle(seviye, unite).then((r) => { if (canli) setY(r); });
    return () => { canli = false; };
  }, [seviye, unite]);
  if (!y) return <KitapYukleniyor />;
  if (y.durum === "yok") return <KitapHata baslik="Ünite açılamadı" aciklama={y.ileti} />;
  const b = y.paket.bolumler.find((x) => x.harf === harf);
  if (!b) return <KitapHata baslik="Bu bölüm pakette yok" aciklama="Bölüm adını kontrol et." />;
  return <BolumOynatici key={`${seviye}/${unite}/${harf}`} seviye={seviye} paket={y.paket} b={b} ornek={y.ornek} destek={destek} />;
}

function BolumOynatici({ seviye, paket, b, ornek, destek }: { seviye: string; paket: Paket; b: KitapBolumT; ornek: boolean; destek?: Basamak }) {
  const { api, profile } = useApp();
  const kisi: Kisi = { address: profile.address };
  const anahtar = konumAnahtari(seviye, paket.unite, b.harf);
  const dizi = useMemo(() => ekranlar(b), [b]);
  const [konum, setKonum] = useState<Konum | null>(null);
  const [hukum, setHukum] = useState<Hukum | null>(null);
  const [ustUste, setUstUste] = useState(0);
  const [unite, setUnite] = useState(false);
  const [uniteninPuani, setUniteninPuani] = useState(0);
  /** çekmeceden adresle çıkılıyor: adres değişiminin popstate'i çekmeceyi "geri" sanıp ikinci kez yönlendirmesin */
  const cikiyor = useRef(false);
  const [src, setSrc] = useState<{ kirpim: string | null; ses: string | null; video: string | null; altyazi: string | null; hazir?: boolean }>({ kirpim: null, ses: null, video: null, altyazi: null });

  useEffect(() => {
    // e2e tabakası: istenen ekrandan başla (yalnız e2e derlemesi)
    const e2eEkran = E2E ? e2eBayrak("e2e-kitap-ekran") : null;
    if (e2eEkran !== null) { try { sessionStorage.removeItem("e2e-kitap-ekran"); } catch { /* yok */ } setKonum({ ...yeniKonum(destek ?? 1), ekran: Math.min(dizi.length - 1, Number(e2eEkran) || 0) }); return; }
    void konumOku(anahtar).then((k) => {
      const u = konumUyar(k, dizi.length);
      setKonum(u ? (destek !== undefined && u.ekran === 0 ? { ...u, basamak: destek } : u) : yeniKonum(destek ?? 1));
    });
  }, [anahtar]);

  const e = konum && !konum.bitti ? dizi[konum.ekran] : undefined;
  const adim: Adim | undefined = e ? b.adimlar[e.adim] : undefined;
  useEffect(() => {
    if (!adim) return;
    let canli = true;
    setSrc({ kirpim: null, ses: null, video: null, altyazi: null, hazir: false });
    const sayfa = adim.kutu ? sayfaYolu(paket.seviye, adim) : null;
    void Promise.all([rafAdresi(sayfa, ornek), rafAdresi(adim.medya?.ses, ornek), rafAdresi(adim.medya?.video, ornek), rafAdresi(adim.medya?.altyazi, ornek)])
      .then(([kirpim, ses, video, altyazi]) => { if (canli) setSrc({ kirpim, ses, video, altyazi, hazir: true }); });
    return () => { canli = false; };
  }, [adim?.id]);

  if (!konum) return <KitapYukleniyor metin="Kaldığın yer açılıyor…" />;

  if (konum.bitti || !e || !adim) {
    const sonraki = sonrakiBolum(paket, b.harf);
    if (unite) return <UniteSonu baslik={paket.baslik_de} puan={uniteninPuani} onGec={() => katmandanCik(() => go("yol"))} />;
    return <div class="ds kt" data-test="bolum-sonu">
      <div class="kt-arka" aria-hidden="true">{kutlamaAcik() && <Brezi poz="sevinen" boy={120} />}<h2 lang="de">{b.baslik_de}</h2></div>
      <BolumSonu baslik={b.baslik_de} o={ozet(konum, b)} cumleler={konum.cumleler} secili={konum.uc} sonraki={sonraki}
        onKapat={() => { if (!cikiyor.current) katmandanCik(() => { location.hash = GERI; }); }}
        onBitir={async (uc) => {
          const k = { ...konum, uc }; await konumYaz(anahtar, k);
          const hepsi: Record<string, Konum | undefined> = {};
          for (const x of paket.bolumler) hepsi[x.harf] = x.harf === b.harf ? k : await konumOku(konumAnahtari(seviye, paket.unite, x.harf));
          const bitti = uniteBitti(paket, hepsi);
          setUniteninPuani(Object.values(hepsi).reduce((t, x) => t + (x?.puan ?? 0), 0));
          // çekmecenin geçmiş kaydı önce geri alınır (adres değişimi çekmeceyi "geri" sanıp kapatmasın; ünite sonu katmanı yeni kayıt açar)
          katmandanCik(() => {
            cikiyor.current = !bitti;
            setKonum(k);
            if (bitti) setUnite(true);
            else location.hash = sonraki ? `#/kitap/${encodeURIComponent(seviye)}/${paket.unite}/${sonraki}` : GERI;
          });
        }} />
    </div>;
  }

  const tur = adim.govde.tur;
  const tohum = `${adim.id}`;
  const basamak = tur === "bosluk" ? etkinBasamak(konum.basamak, adim.govde as Extract<Adim["govde"], { tur: "bosluk" }>, e.oge, `${tohum}:${e.oge}`) : konum.basamak;
  const devam = (h: Hukum) => { const k = ilerle(konum, dizi, b.adimlar, h); setKonum(k); setHukum(null); void konumYaz(anahtar, k); };
  const onCevap = (c: Cevap) => {
    if (hukum) return;
    const h = degerlendir(adim, e.oge, c);
    setUstUste(sonucBildir(h));
    if (ACIK_TURLER.includes(tur) && tur !== "yaz") { devam(h); return; }
    // tamamlanan cümle seslenir: adımın kaydı varsa öğrenci onu medya çubuğundan dinler, yoksa cihaz sesi okur
    if (h.dogru === true && h.cumle && !adim.medya?.ses) void speak(h.cumle, "de");
    setHukum(h);
  };
  const ortak = { oge: e.oge, tohum, kilit: !!hukum, hukum, onCevap };
  const g = adim.govde;
  const govde = g.tur === "bilgi" ? <BilgiGovde {...ortak} g={g} />
    : g.tur === "bosluk" ? <BoslukGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} basamak={basamak} />
    : g.tur === "sec" ? <SecGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} />
    : g.tur === "esle" ? <EsleGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "sirala" ? <SiralaGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "metinde_isaretle" ? <IsaretleGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "dikte" ? <DikteGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} />
    : g.tur === "tekrarla" ? <TekrarlaGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} />
    : g.tur === "yaz" ? <YazGovde key={adim.id} {...ortak} g={g} adimYonerge={adim.yonerge_tr} api={api} kisi={kisi} />
    : g.tur === "konus" ? <KonusGovde key={adim.id} {...ortak} g={g} adimYonerge={adim.yonerge_tr} />
    : <PartnerGovde key={adim.id} {...ortak} g={g} api={api} kisi={kisi} />;
  const tts = g.tur === "dikte" ? g.cumleler[e.oge] : g.tur === "tekrarla" ? g.satirlar[e.oge] : undefined;
  return (
    <AdimKabugu key={`${adim.id}#${e.oge}`} adim={adim} adimSira={e.adim} adimToplam={b.adimlar.length} geri={GERI} kirpimSrc={src.kirpim}
      kirpimYukleniyor={(!ornek && !!adim.kutu && !src.hazir) || (E2E && e2eBayrak("e2e-kitap-kirpim-bekle") === "1")}
      medyaSrc={{ ses: src.ses, video: src.video, altyazi: src.altyazi }} tts={tts}
      alt={hukum ? <SonucPaneli h={hukum} puan={hukum.dogru ? 10 : 0} ustUste={ustUste} onDevam={() => devam(hukum)}
        onNeden={() => nedenSor(api, hukum.dogrusu ?? "", `${adim.yonerge_tr}${adim.yonerge_de ? ` (${adim.yonerge_de})` : ""}`)}
        sesli={hukum.cumle ? () => void speak(hukum.cumle!, "de") : undefined} /> : undefined}>
      {E2E && <span hidden data-test="e2e-cevap" data-basamak={basamak} data-cevap={JSON.stringify(dogruCevap(adim, e.oge))} />}
      {govde}
    </AdimKabugu>
  );
}
