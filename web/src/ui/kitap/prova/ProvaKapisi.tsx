/**
 * K-19b gün sonu kapısı: günün sahnesi varsa bölüm sonu ekranından önce tek kart ("Bugünün sahnesi · N dk"); başla → beş turluk
 * prova, atla → gün sonu. Rol dosyası yoksa, gün sahnesizse ya da prova bugün bitti/atlandıysa doğrudan gün sonu (`children`).
 * Kaldığı tur ve sıra `meta`da: uygulama kapanıp açılınca kaldığı satırdan sürer. Konuşma süresi ölçüldükçe, satır sayısı
 * çıkarken sayaca yazılır.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { gununSahnesi, type GunSahnesi, type KisiBilgi } from "../../../core/rolProva.ts";
import { rafAdresi } from "../yukle.ts";
import { konusmaKaydet, konusmaKaydi, provaAnahtari, provaOku, provaYaz, rolDosyasi, type ProvaKonum } from "./veri.ts";
import { ProvaKarti, RolProva } from "./RolProva.tsx";
import { gunAnahtari } from "../../../core/rolProva.ts";

/** e2e derlemesinde prova yalnız `e2e-prova` bayrağıyla açılır: var olan gün sonu testleri kartı görmez (yayın derlemesinde hep açık) */
const E2E = import.meta.env.MODE === "e2e";
const e2eKapali = () => { if (!E2E) return false; try { return sessionStorage.getItem("e2e-prova") !== "1"; } catch { return true; } };

type Durum = { tur: "bekle" } | { tur: "yok" } | { tur: "kart" | "prova"; gs: GunSahnesi; konum: ProvaKonum | null; ses: string | null };

export function ProvaKapisi({ seviye, unite, gun, ornek, bilgi, children }: {
  seviye: string; unite: number; gun: number; ornek: boolean; bilgi: KisiBilgi; children: ComponentChildren;
}) {
  const anahtar = provaAnahtari(seviye, unite, gun);
  const [d, setD] = useState<Durum>({ tur: "bekle" });
  const [bugunSatir, setBugunSatir] = useState(0);
  const yazilan = useRef(0);
  useEffect(() => {
    let canli = true;
    void (async () => {
      if (e2eKapali()) { if (canli) setD({ tur: "yok" }); return; }
      const dosya = await rolDosyasi(seviye, unite, ornek);
      const gs = gununSahnesi(dosya, gun);
      const konum = gs ? await provaOku(anahtar) : null;
      if (!gs || konum?.bitti || konum?.atlandi) { if (canli) setD({ tur: "yok" }); return; }
      const ses = await rafAdresi(gs.sahne.ses, ornek).catch(() => null);
      const k = await konusmaKaydi();
      yazilan.current = konum?.satir ?? 0;
      if (canli) { setBugunSatir((k[gunAnahtari(new Date())]?.satir ?? 0) - yazilan.current); setD({ tur: "kart", gs, konum, ses }); }
    })().catch(() => { if (canli) setD({ tur: "yok" }); });
    return () => { canli = false; };
  }, [anahtar]);

  /** sayaca yalnız yeni söylenen satırlar (aynı satır iki kez sayılmaz) */
  const satirYaz = (k: ProvaKonum) => {
    const yeni = k.satir - yazilan.current;
    if (yeni > 0) { yazilan.current = k.satir; void konusmaKaydet({ satir: yeni }); }
  };
  if (d.tur === "bekle") return <div class="ds pv pv-bekle" data-test="prova-bekle" aria-busy="true" />;
  if (d.tur === "yok") return <>{children}</>;
  if (d.tur === "kart") return <ProvaKarti gs={d.gs} onBasla={() => setD({ ...d, tur: "prova" })}
    onAtla={() => { void provaYaz(anahtar, { tur: 1, sira: 0, satir: 0, metinsiz: 0, ...(d.konum ?? {}), atlandi: true }).then(() => setD({ tur: "yok" })); }} />;
  return <RolProva gs={d.gs} bilgi={bilgi} sesSrc={d.ses} baslangic={d.konum} bugunSatir={bugunSatir}
    onKonum={(k) => { void provaYaz(anahtar, k); satirYaz(k); }}
    onSure={(ms) => void konusmaKaydet({ ms })}
    onBitti={(k) => { satirYaz(k); void konusmaKaydet({ metinsiz: k.metinsiz }); void provaYaz(anahtar, k).then(() => setD({ tur: "yok" })); }}
    onKapat={() => setD({ tur: "yok" })} />;
}
