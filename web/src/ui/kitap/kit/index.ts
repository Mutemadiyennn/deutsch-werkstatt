/** Hedef kiti (K-13): yeni ekranlar yalnız buradan kurulur; eksik parça buraya eklenir. */
export { almancaBoyut, dugmeBoyut, BASAMAKLAR, type AlmancaBaglam, type BoyutSonuc } from "./almancaBoyut.ts";
export { AlmancaMetin, AyniBoy } from "./AlmancaMetin.tsx";
export { UstSira, SeriRozeti, Yonerge, AnaEylem, IkincilDugme, Cip, Karo, Yuva, IsaretKelime, BoslukYeri, Secenek, Secenekler, PuanHapi, SayiKutusu } from "./parcalar.tsx";
export type { UstSiraP, EylemTur, CipTur, KaroDurum, YuvaDurum, IsaretDurum, SecenekDurum, Veri, SayiRenk } from "./parcalar.tsx";
export { Yuz, Balon, KonusanSeridi, SesKahramani, SahneSeridi, SonucCekmecesi, Mikrofon, Konfeti, dalga } from "./sahne.tsx";
export type { Rol, BalonHal, SonucTur, MikHal } from "./sahne.tsx";
export { Kagit, MetinParcasi, MetinSimdi, KagitNotu, KuralKarti, KuralOrnegi, KuralMaddeleri, OncekiYaziKarti, OncekiYaziGorunum, type ParcaDurum } from "./kagit.tsx";
export { SohbetKutusu, SohbetSatiri, SiraBalonu, ListeKutusu, ListeMaddesi, MaddeCercevesi, Tablo, TabloSatiri, TabloHucre, TabloCercevesi } from "./baglam.tsx";
export { AdimMenusu, type HataKaydet } from "./HataBildir.tsx";
export { PayHalka, HazirNot, HAZIR_NOT } from "./PayHalka.tsx";
export { OgretmeneSor, sorHali, UZUN_SURUYOR_MS, type SorHal } from "./OgretmeneSor.tsx";
export { TaniMikrofonu, MIK_IZIN_ANAHTAR } from "./TaniMikrofonu.tsx";
export { AyarBasligi, AyarGrubu, AyarSatiri, Bolumlu, Anahtar, PayCubugu, type AltTon } from "./ayar.tsx";
export { OyunSeridi, SureHalkasi } from "./oyun.tsx";
export { TekrarSayilari, TekrarSayi, TekrarMerdiven, TekrarCizgi, DersCipi, TekrarBolumu, type TekrarRenk, type DersCipTur } from "./tekrar.tsx";
