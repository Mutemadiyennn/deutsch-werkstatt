/**
 * K-14c Ayarlar (hedef 14; kitap yolu açıkken `#/ben/ayarlar`). Üç öbek: Çalışma (günlük hedef, hatırlatma) · Ses ve konuşma (hız,
 * partnerin sesi, bugünkü yapay zekâ payı) · Görünüm ve veri (tema, yönerge dili, indirilen dersler, ilerleme yedeği). Ad, hitap, raf, hesap ve öbür
 * eski ayarlar "Hesap ve diğer ayarlar"da (`#/ben/ayarlar/diger`); eski ayrıntılı seans planı kitap yolunda görünmez (silinmedi).
 * Her seçim hemen kaydedilir ve etkisi aynı anda görünür (tema, Bugün halkası, ses hızı); kayıt sıradadır (art arda iki seçim
 * birbirini silmez).
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { Profile } from "@dw/shared";
import { useApp } from "../state.ts";
import { aiState } from "../services/ai.ts";
import { haptic } from "../services/haptics.ts";
import { HATIRLATMA_SAATLERI, hatirlatmaAyar, hatirlatmaKaydet, hatirlatmaVar, type HatirlatmaAyar } from "../services/hatirlatma.ts";
import { kalanYuzde, payDegisti } from "../services/yzPay.ts";
import { sonYedek, yedekDisaAktar } from "../services/kitapYol.ts";
import { cihazSesleri, speak } from "../services/speech.ts";
import { boyutYazi, enYakinHedef, HEDEF_SECENEK, hedefYaz, kullanilanYer, PARTNER_SES_AD, partnerAtamasi, partnerSesi, partnerSesiYaz, payGorunumu, yedekCumlesi, type PartnerSes } from "../services/ayarlar.ts";
import { Anahtar, AyarBasligi, AyarGrubu, AyarSatiri, Bolumlu, PayCubugu } from "../ui/kitap/kit/index.ts";
import "../ui/kitap/kit/kit.css";
import { YONERGE_AYARLARI, type YonergeAyar } from "../core/yonergeDili.ts";
import { yonergeAyariYaz } from "../services/yonergeDili.ts";
import { useYonergeAyari } from "../ui/kitap/AdimYonergesi.tsx";

const HEDEFLER = HEDEF_SECENEK.map((d) => ({ deger: d, ad: String(d) }));
const HIZLAR = [{ deger: "slow", ad: "Yavaş" }, { deger: "normal", ad: "Normal" }] as const;
const TEMALAR = [{ deger: "light", ad: "Açık" }, { deger: "dark", ad: "Koyu" }, { deger: "auto", ad: "Otomatik" }] as const;
const SESLER = (["kadin", "erkek"] as const).map((c) => ({ deger: c, ad: PARTNER_SES_AD[c] }));
const ORNEK_PARTNER = "Guten Tag! Was darf es sein?";
const YONERGE_ALT: Record<YonergeAyar, string> = {
  kademeli: "Kitabın Almanca yönergesi önde; ilk derslerde Türkçesi altında.",
  turkce: "Yönergeler Türkçe; Almancası başlığa dokununca.",
  almanca: "Yönergeler hep Almanca; Türkçesi başlığa dokununca."
};

export function AyarlarEkrani() {
  const { profile, setProfile, api, sonuc } = useApp();
  // kayıtlar sıraya girer; her biri bir öncekinin sonucunun üstüne yazılır (ProfileView ile aynı kural)
  const son = useRef<Profile>(profile);
  const sira = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => { son.current = profile; }, [profile]);
  const kaydet = (f: (p: Profile) => Profile) => {
    haptic("selection");
    const is = sira.current.then(async () => {
      const n = f(son.current);
      try { await setProfile(n); son.current = n; } catch { sonuc("Kaydedilemedi. Yeniden dene.", { hata: true }); }
    });
    sira.current = is.catch(() => {});
    return is;
  };

  const [hat, setHat] = useState<HatirlatmaAyar | null>(null);
  const bildirimVar = hatirlatmaVar();
  useEffect(() => { if (bildirimVar) void hatirlatmaAyar().then(setHat).catch(() => setHat(null)); }, []);
  const hatYaz = (a: HatirlatmaAyar) => { haptic("selection"); setHat(a); void hatirlatmaKaydet(a, son.current.focus.dailyGoalMin).catch(() => sonuc("Hatırlatma kaydedilemedi.", { hata: true })); };

  const [ses, setSes] = useState<PartnerSes>(() => partnerSesi());
  const [sesAcik, setSesAcik] = useState(false);
  const sesSec = (c: PartnerSes) => { haptic("selection"); partnerSesiYaz(c); setSes(c); void speak(ORNEK_PARTNER, "de", "normal", true, partnerAtamasi(cihazSesleri(), c)); };

  const yonerge = useYonergeAyari();

  const [pay, setPay] = useState(() => kalanYuzde());
  useEffect(() => payDegisti(() => setPay(kalanYuzde())), []);
  const pg = payGorunumu(pay, aiState(api).available);

  const [yer, setYer] = useState<string | null>(null);
  useEffect(() => { void kullanilanYer().then((b) => setYer(boyutYazi(b))); }, []);

  const [yedek, setYedek] = useState<string | undefined | null>(null);
  const [yedekHal, setYedekHal] = useState<"bos" | "tamam" | "hata">("bos");
  useEffect(() => { void sonYedek().then(setYedek).catch(() => setYedek(undefined)); }, []);
  const yedekle = async () => {
    haptic("selection");
    try {
      const { metin, dosyaAdi, yedek: y } = await yedekDisaAktar();
      const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = dosyaAdi; a.dataset.test = "yedek-baglanti"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setYedek(y.tarih); setYedekHal("tamam"); haptic("success");
    } catch { setYedekHal("hata"); }
  };
  const yc = yedek === null ? null : yedekCumlesi(yedek);

  // K-74 md. 8: listede olmayan kayıtlı hedef ("Şu an 100 dk", hiçbiri seçili değil) en yakın seçeneğe taşınır ve seçili görünür
  const hedef = profile.focus.dailyGoalMin;
  const hedefListede = (HEDEF_SECENEK as readonly number[]).includes(hedef);
  const hedefSecili = hedefListede ? hedef : enYakinHedef(hedef);
  useEffect(() => {
    if (hedefListede) return;
    const is = sira.current.then(async () => {
      const n = hedefYaz(son.current, enYakinHedef(son.current.focus.dailyGoalMin));
      try { await setProfile(n); son.current = n; } catch { /* kayıt olmazsa ekran yine en yakın seçeneği gösterir; sonraki açılışta yeniden denenir */ }
    });
    sira.current = is.catch(() => {});
  }, [hedefListede]);
  return (
    <div class="stack kit kit-ayar-ekran" data-test="ayarlar">
      <AyarBasligi baslik="Ayarlar" geri="#/ben" />

      <AyarGrubu baslik="Çalışma" test="ayar-calisma">
        <AyarSatiri ad="Günlük hedef" test="ayar-hedef"
          ust={<Bolumlu etiket="Günlük hedef" secenekler={HEDEFLER} secili={hedefSecili} genis test="ayar-hedef-sec"
            onSec={(dk) => void kaydet((p) => hedefYaz(p, dk)).then(() => { if (hat) void hatirlatmaKaydet(hat, dk).catch(() => {}); })} />} />
        {bildirimVar && hat && <AyarSatiri ad="Hatırlatma" test="ayar-hatirlatma"
          alt={hat.acik ? `Her gün ${hat.saat}` : "Kapalı"}
          solUst={hat.acik ? <select class="kit-ayar-saat" data-test="ayar-saat" aria-label={`Hatırlatma saati: ${hat.saat}`} value={hat.saat}
            onChange={(e) => hatYaz({ ...hat, saat: (e.target as HTMLSelectElement).value })}>{HATIRLATMA_SAATLERI.map((s) => <option value={s}>{s}</option>)}</select> : undefined}
          sag={<Anahtar acik={hat.acik} etiket={hat.acik ? "Hatırlatma açık" : "Hatırlatma kapalı"} test="ayar-hatirlatma-anahtar" onDegis={(a) => hatYaz({ ...hat, acik: a })} />} />}
      </AyarGrubu>

      <AyarGrubu baslik="Ses ve konuşma" test="ayar-ses">
        <AyarSatiri ad="Konuşma hızı" test="ayar-hiz"
          sag={<Bolumlu etiket="Konuşma hızı" secenekler={HIZLAR} secili={profile.listening.startSpeed} test="ayar-hiz-sec"
            onSec={(h) => void kaydet((p) => { const n = structuredClone(p); n.listening.startSpeed = h; return n; })} />} />
        <AyarSatiri ad="Partnerin sesi" deger={PARTNER_SES_AD[ses]} test="ayar-partner" onClick={() => setSesAcik((a) => !a)}
          ust={sesAcik ? <Bolumlu etiket="Partnerin sesi" secenekler={SESLER} secili={ses} genis test="ayar-partner-sec" onSec={sesSec} /> : undefined} />
        <AyarSatiri ad="Bugünkü yapay zekâ payı" deger={<span class={pg.az ? "kit-ayar-pay az" : "kit-ayar-pay"}>{pg.metin}</span>} test="ayar-pay"
          ust={<PayCubugu yuzde={pg.yuzde} az={pg.az} etiket={aiState(api).available ? `Payın yüzde ${pg.yuzde}'si duruyor` : "Yapay zekâ kapalı"} />} />
      </AyarGrubu>

      <AyarGrubu baslik="Görünüm ve veri" test="ayar-gorunum">
        <Bolumlu etiket="Tema" secenekler={TEMALAR} secili={profile.ui.theme} genis test="ayar-tema"
          onSec={(t) => void kaydet((p) => { const n = structuredClone(p); n.ui.theme = t; return n; })} />
        <AyarSatiri ad="Yönerge dili" test="ayar-yonerge" alt={YONERGE_ALT[yonerge]}
          ust={<Bolumlu etiket="Yönerge dili" secenekler={YONERGE_AYARLARI} secili={yonerge} genis test="ayar-yonerge-sec" onSec={(a) => { haptic("selection"); yonergeAyariYaz(a); }} />} />
        <AyarSatiri ad="İndirilen dersler" deger={yer ?? undefined} href="#/ben/ayarlar/raf" test="ayar-indirilen" />
        <AyarSatiri ad="İlerleme yedeği" test="ayar-yedek"
          alt={yedekHal === "hata" ? "Yedek hazırlanamadı. Yeniden dene." : yc?.metin ?? " "} altTon={yedekHal === "hata" || yc?.eski ? "uyari" : yedekHal === "tamam" ? "iyi" : "soluk"}
          sag={<button type="button" class={`kit-ayar-yedekle${yedekHal === "tamam" ? " tamam" : ""}`} data-test="ayar-yedekle" onClick={() => void yedekle()}>{yedekHal === "tamam" ? "Yedeklendi" : "Yedekle"}</button>} />
      </AyarGrubu>

      <AyarGrubu baslik="Hesap" test="ayar-hesap">
        <AyarSatiri ad="Adın, hitap ve hesap" alt="Yazı boyutu, efekt sesleri, raf ve sürüm de burada" href="#/ben/ayarlar/diger" test="ayar-diger" />
      </AyarGrubu>
    </div>
  );
}
