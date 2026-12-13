/**
 * Cihazdaki veritabanı (IndexedDB, Dexie) — v2 verisinin tek doğruluk kaynağı.
 * Firestore eşitlemesi sonraki fazda (BLUEPRINT T11); her kayıtta `u` (değişiklik zamanı) bunun için tutulur.
 */
import Dexie, { type Table } from "dexie";
import { Profile, defaultProfile, migrateDomainPriority, type AnswerClaim, type Assessment, type FocusDay, type LearnerItem, type PersonalWord, type ScenarioProgress } from "@dw/shared";
import type { Runtime } from "../core/focus.ts";

interface Meta { key: string; value: unknown }

export class DwDB extends Dexie {
  meta!: Table<Meta, string>;
  profile!: Table<Profile, string>;
  items!: Table<LearnerItem, string>;
  focusDays!: Table<FocusDay, string>;
  assess!: Table<Assessment, string>;
  scenarios!: Table<ScenarioProgress, string>;
  claims!: Table<AnswerClaim, number>;
  personal!: Table<PersonalWord, string>;
  aicache!: Table<{ key: string; value: unknown; at: number }, string>;
  constructor(name = "dw2") {
    super(name);
    this.version(1).stores({
      meta: "&key",
      profile: "&id",
      items: "&itemId, kind, inBank, u",
      focusDays: "&date, u",
      assess: "&id, startedAt, type"
    });
    // v2: oynatıcı (senaryo ilerlemesi), "benim cevabım da doğru" kuyruğu, kişisel kelimeler (K3), yapay zekâ önbelleği
    this.version(2).stores({
      scenarios: "&scenarioId, u",
      claims: "++id, at, scenarioId",
      personal: "&id, at",
      aicache: "&key, at"
    });
  }
}

export let db = new DwDB();
/** Testler için ayrı veritabanı */
export function useDb(d: DwDB) { db = d; }

export async function getProfile(): Promise<Profile> {
  const p = await db.profile.get("me");
  if (p) {
    const r = Profile.safeParse(p);
    if (r.success) {
      // 13 → 20 alan geçişi (PEDAGOGY §4)
      const pr = migrateDomainPriority(r.data.domains.priority);
      if (pr.join() !== r.data.domains.priority.join()) { r.data.domains.priority = pr; await db.profile.put(r.data); }
      // K-46b md. 4: eski "Yavaş" hızı (0,5 · 0,4) okunurken yeni seçeneğe taşındı; taşınan değer kayda da yazılır
      else if ((p as Partial<Profile>).listening?.slowRate !== r.data.listening.slowRate) await db.profile.put(r.data);
      return r.data;
    }
    // şema bozulmuşsa: önce eski kayıt yedeklenir (A12: veri kaybı yok), sonra bilinen alanlar korunarak varsayılanla birleştirilir
    await db.meta.put({ key: `profileBackup:${Date.now()}`, value: structuredClone(p) });
    const merged = Profile.safeParse({ ...defaultProfile(), ...p, focus: { ...defaultProfile().focus, ...(p as any).focus } });
    if (merged.success) { await db.profile.put(merged.data); return merged.data; }
    // birleştirme de olmuyorsa kurulumu bitmiş öğrenci kuruluma geri atılmaz: onboardedAt, ad ve hitap taşınır
    const d0 = defaultProfile(); const old = p as Partial<Profile>;
    const keep = Profile.safeParse({ ...d0, ...(old.onboardedAt ? { onboardedAt: old.onboardedAt } : {}), ...(old.displayName ? { displayName: old.displayName } : {}), ...(old.address ? { address: old.address } : {}) });
    const v = keep.success ? keep.data : d0;
    await db.profile.put(v); return v;
  }
  const d = defaultProfile();
  await db.profile.put(d);
  return d;
}
export async function saveProfile(p: Profile): Promise<Profile> {
  const v = Profile.parse(p);
  await db.profile.put(v);
  return v;
}

export async function getMeta<T>(key: string): Promise<T | undefined> { return (await db.meta.get(key))?.value as T | undefined; }
export async function setMeta(key: string, value: unknown) { await db.meta.put({ key, value }); }
export async function delMeta(key: string) { await db.meta.delete(key); }
/** meta anahtarı önekiyle bütün kayıtları siler (ör. kapalı raf önbelleği "raf:depo:") */
export async function delMetaPrefix(prefix: string) { await db.meta.where("key").startsWith(prefix).delete(); }
/** Bu zamandan sonra ilk kez tanıtılan (pasif) öğeler: gün sonu özetinde "yeni anladığın kelimeler" (#58 B3) */
/**
 * B5 (inceleme #146 P1-2): bugün (yerel gün) BAHÇEDE cevaplanmış kartlar. Seviye tespiti ve senaryo da kart yazar; onlar sayılmaz.
 * Bahçe her cevapta kartı `bahce:gorulen:<YYYY-MM-DD>` listesine ekler.
 */
const yerel = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const bahceGorulenAnahtari = (now = new Date()) => `bahce:gorulen:${yerel(now)}`;
let bahceKuyruk: Promise<unknown> = Promise.resolve();
export function bahceGorulenEkle(lexId: string, now = new Date()): Promise<void> {
  const p = bahceKuyruk.then(async () => {
    const k = bahceGorulenAnahtari(now), l = (await getMeta<string[]>(k)) ?? [];
    if (!l.includes(lexId)) await setMeta(k, [...l, lexId]);
  });
  bahceKuyruk = p.catch(() => {});
  return p;
}
export async function bugunGorulenler(now = new Date()): Promise<Set<string>> {
  await bahceKuyruk;
  return new Set((await getMeta<string[]>(bahceGorulenAnahtari(now))) ?? []);
}
export async function tanitilanlar(sonra: string): Promise<LearnerItem[]> { return db.items.filter((it) => (it.firstAt?.passive ?? "") >= sonra).toArray(); }

export async function saveFocus(day: FocusDay, rt: Runtime, previous?: FocusDay) {
  await db.transaction("rw", db.focusDays, db.meta, async () => {
    if (previous) await db.focusDays.put(structuredClone(previous));
    await db.focusDays.put(structuredClone(day));
    await db.meta.put({ key: "focusRuntime", value: structuredClone(rt) });
  });
}
export async function loadFocus(date: string): Promise<{ day?: FocusDay; rt?: Runtime }> {
  return { day: await db.focusDays.get(date), rt: await getMeta<Runtime>("focusRuntime") };
}
export async function focusRange(from: string, to: string): Promise<FocusDay[]> {
  return db.focusDays.where("date").between(from, to, true, true).toArray();
}

export async function saveAssessment(a: Assessment) { await db.assess.put(structuredClone(a)); }
export async function latestPlacement(): Promise<Assessment | undefined> {
  const all = await db.assess.where("type").equals("placement").toArray();
  return all.filter((a) => a.finishedAt).sort((a, b) => (b.finishedAt! > a.finishedAt! ? 1 : -1))[0];
}
export async function openAssessment(): Promise<Assessment | undefined> {
  const all = await db.assess.toArray();
  return all.filter((a) => !a.finishedAt).sort((a, b) => (b.startedAt > a.startedAt ? 1 : -1))[0];
}

export async function putItems(list: LearnerItem[]) { if (list.length) await db.items.bulkPut(list.map((x) => structuredClone(x))); }
export async function itemsMap(ids: string[]): Promise<Map<string, LearnerItem>> {
  const got = await db.items.bulkGet(ids);
  return new Map(got.filter((x): x is LearnerItem => !!x).map((x) => [x.itemId, x]));
}
export async function bankItems(limit = 50): Promise<LearnerItem[]> {
  const all = await db.items.toArray();
  return all.filter((i) => i.inBank).sort((a, b) => b.u - a.u).slice(0, limit);
}
export async function itemStats() {
  const all = await db.items.toArray();
  return {
    total: all.length,
    passiveKnown: all.filter((i) => i.passive.ok > 0).length,
    activeKnown: all.filter((i) => i.active.ok > 0).length,
    bank: all.filter((i) => i.inBank).length,
    durable: all.filter((i) => i.durable).length
  };
}

/** Bütün v2 verisinin dışa aktarımı (yedek) */
export async function exportAll() {
  return {
    format: "deutsch-werkstatt-v2",
    exportedAt: new Date().toISOString(),
    profile: await db.profile.toArray(),
    items: await db.items.toArray(),
    focusDays: await db.focusDays.toArray(),
    assess: await db.assess.toArray(),
    scenarios: await db.scenarios.toArray(),
    personal: await db.personal.toArray(),
    claims: await db.claims.toArray(),
    /** K-69: yedeğin alındığı andaki rafın yayın damgası ("<kısa kimlik> · <gün.ay saat> UTC"; adres ve anahtar değil) */
    raf: (await getMeta<string>("raf:damga").catch(() => undefined)) ?? null
  };
}

/* ---------- oynatıcı ---------- */
export async function getScenarioProgress(id: string): Promise<ScenarioProgress> {
  return (await db.scenarios.get(id)) || { scenarioId: id, done: [], support: 3, runs: [], u: 0 };
}
export async function saveScenarioProgress(p: ScenarioProgress) { await db.scenarios.put(structuredClone({ ...p, u: Date.now() })); }
export async function getItem(id: string) { return db.items.get(id); }
export async function putItem(it: LearnerItem) { await db.items.put(structuredClone(it)); }
export async function addClaim(c: AnswerClaim) { await db.claims.add(c); }
/** Aynı madde ve aynı cevap için tek itiraz kaydı (devam eden provada önceki düğümlerin itirazı yeniden yazılmaz; inceleme #341) */
export async function addClaimTekil(c: AnswerClaim) {
  const var_ = (await db.claims.toArray()).some((x) => x.scenarioId === c.scenarioId && x.itemId === c.itemId && x.answer === c.answer);
  if (!var_) await db.claims.add(c);
}
export async function addPersonal(w: PersonalWord) { await db.personal.put(w); }
export async function personalWords() { return (await db.personal.toArray()).sort((a, b) => (a.at < b.at ? 1 : -1)); }
export async function dueItems(path: "passive" | "active", now = new Date(), limit = 50): Promise<LearnerItem[]> {
  const all = await db.items.toArray();
  return all.filter((i) => { const s = path === "passive" ? i.passive : i.active; return s.fsrs && new Date(s.fsrs.due) <= now; }).slice(0, limit);
}
export async function cacheGet<T>(key: string, maxAgeMs = 30 * 86400_000): Promise<T | undefined> {
  const r = await db.aicache.get(key);
  return r && Date.now() - r.at < maxAgeMs ? (r.value as T) : undefined;
}
export async function cachePut(key: string, value: unknown) { await db.aicache.put({ key, value, at: Date.now() }); }
/** meta anahtarı önekiyle (ör. "ders:") bütün kayıtlar */
export async function metaPrefix<T>(prefix: string): Promise<{ key: string; value: T }[]> {
  return (await db.meta.where("key").startsWith(prefix).toArray()) as { key: string; value: T }[];
}
