/**
 * Kitap paketi sözleşmesinin (`packages/shared/src/kitap.ts`) web tarafındaki tek giriş noktası (K-4b): `@dw/shared`'in
 * `kitap` ad alanından (`m1.ts`'teki `Bolum` ve `Medya` adlarıyla çakışmasın diye ad alanıyla dışa aktarılır).
 */
import { kitap } from "@dw/shared";

export const { Paket, Adim, Govde, KAPALI_TURLER, BOLUM_HARF, ADIM_ID } = kitap;
export const KitapBolum = kitap.Bolum;
export type Paket = kitap.Paket;
export type Adim = kitap.Adim;
export type Govde = kitap.Govde;
export type KitapBolumT = Paket["bolumler"][number];
export type BolumHarf = KitapBolumT["harf"];
