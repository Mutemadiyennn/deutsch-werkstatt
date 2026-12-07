/**
 * Kitap dizini (K-5 md. 2): gizli rafta `kitap/dizin.json`. İstemci hangi ünitenin hazır olduğunu yalnız buradan öğrenir
 * (ünite başına ayrı istek yok). Raftaki `araclar/kitap_dizin.py` üretir. Paketi olmayan ünite de satır olarak durur
 * (`paket: false`): harita onu "yakında" gösterir.
 */
import { z } from "zod";

export const KITAP_DIZIN_YOLU = "kitap/dizin.json";
/** İki hat: A1 14 ders (ana hat), A2 20 ünite (ikinci hat) */
export const KITAP_HATLARI = { A1: 14, A2: 20 } as const;
export type KitapSeviye = keyof typeof KITAP_HATLARI;

export const DizinGun = z.object({ gun: z.number().int().positive(), rol: z.string(), adim: z.number().int().min(0), dakika: z.number().int().min(0) }).strict();
export const DizinUnite = z.object({
  seviye: z.enum(["A1", "A2"]), unite: z.number().int().min(1).max(20), baslik_de: z.string(), paket: z.boolean(),
  /** paketin özeti (yalnız `paket: true`) */
  gunler: z.array(DizinGun).optional(), adim: z.number().int().min(0).optional(), dakika: z.number().int().min(0).optional(),
  /** indirilecek dosya sayısı ve toplam boyutu (MB, bir ondalık) */
  dosya: z.number().int().min(0).optional(), mb: z.number().min(0).optional(),
  ozet: z.object({ bolum: z.number().int().min(0), kelime: z.number().int().min(0), hedef: z.number().int().min(0) }).strict().optional(),
  /** K-12: ünitenin kitaptaki açılış görseli (rafta sayfa görüntüsü + kırpım kutusu [x, y, en, boy], sayfanın oranı) */
  kapak: z.object({ yol: z.string().min(1), kutu: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1)]) }).strict().optional(),
  /** K-6c2: rafta tekrar dosyası (`kitap/tekrar/<sv>-uNN.json`) var; istemci dosyayı yalnız o zaman ister (olmayan dosyaya istek yok) */
  tekrar: z.boolean().optional(),
  tekrar_ozet: z.object({ kelime: z.number().int().min(0), kalip: z.number().int().min(0) }).strict().optional()
}).strict();
export const KitapDizin = z.object({ surum: z.literal(1), uniteler: z.array(DizinUnite) }).strict();
export type DizinGun = z.infer<typeof DizinGun>;
export type DizinUnite = z.infer<typeof DizinUnite>;
export type KitapDizin = z.infer<typeof KitapDizin>;
