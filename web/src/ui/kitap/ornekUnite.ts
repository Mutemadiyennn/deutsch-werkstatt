/**
 * Sahte örnek ünite (K-4): oynatıcının 11 gövde türünü uçtan uca sınamak ve ekran görüntüsü almak için. Cümleler bu
 * proje için yazıldı; hiçbir kitaptan alınmadı. Adres: `#/kitap/ornek/1/A` (ve `/TEST`). Gerçek paket gizli raftan gelir.
 */
import type { Paket } from "../../core/kitapTur.ts";

export const ORNEK_UNITE: Paket = {
  surum: 1, seviye: "A2", unite: 1,
  baslik_de: "Im Café",
  hedefler_tr: ["Kafede kibarca sipariş vermek", "Hesabı istemek ve ödemek"],
  gunler: [
    { gun: 1, rol: "A", adimlar: ["ek-01-A-01", "kb-01-A-1a", "kb-01-A-1b", "kb-01-A-2", "kb-01-A-3", "ub-01-1.1", "ub-01-1.2"] },
    { gun: 2, rol: "B", adimlar: ["kb-01-A-4", "kb-01-A-5", "ek-01-A-02", "ek-01-A-03", "kb-01-A-6", "kb-01-A-7", "kb-01-T-1", "kb-01-T-2"] }
  ],
  bolumler: [
    {
      harf: "A", baslik_de: "Was darf es sein?", kb_sayfa: [8, 9], ub_sayfa: [4],
      adimlar: [
        { id: "ek-01-A-01", kaynak: "ek", evre: "giris", kulvar: "dil", sure_sn: 40, yonerge_tr: "Kafede kibar istek böyle kurulur.",
          govde: { tur: "bilgi", metin_tr: "İstediğini „Ich hätte gern einen Kaffee.“ diye söylersin. Kısa ve kibardır; garson da „Gern!“ diye karşılık verir." } },
        { id: "kb-01-A-1a", kaynak: "kb", sayfa: 8, kutu: [0.06, 0.1, 0.88, 0.22], evre: "girdi", kulvar: "girdi", sure_sn: 90,
          yonerge_de: "Hören Sie und ergänzen Sie.", yonerge_tr: "Dinle ve konuşmadaki boşlukları doldur.",
          medya: { ses: "a2/ses/ornek-1-01.mp3", dokum_de: "Was möchten Sie trinken? Ich hätte gern einen Tee. Möchten Sie auch etwas essen?" },
          govde: { tur: "bosluk", ogeler: [
            { no: "1", once: "Kellnerin: Was", sonra: "Sie trinken?", kabul: ["möchten"] },
            { no: "2", once: "Gast: Ich", sonra: "gern einen Tee.", kabul: ["hätte"] },
            { no: "3", once: "Kellnerin:", sonra: "Sie auch etwas essen?", kabul: ["Möchten"] }
          ] } },
        { id: "kb-01-A-1b", kaynak: "kb", sayfa: 8, kutu: [0.06, 0.34, 0.88, 0.14], evre: "girdi", kulvar: "girdi", sure_sn: 60,
          yonerge_de: "Was passt?", yonerge_tr: "Doğru olanı seç.",
          govde: { tur: "sec", ogeler: [
            { no: "a", soru_de: "Ich ___ einen Kaffee, bitte.", secenekler: ["nehme", "nimmt", "nehmen"], dogru: [0] },
            { no: "b", soru_de: "Der Gast trinkt Tee.", secenekler: ["richtig", "falsch"], dogru: [0] }
          ] } },
        { id: "kb-01-A-2", kaynak: "kb", sayfa: 8, kutu: [0.06, 0.5, 0.42, 0.2], evre: "kesfet", kulvar: "dil", sure_sn: 60,
          yonerge_de: "Ordnen Sie zu.", yonerge_tr: "Kelimeyi anlamıyla buluştur.",
          govde: { tur: "esle", sol: ["der Tee", "die Rechnung", "der Kuchen", "das Wasser"], sag: ["çay", "hesap", "pasta", "su"], ciftler: [[0, 0], [1, 1], [2, 2], [3, 3]] } },
        { id: "kb-01-A-3", kaynak: "kb", sayfa: 9, kutu: [0.52, 0.12, 0.42, 0.18], evre: "otomatik", kulvar: "dil", sure_sn: 45,
          yonerge_de: "Bilden Sie einen Satz.", yonerge_tr: "Parçaları doğru sıraya koy.",
          govde: { tur: "sirala", parcalar: ["möchte", "Ich", "bezahlen.", "gern"], dogru: [1, 0, 3, 2] } },
        { id: "ub-01-1.1", kaynak: "ub", sayfa: 4, kutu: [0.08, 0.08, 0.84, 0.2], evre: "kesfet", kulvar: "dil", sure_sn: 60,
          yonerge_de: "Markieren Sie die Verben.", yonerge_tr: "Metindeki fiillere dokun.",
          govde: { tur: "metinde_isaretle", metin_de: "Am Samstag gehe ich mit meiner Schwester ins Café. Wir bestellen Kuchen und trinken Kaffee.", hedefler: ["gehe", "bestellen", "trinken"] } },
        { id: "ub-01-1.2", kaynak: "ub", sayfa: 4, kutu: [0.08, 0.32, 0.84, 0.16], evre: "alistir", kulvar: "dil", sure_sn: 60,
          yonerge_de: "Ergänzen Sie.", yonerge_tr: "Boşluğa uyan kelimeyi koy.",
          govde: { tur: "bosluk", havuz: ["gehen", "hört", "kommt"], ogeler: [
            { no: "a", once: "Wir", sonra: "heute ins Kino.", kabul: ["gehen"] },
            { no: "b", once: "Er", sonra: "gern Musik.", kabul: ["hört"] }
          ] } },
        { id: "kb-01-A-4", kaynak: "kb", sayfa: 9, kutu: [0.52, 0.34, 0.42, 0.12], evre: "alistir", kulvar: "girdi", sure_sn: 60,
          yonerge_de: "Hören Sie und schreiben Sie.", yonerge_tr: "Dinle ve duyduğun cümleyi yaz.",
          medya: { ses: "a2/ses/ornek-1-02.mp3" },
          govde: { tur: "dikte", cumleler: ["Die Rechnung, bitte.", "Ich zahle mit Karte."] } },
        { id: "kb-01-A-5", kaynak: "kb", sayfa: 9, kutu: [0.52, 0.5, 0.42, 0.12], evre: "otomatik", kulvar: "akicilik", sure_sn: 60,
          yonerge_de: "Hören Sie und sprechen Sie nach.", yonerge_tr: "Dinle ve aynısını söyle.",
          medya: { ses: "a2/ses/ornek-1-03.mp3" },
          govde: { tur: "tekrarla", satirlar: ["Ich hätte gern einen Tee.", "Zusammen oder getrennt?"] } },
        { id: "ek-01-A-02", kaynak: "ek", evre: "uret", kulvar: "uretim", sure_sn: 180,
          yonerge_de: "Schreiben Sie eine Bestellung.", yonerge_tr: "Kafede ne istediğini iki cümleyle yaz.",
          govde: { tur: "yaz", model_de: "Ich hätte gern einen Kaffee und ein Stück Kuchen. Was kostet das?", zorunlu: ["hätte gern"], kalip_de: ["Ich hätte gern …", "Was kostet …?", "Zahlen, bitte."] } },
        { id: "ek-01-A-03", kaynak: "ek", evre: "girdi", kulvar: "girdi", sure_sn: 120, yonerge_tr: "Kısa filmi izle; önce altyazısız.",
          medya: { video: "a2/video/ornek-01.mp4", altyazi: "a2/video/ornek-01.vtt" },
          govde: { tur: "bilgi", metin_tr: "Kafede sipariş, hesap ve ödeme: filmde üçünü de duyacaksın." } },
        { id: "kb-01-A-6", kaynak: "kb", sayfa: 9, kutu: [0.06, 0.66, 0.88, 0.14], evre: "uret", kulvar: "uretim", sure_sn: 120,
          yonerge_de: "Sprechen Sie.", yonerge_tr: "Sorulara sesli cevap ver, kaydını dinle.",
          uyarlama: { neden: "esli", not_tr: "Kitapta bunu eşinle konuşursun; burada kendin söyler, kaydını modelle karşılaştırırsın." },
          govde: { tur: "konus", model_de: "Am Wochenende gehe ich gern ins Café.", sorular_de: ["Wohin gehst du am Wochenende?", "Was trinkst du gern?"] } },
        { id: "kb-01-A-7", kaynak: "kb", sayfa: 9, kutu: [0.06, 0.82, 0.88, 0.14], evre: "uret", kulvar: "uretim", sure_sn: 240,
          yonerge_de: "Spielen Sie Dialoge.", yonerge_tr: "Kafede sipariş ver.",
          uyarlama: { neden: "esli", not_tr: "Kitapta eşinle oynarsın; burada garsonu uygulama oynar." },
          govde: { tur: "partner", durum_tr: "Bir kafedesin; bir şey içmek ve ödemek istiyorsun.", rol_ogrenci_tr: "Misafirsin.", rol_partner_tr: "Garson",
            acilis_de: "Guten Tag! Was darf es sein?", hedef_kalip_de: ["Ich hätte gern …", "Was kostet …?", "Zahlen, bitte."], en_az_tur: 3 } }
      ]
    },
    {
      harf: "TEST", baslik_de: "Alles klar?", kb_sayfa: [10], ub_sayfa: [],
      test: { gecme_esigi: 3, toplam: 5 },
      adimlar: [
        { id: "kb-01-T-1", kaynak: "kb", sayfa: 10, kutu: [0.06, 0.1, 0.88, 0.2], evre: "test", kulvar: "dil", sure_sn: 60, puan: 2,
          yonerge_de: "Was passt?", yonerge_tr: "Doğru olanı seç.",
          govde: { tur: "sec", ogeler: [
            { no: "1", soru_de: "___ Sie zahlen?", secenekler: ["Möchten", "Möchte"], dogru: [0] },
            { no: "2", soru_de: "Ich ___ gern ein Wasser.", secenekler: ["hätte", "hat", "habe"], dogru: [0] }
          ] } },
        { id: "kb-01-T-2", kaynak: "kb", sayfa: 10, kutu: [0.06, 0.34, 0.88, 0.2], evre: "test", kulvar: "dil", sure_sn: 90, puan: 3,
          yonerge_de: "Ergänzen Sie.", yonerge_tr: "Boşluğu doldur.",
          govde: { tur: "bosluk", ogeler: [
            { no: "1", once: "Zusammen oder", sonra: "?", kabul: ["getrennt"] },
            { no: "2", once: "Das", sonra: "vier Euro fünfzig.", kabul: ["macht", "kostet"] },
            { no: "3", once: "Ich zahle mit", sonra: ".", kabul: ["Karte"] }
          ] } }
      ]
    }
  ],
  kelimeler: [
    { id: "k-tee", de: "Tee", artikel: "der", cogul: "Tees", tr: "çay", adres: "1,A,2", gecis: ["kb-01-A-1a", "kb-01-A-2", "kb-01-A-5"] },
    { id: "k-rechnung", de: "Rechnung", artikel: "die", cogul: "Rechnungen", tr: "hesap", adres: "1,A,2", gecis: ["kb-01-A-2", "kb-01-A-4"] }
  ]
};
