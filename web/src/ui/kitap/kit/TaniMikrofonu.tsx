/**
 * Konuşma tanımalı mikrofon (K-13 md. 3, tekrarla; HEDEF kural 2): kitin `Mikrofon`u + cihazın konuşma tanıması. Dokun → dinler
 * (en çok `sure` ms), yeniden dokun → biter, sonuç gelene kadar "işleniyor", sonuç `onText`e. Dinlerken duyulan Almanca halkanın
 * altında canlı. İlk kullanımda bir kez kısa izin açıklaması (eski `MicButton`la aynı anahtar: bir kez sorulur). Hata tek satır,
 * akışta (yüzen kutu yok); izin reddinde halka "izin yok" olur ve `onIzinYok` çağıranın yedek yolunu açar. Ekrandan çıkınca ya da
 * uygulama arka plana geçince dinleme kapanır; öğrenci dönen çarkla kalmaz (tanımanın kendi zaman aşımı sonucu her durumda döndürür).
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { listenOnce, stopSpeaking, sttHataMetni, sttHataTuru, STT_HATA_TR, type Dinleme } from "../../../services/speech.ts";
import { haptic } from "../../../services/haptics.ts";
import { Mikrofon, type MikHal } from "./sahne.tsx";
import { AnaEylem, IkincilDugme } from "./parcalar.tsx";

export const MIK_IZIN_ANAHTAR = "dw2-mic-explained";
const izinAciklandi = () => { try { return !!localStorage.getItem(MIK_IZIN_ANAHTAR); } catch { return true; } };

export function TaniMikrofonu({ onText, onIzinYok, sure = 12000, yazilar, onSure, onBasla, onBitis, onAra, izinYazisi, onHal }: {
  onText: (t: string) => void;
  /** K-19b konuşma sayacı: konuşmanın algılandığı ilk andan sonuca kadar geçen süre (ms; tahmin değil, ölçüm) */ onSure?: (ms: number) => void;
  /** izin reddedildi: çağıran yedek yolu gösterir ("Sesli söyledim", yazarak) */ onIzinYok?: () => void;
  sure?: number; /** halkanın altındaki yazılar (ekranın görevine göre) */ yazilar?: Partial<Record<MikHal, string>>;
  /** K-19b ünite sonu sahnesi: dinleme başladı / bitti (sonuç ya da hata; kayıt bununla durur), ara metin (canlı kalıp sayımı) */
  onBasla?: () => void; onBitis?: () => void; onAra?: (t: string) => void;
  /** izin açıklamasının yazısı (ekran kayıt da alıyorsa onu söyler) */ izinYazisi?: string;
  /** K-6b2: halkanın hâli değişince (ekran kayıtta dalga gösterir) */ onHal?: (h: MikHal | "acikla") => void;
}) {
  const [hal, setHal] = useState<MikHal | "acikla">("hazir");
  const [ara, setAra] = useState("");
  const [hata, setHata0] = useState<string | null>(null);
  const [acik, setAcik] = useState(false);
  const setHata = (h: string | null) => { setHata0(h); setAcik(false); };
  useEffect(() => { onHal?.(hal); }, [hal]);
  const d = useRef<Dinleme | null>(null);
  const bagli = useRef(true);
  useEffect(() => {
    bagli.current = true;
    const gizlendi = () => { if (document.visibilityState === "hidden") d.current?.stop(); };
    document.addEventListener("visibilitychange", gizlendi);
    return () => { bagli.current = false; document.removeEventListener("visibilitychange", gizlendi); try { d.current?.iptal(); } catch { /* oturum kapalı */ } };
  }, []);
  const hataVer = (e: unknown) => {
    setAra("");
    if (sttHataTuru(e) === "izin") { setHal("izinYok"); onIzinYok?.(); } else setHal("hazir");
    setHata(sttHataMetni(e));
  };
  const baslat = async () => {
    if (!izinAciklandi()) { setHal("acikla"); return; }
    setHata(null); setAra(""); stopSpeaking();
    let h: Dinleme;
    let ilkSes = 0;
    try { h = listenOnce("de-DE", sure, { onAra: (t) => { if (t && !ilkSes) ilkSes = Date.now(); if (bagli.current) { setAra(t); onAra?.(t); } } }); }
    catch (e) { hataVer(e); return; }
    d.current = h; setHal("dinliyor"); haptic("selection"); onBasla?.();
    try {
      const sonuc = await h.result;
      if (!bagli.current) return;
      d.current = null; setHal("hazir"); setAra(""); onBitis?.();
      if (sonuc[0] && ilkSes) onSure?.(Date.now() - ilkSes);
      if (sonuc[0]) onText(sonuc[0]); else setHata(STT_HATA_TR.sessiz);
    } catch (e) { if (!bagli.current) return; d.current = null; onBitis?.(); hataVer(e); }
  };
  const bas = () => {
    if (hal === "dinliyor") { setHal("isliyor"); d.current?.stop(); return; }
    void baslat();
  };
  if (hal === "acikla") return (
    <div class="kit kit-mik-izin" role="dialog" aria-label="Mikrofon izni" data-test="mik-izin">
      <p class="kit-mik-izin-yazi">{izinYazisi ?? "Söylediğin cümleyi yazıya çevirip kontrol etmek için mikrofonu kullanacağız. Ses kaydedilmez, yalnız bu cevap için kullanılır."}</p>
      <AnaEylem metin="Tamam, başlayalım" test="mik-izin-tamam" onClick={() => { try { localStorage.setItem(MIK_IZIN_ANAHTAR, "1"); } catch { /* özel kip */ } setHal("hazir"); void baslat(); }} />
      <IkincilDugme metin="Şimdi değil" test="mik-izin-vazgec" onClick={() => setHal("hazir")} />
    </div>
  );
  return (
    <div class="kit kit-tani" data-test="tani-mik" data-durum={hal}>
      <Mikrofon hal={hal} onBas={bas} yazi={yazilar?.[hal]} />
      {hal === "dinliyor" && <p class="kit-tani-canli" lang="de" aria-live="polite" data-test="mik-canli">{ara || "…"}</p>}
      {hata && <HataSatiri metin={hata} izinYok={hal === "izinYok"} acik={acik} onAc={() => setAcik(true)} />}
    </div>
  );
}

/** Türkçe yardımcı metin en çok iki satır (K-13 md. 2): uzun hata ilk cümlesiyle, gerisi "Nasıl düzeltilir?" ile açılır. İzin yokken
 *  ilk cümleyi halkanın yazısı zaten söyler ("Mikrofon izni yok"); satırda yalnız açma düğmesi kalır (aynı şey ekranda bir kez). */
export function hataParcala(metin: string): { kisa: string; devam: string | null } {
  if (metin.length <= 100) return { kisa: metin, devam: null };
  const i = metin.indexOf(". ");
  return i > 0 ? { kisa: metin.slice(0, i + 1), devam: metin.slice(i + 2) } : { kisa: metin, devam: null };
}
function HataSatiri({ metin, izinYok, acik, onAc }: { metin: string; izinYok: boolean; acik: boolean; onAc: () => void }) {
  const { kisa, devam } = hataParcala(metin);
  return <div class="kit-tani-hata" role="status" data-test="mik-hata">
    {!(izinYok && devam) && <p>{kisa}</p>}
    {devam && (acik ? <p data-test="mik-hata-devam">{devam}</p>
      : <button type="button" class="kit-tani-devam" data-test="mik-hata-ac" onClick={onAc}>Nasıl düzeltilir?</button>)}
  </div>;
}
