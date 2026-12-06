/**
 * `#/tasarim?kitap` kataloğunun "Hedef kiti" bölümü (K-13 md. 1): her parça bütün durumlarıyla; açık ve koyu tema katalogun
 * tema düğmesiyle. `AlmancaMetin` üç kap genişliğinde (375, 393, 430 px ekranın kahraman kartı) kısa, orta, uzun ve bileşik cümleyle.
 */
import type { ComponentChildren } from "preact";
import { AlmancaMetin } from "./AlmancaMetin.tsx";
import { AnaEylem, Cip, IkincilDugme, Karo, PuanHapi, SayiKutusu, UstSira, Yonerge, Yuva } from "./parcalar.tsx";

type OrnekT = (p: { id: string; ad: string; children: ComponentChildren; genis?: boolean }) => preact.JSX.Element;
type BolumT = (p: { id: string; baslik: string; children: ComponentChildren }) => preact.JSX.Element;
const bos = () => {};
export const KIT_CUMLELER = [
  ["kisa", "Guten Tag!"],
  ["orta", "Ich komme morgen um neun."],
  ["am", "Wir treffen uns morgen am"],
  ["bilesik", "Die Krankenversicherungskarte liegt auf dem Tisch."],
  ["uzun", "Entschuldigung, können Sie mir bitte sagen, wann der nächste Bus zum Hauptbahnhof fährt?"],
] as const;
const GENISLIK = [[299, "375"], [317, "393"], [354, "430"]] as const;

export function KitKatalogu({ Ornek, Bolum }: { Ornek: OrnekT; Bolum: BolumT }) {
  return <>
    <Bolum id="kit-ust" baslik="Hedef kiti: üst sıra, yönerge, eylem">
      <Ornek id="kit-ustsira" ad="Üst sıra: ilerleme, çentik, seri" genis><UstSira ilerleme={0.34} centikler={[0.3, 0.64]} seri={3} onKapat={bos} /></Ornek>
      <Ornek id="kit-ustsira-dogru" ad="Üst sıra: doğru anı, seri arttı" genis><UstSira ilerleme={0.4} centikler={[0.3, 0.64]} seri={4} seriArtti dogru onKapat={bos} /></Ornek>
      <Ornek id="kit-yonerge" ad="Yönerge: tek satır (Almancası dokununca)" genis><Yonerge harf="C" baslik="Dinle ve yaz" de="Hören Sie und schreiben Sie." uyarlama="Kitapta eşinle; burada tek başına." /></Ornek>
      <Ornek id="kit-ana-bos" ad="Ana eylem: boş" genis><AnaEylem hazir={false} onClick={bos} /></Ornek>
      <Ornek id="kit-ana-hazir" ad="Ana eylem: hazır" genis><AnaEylem onClick={bos} /></Ornek>
      <Ornek id="kit-ana-dogru" ad="Ana eylem: doğru" genis><AnaEylem metin="Devam" tur="dogru" onClick={bos} /></Ornek>
      <Ornek id="kit-ana-yanlis" ad="Ana eylem: yanlış" genis><AnaEylem metin="Anladım" tur="yanlis" onClick={bos} /></Ornek>
      <Ornek id="kit-ikincil" ad="İkincil düğmeler" genis><div class="kit-katalog-sira"><IkincilDugme simge="saat" metin="Yavaş" kucuk onClick={bos} /><IkincilDugme simge="yenile" metin="Kelime kelime" kucuk basili onClick={bos} /><IkincilDugme simge="ampul" metin="İpucu" onClick={bos} /></div></Ornek>
    </Bolum>
    <Bolum id="kit-almanca" baslik="Hedef kiti: Almanca metin (duruma göre)">
      {KIT_CUMLELER.map(([k, m]) => GENISLIK.map(([g, ekran]) =>
        <Ornek key={`${k}-${g}`} id={`kit-de-${k}-${ekran}`} ad={`${k} · ${ekran} px ekran`} genis><div class="kit-katalog-kap" style={{ width: `${g}px` }}><AlmancaMetin metin={m} genislik={g} tr={k === "orta" ? "Yarın dokuzda geliyorum." : null} /></div></Ornek>))}
      <Ornek id="kit-de-balon" ad="Balon bağlamı" genis><div class="kit-katalog-kap" style={{ width: "270px" }}><AlmancaMetin metin="Guten Tag! Was möchten Sie?" baglam="balon" genislik={270} /></div></Ornek>
      <Ornek id="kit-de-liste" ad="Liste maddesi" genis><div class="kit-katalog-kap" style={{ width: "317px" }}><AlmancaMetin metin="Was möchten Sie trinken, einen Kaffee oder einen Tee?" baglam="liste" genislik={317} /></div></Ornek>
    </Bolum>
    <Bolum id="kit-dokunma" baslik="Hedef kiti: çip, karo, yuva, puan">
      <Ornek id="kit-cip" ad="Çipler: nötr, doğru, seçili, soluk" genis><div class="kit-katalog-sira"><Cip metin="Geht es auch früher?" de /><Cip metin="die Uhr" tur="dogru" de /><Cip metin="möchte" tur="secili" de onClick={bos} /><Cip metin="magst" tur="soluk" de /></div></Ornek>
      <Ornek id="kit-karo" ad="Karolar: normal, seçili, soluk, eğik" genis><div class="kit-katalog-sira">{["N", "O", "M"].map((h, i) => <Karo key={h} metin={h} egim={[-3, 2, -1][i]} onClick={bos} />)}<Karo metin="A" durum="secili" onClick={bos} /><Karo metin="I" durum="soluk" /></div></Ornek>
      <Ornek id="kit-yuva" ad="Yuvalar: dolu, aktif, boş, doğru, yanlış" genis><div class="kit-katalog-sira"><Yuva metin="T" /><Yuva durum="aktif" /><Yuva /><Yuva metin="E" durum="dogru" /><Yuva metin="R" durum="yanlis" /></div></Ornek>
      <Ornek id="kit-puan" ad="Puan hapı: küçük, büyük" genis><div class="kit-katalog-sira"><PuanHapi puan={15} /><PuanHapi puan={250} buyuk /></div></Ornek>
      <Ornek id="kit-sayi" ad="Sayı kutuları" genis><div class="kit-katalog-uc"><SayiKutusu deger="%92" etiket="ilk denemede" renk="wiese" /><SayiKutusu deger={38} etiket="yeni kelime" renk="himmel" /><SayiKutusu deger="14 dk" etiket="konuştun" renk="kehribar" /></div></Ornek>
    </Bolum>
  </>;
}
