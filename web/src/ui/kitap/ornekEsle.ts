/**
 * Sahte ünite (K-128): sağ tarafı tam cevap cümlesi olan bir eşleştirme adımı (sorular solda, cevaplar sağda). Sağ küme tek sütun,
 * kartlar sol öğelerle aynı punto, yazı karttan taşmaz. Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/9/A`.
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const ADIMLAR: Adim[] = [
  { id: "kb-09-A-1", kaynak: "kb", sayfa: 90, kutu: [0.06, 0.30, 0.88, 0.20], evre: "girdi", kulvar: "girdi", sure_sn: 120,
    yonerge_de: "Welche Antwort passt? Ordnen Sie zu.", yonerge_tr: "Hangi cevap hangi soruya uyuyor? Eşleştir.",
    govde: { tur: "esle",
      sol: ["Wann fährt der nächste Bus zum Bahnhof?", "Haben Sie am Freitagnachmittag noch einen Termin frei?", "Wie lange dauert die Reparatur ungefähr?",
        "Können Sie mir bitte die Rechnung per E-Mail schicken?", "Wo kann ich mein Fahrrad abstellen?", "Möchten Sie Ihren Kaffee mit Milch?"],
      sag: ["In zehn Minuten, aber heute fährt er nur bis zur Brücke.", "Leider nicht, aber am Montagmorgen um neun Uhr geht es.",
        "Ungefähr zwei Tage, wenn wir die Teile schon haben.", "Natürlich, ich brauche nur noch Ihre Adresse.",
        "Hinter dem Haus gibt es einen überdachten Platz.", "Nein danke, lieber schwarz und ohne Zucker."],
      ciftler: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5]] } }
];

export const ORNEK_ESLE: Paket = {
  surum: 1, seviye: "A2", unite: 9, baslik_de: "Fragen und Antworten", hedefler_tr: ["Bugün sorulara uygun cevabı bulacağız."],
  gunler: [{ gun: 1, rol: "A", adimlar: ADIMLAR.map((a) => a.id) }],
  bolumler: [{ harf: "A", baslik_de: "Im Alltag", kb_sayfa: [90], ub_sayfa: [], adimlar: ADIMLAR }],
  kelimeler: []
};
