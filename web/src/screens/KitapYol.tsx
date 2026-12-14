/**
 * K-5 kitap yolu (bayrak `policy.kitap_yolu`): Yol = iki kitabın ünite haritası (A1 14 ders ana hat, A2 20 ünite ikinci hat),
 * ünite ekranı `#/kitap/<seviye>/<unite>` (hedefler, 7 gün, indirme, tek ana eylem), Bugün = "Bugünün dersi" kartı.
 * Hangi ünitenin hazır olduğu yalnız raftaki dizinden (`kitap/dizin.json`) öğrenilir. Kitap içeriği açık depoda yoktur:
 * başlıklar ve paketler gizli raftan gelir.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useAcilisBekle } from "../ui/components.tsx";
import "../ui/kitap/kitap.css";
import "../ui/kitap/yol.css";
import "../ui/kitap/kit/kit.css";
import type { DizinUnite, KitapSeviye } from "@dw/shared";
import { Brezi, BosDurumKarti, DurumSatiri, Simge, type SimgeAd } from "../ui/tasarim/index.ts";
import { kutlamaAcik } from "../services/efekt.ts";
import { haptic } from "../services/haptics.ts";
import { getMeta, setMeta } from "../data/db.ts";
import { xpOku } from "../services/ilerleme.ts";
import { seri, type XpKayit } from "../core/gun.ts";
import { kitapPaketi } from "../services/kitap.ts";
import { rafDosya } from "../services/raf.ts";
import { KitapHalkasi } from "../ui/kitap/sonlar.tsx";
import { kapakKirp, kitapYuzdesi, yuzdeEki } from "../core/kitapYol.ts";
import { hedefCumlesi } from "../core/kitapYonerge.ts";
import { indirmeDinle, indirmeDurumlari, indirmeHali, kitapDizini, uniteDosyaDurumu, uniteIlerlemesi, uniteYuzdeleri, uniteyiIndir, type DizinSonuc, type IndirmeHali } from "../services/kitapYol.ts";
import { isinmaDurumu } from "../services/tekrar.ts";
import { anaEylem, bitenGunKayitlari, bugunUnitesi, dinleBaslangic, dinleKonumOku, dinleKonumYaz, dinleSonraki, dinleSure, type DinleKaydi, haftaSeridi, gunSatirlari, uzunGunMu, hatKartlari, KART_DURUM_TR, uniteAnahtari, uniteEvresi, type IndirmeDurumu, type KartDurum, type UniteKarti } from "../core/kitapYol.ts";
import { gunAdimlari, kaldigiAdim, uniteYuzde, type KitapIlerleme } from "../core/kitap.ts";
import { dersCipleri } from "../core/bugunOlcu.ts";
import { DersCipi } from "../ui/kitap/kit/tekrar.tsx";
import "../ui/kitap/kit/kit.css";
import { gunKonumAnahtari } from "../core/kitapOyna.ts";
import { konumOku } from "../ui/kitap/oturum.ts";
import type { Paket } from "../core/kitapTur.ts";

const HAT_ADI: Record<KitapSeviye, string> = { A1: "A1", A2: "A2" };
const birimAdi = (s: string) => (s === "A1" ? "Ders" : "Ünite");
const DURUM_SIMGE: Record<KartDurum, SimgeAd> = { yakinda: "saat", indir: "asagi", iniyor: "yenile", hazir: "tik", suruyor: "oynat", bitti: "kupa" };
const uniteAdresi = (s: string, u: number) => `#/kitap/${s}/${u}`;
const mbMetni = (mb?: number) => (mb === undefined ? "" : `${String(mb).replace(".", ",")} MB`);
const cevrimdisiMi = () => typeof navigator !== "undefined" && navigator.onLine === false;

/** Dizin + yüzdeler + indirme durumları; indirme ilerledikçe yenilenir */
function useHarita() {
  const [d, setD] = useState<DizinSonuc | null>(null);
  const [yuzde, setYuzde] = useState<Map<string, number>>(new Map());
  const [indirme, setIndirme] = useState<Map<string, IndirmeDurumu>>(new Map());
  const [oran, setOran] = useState<Map<string, number>>(new Map());
  const [n, setN] = useState(0);
  useEffect(() => {
    let canli = true;
    void kitapDizini(n > 0).then(async (r) => {
      const [y, i] = await Promise.all([uniteYuzdeleri(r.dizin), indirmeDurumlari(r.dizin)]);
      if (canli) { setD(r); setYuzde(y); setIndirme(i); }
    }).catch(() => { if (canli) setD({ dizin: null, kaynak: "yok", raf: false }); });
    return () => { canli = false; };
  }, [n]);
  useEffect(() => indirmeDinle(() => {
    if (!d?.dizin) return;
    const o = new Map<string, number>();
    for (const u of d.dizin.uniteler) { const h = indirmeHali(u.seviye, u.unite); if (h?.durum === "iniyor") o.set(uniteAnahtari(u.seviye, u.unite), h.oran); }
    setOran(o);
    void indirmeDurumlari(d.dizin).then(setIndirme);
  }), [d]);
  return { d, yuzde, indirme, oran, yenile: () => setN((x) => x + 1) };
}

/** Hat seçimi cihazda hatırlanır (yalnız görünüm) */
const HAT_ANAHTARI = "kitap:hat-gorunum";
function useHat(): [KitapSeviye, (h: KitapSeviye) => void] {
  const [h, setH] = useState<KitapSeviye>("A1");
  useEffect(() => { void getMeta<string>(HAT_ANAHTARI).then((x) => { if (x === "A1" || x === "A2") setH(x); }).catch(() => { /* yok */ }); }, []);
  return [h, (x) => { setH(x); void setMeta(HAT_ANAHTARI, x).catch(() => { /* kota */ }); }];
}

/* ---------- Yol: ünite haritası ---------- */
const BITTI_GORULEN = "kitap:harita:bitti-goruldu";
export function KitapHaritasi() {
  const { d, yuzde, indirme, oran, yenile } = useHarita();
  const [hat, setHat] = useHat();
  const [yakinda, setYakinda] = useState<DizinUnite | null>(null);
  const [goruldu, setGoruldu] = useState<Set<string> | null>(null);
  useEffect(() => { void getMeta<string[]>(BITTI_GORULEN).then((x) => setGoruldu(new Set(Array.isArray(x) ? x : []))).catch(() => setGoruldu(new Set())); }, []);
  const kartlar = useMemo(() => ({ A1: hatKartlari(d?.dizin ?? null, "A1", yuzde, indirme, oran), A2: hatKartlari(d?.dizin ?? null, "A2", yuzde, indirme, oran) }), [d, yuzde, indirme, oran]);
  // ünite bitince kart "bitti" hâline bir kez hareketle geçer; görüldü kaydı sonra yazılır
  const yeniBitenler = useMemo(() => goruldu ? new Set([...kartlar.A1, ...kartlar.A2].filter((k) => k.durum === "bitti").map((k) => uniteAnahtari(k.satir.seviye, k.satir.unite)).filter((k) => !goruldu.has(k))) : new Set<string>(), [kartlar, goruldu]);
  useEffect(() => {
    if (!goruldu || !yeniBitenler.size) return;
    const t = setTimeout(() => { const s = new Set([...goruldu, ...yeniBitenler]); void setMeta(BITTI_GORULEN, [...s]).catch(() => { /* kota */ }); }, 400);
    return () => clearTimeout(t);
  }, [yeniBitenler]);
  const simdiki = useMemo(() => bugunUnitesi(d?.dizin ?? null, hat, yuzde), [d, hat, yuzde]);
  if (!d) return <HaritaIskelet />;
  const liste = kartlar[hat];
  const hazirSayi = liste.filter((k) => k.durum !== "yakinda").length;
  return (
    <div class="ds ky" data-test="kitap-harita" data-hat={hat} data-kaynak={d.kaynak}>
      <header class="ky-bas">
        <h1>Yol</h1>
        <div class="ky-hatlar" role="tablist" aria-label="Kitap">
          {(["A1", "A2"] as const).map((h) => (
            <button type="button" role="tab" key={h} aria-selected={hat === h} class={hat === h ? "secili" : ""} data-test={`hat-${h}`}
              onClick={() => { haptic("selection"); setHat(h); scrollTo(0, 0); }}>
              <b>{HAT_ADI[h]}</b><span>{h === "A1" ? "ana hat" : "ikinci hat"}</span>
            </button>))}
        </div>
      </header>
      {!d.raf && <DurumSatiri tur="uyari"><span data-test="harita-raf-yok">Kitap rafı bu cihaza bağlı değil. <a href="#/ben/ayarlar/raf">Rafı bağla</a></span></DurumSatiri>}
      {d.raf && d.kaynak === "onbellek" && <DurumSatiri tur="bilgi"><span data-test="harita-cevrimdisi">Çevrimdışısın. Liste son bağlandığın andaki hâliyle.</span></DurumSatiri>}
      {d.raf && d.kaynak === "yok" && (cevrimdisiMi()
        ? <DurumSatiri tur="bilgi"><span data-test="harita-cevrimdisi">Çevrimdışısın. Ünite listesi ilk bağlantıda gelir.</span></DurumSatiri>
        : <div class="ky-hata" data-test="harita-hata"><DurumSatiri tur="bad">Ünite listesi alınamadı.</DurumSatiri><button type="button" class="btn" onClick={yenile}>Tekrar dene</button></div>)}
      <div class="ky-kitap" data-test="kitap-yuzde"><KitapHalkasi yuzde={kitapYuzdesi(hat, yuzde)} boy={56} etiket="" /><b>{`Kitabın ${yuzdeEki(kitapYuzdesi(hat, yuzde))} sende`}</b></div>
      <p class="ky-ozet" data-test="harita-ozet">{hazirSayi ? `${liste.length} ${hat === "A1" ? "dersin" : "ünitenin"} ${hazirSayi} tanesi hazır.` : `${liste.length} ${hat === "A1" ? "ders" : "ünite"} var; ilki hazırlanıyor.`}</p>
      <ol class="ky-liste" data-test="unite-listesi">
        {liste.map((k) => {
          const a = uniteAnahtari(k.satir.seviye, k.satir.unite);
          return <UniteKartiG key={a} k={k} simdi={!!simdiki && simdiki.unite === k.satir.unite && simdiki.seviye === k.satir.seviye}
            yeniBitti={yeniBitenler.has(a)} onYakinda={() => setYakinda(k.satir)} />;
        })}
      </ol>
      {yakinda && <YakindaNotu u={yakinda} onKapat={() => setYakinda(null)} />}
    </div>
  );
}

function HaritaIskelet() {
  return (
    <div class="ds ky" data-test="kitap-harita-yukleniyor" aria-busy="true">
      <header class="ky-bas"><h1>Yol</h1><div class="ky-hatlar"><span class="skeleton ky-isk-hat" /><span class="skeleton ky-isk-hat" /></div></header>
      <ol class="ky-liste">{[0, 1, 2, 3, 4].map((i) => <li key={i} class="ky-kart iskelet"><span class="skeleton ky-isk-no" /><span class="skeleton ky-isk-satir" /></li>)}</ol>
    </div>
  );
}

/** K-12 md. 3: kırpım kutusunu arka plan ölçüsüne çevirir (kırpım kartın enini doldurur, dikeyde kutunun üstünden başlar) */
export function kapakStili(kutu: readonly [number, number, number, number], src: string): Record<string, string> {
  const [x, y, w, h] = kutu;
  return { backgroundImage: `url("${src}")`, backgroundSize: `${(100 / Math.max(0.05, w)).toFixed(2)}% auto`,
    backgroundPosition: `${w < 1 ? ((100 * x) / (1 - w)).toFixed(2) : "0"}% ${h < 1 ? ((100 * y) / (1 - h)).toFixed(2) : "0"}%` };
}
/** Ünite kapağı: raftan sayfa görüntüsü; yüklenemezse (raf yok, çevrimdışı, dosya yok, bozuk görüntü) renkli yer tutucu.
 *  Görüntü yüklenince kırpım kutunun ölçüsüne göre örterek yerleşir (`kapakKirp`); ölçü gelmeden eski en-dolu yerleşim. */
function Kapak({ u, sinif = "ky-kapak", test = "kart-kapak", no }: { u: DizinUnite; sinif?: string; test?: string; no?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [oran, setOran] = useState<number | null>(null);
  const [olcu, setOlcu] = useState<[number, number] | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let canli = true;
    setSrc(null); setOran(null);
    if (u.kapak) void rafDosya(u.kapak.yol).then((x) => {
      if (!canli || !x) return;
      const im = new Image();
      im.onload = () => { if (canli && im.naturalWidth > 0) { setOran(im.naturalHeight / im.naturalWidth); setSrc(x); } };
      im.onerror = () => { /* bozuk görüntü: yer tutucu kalır */ };
      im.src = x;
    }).catch(() => { /* yer tutucu kalır */ });
    return () => { canli = false; };
  }, [u.kapak?.yol]);
  useEffect(() => {
    const e = ref.current; if (!e) return;
    const olc = () => { if (e.clientWidth > 0 && e.clientHeight > 0) setOlcu([e.clientWidth, e.clientHeight]); };
    olc();
    if (typeof ResizeObserver === "undefined") return;
    const r = new ResizeObserver(olc); r.observe(e);
    return () => r.disconnect();
  }, []);
  const stil = src && u.kapak ? (olcu && oran ? (() => { const k = kapakKirp(u.kapak!.kutu, olcu[0], olcu[1], oran);
    return { backgroundImage: `url("${src}")`, backgroundSize: `${k.boyut}px auto`, backgroundPosition: `${k.x}px ${k.y}px` }; })() : kapakStili(u.kapak.kutu, src)) : undefined;
  return <span ref={ref} class={`${sinif}${src ? " dolu" : ""}`} data-test={test} data-dolu={src ? "1" : "0"} aria-hidden="true"
    style={stil}>{!src && no && <span class="ku-kapak-yer"><Simge ad="kitap" boy={44} /></span>}</span>;
}

/** Kartın ilerleme halkası (sürüyor): yüzde ortada */
function HalkaMini({ yuzde }: { yuzde: number }) {
  const r = 20, c = 2 * Math.PI * r, y = Math.max(0, Math.min(100, Math.round(yuzde)));
  return (
    <span class="ky-halka" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="24" r={r} class="ky-halka-iz" /><circle cx="24" cy="24" r={r} class="ky-halka-dolu" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - y / 100) }} /></svg>
      <b>{`%${y}`}</b>
    </span>
  );
}

export function UniteKartiG({ k, simdi, yeniBitti, onYakinda }: { k: UniteKarti; simdi: boolean; yeniBitti: boolean; onYakinda: () => void }) {
  const u = k.satir;
  const baslik = u.baslik_de || `${birimAdi(u.seviye)} ${u.unite}`;
  const meta = u.paket && u.gunler ? `${u.gunler.length} gün, yaklaşık ${u.dakika ?? 0} dakika` : "Henüz hazırlanıyor";
  const ic = (
    <>
      {u.paket ? <Kapak u={u} /> : <span class="ky-kapak yok" aria-hidden="true" />}
      {k.durum === "bitti" && <span class="ky-rozet" aria-hidden="true"><Simge ad="kupa" boy={18} /></span>}
      <span class="ky-no" aria-hidden="true">{u.unite}</span>
      <span class="ky-govde">
        <span class="ky-birim">{`${birimAdi(u.seviye)} ${u.unite}`}</span>
        <b class="ky-baslik" lang="de" data-test="unite-baslik">{baslik}</b>
        <span class="ky-meta">{meta}</span>
        {k.durum === "iniyor" && <span class="ky-cubuk" aria-hidden="true"><i style={{ width: `${Math.round((k.oran ?? 0) * 100)}%` }} /></span>}
      </span>
      {k.durum === "suruyor" ? <span class="ky-durum suruyor halka" data-test="kart-durum"><HalkaMini yuzde={k.yuzde} /></span> :
      <span class={`ky-durum ${k.durum}${((k.durum === "indir" || k.durum === "hazir") && !simdi) || k.durum === "bitti" ? " simge" : ""}`} data-test="kart-durum">
        <Simge ad={DURUM_SIMGE[k.durum]} boy={18} />
        <span>{k.durum === "iniyor" ? `%${Math.round((k.oran ?? 0) * 100)}` : KART_DURUM_TR[k.durum]}</span>
      </span>}
      {simdi && kutlamaAcik() && <span class="ky-brezi" aria-hidden="true"><Brezi poz="isaretEden" boy={40} yon="sol" /></span>}
    </>
  );
  const etiket = `${birimAdi(u.seviye)} ${u.unite}: ${baslik}. ${k.durum === "suruyor" ? `Sürüyor, yüzde ${k.yuzde}` : KART_DURUM_TR[k.durum]}.`;
  return (
    <li class={`ky-kart ${k.durum}${simdi ? " simdi" : ""}${yeniBitti ? " yeni-bitti" : ""}`} data-test="unite-karti" data-seviye={u.seviye} data-unite={u.unite} data-durum={k.durum}>
      {k.durum === "yakinda"
        ? <button type="button" class="ky-dokun" aria-label={etiket} onClick={onYakinda}>{ic}</button>
        : <a class="ky-dokun" href={uniteAdresi(u.seviye, u.unite)} aria-label={etiket} aria-current={simdi ? "step" : undefined}>{ic}</a>}
    </li>
  );
}

function YakindaNotu({ u, onKapat }: { u: DizinUnite; onKapat: () => void }) {
  return (
    <div class="ky-not" role="status" data-test="yakinda-notu">
      <Simge ad="saat" boy={22} />
      <p><b>{`${birimAdi(u.seviye)} ${u.unite} yakında.`}</b> Bu bölüm henüz hazırlanıyor. Hazır olunca burada "İndir" yazar; o zamana kadar önceki üniteleri sürdürebilirsin.</p>
      <button type="button" class="kt-ikon" aria-label="Kapat" onClick={onKapat}><Simge ad="kapat" boy={20} /></button>
    </div>
  );
}

/* ---------- Ünite ekranı ---------- */
type UniteYukleme = { durum: "hazir"; paket: Paket; il: KitapIlerleme; satir: DizinUnite | null } | { durum: "yok"; neden: "seviye" | "cevrimdisi" | "paket"; satir: DizinUnite | null };
export function UniteEkrani({ seviye, unite }: { seviye: string; unite: number }) {
  const [y, setY] = useState<UniteYukleme | null>(null);
  const [dosya, setDosya] = useState<IndirmeDurumu | null>(null);
  const [hal, setHal] = useState<IndirmeHali | undefined>(() => indirmeHali(seviye, unite));
  const [puanlar, setPuanlar] = useState<Map<number, number>>(new Map());
  useEffect(() => {
    let canli = true;
    // ünite değişince (aynı ekran, yeni adres) önceki ünitenin içeriği ve indirme durumu ekranda kalmaz
    setY(null); setDosya(null); setHal(indirmeHali(seviye, unite)); setPuanlar(new Map());
    (async () => {
      if (seviye !== "A1" && seviye !== "A2") { setY({ durum: "yok", neden: "seviye", satir: null }); return; }
      const dz = await kitapDizini().catch(() => null);
      const satir = dz?.dizin?.uniteler.find((u) => u.seviye === seviye && u.unite === unite) ?? null;
      const p = await kitapPaketi(seviye, unite).catch(() => null);
      if (!canli) return;
      if (!p) { setY({ durum: "yok", neden: cevrimdisiMi() ? "cevrimdisi" : "paket", satir }); return; }
      const il = await uniteIlerlemesi(seviye, unite);
      if (!canli) return;
      setY({ durum: "hazir", paket: p, il, satir });
      // K-12 md. 4: biten günün puanı gün oturumunun kaydından (yoksa puan gösterilmez)
      const pm = new Map<number, number>();
      for (const g of p.gunler) { const k = await konumOku(gunKonumAnahtari(seviye, unite, g.gun)); if (k && k.puan > 0) pm.set(g.gun, k.puan); }
      if (canli) setPuanlar(pm);
      // geç biten ölçüm başka ünitenin ekranına yazılmaz (indirilmemiş ünitede "Cihazda hazır" görünüyordu)
      const ds = await uniteDosyaDurumu(p);
      if (canli) setDosya(ds);
    })().catch(() => { if (canli) setY({ durum: "yok", neden: "paket", satir: null }); });
    return () => { canli = false; };
  }, [seviye, unite]);
  useEffect(() => {
    let canli = true;
    const birak = indirmeDinle(() => {
      const h = indirmeHali(seviye, unite); setHal(h);
      if (h && h.durum !== "iniyor" && y?.durum === "hazir") void uniteDosyaDurumu(y.paket).then((ds) => { if (canli) setDosya(ds); });
    });
    return () => { canli = false; birak(); };
  }, [y, seviye, unite]);
  const geri = <a class="kt-ikon ku-geri" href="#/yol" aria-label="Yol'a dön" data-test="unite-geri"><Simge ad="geri" boy={24} /></a>;
  if (!y) return <div class="ds ku" data-test="unite-yukleniyor" aria-busy="true"><header class="ku-bas">{geri}</header><div class="ku-kahraman"><span class="skeleton ky-isk-satir" /><span class="skeleton ky-isk-baslik" /></div><ol class="ku-gunler">{[0, 1, 2, 3, 4, 5, 6].map((i) => <li key={i} class="ku-gun iskelet"><span class="skeleton ky-isk-satir" /></li>)}</ol></div>;
  if (y.durum === "yok") {
    const b = y.neden === "cevrimdisi" ? { baslik: "Bu ünite cihazda yok", aciklama: "Çevrimdışısın ve bu ünite henüz indirilmedi. İnternete bağlanınca açılır; indirirsen sonra bağlantısız da çalışırsın." }
      : y.neden === "seviye" ? { baslik: "Böyle bir kitap yok", aciklama: "Yol'dan bir ünite seç." }
      : { baslik: "Ünite açılamadı", aciklama: "Bu ünitenin paketi raftan gelmedi. Raf bağlantını kontrol edip yeniden dene." };
    return (
      <div class="ds ku ku-bos" data-test="unite-bos" data-neden={y.neden}>
        <header class="ku-bas">{geri}</header>
        <div class="ku-bos-orta"><BosDurumKarti baslik={b.baslik} aciklama={b.aciklama} brezi={kutlamaAcik()} /></div>
        <div class="ku-alt"><a class="btn primary ku-birincil" href="#/yol" data-test="unite-bos-geri">Yol'a dön</a></div>
      </div>
    );
  }
  const { paket: p, il, satir } = y;
  const yuzde = uniteYuzde(p, il);
  const evre = uniteEvresi(yuzde);
  const gunler = gunSatirlari(p, il);
  const eylem = anaEylem(p, il);
  const kaldigi = kaldigiAdim(p, il);
  const toplamDk = gunler.reduce((t, g) => t + g.dakika, 0);
  const durumMetni = evre === "bitti" ? "Bitti" : evre === "suruyor" ? `%${yuzde} tamam` : "Başlamadın";
  return (
    <div class="ds ku" data-test="unite-ekrani" data-seviye={p.seviye} data-unite={p.unite} data-evre={evre} data-yuzde={yuzde}>
      <section class="ku-ust" aria-label="Ünite kapağı">
        {satir?.paket ? <Kapak u={satir} sinif="ku-kapak" test="unite-kapak" no="1" /> : <span class="ku-kapak" data-test="unite-kapak" data-dolu="0" aria-hidden="true"><span class="ku-kapak-yer"><Simge ad="kitap" boy={44} /></span></span>}
        <header class="ku-bas">{geri}<span class="ku-cip">{`${seviye}, ${birimAdi(seviye)} ${p.unite}`}</span></header>
      </section>
      <section class="ku-kahraman">
        <h1 lang="de" data-test="unite-ekran-baslik">{p.baslik_de}</h1>
        <p class="ku-soz" data-test="unite-soz"><b class={`ku-evre ${evre}`}>{durumMetni}</b><span>{`${gunler.length} gün, toplam ${toplamDk} dakika`}</span></p>
      </section>
      <div class={`ku-yuzde ${evre}`} role="progressbar" aria-label="Ünitenin tamamı" aria-valuemin={0} aria-valuemax={100} aria-valuenow={yuzde}><i style={{ width: `${yuzde}%` }} /></div>
      <section class="ku-hedefler" aria-label="Bu ünitede">
        <h2>Bu ünitede</h2>
        <ul data-test="unite-hedefler">{p.hedefler_tr.slice(0, 4).map((h) => <li key={h}><Simge ad="hedef" boy={18} /><span>{hedefCumlesi(h)}</span></li>)}</ul>
        {p.hedefler_tr.length > 4 && <details><summary>{`${p.hedefler_tr.length - 4} hedef daha`}</summary><ul>{p.hedefler_tr.slice(4).map((h) => <li key={h}><Simge ad="hedef" boy={18} /><span>{hedefCumlesi(h)}</span></li>)}</ul></details>}
      </section>
      <section class="ku-gunler-bolum" aria-label="Günler">
        <h2>{`${gunler.length} gün`}</h2>
        <ol class="ku-gunler" data-test="gun-listesi">
          {gunler.map((g) => (
            <li key={g.gun} class={`ku-gun${g.bitti ? " bitti" : ""}${kaldigi?.gun === g.gun ? " simdi" : ""}${!g.bitti && uzunGunMu(g.dakika) ? " uzun" : ""}${g.testGecilemedi ? " kaldi" : ""}`} data-test="gun-satiri" data-gun={g.gun} data-yuzde={g.yuzde} data-bitti={g.bitti ? "1" : "0"}>
              <a href={`#/kitap/${p.seviye}/${p.unite}/gun/${g.gun}`} aria-label={`${g.sira}. gün: ${g.rolTr}. ${g.bitti ? `Bitti${puanlar.has(g.gun) ? `, ${puanlar.get(g.gun)} puan` : ""}` : `Yüzde ${g.yuzde}`}. Yaklaşık ${g.dakika} dakika.`}>
                <span class="ku-gun-no" aria-hidden="true">{g.bitti ? <Simge ad="tik" boy={20} /> : g.sira}</span>
                <span class="ku-gun-govde">
                  <b>{`${g.sira}. gün`}</b>
                  <span>{g.rolTr}</span>
                  {!g.bitti && uzunGunMu(g.dakika) && <span class="ku-gun-uzun" data-test="uzun-gun">Uzun gün: iki oturumda bitirebilirsin.</span>}
                  {g.testGecilemedi && <span class="ku-gun-kaldi" data-test="test-gecilemedi">{`Test geçilemedi: ${g.testGecilemedi.puan} / ${g.testGecilemedi.toplam} puan, ${g.testGecilemedi.esik} gerekiyor. Yeniden dene.`}</span>}
                </span>
                <span class="ku-gun-sag"><span>{`${g.dakika} dk`}</span>{!g.bitti && g.yuzde > 0 && <b>{`%${g.yuzde}`}</b>}{g.bitti && puanlar.has(g.gun) && <b class="ku-gun-puan" data-test="gun-puan"><Simge ad="puan" boy={14} />{puanlar.get(g.gun)}</b>}</span>
              </a>
            </li>))}
        </ol>
      </section>
      <a class="kit kit-ikincil" style={{ textDecoration: "none" }} href={`#/kitap/${p.seviye}/${p.unite}/sinif`} data-test="unite-sinif"><Simge ad="kitap" boy={20} /><span>Sınıfta: numarayla aç</span></a>
      <IndirmeKutusu seviye={p.seviye} unite={p.unite} dosya={dosya} hal={hal} satir={satir} />
      <div class="ku-alt">
        <a class="btn primary ku-birincil" href={`#/kitap/${p.seviye}/${p.unite}/gun/${eylem.gun}`} data-test="unite-eylem" data-gun={eylem.gun}>
          {eylem.metin === "Sürdür" ? `Sürdür: ${gunler.find((g) => g.gun === eylem.gun)?.sira ?? 1}. gün` : eylem.metin === "Başla" ? "Başla: 1. gün" : "Yeniden aç: 1. gün"}
        </a>
      </div>
    </div>
  );
}

/** İndirme: durum, ilerleme çubuğu ve MB, "Çevrimdışı için indir"; kesildiyse kaldığı yerden; yer yoksa ne yapılacağı */
export function IndirmeKutusu({ seviye, unite, dosya, hal, satir }: { seviye: KitapSeviye; unite: number; dosya: IndirmeDurumu | null; hal?: IndirmeHali; satir: DizinUnite | null }) {
  const mb = satir?.mb;
  const indir = () => { haptic("selection"); void uniteyiIndir(seviye, unite, mb); };
  const iniyor = hal?.durum === "iniyor";
  const durum = iniyor ? "iniyor" : hal?.durum === "kota" ? "kota" : hal?.durum === "kesildi" ? "kesildi" : hal?.durum === "raf-yok" ? "raf-yok" : dosya === "hazir" ? "hazir" : dosya === "kismi" ? "kismi" : "indirilmemis";
  const oran = iniyor ? hal.oran : 0;
  return (
    <section class={`ku-indir ${durum}`} data-test="indirme" data-durum={durum} aria-live="polite">
      <span class="ku-indir-simge"><Simge ad={durum === "hazir" ? "tik" : durum === "kota" || durum === "kesildi" ? "wifiyok" : "asagi"} boy={22} /></span>
      <div class="ku-indir-govde">
        {durum === "hazir" && <><b>Cihazda hazır</b><span>İnternet olmadan da çalışır.</span></>}
        {durum === "indirilmemis" && <><b>İnternetle oynar</b><span>{`Bağlantısız çalışmak için indir${mb !== undefined ? ` (${mbMetni(mb)})` : ""}.`}</span></>}
        {durum === "kismi" && <><b>Yarım indi</b><span>Kalan dosyalar kaldığı yerden iner.</span></>}
        {durum === "iniyor" && <><b>{`İniyor: %${Math.round(oran * 100)}`}</b><span>{mb !== undefined ? `${mbMetni(Math.round(mb * oran * 10) / 10)} / ${mbMetni(mb)}` : "Dosyalar iniyor."}</span>
          <span class="ky-cubuk" data-test="indir-cubuk" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(oran * 100)}><i style={{ width: `${Math.round(oran * 100)}%` }} /></span></>}
        {durum === "kesildi" && <><b>İndirme yarıda kaldı</b><span>{hal?.durum === "kesildi" ? `${hal.eksik} dosya inmedi. Bağlantı gelince kaldığı yerden sürdür.` : ""}</span></>}
        {durum === "kota" && <><b data-test="kota">Telefonda yer kalmadı</b><span>İnen dosyalar ve ilerlemen yerinde. Telefonda biraz yer açıp yeniden dene; ya da indirmeden internetle oyna.</span></>}
        {durum === "raf-yok" && <><b>Raf bağlı değil</b><span><a href="#/ben/ayarlar/raf">Rafı bağla</a>, sonra indir.</span></>}
      </div>
      {(durum === "indirilmemis" || durum === "kismi" || durum === "kesildi" || durum === "kota") &&
        <button type="button" class="btn ku-indir-dugme" data-test="indir-dugme" onClick={indir}>{durum === "indirilmemis" ? "Çevrimdışı için indir" : durum === "kota" ? "Yeniden dene" : durum === "kismi" ? "Kalan dosyaları indir" : "Kaldığı yerden sürdür"}</button>}
    </section>
  );
}

/* ---------- Bugün ---------- */
type BugunDers = { satir: DizinUnite; paket: Paket | null; il: KitapIlerleme | null; yuzde: number };
async function dersBul(dz: DizinSonuc, seviye: KitapSeviye, yuzdeler: Map<string, number>): Promise<BugunDers | null> {
  const satir = bugunUnitesi(dz.dizin, seviye, yuzdeler);
  if (!satir) return null;
  const paket = await kitapPaketi(seviye, satir.unite).catch(() => null);
  const il = paket ? await uniteIlerlemesi(seviye, satir.unite) : null;
  return { satir, paket, il, yuzde: paket && il ? uniteYuzde(paket, il) : yuzdeler.get(uniteAnahtari(seviye, satir.unite)) ?? 0 };
}
/** K-6c2: dersin üstünde ısınma durağı ("Isınma: 12 soru"; atlanınca "bekleyen 18", ceza yok; bitince sessiz tik) */
function IsinmaDuragi() {
  const [d, setD] = useState<{ sayi: number; bekleyen: number; bitti: boolean } | null>(null);
  const [okundu, setOkundu] = useState(false);
  useAcilisBekle(!okundu, "isinma");   // K-48: açılışta durak sonradan belirip kartı kaydırmasın
  useEffect(() => { let canli = true; void isinmaDurumu().then((x) => { if (canli) setD(x); }, () => { /* tekrar kaydı yok: durak görünmez */ }).finally(() => { if (canli) setOkundu(true); }); return () => { canli = false; }; }, []);
  if (!d || (!d.sayi && !d.bitti)) return null;
  return <a class="kb-tekrar" href="#/isinma" data-test="isinma-duragi" data-sayi={d.sayi}>
    <Simge ad={d.bitti ? "tik" : "filiz"} boy={22} />
    <span><b>{d.bitti ? "Isınma bitti" : `Isınma: ${d.sayi} soru`}</b><span>{d.bitti ? "Yarın yeni sorular gelecek." : d.bekleyen > d.sayi ? `Bekleyen ${d.bekleyen}; önce bunlarla ısın.` : "Dersten önce beş dakika hatırla."}</span></span>
    <Simge ad="ileri" boy={20} /></a>;
}

export function KitapBugun() {
  const [v, setV] = useState<{ dz: DizinSonuc; ana: BugunDers | null; ikinci: BugunDers | null } | null>(null);
  const [gunSeri, setGunSeri] = useState(0);
  const [xp, setXp] = useState<XpKayit | null>(null);
  const [xpOkundu, setXpOkundu] = useState(false);
  useAcilisBekle(!v || !xpOkundu, "kitap-bugun");   // K-48: perde günün dersi ve seri gelince kalkar
  useEffect(() => {
    let canli = true;
    void (async () => {
      const dz = await kitapDizini();
      const y = await uniteYuzdeleri(dz.dizin);
      const [ana, ikinci] = await Promise.all([dersBul(dz, "A1", y), dersBul(dz, "A2", y)]);
      if (canli) setV({ dz, ana, ikinci });
    })().catch(() => { if (canli) setV({ dz: { dizin: null, kaynak: "yok", raf: false }, ana: null, ikinci: null }); });
    void xpOku().then((x) => { if (canli) { setGunSeri(seri(x)); setXp(x); } }).catch(() => { /* yok */ }).finally(() => { if (canli) setXpOkundu(true); });
    return () => { canli = false; };
  }, []);
  return (
    <div class="ds kb" data-test="kitap-bugun">
      <header class="kb-bas">
        <h1>Bugün</h1>
        <span class="kb-seri" data-test="xp-seri"><Simge ad="alev" boy={20} />{gunSeri ? <><b data-test="seri">{gunSeri}</b> gün üst üste</> : "Bugün başla, seri başlasın"}</span>
      </header>
      {!v ? <section class="kb-kart iskelet" data-test="bugun-yukleniyor" aria-busy="true"><span class="skeleton ky-isk-satir" /><span class="skeleton ky-isk-baslik" /><span class="skeleton ky-isk-satir" /></section>
        : !v.dz.raf && !v.dz.dizin ? <section class="kb-bos" data-test="bugun-raf-yok"><BosDurumKarti baslik="Kitap rafı bağlı değil" aciklama="Dersler gizli raftan gelir. Rafı bir kez bağla, sonra burada bugünün dersi görünür." brezi={kutlamaAcik()}><a class="btn primary" href="#/ben/ayarlar/raf">Rafı bağla</a></BosDurumKarti></section>
        : v.ana ? <><IsinmaDuragi /><BugunKarti d={v.ana} ana /></>
        : <section class="kb-bos" data-test="bugun-bos"><BosDurumKarti baslik={v.dz.dizin ? "Hazır ders kalmadı" : "Ders listesi gelmedi"} aciklama={v.dz.dizin ? "Hazır olan bütün A1 derslerini bitirdin. Yenisi hazırlanınca burada görünür." : "İnternete bağlanınca bugünün dersi burada görünür."} brezi={kutlamaAcik()} /></section>}
      {v?.ikinci && <BugunKarti d={v.ikinci} ana={false} />}
      {xp && <HaftaSeridi xp={xp} />}
      {v && <YoldaDinle kayitlar={[v.ana, v.ikinci].flatMap((d) => d?.paket && d.il ? bitenGunKayitlari(d.paket, d.il) : [])} />}
      <a class="kb-tekrar" href="#/isinma" data-test="garden-start"><Simge ad="yenile" boy={22} /><span><b>Kelime Bahçesi</b><span>Tekrar sırası gelen kelimeler</span></span><Simge ad="ileri" boy={20} /></a>
    </div>
  );
}
/** K-12 md. 5: son yedi gün; çalışılan gün dolu alev, bugün halkalı */
export function HaftaSeridi({ xp, simdi = new Date() }: { xp: XpKayit; simdi?: Date }) {
  const g = haftaSeridi(xp.gunler, xp.dondurulan ?? [], simdi);
  const n = g.filter((x) => x.dolu).length;
  return (
    <section class="kb-hafta" data-test="hafta-seridi" aria-label={`Son yedi günün ${n} gününde çalıştın`}>
      <b>Bu hafta</b>
      <ol>{g.map((x) => <li key={x.tarih} class={`${x.dolu ? "dolu" : ""}${x.bugun ? " bugun" : ""}`} data-dolu={x.dolu ? "1" : "0"}>
        <span class="kb-hafta-nokta" aria-hidden="true">{x.dolu && <Simge ad="alev" boy={16} />}</span><small aria-hidden="true">{x.harf}</small></li>)}</ol>
    </section>
  );
}

/**
 * K-12 md. 5: "Yolda dinle": biten günlerin sesleri art arda (raftan); ses yoksa kart yok; açılmayan ses atlanır.
 * K-124: son çalınan kayıt ve saniyesi cihazda saklanır, kart oradan sürer ("Kaldığın yerden: 6 / 18"); karta dokununca kayıt
 * listesi açılır (başlık, süre, dinlendi işareti), herhangi birine dokununca oradan çalar; liste bitince konum baştandır.
 */
export function YoldaDinle({ kayitlar }: { kayitlar: DinleKaydi[] }) {
  const sesler = kayitlar.map((k) => k.src);
  const [konum, setKonum] = useState(() => dinleKonumOku());
  const bas = dinleBaslangic(sesler, konum);
  const [cal, setCal] = useState(false);
  const [i, setI] = useState(bas.i);
  const [acik, setAcik] = useState(false);
  const [hata, setHata] = useState(false);
  const a = useRef<HTMLAudioElement | null>(null);
  const calindi = useRef(false);
  const nesil = useRef(0);
  const kk = useRef(konum); kk.current = konum;
  const sakla = (k: typeof konum) => { kk.current = k; setKonum(k); dinleKonumYaz(k); };
  useEffect(() => () => {
    nesil.current++;
    const el = a.current; if (!el) return;
    if (!el.paused && kk.current.src) dinleKonumYaz({ ...kk.current, sn: el.currentTime || 0 });
    el.pause();
  }, []);
  if (!sesler.length) return null;
  const oynat = async (n: number, ns: number, sn = 0): Promise<void> => {
    if (ns !== nesil.current) return;
    if (n >= sesler.length) {
      setCal(false); setI(0); sakla({ ...kk.current, src: sesler[0], sn: 0 });
      if (!calindi.current) setHata(true); calindi.current = false; return;
    }
    const src0 = sesler[n]!;
    setI(n); setCal(true); sakla({ ...kk.current, src: src0, sn });
    const src = await rafDosya(src0).catch(() => null);
    if (ns !== nesil.current) return;
    if (!src) return oynat(n + 1, ns);
    const el = a.current ?? new Audio(); a.current = el;
    let son = 0;
    el.onloadedmetadata = () => {
      if (ns !== nesil.current) return;
      if (sn > 0 && Number.isFinite(el.duration) && sn < el.duration) el.currentTime = sn;
      if (Number.isFinite(el.duration) && el.duration > 0) sakla({ ...kk.current, sure: { ...kk.current.sure, [src0]: Math.round(el.duration) } });
    };
    el.ontimeupdate = () => {
      if (ns !== nesil.current || Date.now() - son < 2000) return;
      son = Date.now(); dinleKonumYaz({ ...kk.current, src: src0, sn: el.currentTime || 0 });
    };
    el.onended = () => {
      if (ns !== nesil.current) return;
      const d = kk.current.dinlenen.includes(src0) ? kk.current.dinlenen : [...kk.current.dinlenen, src0];
      const m = dinleSonraki(n, sesler.length);
      sakla({ ...kk.current, dinlenen: d, src: sesler[m], sn: 0 });
      if (m === 0) { setCal(false); setI(0); calindi.current = false; return; }
      void oynat(m, ns);
    };
    el.onerror = () => void oynat(n + 1, ns);
    el.src = src;
    try { await el.play(); calindi.current = true; setHata(false); } catch { if (ns === nesil.current) void oynat(n + 1, ns); }
  };
  const durdur = () => {
    nesil.current++;
    const el = a.current;
    if (el && !el.paused) { sakla({ ...kk.current, sn: el.currentTime || 0 }); el.pause(); }
    setCal(false);
  };
  const dokun = () => {
    haptic("selection");
    if (cal) { durdur(); return; }
    const b = dinleBaslangic(sesler, kk.current);
    setHata(false); void oynat(b.i, ++nesil.current, b.sn);
  };
  const sec = (n: number) => {
    haptic("selection");
    if (cal) durdur();
    setAcik(false); setHata(false); void oynat(n, ++nesil.current, 0);
  };
  const surer = !cal && !hata && !!konum.src && (bas.i > 0 || bas.sn > 0);
  return (
    <section class={`kb-dinle${cal ? " caliyor" : ""}${acik ? " acik" : ""}`} data-test="yolda-dinle" data-ses={sesler.length}>
      <button type="button" class="kb-dinle-dugme" onClick={dokun} aria-label={cal ? "Durdur" : surer ? "Kaldığın yerden sürdür" : "Dinlemeye başla"} data-test="yolda-dinle-dugme">
        <Simge ad={cal ? "dur" : "oynat"} boy={26} />
      </button>
      <button type="button" class="kb-dinle-govde" onClick={() => { haptic("selection"); setAcik(!acik); }} aria-expanded={acik} aria-label={acik ? "Kayıt listesini kapat" : "Kayıt listesini aç"} data-test="yolda-dinle-ac">
        <b>Yolda dinle</b>
        <span data-test="yolda-dinle-metin">{hata ? "Sesler şu an açılamadı. Bağlantı gelince yeniden dene." : cal ? `${i + 1} / ${sesler.length} çalıyor` : surer ? `Kaldığın yerden: ${bas.i + 1} / ${sesler.length}` : `Biten günlerinden ${sesler.length} kayıt`}</span>
      </button>
      <Simge ad="kulaklik" boy={22} />
      {acik && <ol class="kb-dinle-liste" data-test="yolda-dinle-liste">
        {kayitlar.map((k, n) => {
          const sure = konum.sure[k.src]; const dinlendi = konum.dinlenen.includes(k.src);
          return <li key={k.src}><button type="button" class={`kb-dinle-kayit${cal && n === i ? " simdi" : ""}`} onClick={() => sec(n)} data-test="yolda-dinle-kayit" data-src={k.src} data-dinlendi={dinlendi ? "1" : "0"} aria-current={cal && n === i ? "true" : undefined}>
            <span class="kb-dinle-no" aria-hidden="true">{n + 1}</span>
            <span class="kb-dinle-ad">{`${k.gun}. gün${k.sayfa ? ` · sayfa ${k.sayfa}` : ""}`}</span>
            {sure ? <small>{dinleSure(sure)}</small> : null}
            {dinlendi ? <span class="kb-dinle-tik" aria-label="dinlendi"><Simge ad="tik" boy={16} /></span> : null}
          </button></li>;
        })}
      </ol>}
    </section>
  );
}

export function BugunKarti({ d, ana }: { d: BugunDers; ana: boolean }) {
  const u = d.satir;
  const k = d.paket && d.il ? kaldigiAdim(d.paket, d.il) : null;
  const gunler = d.paket && d.il ? gunSatirlari(d.paket, d.il) : null;
  const g = k && gunler ? gunler.find((x) => x.gun === k.gun) ?? null : null;
  const href = d.paket && k ? `#/kitap/${u.seviye}/${u.unite}/gun/${k.gun}` : uniteAdresi(u.seviye, u.unite);
  const basladi = d.yuzde > 0;
  if (!ana) return (
    <a class="kb-ikinci" href={uniteAdresi(u.seviye, u.unite)} data-test="ikinci-hat" data-seviye={u.seviye} data-unite={u.unite}>
      <span class="ky-no kucuk" aria-hidden="true">{u.unite}</span>
      <span class="kb-ikinci-govde"><span>{`İkinci hat: ${u.seviye}, ${birimAdi(u.seviye)} ${u.unite}`}</span><b lang="de">{u.baslik_de}</b></span>
      <span class="kb-ikinci-yuzde">{basladi ? `%${d.yuzde}` : "Başla"}</span>
    </a>
  );
  // K-6c4 md. 2 (hedef 7): kapak, "A1 · Ders 3 · 2. gün" ve dakika, Almanca ad, derste ne olduğunu söyleyen en çok üç çip
  const cipler = d.paket && k ? dersCipleri(gunAdimlari(d.paket, k.gun)) : [];
  const dk = g ? g.dakika : u.dakika ?? 0;
  return (
    <section class="kb-kart kapakli" data-test="bugun-dersi" data-seviye={u.seviye} data-unite={u.unite} data-gun={k?.gun ?? ""}>
      {u.paket ? <Kapak u={u} sinif="kb-kapak" test="bugun-kapak" no="1" />
        : <span class="kb-kapak" data-test="bugun-kapak" data-dolu="0" aria-hidden="true"><span class="ku-kapak-yer"><Simge ad="kitap" boy={36} /></span></span>}
      <div class="kb-kart-govde">
        <p class="kb-ust"><span data-test="bugun-yer">{`${u.seviye} · ${birimAdi(u.seviye)} ${u.unite}${g ? ` · ${g.sira}. gün` : ""}`}</span>{dk > 0 && <span class="kb-dk" data-test="bugun-dk">{`${dk} dk`}</span>}</p>
        <h2 lang="de" data-test="bugun-baslik">{u.baslik_de || `${birimAdi(u.seviye)} ${u.unite}`}</h2>
        {cipler.length > 0 && <div class="kb-cipler" data-test="bugun-cipler" aria-label="Bugünkü derste">{cipler.map((c) => <DersCipi key={c.tur} tur={c.tur} metin={c.metin} />)}</div>}
        {basladi && <div class="ku-yuzde" role="img" aria-label={`Ünitenin ${yuzdeEki(d.yuzde)} tamam`}><i style={{ width: `${d.yuzde}%` }} /></div>}
        <a class="btn primary ku-birincil" href={href} data-test="bugun-surdur">{basladi ? "Derse devam et" : "Derse başla"}</a>
        <a class="kb-unite-bag" href={uniteAdresi(u.seviye, u.unite)} data-test="bugun-unite">Ünitenin günleri</a>
      </div>
    </section>
  );
}

/* ---------- Ben'in üstü (K-12 md. 5): kitap yolundan ünite, gün, yüzde ---------- */
export function KitapBenOzet() {
  const [v, setV] = useState<{ d: BugunDers | null; kitap: number } | null>(null);
  useEffect(() => {
    let canli = true;
    void (async () => {
      const dz = await kitapDizini();
      const y = await uniteYuzdeleri(dz.dizin);
      const d = await dersBul(dz, "A1", y);
      if (canli) setV({ d, kitap: kitapYuzdesi(d?.satir.seviye ?? "A1", y) });
    })().catch(() => { if (canli) setV({ d: null, kitap: 0 }); });
    return () => { canli = false; };
  }, []);
  if (!v?.d) return null;
  const u = v.d.satir;
  const k = v.d.paket && v.d.il ? kaldigiAdim(v.d.paket, v.d.il) : null;
  const g = k && v.d.paket && v.d.il ? gunSatirlari(v.d.paket, v.d.il).find((x) => x.gun === k.gun) ?? null : null;
  return (
    <a class="kb-ben" href={uniteAdresi(u.seviye, u.unite)} data-test="ben-kitap" data-seviye={u.seviye} data-unite={u.unite}>
      <KitapHalkasi yuzde={v.kitap} boy={72} etiket="" />
      <span class="kb-ben-govde">
        <span>{`${u.seviye}, ${birimAdi(u.seviye)} ${u.unite}${g ? `, ${g.sira}. gün` : ""}`}</span>
        <b lang="de">{u.baslik_de || `${birimAdi(u.seviye)} ${u.unite}`}</b>
        <span>{`Ünitenin ${yuzdeEki(v.d.yuzde)}, kitabın ${yuzdeEki(v.kitap)} tamam`}</span>
      </span>
    </a>
  );
}

/* ---------- Tasarım kataloğu (#/tasarim): sahte veriyle her durum ---------- */
type KatOrnek = (p: { id: string; ad: string; children: preact.ComponentChildren; genis?: boolean }) => preact.JSX.Element;
type KatBolum = (p: { id: string; baslik: string; children: preact.ComponentChildren }) => preact.JSX.Element;
const KAT_SATIR = (unite: number, paket = true): DizinUnite => paket
  ? { seviye: "A1", unite, baslik_de: ["", "Probe: Hallo", "Probe: Familie", "Probe: Einkaufen", "Probe: Wohnung", "Probe: Mein Tag", "Probe: Freizeit"][unite] ?? "Probe", paket: true,
      gunler: Array.from({ length: 7 }, (_, i) => ({ gun: i + 1, rol: "A", adim: 18, dakika: 22 })), adim: 126, dakika: 154, dosya: 58, mb: 31.5 }
  : { seviye: "A1", unite, baslik_de: "Probe: bald", paket: false };
export function KitapYolKatalogu({ Ornek, Bolum }: { Ornek: KatOrnek; Bolum: KatBolum }) {
  const kart = (unite: number, durum: KartDurum, yuzde = 0, oran?: number) => <ol class="ky-liste"><UniteKartiG k={{ satir: KAT_SATIR(unite, durum !== "yakinda"), durum, yuzde, ...(oran !== undefined ? { oran } : {}) }} simdi={durum === "suruyor"} yeniBitti={false} onYakinda={() => {}} /></ol>;
  return (
    <Bolum id="kitap-yol" baslik="Kitap yolu: ünite haritası, indirme, Bugün">
      <Ornek id="ky-kart-yakinda" ad="Ünite kartı: yakında" genis>{kart(7, "yakinda")}</Ornek>
      <Ornek id="ky-kart-indir" ad="Ünite kartı: indirilmemiş" genis>{kart(3, "indir")}</Ornek>
      <Ornek id="ky-kart-iniyor" ad="Ünite kartı: iniyor" genis>{kart(4, "iniyor", 0, 0.42)}</Ornek>
      <Ornek id="ky-kart-hazir" ad="Ünite kartı: hazır" genis>{kart(5, "hazir")}</Ornek>
      <Ornek id="ky-kart-suruyor" ad="Ünite kartı: sürüyor" genis>{kart(2, "suruyor", 36)}</Ornek>
      <Ornek id="ky-kart-bitti" ad="Ünite kartı: bitti" genis>{kart(1, "bitti", 100)}</Ornek>
      {(["indirilmemis", "kismi", "iniyor", "hazir"] as const).map((d) => <Ornek key={d} id={`ky-indir-${d}`} ad={`İndirme: ${d}`} genis><IndirmeKutusu seviye="A1" unite={2} dosya={d === "iniyor" ? "indirilmemis" : d} hal={d === "iniyor" ? { durum: "iniyor", oran: 0.4, mb: 31.5 } : undefined} satir={KAT_SATIR(2)} /></Ornek>)}
      <Ornek id="ky-indir-kesildi" ad="İndirme: yarıda kaldı" genis><IndirmeKutusu seviye="A1" unite={2} dosya="kismi" hal={{ durum: "kesildi", eksik: 3, toplam: 58 }} satir={KAT_SATIR(2)} /></Ornek>
      <Ornek id="ky-indir-kota" ad="İndirme: yer kalmadı" genis><IndirmeKutusu seviye="A1" unite={2} dosya="kismi" hal={{ durum: "kota", eksik: 2, toplam: 58 }} satir={KAT_SATIR(2)} /></Ornek>
      <Ornek id="ky-bugun-ikinci" ad="Bugün: ikinci hat kartı" genis><BugunKarti d={{ satir: { ...KAT_SATIR(1), seviye: "A2" }, paket: null, il: null, yuzde: 18 }} ana={false} /></Ornek>
      <Ornek id="ky-bugun-ana" ad="Bugün: bugünün dersi (paket gelmeden)" genis><BugunKarti d={{ satir: KAT_SATIR(2), paket: null, il: null, yuzde: 36 }} ana /></Ornek>
    </Bolum>
  );
}
