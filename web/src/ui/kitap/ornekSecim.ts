/**
 * Sahte ünite (K-98): on seçenekli, iki doğrulu tek bir seçim adımı (çoklu seçimde "Kontrol et" düğmesi çıkar). "Kontrol et" düğmesi seçenekler çok olunca da görünür alanda kalmalı;
 * seçenek listesi kendi içinde kayar. Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/8/A`.
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const ADIMLAR: Adim[] = [
  { id: "kb-08-A-1", kaynak: "kb", sayfa: 80, kutu: [0.06, 0.30, 0.88, 0.20], evre: "girdi", kulvar: "girdi", sure_sn: 90,
    yonerge_de: "Wo kann man das kaufen? Kreuzen Sie an.", yonerge_tr: "Bunu nereden alabilirsin? Doğru olanları seç.",
    govde: { tur: "sec", ogeler: [
      { no: "1", soru_de: "Wo bekommt man frische Brötchen? Zwei Antworten sind richtig.", secenekler: [
        "in der kleinen Bäckerei gegenüber vom Bahnhof", "in der Apotheke an der Ecke", "auf dem Wochenmarkt vor dem alten Rathaus",
        "im Rathaus, zweiter Stock, Zimmer zwölf", "an der Tankstelle an der Landstraße", "in der Bank neben dem Supermarkt",
        "im Blumenladen", "in der Post", "im Schuhgeschäft in der Fußgängerzone", "in der Bibliothek der Volkshochschule"], dogru: [0, 2] }
    ] } }
];

export const ORNEK_SECIM: Paket = {
  surum: 1, seviye: "A2", unite: 8, baslik_de: "Einkaufen", hedefler_tr: ["Bugün nerede ne alınacağını konuşacağız."],
  gunler: [{ gun: 1, rol: "A", adimlar: ADIMLAR.map((a) => a.id) }],
  bolumler: [{ harf: "A", baslik_de: "Am Wochenende", kb_sayfa: [80], ub_sayfa: [], adimlar: ADIMLAR }],
  kelimeler: []
};
