/**
 * K-19b "Rol al" provası (hedef 18, `Prova.dc.html`): gün sonunda, bölüm sonu ekranından önce. Beş tur, her turda destek azalır:
 * 1 Dinle (kayıt, metin kapalı) · 2 Birlikte söyle · 3 Rol al (karşı rolü uygulama söyler) · 4 Rol değiş (yalnız ilk iki kelime) ·
 * 5 Metinsiz (yalnız Türkçe ipucu). Tanıma öğrenciyi cezalandırmaz: %70 kelime yeter; tutmazsa bir kez daha; ikinci denemeden
 * sonra, tanıma boşsa ya da izin yoksa öğrenci örneği dinleyip kendi karar verir. Hiçbir satır kilitlemez; "Atla" her zaman var.
 * Kahraman öğrencinin parlak balonundaki satırdır; ekran kitin parçalarından kurulur, yerleşim `prova.css` (önek `pv-`).
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { speak, speakDizi, stopSpeaking } from "../../../services/speech.ts";
import { efekt } from "../../../services/efekt.ts";
import { haptic } from "../../../services/haptics.ts";
import { Brezi } from "../../tasarim/brezi.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { AnaEylem, Balon, IkincilDugme, SesKahramani, TaniMikrofonu, Yuz } from "../kit/index.ts";
import {
  TUR_BILGI, UZUN_SATIR, denemeKarari, kisiselBul, komsuKisalt, ogrenciRolu, parcaGorunumu, siraGorunumu, turSiralari, type GunSahnesi, type Gorunum, type KisiBilgi, type Sira, type Tur
} from "../../../core/rolProva.ts";
import type { ProvaKonum } from "./veri.ts";
import "./prova.css";

const E2E = import.meta.env.MODE === "e2e";

/* ---------- gün sonundaki tek kart ---------- */
export function ProvaKarti({ gs, onBasla, onAtla }: { gs: GunSahnesi; onBasla: () => void; onAtla: () => void }) {
  const dk = Math.max(1, Math.round(gs.sahne.sure_sn / 60));
  return (
    <section class="ds pv pv-kart-ekran" data-test="prova-karti">
      <div class="pv-kart">
        <p class="pv-kart-ust">Bugünün sahnesi · {dk} dk</p>
        <div class="pv-yuzler" aria-hidden="true"><Yuz kim={gs.sahne.roller[0]} rol="karsi" boy={64} /><Yuz kim={gs.sahne.roller[1]} rol="partner" boy={64} /></div>
        <p class="pv-kart-durum">{gs.sahne.durum_tr}</p>
        <p class="pv-kart-not">{gs.kendiBilgisi ? "Bugün kendi bilgilerinle konuşacaksın: dinle, birlikte söyle, sonra rolü al." : "Önce dinleyeceğiz, sonra birlikte söyleyeceğiz, en sonda metinsiz konuşacaksın."}</p>
      </div>
      <div class="pv-alt">
        <AnaEylem metin="Sahneye başla" test="prova-basla" onClick={onBasla} />
        <IkincilDugme metin="Bugün atla" test="prova-atla" onClick={onAtla} />
      </div>
    </section>
  );
}

/* ---------- beş tur ---------- */
type Hal = "dinle" | "karsi" | "sira" | "tanindi" | "tutmadi" | "kendin" | "tur-sonu";
const RAUTE = [1, 2, 3, 4, 5] as const;

function TurRauteleri({ tur, bitti }: { tur: Tur; bitti: boolean }) {
  return (
    <div class="pv-rauten" role="img" aria-label={`Beş turun ${tur}. turu`} data-test="prova-turlar">
      {RAUTE.map((t) => <i key={t} class={t < tur || (t === tur && bitti) ? "dolu" : t === tur ? "simdi" : ""} />)}
    </div>
  );
}

/** Öğrencinin balonundaki satır: tam, baş (ilk iki kelime + çizgiler) ya da yalnız Türkçe ipucu */
function OgrenciSatiri({ g, acik, de }: { g: Gorunum; acik: boolean; de: string }) {
  if (acik || g.tur === "tam") return <p class="pv-de" lang="de" data-test="prova-satir-de">{acik ? de : (g as { de: string }).de}</p>;
  if (g.tur === "bas") return (
    <p class="pv-de" lang="de" data-test="prova-satir-bas">{g.de}{g.kalan.map((n, i) => <span key={i} class="pv-cizgi" style={{ width: `${Math.min(80, 8 + n * 7)}px` }} aria-hidden="true" />)}</p>
  );
  if (g.tur === "ipucu") return <p class="pv-ipucu-buyuk" data-test="prova-satir-ipucu">{g.ipucu}</p>;
  return null;
}

export interface ProvaSonuc { satir: number; metinsiz: number; ms: number }

export function RolProva({ gs, bilgi, sesSrc, baslangic, onKonum, onSure, onBitti, onKapat, bugunSatir = 0 }: {
  gs: GunSahnesi; bilgi: KisiBilgi; /** kitabın kaydı (yoksa cihaz sesi satır satır okur) */ sesSrc: string | null;
  baslangic: ProvaKonum | null; onKonum: (k: ProvaKonum) => void; onSure: (ms: number) => void;
  onBitti: (k: ProvaKonum) => void; onKapat: () => void; /** bugün daha önce söylenen satır (sayaç) */ bugunSatir?: number;
}) {
  const s = gs.sahne;
  const [tur, setTur] = useState<Tur>(baslangic && !baslangic.bitti ? baslangic.tur : 1);
  const [sira, setSira] = useState(baslangic && !baslangic.bitti ? baslangic.sira : 0);
  const [hal, setHal] = useState<Hal>("dinle");
  const [deneme, setDeneme] = useState(0);
  const [duyulan, setDuyulan] = useState<string | null>(null);
  const [izinYok, setIzinYok] = useState(false);
  const [metniGor, setMetniGor] = useState(false);
  const [satir, setSatir] = useState(baslangic?.satir ?? 0);
  const [metinsiz, setMetinsiz] = useState(baslangic?.metinsiz ?? 0);
  const [oynuyor, setOynuyor] = useState(false);
  const siralar = useMemo(() => turSiralari(s, tur, gs.kendiBilgisi, bilgi), [s, tur, gs.kendiBilgisi, bilgi]);
  const q: Sira | undefined = siralar[sira];
  const audio = useRef<HTMLAudioElement | null>(null);
  const canli = useRef(true);
  const konum = (ek: Partial<ProvaKonum> = {}): ProvaKonum => ({ tur, sira, satir, metinsiz, ...ek });

  useEffect(() => () => { canli.current = false; stopSpeaking(); audio.current?.pause(); }, []);
  // her sıranın girişi: 1. tur dinleme; karşı rolün satırını uygulama söyler ve sıra kendiliğinden geçer; 2. turda satır önce okunur
  useEffect(() => {
    setDeneme(0); setDuyulan(null); setMetniGor(false);
    if (tur === 1) { setHal("dinle"); return; }
    if (!q) { setHal("tur-sonu"); return; }
    if (q.kim === "karsi") {
      setHal("karsi");
      let iptal = false;
      void speak(q.de, "de", "normal", false, s.satirlar[q.satir]?.kim).catch(() => { /* ses yoksa metin yeter */ }).then(() => {
        if (!iptal && canli.current) setTimeout(() => { if (!iptal && canli.current) ilerle(); }, 350);
      });
      return () => { iptal = true; };
    }
    setHal(izinYok ? "kendin" : "sira");
    if (tur === 2) void speak(q.de, "de", "normal", false, s.satirlar[q.satir]?.kim).catch(() => { /* yok */ });
    return undefined;
  }, [tur, sira]);

  function ilerle(sayildi = false, metinsizSay = false) {
    const ns = satir + (sayildi ? 1 : 0), nm = metinsiz + (metinsizSay ? 1 : 0);
    setSatir(ns); setMetinsiz(nm);
    const sonraki = sira + 1;
    if (sonraki >= siralar.length) { setSira(sonraki); setHal("tur-sonu"); onKonum({ tur, sira: sonraki, satir: ns, metinsiz: nm }); efekt("dogru"); haptic("success"); return; }
    setHal(girisHali(siralar[sonraki])); setSira(sonraki); onKonum({ tur, sira: sonraki, satir: ns, metinsiz: nm });
  }
  /** sıranın giriş hâli (sıra değişirken aynı çizimde; eski hâl yeni sıranın düğmeleriyle karışmasın) */
  function girisHali(x: Sira | undefined): Hal { return !x ? "tur-sonu" : x.kim === "karsi" ? "karsi" : izinYok ? "kendin" : "sira"; }
  function sonrakiTur() {
    if (tur === 5) { onBitti(konum({ bitti: true })); return; }
    const t = (tur + 1) as Tur;
    // yeni turun ilk hâli aynı çizimde (ara çizimde eski turun "bitti" ekranı görünmesin)
    setHal(t === 1 ? "dinle" : girisHali(turSiralari(s, t, gs.kendiBilgisi, bilgi)[0]));
    setTur(t); setSira(0); onKonum(konum({ tur: t, sira: 0 }));
  }
  function cevap(t: string | null) {
    if (!q) return;
    const n = deneme + 1;
    setDeneme(n); setDuyulan(t);
    const k = denemeKarari(n, t, q.de, s.roller);
    if (k === "gecti") {
      setHal("tanindi"); efekt("dogru"); haptic("success");
      setTimeout(() => { if (canli.current) ilerle(true, tur === 5 && !metniGor); }, 900);
    } else if (k === "bir_daha") { setHal("tutmadi"); haptic("selection"); }
    else setHal("kendin");
  }
  function dinleHepsi() {
    if (oynuyor) { audio.current?.pause(); stopSpeaking(); setOynuyor(false); return; }
    setOynuyor(true);
    const bitti = () => { if (canli.current) setOynuyor(false); };
    if (sesSrc) {
      const a = audio.current ?? new Audio(sesSrc);
      audio.current = a; a.currentTime = 0; a.onended = bitti;
      void a.play().catch(() => { void speakDizi(s.satirlar.map((x) => ({ de: x.de, kim: x.kim }))).finally(bitti); });
    } else void speakDizi(s.satirlar.map((x) => ({ de: x.de, kim: x.kim }))).finally(bitti);
  }

  const bilgiTur = TUR_BILGI[tur];
  const ogrRol = tur >= 3 ? ogrenciRolu(s, tur) : null;
  const sayac = bugunSatir + satir;
  /* K-93: uzun satır parça parça söylenir; komşu balonlar satır değişince değişir: önceki balon bir önceki SATIRI, sıradaki bir
     sonraki SATIRI bütün olarak gösterir (aynı satırın parçalarını değil; o anki satırı asla) */
  const satirSiralari = (i: number) => siralar.filter((x) => x.satir === i);
  const tamSatir = (i: number): Sira | undefined => {
    const p = satirSiralari(i);
    return p.length ? { ...p[0]!, parca: 0, parcalar: 1, de: p.map((x) => x.de).join(" ") } : undefined;
  };
  const onceki = q && q.satir > 0 ? tamSatir(q.satir - 1) : undefined;
  const sonraki = q ? tamSatir(q.satir + 1) : undefined;
  const parcaG = q && q.parcalar > 1 ? parcaGorunumu(tamSatir(q.satir)!.de, q.parca) : null;
  const gorunum = (x: Sira) => siraGorunumu(s, x, tur);
  const kisaBalon = (x: Sira, cls: "kucuk" | "siradaki") => {
    const g = gorunum(x);
    const ben = x.kim !== "karsi";
    const de = g.tur === "tam" ? komsuKisalt(g.de, cls === "kucuk" ? "son" : "bas") : g.tur === "bas" ? `${g.de} …` : undefined;
    return (
      <div class={`pv-balon-sar ${cls}`} data-test={cls === "kucuk" ? "prova-onceki" : "prova-siradaki"}>
        {de ? <Balon kimin={ben ? "ogrenci" : "karsi"} kim={s.satirlar[x.satir]?.kim} ad={s.satirlar[x.satir]?.kim} de={de} kucuk hal={cls === "siradaki" ? "siradaki" : "normal"} test="prova-balon" />
          : <Balon kimin={ben ? "ogrenci" : "karsi"} kim={s.satirlar[x.satir]?.kim} ad={s.satirlar[x.satir]?.kim} kucuk hal={cls === "siradaki" ? "siradaki" : "normal"} test="prova-balon"><span class="pv-ipucu" lang="tr">{g.tur === "ipucu" ? g.ipucu : ""}</span></Balon>}
      </div>
    );
  };

  return (
    <div class="ds pv" data-test="prova" data-tur={tur} data-hal={hal} data-sira={sira} data-deneme={deneme}>
      {E2E && q && <span hidden data-test="e2e-prova-hedef" data-de={q.de} data-kim={q.kim} data-parca={q.parca} data-parcalar={q.parcalar} />}
      <header class="pv-ust">
        <button type="button" class="kit-kapat" aria-label="Provayı kapat" data-test="prova-kapat" onClick={onKapat}><Simge ad="kapat" boy={20} /></button>
        <TurRauteleri tur={tur} bitti={hal === "tur-sonu"} />
        <span class="pv-tur-cip" data-test="prova-tur">Tur {tur} / 5</span>
      </header>
      <section class="pv-sahne" data-test="prova-sahne">
        <div class="pv-sahne-yuzler" aria-hidden="true"><Yuz kim={s.roller[0]} rol={ogrRol === s.roller[0] ? "ogrenci" : "karsi"} boy={44} /><Yuz kim={s.roller[1]} rol={ogrRol === s.roller[1] ? "ogrenci" : "partner"} boy={44} /></div>
        <div class="pv-sahne-yazi"><b>{bilgiTur.ad}</b><span>{ogrRol ? `Sen ${ogrRol} rolündesin.` : tur === 1 ? `${s.roller[0]} ile ${s.roller[1]}` : s.durum_tr}</span></div>
        <button type="button" class="pv-dinle" aria-label={oynuyor ? "Durdur" : "Bütün konuşmayı dinle"} data-test="prova-dinle-hepsi" onClick={dinleHepsi}><Simge ad={oynuyor ? "dur" : "hoparlor"} boy={22} /></button>
      </section>
      <p class="pv-yonerge" data-test="prova-yonerge">{bilgiTur.yonerge}</p>

      {hal === "dinle" && <main class="pv-govde pv-dinle-govde">
        <p class="pv-durum">{s.durum_tr}</p>
        <SesKahramani tohum={s.id} oynuyor={oynuyor} onCal={dinleHepsi} />
        <div class="pv-alt"><AnaEylem metin="Dinledim, devam" test="prova-devam" onClick={() => { audio.current?.pause(); stopSpeaking(); setOynuyor(false); sonrakiTur(); }} /></div>
      </main>}

      {hal !== "dinle" && hal !== "tur-sonu" && q && <main class="pv-govde">
        <div class="pv-konusma">
          {onceki && kisaBalon(onceki, "kucuk")}
          {q.kim === "karsi" ? (() => {
            const g = gorunum(q);
            // K-93: karşı tarafın 15 kelimeden uzun satırı 20 px ile, balon ekranın yarısını geçmez (prova.css `.pv-karsi-uzun`)
            const uzun = g.tur === "tam" && g.de.trim().split(/\s+/).length > UZUN_SATIR;
            return g.tur === "tam" ? <div class={uzun ? "pv-karsi-uzun" : undefined} data-test={uzun ? "prova-karsi-uzun" : undefined}><Balon kimin="karsi" kim={s.satirlar[q.satir]?.kim} ad={s.satirlar[q.satir]?.kim} de={g.de} hal="aktif" test="prova-karsi" /></div>
              : <Balon kimin="karsi" kim={s.satirlar[q.satir]?.kim} ad={s.satirlar[q.satir]?.kim} hal="aktif" test="prova-karsi"><span class="pv-ipucu" lang="tr">{g.tur === "ipucu" ? g.ipucu : ""}</span></Balon>;
          })() : (
            <div class={`pv-ben ${hal}`} data-test="prova-ben" data-durum={hal}>
              <div class="pv-ben-balon">
                {parcaG?.soylenen && (metniGor || gorunum(q).tur === "tam") && <p class="pv-soylenen" lang="de" data-test="prova-soylenen">{parcaG.soylenen}</p>}
                <OgrenciSatiri g={gorunum(q)} acik={metniGor} de={q.de} />
                {tur >= 4 && !metniGor && gorunum(q).tur !== "ipucu" && <p class="pv-ipucu">{(q.kisisel ? kisiselBul(s, q.satir)?.ipucu_tr : null) ?? s.satirlar[q.satir]!.ipucu_tr}</p>}
                {q.parcalar > 1 && <p class="pv-parca">{q.parca + 1}. cümle / {q.parcalar}</p>}
              </div>
              <Yuz rol="ogrenci" boy={44} />
            </div>
          )}
          {sonraki && kisaBalon(sonraki, "siradaki")}
        </div>
        <div class="pv-bos" />
        <p class="pv-sayac" data-test="prova-sayac">Bugün {sayac} satır söyledin</p>
        {q.kim !== "karsi" && <div class="pv-alt pv-mik-sira">
          {tur >= 4 ? <button type="button" class="pv-yan" data-test="prova-metni-gor" aria-pressed={metniGor} onClick={() => setMetniGor(!metniGor)}><Simge ad="kitap" boy={20} />Metni gör</button> : <span class="pv-yan bos" />}
          <div class="pv-mik">
            {hal === "tanindi" ? <div class="pv-tik" data-test="prova-tanindi" role="status"><Simge ad="tik" boy={44} /><span><i class="kit-raute" aria-hidden="true" />+10</span></div>
              : hal === "kendin" ? <div class="pv-kendin" data-test="prova-kendin" role="status">
                  <p>{izinYok ? "Mikrofon kapalı. Sesli söyle, örneği dinle ve kendin karar ver." : "Duyduğumu ve örneği karşılaştır, kendin karar ver."}</p>
                  {duyulan && <p class="pv-duyulan" lang="de" data-test="prova-duyulan">{duyulan}</p>}
                  <div class="pv-kendin-dugmeler">
                    <IkincilDugme metin="Örneği dinle" simge="hoparlor" test="prova-ornek" onClick={() => void speak(q.de, "de", "slow", false, s.satirlar[q.satir]?.kim)} />
                    <IkincilDugme metin="Bir daha" simge="yenile" test="prova-bir-daha" onClick={() => { setDeneme(0); setDuyulan(null); setHal(izinYok ? "kendin" : "sira"); }} />
                    <AnaEylem metin="Oldu" test="prova-oldu" onClick={() => ilerle(true, tur === 5 && !metniGor)} />
                  </div>
                </div>
              : <>
                  {hal === "tutmadi" && <p class="pv-tutmadi" data-test="prova-tutmadi" role="status">Tam duyamadım. Bir kez daha söyle.</p>}
                  <TaniMikrofonu key={`${tur}:${sira}:${deneme}`} onText={cevap} onSure={onSure} onIzinYok={() => { setIzinYok(true); setHal("kendin"); }}
                    yazilar={{ hazir: tur === 2 ? "Birlikte söyle" : "Sıra sende", dinliyor: "Dinliyorum… bitince dokun" }} />
                </>}
          </div>
          <button type="button" class="pv-yan" data-test="prova-atla-satir" onClick={() => ilerle(false)}><Simge ad="ileri" boy={20} />Atla</button>
        </div>}
      </main>}

      {hal === "tur-sonu" && <main class="pv-govde pv-tur-sonu" data-test="prova-tur-sonu">
        <Brezi poz={tur === 5 ? "sevinen" : "cesaretVeren"} boy={tur === 5 ? 120 : 72} />
        <p class="pv-tur-baslik">{tur === 5 ? "Sahneyi metinsiz konuştun!" : `${bilgiTur.ad} bitti.`}</p>
        <p class="pv-sayac buyuk">Bugün {sayac} satır söyledin</p>
        <div class="pv-alt"><AnaEylem metin={tur === 5 ? "Bitir" : `Sıradaki tur: ${TUR_BILGI[(tur + 1) as Tur].ad}`} test="prova-sonraki-tur" onClick={sonrakiTur} /></div>
      </main>}
    </div>
  );
}
