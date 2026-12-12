/**
 * K-19b ünite sonu sahnesi (hedef 19 `Sahne.dc.html`, sonuç ve Sesim hedef 20 `Sesim.dc.html`). Ünite bitince kutlamadan önce:
 * her hedef için metinsiz bir konuşma görevi (Türkçe görev + maddeler; Almanca metin yok), 30–60 sn. Tanınan beklenen kalıplar
 * "Duyduklarım"da söylendikçe yeşile döner. Sonuçta kaç kalıp söylendi, Raute yıldızlar, "Sesin" kartı (ilk günün kaydı ile bugünkü
 * art arda), "Şöyle denebilir" (örnek cümle cümle, dinlenir) ve üç sayı. Kayıt cihazda saklanır (`sesGunlugu.ts`); kayıt alınamazsa,
 * izin yoksa ya da depolama doluysa sahne yine sürer. Hiçbir adım kilitlemez: "Bitir" her zaman var, kart atlanabilir.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { speak, stopSpeaking } from "../../../services/speech.ts";
import { efekt } from "../../../services/efekt.ts";
import { haptic } from "../../../services/haptics.ts";
import { Brezi } from "../../tasarim/brezi.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { AnaEylem, IkincilDugme, SayiKutusu, TaniMikrofonu, dalga } from "../kit/index.ts";
import { gorevParcala, kalipSay, ornekCumleleri, sureMetni, yildiz, type RolGorevT } from "../../../core/rolProva.ts";
import { getMeta, setMeta } from "../../../data/db.ts";
import { konusmaKaydet, rolDosyasi } from "./veri.ts";
import { hedefKayitlari, sesHedefi, sesKaydet, type SesKaydi } from "./sesGunlugu.ts";
import { AiTasks, CANLI_KART_SINIRI, CANLI_SINIR_SN, type CanliRolKarti } from "@dw/shared";
import { useApp } from "../../../state.ts";
import type { Api } from "../../../services/api.ts";
import { ai } from "../../../services/ai.ts";
import { canliKonusma, SahteKonusma, type CanliHataTur, type CanliKip, type CanliOlaylar, type SahteSenaryo, type SesliKonusma } from "../../../services/canliSes.ts";
import { ogrenciMetniGizle } from "../../../core/gizlilik.ts";
import { cevrimici, type Kisi, type Satir } from "../yz.ts";
import { AlmancaMetin } from "../kit/AlmancaMetin.tsx";
import { Yuz } from "../kit/sahne.tsx";
import { CanliMikrofon, canliYaz, partnerKimlik } from "../kit/partner.tsx";
import { SoyleDeDenir, type SahneDuzeltme } from "./Sesim.tsx";
import "./prova.css";

const E2E = import.meta.env.MODE === "e2e";
const e2eKapali = () => { if (!E2E) return false; try { return sessionStorage.getItem("e2e-prova") !== "1"; } catch { return true; } };
export const sahneAnahtari = (seviye: string, unite: number) => `kitap:sahne:${seviye}:u${String(unite).padStart(2, "0")}`;
interface SahneKonum { hedef: number; bitti?: boolean; atlandi?: boolean }

const dakika = (ms: number) => { const sn = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`; };

/* ---------- K-19c: "Sesli sınav" kipi (isler YZ §3–5) ---------- */
/** Sahnenin kipi: canlı ses (sınav görevlisi sorar) ya da bugünkü metinsiz kayıt. */
export type SahneKip = "canli" | "kayit";
/** Kayıt kipine düşüşün nedeni: canlı sesin hatası ya da sahnenin 8 dakikalık sınırı */
export type SahneDusus = CanliHataTur | "sure";
/** Canlı kipte hedef başına en çok 60 sn konuşma; bütün sahnede canlı ses en çok 8 dakika (YZ §4.1) */
export const HEDEF_CANLI_MS = 60_000;
export const SAHNE_CANLI_MS = CANLI_SINIR_SN * 1000;
export const SINAV_GOREVLISI = partnerKimlik("Sınav görevlisi");

/** Bu hedef hangi kipte açılır: canlı seçildiyse, taşıyıcı varsa, düşülmediyse ve 8 dakika dolmadıysa canlı; yoksa bugünkü kayıt kipi */
export function sahneKipi(o: { secim: SahneKip; tasiyici: boolean; toplamMs: number; dusus: SahneDusus | null }): SahneKip {
  return o.secim === "canli" && o.tasiyici && o.dusus === null && o.toplamMs < SAHNE_CANLI_MS ? "canli" : "kayit";
}

/** Sınav görevlisinin rol kartı (en çok 1.500 karakter; öğrencinin adı gitmez, D-061). Görev Türkçe yalnız modelin bilgisi için. */
export function sinavKarti(g: Pick<RolGorevT, "hedef_tr" | "gorev_tr" | "beklenen_kalip_de">, hitap?: "Herr" | "Frau"): CanliRolKarti {
  const kes = (x: string, n: number) => (x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x);
  const kart: CanliRolKarti = {
    durum_tr: kes(`Ünite sonu sözlü sınavı. Konu: ${g.hedef_tr}. Öğrencinin görevi: ${g.gorev_tr}`, 500),
    rol_de: "Prüferin in einer kurzen mündlichen A2-Prüfung. Sie stellt freundlich eine einfache Frage nach der anderen zum Thema der Aufgabe und wartet auf die Antwort.",
    ogrenci_rol_tr: "Sınava giren öğrenci; soruları sesli cevaplar.",
    duzey: "A2",
    hedef_kaliplar: g.beklenen_kalip_de.slice(0, 6).map((k) => kes(k, 120)),
    acilis_de: "Guten Tag! Wir fangen an. Erzählen Sie bitte.",
    kim: SINAV_GOREVLISI.kim,
    ...(hitap ? { hitap_de: hitap } : {})
  };
  // sınır aşılırsa durum kısalır (kalıplar korunur)
  const fazla = JSON.stringify(kart).length - CANLI_KART_SINIRI;
  if (fazla > 0) kart.durum_tr = kes(kart.durum_tr, Math.max(80, kart.durum_tr.length - fazla - 4));
  return kart;
}

export const ogrenciMetni = (satirlar: readonly Satir[]) => satirlar.filter((x) => x.r === "learner").map((x) => x.de).join(" ").trim();
const duz = (x: string) => x.toLocaleLowerCase("de").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/gu, " ").trim();
/**
 * "Şöyle de denir": en çok üç düzeltme. Emin olunmayan düzeltme yazılmaz: öğrencinin söylemediği bir cümleyi düzelten (yazı dökümünde yok),
 * düzeltilmiş hâli aynı olan ya da boş kalan düzeltme düşer; aynı cümle iki kez gelmez.
 */
export function eminDuzeltmeler(fixes: readonly { said: string; better: string; why_tr: string }[], ogrenci: string): SahneDuzeltme[] {
  const dokum = ` ${duz(ogrenci)} `;
  const goruldu = new Set<string>();
  const out: SahneDuzeltme[] = [];
  for (const f of fixes) {
    const s = duz(f.said), b = duz(f.better);
    if (!s || !b || s === b || goruldu.has(s) || !dokum.includes(` ${s} `)) continue;
    goruldu.add(s);
    out.push({ said: f.said.trim(), better: f.better.trim(), why_tr: f.why_tr.trim() });
    if (out.length === 3) break;
  }
  return out;
}

/** Konuşma bitince yazı dökümüyle TEK rapor çağrısı (tur içinde çağrı yok). Yapay zekâ yoksa, çevrimdışıysa ya da hata olursa boş. */
export async function sahneRaporu(api: Api | undefined, g: RolGorevT, satirlar: readonly Satir[], kisi: Kisi = {}): Promise<SahneDuzeltme[]> {
  const ogrenci = ogrenciMetni(satirlar);
  if (!api?.configured || !ogrenci || !cevrimici()) return [];
  try {
    const koru = [...g.beklenen_kalip_de, ...satirlar.filter((x) => x.r === "partner").map((x) => x.de)];
    const o = await ai(api, "feedback_tr", {
      scene_tr: `Ünite sonu sözlü sınavı. ${g.hedef_tr}. ${g.gorev_tr}`.slice(0, 800),
      goals: g.beklenen_kalip_de.slice(0, 8).map((de, i) => ({ id: `h${i + 1}`, de: de.slice(0, 200) })),
      transcript: satirlar.slice(0, 60).map((x) => ({ r: x.r, de: (x.r === "learner" ? ogrenciMetniGizle(x.de, { name: kisi.name }, koru) : x.de).slice(0, 600) }))
    });
    return AiTasks.feedback_tr.output.safeParse(o).success ? eminDuzeltmeler(o.fixes, ogrenci) : [];
  } catch { return []; }
}

/** Taşıyıcı: e2e'de yalnız `sessionStorage["e2e-canli"]` varsa sahte (öğrencinin sözü `e2e-canli-ogrenci` ile verilebilir); birim testinde yok */
export function sinavTasiyiciVar(api: Api | undefined): boolean {
  if (import.meta.env.MODE === "e2e") { try { return ["tur", "izin-yok", "baglanti-yok", "pay-doldu"].includes(sessionStorage.getItem("e2e-canli") ?? ""); } catch { return false; } }
  if (import.meta.env.MODE === "test") return false;
  return typeof WebSocket !== "undefined" && !!api?.configured && typeof api.canli === "function" && cevrimici();
}
function sinavTasiyici(api: Api | undefined, o: CanliOlaylar): SesliKonusma | null {
  if (!sinavTasiyiciVar(api)) return null;
  if (import.meta.env.MODE === "e2e") {
    let soz: string[] = [];
    try { soz = JSON.parse(sessionStorage.getItem("e2e-canli-ogrenci") ?? "[]") as string[]; } catch { soz = []; }
    let n = 0;
    const o2: CanliOlaylar = soz.length ? { ...o, ogrenciYazisi: () => o.ogrenciYazisi?.(soz[n++ % soz.length]!) } : o;
    return new SahteKonusma((sessionStorage.getItem("e2e-canli") ?? "tur") as SahteSenaryo, o2, Number(sessionStorage.getItem("e2e-canli-gecikme")) || 120);
  }
  return canliKonusma(api!, o);
}

/* ---------- kapı: ünite sonu kutlamasından önce ---------- */
export function UniteSahnesiKapisi({ seviye, unite, ornek, children }: { seviye: string; unite: number; ornek: boolean; children: ComponentChildren }) {
  const anahtar = sahneAnahtari(seviye, unite);
  const { api, profile } = useApp();
  const [d, setD] = useState<{ tur: "bekle" } | { tur: "yok" } | { tur: "kart" | "sahne"; gorevler: RolGorevT[]; hedef: number; kip?: SahneKip }>({ tur: "bekle" });
  const [canliVar] = useState(() => sinavTasiyiciVar(api));
  useEffect(() => {
    let canli = true;
    void (async () => {
      if (e2eKapali()) { if (canli) setD({ tur: "yok" }); return; }
      const dosya = await rolDosyasi(seviye, unite, ornek);
      const gorevler = dosya?.unite_sonu ?? [];
      let k: SahneKonum | undefined;
      try { k = await getMeta<SahneKonum>(anahtar); } catch { k = undefined; }
      if (!gorevler.length || k?.bitti || k?.atlandi) { if (canli) setD({ tur: "yok" }); return; }
      if (canli) setD({ tur: "kart", gorevler, hedef: Math.min(gorevler.length - 1, Math.max(0, k?.hedef ?? 0)) });
    })().catch(() => { if (canli) setD({ tur: "yok" }); });
    return () => { canli = false; };
  }, [anahtar]);
  const yaz = (k: SahneKonum) => { void setMeta(anahtar, k).catch(() => { /* depolama yok: yalnız bu oturum */ }); };
  if (d.tur === "bekle") return <div class="ds pv pv-bekle" data-test="sahne-bekle" aria-busy="true" />;
  if (d.tur === "yok") return <>{children}</>;
  if (d.tur === "kart") return (
    <section class="ds pv pv-kart-ekran pv-katman" data-test="sahne-karti" data-canli={canliVar ? "1" : "0"}>
      <div class="pv-kart pv-kart-sahne">
        <p class="pv-kart-ust">Ünite sonu konuşması · {d.gorevler.length} hedef</p>
        {canliVar ? <Yuz kim={SINAV_GOREVLISI.kim} ad={SINAV_GOREVLISI.ad} boy={160} /> : <Brezi poz="cesaretVeren" boy={150} />}
        {canliVar ? <>
          <p class="pv-kart-durum">Bu ünitede öğrendiklerinle sınav görevlisine sesli cevap vereceksin.</p>
          <p class="pv-kart-not">Görevli her hedef için soru sorar; sen düğmeyi basılı tutup cevap verirsin. Sonunda en çok üç düzeltme görürsün.</p>
        </> : <>
          <p class="pv-kart-durum">Bu ünitede öğrendiklerinle metinsiz konuşacaksın.</p>
          <p class="pv-kart-not">Her hedef için kısa bir görev var. Konuşman telefonunda saklanır; sonra ilk günkü sesinle karşılaştırırsın.</p>
        </>}
      </div>
      <div class="pv-alt">
        <AnaEylem metin={canliVar ? (d.hedef > 0 ? "Sesli sınavı sürdür" : "Sesli sınava başla") : d.hedef > 0 ? "Kaldığın yerden sür" : "Konuşmaya başla"} test="sahne-basla"
          onClick={() => setD({ ...d, tur: "sahne", kip: canliVar ? "canli" : "kayit" })} />
        {canliVar && <IkincilDugme metin="Kendi başına konuş" simge="mik" test="sahne-kendi" onClick={() => setD({ ...d, tur: "sahne", kip: "kayit" })} />}
        <IkincilDugme metin="Şimdi atla" test="sahne-atla" onClick={() => { yaz({ hedef: d.hedef, atlandi: true }); setD({ tur: "yok" }); }} />
      </div>
    </section>
  );
  return <UniteSahnesi seviye={seviye} unite={unite} gorevler={d.gorevler} baslangic={d.hedef} kip={d.kip ?? "kayit"} api={api} kisi={{ address: profile.address }}
    onHedef={(h) => yaz({ hedef: h })}
    onBitti={() => { yaz({ hedef: d.gorevler.length - 1, bitti: true }); setD({ tur: "yok" }); }}
    onKapat={() => setD({ tur: "yok" })} />;
}

/* ---------- hedef satırı (Raute) ---------- */
function HedefRauteleri({ toplam, simdi, yildizlar }: { toplam: number; simdi: number; yildizlar: number[] }) {
  return <div class="pv-rauten" role="img" aria-label={`${toplam} hedefin ${simdi + 1}. hedefi`} data-test="sahne-hedefler">
    {Array.from({ length: toplam }, (_, i) => <i key={i} class={i === simdi ? "simdi" : (yildizlar[i] ?? 0) > 0 ? "dolu" : ""} />)}
  </div>;
}

/* ---------- sahne ---------- */
type Evre = "gorev" | "sonuc";
export function UniteSahnesi({ seviye, unite, gorevler, baslangic = 0, onHedef, onBitti, onKapat, kip: secim = "kayit", api, kisi = {} }: {
  seviye: string; unite: number; gorevler: RolGorevT[]; baslangic?: number;
  onHedef: (h: number) => void; onBitti: () => void; onKapat: () => void;
  /** K-19c: kartta seçilen kip; canlı kurulamazsa bugünkü kayıt kipi aynen çalışır */ kip?: SahneKip; api?: Api; kisi?: Kisi;
}) {
  const [h, setH] = useState(baslangic);
  const [evre, setEvre] = useState<Evre>("gorev");
  const [birikmis, setBirikmis] = useState("");
  const [ara, setAra] = useState("");
  const [konusMs, setKonusMs] = useState(0);
  const [kayitMs, setKayitMs] = useState(0);
  const [dinliyor, setDinliyor] = useState(false);
  const [izinYok, setIzinYok] = useState(false);
  const [deneme, setDeneme] = useState(0);
  const [yildizlar, setYildizlar] = useState<number[]>([]);
  const [kayitDurum, setKayitDurum] = useState<"yok" | "kaydedildi" | "sigmadi" | "depo-yok">("yok");
  // K-19c canlı kip: düşüş sahne boyunca kalır (sonraki hedefler kayıt kipinde); 8 dakika bütün sahnede sayılır
  const [dusus, setDusus] = useState<SahneDusus | null>(null);
  const toplamMs = useRef(0);
  const [kip, setKip] = useState<SahneKip>(() => sahneKipi({ secim, tasiyici: sinavTasiyiciVar(api), toplamMs: 0, dusus: null }));
  const [canliKip, setCanliKip] = useState<CanliKip | null>(null);
  const [satirlar, setSatirlar] = useState<Satir[]>([]);
  const satirRef = useRef(satirlar); satirRef.current = satirlar;
  const [duzeltme, setDuzeltme] = useState<{ bekliyor: boolean; liste: SahneDuzeltme[] } | null>(null);
  const [sonucKip, setSonucKip] = useState<SahneKip>("kayit");
  const g = gorevler[h]!;
  const canli = kip === "canli";
  const tanindi = kalipSay(g.beklenen_kalip_de, canli ? ogrenciMetni(satirlar) : `${birikmis} ${ara}`);
  const tani = tanindi.filter(Boolean).length;
  const enCok = canli ? Math.min(g.sure_sn * 1000, HEDEF_CANLI_MS) : g.sure_sn * 1000;

  // kayıt: mikrofon dinlemeye başlayınca MediaRecorder da başlar (varsa); dinleme bitince durur. Kayıt alınamazsa sahne kayıtsız sürer.
  const rec = useRef<{ r: MediaRecorder; s: MediaStream; parca: Blob[]; bas: number } | null>(null);
  const sonKayit = useRef<{ blob: Blob; ms: number; tip: string } | null>(null);
  const bekleyen = useRef<Promise<void> | null>(null);
  const saat = useRef<ReturnType<typeof setInterval> | null>(null);
  const basladi = useRef(0);
  const kayitBaslat = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(s);
      const o = { r, s, parca: [] as Blob[], bas: Date.now() };
      r.ondataavailable = (e) => { if (e.data?.size) o.parca.push(e.data); };
      bekleyen.current = new Promise<void>((ok) => {
        r.onstop = () => {
          s.getTracks().forEach((t) => t.stop());
          const blob = new Blob(o.parca, { type: r.mimeType || "audio/mp4" });
          // birden çok deneme tek kayıtta birleşir (hedefin bütün konuşması)
          const onceki = sonKayit.current;
          sonKayit.current = blob.size ? { blob: onceki ? new Blob([onceki.blob, blob], { type: blob.type }) : blob, ms: (onceki?.ms ?? 0) + (Date.now() - o.bas), tip: blob.type } : onceki;
          ok();
        };
      });
      rec.current = o; r.start();
    } catch { rec.current = null; }
  };
  const kayitDurdur = () => { const o = rec.current; rec.current = null; try { if (o && o.r.state !== "inactive") o.r.stop(); else o?.s.getTracks().forEach((t) => t.stop()); } catch { /* kapalı */ } };
  const saatDurdur = () => { if (saat.current) clearInterval(saat.current); saat.current = null; };
  useEffect(() => () => { saatDurdur(); kayitDurdur(); stopSpeaking(); }, []);

  /* ---------- K-19c canlı kip: hedef başına bir oturum; ekrandan çıkınca hemen kapanır ---------- */
  const sk = useRef<SesliKonusma | null>(null);
  const oturumBas = useRef(0);
  const bitiyor = useRef(false);
  const basili = useRef(false);
  const yeniTur = useRef({ learner: false, partner: false });
  const konusRef = useRef(0); konusRef.current = konusMs;
  const taniRef = useRef(tani);
  const canliKapat = () => {
    const t = sk.current; sk.current = null;
    if (oturumBas.current) { toplamMs.current += Date.now() - oturumBas.current; oturumBas.current = 0; }
    if (t) void t.bitir();
  };
  const dus = (neden: SahneDusus) => {
    // o ana kadar duyulan kalıplar kayıt kipinde de sayılır; hata penceresi yok, tek durum yazısı
    canliKapat(); saatDurdur(); setDinliyor(false);
    setBirikmis(ogrenciMetni(satirRef.current)); setAra(""); setDusus(neden); setKip("kayit"); setCanliKip(null); haptic("selection");
  };
  const canliBitirRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!canli || evre !== "gorev") return;
    if (toplamMs.current >= SAHNE_CANLI_MS) { dus("sure"); return; }
    let acik = true;
    bitiyor.current = false; yeniTur.current = { learner: false, partner: false };
    const o: CanliOlaylar = {
      kipDegisti: (k) => { if (!acik) return; setCanliKip(k); if (k === "bitti" && sk.current && !bitiyor.current) dus("kesildi"); },
      hata: (x) => { if (acik && !bitiyor.current) dus(x.tur); },
      karsiYazisi: (m) => { if (!acik) return; const y = yeniTur.current.partner; yeniTur.current.partner = false; setSatirlar((l) => canliYaz(l, "partner", m, y)); },
      ogrenciYazisi: (m) => { if (!acik) return; const y = yeniTur.current.learner; yeniTur.current.learner = false; setSatirlar((l) => canliYaz(l, "learner", m, y)); }
    };
    const t = sinavTasiyici(api, o);
    if (!t) { dus("baglanti_yok"); return; }
    sk.current = t; oturumBas.current = Date.now(); setCanliKip("baglaniyor");
    void t.baslat(sinavKarti(g, kisi.address));
    // 8 dakika bütün sahnede: dolunca bu hedef biter, sonrakiler kayıt kipinde
    const bekci = setInterval(() => { if (oturumBas.current && toplamMs.current + Date.now() - oturumBas.current >= SAHNE_CANLI_MS) canliBitirRef.current(); }, 1000);
    return () => { acik = false; clearInterval(bekci); if (sk.current === t) canliKapat(); };
  }, [canli, evre, h]);
  // yeni kalıp duyulunca küçük ödül (kayıt kipinde onText verir)
  useEffect(() => { if (canli && tani > taniRef.current) { efekt("dogru"); haptic("success"); } taniRef.current = tani; }, [tani]);
  const canliBas = () => {
    const t = sk.current; if (!t || bitiyor.current || (t.kip !== "hazir" && t.kip !== "karsi_konusuyor")) return;
    yeniTur.current.learner = true; t.basildi(); haptic("selection");
    basili.current = true; setDinliyor(true); basladi.current = Date.now(); setKayitMs(0); saatDurdur();
    saat.current = setInterval(() => {
      const ms = Date.now() - basladi.current; setKayitMs(ms);
      if (konusRef.current + ms >= enCok) canliBitirRef.current(); // hedef başına en çok 60 sn
    }, 250);
  };
  const canliBirak = () => {
    const t = sk.current;
    if (t?.kip === "dinliyor") { yeniTur.current.partner = true; t.birakildi(); }
    // taşıyıcı dinlemeyi kendisi bitirdiyse de ekrandaki sayaç durur (düğme "dinliyor"da kalmaz)
    if (!basili.current) return;
    basili.current = false;
    const ms = Date.now() - basladi.current; saatDurdur(); setDinliyor(false); setKayitMs(0); onSure(ms);
  };

  const onBasla = () => {
    setDinliyor(true); basladi.current = Date.now(); setKayitMs(0); saatDurdur();
    saat.current = setInterval(() => setKayitMs(Date.now() - basladi.current), 250);
    void kayitBaslat();
  };
  const onBitis = () => { setDinliyor(false); saatDurdur(); kayitDurdur(); };
  const onText = (t: string) => {
    const yeni = `${birikmis} ${t}`.trim();
    const once = kalipSay(g.beklenen_kalip_de, birikmis).filter(Boolean).length;
    const sonra = kalipSay(g.beklenen_kalip_de, yeni).filter(Boolean).length;
    setBirikmis(yeni); setAra(""); setDeneme((n) => n + 1);
    if (sonra > once) { efekt("dogru"); haptic("success"); }
  };
  const onSure = (ms: number) => { setKonusMs((x) => x + ms); void konusmaKaydet({ ms }); };

  const bastan = () => { setBirikmis(""); setAra(""); setDeneme(0); setKayitMs(0); sonKayit.current = null; if (canli) { setSatirlar([]); setKonusMs(0); taniRef.current = 0; } haptic("selection"); };
  const canliBitir = async () => {
    if (bitiyor.current) return;
    bitiyor.current = true;
    if (basili.current) { canliBirak(); await new Promise((r) => setTimeout(r, 600)); } // son sözün yazısı gelsin
    canliKapat(); saatDurdur(); setDinliyor(false);
    const dokum = satirRef.current;
    const y = yildiz(kalipSay(g.beklenen_kalip_de, ogrenciMetni(dokum)).filter(Boolean).length, g.beklenen_kalip_de.length);
    setYildizlar((l) => { const n = [...l]; n[h] = y; return n; });
    if (y >= 2) { efekt("dogru"); haptic("success"); }
    setKayitDurum("yok"); setSonucKip("canli"); setEvre("sonuc");
    // konuşma bitince tek rapor çağrısı; gelene kadar kartta tek satır, gelmezse kart görünmez
    if (!ogrenciMetni(dokum) || !api?.configured || !cevrimici()) { setDuzeltme(null); return; }
    setDuzeltme({ bekliyor: true, liste: [] });
    const liste = await Promise.race([sahneRaporu(api, g, dokum, kisi), new Promise<SahneDuzeltme[]>((r) => setTimeout(() => r([]), 15_000))]);
    setDuzeltme(liste.length ? { bekliyor: false, liste } : null);
  };
  canliBitirRef.current = () => void canliBitir();
  const bitir = async () => {
    if (canli) return canliBitir();
    setSonucKip("kayit"); setDuzeltme(null);
    saatDurdur(); kayitDurdur(); setDinliyor(false);
    if (bekleyen.current) await Promise.race([bekleyen.current, new Promise((r) => setTimeout(r, 1500))]);
    // izin yoksa tanıma çalışmadı: o anki kısa kayıt hedefin konuşması sayılmaz (ses günlüğüne yazılmaz)
    const y = yildiz(tani, g.beklenen_kalip_de.length);
    setYildizlar((l) => { const n = [...l]; n[h] = y; return n; });
    const k = izinYok ? null : sonKayit.current;
    if (k) {
      const kayit: SesKaydi = { id: `${sesHedefi(seviye, unite, h)}:${Date.now()}`, hedef: sesHedefi(seviye, unite, h), at: Date.now(), boyut: k.blob.size,
        seviye, unite, hedefNo: h, hedef_tr: g.hedef_tr, sure: k.ms, tip: k.tip, blob: k.blob };
      setKayitDurum(await sesKaydet(kayit));
    } else setKayitDurum("yok");
    if (y >= 2) { efekt("dogru"); haptic("success"); }
    setEvre("sonuc");
  };
  const sonraki = () => {
    stopSpeaking();
    if (h >= gorevler.length - 1) { onBitti(); return; }
    const n = h + 1;
    setH(n); onHedef(n); setEvre("gorev"); setBirikmis(""); setAra(""); setDeneme(0); setKonusMs(0); setKayitMs(0); setKayitDurum("yok"); sonKayit.current = null; yeniHedef();
  };
  const birDaha = () => { stopSpeaking(); setEvre("gorev"); setBirikmis(""); setAra(""); setDeneme(0); setKonusMs(0); setKayitMs(0); setKayitDurum("yok"); sonKayit.current = null; yeniHedef(); };
  function yeniHedef() {
    setSatirlar([]); setDuzeltme(null); setCanliKip(null); taniRef.current = 0;
    setKip(sahneKipi({ secim, tasiyici: sinavTasiyiciVar(api), toplamMs: toplamMs.current, dusus }));
  }

  const { baslik, maddeler } = gorevParcala(g.gorev_tr);
  const ust = (
    <header class="pv-ust">
      <button type="button" class="kit-kapat" aria-label="Ünite sonu konuşmasını kapat" data-test="sahne-kapat" onClick={onKapat}><Simge ad="kapat" boy={20} /></button>
      <HedefRauteleri toplam={gorevler.length} simdi={h} yildizlar={yildizlar} />
      <span class="pv-tur-cip" data-test="sahne-hedef">Hedef {h + 1} / {gorevler.length}</span>
    </header>
  );

  if (evre === "sonuc") return <SahneSonucu seviye={seviye} unite={unite} h={h} g={g} tani={tani} konusMs={konusMs} kayitDurum={kayitDurum} kip={sonucKip} duzeltme={duzeltme}
    ust={ust} son={h >= gorevler.length - 1} onSonraki={sonraki} onBirDaha={birDaha} />;

  return (
    <div class="ds pv pv-sh pv-katman" data-test="sahne" data-hedef={h} data-tani={tani} data-dinliyor={dinliyor ? "1" : "0"} data-kip={kip} data-dusus={dusus ?? ""}>
      {ust}
      {canli ? <SinavGorevlisi satirlar={satirlar} konusuyor={canliKip === "karsi_konusuyor"} />
        : dusus ? <p class="pv-tutmadi" role="status" data-test="sahne-kip">{DUSUS_YAZISI[dusus]}</p>
        : <p class="pv-sh-ust pv-sh-simdi"><i class="kit-raute" aria-hidden="true" />Şimdi sen</p>}
      <section class="pv-sh-gorev" data-test="sahne-gorev">
        <h2 class="pv-sh-baslik" lang="tr">{baslik}</h2>
        {maddeler.length > 0 && <ul class="pv-sh-maddeler">{maddeler.map((m) => <li key={m}>{m}</li>)}</ul>}
      </section>
      <main class="pv-govde pv-sh-govde">
        {!canli && <div class={`pv-sh-halka${dinliyor ? " kayitta" : ""}`} data-test="sahne-sure">
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="pv-sh-iz" cx="60" cy="60" r="54" />
            <circle class="pv-sh-dolu" cx="60" cy="60" r="54" pathLength="100" style={{ strokeDasharray: `${Math.min(100, (100 * (dinliyor ? kayitMs : 0)) / enCok)} 100` }} /></svg>
          <div class="pv-sh-sure"><b>{dinliyor && <i class="pv-sh-nokta" aria-hidden="true" />}{dakika(dinliyor ? kayitMs : 0)}</b><span>en çok {dakika(enCok)}</span></div>
        </div>}
        <div class="pv-mik">
          {canli ? <CanliMikrofon kip={canliKip ?? "baglaniyor"} ad={SINAV_GOREVLISI.ad} onBas={canliBas} onBirak={canliBirak} />
            : izinYok ? <p class="pv-tutmadi" role="status" data-test="sahne-izin-yok">Mikrofon kapalı. Sesli söyle, sonra "Bitir" ile örneğe bak.</p>
            : <TaniMikrofonu key={`${h}:${deneme}`} sure={enCok} onText={onText} onSure={onSure} onBasla={onBasla} onBitis={onBitis} onAra={setAra}
                onIzinYok={() => { setIzinYok(true); onBitis(); }}
                izinYazisi="Söylediklerini yazıya çevirip kalıpları saymak için mikrofonu kullanacağız. Konuşman yalnız bu telefonda saklanır; ilerleme yedeğine girmez."
                yazilar={{ hazir: deneme ? "Devam et" : "Konuşmaya başla", dinliyor: "Dinliyorum… bitince dokun" }} />}
        </div>
        <section class="pv-sh-duyduk" data-test="sahne-duyduklarim" aria-label="Duyduklarım">
          <p class="pv-sh-ust">Duyduklarım · {tani} / {g.beklenen_kalip_de.length}
            {/* canlı kipte büyük halka yok (yer görevlinin sorusuna); süre burada tek satır */}
            {canli && <span data-test="sahne-sure"> · {dakika(konusMs + (dinliyor ? kayitMs : 0))} / {dakika(enCok)}</span>}</p>
          <ul>
            {g.beklenen_kalip_de.map((k, i) => tanindi[i]
              ? <li key={k} class="tamam" data-test="sahne-kalip" data-tanindi="1"><Simge ad="tik" boy={18} /><span lang="de">{k} …</span></li>
              : <li key={k} data-test="sahne-kalip" data-tanindi="0" aria-label={`${i + 1}. kalıp henüz duyulmadı`}><span class="pv-sh-bos" aria-hidden="true" /></li>)}
          </ul>
        </section>
      </main>
      <div class="pv-alt pv-sh-alt">
        <IkincilDugme metin="Baştan" simge="yenile" test="sahne-bastan" onClick={bastan} />
        <AnaEylem metin="Bitir" test="sahne-bitir" onClick={() => void bitir()} />
      </div>
    </div>
  );
}

/* ---------- K-19c: sınav görevlisi (yüz, ad, son sorusu Almanca) ve düşüş yazısı ---------- */
const DUSUS_YAZISI: Record<SahneDusus, string> = {
  izin_yok: "Mikrofon izni yok; kendi başına konuşmayla sürüyoruz.",
  baglanti_yok: "Canlı ses açılamadı; kendi başına konuşmayla sürüyoruz.",
  sunucu: "Canlı ses açılamadı; kendi başına konuşmayla sürüyoruz.",
  ilk_ses_gelmedi: "Canlı ses gecikti; kendi başına konuşmayla sürüyoruz.",
  pay_doldu: "Bugünkü canlı konuşma payın doldu; kendi başına konuşmayla sürüyoruz.",
  kesildi: "Bağlantı koptu; kendi başına konuşmayla sürüyoruz.",
  sure: "Sesli sınavın sekiz dakikası doldu; kendi başına konuşmayla sürüyoruz."
};
function SinavGorevlisi({ satirlar, konusuyor }: { satirlar: readonly Satir[]; konusuyor: boolean }) {
  const soru = [...satirlar].reverse().find((x) => x.r === "partner")?.de;
  return <section class="kit-partner-kart pv-sh-gorevli" data-test="sahne-gorevli" aria-live="polite">
    <p class="kit-partner-etiket"><Yuz kim={SINAV_GOREVLISI.kim} ad={SINAV_GOREVLISI.ad} boy={44} konusuyor={konusuyor} />{SINAV_GOREVLISI.ad}</p>
    {soru ? <span data-test="sahne-soru"><AlmancaMetin metin={soru} baglam="liste" /></span> : <p class="kit-partner-tr">Görevli birazdan soruyu soracak.</p>}
  </section>;
}

/* ---------- sonuç ve Sesim (hedef 20) ---------- */
function SahneSonucu({ seviye, unite, h, g, tani, konusMs, kayitDurum, kip, duzeltme, ust, son, onSonraki, onBirDaha }: {
  seviye: string; unite: number; h: number; g: RolGorevT; tani: number; konusMs: number; kayitDurum: "yok" | "kaydedildi" | "sigmadi" | "depo-yok";
  /** K-19c: canlı kipte "Sesin" kartının yerinde "Şöyle de denir" (canlı konuşma kaydedilmez) */ kip: SahneKip; duzeltme: { bekliyor: boolean; liste: SahneDuzeltme[] } | null;
  ust: ComponentChildren; son: boolean; onSonraki: () => void; onBirDaha: () => void;
}) {
  const n = g.beklenen_kalip_de.length;
  const y = yildiz(tani, n);
  const ornekler = ornekCumleleri(g.ornek_de);
  return (
    <div class="ds pv pv-ss pv-katman" data-test="sahne-sonuc" data-yildiz={y} data-kayit={kayitDurum} data-kip={kip}>
      {ust}
      <section class="pv-ss-bas">
        <Brezi poz={y >= 2 ? "sevinen" : "cesaretVeren"} boy={88} />
        <div>
          <p class="pv-ss-baslik" data-test="sahne-sonuc-baslik">{tani === n ? "Kalıpların hepsini söyledin!" : tani > 0 ? `${n} kalıbın ${tani} tanesini söyledin.` : "Bu sefer kalıpları duyamadım."}</p>
          <div class="pv-ss-yildiz" role="img" aria-label={`Üç yıldızdan ${y}`} data-test="sahne-yildiz">{[0, 1, 2].map((i) => <i key={i} class={`kit-raute${i < y ? "" : " bos"}`} />)}<span>{n} kalıbın {tani} tanesi</span></div>
        </div>
      </section>
      <main class="pv-govde">
        {kip === "canli" ? duzeltme && <SoyleDeDenir duzeltmeler={duzeltme.liste} bekliyor={duzeltme.bekliyor} />
          : <SesinKarti hedef={sesHedefi(seviye, unite, h)} durum={kayitDurum} />}
        <section class="pv-ss-ornek" data-test="sahne-ornek">
          <p class="pv-sh-ust">Şöyle denebilir</p>
          {ornekler.map((c) => <button type="button" key={c} class="pv-ss-cumle" data-test="sahne-ornek-cumle" onClick={() => void speak(c, "de", "slow", false)}>
            <span lang="de">{c}</span><Simge ad="hoparlor" boy={20} /></button>)}
        </section>
        <div class="pv-ss-sayilar">
          <SayiKutusu deger={sureMetni(konusMs)} etiket="konuştun" renk="himmel" />
          <SayiKutusu deger={`${tani}/${n}`} etiket="kalıp" renk="wiese" />
          <SayiKutusu deger={y} etiket="yıldız" renk="altin" />
        </div>
      </main>
      <div class="pv-alt">
        <AnaEylem metin={son ? "Kutlamaya geç" : "Sıradaki hedef"} test="sahne-sonraki" onClick={onSonraki} />
        <IkincilDugme metin="Bir daha söyle" simge="yenile" test="sahne-bir-daha" onClick={onBirDaha} />
      </div>
    </div>
  );
}

/** "Sesin" kartı: bu hedefin ilk ve son kaydı art arda (süre ve dalga yan yana). Kayıt yoksa nedeni tek satırla. */
export function SesinKarti({ hedef, durum }: { hedef: string; durum?: "yok" | "kaydedildi" | "sigmadi" | "depo-yok" }) {
  const [k, setK] = useState<{ ilk: SesKaydi | null; son: SesKaydi | null } | null>(null);
  const [calan, setCalan] = useState<"ilk" | "son" | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  useEffect(() => { let c = true; void hedefKayitlari(hedef).then((x) => { if (c) setK(x); }); return () => { c = false; dur(); }; }, [hedef, durum]);
  function dur() { audio.current?.pause(); audio.current = null; if (url.current) URL.revokeObjectURL(url.current); url.current = null; setCalan(null); }
  function cal(hangi: "ilk" | "son", sonra?: () => void) {
    dur();
    const r = k?.[hangi]; if (!r) return;
    url.current = URL.createObjectURL(r.blob);
    const a = new Audio(url.current); audio.current = a; setCalan(hangi);
    a.onended = () => { setCalan(null); sonra?.(); };
    void a.play().catch(() => setCalan(null));
  }
  if (!k) return null;
  if (!k.son) {
    const neden = durum === "sigmadi" ? "Telefonda yer kalmadığı için bu konuşma saklanmadı." : "Bu cihazda konuşman kaydedilemedi; sayım yine de yapıldı.";
    return <p class="pv-ss-not" data-test="sesin-yok">{neden}</p>;
  }
  const ayni = k.ilk?.id === k.son.id;
  const satir = (hangi: "ilk" | "son", r: SesKaydi, ad: string) => (
    <button type="button" class={`pv-ss-kayit${calan === hangi ? " caliyor" : ""}`} data-test={`sesin-${hangi}`} onClick={() => (calan === hangi ? dur() : cal(hangi))}>
      <Simge ad={calan === hangi ? "dur" : "oynat"} boy={20} />
      <span class="pv-ss-kayit-ad">{ad}</span>
      <span class="pv-ss-dalga" aria-hidden="true">{dalga(r.id, 18).map((v, i) => <i key={i} style={{ height: `${Math.round(v * 0.8)}px` }} />)}</span>
      <b>{dakika(r.sure)}</b>
    </button>
  );
  const tarih = (t: number) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  return (
    <section class="pv-ss-sesin" data-test="sesin">
      <p class="pv-sh-ust">Sesin</p>
      {!ayni && k.ilk && satir("ilk", k.ilk, `İlk gün · ${tarih(k.ilk.at)}`)}
      {satir("son", k.son, ayni ? "Bugün · ilk kaydın" : "Bugün")}
      {!ayni && <IkincilDugme metin="Art arda dinle" simge="hoparlor" test="sesin-art-arda" onClick={() => cal("ilk", () => cal("son"))} />}
    </section>
  );
}
