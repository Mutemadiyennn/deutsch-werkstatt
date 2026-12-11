/**
 * Sahte ünite (K-41a, dil dengesi): A1 ders 2 kılığında üç adım. Almanca yönergeli iki kitap adımı (biri 20 kelimeden uzun)
 * ve 450 harfi aşan dört paragraflı Türkçe kart. Cümleler bu proje için yazıldı; hiçbir kitaptan alınmadı.
 * Adres: `#/kitap/ornek/7/A`.
 */
import type { Adim, Paket } from "../../core/kitapTur.ts";

const ADIMLAR: Adim[] = [
  { id: "kb-02-A-1", kaynak: "kb", sayfa: 12, evre: "girdi", kulvar: "girdi", sure_sn: 60,
    yonerge_de: "Hören Sie und ergänzen Sie.", yonerge_tr: "Dinle ve boşlukları doldur.", medya: { dokum_de: "Hallo, ich bin Lina. Ich komme aus Bremen." },
    govde: { tur: "bosluk", havuz: ["bin", "komme"], ogeler: [
      { no: "1", once: "Hallo, ich", sonra: "Lina.", kabul: ["bin"] },
      { no: "2", once: "Ich", sonra: "aus Bremen.", kabul: ["komme"] }] } },
  { id: "kb-02-A-2", kaynak: "kb", sayfa: 12, evre: "alistir", kulvar: "dil", sure_sn: 60,
    yonerge_de: "Lesen Sie die Nachrichten von Lina und Tarek noch einmal genau und ergänzen Sie dann die Sätze mit den Wörtern aus dem Kasten, die Sie schon kennen.",
    yonerge_tr: "Mesajları yeniden oku ve cümleleri kutudaki kelimelerle tamamla.",
    govde: { tur: "bosluk", havuz: ["wohne", "heiße"], ogeler: [
      { no: "1", once: "Ich", sonra: "Tarek.", kabul: ["heiße"] },
      { no: "2", once: "Ich", sonra: "in Kiel.", kabul: ["wohne"] }] } },
  { id: "ek-02-A-01", kaynak: "ek", evre: "kesfet", kulvar: "dil", sure_sn: 60, yonerge_tr: "Selamlaşmanın kurallarını oku.",
    govde: { tur: "bilgi", metin_tr: [
      "Almancada selam günün saatine göre değişir; sabah, öğlen ve akşam ayrı sözlerle selam verirsin ve karşındaki de aynı sözle karşılık verir.",
      "Resmî konuşmada soyadıyla ve Sie ile hitap edersin; arkadaşınla, ailenle ve çocuklarla ise adla ve du ile konuşursun.",
      "Akşam bir dükkâna girerken „Guten Abend!“ dersin; çıkarken de kısa bir vedayla ayrılırsın, satıcı da sana aynı biçimde karşılık verir.",
      "Bu kuralları bir kez öğrendiğinde, kursta, işte ve komşularınla ilk sözü rahatça sen söylersin; kimse yanlış bir hitapla şaşırmaz."
    ].join("\n") } }
];

export const ORNEK_DIL: Paket = {
  surum: 1, seviye: "A1", unite: 2, baslik_de: "Hallo!", hedefler_tr: ["Bugün selamlaşmayı ve kendimizi tanıtmayı öğreneceğiz."],
  gunler: [{ gun: 1, rol: "A", adimlar: ADIMLAR.map((a) => a.id) }],
  bolumler: [{ harf: "A", baslik_de: "Guten Tag!", kb_sayfa: [12], ub_sayfa: [], adimlar: ADIMLAR }],
  kelimeler: []
};
