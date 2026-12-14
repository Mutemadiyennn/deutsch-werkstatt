/**
 * Sahte ünite (K-108): oynatıcı kusurları 4'ün üç parçası. (1) dar satır başında uzun Almanca sözcük (ızgaralı tablo); (2) metni olmayan
 * bilgi adımı; (3) metinde işaretle (kısa sözcükler, işaretler). Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/10/A`.
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const YER = ["Küche", "Wohnzimmer", "Bad"];
const ADIMLAR: Adim[] = [
  { id: "kb-10-A-1", kaynak: "kb", evre: "alistir", kulvar: "dil", sure_sn: 60,
    yonerge_de: "Wo steht das? Ordnen Sie zu.", yonerge_tr: "[biçim: tablo] Her eşya hangi odada? Doğru sütunu seç.",
    govde: { tur: "sec", ogeler: [
      { no: "1", soru_de: "die Spülmaschine", secenekler: YER, dogru: [0] },
      { no: "2", soru_de: "das Bücherregal", secenekler: YER, dogru: [1] },
      { no: "3", soru_de: "der Sessel", secenekler: YER, dogru: [1] },
      { no: "4", soru_de: "die Handtuchstange", secenekler: YER, dogru: [2] }
    ] } },
  { id: "ek-10-TEST-01", kaynak: "ek", evre: "test", kulvar: "dil", sure_sn: 30,
    yonerge_tr: "[biçim: metin] Kısa test iki bölüm: kelime ve iletişim.", govde: { tur: "bilgi" } },
  { id: "kb-10-A-2", kaynak: "kb", evre: "girdi", kulvar: "girdi", sure_sn: 90,
    yonerge_de: "Lesen Sie. Markieren Sie die Zeiten.", yonerge_tr: "[biçim: metin] Notta iki saati işaretle.",
    govde: { tur: "metinde_isaretle", metin_de: "Hallo zusammen,\nes gibt ab § 1 neue Regeln im Hof: Wir treffen uns um acht Uhr am Tor, und es ist um zehn Uhr zu Ende. Bitte bringt ein Glas mit.\nViele Grüße", hedefler: ["acht", "zehn"] } }
];

export const ORNEK_K108: Paket = {
  surum: 1, seviye: "A1", unite: 10, baslik_de: "Im Haus", hedefler_tr: ["Bugün evdeki eşyaları ve saatleri okuyacağız."],
  gunler: [{ gun: 1, rol: "A", adimlar: ADIMLAR.map((a) => a.id) }],
  bolumler: [{ harf: "A", baslik_de: "Wohnen", kb_sayfa: [], ub_sayfa: [], adimlar: ADIMLAR }],
  kelimeler: []
};
