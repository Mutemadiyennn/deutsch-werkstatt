/** Akış kayıtlarının Bugün/Yol özeti (PM-148 [ANA-T] md. 2): `akis:<gün>` kaydından durakların kimliği, türü, adı ve süresi */
import type { Gun, LearnerItem } from "@dw/shared";
import { getMeta, itemsMap } from "../data/db.ts";
import { durakAdimlari, type AkisKaydi } from "../core/akisKayit.ts";
import { altinDuraklari, type AltinPolitikasi } from "../core/harita.ts";
import { kayitGoc } from "../core/durakBol.ts";
import type { AkisOzet } from "../core/gun.ts";
import POLICY from "../policy.json" with { type: "json" };

export const akisOzeti = (k: AkisKaydi): AkisOzet => ({
  durak: k.durak, biten: k.biten, adim: k.adim, altin: altinDuraklari(k, altinPolitikasi()),
  duraklar: k.plan.duraklar.map((d) => ({ id: d.id, tur: d.tur, title_tr: d.title_tr, tahmini_dk: d.tahmini_dk, ...(d.eski_anahtar ? { eski_anahtar: d.eski_anahtar } : {}), ...(d.ses_turu ? { ses_turu: d.ses_turu } : {}),
    ...(d.bolum ? { bolum: { no: d.bolum.no, toplam: d.bolum.toplam } } : {}), madde: d.adimlar.length ? durakAdimlari(k, d).length : 0,
    ...kelimeAlani(PARCA_TUR.has(d.tur) ? durakKelimeleri(d.adimlar, k.plan.gorunen) : []) }))
});
const kelimeAlani = (k: string[]) => (k.length ? { kelimeler: k } : {});
const PARCA_TUR = new Set(["halka", "isinma", "dil"]);
/**
 * durağın kelimeleri (PM-205 md. 2; inceleme #355 P1-1): adımların kartları sırayla, tekil, kartın GÖRÜNEN biçimiyle (planın
 * `gorunen`ı; sözlük yüklenmez). Biçimi planda olmayan kart gösterilmez (kimlikten biçim üretilmez); eski kayıtta liste boş, parça konusuyla.
 */
export const durakKelimeleri = (adimlar: readonly { kartlar: readonly string[] }[], gorunen: Readonly<Record<string, unknown>> | undefined): string[] =>
  !gorunen || typeof gorunen !== "object" ? [] : [...new Set(adimlar.flatMap((a) => a.kartlar))].flatMap((id) => { const de = id.startsWith("lx:") ? gorunen[id] : undefined; return typeof de === "string" && de ? [de] : []; });

/**
 * Altın ustalığın eşiği (PM-191 eki md. 1): `policy.altin` (PM kararı bekliyor; yoksa altın yok). Yalnız e2e paketinde
 * `sessionStorage["e2e-altin"]` (JSON `{ uretim_min, hata_max }`) görsel durumu sınamak için geçersiz kılar; üretimde okunmaz.
 */
export function altinPolitikasi(): AltinPolitikasi | null {
  if (import.meta.env.MODE === "e2e") { try { const x = JSON.parse(sessionStorage.getItem("e2e-altin") ?? "null") as AltinPolitikasi | null; if (x && typeof x.uretim_min === "number") return x; } catch { /* yok */ } }
  const p = (POLICY as { altin?: AltinPolitikasi }).altin;
  return p && typeof p.uretim_min === "number" && typeof p.hata_max === "number" ? p : null;
}

/**
 * PM-192 (PM P2-c): özet kaydın göçlü hâlinden (`kayitGoc`, saf; yazmaz): güncellemeden sonraki ilk açılışta Bugün ve Yol, Akış
 * açılmadan da Akış'ın göreceği parçayı ve "durak k/N"yi gösterir. Tanınmayan ya da bozuk plan özet vermez (gün başlamamış gibi).
 */
export async function akisOzetleri(gunler: number[]): Promise<Map<number, AkisOzet>> {
  const k = await Promise.all(gunler.map((g) => getMeta<unknown>(`akis:${g}`)));
  return new Map(gunler.flatMap((g, i) => { const y = kayitGoc(k[i]).kayit; return y ? [[g, akisOzeti(y)] as const] : []; }));
}

/**
 * Kaydı olmayan akış günü ısınmayla mı başlayacak (inceleme #282 P1-1): planlayıcının kuralı (`akis.ts` ısınma) — önceki günlerin
 * kartlarından vadesi gelmişlerin sayısı halka payını (`halka sayısı × halka_tekrar[0]`) aşıyor. Önceki kartlar paket özetinden
 * (`index.m1[].kartlar`); sözlük yüklenmez. Planlayıcının K(t)'sine yakın bir sayım (aynı vadeli kart kümesi, cihazdaki kayıtlar).
 */
export async function isinmaVar(g: Pick<Gun, "day" | "halkalar">, ozet: readonly { day: number; kartlar: string[] }[], simdi = new Date()): Promise<boolean> {
  const halka = g.halkalar?.length ?? 0;
  if (!halka) return false;
  const ids = [...new Set(ozet.filter((x) => x.day < g.day).flatMap((x) => x.kartlar))];
  if (!ids.length) return false;
  const vade = (it: LearnerItem) => Math.min(...[it.passive?.fsrs?.due, it.active?.fsrs?.due].filter((d): d is string => !!d).map((d) => +new Date(d)));
  const vadeli = [...(await itemsMap(ids)).values()].filter((it) => it.kind === "lexeme" && vade(it) <= +simdi).length;
  return vadeli > halka * POLICY.akis.halka_tekrar[0]!;
}
