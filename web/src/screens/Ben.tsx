/**
 * Ben (Hedef 3, PM-084 md. 5; hedef design/TARGET3 "Ben"): "Ne kazandım". Yeni özellik yok: yapabildiklerim (haftanın
 * can_do cümleleri, kanıttan hesaplanan noktalar), bu hafta (gerçek sayılar), kelime haritası (Sözlük), çalışma düzeni
 * (eski İlerlemem, sıfırsız) ve Ayarlar (Profil). Sesli günlük özelliği olmadığı için o kutu çizilmez.
 */
import { serbestKonusAcik } from "../services/konusma.ts";
import { kitapYoluAcik } from "../services/kitapYol.ts";
import { IlerlemeYedegi } from "../ui/kitap/yedek.tsx";
import { KitapBenOzet } from "./KitapYol.tsx";
import { useTespitDurumu } from "../ui/tespitDurum.tsx";
import { useEffect, useState } from "preact/hooks";
import type { Gun, LearnerItem } from "@dw/shared";
import { useApp } from "../state.ts";
import { db, getMeta } from "../data/db.ts";
import { loadM1Gun } from "../services/content.ts";
import { ilerlemeOku } from "../services/ilerleme.ts";
import { rafOku } from "../services/raf.ts";
import { kalanYuzde, payDegisti } from "../services/yzPay.ts";
import { haftaCumlesi, haftaGunleri, haftaNo, haftaSatiri, haftaSayilari, noktalar, taninanKelime } from "../core/ben.ts";
import { ErrorPanel, Loading } from "../ui/components.tsx";
import { Icon } from "../ui/icons.tsx";
import { usePlan } from "./Yol.tsx";
import { useKursAyar } from "../services/kurs.ts";
import { gunlerMetni, seciliUnite, uniteAdi } from "../core/kurs.ts";
import { eskiKabukNotu, kabukBilgisi, kabukSatiri, YENI_KABUKTA } from "../services/kabuk.ts";
import { cihazSesleri, onSesler, sesYolu, sttYolu, taniOku } from "../services/speech.ts";
import { almancaMi, KALITE_TR } from "../core/sesSec.ts";
import { adayListesi } from "../services/provaAday.ts";
import type { Aday } from "../core/prova.ts";
import { SesimBolumu } from "../ui/kitap/prova/Sesim.tsx";
import { TekrarBolumu, TekrarCizgi, TekrarSayi, TekrarSayilari } from "../ui/kitap/kit/tekrar.tsx";
import "../ui/kitap/kit/kit.css";
import { GECMIS_ANAHTAR, type Gecmis } from "../core/merdiven.ts";
import { merdivenOku } from "../services/tekrar.ts";
import { benOlcusu, type BenOlcusu } from "../core/bugunOlcu.ts";
import { benSatiri } from "../core/yonergeDili.ts";
import { yonergeGunuOku } from "../services/yonergeDili.ts";

const NOKTA_TR = ["anlıyorum", "söyleyebiliyorum", "kendiliğimden kullanıyorum"] as const;

interface BenVeri { gunler: Gun[]; items: Map<string, LearnerItem>; medyaBitti: Set<string> }

export function BenEkrani() {
  const tespit = useTespitDurumu();
  const { index, indexError } = useApp();
  const { plan, err, yok } = usePlan();
  const kursAyar = useKursAyar();
  const kursUnite = kursAyar && index ? seciliUnite(kursAyar, index.kurs) : null;
  const [v, setV] = useState<BenVeri | null>(null);
  const [rafYok, setRafYok] = useState(false);
  // e2e: yayımlanmış yeni kabuğun yetenekleri sayfadan verilebilir (yayında hep YENI_KABUKTA)
  const [kabukEski] = useState(() => eskiKabukNotu(undefined, (import.meta.env.MODE === "e2e" && (globalThis as any).__dwYeniKabukta) || YENI_KABUKTA));
  useEffect(() => { void rafOku().then((r) => setRafYok(!r)).catch(() => setRafYok(false)); }, []);
  // şu anki gün: planın sıradaki günü; hepsi bittiyse son gün
  const gun = plan?.simdi?.day ?? (plan?.gunler.length ? plan.gunler[plan.gunler.length - 1]!.day : 1);
  const hafta = haftaNo(gun);
  useEffect(() => {
    if (!index) return;
    let canli = true;
    setV(null);   // hafta değişince önceki haftanın cümleleri bir an bile çizilmez (inceleme #208 P2-2)
    const var_ = new Set(index.m1.map((g) => g.day));
    const gunNo = haftaGunleri(hafta).filter((d) => var_.has(d));
    (async () => {
      const [gunler, items, ilr] = await Promise.all([
        Promise.all(gunNo.map((d) => loadM1Gun(d).catch(() => null))).then((xs) => xs.filter((x): x is Gun => !!x)),
        db.items.toArray(), ilerlemeOku()
      ]);
      if (canli) setV({ gunler, items: new Map(items.map((i) => [i.itemId, i])), medyaBitti: ilr.medyaBitti });
    })().catch(() => { if (canli) setV({ gunler: [], items: new Map(), medyaBitti: new Set() }); });
    return () => { canli = false; };
  }, [index?.version, hafta]);
  if (indexError) return <ErrorPanel message={indexError} onRetry={() => location.reload()} />;
  if (!index || (!plan && !err && !yok) || !v) return <Loading />;

  const durum = new Map((plan?.gunler ?? []).map((g) => [g.day, g.durum]));
  const seviye = v.gunler[0]?.level ?? null;
  const kartlar = v.gunler.flatMap((g) => g.yeni_kartlar);
  // "kaydı dinledin": yalnız ses kayıtları (video ve köy dizisi sayılmaz; inceleme #208 P2-4)
  const medya = index.m1.filter((g) => haftaGunleri(hafta).includes(g.day)).flatMap((g) => g.medya.filter((m) => m.kind === "ses").map((m) => m.id));
  const sayi = haftaSayilari({ kartlar, items: v.items, bitenGun: v.gunler.filter((g) => durum.get(g.day) === "bitti").length, medya, medyaBitti: v.medyaBitti });
  const kelime = taninanKelime(v.items.values());
  return (
    <div class="ben" data-test="ben">
      <header class="koy-bas">
        <h1>Ne kazandım</h1>
        <p data-test="ben-hafta">{haftaSatiri(seviye, hafta)}</p>
      </header>
      {/* K-12 md. 5: bayrak açıkken üstte kitap yolu (ünite, gün, yüzde) */}
      {kitapYoluAcik() && <KitapBenOzet />}
      {/* K-6c4 md. 1: kelime ölçüsü (kalıcı, pekişiyor, unutuluyor) ve yedi günlük çizgi; kayıt yoksa bölüm yok */}
      {kitapYoluAcik() && <KelimeOlcusu />}
      {v.gunler.length > 0 && <>
        <section class="ben-cando" data-test="ben-cando" aria-label="Yapabildiklerim">
          {v.gunler.map((g) => {
            const n = noktalar(g.yeni_kartlar, v.items);
            const dolu = n.filter(Boolean).length;
            return (
              <div class={`ben-cd${durum.get(g.day) === "kilitli" ? " ileride" : ""}`} data-test="ben-cd" data-gun={g.day} data-dolu={dolu}>
                <span class="grow">{g.can_do.tr}</span>
                <span class="ben-noktalar" role="img" aria-label={`${g.can_do.tr} ${dolu ? NOKTA_TR.slice(0, dolu).join(", ") : "henüz kanıt yok"}`}>
                  {n.map((d) => <i class={d ? "d" : undefined} />)}
                </span>
              </div>
            );
          })}
        </section>
        <p class="ben-atif" data-test="ben-aciklama">Üç nokta: anlıyorum, söyleyebiliyorum, kendiliğimden kullanıyorum. Her biri iki ayrı günde gösterince dolar.</p>
      </>}
      <section class="ben-hafta" data-test="ben-bu-hafta">
        <b>Bu hafta</b>
        <p>{haftaCumlesi(sayi, hafta)}</p>
      </section>
      {/* K-6b md. 3: sunucunun son bildirdiği bugünkü pay (bilgi yoksa ya da dünküyse satır yok) */}
      <PaySatiri />
      {/* K-41a md. 4: bugün Almanca yönergelerin kaçında Türkçeye bakıldı (yönetici dengeyi bununla ayarlar; öğüt yok) */}
      {kitapYoluAcik() && <YonergeSatiri />}
      {/* PM-099: raf bağlı değilse tek satır (bağlıysa hiçbir şey); fotoğraflar açık lisanslı yedekle sürer. Satır doğrudan
          Ayarlar'daki Medya rafı kartına iner (#208 PM finali takip d) */}
      {rafYok && <a class="ben-raf" href="#/ben/ayarlar/raf" data-test="raf-bagla">Fotoğraf rafı bağlı değil. Bağla</a>}
      {/* K-16 A: web yeni bir kabuk yeteneği istiyor ve telefondaki kabukta yoksa tek satır (yeni kabuk yayımlanmadıysa hiç görünmez) */}
      {kabukEski && <p class="ben-kabuk" data-test="kabuk-eski">{kabukEski}</p>}
      {/* K-5 md. 7: ilerleme yedeği (kitap yolu bayrağıyla) */}
      {kitapYoluAcik() && <IlerlemeYedegi />}
      {/* K-19b: konuşma sayıları ve ses günlüğü (kitap yolu bayrağıyla) */}
      {kitapYoluAcik() && <SesimBolumu />}
      <div class="ben-satirlar">
        <a class="ben-satir" href="#/harita" data-test="kelime-haritam">
          <span class="ben-ic" style={{ background: "var(--m-bahce)" }} aria-hidden="true"><Icon name="harita" size={22} /></span>
          <span class="grow"><b>Kelime haritam</b><span>{kelime > 0 ? `${kelime} kelime` : "Tanıdığın kelimeler burada"}</span></span>
          <span aria-hidden="true">›</span>
        </a>
        {tespit && <a class="ben-satir" href={tespit.durum === "bitti" ? "#/seviye/rapor" : "#/seviye"} data-test="ben-tespit">
          <span class="ben-ic" style={{ background: "var(--m-kutuphane)" }} aria-hidden="true"><Icon name="chart" size={22} /></span>
          <span class="grow"><b>{tespit.durum === "bitti" ? "Seviye raporun" : "Seviye tespiti"}</b><span>{tespit.durum === "bitti" ? "Beceriler, haftalar, zorlandıkların" : tespit.durum === "yarida" ? "Yarıda; kaldığın yerden sürer" : "Nereden başlayacağını bulalım"}</span></span>
          <span aria-hidden="true">›</span>
        </a>}
        {serbestKonusAcik() && <a class="ben-satir" href="#/ben/hakkimda" data-test="hakkimda-ac">
          <span class="ben-ic" style={{ background: "var(--m-pazar)" }} aria-hidden="true"><Icon name="user" size={22} /></span>
          <span class="grow"><b>Kendim hakkında</b><span>İsteğe bağlı; konuşma görevlerinde örnek cevap senin bilgilerinle</span></span>
          <span aria-hidden="true">›</span>
        </a>}
        <a class="ben-satir" href="#/ben/kurs" data-test="kursum-ac">
          <span class="ben-ic" style={{ background: "var(--m-atolye)" }} aria-hidden="true"><Icon name="kitap" size={22} /></span>
          <span class="grow"><b>Kursum</b><span data-test="kursum-alt">{kursUnite ? `${uniteAdi(kursUnite)}${kursAyar?.gunler.length ? ` · ${gunlerMetni(kursAyar.gunler, true)}` : ""}` : "Kurstaki üniteyi seç; o hafta hemen açılır"}</span></span>
          <span aria-hidden="true">›</span>
        </a>
        <a class="ben-satir" href="#/ben/duzen" data-test="duzen-ac">
          <span class="ben-ic" style={{ background: "var(--m-radyo)" }} aria-hidden="true"><Icon name="clock" size={22} /></span>
          <span class="grow"><b>Çalışma düzenim</b><span>Odak süresi, seri, seviye ölçümü</span></span>
          <span aria-hidden="true">›</span>
        </a>
        <a class="ben-satir" href="#/ben/ayarlar" data-test="ayarlar-ac">
          <span class="ben-ic" style={{ background: "var(--m-kilitli)" }} aria-hidden="true"><Icon name="ayar" size={22} /></span>
          <span class="grow"><b>Ayarlar</b><span>Günlük hedef, sesler, medya rafı, hesap</span></span>
          <span aria-hidden="true">›</span>
        </a>
      </div>
      <Tanilama />
    </div>
  );
}

/** PM-142 md. 2.4: tek ekran görüntüsü kök nedeni göstersin — kabuk, cihazın Almanca sesleri, son sahnenin atamaları, son tanıma hatası */
function Tanilama() {
  const [kabuk, setKabuk] = useState("");
  const [, yenile] = useState(0);
  // sesler sonradan yüklenebilir (kabukta eklenti listesi): gelince yeniden çiz (inceleme #274 Ö-6)
  useEffect(() => { void kabukBilgisi().then((b) => setKabuk(kabukSatiri(b)), () => {}); return onSesler(() => yenile((n) => n + 1)); }, []);
  // PM kalıcı kararı md. 2: provada YZ'nin onayladığı, senaryoda olmayan söyleyişler (cihazda; yalnız buradan dışa aktarılır)
  const [adaylar, setAdaylar] = useState<Aday[]>([]);
  useEffect(() => { void adayListesi().then(setAdaylar, () => {}); }, []);
  const adayIndir = () => {
    const sirali = [...adaylar].sort((a, b) => b.n - a.n);
    const url = URL.createObjectURL(new Blob([JSON.stringify({ tur: "prova-aday", liste: sirali }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "prova-adaylari.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const t = taniOku(), yol = sesYolu();
  const sesler = cihazSesleri().filter(almancaMi).map((v) => `${v.name} (${KALITE_TR(v)})`);
  return (
    <details class="card tanilama" data-test="tanilama">
      <summary class="ac-baslik small"><b>Tanılama</b></summary>
      <p class="tiny" data-test="tani-satir">{kabuk}<br />
        Ses yolu: {yol} · Almanca sesler ({sesler.length}): {sesler.join(", ") || "yok"}<br />
        Son sahne: {t.sahne ?? "henüz yok"}<br />
        Tanıma: {sttYolu()} · son hata: {t.hata ?? "yok"}<br />
        Provada senaryoda olmayan cevaplar: <span data-test="aday-sayi">{adaylar.length}</span></p>
      {adaylar.length > 0 && <button class="btn sm" data-test="aday-indir" onClick={adayIndir}>Bu listeyi indir</button>}
    </details>
  );
}

/** K-6c4 md. 1 (hedef 13): öğrenci ilerlemesini sayıyla ve dürüstçe görür; "unutuluyor" sayısı Bahçe'ye götürür */
function KelimeOlcusu() {
  const [o, setO] = useState<BenOlcusu | null>(null);
  useEffect(() => {
    let canli = true;
    const simdi = new Date();
    void Promise.all([merdivenOku(), getMeta<Gecmis>(GECMIS_ANAHTAR).catch(() => undefined)])
      .then(([m, g]) => { if (canli) setO(benOlcusu(m, g && typeof g === "object" ? g : {}, simdi)); }, () => { /* kayıt okunamadı: bölüm yok */ });
    return () => { canli = false; };
  }, []);
  if (!o) return null;
  const u = o.olcu.unutulmak;
  return (
    <TekrarBolumu test="ben-olcu" baslik="Kelimelerin" bag={{ href: "#/isinma", metin: u ? `${u} kelimeyi tazele` : "Bahçe", test: "ben-olcu-bahce" }}>
      <TekrarSayilari>
        <TekrarSayi renk="mavi" test="ben-olcu-kalici" deger={o.olcu.kalici} ad="kalıcı" />
        <TekrarSayi renk="mor" test="ben-olcu-pekisiyor" deger={o.olcu.pekisiyor} ad="pekişiyor" />
        <TekrarSayi renk="turuncu" test="ben-olcu-unutulmak" deger={u} ad="unutuluyor" />
      </TekrarSayilari>
      <TekrarCizgi test="ben-olcu-cizgi" gunler={o.cizgi} baslik="Son yedi günde kalıcı" {...(o.artis ? { artis: `Bu hafta ${o.artis} yeni` } : {})} />
    </TekrarBolumu>
  );
}

/** K-6b md. 3: "Bugünkü yapay zekâ payı: %NN kaldı" (tek satır) */
function PaySatiri() {
  const [yuzde, setYuzde] = useState(() => kalanYuzde());
  useEffect(() => payDegisti(() => setYuzde(kalanYuzde())), []);
  return yuzde === null ? null : <p class="ben-atif" data-test="ben-pay">Bugünkü yapay zekâ payı: %{yuzde} kaldı.</p>;
}

/** K-41a md. 4: "Bugün 12 Almanca yönergenin 3'ünde Türkçeye baktın." (Almanca yönerge görülmediyse satır yok) */
function YonergeSatiri() {
  const [satir, setSatir] = useState<string | null>(null);
  useEffect(() => { void yonergeGunuOku().then((g) => setSatir(benSatiri(g)), () => {}); }, []);
  return satir ? <p class="ben-atif" data-test="ben-yonerge">{satir}</p> : null;
}
