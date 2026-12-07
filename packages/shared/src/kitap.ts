/**
 * Kitap paketi sözleşmesi (sürüm 1). K-3 bu dosyayı `packages/shared/src/kitap.ts` olarak AYNEN ekler; K-4 dosya yoksa
 * aynı baytlarla ekler (iki dalda aynı içerik çakışmaz). Değişiklik yalnız PM'den gelir. Tarif: PAKET-BICIMI.md.
 * 6 Aralık: adımda isteğe bağlı `gorunum` ve `oyun` (K-8a açık depoya aynı baytlarla taşır; eski paketler geçerli).
 * 7 Aralık: `yaz` gövdesinde isteğe bağlı `onceki` (K-23): öğrencinin yazdığı önceki adımın kimliği; metni yazma alanının üstünde durur.
 */
import { z } from "zod";

export const KITAP_SURUM = 1;
export const ADIM_ID = /^(kb|ub|ek)-\d{2}-[A-Za-z0-9._-]+$/;
const Oran = z.number().min(0).max(1);
export const Kulvar = z.enum(["girdi", "uretim", "dil", "akicilik"]);
export const Evre = z.enum(["isinma", "giris", "girdi", "kesfet", "otomatik", "alistir", "uret", "kapanis", "test"]);
export const Medya = z.object({ ses: z.string().optional(), video: z.string().optional(), altyazi: z.string().optional(), dokum_de: z.string().optional() }).strict();
export const Govde = z.discriminatedUnion("tur", [
  z.object({ tur: z.literal("bilgi"), metin_tr: z.string().optional() }).strict(),
  z.object({ tur: z.literal("bosluk"), ogeler: z.array(z.object({ no: z.string(), once: z.string().optional(), sonra: z.string().optional(), kabul: z.array(z.string().min(1)).min(1), bitisik: z.enum(["once", "sonra", "iki"]).optional() }).strict()).min(1), havuz: z.array(z.string()).optional() }).strict(),
  z.object({ tur: z.literal("sec"), ogeler: z.array(z.object({ no: z.string(), soru_de: z.string().optional(), secenekler: z.array(z.string()).min(2), dogru: z.array(z.number().int().min(0)).min(1) }).strict()).min(1) }).strict(),
  z.object({ tur: z.literal("esle"), sol: z.array(z.string()).min(2), sag: z.array(z.string()).min(2), ciftler: z.array(z.tuple([z.number().int(), z.number().int()])).min(1) }).strict(),
  z.object({ tur: z.literal("sirala"), parcalar: z.array(z.string()).min(2), dogru: z.array(z.number().int()).min(2) }).strict(),
  z.object({ tur: z.literal("metinde_isaretle"), metin_de: z.string().min(1), hedefler: z.array(z.string().min(1)).min(1) }).strict(),
  z.object({ tur: z.literal("dikte"), cumleler: z.array(z.string().min(1)).min(1) }).strict(),
  z.object({ tur: z.literal("tekrarla"), satirlar: z.array(z.string().min(1)).min(1) }).strict(),
  z.object({ tur: z.literal("yaz"), model_de: z.string().min(1), zorunlu: z.array(z.string()).optional(), kalip_de: z.array(z.string()).optional(), sorular_de: z.array(z.string().min(1)).optional(), onceki: z.string().regex(ADIM_ID).optional() }).strict(),
  z.object({ tur: z.literal("konus"), model_de: z.string().optional(), sorular_de: z.array(z.string()).optional() }).strict(),
  z.object({ tur: z.literal("partner"), durum_tr: z.string().min(1), rol_ogrenci_tr: z.string().min(1), rol_partner_tr: z.string().min(1), acilis_de: z.string().min(1), hedef_kalip_de: z.array(z.string()).min(1), en_az_tur: z.number().int().min(2) }).strict()
]);
export type Govde = z.infer<typeof Govde>;
/** K-8 (yalnız ekleme, isteğe bağlı): kitaptaki biçim ve oyun türü. Alan yoksa oynatıcı yönergenin başındaki `[biçim: …]` / `[oyun: …]` notunu okur. */
export const Gorunum = z.enum(["liste", "kart", "sohbet", "metin", "resimli", "tablo"]);
export const Oyun = z.enum(["bulmaca", "kelime_avi", "tahmin", "zincir", "anket", "resimde_bul", "kart", "hafiza", "sarki", "zar", "bingo", "domino", "quiz"]);
export const KAPALI_TURLER = ["bosluk", "sec", "esle", "sirala", "metinde_isaretle", "dikte"] as const;
export const Adim = z.object({
  id: z.string().regex(ADIM_ID), kaynak: z.enum(["kb", "ub", "ek"]), sayfa: z.number().int().positive().optional(),
  kutu: z.tuple([Oran, Oran, Oran, Oran]).optional(), evre: Evre, kulvar: Kulvar, sure_sn: z.number().int().positive(),
  yonerge_de: z.string().optional(), yonerge_tr: z.string().min(1), medya: Medya.optional(),
  uyarlama: z.object({ neden: z.enum(["sinif", "esli", "proje"]), not_tr: z.string().min(1) }).strict().optional(),
  puan: z.number().positive().optional(), zorluk: z.enum(["temel", "ileri"]).optional(), test_alani: z.enum(["kelime", "dilbilgisi", "iletisim"]).optional(),
  gorunum: Gorunum.optional(), oyun: Oyun.optional(), govde: Govde
}).strict();
export type Adim = z.infer<typeof Adim>;
/** A–E kitabın bölümleri. A1 kitabı: HIKAYE (foto-hikâye), OZET, ANTRENMAN (sesli antrenman), ARA (ara sayfa), ODAK. A2 kitabı: YAZIM;
 *  çift ünitelerde DERGI, KELIME, SINAV, BECERI. İkisinde TEST. */
export const BOLUM_HARF = ["HIKAYE", "A", "B", "C", "D", "E", "OZET", "ANTRENMAN", "ARA", "ODAK", "YAZIM", "TEST", "DERGI", "KELIME", "SINAV", "BECERI"] as const;
export const Bolum = z.object({
  harf: z.enum(BOLUM_HARF), baslik_de: z.string(), kb_sayfa: z.array(z.number().int()), ub_sayfa: z.array(z.number().int()),
  adimlar: z.array(Adim).min(1), test: z.object({ gecme_esigi: z.number().positive(), toplam: z.number().positive() }).strict().optional()
}).strict();
export const Kelime = z.object({ id: z.string(), de: z.string().min(1), artikel: z.enum(["der", "die", "das"]).optional(), cogul: z.string().optional(), tr: z.string().min(1), adres: z.string(), gecis: z.array(z.string()) }).strict();
export const Paket = z.object({
  surum: z.literal(KITAP_SURUM), seviye: z.enum(["A1", "A2"]), unite: z.number().int().min(1).max(20), baslik_de: z.string().min(1), hedefler_tr: z.array(z.string().min(1)).min(1),
  gunler: z.array(z.object({ gun: z.number().int().positive(), rol: z.string(), adimlar: z.array(z.string()).min(1) }).strict()).min(1),
  bolumler: z.array(Bolum).min(1), kelimeler: z.array(Kelime)
}).strict();
export type Paket = z.infer<typeof Paket>;
