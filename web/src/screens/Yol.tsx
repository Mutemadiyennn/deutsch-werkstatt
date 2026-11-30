import type { ComponentChildren } from "preact";
/**
 * Ders yolu (#58 A5b): İlk Hafta'nın 7 günü, her günün 4 seansı, açık "sıradaki adım", XP ve seri.
 * Kural: tamamlanan adım yeniden önerilmez; sonraki gün, önceki gün bitince açılır. Seviye XP ile değil kanıtla atlanır.
 */
import { useEffect, useState } from "preact/hooks";
import { yolSandigiAc, yolSandiklari } from "../services/gorev.ts";
import { YOL_SANDIK_XP } from "../core/gorev.ts";
import { Sandik } from "../ui/gorev.tsx";
import type { ContentIndex, Gun } from "@dw/shared";
import { useApp } from "../state.ts";
import { hatSecimiYaz, useKursAyar } from "../services/kurs.ts";
import { seciliUnite } from "../core/kurs.ts";
import { loadHaftaTesti, loadM1Gun } from "../services/content.ts";
import { gunBittiYaz, haftaSonuclari, ilerlemeOku, xpOku, type HaftaSonuc } from "../services/ilerleme.ts";
import { gecilenGunler, kisayolBekleyenleriUygula } from "../services/seviye.ts";
import { akisOzetleri, isinmaVar } from "../services/akisOzet.ts";
import { adimAdi, gunAdimlari, gunSonuId, gunOzeti, haftaBitti, haftaOf, haftalara, haftaSonuMu, seri, siradaki, yol, yolGunleri, yuklenecekHafta, type Adim, type GunDurum, type XpKayit } from "../core/gun.ts";
import { ErrorPanel, Loading, TopBar } from "../ui/components.tsx";
import { Icon } from "../ui/icons.tsx";
import POLICY from "../policy.json" with { type: "json" };

export interface Plan { gunler: (GunDurum & { durum: "bitti" | "simdi" | "kilitli" })[]; simdi: GunDurum | null; sonraki: Adim | null; xp: XpKayit; /** sonraki bir gün dosyası yüklenemedi */ eksik?: boolean;
  /** PR B-3: günler haftalara bölünmüş; `testler` pakette hafta sonu testi olan haftalar, `sonuclar` çözülen testler */
  haftalar: { hafta: number; gunler: Plan["gunler"]; durum: "bitti" | "simdi" | "kilitli" }[]; testler: Set<number>; sonuclar: Map<number, HaftaSonuc>;
  /** testi pakette olan ve paketteki bütün günleri kalıcı olarak bitmiş haftalar (`#/hafta/<H>` ekranıyla aynı kural; eksik dosyalı hafta girmez) */
  testHazir: Set<number> }

/**
 * Bugün ve Yol ekranlarının ortak verisi: günler + cihazdaki ilerleme + XP (index.m1 boşsa null).
 * Çok haftalı (PR B-3, PR B md. 3): yalnız içinde bulunulan haftanın gün dosyaları yüklenir (hafta, kalıcı gün bitişlerinden:
 * `yuklenecekHafta`); önceki haftalar "bitti", sonraki haftalar "kilitli" özet olarak girer (dosyaları yüklenmez). Yüklenen hafta
 * bütünüyle bittiyse bir sonraki hafta yüklenir. Bir gün dosyası gelmezse (çevrimdışı, önbellekte yok) o güne kadarki günlerle plan
 * kurulur — ileri gün atlanmaz; haftanın ilk günü bile gelmezse hata döner ve ekran "Tekrar dene" gösterir (inceleme #66 P1-4).
 */
export function usePlan(): { plan: Plan | null; err: string | null; yok: boolean; yenile: () => void } {
  const { index } = useApp();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const yok = !!index && index.m1.length === 0;
  useEffect(() => {
    if (!index || !index.m1.length) return;
    setErr(null);
    (async () => {
      const ozet = new Map(index.m1.map((g) => [g.day, g]));
      const days = yolGunleri(index.m1.map((g) => g.day));
      // PM-114 B: başlangıçtan önceki bitmemiş günler "atlandı" — yüklenecek hafta geçilen (biten ∪ atlanan) kümeden; test yalnız gerçek bitişten
      // #345 T2: yazılmış ama yarım kalmış kısa yol geçişi önce tamamlanır (geçiş kaybolmaz)
      await kisayolBekleyenleriUygula(index, haftaOf, async (h) => (await loadHaftaTesti(h))?.maddeler ?? []).catch(() => []);
      const [{ bitenler, atlanan, sinavla, gecilen }, sonuclar, xp] = await Promise.all([gecilenGunler(days), haftaSonuclari(), xpOku()]);
      const testler = new Set(Object.keys(index.files.hafta ?? {}).map(Number));
      // #345 T1: paketin bütün günleri geçildi ve bir kısmı sınavla: hiçbir gün yüklenmez, Bugün "paketi sınavla bitirdin" özetini
      // gösterir (son haftanın ilk gününe dönmez, kısa yol bağlantısı yeniden çıkmaz)
      if (days.length && days.every((d) => gecilen.has(d)) && days.some((d) => sinavla.has(d))) {
        const y = yol(days.map((d) => gunOzeti(d, ozet.get(d)!.title_tr, bitenler.has(d), atlanan.has(d), sinavla.has(d))));
        setPlan({ ...y, sonraki: null, xp, eksik: false, haftalar: haftalara(y.gunler), testler, sonuclar,
          testHazir: new Set([...testler].filter((h) => haftaBitti(h, days, bitenler))) });
        return;
      }
      let hafta = yuklenecekHafta(days, gecilen)!;
      let durumlar: GunDurum[] = [], eksik = -1;
      for (;;) {
        const hDays = days.filter((d) => haftaOf(d) === hafta);
        const sonuc = await Promise.allSettled(hDays.map((d) => loadM1Gun(d)));
        eksik = sonuc.findIndex((r) => r.status === "rejected");
        const gunler = (eksik < 0 ? sonuc : sonuc.slice(0, eksik)).map((r) => (r as PromiseFulfilledResult<Gun>).value);
        if (!gunler.length) throw new Error(`Günün dosyası yüklenemedi${sonuc[0]?.status === "rejected" ? `: ${String((sonuc[0] as PromiseRejectedResult).reason?.message || sonuc[0].reason)}` : ""}`);
        durumlar = await gunDurumlari(index, gunler, bitenler);
        const sonraki = days.find((d) => haftaOf(d) > hafta);
        if (eksik < 0 && durumlar.every((g) => g.bitti) && sonraki !== undefined) { hafta = haftaOf(sonraki); continue; }
        break;
      }
      const ilkGun = durumlar[0]!.day;
      const once = days.filter((d) => d < ilkGun).map((d) => gunOzeti(d, ozet.get(d)!.title_tr, bitenler.has(d) || (!atlanan.has(d) && !sinavla.has(d)), atlanan.has(d), sinavla.has(d)));
      // eksik dosya: o günden sonrası yola girmez (ileri gün atlanmaz); yoksa sonraki haftalar kilitli özet
      // ileri haftalarda kalıcı olarak bitmiş gün (kurs kipinde bitirilen ünite) "bitti" taşır: Yol onu kilitli göstermez (inceleme #298 P2-4)
      // sınavla geçilen ileri hafta (#345): günleri "sınavla geçildi" taşır (kilitli görünmez, tik de değil)
      const sonra = eksik >= 0 ? [] : days.filter((d) => haftaOf(d) > hafta).map((d) => gunOzeti(d, ozet.get(d)!.title_tr, bitenler.has(d), false, sinavla.has(d)));
      const y = yol([...once, ...durumlar, ...sonra]);
      setPlan({ ...y, sonraki: siradaki(y.simdi), xp, eksik: eksik >= 0, haftalar: haftalara(y.gunler), testler, sonuclar,
        testHazir: new Set([...testler].filter((h) => haftaBitti(h, days, bitenler))) });
    })().catch((e) => setErr(String(e?.message || e)));
  }, [index?.version, n]);
  return { plan, err, yok, yenile: () => setN((x) => x + 1) };
}

/**
 * Yüklenen günlerin adım durumları (`usePlan` ve kurs planı ortak). Biten gün kalıcı yazılır (sonradan hazır olan adım biten
 * günü geri açmaz); `bitenler` yerinde güncellenir.
 */
async function gunDurumlari(index: ContentIndex, gunler: Gun[], bitenler: Set<number>): Promise<GunDurum[]> {
  const basliklar = Object.fromEntries(index.temel.map((t) => [t.id, t.title_tr]));
  const ilr = await ilerlemeOku(gunler.flatMap((g) => g.yeni_kartlar));
  // akış günlerinin kaydı (PM-148 [ANA-T] md. 2): BAŞLA akıştaki yerin düğümünde, düğüm ✓'i akıştan
  ilr.akisOzet = await akisOzetleri(gunler.map((g) => g.day).filter((d) => ilr.akisBasladi?.has(d)));
  // kaydı olmayan ilk bitmemiş akış gününde planlayıcı ısınmayla mı başlayacak (inceleme #282 P1-1): BAŞLA'nın yeri doğru olsun
  const ilkGunu = gunler.find((g) => !ilr.gunBitti?.has(g.day) && g.halkalar?.length && !ilr.akisBasladi?.has(g.day));
  if (ilkGunu) ilr.isinmaOnce = (await isinmaVar(ilkGunu, index.m1)) ? new Set([ilkGunu.day]) : new Set();
  // Bugün'deki "N yeni kelime" Bahçe'nin gerçekten getireceği kart sayısı; derlemede indekse yazılır, plan 2 MB'lık
  // sözlüğü yüklemez (inceleme #66 2. ve 3. tur)
  ilr.kartlar = new Set(index.m1.flatMap((g) => g.kartlar));
  ilr.denemeler = new Set(Object.keys(index.files.deneme ?? {}));
  const durumlar = gunler.map((g: Gun) => gunAdimlari(g, ilr, basliklar));
  for (const g of durumlar) if (g.bitti && !bitenler.has(g.day)) { bitenler.add(g.day); void gunBittiYaz(g.day); }
  return durumlar;
}

/**
 * Kurs planı (K-02): seçili kurs ünitesinin günleri tek hafta olarak, A1 sırasından bağımsız. Ünitenin içinde günler sırayla
 * (`yol`): sıradaki gün ilk bitmemiş gündür. Dosyası gelmeyen günden sonrası girmez (usePlan ile aynı kural). Ünite yoksa null.
 */
export function useKursPlan(gunNo: readonly number[] | null): { plan: Plan | null; err: string | null } {
  const { index } = useApp();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const anahtar = gunNo?.join(",") ?? "";
  useEffect(() => {
    setPlan(null); setErr(null);
    if (!index || !gunNo?.length) return;
    let canli = true;
    (async () => {
      const [{ bitenler }, sonuclar, xp] = await Promise.all([gecilenGunler(index.m1.map((g) => g.day)), haftaSonuclari(), xpOku()]);
      const sonuc = await Promise.allSettled(gunNo.map((d) => loadM1Gun(d)));
      const eksik = sonuc.findIndex((r) => r.status === "rejected");
      const gunler = (eksik < 0 ? sonuc : sonuc.slice(0, eksik)).map((r) => (r as PromiseFulfilledResult<Gun>).value);
      if (!gunler.length) throw new Error("Ünitenin ilk gününün dosyası yüklenemedi");
      const y = yol(await gunDurumlari(index, gunler, bitenler));
      const days = index.m1.map((g) => g.day);
      const testler = new Set(Object.keys(index.files.hafta ?? {}).map(Number).filter((h) => gunNo.some((d) => haftaOf(d) === h)));
      if (canli) setPlan({ ...y, sonraki: siradaki(y.simdi), xp, eksik: eksik >= 0, haftalar: haftalara(y.gunler), testler, sonuclar,
        testHazir: new Set([...testler].filter((h) => haftaBitti(h, days, bitenler))) });
    })().catch((e) => canli && setErr(String(e?.message || e)));
    return () => { canli = false; };
  }, [index?.version, anahtar]);
  return { plan, err };
}

/** Haftanın vurgu rengi (PM-065 madde 4): hafta 1–4 döner; açık ve koyu temada doygun (CSS `--hafta-N`) */
export const haftaRengi = (hafta: number) => `var(--hafta-${((hafta - 1) % 4) + 1})`;
/** Açık (henüz yapılmamış) düğümün dolu açık tonu (PM 7015070303-C): `--hafta-N-acik` */
export const haftaAcik = (hafta: number) => `var(--hafta-${((hafta - 1) % 4) + 1}-acik)`;

/** Düğüm simgeleri (özgün, tek renk çizgi, aynı kalınlık): etkinlik türünü söyler; video ve ses ayrı (#104 PM notu 4) */
type SimgeTur = Adim["tur"] | "video" | "ses" | "gunsonu" | "kupa" | "tekrar";
function DugumSimge({ tur }: { tur: SimgeTur }) {
  const p: Record<string, string> = {
    bahce: "M12 21v-8M12 13c-1-4-5-6-8-6 0 4 3 7 8 6zM12 11c1-4 4-6 7-6 0 4-3 7-7 6z",
    ders: "M3 5.5C5.5 4.5 8.5 4.5 12 6.5c3.5-2 6.5-2 9-1V19c-2.5-1-5.5-1-9 1-3.5-2-6.5-2-9-1zM12 6.5V20",
    medya: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z",
    ses: "M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z",
    video: "M3 6h12a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM16 10l6-3v10l-6-3",
    prova: "M4 5h16v10H9l-5 4zM8 9h8M8 12h5",
    okuma: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
    gunsonu: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
    kupa: "M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.5 4.5 3.5 4.5M17 6h3c0 3-1.5 4.5-3.5 4.5M12 14v3M8 21h8M9 17h6v4H9z",
    tekrar: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4",
    sinav: "M9 3h6v3H9zM8 4.5H5V21h14V4.5h-3M8.5 13.5l2.5 2.5 4.5-4.5"
  };
  return <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d={p[tur]} /></svg>;
}
const TUR_AD: Record<Adim["tur"], string> = { bahce: "Kelime Bahçesi", ders: "Ders", medya: "Dinle ve izle", prova: "Konuşma provası", okuma: "Okuma ve yazma", sinav: "Deneme sınavı" };
/** düğüm adı: türün adı; ders ve kayıtlar içerikteki adıyla (iki "Dinle ve izle" olmasın). Ad gün başlığıyla aynıysa türün adı (aynı metin iki kez görünmesin, TASARIM Y5) */
const dugumAdi = (a: Adim, gunAdi?: string) => (a.tur === "ders" || a.tur === "medya") && a.title_tr && a.title_tr !== gunAdi ? a.title_tr : TUR_AD[a.tur];
/** Kıvrılan hat: düğümün yatay kayması (px), 8 adımda bir dalga */
const KAYMA = [0, 44, 70, 44, 0, -44, -70, -44];

/**
 * Yol haritası (B11a, D-114; PM #104 notu 1–3): gün bandı + kıvrılan hatta düğümler + yol sandıkları + tekrar düğümü.
 * Bugün sekmesinin kendisidir (`selam` gün bandına tek satır girer); `onBasla` şimdiki düğüme dokununca odak süresini başlatır.
 */
export function YolHarita({ plan, selam, ek, onBasla, yalnizBugun, kurs, bantAlti }: { plan: Plan; selam?: string; ek?: ComponentChildren; onBasla?: () => void; yalnizBugun?: boolean;
  /** Bugün'de gün bandının hemen altına giren satır (K-02: öbür hat) */ bantAlti?: ComponentChildren;
  /** K-02: seçili kurs ünitesi (Yol'da haftası kilitli görünmez) */ kurs?: { hafta: number; unite: number } | null }) {
  const [acik, setAcik] = useState<Set<string>>(new Set());
  useEffect(() => { void yolSandiklari().then(setAcik); }, []);
  const { index: ix } = useApp();
  /** PM "Bu haftayı biliyorum": haftanın kapı sınavı pakette varsa kısa yol bağlantısı (kilitli ya da başlanmış, bitmemiş hafta) */
  const kisayolVar = (h: number) => !!ix?.files.hafta?.[String(h)];
  // içinde bulunulan hafta "Bu haftayı…"; kilitli hafta satırları numaralı (aynı metin Yol'da 9 kez yinelenmesin: yerleşim bekçisi B3)
  const kisayolBag = (h: number, bu = false) => <a class="kisayol-bag small" href={`#/hafta/${h}/bil`} data-test={`kisayol-${h}`}>{bu ? "Bu haftayı" : `${h}. haftayı`} biliyorum: sınavla geç</a>;
  // Bugün sekmesinde yalnızca bugünün günü (inceleme #108 2. tur P1-1): BAŞLA ilk ekranda; ekran dışındaysa ortaya kaydırılır
  const gosterilen = yalnizBugun ? plan.gunler.filter((g) => g.day === (plan.simdi?.day ?? plan.gunler.find((x) => x.durum !== "bitti")?.day ?? plan.gunler[plan.gunler.length - 1]?.day)) : plan.gunler;
  useEffect(() => {
    if (!yalnizBugun) return;
    const el = document.querySelector<HTMLElement>("[data-test=yol] [aria-current=step]");
    if (el) { const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 96) el.scrollIntoView({ block: "center" }); }
  }, [plan.simdi?.day, plan.simdi?.adimlar.filter((a) => a.bitti).length]);
  // içinde bulunulan hafta (hepsi bittiyse son hafta): rengi ve açık bölümü o belirler (PR B-3 md. 1–2)
  const sonGun = plan.gunler[plan.gunler.length - 1];
  const hafta = haftaOf(plan.simdi?.day ?? sonGun?.day ?? 1);
  const [acikHafta, setAcikHafta] = useState<Set<number>>(new Set());
  let sira = 0;
  const simdiGun = plan.simdi?.day;
  const testAcik = (h: number) => plan.testHazir.has(h);
  // çözülmemiş önceki hafta testleri (#243 takip c: yalnız bir önceki hafta değil): şimdiki haftanın başında birer satır
  const bekleyenTest = plan.simdi ? [...plan.testHazir].filter((h) => h < hafta && !plan.sonuclar.has(h)).sort((a, b) => a - b) : [];
  // en iyi sonuç geçme oranının altındaysa son çözümün sonucuna (zayıf cümleler + tekrar) gider (inceleme #244 P2-2)
  const testAdresi = (h: number) => { const s = plan.sonuclar.get(h); return s && s.toplam > 0 && s.dogru / s.toplam < POLICY.hafta_testi.gecme_orani ? `#/hafta/${h}/sonuc` : `#/hafta/${h}`; };
  const testDugum = (h: number) => {
    const s = plan.sonuclar.get(h);
    return <a class="btn sm" href={testAdresi(h)} data-test={`hafta-testi-${h}`}>{s ? `Hafta sonu testi · ${s.dogru}/${s.toplam}` : "Hafta sonu testini çöz"}</a>;
  };
  // tamam kartı: son hazır gün haftanın son günüyse "N. hafta tamam", değilse "Hazır günlerin hepsi bitti" (md. 1)
  const tamam = !plan.sonraki && !plan.simdi && sonGun && plan.gunler.every((g) => g.bitti);
  const tamamHafta = sonGun ? haftaOf(sonGun.day) : 1;
  // #345 T1: paketin bir kısmı sınavla geçildiyse özet bunu söyler ("tamam"/"bitirdin" denmez)
  const sinavlaSay = plan.gunler.filter((g) => g.sinavla).length;
  const tamamKart = !tamam ? null : sinavlaSay
    ? <section class="card stack" data-test="hafta-bitti" data-sinavla="1"><h2>Bu paketi sınavla bitirdin</h2>
        <p>{plan.gunler.length - sinavlaSay ? `${plan.gunler.length - sinavlaSay} gün bitti, ` : ""}{sinavlaSay} gün sınavla geçildi. Sıradaki günler hazırlanıyor; bu arada Kelime Bahçesi'nde tekrar yapabilirsin.</p></section>
    : sonGun && haftaSonuMu(sonGun.day)
    ? <section class="card stack" data-test="hafta-bitti" data-hafta={tamamHafta}><h2>{tamamHafta === 1 ? "İlk Hafta tamam" : `${tamamHafta}. hafta tamam`}</h2>
        <p>{tamamHafta === 1 ? "Bütün günleri bitirdin. Kendini tanıtabilir ve basit bir randevu cümlesi kurabilirsin." : "Bu haftanın bütün günlerini bitirdin. Sıradaki hafta hazırlanıyor; bu arada Kelime Bahçesi'nde tekrar yapabilirsin."}</p>
        {testAcik(tamamHafta) && <div class="row">{testDugum(tamamHafta)}</div>}</section>
    : <section class="card" data-test="hafta-bitti"><h2>Hazır günlerin hepsi bitti</h2><p>Sıradaki günler hazırlanıyor. Bu arada Kelime Bahçesi'nde tekrar yapabilirsin.</p></section>;
  const gunBolumu = (g: Plan["gunler"][number]) => {
        const hazirAdim = g.adimlar.filter((a) => a.hazir);
        // akışta biten düğüm de sayılır (inceleme #282 P2-2)
        const biten = hazirAdim.filter((a) => a.bitti || a.akisTamam).length;
        const hs = haftaSonuMu(g.day), gh = haftaOf(g.day), son = hs ? "kupa" : "gunsonu";
        return (
          <section class={`yolgun ${g.durum}`} style={{ "--vurgu": haftaRengi(gh), "--vurgu-acik": haftaAcik(gh) } as Record<string, string>} data-test={`gun-${g.day}`} data-durum={g.durum} aria-label={`${g.day}. gün: ${g.title_tr}, ${g.durum === "bitti" ? "bitti" : g.durum === "simdi" ? "şimdi" : "kilitli"}`}>
            <div class="gun-bant">
              <div class="grow">
                <div class="gun-bant-ust">{gh}. HAFTA · GÜN {g.day}</div>
                <div class="gun-bant-ad">{g.title_tr}</div>
                {selam && g.day === simdiGun && <div class="gun-bant-selam" data-test="selam">{selam}</div>}
                {ek && g.day === simdiGun && <div class="gun-bant-ek">{ek}</div>}
                {/* akış günü (PM-148 [ANA-T] md. 2): BAŞLA'nın açacağı yer tek satırda; Bugün'de tek birincil eylem */}
                {g.akisKonum && g.day === simdiGun && <div class="gun-bant-konum" data-test="akis-konum">{g.akisKonum.baslandi
                  ? <>Kaldığın yer: <b>{g.akisKonum.baslik}</b> · durak {g.akisKonum.sira}/{g.akisKonum.toplam}</>
                  : <>Bugünün akışı <b>{g.akisKonum.baslik}</b> ile başlar</>}</div>}
              </div>
              <a class="rehber-btn" href={`#/rehber/${g.day}`} data-test={`rehber-${g.day}`} aria-label={`${g.day}. günün rehberi: hedef ve kelimeler`}>Rehber</a>
            </div>
            {bantAlti && yalnizBugun && <div class="bant-alti">{bantAlti}</div>}
            {/* PM: Bugün'de "Bu haftayı biliyorum" yeşil kartın altında tek satır (BAŞLA birincil kalır) */}
            {yalnizBugun && g.day === plan.simdi?.day && kisayolVar(haftaOf(g.day)) && <p class="kisayol-satir" data-test="kisayol-simdi">{kisayolBag(haftaOf(g.day), true)}</p>}
            <ol class="dugumler">
              {g.adimlar.flatMap((a, ai) => {
                const kay = KAYMA[sira++ % KAYMA.length]!;
                const simdi = plan.sonraki?.id === a.id;
                // akışta biten düğüm ✓ gösterir (akisTamam); BAŞLA o düğümde durabilir mi: hayır, akış sıradakine geçmiştir
                const tamam = a.bitti || !!a.akisTamam;
                const durum = tamam && !simdi ? "bitti" : simdi ? "simdi" : g.durum === "kilitli" || !a.hazir ? "kilitli" : "acik";
                // D1-13: tek "seans" sayacı odak süresidir; düğümün adında seans numarası yok
                const ad = `${TUR_AD[a.tur]}: ${a.title_tr}${!a.hazir ? " (hazırlanıyor)" : ""}${tamam ? ", bitti" : ""}`;
                const ic = <><span class="dugum-yuz"><DugumSimge tur={a.tur === "medya" ? a.alt ?? "ses" : a.tur} /></span>{tamam && <span class="dugum-onay" aria-hidden="true"><Icon name="check" size={14} stroke={3} /></span>}</>;
                // şimdiki düğüm Bugün'ün tek çağrısıdır (mavi şerit kalktı; #104 PM notu 2); eski "next-activity" sözleşmesi korunur
                const dugum = (
                  <li class={`dugum-yer ${durum}`} style={{ "--kay": `${kay}px` } as Record<string, string>} data-test="adim" data-id={a.id} data-tur={a.tur} data-alt={a.alt} data-bitti={a.bitti ? "1" : "0"} data-akis-tamam={a.akisTamam ? "1" : "0"} data-durum={durum}>
                    {simdi && <span class="basla-balon" aria-hidden="true">BAŞLA</span>}
                    {simdi && <svg class="dugum-halka" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle class="dolu" cx="50" cy="50" r="46" style={{ strokeDasharray: `${2 * Math.PI * 46 * (hazirAdim.length ? biten / hazirAdim.length : 0)} 999` }} /></svg>}
                    {/* PM P0-2: tamamlanan düğüm de dokunulur (tekrar için); yalnız kilitli ya da hazırlanan düğüm dokunulmaz */}
                    {a.hazir && g.durum !== "kilitli"
                      ? (simdi
                        // BAŞLA siradaki()'nin adresini açar: akış gününde akışın kendisi (DENETİM-1 P1-5, P1-7: düğümün eski ekranı değil)
                        ? <span data-test="next-activity" data-m1="1" data-seans={a.seans}><a class="dugum" href={plan.sonraki!.href} aria-label={g.akisKonum ? `${g.akisKonum.baslandi ? "Kaldığın yerden sür" : "Başla"}: ${g.akisKonum.baslik}` : ad} aria-current="step" data-test="m1-devam" onClick={onBasla}>{ic}</a><span class="sr-only">{`${g.day}. gün · ${g.akisKonum ? g.akisKonum.baslik : `${adimAdi(a)} · ${a.title_tr}`}`}</span></span>
                        : <a class="dugum" href={a.href} aria-label={ad}>{ic}</a>)
                      : <span class="dugum" role="img" aria-label={ad}>{ic}</span>}
                    <span class="dugum-ad tiny">{dugumAdi(a, g.title_tr)}</span>
                  </li>
                );
                if ((ai + 1) % 3 !== 0 || ai === g.adimlar.length - 1) return [dugum];
                const k = (ai + 1) / 3, anahtar = `${g.day}:${k}`;
                // önündeki adımlar hazır ve bitmiş olmalı (hazırlanan adım varsa sandık beklemez ama bedava da açılmaz; inceleme #108 P2)
                const onceBitti = g.adimlar.slice(0, ai + 1).every((x) => x.hazir && (x.bitti || x.akisTamam)) && g.durum !== "kilitli";
                const sd = acik.has(anahtar) ? "acik" : onceBitti ? "hazir" : "kilitli";
                const kay2 = KAYMA[sira++ % KAYMA.length]!;
                const ac = async () => { if (await yolSandigiAc(g.day, k)) setAcik(new Set([...acik, anahtar])); };
                return [dugum, (
                  <li class={`dugum-yer sandik-yer ${sd}`} style={{ "--kay": `${kay2}px` } as Record<string, string>} data-test="yol-sandik" data-durum={sd}>
                    {sd === "hazir"
                      ? <button class="dugum sandik-dugum" onClick={() => void ac()} aria-label={`Sandığı aç: +${YOL_SANDIK_XP} XP`}><Sandik durum="hazir" boy={50} /></button>
                      : <span class="dugum sandik-dugum" role="img" aria-label={sd === "acik" ? "Sandık açıldı" : "Sandık: önceki adımları bitirince açılır"}><Sandik durum={sd} boy={50} /></span>}
                    <span class="dugum-ad tiny">{sd === "acik" ? `+${YOL_SANDIK_XP} XP alındı` : "Sandık"}</span>
                  </li>)];
              })}
              {(() => {
                // akış gün sonu durağında BAŞLA bu uçta ve akışı açar (inceleme #282 P1-2)
                const gsSimdi = plan.sonraki?.id === gunSonuId(g.day);
                return (
              <li class={`dugum-yer ${g.bitti ? "bitti" : gsSimdi ? "simdi" : "kilitli"}${!hs && g.bitti && g.gunSonu === "bekliyor" ? " gs-bekliyor" : ""} son`} style={{ "--kay": `${KAYMA[sira++ % KAYMA.length]}px` } as Record<string, string>}>
                {gsSimdi && <span class="basla-balon" aria-hidden="true">BAŞLA</span>}
                {gsSimdi
                  ? <span data-test="next-activity" data-m1="1" data-seans={4}><a class="dugum" href={plan.sonraki!.href} aria-label="Kaldığın yerden sür: Gün sonu" aria-current="step" data-test="m1-devam" onClick={onBasla}><span class="dugum-yuz"><DugumSimge tur="gunsonu" /></span></a><span class="sr-only">{`${g.day}. gün · Gün sonu`}</span></span>
                  : hs && g.bitti && testAcik(gh)
                  ? <a class="dugum" href={testAdresi(gh)} data-test={`hafta-sonu-${gh}`} aria-label={`${gh}. hafta sonu testi${plan.sonuclar.get(gh) ? `: ${plan.sonuclar.get(gh)!.dogru}/${plan.sonuclar.get(gh)!.toplam}` : ""}`}><span class="dugum-yuz"><DugumSimge tur={son} /></span>{plan.sonuclar.get(gh) && <span class="dugum-onay" aria-hidden="true"><Icon name="check" size={14} stroke={3} /></span>}</a>
                  // PM-191 md. 1 kararı: gün sonu ucu her zaman dokunulur; tik yalnız gün sonu gerçekten yapıldıysa. Akış gününde uç akışı açar
                  // (yapıldıysa günün salt-okunur sonu; eski kuralla kapanmış günde "Gün sonunu yap", isteğe bağlı telafi). Akışsız eski günde Rehber.
                  : !hs && g.bitti && g.gunSonu === "bekliyor"
                  ? <a class="dugum" href={`#/akis/${g.day}`} data-test="gun-sonu-bekliyor" aria-label={`${g.day}. gün: gün sonunu yap`}><span class="dugum-yuz"><DugumSimge tur={son} /></span></a>
                  : !hs && g.bitti
                  ? <a class="dugum" href={g.gunSonu === "tamam" ? `#/akis/${g.day}` : `#/rehber/${g.day}`} data-test="gun-sonu-tamam" aria-label={g.gunSonu === "tamam" ? `${g.day}. gün tamam: günün sonu` : `${g.day}. gün tamam: günün rehberi`}><span class="dugum-yuz"><DugumSimge tur={son} /></span><span class="dugum-onay" aria-hidden="true"><Icon name="check" size={14} stroke={3} /></span></a>
                  : hs && g.bitti
                  ? <a class="dugum" href={`#/hafta/${gh}`} data-test={`hafta-sonu-${gh}`} aria-label={`${gh}. hafta sonu testi: henüz hazır değil`}><span class="dugum-yuz"><DugumSimge tur={son} /></span></a>
                  : <span class="dugum" role="img" aria-label={hs ? `Hafta sonu ${g.bitti ? "tamam" : "kilitli"}` : `Gün sonu ${g.bitti ? "tamam" : "kilitli"}`}><span class="dugum-yuz"><DugumSimge tur={son} /></span></span>}
                <span class="dugum-ad tiny">{hs ? (plan.sonuclar.get(gh) ? `Hafta sonu · ${plan.sonuclar.get(gh)!.dogru}/${plan.sonuclar.get(gh)!.toplam}` : g.bitti && testAcik(gh) ? "Hafta sonu testi" : "Hafta sonu") : g.bitti && g.gunSonu === "bekliyor" ? "Gün sonunu yap" : "Gün sonu"}</span>
              </li>);
              })()}
            </ol>
          </section>
        );
  };
  // önceki / sonraki hafta tek satır (md. 2): biten hafta dokununca günlerini açar (dosya yüklenmez: gün adı, Rehber, test)
  const haftaSatiri = (h: Plan["haftalar"][number]) => {
    const ac = acikHafta.has(h.hafta);
    // K-02: Ben → Kursum'da seçilen ünitenin haftası A1 sırasını beklemez; satır onu söyler ve Bugün'de kurs hattını açar
    if (h.durum === "kilitli" && kurs && kurs.hafta === h.hafta) return (
      <a class="card row hafta-satir kurs" href="#/today" data-test={`hafta-${h.hafta}`} data-durum="kurs" onClick={() => hatSecimiYaz("kurs")} style={{ "--vurgu": haftaRengi(h.hafta), textDecoration: "none", color: "inherit" } as Record<string, string>}>
        <span class="grow"><b>{h.hafta}. hafta</b> <span class="small muted">· Kurs · Ünite {kurs.unite} · açık</span></span><Icon name="next" size={18} stroke={2.5} />
      </a>);
    if (h.durum === "kilitli" && !h.gunler.every((g) => g.bitti)) return (
      <section class="card row hafta-satir kilitli" data-test={`hafta-${h.hafta}`} data-durum="kilitli" style={{ "--vurgu": haftaRengi(h.hafta) } as Record<string, string>}>
        <span class="grow"><b>{h.hafta}. hafta</b> <span class="small muted">· {h.gunler.length} gün · önceki hafta bitince açılır</span>{kisayolVar(h.hafta) && <><br />{kisayolBag(h.hafta)}</>}</span><Icon name="lock" size={18} label="kilitli" />
      </section>);
    // PM-114 B md. 4: başlangıçtan önceki hafta "atlandı" (tamam değil); günleri açılır, her gün Rehber ve "Gir"le açık (isteyen döner)
    const atl = h.gunler.filter((g) => g.atlandi).length;
    // #345 P1-1: sınavla geçilen gün ayrı durum (tik değil, çerçeveli işaret + etiket); gerçek bitişle karışmaz
    const sin = h.gunler.filter((g) => g.sinavla).length, gercek = h.gunler.length - atl - sin;
    const ozet = sin === 0
      ? (atl === 0 ? "tamam" : atl === h.gunler.length ? "atlandı" : `${h.gunler.length - atl} gün bitti · gerisi atlandı`)
      : sin === h.gunler.length ? "sınavla geçildi"
      : [gercek ? `${gercek} gün bitti` : "", `${sin} gün sınavla geçildi`, atl ? `${atl} gün atlandı` : ""].filter(Boolean).join(" · ");
    return (
      <section class={`card stack hafta-satir bitti${atl ? " atlandi" : ""}${sin ? " sinavla" : ""}`} data-test={`hafta-${h.hafta}`} data-durum="bitti" data-atlandi={atl ? "1" : "0"} data-sinavla={sin ? "1" : "0"} data-acik={ac ? "1" : "0"} style={{ "--vurgu": haftaRengi(h.hafta) } as Record<string, string>}>
        <button class="row hafta-satir-btn" aria-expanded={ac} onClick={() => { const x = new Set(acikHafta); ac ? x.delete(h.hafta) : x.add(h.hafta); setAcikHafta(x); }}>
          <span class="grow"><b>{h.hafta === 1 ? "İlk Hafta" : `${h.hafta}. hafta`}</b> <span class="small muted">· {ozet}{plan.sonuclar.get(h.hafta) ? ` · test ${plan.sonuclar.get(h.hafta)!.dogru}/${plan.sonuclar.get(h.hafta)!.toplam}` : ""}</span></span>
          {sin ? <span class="sinavla-isaret" role="img" aria-label="sınavla geçildi" data-test={`sinavla-${h.hafta}`}><Icon name="check" size={14} stroke={2} /></span>
            : atl === h.gunler.length ? <Icon name="next" size={18} stroke={2.5} label="atlandı" /> : <Icon name="check" size={18} stroke={3} />}
        </button>
        {ac && <ol class="hafta-gunler" data-test={`hafta-${h.hafta}-gunler`}>{h.gunler.map((g) => g.sinavla ? (
          // #345 PM görünüm kararı: satırın tamamı güne girer; solda çerçeveli işaret, üstte küçük "Gün N", altta başlık (≤ 2 satır);
          // "sınavla geçildi" yazısı yalnız hafta başlığında; Rehber sağda küçük ikincil simge
          <li class="row gun-sinavla" data-test={`gun-${g.day}`} data-durum="sinavla">
            <a class="gun-ac grow" href={`#/akis/${g.day}`} data-test={`gir-${g.day}`} aria-label={`${g.day}. gün, sınavla geçildi: ${g.title_tr}. Güne gir`}>
              <span class="sinavla-isaret" aria-hidden="true"><Icon name="check" size={14} stroke={2} /></span>
              <span class="gun-metin"><span class="tiny muted">Gün {g.day}</span><span class="gun-baslik">{g.title_tr}</span></span>
            </a>
            <a class="rehber-ikon" href={`#/rehber/${g.day}`} aria-label={`${g.day}. günün rehberi`}><Icon name="kitap" size={18} /></a>
          </li>) : (
          <li class="row" data-test={`gun-${g.day}`} data-durum={g.sinavla ? "sinavla" : g.atlandi ? "atlandi" : "bitti"}><span class="grow"><span class="tiny muted">GÜN {g.day}{g.sinavla ? " · SINAVLA GEÇİLDİ" : g.atlandi ? " · ATLANDI" : ""}</span> {g.title_tr}</span>
            {/* atlanan ve sınavla geçilen gün halka biçiminde akışla açılır (inceleme #245 P1-1); gün kilidi ikisini de açık tutar; yapılınca normal tik */}
            {(g.atlandi || g.sinavla) && <a class="rehber-btn" href={`#/akis/${g.day}`} data-test={`gir-${g.day}`} aria-label={`${g.day}. güne gir`}>Gir</a>}
            <a class="rehber-btn" href={`#/rehber/${g.day}`} aria-label={`${g.day}. günün rehberi`}>Rehber</a></li>))}</ol>}
        {/* üstte "… sonu testi hazır → Çöz" satırı dururken aynı teste ikinci giriş yok (#243 PM finali takip b) */}
        {ac && testAcik(h.hafta) && !bekleyenTest.includes(h.hafta) && <div class="row">{testDugum(h.hafta)}</div>}
      </section>);
  };
  const simdiki = plan.haftalar.find((h) => h.durum === "simdi") ?? plan.haftalar.find((h) => h.hafta === hafta);
  return (
    <div class="stack yol-harita" data-test="yol" data-hafta={hafta} style={{ "--vurgu": haftaRengi(hafta), "--vurgu-acik": haftaAcik(hafta) } as Record<string, string>}>
      <div class="sr-only" data-test="xp-seri"><b data-test="xp">{plan.xp.toplam}</b> XP · {seri(plan.xp) ? <><b data-test="seri">{seri(plan.xp)}</b> gün üst üste</> : "Bugün başla, seri başlasın"}</div>
      {tamamKart}
      {/* önceki haftaların çözülmemiş testleri şimdiki haftanın başında tek satır (inceleme #243 P1-2): 7. gün biter bitmez yol yeni haftaya geçer */}
      {bekleyenTest.map((h) => (
        <section class="card row hafta-satir" data-test="hafta-testi-hazir" data-hafta={h} style={{ "--vurgu": haftaRengi(h) } as Record<string, string>}>
          <span class="grow"><b>{h === 1 ? "İlk Hafta" : `${h}. hafta`} sonu testi hazır</b></span>
          <a class="btn sm" href={`#/hafta/${h}`} data-test={`hafta-testi-${h}`} aria-label={`${h === 1 ? "İlk Hafta" : `${h}. hafta`} sonu testini çöz`}>Çöz</a>
        </section>))}
      {/* içinde bulunulan hafta bitmediyse kısa yol tek satır (Bugün'de gün kartının altında, Yol'da haftanın başında) */}
      {!yalnizBugun && plan.simdi && kisayolVar(hafta) && <p class="kisayol-satir" data-test="kisayol-simdi">{kisayolBag(hafta, true)}</p>}
      {yalnizBugun
        ? (tamam && sinavlaSay ? null : gosterilen.map(gunBolumu))
        : plan.haftalar.map((h) => (h === simdiki ? h.gunler.map(gunBolumu) : haftaSatiri(h)))}
      {/* tekrar her zaman açık (Bugün'deki "Tekrar edilecekler" yolun sonuna taşındı; PM 7015070303-E) */}
      <ol class="dugumler"><li class="dugum-yer acik tekrar-yer">
        <a class="dugum" href={plan.simdi ? `#/garden/${plan.simdi.day}` : "#/garden"} data-test="garden-start" aria-label="Kelime Bahçesi: tekrar et"><span class="dugum-yuz"><DugumSimge tur="tekrar" /></span></a>
        <span class="dugum-ad tiny">Tekrar</span>
      </li></ol>
    </div>
  );
}

export function YolEkrani() {
  const { plan, err, yok, yenile } = usePlan();
  const { index } = useApp();
  const kursAyar = useKursAyar();
  const kurs = kursAyar && index ? seciliUnite(kursAyar, index.kurs) : null;
  if (err) return <div class="stack"><TopBar title="Yol" /><ErrorPanel message={err} onRetry={yenile} /></div>;
  if (yok) return <div class="stack"><TopBar title="Yol" /><section class="card"><p>İlk Hafta'nın günleri hazırlanıyor.</p></section></div>;
  if (!plan) return <Loading />;
  const h = haftaOf(plan.simdi?.day ?? plan.gunler[plan.gunler.length - 1]?.day ?? 1);
  return <div class="stack"><TopBar title={h === 1 ? "İlk Hafta" : "Yol"} /><YolHarita plan={plan} kurs={kurs} /></div>;
}
