/**
 * Kâğıt ailesi (K-13 md. 1 ve 3; yarım 8): metin ve kart görünümlerinin kapları kitte. Okuma metni kâğıt kartında akar; Almanca parça
 * kitin Almanca yazısıyla (Türkçe gövde yazısından ayırt edilir), o anki yer kâğıdın içinde vurgulu çizgiyle durur. Kural kartı başlık
 * rozetli, üstü vurgu renginde; Brezi yalnız küçük anlatıcı (HEDEF kural 8: görev ekranında süs yok, kural kartında küçük anlatıcı).
 * Stil yalnız `kit.css`'te, yalnız belirteçlerle.
 */
import type { ComponentChildren } from "preact";
import { Brezi } from "../../tasarim/brezi.tsx";
import "./kit.css";

/** Kâğıt kap: okuma metninin zemini. `akis` içeriği alt alta dizer (bilgi metni); `kanca` eski seçiciler ve testler için */
export function Kagit({ children, akis = false, test, kanca = "" }: { children: ComponentChildren; akis?: boolean; test?: string; kanca?: string }) {
  return <div class={`kit kit-kagit${akis ? " akis" : ""}${kanca ? ` ${kanca}` : ""}`} data-test={test}>{children}</div>;
}

export type ParcaDurum = "cozuldu" | "simdi" | "sonra";

/** Akan metnin bir parçası: çözülmüş (yeşil), sonraki (soluk, boşluk "…"); o anki parça `MetinSimdi` içinde büyük durur */
export function MetinParcasi({ metin, durum }: { metin: string; durum: Exclude<ParcaDurum, "simdi"> }) {
  return <span lang="de" class={`kit-metin-parca ${durum}`} data-durum={durum}>{metin} </span>;
}

/** O anki yer: metnin içinde vurgulu sol çizgi; içeriği (gövdenin maddesi) çağıran verir */
export function MetinSimdi({ children }: { children: ComponentChildren }) {
  return <div class="kit-metin-simdi" data-simdi="1" data-durum="simdi">{children}</div>;
}

/** Kâğıttaki Türkçe açıklama (bilgi metni): gövde yazısı, geniş satır aralığı */
export function KagitNotu({ metin }: { metin: string }) {
  return <p class="kit-kagit-not">{metin}</p>;
}

/** Kural kartı: başlık rozeti (küçük Brezi anlatıcı + başlık), içerik alt alta */
export function KuralKarti({ baslik, children, brezi = 44, test, kanca = "" }: {
  baslik: string; children?: ComponentChildren; brezi?: number; test?: string; kanca?: string;
}) {
  return <div class={`kit kit-kural${kanca ? ` ${kanca}` : ""}`} data-test={test}>
    <div class="kit-kural-bas"><Brezi poz="isaretEden" boy={brezi} /><p class="kit-kural-baslik">{baslik}</p></div>
    {children}
  </div>;
}

/** Kural kartındaki Almanca örnek satırı (vurgu zeminli; dinle düğmesi sağda) */
export function KuralOrnegi({ children, dinle }: { children: ComponentChildren; dinle?: ComponentChildren }) {
  return <div class="kit-kural-ornek"><div class="kit-kural-ornek-ic">{children}</div>{dinle}</div>;
}

/** Kural kartının Türkçe maddeleri (her madde bir fikir) */
export function KuralMaddeleri({ maddeler }: { maddeler: readonly string[] }) {
  return maddeler.length ? <ul class="kit-kural-maddeler">{maddeler.map((m) => <li key={m}>{m}</li>)}</ul> : null;
}
