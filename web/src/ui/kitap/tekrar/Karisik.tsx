/**
 * K-6c3: ünite sonu karışık tekrar kapısı. Ünite bitince (ünite sonu konuşmasından sonra) kutlamadan önce önceki ünitelerden
 * 12 madde, ısınma oynatıcısıyla (aynı kumanda). İlk ünitede, tekrar dosyası ya da çevrilebilir madde yoksa ekran hiç görünmez.
 * Atlamak serbest. Sonuç kutlamanın üçüncü sayısı olur ("eski konulardan 10/12"); zayıf ünitenin maddeleri ertesi günün
 * ısınmasında öne alınır. Kayıt yazılmadan kutlamaya geçilmez (önce kayıt, sonra ekran).
 */
import type { VNode } from "preact";
import { useEffect, useState } from "preact/hooks";
import { getMeta } from "../../../data/db.ts";
import { karisikSonuc, type Sv } from "../../../core/merdiven.ts";
import { kitapPaketi } from "../../../services/kitap.ts";
import { tekrarDosyasiVarsa } from "../../../services/tekrar.ts";
import { xpVer } from "../../../services/ilerleme.ts";
import { efekt } from "../../../services/efekt.ts";
import { haptic } from "../../../services/haptics.ts";
import { Brezi } from "../../tasarim/brezi.tsx";
import { AnaEylem, Cip, IkincilDugme } from "../kit/index.ts";
import { IsinmaSorusu } from "./Isinma.tsx";
import { karisikAnahtari, karisikAtla, karisikOzeti, karisikGorunur, karisikKaydet, karisikSorulari, type KarisikKayit, type KarisikOzet, type KarisikSoru } from "./karisik.ts";
import "../kit/kit.css";
import "./isinma.css";

const E2E = import.meta.env.MODE === "e2e";
/** e2e derlemesinde kapı yalnız istenince açılır (var olan ünite sonu testleri kutlamaya doğrudan iner) */
const e2eKapali = () => { if (!E2E) return false; try { return sessionStorage.getItem("e2e-karisik") !== "1"; } catch { return true; } };

/** karışık tekrarda her doğru (ödül hatırlamaya bağlı) */
export const KARISIK_PUAN = 2;

type Hal = { tur: "bekle" } | { tur: "yok"; ozet: KarisikOzet } | { tur: "kart" | "oyna"; sorular: KarisikSoru[] };

export function KarisikKapisi({ seviye, unite, children }: { seviye: string; unite: number; children: (ozet: KarisikOzet) => VNode }) {
  const sv: Sv | null = /^a1$/i.test(seviye) ? "a1" : /^a2$/i.test(seviye) ? "a2" : null;
  const [hal, setHal] = useState<Hal>({ tur: "bekle" });
  const [i, setI] = useState(0);
  const [cevaplar, setCevaplar] = useState<{ unite: number; dogru: boolean }[]>([]);
  const [seri, setSeri] = useState(0);
  useEffect(() => {
    let canli = true;
    void (async () => {
      if (!sv || e2eKapali()) { if (canli) setHal({ tur: "yok", ozet: null }); return; }
      const kayit = await getMeta<KarisikKayit>(karisikAnahtari(sv, unite)).catch(() => undefined);
      const ozet = karisikOzeti(kayit);
      const dosya = kayit ? null : await tekrarDosyasiVarsa(sv, unite);
      if (!karisikGorunur(unite, dosya, kayit)) { if (canli) setHal({ tur: "yok", ozet }); return; }
      const sorular = await karisikSorulari(dosya!.karisik.filter((k) => k.unite < unite), (u) => kitapPaketi(sv.toUpperCase() as "A1" | "A2", u));
      if (canli) setHal(sorular.length ? { tur: "kart", sorular } : { tur: "yok", ozet: null });
    })().catch(() => { if (canli) setHal({ tur: "yok", ozet: null }); });
    return () => { canli = false; };
  }, [seviye, unite]);

  if (hal.tur === "bekle") return <div class="ds isn isn-karisik-katman" data-test="karisik-bekle" aria-busy="true" />;
  if (hal.tur === "yok") return children(hal.ozet);
  const atla = () => { void (sv ? karisikAtla(sv, unite) : Promise.resolve()).catch(() => { /* depolama yok: yalnız bu oturum */ }).then(() => setHal({ tur: "yok", ozet: null })); };
  if (hal.tur === "kart") {
    const birim = seviye.toUpperCase() === "A1" ? "Ders" : "Ünite";
    const uniteler = [...new Set(hal.sorular.map((s) => s.unite))].sort((a, b) => a - b);
    return (
      <section class="ds isn isn-karisik-katman isn-karisik-kart" data-test="karisik-karti" data-sayi={hal.sorular.length}>
        <div class="isn-karisik-ust">
          <Brezi poz="isaretEden" boy={72} />
          <p class="isn-kart-alt">{birim} {unite} bitti</p>
          <h1 class="isn-karisik-baslik">Eski konulardan {hal.sorular.length} soru</h1>
          <div class="isn-karisik-cipler" data-test="karisik-uniteler">{uniteler.map((u) => <Cip key={u} metin={`${birim} ${u}`} ek={`${hal.sorular.filter((x) => x.unite === u).length} soru`} />)}</div>
          <p class="isn-karisik-not">Önceki {uniteler.length > 1 ? `${uniteler.length} ` : ""}{birim === "Ders" ? "dersten" : "üniteden"} karışık sorular geliyor. Unuttuğun yer yarın ısınmada yeniden gelir.</p>
        </div>
        <div class="isn-karisik-eylem">
          <AnaEylem metin="Başla" test="karisik-basla" onClick={() => setHal({ ...hal, tur: "oyna" })} />
          <IkincilDugme metin="Şimdi atla" test="karisik-atla" onClick={atla} />
        </div>
      </section>
    );
  }
  const s = hal.sorular[i]!;
  return <IsinmaSorusu key={`${i}:${s.soru.id}`} s={{ soru: s.soru }} yonerge={s.yonerge} kaynak="karisik" ilerleme={i / hal.sorular.length} sira={`${hal.sorular.length} sorunun ${i + 1}.`} seri={seri}
    onKapat={atla}
    onSonuc={async (dogru) => { if (dogru) void xpVer(KARISIK_PUAN).catch(() => { /* yok */ }); return { yukseldi: false, temiz: false, ek: dogru ? KARISIK_PUAN : 0 }; }}
    onDevam={(x) => {
      const c = [...cevaplar, { unite: s.unite, dogru: x.dogru }];
      setCevaplar(c); setSeri(x.dogru ? seri + 1 : 0);
      if (i + 1 < hal.sorular.length) { setI(i + 1); return; }
      const bitir = (ozet: KarisikOzet) => { efekt("dogru"); haptic("success"); setHal({ tur: "yok", ozet }); };
      void (sv ? karisikKaydet(sv, unite, c) : Promise.reject(new Error("seviye yok")))
        .then((k) => bitir({ dogru: k.dogru, toplam: k.toplam }), () => { const r = karisikSonuc(c); bitir({ dogru: r.dogru, toplam: r.toplam }); });
    }} />;
}
