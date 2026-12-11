/**
 * K-5 md. 7: Ben ekranında ilerleme yedeği. "İlerlemeyi dışa aktar" tek JSON dosyası indirir (kitap ilerlemesi ve var olan
 * ilerleme anahtarları; kişisel ad, raf ayarı ve önbellek yok). "Geri yükle" dosyayı şemayla denetler, önce onay ister;
 * bozuk dosyada cihazdaki veri değişmez. Son yedeğin tarihi görünür. K-13 md. 5: "bu adımda hata var" kayıtlarının sayısı.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import "./yol.css";
import { yedekOku, type Yedek } from "../../core/kitapYol.ts";
import { hataSayisiOku, sonYedek, yedekDisaAktar, yedekGeriYukle } from "../../services/kitapYol.ts";
import { DurumSatiri } from "../tasarim/index.ts";
import { dosyaPaylas } from "../../services/kabukKopru.ts";

const tarihTr = (iso: string) => { try { return new Date(iso).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }); } catch { return iso.slice(0, 10); } };

export function IlerlemeYedegi() {
  const [son, setSon] = useState<string | undefined | null>(null);
  const [bekleyen, setBekleyen] = useState<Yedek | null>(null);
  const [ileti, setIleti] = useState<{ tur: "ok" | "bad"; metin: string } | null>(null);
  const [hata, setHata] = useState(0);
  const dosya = useRef<HTMLInputElement>(null);
  useEffect(() => { void sonYedek().then(setSon).catch(() => setSon(undefined)); void hataSayisiOku().then(setHata); }, []);
  const disa = async () => {
    try {
      const { metin, dosyaAdi, yedek } = await yedekDisaAktar();
      // K-16 A: iPhone kabuğunda paylaşım sayfası ("Dosyalar'a kaydet"); kabuk yoksa ya da paylaşım yoksa indirme
      if ((globalThis as any).Capacitor?.isNativePlatform?.()) {
        const p = await dosyaPaylas(metin, dosyaAdi);
        if (p === "vazgecti") return;
        if (p) { setSon(yedek.tarih); setIleti({ tur: "ok", metin: `Yedek hazır: ${Object.keys(yedek.anahtarlar).length} kayıt. Dosyalar'a kaydettiysen telefon değişse de ilerlemen gelir.` }); return; }
      }
      const url = URL.createObjectURL(new Blob([metin], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = dosyaAdi; a.dataset.test = "yedek-baglanti"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSon(yedek.tarih); setIleti({ tur: "ok", metin: `Yedek indirildi: ${Object.keys(yedek.anahtarlar).length} kayıt.` });
    } catch { setIleti({ tur: "bad", metin: "Yedek hazırlanamadı. Yeniden dene." }); }
  };
  const sec = async (f: File | undefined) => {
    setIleti(null); setBekleyen(null);
    if (!f) return;
    const r = yedekOku(await f.text().catch(() => ""));
    if ("hata" in r) { setIleti({ tur: "bad", metin: `${r.hata} Cihazdaki ilerlemen değişmedi.` }); return; }
    setBekleyen(r.yedek);
  };
  const yukle = async () => {
    if (!bekleyen) return;
    try { const n = await yedekGeriYukle(bekleyen); setBekleyen(null); setIleti({ tur: "ok", metin: `Geri yüklendi: ${n} kayıt. Kaldığın yer yedekteki gibi.` }); }
    catch { setIleti({ tur: "bad", metin: "Geri yüklenemedi; cihazdaki ilerlemen değişmedi." }); }
  };
  return (
    <section class="ds kyd" data-test="yedek" aria-label="İlerleme yedeği">
      <h2>İlerleme yedeği</h2>
      <p data-test="yedek-son">{son === null ? "…" : son ? `Son yedek: ${tarihTr(son)}.` : "Henüz yedek almadın. Telefon değişirse ilerlemen bu dosyayla geri gelir."}</p>
      {hata > 0 && <p data-test="hata-sayaci">{`Hatalı diye işaretlediğin adım: ${hata}. Yedekle birlikte saklanır.`}</p>}
      <div class="kyd-dugmeler">
        <button type="button" class="btn" data-test="yedek-disa" onClick={() => void disa()}>İlerlemeyi dışa aktar</button>
        <button type="button" class="btn" data-test="yedek-geri" onClick={() => dosya.current?.click()}>Geri yükle</button>
      </div>
      <input ref={dosya} class="kyd-gizli" type="file" accept="application/json,.json" data-test="yedek-dosya" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { const i = e.currentTarget; void sec(i.files?.[0]); i.value = ""; }} />
      {bekleyen && <div class="kyd-onay" role="alertdialog" aria-label="Geri yükleme onayı" data-test="yedek-onay">
        <p>{`${tarihTr(bekleyen.tarih)} tarihli yedek (${Object.keys(bekleyen.anahtarlar).length} kayıt) yüklenecek. Bu cihazdaki ilerleme yedekteki hâliyle değişir.`}</p>
        <div class="kyd-dugmeler">
          <button type="button" class="btn" data-test="yedek-vazgec" onClick={() => setBekleyen(null)}>Vazgeç</button>
          <button type="button" class="btn primary" data-test="yedek-onayla" onClick={() => void yukle()}>Geri yükle</button>
        </div>
      </div>}
      {ileti && <DurumSatiri tur={ileti.tur}><span data-test="yedek-ileti">{ileti.metin}</span></DurumSatiri>}
    </section>
  );
}
