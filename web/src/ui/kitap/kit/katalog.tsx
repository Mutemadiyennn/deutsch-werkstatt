/**
 * `#/tasarim?kitap` kataloğunun "Hedef kiti" bölümü (K-13 md. 1): her parça bütün durumlarıyla; açık ve koyu tema katalogun
 * tema düğmesiyle. `AlmancaMetin` kısa, orta, "am" sonlu, bileşik ve uzun cümleyle; kart genişliği 375, 393, 430 px ekranlarınki (dar
 * ekranda kap sığdığı kadar daralır, metin ölçülen genişliğe göre seçilir). Üç genişliğin hepsi birim testinde.
 */
import type { ComponentChildren } from "preact";
import { AlmancaMetin, AyniBoy } from "./AlmancaMetin.tsx";
import { Balon, Konfeti, KonusanSeridi, Mikrofon, SahneSeridi, SesKahramani, SonucAyrinti, SonucCekmecesi, Yuz } from "./sahne.tsx";
import { Kirpim } from "../Kirpim.tsx";
import { IzgaraKutu, ListeKutusu, ListeMaddesi, MaddeCercevesi, SiraBalonu, SohbetKutusu, SohbetSatiri, Tablo, TabloCercevesi, TabloHucre, TabloSatiri } from "./baglam.tsx";
import { Kagit, KagitNotu, KuralKarti, KuralMaddeleri, KuralOrnegi, MetinParcasi, MetinSimdi, OncekiYaziKarti } from "./kagit.tsx";
import { OgretmeneSor } from "./OgretmeneSor.tsx";
import { Anahtar, AyarGrubu, AyarSatiri, Bolumlu, PayCubugu } from "./ayar.tsx";
import { DuzeltmeSatiri, PartnerBekleme } from "./partner.tsx";
import type { SorSonuc } from "../yz.ts";
import { DersCipi, TekrarBolumu, TekrarCizgi, TekrarSayi, TekrarSayilari } from "./tekrar.tsx";
import { kalipBul } from "../../../core/yonergeSozluk.ts";
import { AnaEylem, BoslukCumle, BoslukYeri, Cip, IkincilDugme, Karo, PuanHapi, SayiKutusu, Secenek, Secenekler, UstSira, Yonerge, Yuva } from "./parcalar.tsx";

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
      <Ornek id="kit-yonerge-uzun" ad="Yönerge: uzun paragraf (ilk cümle başlık, gerisi düz yazı)" genis><Yonerge harf="A" baslik="Ünite yönlendirmesi." devam="Bu ünitenin sonunda kendini tanıtabilecek, du ya da Sie demeyi konuşabilecek ve ilk gününü anlatabileceksin." /></Ornek>
      {/* K-41a: dil dengesi (Almanca önde; A1 ilk dört derste iki dil) */}
      <Ornek id="kit-yonerge-almanca" ad="Yönerge: Almanca önde (dokununca Türkçesi; ilk beş görüşte kalıp çipi)" genis><Yonerge harf="B" baslik="Dinle ve doğru olanı seç." de="Hören Sie und kreuzen Sie an." kip="almanca_once" kaliplar={kalipBul("Hören Sie und kreuzen Sie an.")} cip={kalipBul("Hören Sie und kreuzen Sie an.").map((k) => k.kalip)} /></Ornek>
      <Ornek id="kit-yonerge-iki-dil" ad="Yönerge: iki dil (A1 ders 1–4; Türkçesi altında soluk tek satır)" genis><Yonerge harf="A" baslik="Dinle ve boşlukları doldur." de="Hören Sie und ergänzen Sie." kip="iki_dil" /></Ornek>
      <Ornek id="kit-ana-bos" ad="Ana eylem: boş" genis><AnaEylem hazir={false} onClick={bos} /></Ornek>
      <Ornek id="kit-ana-hazir" ad="Ana eylem: hazır" genis><AnaEylem onClick={bos} /></Ornek>
      <Ornek id="kit-ana-dogru" ad="Ana eylem: doğru" genis><AnaEylem metin="Devam" tur="dogru" onClick={bos} /></Ornek>
      <Ornek id="kit-ana-yanlis" ad="Ana eylem: yanlış" genis><AnaEylem metin="Anladım" tur="yanlis" onClick={bos} /></Ornek>
      <Ornek id="kit-ikincil" ad="İkincil düğmeler" genis><div class="kit-katalog-sira"><IkincilDugme simge="saat" metin="Yavaş" kucuk onClick={bos} /><IkincilDugme simge="yenile" metin="Kelime kelime" kucuk basili onClick={bos} /><IkincilDugme simge="ampul" metin="İpucu" onClick={bos} /></div></Ornek>
    </Bolum>
    <Bolum id="kit-almanca" baslik="Hedef kiti: Almanca metin (duruma göre)">
      {KIT_CUMLELER.map(([k, m], i) => { const [g, ekran] = GENISLIK[i % GENISLIK.length]!; return (
        <Ornek key={k} id={`kit-de-${k}`} ad={`${k} · ${ekran} px ekranın kartı`} genis><div class="kit-katalog-kap" style={{ width: `${g + 36}px` }}><AlmancaMetin metin={m} tr={k === "orta" ? "Yarın dokuzda geliyorum." : null} /></div></Ornek>); })}
      <Ornek id="kit-de-balon" ad="Balon bağlamı" genis><div class="kit-katalog-kap" style={{ width: "270px" }}><AlmancaMetin metin="Guten Tag! Was möchten Sie?" baglam="balon" genislik={270} /></div></Ornek>
      <Ornek id="kit-de-liste" ad="Liste maddesi" genis><div class="kit-katalog-kap" style={{ width: "317px" }}><AlmancaMetin metin="Was möchten Sie trinken, einen Kaffee oder einen Tee?" baglam="liste" genislik={317} /></div></Ornek>
    </Bolum>
    <Bolum id="kit-dokunma" baslik="Hedef kiti: çip, karo, yuva, puan">
      <Ornek id="kit-cip" ad="Çipler: nötr, doğru, seçili, soluk" genis><div class="kit-katalog-sira"><Cip metin="Geht es auch früher?" de /><Cip metin="die Uhr" tur="dogru" de /><Cip metin="möchte" tur="secili" de onClick={bos} /><Cip metin="magst" tur="soluk" de /></div></Ornek>
      <Ornek id="kit-karo" ad="Karolar: normal, seçili, soluk, eğik" genis><div class="kit-katalog-sira">{["N", "O", "M"].map((h, i) => <Karo key={h} metin={h} egim={[-3, 2, -1][i]} onClick={bos} />)}<Karo metin="A" durum="secili" onClick={bos} /><Karo metin="I" durum="soluk" /></div></Ornek>
      <Ornek id="kit-yuva" ad="Yuvalar: dolu, aktif, boş, doğru, yanlış" genis><div class="kit-katalog-sira"><Yuva metin="T" /><Yuva durum="aktif" /><Yuva /><Yuva metin="E" durum="dogru" /><Yuva metin="R" durum="yanlis" /></div></Ornek>
      <Ornek id="kit-secenek" ad="Seçenekler: normal, seçili, doğru, yanlış, kapalı" genis><Secenekler>
        <Secenek metin="Ich möchte einen Kaffee." onClick={bos} /><Secenek metin="Ich mag einen Kaffee." durum="secili" basili onClick={bos} />
        <Secenek metin="Ich hätte gern einen Kaffee." durum="dogru" kapali /><Secenek metin="Ich habe einen Kaffee." durum="yanlis" kapali /><Secenek metin="Ich bin einen Kaffee." kapali />
      </Secenekler></Ornek>
      <Ornek id="kit-secenek-izgara" ad="Seçenekler: kısa, iki sütun; sık ızgara (eşleştirme)" genis><div class="kit-katalog-sutun">
        <Secenekler izgara>{["bin", "bist", "ist", "sind"].map((x, i) => <Secenek key={x} metin={x} durum={i === 1 ? "secili" : "normal"} onClick={bos} />)}</Secenekler>
        <Secenekler izgara sik etiket="Türkçe karşılıklar">{["doktor", "eczane", "reçete", "randevu", "ağrı", "ateş", "öksürük", "hasta", "sigorta"].map((x, i) => <Secenek key={x} metin={x} de={false} durum={i < 2 ? "dogru" : "normal"} kapali={i < 2} onClick={bos} />)}</Secenekler>
      </div></Ornek>
      <Ornek id="kit-cip-esle" ad="Eşleştirme çipleri: çözüldü (Türkçesiyle), sıradaki, bekleyen" genis><div class="kit-katalog-sira">
        <Cip metin="der Arzt" de tur="dogru" ek="doktor" kapali onClick={bos} /><Cip metin="die Apotheke" de tur="secili" onClick={bos} /><Cip metin="das Rezept" de onClick={bos} />
      </div></Ornek>
      <Ornek id="kit-puan" ad="Puan hapı: küçük, büyük" genis><div class="kit-katalog-sira"><PuanHapi puan={15} /><PuanHapi puan={250} buyuk /></div></Ornek>
      <Ornek id="kit-sayi" ad="Sayı kutuları" genis><div class="kit-katalog-uc"><SayiKutusu deger="%92" etiket="ilk denemede" renk="wiese" /><SayiKutusu deger={38} etiket="yeni kelime" renk="himmel" /><SayiKutusu deger="14 dk" etiket="konuştun" renk="kehribar" /></div></Ornek>
      <Ornek id="kit-tekrar-olcu" ad="K-6c4: kelime ölçüsü (üç sayı ve yedi günlük çizgi)" genis><div class="kit-katalog-kap" style={{ width: "394px" }}>
        <TekrarBolumu baslik="Kelimelerin" bag={{ href: "#/tasarim", metin: "14 kelimeyi tazele" }}>
          <TekrarSayilari><TekrarSayi renk="mavi" deger={86} ad="kalıcı" /><TekrarSayi renk="mor" deger={41} ad="pekişiyor" /><TekrarSayi renk="turuncu" deger={14} ad="unutuluyor" /></TekrarSayilari>
          <TekrarCizgi baslik="Son yedi günde kalıcı" artis="Bu hafta 12 yeni" gunler={[74, 76, 76, 79, 81, 84, 86].map((k, n) => ({ harf: ["Pe", "Cu", "Ct", "Pz", "Pt", "Sa", "Ça"][n]!, kalici: k, bugun: n === 6 }))} />
        </TekrarBolumu></div></Ornek>
      <Ornek id="kit-ders-cip" ad="K-6c4: dersin içerik çipleri (Bugün kartı)" genis><div class="kit-katalog-sira">
        <DersCipi tur="oyun" metin="Harf oyunu" /><DersCipi tur="dinleme" metin="3 dinleme" /><DersCipi tur="konusma" metin="Konuşma" /><DersCipi tur="yazma" metin="Yazma" /><DersCipi tur="okuma" metin="Okuma" /><DersCipi tur="alistirma" metin="2 alıştırma" />
      </div></Ornek>
    </Bolum>
    <Bolum id="kit-sahne" baslik="Hedef kiti: yüz, balon, ses, sahne, sonuç, mikrofon">
      <Ornek id="kit-partner-duzeltme" ad="Partner düzeltmesi (K-6b3): daha doğal, anlaşılmadı (iki seçenek), Türkçe yazdı" genis><div class="kit-katalog-sutun">
        <DuzeltmeSatiri d={{ tur: "dogal", de: "Ich hätte gern ein Glas Wasser." }} dinle={bos} />
        <DuzeltmeSatiri d={{ tur: "anlasilmadi", de: "Ich möchte zahlen.", ikinci_de: "Ich möchte bestellen." }} dinle={bos} onSec={bos} />
        <DuzeltmeSatiri d={{ tur: "turkce", de: "Ich habe Kopfschmerzen." }} dinle={bos} />
      </div></Ornek>
      <Ornek id="kit-partner-bekleme" ad="Partner beklemesi (K-6b3): 12 sn, hata" genis><div class="kit-katalog-sutun">
        <PartnerBekleme hal="uzun" onBekle={bos} onTekrar={bos} onYapayZekasiz={bos} />
        <PartnerBekleme hal="zaman" onTekrar={bos} onYapayZekasiz={bos} />
      </div></Ornek>
      <Ornek id="kit-yuz" ad="Yüzler: karakter, nötr renkli, öğrenci, 124 px" genis><div class="kit-katalog-sira"><Yuz kim="ch:huber" /><Yuz rol="karsi" ad="Garson" /><Yuz rol="partner" /><Yuz rol="ogrenci" /><Yuz rol="karsi" boy={124} ad="Sekreter" /></div></Ornek>
      <Ornek id="kit-balon" ad="Sohbet balonları: karşı, öğrenci (boşluklu), sıradaki" genis><div class="kit-katalog-sutun">
        <Balon de="Guten Tag! Was möchten Sie?" ad="Garson" />
        <Balon kimin="ogrenci" hal="aktif">Ich <Yuva metin="möchte" /> einen Kaffee, bitte.</Balon>
        <Balon de="Gern. Mit Milch?" hal="siradaki" ad="Garson" />
      </div></Ornek>
      <Ornek id="kit-balon-gecmis" ad="Sohbet: adlı konuşanlar, geçmiş satır küçük, yazıyor" genis><div class="kit-katalog-sutun">
        <Balon kim="Kellnerin" ad="Kellnerin" adGoster kucuk de="Was möchten Sie trinken?" />
        <Balon kim="Gast" rol="partner" ad="Gast" adGoster hal="aktif">Ich <Yuva /> gern einen Tee.</Balon>
        <Balon hal="yaziliyor" rol="partner" ad="Garson" />
      </div></Ornek>
      <Ornek id="kit-konusan" ad="Konuşan şeridi: büyük ve küçük" genis><div class="kit-katalog-sutun">
        <KonusanSeridi ad="Garson" mekan="kafe" />
        <KonusanSeridi kucuk ad="Garson" mekan="kafe" konusuyor />
      </div></Ornek>
      <Ornek id="kit-ses" ad="Ses kahramanı: büyük" genis><SesKahramani tohum="Ich komme morgen um neun." ilerleme={0.4} onCal={bos} onYavas={bos} onKelime={bos} /></Ornek>
      <Ornek id="kit-ses-kucuk" ad="Ses kahramanı: küçük, çalıyor" genis><SesKahramani tohum="Ich komme morgen um neun." kucuk oynuyor ilerleme={0.6} onCal={bos} /></Ornek>
      <Ornek id="kit-sahne-seridi" ad="Sahne şeridi (yazı görselin altında)" genis><div style={{ height: "220px", display: "flex" }}><SahneSeridi gorsel={<Kirpim src={null} kutu={[0.06, 0.1, 0.88, 0.3]} sayfa={8} />} baslik="Im Café" alt="Sipariş veriyorsun" onDinle={bos} /></div></Ornek>
      <Ornek id="kit-cekmece-dogru" ad="Sonuç: doğru" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="dogru" baslik="Tam isabet" alt="İlk dinleyişte, yardımsız." puan={15} seri={4} onDevam={bos} /></div></Ornek>
      <Ornek id="kit-cekmece-yanlis" ad="Sonuç: yanlış, doğrusu ve Neden?" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="yanlis" baslik="Az kaldı" dogrusu="Ich hätte gern einen Kaffee." onNeden={bos} onDevam={bos} /></div></Ornek>
      <Ornek id="kit-cekmece-ayrinti-esle" ad="Sonuç: yanlış eşlenen çiftler (K-46a)" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="yanlis" baslik="Altı çift karıştı." onNeden={bos} onDevam={bos}>
        <SonucAyrinti a={{ tur: "esle", toplam: 17, dogruSayi: 11, yanlis: [{ sol: "Guten Morgen", senin: "İyi akşamlar", dogru: "Günaydın" }, { sol: "Gute Nacht", senin: "Günaydın", dogru: "İyi geceler" }, { sol: "Tschüs", senin: "Merhaba", dogru: "Hoşça kal" }, { sol: "Auf Wiedersehen", senin: "Hoşça kal", dogru: "Görüşmek üzere" }, { sol: "Hallo", senin: "—", dogru: "Merhaba" }, { sol: "Danke", senin: "Lütfen", dogru: "Teşekkürler" }] }} /></SonucCekmecesi></div></Ornek>
      <Ornek id="kit-cekmece-ayrinti-bosluk" ad="Sonuç: boşlukta cevabın ve doğrusu, iki kabul" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="yanlis" baslik="Bir boşluk kaldı." onNeden={bos} onDevam={bos}>
        <SonucAyrinti a={{ tur: "bosluk", once: "Lara: Es ist schon spät.", senin: "Hallo", dogrular: ["Tschüs", "Gute Nacht"], fazla: false, sonra: "Bis morgen!" }} /></SonucCekmecesi></div></Ornek>
      <Ornek id="kit-cekmece-ayrinti-sec" ad="Sonuç: çoklu seçimde yanlış işaretlenen ve kaçırılan" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="yanlis" baslik="Biri yanlış, biri eksik." onNeden={bos} onDevam={bos}>
        <SonucAyrinti a={{ tur: "sec", yanlis: ["B, Tom: Ich heißt Tom."], kacan: ["C, Eva: Ich komme aus Wien."] }} /></SonucCekmecesi></div></Ornek>
      <Ornek id="kit-cekmece-bilgi" ad="Sonuç: bilgi (açık uçlu, model)" genis><div class="kit-katalog-cekmece"><SonucCekmecesi tur="bilgi" baslik="Şöyle de denir" dogrusu="Gern. Wann haben Sie Zeit?" onDevam={bos} /></div></Ornek>
      <Ornek id="kit-mik" ad="Mikrofon: hazır, dinliyor, işliyor, izin yok" genis><div class="kit-katalog-uc kit-katalog-iki"><Mikrofon onBas={bos} /><Mikrofon hal="dinliyor" onBas={bos} /><Mikrofon hal="isliyor" onBas={bos} /><Mikrofon hal="izinYok" onBas={bos} /></div></Ornek>
      <Ornek id="kit-konfeti" ad="Konfeti (üst yarı)" genis><div style={{ position: "relative", height: "180px" }}><Konfeti /></div></Ornek>
    </Bolum>
    <Bolum id="kit-baglam-ailesi" baslik="Hedef kiti: sohbet, liste ve tablo">
      <Ornek id="kit-sohbet" ad="Sohbet: geçmiş satırlar, o anki satır, öğrencinin sırası" genis><SohbetKutusu test="kit-sohbet-ornek">
        <SohbetSatiri kim="Frau Weber" rol="karsi" durum="cozuldu" de="Guten Tag! Was kann ich für Sie tun?" />
        <SohbetSatiri kim="Herr Aydın" rol="partner" durum="cozuldu" de="Ich brauche einen Termin." />
        <SohbetSatiri kim="Frau Weber" rol="karsi" durum="simdi"><AlmancaMetin metin="Geht es am Montag um zehn Uhr?" baglam="balon" genislik={280} /></SohbetSatiri>
        <SiraBalonu />
      </SohbetKutusu></Ornek>
      <Ornek id="kit-bosluk-yer" ad="Cümle içi boşluk: boş, seçili, doğru, yanlış" genis><div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <p class="kt-de" lang="de">Woher <BoslukYeri test="kit-bosluk-bos" /> du?</p>
        <p class="kt-de" lang="de">Ich <BoslukYeri test="kit-bosluk-secili" metin="komme" /> aus Izmir.</p>
        <p class="kt-de" lang="de">Wo <BoslukYeri test="kit-bosluk-dogru" durum="dogru" metin="wohnst" /> du?</p>
        <p class="kt-de" lang="de">Wir <BoslukYeri test="kit-bosluk-yanlis" durum="yanlis" metin="lerne" /> Deutsch.</p>
      </div></Ornek>
      <Ornek id="kit-bosluk-bitisik" ad="Bitişik boşluk: kelimenin parçası (önce, sonra, iki yana)" genis><div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <p class="kt-de" lang="de"><BoslukCumle once="Woher du komm" sonra="?" bitisik="once"><BoslukYeri test="kit-bitisik-once" bitisik="once" /></BoslukCumle></p>
        <p class="kt-de" lang="de"><BoslukCumle once="Wir gehen heute" sonra="kaufen." bitisik="sonra"><BoslukYeri test="kit-bitisik-sonra" bitisik="sonra" metin="ein" /></BoslukCumle></p>
        <p class="kt-de" lang="de"><BoslukCumle once="Ich bin" sonra="lich." bitisik="sonra"><BoslukYeri test="kit-bitisik-dogru" bitisik="sonra" durum="dogru" metin="glück" /></BoslukCumle></p>
      </div></Ornek>
      <Ornek id="kit-liste" ad="Liste: çözülen, o anki madde, sonraki" genis><ListeKutusu test="kit-liste-ornek">
        <ListeMaddesi no="1" durum="cozuldu" metin="Ich stehe um sieben Uhr auf." />
        <ListeMaddesi no="2" durum="simdi"><AlmancaMetin metin="Dann frühstücke ich mit meiner Familie." baglam="liste" genislik={300} /></ListeMaddesi>
        <ListeMaddesi no="3" durum="sonra" metin="Um acht … ich zur Arbeit." />
      </ListeKutusu></Ornek>
      <Ornek id="kit-madde-cerceve" ad="Tek madde: liste çerçevesi" genis><MaddeCercevesi test="kit-madde-ornek"><AlmancaMetin metin="Wo ist die Apotheke?" baglam="liste" /></MaddeCercevesi></Ornek>
      <Ornek id="kit-tablo" ad="Tablo: satır başlıklı; çözülen, o anki, sonraki" genis><Tablo test="kit-tablo-ornek">
        <TabloSatiri durum="cozuldu" bas="ich"><TabloHucre><AlmancaMetin metin="wohne" baglam="liste" /></TabloHucre></TabloSatiri>
        <TabloSatiri durum="simdi" bas="du"><TabloHucre simdi><AlmancaMetin metin="wohnst" baglam="liste" /></TabloHucre></TabloSatiri>
        <TabloSatiri durum="sonra" bas="er/sie"><TabloHucre><AlmancaMetin metin="…" baglam="liste" /></TabloHucre></TabloSatiri>
      </Tablo></Ornek>
      <Ornek id="kit-izgara" ad="Izgara (K-119): kim söylüyor; biten satır, o anki satır (bir kutu seçili), sıradaki" genis><Tablo sutunlar={["Mira", "Tomek", "Ela"]} test="kit-izgara-ornek" izgara>
        <TabloSatiri durum="cozuldu" bas="Wien"><TabloHucre><IzgaraKutu etkin={false} etiket="Wien: Mira" durum="dogru" /></TabloHucre><TabloHucre><IzgaraKutu etkin={false} etiket="Wien: Tomek" durum="yanlis" /></TabloHucre><TabloHucre><IzgaraKutu etkin={false} etiket="Wien: Ela" /></TabloHucre></TabloSatiri>
        <TabloSatiri durum="simdi" bas="Bremen"><TabloHucre><IzgaraKutu etkin etiket="Bremen: Mira" /></TabloHucre><TabloHucre><IzgaraKutu etkin etiket="Bremen: Tomek" durum="secili" /></TabloHucre><TabloHucre><IzgaraKutu etkin etiket="Bremen: Ela" /></TabloHucre></TabloSatiri>
        <TabloSatiri durum="sonra" bas="Graz"><TabloHucre><IzgaraKutu etkin={false} etiket="Graz: Mira" /></TabloHucre><TabloHucre><IzgaraKutu etkin={false} etiket="Graz: Tomek" /></TabloHucre><TabloHucre><IzgaraKutu etkin={false} etiket="Graz: Ela" /></TabloHucre></TabloSatiri>
      </Tablo></Ornek>
      <Ornek id="kit-tablo-sutun" ad="Tablo ve seçim: sütun başlıkları, işaretli hücreler" genis><Tablo sutunlar={["richtig", "falsch"]} test="kit-tablo-sutun-ornek">
        <TabloSatiri durum="cozuldu" bas="1"><TabloHucre isaret /><TabloHucre /></TabloSatiri>
        <TabloSatiri durum="cozuldu" bas="2"><TabloHucre /><TabloHucre isaret /></TabloSatiri>
        <TabloSatiri durum="sonra" bas="3"><TabloHucre /><TabloHucre /></TabloSatiri>
      </Tablo></Ornek>
      <Ornek id="kit-tablo-cerceve" ad="Tek madde: tablo çerçevesi" genis><TabloCercevesi test="kit-tablo-cerceve-ornek"><AlmancaMetin metin="Der Bus fährt um acht." baglam="liste" /></TabloCercevesi></Ornek>
    </Bolum>
    <Bolum id="kit-kagit-ailesi" baslik="Hedef kiti: kâğıt ve kural kartı">
      <Ornek id="kit-kagit" ad="Kâğıt: akan metin; çözülen, o anki yer, sonraki" genis><Kagit>
        <MetinParcasi metin="Liebe Anna, wie geht es dir?" durum="cozuldu" />
        <MetinParcasi metin="Ich wohne jetzt in München." durum="cozuldu" />
        <MetinSimdi><AlmancaMetin metin="Die Wohnung ist klein, aber hell." baglam="balon" genislik={290} /></MetinSimdi>
        <MetinParcasi metin="Am Wochenende … ich oft im Park." durum="sonra" />
        <MetinParcasi metin="Viele Grüße …" durum="sonra" />
      </Kagit></Ornek>
      <Ornek id="kit-kagit-akis" ad="Kâğıt: bilgi metni (Almanca örnek ve Türkçe not)" genis><Kagit akis>
        <AlmancaMetin metin="Ich wohne seit zwei Jahren hier." baglam="balon" genislik={290} />
        <KagitNotu metin="Ne zamandan beri bir yerde yaşadığını söylerken seit kullanırız. Fiil şimdiki zamanda kalır." />
      </Kagit></Ornek>
      <Ornek id="kit-kural" ad="Kural kartı: örnek satırları aynı boyda ve maddeler" genis><KuralKarti baslik="Kural"><AyniBoy>
        <KuralOrnegi><AlmancaMetin metin="Ich habe einen Bruder." baglam="balon" /></KuralOrnegi>
        <KuralOrnegi><AlmancaMetin metin="Ich habe keine Schwester." baglam="balon" /></KuralOrnegi></AyniBoy>
        <KuralMaddeleri maddeler={["Olumsuz isimde kein kullanırız.", "Dişil ve çoğul isimde keine olur."]} />
      </KuralKarti></Ornek>
      <Ornek id="kit-onceki-kendi" ad="Önceki yazı: öğrencinin metni (tikli)" genis><OncekiYaziKarti metin="Am Samstag war ich im Park. Am Sonntag habe ich gekocht." ornek={false} onDinle={() => {}} /></Ornek>
      <Ornek id="kit-onceki-ornek" ad="Önceki yazı: yazmamış, model (Örnek)" genis><OncekiYaziKarti metin="Am Samstag war ich im Park. Am Sonntag habe ich meine Schwester besucht. Wir haben zusammen Kuchen gegessen." ornek onDinle={() => {}} /></Ornek>
    </Bolum>
    <Bolum id="kit-sor" baslik="Öğretmene sor ve Bir tane daha (K-6b)">
      <Ornek id="kit-sonuc-yardim" ad="Sonuç: doğru, iki yardım düğmesi" genis><SonucCekmecesi tur="dogru" baslik="Tam isabet!" puan={10} onDevam={bos}
        yardim={<><IkincilDugme metin="Öğretmene sor" simge="soru" onClick={bos} /><IkincilDugme metin="Bir tane daha" simge="yenile" onClick={bos} /></>} /></Ornek>
      <Ornek id="kit-sonuc-yardim-yanlis" ad="Sonuç: yanlış, Öğretmene sor" genis><SonucCekmecesi tur="yanlis" baslik="Bu sefer olmadı." dogrusu="möchte" onDevam={bos} onNeden={bos}
        yardim={<IkincilDugme metin="Öğretmene sor" simge="soru" onClick={bos} />} /></Ornek>
      {SOR_ORNEKLERI.map(([id, ad, b, cevrimici]) => <Ornek key={id} id={id} ad={ad} genis>
        <OgretmeneSor yerinde sor={() => new Promise(() => {})} onKapat={bos} dinle={bos} baslangic={b} cevrimici={cevrimici} /></Ornek>)}
    </Bolum>
    <Bolum id="kit-ayar" baslik="Ayarlar parçaları (K-14c)">
      <Ornek id="kit-ayar-grup" ad="Öbek: bölümlü seçim, anahtar, değerli satır, pay çubuğu" genis><AyarGrubu baslik="Çalışma">
        <AyarSatiri ad="Günlük hedef" ust={<Bolumlu etiket="Günlük hedef" secenekler={[{ deger: 30, ad: "30" }, { deger: 60, ad: "60" }, { deger: 90, ad: "90" }, { deger: 120, ad: "120" }]} secili={60} genis onSec={bos} />} />
        <AyarSatiri ad="Hatırlatma" alt="Her gün 19:00" sag={<Anahtar acik etiket="Hatırlatma açık" onDegis={bos} />} />
        <AyarSatiri ad="Partnerin sesi" deger="Kadın sesi" onClick={bos} />
        <AyarSatiri ad="Bugünkü yapay zekâ payı" deger="%62 kaldı" ust={<PayCubugu yuzde={62} etiket="Payın yüzde 62'si duruyor" />} />
      </AyarGrubu></Ornek>
      <Ornek id="kit-ayar-uyari" ad="Satır: uyarı tonu, kapalı anahtar, az kalan pay" genis><AyarGrubu baslik="Görünüm ve veri">
        <AyarSatiri ad="İlerleme yedeği" alt="Son yedek 8 gün önce" altTon="uyari" />
        <AyarSatiri ad="Hatırlatma" alt="Kapalı" sag={<Anahtar acik={false} etiket="Hatırlatma kapalı" onDegis={bos} />} />
        <AyarSatiri ad="Bugünkü yapay zekâ payı" deger="%12 kaldı" ust={<PayCubugu yuzde={12} az etiket="Payın yüzde 12'si duruyor" />} />
      </AyarGrubu></Ornek>
    </Bolum>
  </>;
}

const SOR_CEVAP = { durum: "tamam" as const, paragraflar: ["Burada kibar bir istek var; bu yüzden möchte kullanılır.", "Türkçedeki \"isterim\" gibi düşün, ama daha kibar."], ornek_de: "Ich möchte einen Tee, bitte.", ornek_tr: "Bir çay istiyorum, lütfen." };
/** Tabaka: çekmecenin yedi durumu (boş, yazıyor, bekliyor, 12 sn, cevap, hata, çevrimdışı) */
export const SOR_ORNEKLERI: readonly [string, string, { soru?: string; sonuc?: SorSonuc | "bekliyor" | "uzun" } | undefined, boolean][] = [
  ["kit-sor-bos", "Öğretmene sor: boş", undefined, true],
  ["kit-sor-yaziyor", "Öğretmene sor: yazıyor", { soru: "Neden burada möchte var, will değil?" }, true],
  ["kit-sor-bekliyor", "Öğretmene sor: bekliyor", { soru: "Neden bu cevap?", sonuc: "bekliyor" }, true],
  ["kit-sor-uzun", "Öğretmene sor: 12 sn (Bekle, Tekrar dene, Vazgeç)", { soru: "Neden bu cevap?", sonuc: "uzun" }, true],
  ["kit-sor-cevap", "Öğretmene sor: cevap", { soru: "Neden bu cevap?", sonuc: SOR_CEVAP }, true],
  ["kit-sor-hata", "Öğretmene sor: hata", { soru: "Neden bu cevap?", sonuc: { durum: "hata", ileti: "Cevap şu an gelmedi." } }, true],
  ["kit-sor-cevrimdisi", "Öğretmene sor: çevrimdışı", undefined, false],
];
