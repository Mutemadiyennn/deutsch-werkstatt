/**
 * Kâğıt ailesi (K-13 md. 1 ve 3; yarım 8): metin ve kart görünümlerinin kapları kitte. Okuma metni kâğıt kartında akar; Almanca parça
 * kitin Almanca yazısıyla (Türkçe gövde yazısından ayırt edilir), o anki yer kâğıdın içinde vurgulu çizgiyle durur. Kural kartı başlık
 * rozetli, üstü vurgu renginde; Brezi yalnız küçük anlatıcı (HEDEF kural 8: görev ekranında süs yok, kural kartında küçük anlatıcı).
 * Stil yalnız `kit.css`'te, yalnız belirteçlerle.
 */
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Brezi } from "../../tasarim/brezi.tsx";
import { Simge } from "../../tasarim/simge.tsx";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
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

/**
 * K-23 (Y-kuralları y4): öğrencinin önceki adımda yazdığı metin yazma alanının üstünde okunur kart olarak durur. Kendi metniyse
 * yeşil çizgi ve tik ("Senin metnin"); yazmamışsa o adımın modeli soluk çizgiyle "Örnek". Metin yazma alanından küçük (19 px'ten
 * başlar); ekran yüksekliğine göre en çok üç, iki ya da bir satır görünür; sığmayan metin soluklaşarak biter ve dokununca açılır.
 */
export function OncekiYaziKarti({ metin, ornek, onDinle }: { metin: string; ornek: boolean; onDinle?: () => void }) {
  const govde = useRef<HTMLDivElement>(null);
  const [tasar, setTasar] = useState(false);
  const [acik, setAcik] = useState(false);
  useLayoutEffect(() => {
    const el = govde.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const olc = () => setTasar(el.scrollHeight > el.clientHeight + 1);
    olc();
    const ro = new ResizeObserver(olc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [metin, acik]);
  return <OncekiYaziGorunum metin={metin} ornek={ornek} onDinle={onDinle} tasar={tasar} acik={acik} onAc={() => setAcik(!acik)} govdeRef={govde} />;
}
/** Kartın çizimi (durumsuz; birim testleri bunu çağırır): `tasar` sığmayan metin, `acik` tamamı açık */
export function OncekiYaziGorunum({ metin, ornek, onDinle, tasar = false, acik = false, onAc, govdeRef }: { metin: string; ornek: boolean; onDinle?: () => void;
  tasar?: boolean; acik?: boolean; onAc?: () => void; govdeRef?: { current: HTMLDivElement | null } }) {
  const ac = (tasar || acik) && onAc ? onAc : undefined;
  return <div class={`kit kit-kagit kit-onceki${ornek ? " ornek" : ""}${acik ? " acik" : ""}`} data-test="onceki-yazi" data-ornek={ornek ? "1" : "0"}>
    <div class="kit-onceki-bas">
      {!ornek && <span class="kit-onceki-tik" aria-hidden="true"><Simge ad="tik" boy={14} /></span>}
      <p class="kit-onceki-etiket">{ornek ? "Örnek" : "Senin metnin"}</p>
      {onDinle && <button type="button" class="kit-onceki-dinle" data-test="onceki-dinle" aria-label={ornek ? "Örneği dinle" : "Metnini dinle"} onClick={onDinle}><Simge ad="hoparlor" boy={20} /></button>}
    </div>
    <div ref={govdeRef} class="kit-onceki-metin" data-tasar={tasar && !acik ? "1" : undefined} data-test="onceki-metin"
      {...(ac ? { role: "button", tabIndex: 0, "aria-expanded": acik, "aria-label": acik ? "Metni daralt" : "Metnin tamamını gör", onClick: ac,
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ac(); } } } : {})}>
      <AlmancaMetin metin={metin} baglam="not" sinif="kit-onceki-de" />
    </div>
  </div>;
}
