/**
 * Kod-3 gün sonu sesli konuşma ekranı (mantık `core/gunsonuKonus.ts`). Karakter konuşmayı açar (cihaz sesiyle okunur, yazısı görünür);
 * öğrenci mikrofonla cevaplar ("Yaz" ikincil). Her cevaptan sonra karakterin yanıtı ve altında tek satır: düzeltme varsa
 * "Daha iyi: …" + Türkçe nedeni, yoksa yalnız onay işareti. 6 cevapta ya da `end: true` ile biter (kesin üst sınır 8); sonra
 * `feedback_tr` bir kez: en çok 3 güçlü yan, en çok 3 düzeltme, özet (cihazda saklanır).
 * 12 sn'de yanıt yoksa "Biraz uzun sürüyor" + Bekle / Tekrar dene / Yapay zekâsız devam; istek kesilmez (D-RP1).
 * Yapay zekâ kapalıysa ya da pay bittiyse adım tek cümle söyler ve geçilir; gün yine tamamlanır.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { ERROR_TR } from "@dw/shared";
import {
  baslat, bekliyorMu, cevapEkle, ISTEK_MAX, istekHakki, istekSay, konusGirdisi, raporAnahtar, raporGirdisi, raporKur, yanitEkle,
  type KonusBaglam, type KonusDurum, type Kisi, type Rapor, type RaporKaydi
} from "../../core/gunsonuKonus.ts";
import { maskesiz } from "../../core/serbestKonus.ts";
import { ai, aiState, SOFT_WAIT_MS } from "../../services/ai.ts";
import { ApiError } from "../../services/api.ts";
import { speak, sttAvailable } from "../../services/speech.ts";
import { haptic } from "../../services/haptics.ts";
import { setMeta } from "../../data/db.ts";
import { useApp } from "../../state.ts";
import { ActionBar, ListenButton, MicButton } from "../kit.tsx";

/** bu hatalarda bugün konuşma yapılamaz: adım tek cümleyle geçilir */
const KAPALI = new Set(["not_configured", "quota_user", "quota_upstream", "forbidden", "unauthenticated"]);
type Bekleme = "yok" | "bekliyor" | "yavas" | "hata";

export function GunSonuKonusAdimi({ b, kim, kisi, gun, onBitti }: { b: KonusBaglam; /** karakterin ses kimliği (prova `karsi`) */ kim?: string; kisi: Kisi; gun: number; onBitti: () => void }) {
  const { api } = useApp();
  const mik = sttAvailable();
  const [kapali, setKapali] = useState(() => !aiState(api).available);
  const [d, setD] = useState<KonusDurum>(() => baslat(b.acilis));
  const dRef = useRef(d); dRef.current = d;
  const [bek, setBek] = useState<Bekleme>("yok");
  const [hata, setHata] = useState<string | null>(null);
  const [yazarak, setYazarak] = useState(!mik);
  const [taslak, setTaslak] = useState("");
  const [gorunum, setGorunum] = useState<"konusma" | "rapor">("konusma");
  const [rapor, setRapor] = useState<Rapor | null>(null);
  const [rBek, setRBek] = useState<Bekleme>("yok");
  const [rHata, setRHata] = useState<string | null>(null);
  const raporIstek = useRef(0);
  const baslik = useRef<HTMLHeadingElement>(null);
  const birakildi = useRef(false);

  useEffect(() => { if (!kapali) void speak(b.acilis, "de", "normal", false, kim); }, []);
  useEffect(() => () => { birakildi.current = true; }, []);
  useEffect(() => { if (gorunum === "rapor") baslik.current?.focus(); }, [gorunum]);

  /** cevap isteği: süren istek kesilmez; ilk gelen yanıt kullanılır ("Tekrar dene" ikinci istek açar) */
  const gonder = async (durum: KonusDurum) => {
    if (!istekHakki(durum)) return;
    const no = durum.cevap;
    const sayili = istekSay(dRef.current);
    dRef.current = sayili; setD(sayili);
    setBek((x) => (x === "yavas" ? x : "bekliyor")); setHata(null);
    const t = window.setTimeout(() => { if (dRef.current.cevap === no && bekliyorMu(dRef.current)) setBek((x) => (x === "bekliyor" ? "yavas" : x)); }, SOFT_WAIT_MS);
    try {
      const o = await ai(api, "gunsonu_konus", konusGirdisi(sayili, b, kisi));
      if (birakildi.current || dRef.current.cevap !== no || !bekliyorMu(dRef.current)) return;
      const yeni = yanitEkle(dRef.current, o);
      setD(yeni); setBek("yok");
      haptic(o.duzeltme ? "selection" : "success");
      void speak(o.reply_de, "de", "normal", false, kim);
      if (yeni.bitti) void raporIste(yeni);
    } catch (e) {
      if (birakildi.current || dRef.current.cevap !== no || !bekliyorMu(dRef.current)) return;
      if (e instanceof ApiError && KAPALI.has(e.code)) { setKapali(true); return; }
      setBek("hata"); setHata(e instanceof ApiError ? e.message_tr : ERROR_TR.internal.message_tr);
    } finally { clearTimeout(t); }
  };
  const cevapla = (t: string) => {
    const yeni = cevapEkle(dRef.current, t);
    if (yeni === dRef.current) return;
    setD(yeni); dRef.current = yeni; setTaslak("");
    void gonder(yeni);
  };

  /** rapor: `feedback_tr` bir kez; yeniden deneme yalnız toplam istek 9'u geçmezse */
  const raporIste = async (durum: KonusDurum) => {
    if (durum.istek + raporIstek.current >= ISTEK_MAX) { setRBek("hata"); setRHata("Rapor şu an hazırlanamadı."); return; }
    raporIstek.current++;
    setRBek((x) => (x === "yavas" ? x : "bekliyor")); setRHata(null);
    const t = window.setTimeout(() => setRBek((x) => (x === "bekliyor" ? "yavas" : x)), SOFT_WAIT_MS);
    try {
      const r = raporKur(await ai(api, "feedback_tr", raporGirdisi(durum, b, kisi)));
      if (birakildi.current) return;
      setRapor((x) => x ?? r); setRBek("yok");
      const kayit: RaporKaydi = { gun, tarih: new Date().toISOString(), rapor: r, cevap: durum.cevap };
      void setMeta(raporAnahtar(gun), kayit).catch(() => { /* depolama yoksa rapor yalnız ekranda */ });
    } catch (e) {
      if (birakildi.current) return;
      setRBek((x) => (x === "yok" ? x : "hata")); setRHata(e instanceof ApiError ? e.message_tr : ERROR_TR.internal.message_tr);
    } finally { clearTimeout(t); }
  };

  if (kapali) return (
    <section class="stack fade" data-test="gk-kapali">
      <div class="kicker icerik" style={{ color: "var(--accent)" }}>Gün sonu konuşması</div>
      <p style={{ margin: 0 }}>Bugün sesli konuşma yapılamıyor.</p>
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onBitti}>Devam</button></ActionBar>
    </section>
  );

  if (gorunum === "rapor") return (
    <section class="stack fade" data-test="gk-rapor-ekran">
      <div>
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Gün sonu konuşması</div>
        <h2 style={{ margin: 0 }} ref={baslik} tabIndex={-1} data-test="gk-rapor-baslik">Konuşmanın raporu</h2>
      </div>
      {(rBek === "bekliyor" || (rBek === "yok" && !rapor)) && <p class="small muted" style={{ margin: 0 }} data-test="gk-rapor-bekliyor">Rapor hazırlanıyor…</p>}
      {rBek === "yavas" && !rapor && <Yavas onBekle={() => setRBek("bekliyor")} onTekrar={d.istek + raporIstek.current < ISTEK_MAX ? () => void raporIste(d) : undefined} onDevam={onBitti} />}
      {rBek === "hata" && !rapor && <p class="small muted" style={{ margin: 0 }} data-test="gk-rapor-hata">{rHata}</p>}
      {rapor && (
        <div class="stack" data-test="gk-rapor">
          {rapor.ozet && <p style={{ margin: 0 }} data-test="gk-ozet">{maskesiz(rapor.ozet)}</p>}
          {rapor.guclu.length > 0 && (
            <section class="card stack" style={{ gap: 6 }} data-test="gk-guclu">
              <div class="tiny muted">İyi yaptıkların</div>
              {rapor.guclu.map((g) => <div data-test="gk-guclu-madde"><span aria-hidden="true">✓ </span>{maskesiz(g)}</div>)}
            </section>
          )}
          {rapor.duzeltmeler.length > 0 && (
            <section class="card stack" style={{ gap: 10 }} data-test="gk-duzeltmeler">
              <div class="tiny muted">Bir dahaki sefere</div>
              {rapor.duzeltmeler.map((f) => (
                <div class="stack" style={{ gap: 2 }} data-test="gk-duzeltme-madde">
                  <div><span class="muted">Söylediğin: </span><span lang="de" data-test="gk-said">{maskesiz(f.said)}</span></div>
                  <div><span class="muted">Daha iyisi: </span><b lang="de" data-test="gk-better">{maskesiz(f.better)}</b></div>
                  <div class="tiny muted">{maskesiz(f.why_tr)}</div>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
      <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="akis-devam" onClick={onBitti}>Devam</button></ActionBar>
    </section>
  );

  const satirlar = d.dokum;
  const bekliyor = bekliyorMu(d);
  return (
    <section class="stack fade" data-test="akis-gunsonu-konus" data-cevap={d.cevap} data-bitti={d.bitti ? "1" : "0"}>
      <div>
        <div class="kicker icerik" style={{ color: "var(--accent)" }}>Gün sonu konuşması</div>
        <p class="small muted" style={{ margin: "4px 0 0" }} data-test="gk-durum">{b.durum_tr}</p>
        <p class="tiny muted" style={{ margin: "4px 0 0" }}>Karşındakiyle konuş. Her cevabından sonra kısa bir not görürsün.</p>
      </div>
      <section class="card stack" style={{ gap: 8 }} data-test="gk-dokum" aria-live="polite">
        {satirlar.map((s, i) => {
          if (s.r === "learner") return <div class="gk-sen" data-test="gk-sen"><span class="sr-only">Sen: </span><span lang="de">{s.de}</span></div>;
          const onceki = i > 0 ? satirlar[i - 1] : undefined;
          return (
            <div class="stack" style={{ gap: 4 }} data-test="gk-tur">
              <div class="row" style={{ flexWrap: "nowrap", gap: 8, alignItems: "center" }} data-test="gk-karsi">
                <b class="grow" lang="de">{s.de}</b>
                <ListenButton text={s.de} small slowToggle={false} kim={kim} label="Dinle" />
              </div>
              {onceki?.r === "learner" && onceki.duzeltme !== undefined && (onceki.duzeltme
                ? <div class="tiny gk-not" data-test="gk-duzeltme">Daha iyi: <span lang="de">{maskesiz(onceki.duzeltme.better)}</span> · {maskesiz(onceki.duzeltme.why_tr)}</div>
                : <div class="tiny gk-not" data-test="gk-onay"><span aria-hidden="true">✓</span><span class="sr-only">Cevabın anlaşılır.</span></div>)}
            </div>
          );
        })}
      </section>
      {bekliyor && bek === "bekliyor" && <p class="small muted" style={{ margin: 0 }} data-test="gk-bekliyor">Karşındaki düşünüyor…</p>}
      {bekliyor && bek === "yavas" && <Yavas onBekle={() => setBek("bekliyor")} onTekrar={istekHakki(d) ? () => void gonder(dRef.current) : undefined} onDevam={onBitti} />}
      {bekliyor && bek === "hata" && (
        <div class="stack" style={{ gap: 6 }} data-test="gk-hata">
          <p class="small muted" style={{ margin: 0 }}>{hata}</p>
          <div class="row" style={{ gap: 12 }}>
            {istekHakki(d) && <button class="ikincil-eylem" data-test="gk-tekrar" onClick={() => void gonder(dRef.current)}>Tekrar dene</button>}
            <button class="ikincil-eylem" data-test="gk-yzsiz" onClick={onBitti}>Yapay zekâsız devam</button>
          </div>
        </div>
      )}
      {!bekliyor && !d.bitti && !yazarak && (
        <div class="stack" style={{ alignItems: "center", gap: 8 }}>
          <MicButton wide onText={cevapla} label={d.cevap ? "Dokun ve cevap ver" : "Dokun ve konuş"} />
          <button class="ikincil-eylem" style={{ alignSelf: "center" }} data-test="gk-yaz-ac" onClick={() => setYazarak(true)}>Yaz</button>
        </div>
      )}
      {!bekliyor && !d.bitti && yazarak && (
        <div class="stack" style={{ gap: 6 }}>
          {!mik && <p class="tiny muted" style={{ margin: 0 }} data-test="gk-mik-yok">Mikrofon yok: cevabını yazarak verirsin.</p>}
          <textarea class="input" rows={2} lang="de" autocapitalize="sentences" spellcheck={false} value={taslak} data-test="gk-yazi" aria-label="Cevabını Almanca yaz"
            onInput={(e) => setTaslak((e.target as HTMLTextAreaElement).value)} />
          <button class="btn" data-test="gk-gonder" disabled={!taslak.trim()} onClick={() => cevapla(taslak)}>Gönder</button>
          {mik && <button class="ikincil-eylem" style={{ alignSelf: "center" }} onClick={() => setYazarak(false)}>Konuşarak cevapla</button>}
        </div>
      )}
      {d.bitti && (
        <ActionBar><button class="btn primary" style={{ width: "100%" }} data-test="gk-rapor-ac" onClick={() => setGorunum("rapor")}>Raporu gör</button></ActionBar>
      )}
    </section>
  );
}

/** 12 sn kuralı (D-RP1): üç seçenek; "Tekrar dene" istek hakkı kalmadıysa görünmez */
function Yavas({ onBekle, onTekrar, onDevam }: { onBekle: () => void; onTekrar?: () => void; onDevam: () => void }) {
  return (
    <div class="stack" style={{ gap: 6 }} data-test="gk-yavas">
      <p class="small muted" style={{ margin: 0 }}>Biraz uzun sürüyor.</p>
      <div class="row" style={{ gap: 12 }}>
        <button class="ikincil-eylem" data-test="gk-bekle" onClick={onBekle}>Bekle</button>
        {onTekrar && <button class="ikincil-eylem" data-test="gk-tekrar" onClick={onTekrar}>Tekrar dene</button>}
        <button class="ikincil-eylem" data-test="gk-yzsiz" onClick={onDevam}>Yapay zekâsız devam</button>
      </div>
    </div>
  );
}
