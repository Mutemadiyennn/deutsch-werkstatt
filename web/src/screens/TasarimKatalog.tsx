/**
 * Canlı tasarım kataloğu (A0; PM-198): Aşama A ortak parçalarının bütün durumları tek sayfada. Yalnız geliştirme ve e2e
 * derlemesinde, `#/tasarim` adresinde ve ayrı parçada açılır (main.tsx); üretim paketine girmez. Açık/koyu tema sistemden
 * (e2e iki renk şemasıyla iki kez çeker: tests/e2e/v2_tasarim.py). Her örnek `data-ornek="<parça>-<durum>"` taşır.
 */
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import "./TasarimKatalog.css";
import {
  AltCekmece, BosDurumKarti, Brezi, BreziSoz, DurumSatiri, GeriBildirimPaneli, IpucuKarti, KARAKTERLER, KarakterYuzu, KonusmaBalonu,
  KutlamaKatmani, MEKANLAR, MikrofonDugmesi, SahneBandi, SIMGE_ADLARI, Simge, type BreziPoz, type Mekan, type MikDurum
} from "../ui/tasarim/index.ts";
import { KitapKatalogu } from "../ui/kitap/katalog.tsx";

const bos = () => {};

function Ornek({ id, ad, children, genis = false }: { id: string; ad: string; children: ComponentChildren; genis?: boolean }) {
  return <figure class={`kat-ornek${genis ? " genis" : ""}`} data-ornek={id}><figcaption>{ad}</figcaption><div class="kat-ic">{children}</div></figure>;
}
function Bolum({ id, baslik, children }: { id: string; baslik: string; children: ComponentChildren }) {
  return <section class="kat-bolum" data-bolum={id}><h2>{baslik}</h2><div class="kat-izgara">{children}</div></section>;
}

const POZLAR: [BreziPoz, string][] = [["bekleyen", "Bekleyen"], ["isaretEden", "İşaret eden"], ["sevinen", "Sevinen"], ["cesaretVeren", "Cesaret veren"], ["dinleyen", "Dinleyen"]];
const MIK: [MikDurum, string][] = [["bos", "Boş"], ["dinliyor", "Dinliyor"], ["isliyor", "İşliyor"], ["hata", "Hata"]];
const RENK = ["--dugme", "--ok", "--bad", "--warn", "--altin", "--kehribar"] as const;
/** Her metin belirteci, kullanıldığı zeminde (P1-2): v2_tasarim.py katalogdaki her görünür metni hesaplanmış renklerden ölçer;
 *  bu örnek, bileşenlerde henüz geçmeyen eşleri de ölçüme sokar. */
const YAZI: [string, string][] = [
  ["--ink", "--papier"], ["--ink", "--card"], ["--ink", "--soft"], ["--muted", "--papier"], ["--muted", "--card"], ["--muted", "--soft"],
  ["--gri-ink", "--papier"], ["--gri-ink", "--card"], ["--gri-ink", "--soft"], ["--gri-ink", "--gri-zemin"],
  ["--ok-ink", "--ok-soft"], ["--bad-ink", "--bad-soft"], ["--warn", "--warn-soft"], ["--himmel-ink", "--himmel-2"], ["--ink", "--brezel-soft"],
  ["--altin-ink", "--card"], ["--altin-ink", "--altin-soft"], ["--kehribar-ink", "--kehribar-soft"], ["--kehribar-yazi", "--kehribar"],
  ["--dolu-yazi", "--ok-dolu"], ["--dolu-yazi", "--bad-dolu"], ["--beyaz", "--dugme"]
];

export function TasarimKatalog() {
  return (
    <div class="ds kat" data-test="tasarim-katalog">
      <h1>Tasarım kataloğu</h1>
      <p class="kat-not">Aşama A ortak parçaları. Ekranlar bunları aile aile kullanmaya başlayacak.</p>

      <Bolum id="renk" baslik="Renkler">
        <Ornek id="renk-durum" ad="Durum renkleri" genis>
          <div class="kat-renkler">{RENK.map((r) => <span key={r} class="kat-renk" style={{ background: `var(${r})` }} title={r} />)}
            <span class="kat-renk kat-kehribar">Aç</span></div>
        </Ornek>
        <Ornek id="renk-hafta" ad="Hafta tonları" genis>
          <div class="kat-renkler">{[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
            <span key={h} class="kat-hafta" data-hafta={h}><i />{h}. hafta</span>
          ))}</div>
        </Ornek>
        <Ornek id="renk-yazi" ad="Yazı belirteçleri zeminlerinde" genis>
          <div class="kat-renkler">
            {YAZI.map(([y, z]) => <span key={y + z} class="kat-yazi" data-yazi={y} data-zemin={z} style={{ color: `var(${y})`, background: `var(${z})` }}>{y.slice(2)} / {z.slice(2)}</span>)}
            {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => <span key={`t${h}`} class="kat-yazi" data-hafta={h} data-yazi="--ton-ink" data-zemin="--ton-acik" style={{ color: "var(--ton-ink)", background: "var(--ton-acik)" }}>ton {h} / açık</span>)}
            {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => <span key={`d${h}`} class="kat-yazi" data-hafta={h} data-yazi="--beyaz" data-zemin="--ton" style={{ color: "#fff", background: "var(--ton)" }}>beyaz / ton {h}</span>)}
          </div>
        </Ornek>
      </Bolum>

      <Bolum id="brezi" baslik="Brezi">
        {POZLAR.map(([p, ad]) => <Ornek key={p} id={`brezi-${p}`} ad={ad}><Brezi poz={p} boy={96} /></Ornek>)}
        <Ornek id="brezi-isaretEden-sol" ad="Sola işaret"><Brezi poz="isaretEden" yon="sol" boy={96} /></Ornek>
        <Ornek id="brezi-boylar" ad="150, 64, 32 ve 24 piksel" genis>
          <div class="kat-sira"><Brezi poz="sevinen" boy={150} /><Brezi poz="sevinen" boy={64} /><Brezi poz="sevinen" boy={32} /><Brezi poz="sevinen" boy={24} /></div>
        </Ornek>
        <Ornek id="brezi-soz" ad="Sözüyle"><BreziSoz poz="isaretEden" boy={72} soz="Buradan başlıyoruz." /></Ornek>
        <Ornek id="brezi-kapali" ad="Ayardan kapalı"><BreziSoz poz="isaretEden" boy={72} soz="Bugün iki durak kaldı." acik={false} /></Ornek>
      </Bolum>

      <Bolum id="yuz" baslik="Karakter yüzleri">
        <Ornek id="yuz-hepsi" ad="On iki kalıcı karakter" genis>
          <div class="kat-yuzler">{KARAKTERLER.map((k) => <span key={k.kim} class="kat-yuz"><KarakterYuzu kim={k.kim} boy={64} susle /><small>{k.ad}</small></span>)}</div>
        </Ornek>
        <Ornek id="yuz-haller" ad="Normal, konuşuyor, gülümsüyor">
          <div class="kat-sira"><KarakterYuzu kim="ch:huber" boy={64} /><KarakterYuzu kim="ch:huber" hal="konusuyor" boy={64} /><KarakterYuzu kim="ch:huber" hal="gulumsuyor" boy={64} /></div>
        </Ornek>
        <Ornek id="yuz-notr" ad="Bilinmeyen konuşan"><KarakterYuzu kim="der Verkäufer" boy={64} /></Ornek>
      </Bolum>

      <Bolum id="sahne" baslik="Sahne bandı">
        <Ornek id="sahne-buyuk" ad="İlk soruda büyük" genis><SahneBandi kim="ch:huber" mekan="praxis" yer="Muayenehane, telefonda" hal="konusuyor" /></Ornek>
        <Ornek id="sahne-kucuk" ad="Sonraki sorularda küçük" genis><SahneBandi kim="ch:huber" mekan="praxis" yer="Muayenehane, telefonda" kucuk /></Ornek>
        {(Object.keys(MEKANLAR) as Mekan[]).filter((m) => m !== "praxis").map((m, i) => (
          <Ornek key={m} id={`sahne-${m}`} ad={MEKANLAR[m]} genis><SahneBandi kim={["ch:stadler", "ch:brandl", "ch:wimmer", "ch:popescu"][i]} mekan={m} hafta={i + 2} /></Ornek>
        ))}
      </Bolum>

      <Bolum id="balon" baslik="Konuşma balonu">
        <Ornek id="balon-karakter" ad="Karakter" genis>
          <KonusmaBalonu kim="ch:huber" ad="Frau Huber" de="Praxis Dr. Weber, guten Tag!" tr="Dr. Weber muayenehanesi, iyi günler!"
            alt={<><button type="button" class="btn sm"><Simge ad="hoparlor" boy={18} />Yeniden</button><button type="button" class="btn sm">Yavaş</button></>} />
        </Ornek>
        <Ornek id="balon-bos" ad="Öğrenci, boş" genis><KonusmaBalonu kimin="ogrenci" durum="bos" /></Ornek>
        <Ornek id="balon-yaziliyor" ad="Öğrenci, yazılıyor" genis><KonusmaBalonu kimin="ogrenci" durum="yaziliyor" de="Ich brauche einen" /></Ornek>
        <Ornek id="balon-dogru" ad="Öğrenci, doğru" genis><KonusmaBalonu kimin="ogrenci" durum="dogru" de="Ich brauche einen Termin." /></Ornek>
        <Ornek id="balon-yanlis" ad="Öğrenci, yanlış" genis><KonusmaBalonu kimin="ogrenci" durum="yanlis" de="Am Donnerstag neun Uhr." /></Ornek>
      </Bolum>

      <Bolum id="mikrofon" baslik="Mikrofon düğmesi">
        {MIK.map(([d, ad]) => <Ornek key={d} id={`mikrofon-${d}`} ad={ad}><MikrofonDugmesi durum={d} onBas={bos} /></Ornek>)}
      </Bolum>

      <Bolum id="gb" baslik="Geri bildirim paneli">
        <Ornek id="gb-dogru" ad="Doğru" genis>
          <GeriBildirimPaneli tur="dogru" ek={<span class="kat-cip"><Simge ad="puan" boy={16} />10 puan</span>}><button type="button" class="btn">Devam</button></GeriBildirimPaneli>
        </Ornek>
        <Ornek id="gb-yakin" ad="Yakın" genis>
          <GeriBildirimPaneli tur="yakin" dogrusu="Am Donnerstag um neun Uhr." neden={<>Saatten önce <b lang="de">um</b> gelir: <span lang="de">um neun Uhr</span>, saat dokuzda.</>}>
            <button type="button" class="btn"><Simge ad="mik" boy={20} />Tekrar söyle</button><button type="button" class="btn ghost">Sonraki soru</button>
          </GeriBildirimPaneli>
        </Ornek>
        <Ornek id="gb-yanlis" ad="Yanlış" genis>
          <GeriBildirimPaneli tur="yanlis" dogrusu="Ich brauche einen Termin." neden="Önce ne istediğini söyle, sonra zamanı." />
        </Ornek>
        <Ornek id="gb-denetlenemedi" ad="Denetlenemedi" genis>
          <GeriBildirimPaneli tur="denetlenemedi" neden="Bağlantı yok. Cevabını sakladım, sonra bakarız." />
        </Ornek>
      </Bolum>

      <Bolum id="cekmece" baslik="Alt çekmece">
        <Ornek id="cekmece-durak" ad="Durak sonu" genis>
          <AltCekmece baslik="Durak bitti" onKapat={bos} yerinde>
            <p class="kat-not">Üç yeni ifade öğrendin. Sıradaki durak açıldı.</p>
            <button type="button" class="btn">Sıradaki durağa geç</button>
          </AltCekmece>
        </Ornek>
        <Ornek id="cekmece-kipli" ad="Açılır çekmece" genis><KipliCekmece /></Ornek>
      </Bolum>

      <Bolum id="kutlama" baslik="Kutlama katmanı">
        <Ornek id="kutlama-konu" ad="Konu bitti" genis>
          <KutlamaKatmani baslik="Konu tamam!" alt="Kelimelerin hepsi seninle." onGec={bos} yerinde>
            <button type="button" class="btn" data-test="kutlama-devam">Devam</button>
          </KutlamaKatmani>
        </Ornek>
        <Ornek id="kutlama-brezisiz" ad="Brezi kapalı" genis><KutlamaKatmani baslik="Sandık açıldı" alt="Yirmi puan kazandın." brezi={false} onGec={bos} yerinde /></Ornek>
        <Ornek id="kutlama-kipli" ad="Tam ekran" genis><KipliKutlama /></Ornek>
      </Bolum>

      <Bolum id="kartlar" baslik="İpucu, boş durum, durum satırı">
        <Ornek id="ipucu" ad="İpucu" genis><IpucuKarti>Perşembe saat dokuzda gelebilirsin.</IpucuKarti></Ornek>
        <Ornek id="bos-durum" ad="Boş durum" genis><BosDurumKarti baslik="Henüz hata yok" aciklama="Yanlış söylediğin her şey buraya gelir. Gün sonunda birlikte tekrar ederiz." /></Ornek>
        <Ornek id="bos-durum-brezisiz" ad="Boş durum, Brezi kapalı" genis><BosDurumKarti baslik="Kaydedilmiş cümle yok" aciklama="Beğendiğin cümleleri burada toplarız." brezi={false} /></Ornek>
        <Ornek id="durum-ok" ad="Başarılı" genis><DurumSatiri tur="ok">Kaydedildi</DurumSatiri></Ornek>
        <Ornek id="durum-bad" ad="Başarısız" genis><DurumSatiri tur="bad">Gönderilemedi. Bir daha dene.</DurumSatiri></Ornek>
        <Ornek id="durum-uyari" ad="Uyarı" genis><DurumSatiri tur="uyari">Mikrofon izni kapalı</DurumSatiri></Ornek>
        <Ornek id="durum-bilgi" ad="Bilgi" genis><DurumSatiri tur="bilgi">Çevrimdışı çalışıyorsun</DurumSatiri></Ornek>
      </Bolum>

      <Bolum id="simge" baslik="Simge seti">
        <Ornek id="simge-hepsi" ad={`${SIMGE_ADLARI.length} simge`} genis>
          <div class="kat-simgeler">{SIMGE_ADLARI.map((s) => <span key={s} title={s}><Simge ad={s} /></span>)}</div>
        </Ornek>
      </Bolum>

      <KitapKatalogu Ornek={Ornek} Bolum={Bolum} />
    </div>
  );
}

/** Kipli çekmece (P2-3): açılınca odak içeride, Tab döner, Esc / geri / Kapat / örtü kapatır, odak açan düğmeye döner (e2e). */
function KipliCekmece() {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <button type="button" class="btn ghost" data-test="cekmece-ac" onClick={() => setAcik(true)}>Çekmeceyi aç</button>
      {acik && (
        <AltCekmece baslik="Altın seviye" onKapat={() => setAcik(false)}>
          <p class="kat-not">Bu durağı hatasız bitirdin.</p>
          <button type="button" class="btn" data-test="cekmece-tamam" onClick={() => setAcik(false)}>Tamam</button>
        </AltCekmece>
      )}
    </>
  );
}

/** Kipli kutlama (P2-1, P2-3): eylem düğmesi tıklanır, süse dokunmak geçer, Esc geçer, odak döner (e2e). */
function KipliKutlama() {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <button type="button" class="btn ghost" data-test="kutlama-ac" onClick={() => setAcik(true)}>Kutlamayı göster</button>
      {acik && (
        <KutlamaKatmani baslik="Gün tamam!" alt="Yarın yeni bir durak var." onGec={() => setAcik(false)}>
          <button type="button" class="btn" data-test="kutlama-kipli-devam" onClick={() => setAcik(false)}>Devam</button>
        </KutlamaKatmani>
      )}
    </>
  );
}
