/**
 * K-6a: "Bir tane daha" doğrulayıcısının serbest sözcükleri. Kaynak: `content/v2/registry/frequency/lemmas.json` (sıklık sırası);
 * kapalı sınıf (artikel, zamir, edat, bağlaç, yardımcı ve kip fiili, sık zarf ve ilgeç, sayı, selamlaşma) süzgecinden geçen
 * ilk 200 kök ve sıklık listesindeki biçimleri + 15 elle eklenen biçim. Toplam 400 küçük harfli biçim.
 */
export const ISLEV_KELIMELERI: ReadonlySet<string> = new Set([
  "ab", "aber", "acht", "all", "alle", "allein", "allem", "allen", "aller", "alles", "als", "also", "am", "an", "andere",
  "anderem", "anderen", "anderer", "anderes", "anders", "ans", "auch", "auf", "aufs", "aus", "ausser", "außer", "außerdem", "bald",
  "bei", "beide", "beiden", "beider", "beides", "beim", "besser", "beste", "bevor", "bin", "bis", "bist", "bitte", "da", "dabei",
  "dadurch", "dafür", "dagegen", "daher", "damit", "danach", "danke", "dann", "daran", "darauf", "darf", "darfst", "darum",
  "darüber", "das", "dass", "davon", "dazu", "dein", "deine", "deinem", "deinen", "deiner", "deines", "dem", "den", "denn", "der",
  "des", "deshalb", "deswegen", "dich", "die", "dies", "diese", "diesem", "diesen", "dieser", "dieses", "dir", "doch", "dort",
  "drei", "dreier", "dritte", "dritten", "dritter", "du", "durch", "durfte", "dürfen", "dürft", "dürfte", "eben", "ebene",
  "eigentlich", "eigentliche", "ein", "eine", "einem", "einen", "einer", "eines", "einfach", "einfache", "einfachen", "einfacher",
  "einfaches", "eins", "elf", "entlang", "er", "erste", "ersten", "erster", "es", "etwa", "etwas", "euch", "euer", "eure", "eurem",
  "euren", "eurer", "eures", "falls", "fast", "früh", "frühe", "frühen", "frühere", "früheren", "fünf", "für", "ganz", "ganze",
  "ganzem", "ganzen", "ganzer", "ganzes", "gar", "gegen", "gegenüber", "genau", "genaue", "genauen", "genauer", "gern", "gerne",
  "gestern", "getan", "gleich", "gleiche", "gleichen", "gut", "gute", "guten", "guter", "hab", "habe", "haben", "hallo", "halt",
  "hast", "hat", "hatte", "her", "heute", "hier", "hin", "hinter", "hinteren", "hundert", "ich", "ihm", "ihn", "ihnen", "ihr",
  "ihre", "ihrem", "ihren", "ihrer", "im", "immer", "in", "ins", "ist", "ja", "jede", "jedem", "jeden", "jeder", "jedes", "jemand",
  "jemandem", "jemanden", "jene", "jenem", "jenen", "jener", "jetzt", "kann", "kannst", "kein", "keine", "keinem", "keinen",
  "keiner", "keins", "konnte", "können", "könnte", "könnten", "lass", "lasse", "lassen", "lasst", "ließ", "links", "los", "lässt",
  "mag", "magst", "mal", "man", "mehr", "mehrere", "mehreren", "mein", "meine", "meinem", "meinen", "meiner", "meines", "mich",
  "mir", "mit", "morgen", "muss", "musst", "musste", "möchte", "möchten", "möchtest", "mögen", "müssen", "müsst", "müsste", "nach",
  "nachdem", "natürlich", "natürliche", "natürlichen", "neben", "nein", "neun", "nicht", "nichts", "nie", "niemand", "niemandem",
  "niemanden", "nix", "noch", "null", "nur", "ob", "oben", "obwohl", "oder", "oft", "ohne", "okay", "rechts", "schon", "sechs",
  "sehr", "sein", "seit", "selbst", "sich", "sicher", "sichere", "sicheren", "sicherer", "sie", "sieben", "sind", "so", "sobald",
  "sofort", "soll", "sollen", "sollst", "sollte", "sollten", "solltest", "sondern", "sonst", "sowie", "spät", "späten", "später",
  "statt", "tausend", "tausende", "trotz", "trotzdem", "tschüss", "tu", "tue", "tun", "tust", "tut", "um", "und", "uns", "unser",
  "unsere", "unserem", "unseren", "unserer", "unseres", "unten", "unter", "unteren", "viel", "viele", "vielen", "vieler", "vieles",
  "vielleicht", "vier", "vom", "von", "vor", "vorbei", "wann", "war", "warum", "was", "weg", "wegen", "weil", "welch", "welche",
  "welchem", "welchen", "welcher", "welches", "wem", "wen", "wenig", "wenige", "wenigen", "weniger", "wenigsten", "wenn", "wer",
  "werde", "werden", "weshalb", "wessen", "wie", "wieder", "wieso", "will", "willst", "wir", "wird", "wirst", "wo", "woher",
  "wohin", "wohl", "wollen", "wollt", "wollte", "wollten", "wurde", "während", "würde", "zehn", "zu", "zum", "zur", "zurück",
  "zusammen", "zwanzig", "zwei", "zweite", "zweiten", "zwischen", "zwölf", "öfter", "über"
]);
