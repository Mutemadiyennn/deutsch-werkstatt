/**
 * Kitap dersi oynatıcısı (K-4, K-4b): `#/kitap/<seviye>/<unite>/<bolum>[/<destek>]` bölümü, `#/kitap/<seviye>/<unite>/gun/<gün>`
 * paketin `gunler` kaydındaki günü (bölüm sınırını aşar) kitabın sırasıyla, tek adım tek ekran oynatır; kapalı türlerde bir
 * öğe bir ekran. Kaldığı yer her ekranda `meta`ya yazılır (bölüm ve gün ayrı anahtar), açılınca oradan sürer; biten her
 * adım ünite ilerlemesine de yazılır (`kitapAdimKaydet`). `<destek>` (0–3) `bosluk`un başlangıç destek basamağıdır.
 * Paket tek kapıdan: gerçek ünite `services/kitap.ts`, sahte ünite (seviye `ornek`) `ui/kitap/yukle.ts`.
 */
import { Fragment } from "preact";
import { kesitBaglami } from "../services/kesit.ts";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import "../ui/kitap/kitap.css";
import { BulmacaOyun } from "../ui/kitap/oyun/BulmacaOyun.tsx";
import { oyunBulmaca, oyunHafiza, oyunIzgara, oyunQuiz, oyunZar } from "../ui/kitap/oyun/sec.ts";
import { avAdimi, IzgaraOyun, KelimeAviYaz } from "../ui/kitap/oyun/IzgaraOyun.tsx";
import { HafizaOyun } from "../ui/kitap/oyun/HafizaOyun.tsx";
import { QuizOyun } from "../ui/kitap/oyun/QuizOyun.tsx";
import { ZarOyun } from "../ui/kitap/oyun/ZarOyun.tsx";
import { bulmacaCevabi, kelimeAnlami, quizCarpan } from "../core/kitapOyun.ts";
import "../ui/tasarim/index.ts";
import { useApp } from "../state.ts";
import type { Adim, KitapBolumT, Paket } from "../core/kitapTur.ts";
import {
  ACIK_TURLER, adimBitisi, degerlendir, dogruCevap, ekranlar, etkinBasamak, gunKonumAnahtari, ilerle, konumAnahtari, konumEsle, ozet, sonrakiBolum,
  testPuani, uniteBitti, yeniKonum, hukumPuani, kumeKullanilan, type Basamak, type Cevap, type Hukum, type Konum,
  duzeltmeAdimi, oncekiYazi, yaziAnahtari, type OncekiYazi, konusanAyir
} from "../core/kitapOyna.ts";
import { paketAdimlari } from "@dw/shared";
import { gunAdimlari, uniteYuzde } from "../core/kitap.ts";
import { ucAdaylari, yonergeMetni } from "../core/kitapYonerge.ts";
import { dersBittiPaket, dersHatasi, svAdi } from "../services/tekrar.ts";
import { adimSayfaYolu, kitapAdimKaydet, kitapIlerleme, kitapPaketi } from "../services/kitap.ts";
import { gorunumSec, nefesNoktalari } from "../core/kitapGorunum.ts";
import { AdimKabugu, SonucPaneli, cevapGizlenir, type BirDahaHal } from "../ui/kitap/AdimKabugu.tsx";
import { dersBasligi } from "../core/dersKarti.ts";
import { BilgiGovde, BoslukGovde, DikteGovde, EsleGovde, IsaretleGovde, KonusGovde, PartnerGovde, SecGovde, SiralaGovde, TekrarlaGovde, YazGovde } from "../ui/kitap/govdeler.tsx";
import { CerceveGorunum } from "../ui/kitap/gorunumler.tsx";
import { FotoSerit, hikayeKaresiNo } from "../ui/kitap/FotoSerit.tsx";
import { BolumSonu, UniteSonu, type UniteSonuVeri } from "../ui/kitap/sonlar.tsx";
import { ProvaKapisi } from "../ui/kitap/prova/ProvaKapisi.tsx";
import { UniteSahnesiKapisi } from "../ui/kitap/prova/UniteSahnesi.tsx";
import { KarisikKapisi } from "../ui/kitap/tekrar/Karisik.tsx";
import { konumOku, konumYaz, sonucBildir, yaziKaydet, yaziOku } from "../ui/kitap/oturum.ts";
import { kimlikGocu } from "../services/kimlikGoc.ts";
import { ORNEK, paketYukle, rafAdresi, type Yukleme } from "../ui/kitap/yukle.ts";
import { birTaneDaha, cevrimici, gorevAcik, nedenSor, ogretmeneSor, yardimDegisti, type Kisi } from "../ui/kitap/yz.ts";
import { birDahaGirdisi, birDahaUygun, EK_SINIR, ekAdim, soruGirdisi } from "../core/kitapYardim.ts";
import { OgretmeneSor } from "../ui/kitap/kit/OgretmeneSor.tsx";
import { speak } from "../services/speech.ts";
import { okumaSatirlari } from "../core/konusmaSira.ts";
import { cumleOku } from "../ui/kitap/konusma.tsx";
import { BosDurumKarti, Brezi, Simge } from "../ui/tasarim/index.ts";
import { kutlamaAcik } from "../services/efekt.ts";
import { go } from "../state.ts";
import { katmandanCik } from "../ui/tasarim/katman.ts";
import { ilerlemeVarMi, kitapDizini, kitapYoluAcik, sonYedek, uniteYuzdeleri } from "../services/kitapYol.ts";
import { kitapYuzdesi, uniteAnahtari, uniteSonuOzeti, yedekEski } from "../core/kitapYol.ts";
import { bosIlerleme } from "../core/kitap.ts";
import { xpOku } from "../services/ilerleme.ts";
import { seri as gunSerisi } from "../core/gun.ts";

const E2E = import.meta.env.MODE === "e2e";
const GERI = "#/yol";
const e2eBayrak = (k: string): string | null => { try { return sessionStorage.getItem(k); } catch { return null; } };
/** K-6b: öğrencinin cevabı düz metin ("Öğretmene sor"un bağlamı; yalnız kapalı türlerde) */
function cevapMetni(a: Adim, oge: number, c: Cevap): string | undefined {
  if (c.tur === "bosluk" || c.tur === "dikte") return c.metin;
  if (c.tur === "sec" && a.govde.tur === "sec") return c.secilen.map((i) => (a.govde as Extract<Adim["govde"], { tur: "sec" }>).ogeler[oge]?.secenekler[i]).filter(Boolean).join(", ");
  return undefined;
}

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

/** Tek kapı: sahte ünite `yukle.ts`'ten, A1/A2 paketi raftan `kitapPaketi` ile (şemayla doğrulanmış) */
async function paketGetir(seviye: string, unite: number): Promise<Yukleme> {
  if (seviye === ORNEK) return paketYukle(seviye, unite);
  if (seviye !== "A1" && seviye !== "A2") return { durum: "yok", ileti: "Böyle bir seviye yok." };
  try {
    const p = await kitapPaketi(seviye, unite);
    return p ? { durum: "hazir", paket: p, ornek: false } : { durum: "yok", ileti: "Bu ünitenin paketi bu cihazda yok. Ayarlar'da raf bağlantını kontrol et." };
  } catch { return { durum: "yok", ileti: "Ünite paketi okunamadı." }; }
}
const gercekSeviye = (s: string): "A1" | "A2" | null => (s === "A1" || s === "A2" ? s : null);

/** Oynatılan kapsam: bir bölüm ya da bir gün (ikisi de adım listesi + kaldığı yer anahtarı) */
type Kapsam = { tur: "bolum"; b: KitapBolumT; adimlar: Adim[]; anahtar: string; baslik: string }
  | { tur: "gun"; gun: number; adimlar: Adim[]; anahtar: string; baslik: string };

export function KitapEkrani({ seviye, unite, bolum: harf, destek, gun }: { seviye: string; unite: number; bolum: string; destek?: Basamak; gun?: number }) {
  const [y, setY] = useState<Yukleme | null>(null);
  // K-27c: açık ünitenin kesit dosyası (Almanca cümle kitabın kaydından çalınır; yoksa cihaz sesi)
  useEffect(() => { kesitBaglami(seviye === ORNEK ? null : { seviye, unite }); return () => kesitBaglami(null); }, [seviye, unite]);
  useEffect(() => {
    let canli = true;
    // e2e tabakası: "yükleniyor" hâlini görüntülemek için paket bekletilir (yalnız e2e derlemesi)
    if (E2E && e2eBayrak("e2e-kitap-bekle")) return;
    void paketGetir(seviye, unite).then((r) => { if (canli) setY(r); });
    return () => { canli = false; };
  }, [seviye, unite]);
  if (!y) return <KitapYukleniyor />;
  if (y.durum === "yok") return <KitapHata baslik="Ünite açılamadı" aciklama={y.ileti} />;
  if (gun !== undefined) {
    const adimlar = gunAdimlari(y.paket, gun);
    if (!adimlar.length) return <KitapHata baslik="Bu gün pakette yok" aciklama="Günü kontrol et." />;
    // K-5: başlıkta ünitenin içindeki sıra ("2. gün"); paketteki gün numarası (202) öğrenciye görünmez
    const sira = [...y.paket.gunler].map((g) => g.gun).sort((a, b) => a - b).indexOf(gun) + 1;
    const k: Kapsam = { tur: "gun", gun, adimlar, anahtar: gunKonumAnahtari(seviye, unite, gun), baslik: `${sira || gun}. gün` };
    return <BolumOynatici key={`${seviye}/${unite}/gun/${gun}`} seviye={seviye} paket={y.paket} k={k} ornek={y.ornek} destek={destek} />;
  }
  const b = y.paket.bolumler.find((x) => x.harf === harf);
  if (!b) return <KitapHata baslik="Bu bölüm pakette yok" aciklama="Bölüm adını kontrol et." />;
  const k: Kapsam = { tur: "bolum", b, adimlar: b.adimlar, anahtar: konumAnahtari(seviye, unite, b.harf), baslik: b.baslik_de };
  return <BolumOynatici key={`${seviye}/${unite}/${harf}`} seviye={seviye} paket={y.paket} k={k} ornek={y.ornek} destek={destek} />;
}

/** Oturumdaki TEST adımları (bölümün `test` ölçüsüyle): gün oturumunda yalnız o güne düşenler */
function testKapsami(paket: Paket, adimlar: readonly Adim[]): Pick<KitapBolumT, "adimlar" | "test"> | null {
  const t = paket.bolumler.find((x) => x.harf === "TEST" && x.test);
  if (!t) return null;
  const ids = new Set(adimlar.map((a) => a.id));
  const ta = t.adimlar.filter((a) => ids.has(a.id));
  return ta.some((a) => a.puan) ? { adimlar: ta, test: t.test } : null;
}

function BolumOynatici({ seviye, paket, k: kapsam, ornek, destek }: { seviye: string; paket: Paket; k: Kapsam; ornek: boolean; destek?: Basamak }) {
  const { api, profile } = useApp();
  const kisi: Kisi = { address: profile.address };
  const anahtar = kapsam.anahtar;
  const adimlar = kapsam.adimlar;
  const dizi = useMemo(() => ekranlar({ adimlar }), [adimlar]);
  // K-43: seviyesiz eski kayıtlar (hata işareti, hafıza oyunu en iyisi) paket önbellekteyken seviyeli anahtara taşınır
  useEffect(() => { void kimlikGocu(); }, []);
  // K-8a: kitap kılığı — adım başına görünüm, tek tip akışta nefes noktaları, adımın bölüm harfi
  const gorunumler = useMemo(() => adimlar.map((a) => gorunumSec(a)), [adimlar]);
  const nefes = useMemo(() => nefesNoktalari(gorunumler), [gorunumler]);
  const harfi = useMemo(() => new Map(paket.bolumler.flatMap((b) => b.adimlar.map((a) => [a.id, b.harf] as const))), [paket]);
  // K-8a düzeltme md. 6: bölüm sınırları ilerleme çubuğunda çentik
  const centikler = useMemo(() => adimlar.flatMap((a, i) => (i > 0 && harfi.get(a.id) !== harfi.get(adimlar[i - 1]!.id) ? [i] : [])), [adimlar, harfi]);
  const gs = ornek ? null : gercekSeviye(seviye);
  const [konum, setKonum] = useState<Konum | null>(null);
  const [hukum, setHukum] = useState<Hukum | null>(null);
  /* K-6b: "Öğretmene sor" çekmecesi, "Bir tane daha" ek maddesi (ilerlemeye yazılmaz), öğrencinin son cevabı (soruya bağlam) */
  const [sorAcik, setSorAcik] = useState(false);
  /** K-101 md. 5: kelime avı biten yazma adımı (üstteki yönerge avınkinden kitabınkine döner; av ile yönerge hep aynı evrede) */
  const [avBitti, setAvBitti] = useState<string | null>(null);
  const [ek, setEk] = useState<{ adim: Adim; sira: number; asil: Hukum; hukum: Hukum | null } | null>(null);
  const [ekSay, setEkSay] = useState<Record<string, number>>({});
  /* K-46a md. 3: sıra bağımsız kümede doğru verilen cevaplar (adım → öğe → biçim); aynı cevap ikinci öğede geçmez */
  const [kumeCevap, setKumeCevap] = useState<Record<string, Record<number, string>>>({});
  const [birDahaHal, setBirDahaHal] = useState<Record<string, BirDahaHal>>({});
  const sonCevap = useRef<string | undefined>(undefined);
  /** K-94: bu oturumda "Bir daha dene" denilen ekranlar (anahtar) ve gövdeyi yeniden kuran sayaç */
  const denendi = useRef<Set<string>>(new Set());
  const [secimSifir, setSecimSifir] = useState(0);
  const [, yardimYenile] = useState(0);
  useEffect(() => yardimDegisti(() => yardimYenile((n) => n + 1)), []);
  const [ustUste, setUstUste] = useState(0);
  const [unite, setUnite] = useState(false);
  const [uniteninPuani, setUniteninPuani] = useState(0);
  /** K-12: ünite sonunun sayıları, kitap yüzdesi ve sıradaki ünite (okunamazsa ekran yalnız puanla açılır) */
  const [uniteVeri, setUniteVeri] = useState<UniteSonuVeri & { sonraki?: number }>({});
  async function uniteVerisiKur(hepsi: readonly (Konum | undefined)[]) {
    try {
      let oz = uniteSonuOzeti(paket, gs ? await kitapIlerleme(gs, paket.unite) : bosIlerleme());
      let kitapYuzde: number | undefined, sonraki: number | undefined;
      if (gs) {
        const d = await kitapDizini();
        kitapYuzde = kitapYuzdesi(gs, await uniteYuzdeleri(d.dizin));
        sonraki = d.dizin?.uniteler.find((u) => u.seviye === gs && u.unite === paket.unite + 1 && u.paket)?.unite;
      } else {
        // sahte ünite ilerleme yazmaz: ilk deneme sonuçları ve kurulan cümleler oturum kayıtlarından
        const v = hepsi.flatMap((k) => Object.values(k?.sonuc ?? {})).filter((x): x is boolean => typeof x === "boolean");
        const tb = paket.bolumler.find((x) => x.harf === "TEST" && x.test);
        const tk = tb ? hepsi[paket.bolumler.indexOf(tb)] : undefined;
        const tp = tb && tk ? testPuani({ adimlar: tb.adimlar, test: tb.test }, tk.sonuc) : null;
        oz = { ...oz, ilkDogru: v.length ? Math.round((100 * v.filter(Boolean).length) / v.length) : 0, cumle: new Set(hepsi.flatMap((k) => k?.cumleler ?? [])).size,
          test: tp ? { puan: tp.puan, toplam: tp.toplam, esik: tp.esik, gecti: tp.gecti } : null };
        kitapYuzde = kitapYuzdesi("A2", new Map([[uniteAnahtari("A2", paket.unite), 100]]));
      }
      setUniteVeri({ unite: paket.unite, ozet: oz, ...(kitapYuzde !== undefined ? { kitapYuzde } : {}), ...(sonraki !== undefined ? { sonraki } : {}) });
    } catch { /* depo ya da dizin okunamadı: ünite sonu puanla açılır */ }
  }
  /** çekmeceden adresle çıkılıyor: adres değişiminin popstate'i çekmeceyi "geri" sanıp ikinci kez yönlendirmesin */
  const cikiyor = useRef(false);
  // K-5: kitap yolu açıkken gün oturumu ünite ekranından açılır ve oraya döner (gün sonunda "Sonraki gün" yerine ünite ekranı)
  const yolda = kitapYoluAcik() && !!gs;
  const geri = yolda ? `#/kitap/${encodeURIComponent(seviye)}/${paket.unite}` : GERI;
  const [yedekNotu, setYedekNotu] = useState(false);
  /** K-12: üst üste çalışılan gün (bölüm ve gün sonu rozeti) */
  const [seri, setSeri] = useState(0);
  useEffect(() => { void xpOku().then((x) => setSeri(gunSerisi(x))).catch(() => { /* yok */ }); }, []);
  useEffect(() => { if (yolda) void Promise.all([sonYedek(), ilerlemeVarMi()]).then(([s, v]) => setYedekNotu(yedekEski(s, Date.now(), v))).catch(() => { /* yok */ }); }, []);
  // K-8a düzeltme md. 3: A1 hikâye kareleri (şerit) ve sayfalarının adresleri
  const kareAdimlari = useMemo(() => (paket.seviye === "A1" ? adimlar.filter((a) => a.kutu && hikayeKaresiNo(a.id) !== null) : []), [adimlar, paket]);
  const [kareSrc, setKareSrc] = useState<Record<string, string | null>>({});
  useEffect(() => {
    let canli = true;
    void Promise.all(kareAdimlari.map(async (a) => [a.id, await rafAdresi(adimSayfaYolu(paket, a), ornek)] as const))
      .then((x) => { if (canli) setKareSrc(Object.fromEntries(x)); });
    return () => { canli = false; };
  }, [kareAdimlari]);
  const [src, setSrc] = useState<{ kirpim: string | null; ses: string | null; video: string | null; altyazi: string | null; hazir?: boolean }>({ kirpim: null, ses: null, video: null, altyazi: null });

  useEffect(() => {
    // e2e tabakası: istenen ekrandan başla (yalnız e2e derlemesi)
    const e2eEkran = E2E ? e2eBayrak("e2e-kitap-ekran") : null;
    if (e2eEkran !== null) { try { sessionStorage.removeItem("e2e-kitap-ekran"); } catch { /* yok */ } const n = Math.min(dizi.length - 1, Number(e2eEkran) || 0); setKonum({ ...yeniKonum(destek ?? 1), ekran: n, sonuc: Object.fromEntries(dizi.slice(0, n).map((x) => [x.anahtar, null])) }); return; }
    void konumOku(anahtar).then((k) => {
      const u = konumEsle(k, dizi);
      setKonum(u ? (destek !== undefined && u.ekran === 0 ? { ...u, basamak: destek } : u) : yeniKonum(destek ?? 1));
    });
  }, [anahtar]);

  const e = konum && !konum.bitti ? dizi[konum.ekran] : undefined;
  const adim: Adim | undefined = e ? adimlar[e.adim] : undefined;
  useEffect(() => {
    if (!adim) return;
    let canli = true;
    setSrc({ kirpim: null, ses: null, video: null, altyazi: null, hazir: false });
    const sayfa = adim.kutu ? adimSayfaYolu(paket, adim) : null;
    void Promise.all([rafAdresi(sayfa, ornek), rafAdresi(adim.medya?.ses, ornek), rafAdresi(adim.medya?.video, ornek), rafAdresi(adim.medya?.altyazi, ornek)])
      .then(([kirpim, ses, video, altyazi]) => { if (canli) setSrc({ kirpim, ses, video, altyazi, hazir: true }); });
    return () => { canli = false; };
  }, [adim?.id]);
  /* K-23: `yaz.onceki` adımında öğrencinin o adımda yazdığı metin (yoksa modeli) yazma alanının üstünde; önce kayıt biter, sonra okunur */
  const tumAdimlar = useMemo(() => paketAdimlari(paket), [paket]);
  const yaziSoz = useRef<Promise<void>>(Promise.resolve());
  const [onceki, setOnceki] = useState<{ id: string; v: OncekiYazi | null } | null>(null);
  useEffect(() => {
    const g = adim?.govde;
    if (!adim || g?.tur !== "yaz" || !g.onceki) { setOnceki(null); return; }
    let canli = true;
    const oncekiId = g.onceki;
    // okuma gelene kadar model kart durur (boş bant yok); kayıt gelince öğrencinin metniyle yer değiştirir
    setOnceki({ id: adim.id, v: oncekiYazi(g, tumAdimlar, null) });
    void yaziSoz.current.then(() => yaziOku(yaziAnahtari(seviye, paket.unite, oncekiId)))
      .then((m) => { if (canli) setOnceki({ id: adim.id, v: oncekiYazi(g, tumAdimlar, m) }); });
    return () => { canli = false; };
  }, [adim?.id]);

  if (!konum) return <KitapYukleniyor metin="Kaldığın yer açılıyor…" />;

  if (konum.bitti || !e || !adim) {
    if (unite) {
      const tb = paket.bolumler.find((x) => x.harf === "TEST" && x.test);
      const { sonraki, ...veri } = uniteVeri;
      return <UniteSahnesiKapisi seviye={seviye} unite={paket.unite} ornek={ornek}><KarisikKapisi seviye={gs ?? ""} unite={paket.unite}>{(karisik) => <UniteSonu baslik={paket.baslik_de} puan={uniteninPuani} {...veri} {...(karisik ? { karisik } : {})} birimAdi={paket.seviye === "A1" ? "Ders" : "Ünite"}
        anaMetin={sonraki !== undefined ? "Sıradaki ünite" : "Yola dön"}
        onGec={() => katmandanCik(() => { if (sonraki !== undefined) location.hash = `#/kitap/${encodeURIComponent(seviye)}/${sonraki}`; else go("yol"); })}
        {...(tb ? { testBaslik: tb.baslik_de, onTest: () => katmandanCik(() => { location.hash = `#/kitap/${encodeURIComponent(seviye)}/${paket.unite}/TEST`; }) } : {})} />}</KarisikKapisi></UniteSahnesiKapisi>;
    }
    const tk = testKapsami(paket, adimlar);
    const test = tk ? testPuani(tk, konum.sonuc) : null;
    const o = ozet(konum, kapsam.tur === "bolum" ? kapsam.b : undefined);
    if (test) o.gecti = test.gecti;
    if (kapsam.tur === "gun") {
      const gunler = [...paket.gunler].map((g) => g.gun).sort((a, b) => a - b);
      const sonrakiGun = yolda ? null : gunler.find((g) => g > kapsam.gun) ?? null;
      return <ProvaKapisi seviye={seviye} unite={paket.unite} gun={kapsam.gun} ornek={ornek} bilgi={{ ...(profile.displayName ? { ad: profile.displayName } : {}) }}><div class="ds kt" data-test="bolum-sonu" data-gun={kapsam.gun}>
        <BolumSonu baslik={paket.baslik_de} ust={`${kapsam.baslik} bitti`} seri={seri} o={o} test={test} cumleler={ucAdaylari(konum.cumleler, konum.yanlis)} secili={konum.uc} sonraki={sonrakiGun !== null ? "gun" : null} sonrakiMetin="Sonraki gün"
          not={yedekNotu ? <p class="kt-yedek-not" data-test="yedek-hatirlatma">Son yedeğin bir haftadan eski. <a href="#/ben">Ben'de ilerlemeni dışa aktar.</a></p> : undefined}
          onKapat={() => { if (!cikiyor.current) katmandanCik(() => { location.hash = geri; }); }}
          onBitir={async (uc) => {
            const k = { ...konum, uc }; await konumYaz(anahtar, k);
            if (gs) void dersBittiPaket(gs, paket.unite, dizi.map((x) => adimlar[x.adim]?.id ?? ""), uc ?? []).catch(() => { /* tekrar kaydı yazılamadı: ders yine biter */ });
            const bitti = gs ? uniteYuzde(paket, await kitapIlerleme(gs, paket.unite)) === 100 : false;
            katmandanCik(() => {
              cikiyor.current = !bitti;
              setKonum(k);
              if (bitti) { setUniteninPuani(k.puan); void uniteVerisiKur([k]); setUnite(true); }
              else location.hash = sonrakiGun !== null ? `#/kitap/${encodeURIComponent(seviye)}/${paket.unite}/gun/${sonrakiGun}` : geri;
            });
          }} />
      </div></ProvaKapisi>;
    }
    const b = kapsam.b;
    const sonraki = sonrakiBolum(paket, b.harf);
    return <div class="ds kt" data-test="bolum-sonu">
      <BolumSonu baslik={b.baslik_de} seri={seri} o={o} test={test} cumleler={ucAdaylari(konum.cumleler, konum.yanlis)} secili={konum.uc} sonraki={sonraki}
        onKapat={() => { if (!cikiyor.current) katmandanCik(() => { location.hash = GERI; }); }}
        onBitir={async (uc) => {
          const k = { ...konum, uc }; await konumYaz(anahtar, k);
          if (gs) void dersBittiPaket(gs, paket.unite, dizi.map((x) => adimlar[x.adim]?.id ?? ""), uc ?? []).catch(() => { /* tekrar kaydı yazılamadı: ders yine biter */ });
          const hepsi: Record<string, Konum | undefined> = {};
          for (const x of paket.bolumler) hepsi[x.harf] = x.harf === b.harf ? k : await konumOku(konumAnahtari(seviye, paket.unite, x.harf));
          const bitti = uniteBitti(paket, hepsi);
          setUniteninPuani(Object.values(hepsi).reduce((t, x) => t + (x?.puan ?? 0), 0));
          // çekmecenin geçmiş kaydı önce geri alınır (adres değişimi çekmeceyi "geri" sanıp kapatmasın; ünite sonu katmanı yeni kayıt açar)
          katmandanCik(() => {
            cikiyor.current = !bitti;
            setKonum(k);
            if (bitti) { void uniteVerisiKur(paket.bolumler.map((x) => hepsi[x.harf])); setUnite(true); }
            else location.hash = sonraki ? `#/kitap/${encodeURIComponent(seviye)}/${paket.unite}/${sonraki}` : GERI;
          });
        }} />
    </div>;
  }

  const tur = adim.govde.tur;
  const tohum = `${adim.id}`;
  const kullanilan = tur === "bosluk" ? kumeKullanilan(adim.govde as Extract<Adim["govde"], { tur: "bosluk" }>, e.oge, kumeCevap[adim.id] ?? {}) : [];
  const basamak = tur === "bosluk" ? etkinBasamak(konum.basamak, adim.govde as Extract<Adim["govde"], { tur: "bosluk" }>, e.oge, `${tohum}:${e.oge}`, kullanilan) : konum.basamak;
  /* K-94: yanlışta "Bir daha dene": aynı madde yeniden açılır; ilk deneme yanlış sayılır, hata Hatalarım'a o an yazılır */
  const hataYaz = (h: Hukum) => {
    const sv = gs ? svAdi(gs) : null;
    // K-46a md. 6: maddeli adımda (eşleştirme) yalnız ilk denemede yanlış yapılan çiftler, her biri ayrı madde
    const hataId = `${sv}:u${String(paket.unite).padStart(2, "0")}:${adim.id}#${e.oge}`;
    if (sv && h.tekrar?.length) for (const t of h.tekrar) void dersHatasi({ id: `${hataId}:${t.ek}`, adim: adim.id, cevap: t.cevap }).catch(() => { /* yok */ });
    else if (sv && h.dogru === false && h.dogrusu) void dersHatasi({ id: hataId, adim: adim.id, cevap: h.dogrusu, ...(h.cumle ? { cumle: h.cumle } : {}) }).catch(() => { /* yok */ });
  };
  const yenidenDene = () => {
    if (!hukum || hukum.dogru !== false) return;
    if (!denendi.current.has(e.anahtar)) hataYaz(hukum);
    denendi.current.add(e.anahtar);
    sonCevap.current = undefined; setSecimSifir((n) => n + 1); setHukum(null);
  };
  const devam = (h0: Hukum) => {
    const ikinci = denendi.current.has(e.anahtar);
    const h: Hukum = ikinci ? { ...h0, ilkYanlis: true } : h0;
    setEk(null); setSorAcik(false); sonCevap.current = undefined;
    const k = ilerle(konum, dizi, adimlar, h); setKonum(k); setHukum(null); void konumYaz(anahtar, k);
    // K-6c2: dersteki yanlış kapalı madde Hatalarım kuyruğuna (yalnız gerçek ünite; doğrusu olan madde)
    if (!ikinci) hataYaz(h);
    // biten adım ünite ilerlemesine (uniteYuzde, gunYuzde, kaldigiAdim bundan dolar); sahte ünitede kayıt yok
    const bitis = adimBitisi(k, dizi, adimlar, konum.ekran);
    if (bitis && gs) { const { id, ...s } = bitis; void kitapAdimKaydet(gs, paket.unite, id, s).catch(() => { /* depolama yoksa yalnız bu oturum */ }); }
  };
  const onCevap = (c: Cevap) => {
    if (hukum) return;
    sonCevap.current = cevapMetni(adim, e.oge, c);
    if (c.tur === "yaz") { const m = c.metin; yaziSoz.current = yaziSoz.current.then(() => yaziKaydet(yaziAnahtari(seviye, paket.unite, adim.id), m)); }
    const h = degerlendir(adim, e.oge, c, kullanilan);
    if (c.tur === "bosluk" && h.dogru === true && h.dogrusu) setKumeCevap((x) => ({ ...x, [adim.id]: { ...x[adim.id], [e.oge]: h.dogrusu! } }));
    setUstUste(sonucBildir(h));
    if (ACIK_TURLER.includes(tur) && tur !== "yaz") { devam(h); return; }
    // K-94: yeniden denemede doğru: "İkinci denemede tamamladın", puan en az (ilk deneme yanlıştı)
    if (denendi.current.has(e.anahtar) && h.dogru === true && !h.duzeltildi) { h.duzeltildi = true; h.ilkOran = 0; }
    // tamamlanan cümle seslenir: adımın kaydı varsa öğrenci onu medya çubuğundan dinler, yoksa cihaz sesi okur
    if (h.dogru === true && h.cumle && !adim.medya?.ses) void cumleOku(h.cumle, okumaSatirlari(adim, e.oge, h.cumle, h.dogrusu));
    setHukum(h);
  };
  // K-6b "Bir tane daha": ek madde aynı gövdeyle (tek madde), puan verir, konuma ve ünite ilerlemesine yazılmaz
  const ekCevap = (c: Cevap) => {
    if (!ek || ek.hukum) return;
    sonCevap.current = cevapMetni(ek.adim, 0, c);
    const h = degerlendir(ek.adim, 0, c);
    setUstUste(sonucBildir(h));
    if (h.dogru === true && h.cumle) void cumleOku(h.cumle, okumaSatirlari(ek.adim, 0, h.cumle, h.dogrusu));
    setEk({ ...ek, hukum: h });
  };
  const sayilan = ekSay[adim.id] ?? 0;
  const birDahaIste = async (asil: Hukum) => {
    // ikinci ve üçüncü ek madde bir öncekinden türer: girdi değişir (aynı girdi önbellekten aynı maddeyi verirdi)
    const girdi = birDahaGirdisi(ek ? ek.adim : adim, ek ? 0 : e.oge, paket.kelimeler);
    if (!girdi) return;
    setBirDahaHal((x) => ({ ...x, [adim.id]: "bekliyor" }));
    const r = await birTaneDaha(api, girdi);
    if (r.durum === "tamam") {
      const sira = sayilan + 1;
      setEkSay((x) => ({ ...x, [adim.id]: sira }));
      setBirDahaHal((x) => ({ ...x, [adim.id]: sira >= EK_SINIR ? "bitti" : "hazir" }));
      setEk({ adim: ekAdim(adim, r.madde, sira), sira, asil, hukum: null });
    } else setBirDahaHal((x) => ({ ...x, [adim.id]: r.durum === "yok" ? "bitti" : "hazir" }));
  };
  const etkinHukum = ek ? ek.hukum : hukum;
  const birDahaGoster = birDahaUygun(adim.govde) && cevrimici() && gorevAcik("bir_tane_daha") && (sayilan < EK_SINIR || birDahaHal[adim.id] === "bitti")
    && !!api.configured && etkinHukum?.dogru === true;
  const sorGoster = gorevAcik("ogretmene_sor") && !!api.configured;
  const ortak = ek
    ? { oge: 0, tohum: `${tohum}#ek${ek.sira}`, kilit: !!ek.hukum, hukum: ek.hukum, onCevap: ekCevap, gorunum: null }
    : { oge: e.oge, tohum, kilit: !!hukum, hukum, onCevap, gorunum: gorunumler[e.adim] ?? null };
  const g = ek ? ek.adim.govde : adim.govde;
  const ekBasamak = ek && g.tur === "bosluk" ? etkinBasamak(konum.basamak, g, 0, `${tohum}#ek${ek.sira}:0`) : basamak;
  // K-8b: oyun seçimi kancası; oyun ekranı gövdenin verisini kuramıyorsa adım K-8a görünümüyle çizilir.
  // "Bir tane daha" ek maddesi (K-6b) oyun tahtasıyla değil olağan gövdeyle çizilir.
  const bulmaca = ek ? null : oyunBulmaca(adim), hafiza = ek ? null : oyunHafiza(adim), quiz = !ek && oyunQuiz(adim), zarOyun = !ek && oyunZar(adim), izgara = ek ? null : oyunIzgara(adim);
  const izgaraAnlam = izgara ? izgara.yazim.map((y) => kelimeAnlami(paket.kelimeler, y)) : [];
  // K-8c1: quiz sonunda "Yeniden oyna": adımın ilk sorusuna dönülür (ilk denemenin puanı korunur)
  const quizYeniden = () => { const i = dizi.findIndex((x) => x.adim === e.adim); if (i >= 0) { setHukum(null); setKonum({ ...konum, ekran: i }); } };
  // quizde süre biterse doğrusu puansız gösterilir: ceza yok, üst üste sayacı bozulmaz
  const onSure = () => { if (!hukum) setHukum({ ...degerlendir(adim, e.oge, dogruCevap(adim, e.oge)), dogru: null }); };
  // K-133: kaydı olmayan konuşmalı tekrar satırı iki sesle okunur (tekrar gövdesinin kendi ses düğmesi); kabuk tek sesle okumaz
  const okuAdim = ek ? ek.adim : adim;
  const ikiSes = g.tur === "tekrarla" && !okuAdim.medya?.ses ? okumaSatirlari(okuAdim, ortak.oge, konusanAyir(g.satirlar[ortak.oge] ?? "").metin) : null;
  const govde = g.tur === "bilgi" ? <BilgiGovde {...ortak} g={g} ders={dersBasligi(adim.yonerge_tr)} dokum={adim.medya?.dokum_de} onSor={sorGoster ? () => setSorAcik(true) : undefined} />
    : g.tur === "bosluk" && izgara ? <IzgaraOyun key={adim.id} {...ortak} kip="bosluk" g={g} kelimeler={izgara.kelimeler} yazim={izgara.yazim} anlamlar={izgaraAnlam} />
    : g.tur === "bosluk" && bulmaca ? <BulmacaOyun key={`${adim.id}#${e.oge}`} {...ortak} g={g} alt={bulmaca} cozulen={g.ogeler.slice(0, e.oge).map((o) => bulmacaCevabi(o.kabul))} anlam={kelimeAnlami(paket.kelimeler, bulmacaCevabi(g.ogeler[e.oge]!.kabul))} />
    : g.tur === "bosluk" ? <BoslukGovde key={ek ? `${adim.id}#ek${ek.sira}` : `${adim.id}#${e.oge}`} {...ortak} g={g} basamak={ekBasamak} kumeCevap={ek ? {} : kumeCevap[adim.id] ?? {}} />
    : g.tur === "sec" && quiz ? <QuizOyun key={`${adim.id}#${e.oge}`} {...ortak} g={g} onSure={onSure} ustUste={ustUste} sureli={konum.basamak < 2} onYeniden={quizYeniden} />
    : g.tur === "sec" ? <SecGovde key={ek ? `${adim.id}#ek${ek.sira}` : `${adim.id}#${e.oge}`} {...ortak} g={g} soru={ek ? undefined : yonergeMetni(adim)} />
    : g.tur === "esle" && zarOyun ? <ZarOyun key={adim.id} {...ortak} g={g} />
    : g.tur === "esle" && hafiza ? <HafizaOyun key={adim.id} {...ortak} g={g} acik={hafiza.acik} seviye={seviye} />
    : g.tur === "esle" ? <EsleGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "sirala" ? <SiralaGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "metinde_isaretle" ? <IsaretleGovde key={adim.id} {...ortak} g={g} />
    : g.tur === "dikte" ? <DikteGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} />
    : g.tur === "tekrarla" ? <TekrarlaGovde key={`${adim.id}#${e.oge}`} {...ortak} g={g} okuma={ikiSes} />
    : g.tur === "yaz" && izgara ? <KelimeAviYaz key={adim.id} bitti={avBitti === adim.id} onEvre={() => setAvBitti(adim.id)} av={(bitti) => <IzgaraOyun kip="av" kelimeler={izgara.kelimeler} yazim={izgara.yazim} anlamlar={izgaraAnlam} tohum={tohum} onBitti={bitti} />}
      yaz={() => <YazGovde {...ortak} g={g} adimYonerge={yonergeMetni(adim)} api={api} kisi={kisi} onceki={onceki?.id === adim.id ? onceki.v : null} duzeltme={duzeltmeAdimi(adim.yonerge_tr)} />} />
    : g.tur === "yaz" ? <YazGovde key={adim.id} {...ortak} g={g} adimYonerge={yonergeMetni(adim)} api={api} kisi={kisi} onceki={onceki?.id === adim.id ? onceki.v : null} duzeltme={duzeltmeAdimi(adim.yonerge_tr)} />
    : g.tur === "konus" ? <KonusGovde key={adim.id} {...ortak} g={g} adimYonerge={yonergeMetni(adim)} />
    : <PartnerGovde key={adim.id} {...ortak} g={g} api={api} kisi={kisi} />;
  // K-8a düzeltme md. 1: kendi düzeni olmayan gövdenin sahnesi kitabın biçimiyle çerçevelenir
  const cerceveli = <CerceveGorunum.Provider value={ortak.gorunum}>{govde}</CerceveGorunum.Provider>;
  const tts = g.tur === "dikte" ? g.cumleler[e.oge] : g.tur === "tekrarla" && !ikiSes ? g.satirlar[e.oge] : undefined;
  // K-101 md. 5: kelime avı sürerken üstteki tek yönerge avınkidir (kitabın yazma görevi av bitince gelir)
  const gosterilen = ek ? ek.adim : adim.govde.tur === "yaz" && izgara && avBitti !== adim.id ? avAdimi(adim, izgara.kelimeler.length) : adim;
  const ekOge = ek ? 0 : e.oge;
  const sorAc = sorGoster ? () => setSorAcik(true) : undefined;
  const panelHukum = ek ? ek.hukum : hukum;
  // K-94 "Bir daha dene" ve K-100: ilk yanlışta cevap önce gizli (sesli tekrar ve konuşma adımında açık kalır)
  const yenidenUygun = !ek && hukum?.dogru === false && !adim.test_alani && !quiz;
  const panelDevam = ek ? () => devam(ek.asil) : hukum ? () => devam(hukum) : () => {};
  return (<>
    <AdimKabugu key={ek ? `${adim.id}#ek${ek.sira}` : `${adim.id}#${e.oge}`} adim={gosterilen} ek={!!ek} onSor={sorAc} seviye={paket.seviye} bolum={harfi.get(adim.id)} nefes={e.oge === 0 && nefes.has(e.adim)} centikler={centikler} seri={ustUste}
      serit={kareAdimlari.length > 1 && hikayeKaresiNo(adim.id) !== null ? <FotoSerit simdi={adim.id} kareler={kareAdimlari.map((a) => ({ id: a.id, no: hikayeKaresiNo(a.id)!, kutu: a.kutu!, src: kareSrc[a.id] ?? null }))} /> : undefined} adimSira={e.adim} adimToplam={adimlar.length} geri={geri} kirpimSrc={src.kirpim}
      kirpimYukleniyor={(!ornek && !!adim.kutu && !src.hazir) || (E2E && e2eBayrak("e2e-kitap-kirpim-bekle") === "1")}
      medyaSrc={{ ses: src.ses, video: src.video, altyazi: src.altyazi }} tts={tts}
      alt={panelHukum ? <SonucPaneli key={ek ? `ek${ek.sira}` : "asil"} h={panelHukum} puan={panelHukum.dogru ? hukumPuani(panelHukum) * (quiz ? quizCarpan(ustUste - 1) : 1) : 0} ustUste={ustUste} onDevam={panelDevam}
        onNeden={() => nedenSor(api, panelHukum.dogrusu ?? "", `${yonergeMetni(adim)}${adim.yonerge_de ? ` (${adim.yonerge_de})` : ""}`)}
        sesli={panelHukum.cumle ? () => void cumleOku(panelHukum.cumle!, okumaSatirlari(ek ? ek.adim : adim, ek ? 0 : e.oge, panelHukum.cumle, panelHukum.dogrusu)) : undefined}
        onSor={sorAc}
        onYeniden={yenidenUygun ? yenidenDene : undefined}
        cevapGizli={yenidenUygun && cevapGizlenir(tur, denendi.current.has(e.anahtar))}
        birDaha={birDahaGoster ? { hal: birDahaHal[adim.id] ?? "hazir", onIste: () => void birDahaIste(ek ? ek.asil : panelHukum) } : undefined} /> : undefined}>
      {E2E && <span hidden data-test="e2e-cevap" data-basamak={ekBasamak} data-cevap={JSON.stringify(dogruCevap(gosterilen, ekOge, ek ? [] : kullanilan))} />}
      <Fragment key={`deneme${secimSifir}`}>{cerceveli}</Fragment>
    </AdimKabugu>
    {sorAcik && sorGoster && <OgretmeneSor key={`${gosterilen.id}#${ekOge}`} cevrimici={cevrimici()} onKapat={() => setSorAcik(false)} dinle={(de) => void speak(de, "de")}
      sor={(soru) => ogretmeneSor(api, soruGirdisi(gosterilen, ekOge, soru, panelHukum?.dogrusu ?? "", panelHukum ? sonCevap.current : undefined))} />}
  </>);
}
