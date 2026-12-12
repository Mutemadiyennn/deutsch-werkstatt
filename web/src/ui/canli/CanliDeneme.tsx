/**
 * K-25a canlı ses deneme ekranı (`#/canli-deneme`; Ayarlar → "Ses ve mikrofon" bölümünden tek satırla açılır).
 * Amaç: sahibi telefonda iki dakikada mikrofon akışının kabukta çalışıp çalışmadığını görür (YZ §6). Bir karakter, bas-konuş
 * düğmesi, altında iki satır (ne duydu, ne dedi), durum satırı (mikrofon izni, bağlantı, ilk sesin gecikmesi, etkin kip) ve hata
 * olursa ham hata metni. Yalnız ortak parçalar (`ui/tasarim`) ve var olan sınıflar; yeni stil yok.
 * e2e kipinde `sessionStorage["e2e-canli"]` (tur | izin-yok | baglanti-yok | pay-doldu) sahte taşıyıcıyı seçer.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import type { CanliRolKarti } from "@dw/shared";
import { TopBar } from "../components.tsx";
import { KarakterYuzu, MikrofonDugmesi, DurumSatiri } from "../tasarim/index.ts";
import { useApp } from "../../state.ts";
import { canliKonusma, SahteKonusma, type CanliHata, type CanliHataTur, type CanliKip, type CanliOlaylar, type SahteSenaryo, type SesliKonusma } from "../../services/canliSes.ts";

const KART: CanliRolKarti = {
  durum_tr: "Fırındasın ve ekmek alıyorsun. Satıcı seni selamlıyor.",
  rol_de: "Verkäuferin in einer Bäckerei, freundlich und geduldig",
  ogrenci_rol_tr: "Müşteri: ekmek ve simit (Breze) alıyor.",
  duzey: "A2",
  hedef_kaliplar: ["Ich hätte gern …", "Was kostet …?"],
  acilis_de: "Guten Tag! Was darf es sein?",
  kim: "ch:brandl"
};
const KIM = "ch:brandl";

const HATA_TR: Record<CanliHataTur, string> = {
  izin_yok: "Mikrofona izin verilmedi. Telefonun ayarlarından izin verirsen yeniden deneyebilirsin.",
  baglanti_yok: "Bağlantı kurulamadı. Partner ekranında konuşma yazılı partnerle sürer.",
  pay_doldu: "Bugünkü canlı konuşma payın doldu. Partner ekranında konuşma yazılı partnerle sürer.",
  ilk_ses_gelmedi: "Karşındakinin sesi 8 saniye içinde gelmedi. Partner ekranında konuşma yazılı partnerle sürer.",
  kesildi: "Bağlantı konuşmanın ortasında koptu.",
  sunucu: "Canlı konuşma şu an açılamadı."
};
const YAZILIYA_DUSER: ReadonlySet<CanliHataTur> = new Set(["baglanti_yok", "pay_doldu", "ilk_ses_gelmedi", "sunucu"]);

function sahteSenaryo(): SahteSenaryo | null {
  if (import.meta.env.MODE !== "e2e") return null;
  try { const x = sessionStorage.getItem("e2e-canli"); return x === "tur" || x === "izin-yok" || x === "baglanti-yok" || x === "pay-doldu" ? x : null; } catch { return null; }
}

function mikEtiketi(kip: CanliKip): string {
  switch (kip) {
    case "baglaniyor": return "Bağlanıyor";
    case "yeniden_baglaniyor": return "Yeniden bağlanıyor";
    case "dinliyor": return "Dinliyorum. Bitince bırak.";
    case "karsi_konusuyor": return "Karşındaki konuşuyor";
    default: return "Basılı tut ve konuş";
  }
}

export function CanliDeneme() {
  const { api } = useApp();
  const [kip, setKip] = useState<CanliKip>("kapali");
  const [izin, setIzin] = useState<"sorulmadi" | "verildi" | "verilmedi">("sorulmadi");
  const [baglanti, setBaglanti] = useState<"yok" | "kuruluyor" | "kuruldu" | "koptu">("yok");
  const [ilkSes, setIlkSes] = useState<number | null>(null);
  const [bicim, setBicim] = useState<"A" | "B" | null>(null);
  const [duydugu, setDuydugu] = useState("");
  const [dedigi, setDedigi] = useState("");
  const [hata, setHata] = useState<CanliHata | null>(null);
  const k = useRef<SesliKonusma | null>(null);

  useEffect(() => () => { void k.current?.bitir(); }, []);

  const baslat = () => {
    void k.current?.bitir();
    setHata(null); setDuydugu(""); setDedigi(""); setIlkSes(null); setBicim(null); setIzin("sorulmadi"); setBaglanti("kuruluyor");
    const o: CanliOlaylar = {
      kipDegisti: (x) => { setKip(x); if (x === "hazir" || x === "dinliyor") setIzin("verildi"); },
      baglandi: (b) => { setIzin("verildi"); setBaglanti("kuruldu"); setBicim(b.bicim ?? null); },
      ogrenciYazisi: setDuydugu,
      karsiYazisi: setDedigi,
      karsiKonusuyor: (b) => { if (b.ilkSesMs !== null) setIlkSes(b.ilkSesMs); },
      hata: (h) => { setHata(h); if (h.tur === "izin_yok") setIzin("verilmedi"); setBaglanti(h.tur === "kesildi" ? "koptu" : "yok"); }
    };
    const s = sahteSenaryo();
    k.current = s ? new SahteKonusma(s, o) : canliKonusma(api, o);
    void k.current.baslat(KART);
  };
  const bitir = () => { void k.current?.bitir(); setBaglanti("yok"); };

  const acik = kip !== "kapali" && kip !== "bitti";
  const kipYazisi = hata && YAZILIYA_DUSER.has(hata.tur) ? "yazılı partner" : acik ? "canlı ses" : "kapalı";
  const bas = () => k.current?.basildi();
  const birak = () => k.current?.birakildi();

  return (
    <div class="stack" data-test="canli-deneme" data-kip={kip}>
      <TopBar title="Canlı konuşma denemesi" back="#/ben/ayarlar" />
      <section class="card stack">
        <p>Fırıncıyla kısa bir konuşma deneyeceğiz. Düğmeye basılı tutarak konuş, bitince bırak.</p>
        <div style={{ display: "flex", justifyContent: "center" }} data-test="canli-karakter">
          <KarakterYuzu kim={KIM} boy={96} hal={kip === "karsi_konusuyor" ? "konusuyor" : "normal"} />
        </div>
        {acik
          ? <div data-test="canli-bas" style={{ touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
              onPointerDown={(e) => { e.preventDefault(); bas(); }} onPointerUp={birak} onPointerCancel={birak} onPointerLeave={birak}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); bas(); } }}
              onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") birak(); }}
              onContextMenu={(e) => e.preventDefault()}>
              <MikrofonDugmesi durum={kip === "dinliyor" ? "dinliyor" : "bos"} kapali={kip !== "hazir" && kip !== "dinliyor" && kip !== "karsi_konusuyor"} etiket={mikEtiketi(kip)} />
            </div>
          : <div style={{ display: "flex", justifyContent: "center" }}><button class="btn primary" data-test="canli-baslat" onClick={baslat}>{kip === "bitti" ? "Yeniden başlat" : "Konuşmayı başlat"}</button></div>}
        <p data-test="canli-duydugu">Senden duyduğu: {duydugu ? <b lang="de">{duydugu}</b> : "henüz bir şey duymadı"}</p>
        <p data-test="canli-dedigi">Sana dediği: {dedigi ? <b lang="de">{dedigi}</b> : "henüz bir şey demedi"}</p>
        {acik && <div style={{ display: "flex", justifyContent: "center" }}><button class="btn ghost" data-test="canli-bitir" onClick={bitir}>Konuşmayı bitir</button></div>}
      </section>
      <section class="card stack">
        <p class="small" data-test="canli-durum" data-izin={izin} data-baglanti={baglanti} data-ilk={ilkSes ?? ""}>
          Mikrofon izni: <b>{izin === "verildi" ? "verildi" : izin === "verilmedi" ? "verilmedi" : "henüz sorulmadı"}</b>
          {" · "}Bağlantı: <b>{baglanti === "kuruldu" ? "kuruldu" : baglanti === "kuruluyor" ? "kuruluyor" : baglanti === "koptu" ? "koptu" : "yok"}</b>
          {" · "}İlk ses: <b data-test="canli-ilk-ses">{ilkSes !== null ? `${ilkSes} ms` : "ölçülmedi"}</b>
          {" · "}Kip: <b data-test="canli-kip">{kipYazisi}</b>
          {baglanti === "kuruldu" && bicim && <>{" · "}Biçim: <b data-test="canli-bicim">{bicim}</b></>}
        </p>
        {hata && <DurumSatiri tur="bad">{HATA_TR[hata.tur]}</DurumSatiri>}
        {hata && <p class="small muted">Ham hata: <code data-test="canli-ham" class="selectable" style={{ overflowWrap: "anywhere" }}>{hata.ham}</code></p>}
      </section>
    </div>
  );
}
