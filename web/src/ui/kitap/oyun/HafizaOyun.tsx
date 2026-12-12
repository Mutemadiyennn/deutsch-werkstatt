/**
 * K-8b md. 3: hafıza ve kart eşleştirme (gövde `esle`). Kartlar ızgarada; iki kart açılır: çift tutarsa yerinde açık kalır ve
 * Almancası seslenir (kayıt yoksa cihaz sesi), tutmazsa 0,8 sn sonra kapanır. Hamle sayacı ve "en iyi" (cihazda, oyun başına).
 * Altı çiftten çoksa turlara bölünür. "Kart" notunda kartlar açık başlar (yalnız eşleştirme), hafızada kapalı. Brezi karşı
 * oyuncu olarak tahtanın kenarında küçük durur ve duruma göre tepki verir. Bütün çiftler bulununca cevap gövdenin cevabıdır.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Govde } from "../../../core/kitapTur.ts";
import type { Cevap, Hukum } from "../../../core/kitapOyna.ts";
import { hafizaTurlari } from "../../../core/kitapOyun.ts";
import { haptic } from "../../../services/haptics.ts";
import { speak } from "../../../services/speech.ts";
import { Brezi } from "../../tasarim/index.ts";
import { OyunSeridi } from "../kit/oyun.tsx";
import { IkincilDugme } from "../kit/parcalar.tsx";
import { Alt, Sahne } from "../govdeler.tsx";
import { oyunEniyiAnahtari, svNormal, type Sv } from "../../../core/kitapHata.ts";

type G = Extract<Govde, { tur: "esle" }>;
/** K-43: en iyi hamle seviyeli anahtarda (A1 ve A2'de aynı kimlikli adım var); karar bekleyen eski kayıt A1'de okunur */
const oku = (sv: Sv | null, t: string): number | null => {
  try {
    const v = Number(localStorage.getItem(oyunEniyiAnahtari(sv, t)) ?? (sv === "A1" ? localStorage.getItem(oyunEniyiAnahtari(null, t)) : null));
    return v > 0 ? v : null;
  } catch { return null; }
};
const yaz = (sv: Sv | null, t: string, n: number) => { try { localStorage.setItem(oyunEniyiAnahtari(sv, t), String(n)); } catch { /* depolama yok: yalnız bu oturum */ } };

export function HafizaOyun({ g, tohum, kilit, hukum, onCevap, acik = false, seviye }: {
  g: G; tohum: string; kilit: boolean; hukum: Hukum | null; onCevap: (c: Cevap) => void;
  /** kart oyunu: kartlar açık başlar */ acik?: boolean;
  /** paketin seviyesi (K-43: en iyi hamle kaydının anahtarı) */ seviye?: string;
}) {
  const sv = svNormal(seviye);
  const turlar = useMemo(() => hafizaTurlari(g, tohum), [g, tohum]);
  const [tur, setTur] = useState(0);
  const [acikKart, setAcikKart] = useState<string[]>([]);
  const [bulunan, setBulunan] = useState<number[]>([]);
  const [hamle, setHamle] = useState(0);
  const [tepki, setTepki] = useState<"bekleyen" | "sevinen" | "cesaretVeren">("bekleyen");
  const [enIyi] = useState(() => oku(sv, tohum));
  const zaman = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (zaman.current) clearTimeout(zaman.current); }, []);
  if (!turlar) return null;
  const kartlar = turlar[tur]!;
  const toplamCift = turlar.reduce((t, k) => t + k.length / 2, 0);
  const turBitti = kartlar.every((k) => bulunan.includes(k.cift));
  const sec = (id: string) => {
    if (kilit || acikKart.length >= 2 || acikKart.includes(id)) return;
    const k = kartlar.find((x) => x.id === id)!;
    if (bulunan.includes(k.cift)) return;
    haptic("selection");
    const yeni = [...acikKart, id];
    setAcikKart(yeni);
    if (yeni.length < 2) return;
    setHamle((h) => h + 1);
    const [a, b] = yeni.map((x) => kartlar.find((y) => y.id === x)!);
    if (a!.cift === b!.cift) {
      haptic("success"); setTepki("sevinen");
      const de = (a!.taraf === "sol" ? a! : b!).yuz;
      void speak(de, "de");
      const bul = [...bulunan, a!.cift];
      setBulunan(bul); setAcikKart([]);
      if (bul.length === toplamCift) {
        if (!enIyi || hamle + 1 < enIyi) yaz(sv, tohum, hamle + 1);
        onCevap({ tur: "esle", ciftler: g.ciftler.map(([l, r]) => [l, r] as [number, number]) });
      }
    } else {
      haptic("error"); setTepki("cesaretVeren");
      zaman.current = setTimeout(() => { setAcikKart([]); setTepki("bekleyen"); }, 800);
    }
  };
  const dogru = kilit && hukum?.dogru === true;
  // az kartta iki sütun (kart büyür), çokta üç; kartlar tahtayı doldurur
  const sutun = kartlar.length <= 8 ? 2 : 3;
  return <>
    <Sahne kendi test="oyun-tahta">
      <div class="kit-oyun" data-test="oyun-hafiza" data-acik={acik ? "1" : "0"} data-tur={tur}>
        <OyunSeridi toplam={toplamCift} cozulen={bulunan.length} hamle={hamle} />
        <div class={`kit-oyun-tahta${dogru ? " dogru" : ""}`}>
          <div class="kit-oyun-rakip" data-test="oyun-rakip">
            <Brezi poz={tepki} boy={48} />
            <span class="kit-oyun-sayac">{enIyi ? `En iyi: ${enIyi} hamle` : turlar.length > 1 ? `Tur ${tur + 1}/${turlar.length}` : `${toplamCift} çift`}</span>
          </div>
          <div class="kit-oyun-kartlar" style={{ gridTemplateColumns: `repeat(${sutun}, 1fr)` }} data-test="oyun-kartlar">
            {kartlar.map((k) => {
              const bul = bulunan.includes(k.cift), ac = acik || bul || acikKart.includes(k.id) || kilit;
              const yanlis = acikKart.length === 2 && acikKart.includes(k.id) && !bul;
              return <button key={k.id} type="button" class={`kit kit-oyun-kart${k.yuz.length > (sutun === 2 ? 14 : 10) ? " uzun" : ""}${ac ? " acik" : ""}${bul ? " bulundu" : ""}${yanlis ? " yanlis" : ""}${acikKart.includes(k.id) ? " secili" : ""}`}
                lang={k.taraf === "sol" ? "de" : "tr"} data-test="oyun-kart" data-cift={k.cift} data-taraf={k.taraf} aria-label={ac ? k.yuz : "Kapalı kart"} disabled={bul || kilit}
                onClick={() => sec(k.id)}>
                <span class="kit-oyun-kart-yuz">{ac ? k.yuz : ""}</span>
              </button>;
            })}
          </div>
        </div>
      </div>
    </Sahne>
    {!kilit && turBitti && tur < turlar.length - 1 && <Alt test="oyun-alt">
      <IkincilDugme metin="Sonraki tur" simge="ileri" onClick={() => { setTur(tur + 1); setAcikKart([]); setTepki("bekleyen"); }} test="oyun-sonraki-tur" />
    </Alt>}
  </>;
}
