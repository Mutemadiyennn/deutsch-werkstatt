/**
 * Kitap paketi sözleşmesinin (`packages/shared/src/kitap.ts`) web tarafındaki tek giriş noktası. Sözleşme henüz
 * `@dw/shared` dizininden dışa aktarılmıyor (`m1.ts`'teki `Bolum` ve `Medya` adlarıyla çakışır); K-3 dışa aktarımı
 * kurunca yalnız bu dosya değişir.
 */
export { Paket, Adim, Govde, Bolum as KitapBolum, KAPALI_TURLER, BOLUM_HARF, ADIM_ID } from "../../../packages/shared/src/kitap.ts";
import type { Paket } from "../../../packages/shared/src/kitap.ts";
export type KitapBolumT = Paket["bolumler"][number];
export type BolumHarf = KitapBolumT["harf"];
