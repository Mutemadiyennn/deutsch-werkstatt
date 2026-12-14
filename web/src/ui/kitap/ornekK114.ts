/**
 * Sahte ünite (K-114): oynatıcı kusurları 5'in ekran parçaları. (1) liste görünümlü boşlukta uzun sözcüklü cümle (md. 5) ve aynı cümlenin
 * iki boşluğu ayrı madde (md. 4); (2) uzun işaretle metni: üç kısa konuşma (md. 8); (3) kısa işaretle metni (punto değişmez); (4) yedi
 * seçenekten uzun seçim listesi (md. 6, küçük ekranda alt kenar solar). Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı.
 * Adres: `#/kitap/ornek/11/A`.
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const ADIMLAR: Adim[] = [
  { id: "ub-11-A-1", kaynak: "ub", evre: "alistir", kulvar: "dil", sure_sn: 90,
    yonerge_de: "Ergänzen Sie.", yonerge_tr: "[biçim: liste] Cümleyi tamamla.",
    govde: { tur: "bosluk", ogeler: [
      { no: "1", once: "Ich suche meine Krankenversicherungskarte. Sie ist nicht in der", sonra: ".", kabul: ["Tasche"] },
      { no: "2", once: "a – Das ist", sonra: "Schlüssel.", kabul: ["mein"] },
      { no: "3", once: "a – Das ist mein Schlüssel und das ist", sonra: "Fahrrad.", kabul: ["mein"] }
    ], havuz: ["Tasche", "mein"] } },
  { id: "ub-11-A-2", kaynak: "ub", evre: "girdi", kulvar: "dil", sure_sn: 90,
    yonerge_de: "Markieren Sie: Wen?/Was?", yonerge_tr: "[biçim: metin] Kimi, neyi sorusunun cevabını işaretle.",
    govde: { tur: "metinde_isaretle", metin_de: "Siehst du den Hund von nebenan? – Ja, ich sehe den Hund. Und? Wie ist die Suppe? – Die Gemüsesuppe ist sehr gut. Guten Tag. Ich nehme gern den Bürostuhl. – Gern, der Bürostuhl kostet zwanzig Euro.", hedefler: ["den Hund", "den Bürostuhl"] } },
  { id: "ub-11-A-3", kaynak: "ub", evre: "girdi", kulvar: "dil", sure_sn: 40,
    yonerge_de: "Markieren Sie: Wen?/Was?", yonerge_tr: "[biçim: metin] Neyi sorusunun cevabını işaretle.",
    govde: { tur: "metinde_isaretle", metin_de: "Ich trinke den Tee mit Milch.", hedefler: ["den Tee"] } },
  { id: "ub-11-A-4", kaynak: "ub", evre: "alistir", kulvar: "dil", sure_sn: 40,
    yonerge_de: "Was passt?", yonerge_tr: "[biçim: liste] Doğru olanı seç.",
    govde: { tur: "sec", ogeler: [
      { no: "1", soru_de: "Wann beginnt der Kurs?", secenekler: ["um acht Uhr", "im Park", "mit dem Bus", "sehr gern", "am Tisch", "zu Hause", "mit Brot", "für zwei"], dogru: [0] }
    ] } }
];

export const ORNEK_K114: Paket = {
  surum: 1, seviye: "A1", unite: 11, baslik_de: "Im Alltag", hedefler_tr: ["Bugün gündelik cümleleri tamamlayıp okuyacağız."],
  gunler: [{ gun: 1, rol: "A", adimlar: ADIMLAR.map((a) => a.id) }],
  bolumler: [{ harf: "A", baslik_de: "Alltag", kb_sayfa: [], ub_sayfa: [], adimlar: ADIMLAR }],
  kelimeler: []
};
