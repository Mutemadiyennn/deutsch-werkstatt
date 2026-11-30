/**
 * Akıştan açılan durak ekranında günün çubuğu (P2-6, PM-144 md. 1.2 "akışın çerçevesi: X ve ilerleme"): ekran akıştan açıldıysa
 * (`akisaDonus`) o günün kaydından "durak k/N"; değilse null (ekran kendi başına açılmıştır, çubuk yok).
 */
import { useEffect, useState } from "preact/hooks";
import { getMeta } from "../data/db.ts";
import { kayitGoc } from "../core/durakBol.ts";
import { parseHash } from "../state.ts";
import { akisaDonus } from "../services/gezinme.ts";

/** `seans`: açılan durağın planındaki seans ve günün seans sayısı (Y1-1: rozet odak sayacının sırasını değil gerçek seansı yazar) */
export interface GunIzi { sira: number; toplam: number; seans?: { n: number; toplam: number } }
export function useGunIzi(): GunIzi | null {
  const [iz, setIz] = useState<GunIzi | null>(null);
  useEffect(() => {
    const r = parseHash(akisaDonus(""));
    if (r.name !== "akis") return;
    void getMeta<unknown>(`akis:${r.day}`).then((h) => { const k = kayitGoc(h).kayit; if (!k) return;
      const d = k.plan.duraklar[Math.min(k.durak, k.plan.duraklar.length - 1)];
      const seanslar = new Set(k.plan.duraklar.map((x) => x.seans));
      setIz({ sira: Math.min(k.durak + 1, k.plan.duraklar.length), toplam: k.plan.duraklar.length, ...(d ? { seans: { n: d.seans, toplam: seanslar.size } } : {}) });
    });
  }, []);
  return iz;
}
