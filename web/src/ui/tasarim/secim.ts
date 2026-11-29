/**
 * Aşama A tasarım temeli (A0; PM-198, D-131): bileşenlerin saf seçim kuralları. Görünüm yok, durum yok; birim testli
 * (`secim.test.ts`). Bileşenler (`brezi.tsx`, `karakter.tsx`, `parcalar.tsx`) yalnız bu sonuçları çizer.
 */

/* ---------- Kalıcı 12 karakter (WORLD.md; içerikteki konuşan kimliği `ch:<ad>`) ---------- */
/** taslaktaki çizim anahtarı → WORLD kimliği. Çizim anahtarı yalnız `karakterVeri.tsx` içinde kullanılır. */
export const KARAKTERLER = [
  { kim: "ch:brandl", cizim: "rosa", ad: "Frau Brandl" },
  { kim: "ch:weber", cizim: "weber", ad: "Dr. Weber" },
  { kim: "ch:huber", cizim: "huber", ad: "Frau Huber" },
  { kim: "ch:lechner", cizim: "tobi", ad: "Tobi" },
  { kim: "ch:aksoy", cizim: "derya", ad: "Derya" },
  { kim: "ch:wimmer", cizim: "wimmer", ad: "Herr Wimmer" },
  { kim: "ch:stadler", cizim: "gerti", ad: "Frau Stadler" },
  { kim: "ch:petrovic", cizim: "luka", ad: "Luka" },
  { kim: "ch:kraus", cizim: "basti", ad: "Basti" },
  { kim: "ch:pichler", cizim: "pichler", ad: "Herr Pichler" },
  { kim: "ch:schneider", cizim: "anja", ad: "Frau Schneider" },
  { kim: "ch:popescu", cizim: "ioana", ad: "Ioana" }
] as const;
export type KarakterKimlik = (typeof KARAKTERLER)[number]["kim"];
export type CizimAnahtari = (typeof KARAKTERLER)[number]["cizim"];
export type Karakter = (typeof KARAKTERLER)[number];

/** Konuşan kimliğinden karakter: `ch:huber`, `huber` (büyük/küçük harf ve boşluk önemsiz). Bilinmeyen kimlik → null (nötr yüz). */
export function karakterBul(kim: string | null | undefined): Karakter | null {
  if (!kim) return null;
  const k = kim.trim().toLowerCase();
  const tam = k.startsWith("ch:") ? k : `ch:${k}`;
  return KARAKTERLER.find((c) => c.kim === tam) ?? null;
}

export type YuzHal = "normal" | "konusuyor" | "gulumsuyor";

/* ---------- Brezi ---------- */
export type BreziPoz = "bekleyen" | "isaretEden" | "sevinen" | "cesaretVeren" | "dinleyen";
export type Yon = "sol" | "sag";
/** çizimdeki iç ad (taslak `parca.js` breziA) */
export type BreziCizim = "bekleyen" | "isaret" | "sevinen" | "cesaret" | "dusunen";
const POZ_CIZIM: Record<BreziPoz, BreziCizim> = { bekleyen: "bekleyen", isaretEden: "isaret", sevinen: "sevinen", cesaretVeren: "cesaret", dinleyen: "dusunen" };
/** bu boyda ve altında sade sürüm: tuz taneleri, parıltı ve göz ışığı çizilmez, çizgi kalınlaşır (taslak G2: 24/32 px) */
export const BREZI_SADE_BOY = 32;
export const BREZI_EN_KUCUK = 16;

export function breziSecim(poz: BreziPoz = "bekleyen", boy = 64, yon: Yon = "sag") {
  const b = Math.max(BREZI_EN_KUCUK, Math.round(Number.isFinite(boy) ? boy : 64));
  // yalnız işaret eden yöne bakar; çizim sağa işaret eder, "sol" aynalanır
  return { cizim: POZ_CIZIM[poz] ?? "bekleyen", boy: b, sade: b <= BREZI_SADE_BOY, ayna: poz === "isaretEden" && yon === "sol" };
}

/* ---------- Mikrofon düğmesi ---------- */
export type MikDurum = "bos" | "dinliyor" | "isliyor" | "hata";
export function mikrofonMetni(durum: MikDurum) {
  switch (durum) {
    case "dinliyor": return { etiket: "Dinliyorum", aria: "Konuşmayı bitir", basili: true, mesgul: false, simge: "dur" as const };
    case "isliyor": return { etiket: "Bir saniye", aria: "Söylediğin işleniyor", basili: false, mesgul: true, simge: "mik" as const };
    case "hata": return { etiket: "Duyamadım. Bir daha dene.", aria: "Yeniden konuş", basili: false, mesgul: false, simge: "mik" as const };
    default: return { etiket: "Dokun ve söyle", aria: "Konuşmaya başla", basili: false, mesgul: false, simge: "mik" as const };
  }
}

/* ---------- Geri bildirim paneli ---------- */
export type GeriBildirimTur = "dogru" | "yanlis" | "yakin" | "denetlenemedi";
/** başlık taslaktaki sözle (G3 c): "Az kaldı" yalnız yakın cevapta; tamamen yanlışta "Olmadı, birlikte bakalım" */
export function geriBildirimBasligi(tur: GeriBildirimTur) {
  switch (tur) {
    case "dogru": return { baslik: "Çok iyi! Tam böyle söylenir.", sinif: "ok", simge: "tik" as const, rol: "status" as const };
    case "yakin": return { baslik: "Az kaldı", sinif: "bad", simge: "kapat" as const, rol: "alert" as const };
    case "yanlis": return { baslik: "Olmadı, birlikte bakalım", sinif: "bad", simge: "kapat" as const, rol: "alert" as const };
    default: return { baslik: "Bunu şimdi denetleyemedim", sinif: "notr", simge: "soru" as const, rol: "status" as const };
  }
}

/* ---------- Konuşma balonu ---------- */
export type BalonKimin = "karakter" | "ogrenci";
export type BalonDurum = "normal" | "bos" | "yaziliyor" | "dogru" | "yanlis";
export const BALON_YER_TUTUCU = "Cevabın burada görünecek";
