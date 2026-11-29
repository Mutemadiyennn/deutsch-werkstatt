# STATUS — Deutsch Werkstatt 2.0

**Şu anki taş: M1 İlk Hafta** ([YOL_HARITASI](YOL_HARITASI.md), #56 v1.1). M1'in açık işleri (#56 "Eski talimatların bu yoldaki yeri" + PM-052 A + PM-054 M1):
1. Şema (#55; PM-042 A3/A6, PM-045 §4, PM-047 §2, `forms`/fotoğraf/eşdizim) · 2. Kelime Bahçesi (PM-049; dal `v2/bahce`, kişisel banka tek tabloda, "duyduğum kelime" bağlı) · 3. Video ve ses soru oynatıcısı + dikte merdiveni (PM-050, PM-053) · 4. Ders yolu, XP ve seri; planlayıcı: tamamlanan senaryo yeniden önerilmez, seans 2–4 v1'e gitmez, günlük 12 aktif + 25 pasif (PM-052 A.3) · 5. Yeni Bugün + Pomodoro (PM-047; halka, seans x/4, "Devam et" süreyi başlatır, mola zili ve yerel bildirim PM-054.1) · 6. Konuşma provası; yapay zekâsız tam çalışma (yerel sözlük, dallanan çevrimdışı diyalog, kelime sırası esnekliği, sayı/tarih kabulü; PM-052 A.2) · 7. Yazım düzeltmesi ("Doğru. Yazımı: Arzt", PM-054.2), "Doğru söyledim" (PM-054.3), çevrimdışı DE↔TR sözlük araması (PM-054.4), yazma görevi çevrimdışı kontrolü (PM-054.5) · 8. Kart ve kalıp bilgisi görünür (örnekler, forms, sık hata; PM-052 A.5), fotoğraf bileşeni (A.4) · 9. Çevrimdışı (#43 servis işçisi), veri güvenliği, hata ekranı (PM-039 parçası) · 10. Gün sonu özeti ve yerel kullanım ölçümü (PM-052 A.8), içerik güvenliği süzgeci (A.10), hazırlık atlama kilidi (A.11) · 11. #45 arayüz P0'ları M1 ekranlarında · 12. Mevsim dersi ana yolda değil (✓ #49).

Son güncelleme: 2026-11-22 23:10 UTC · Faz: **M1 İlk Hafta** · Ana dal: `main` (`987f6ae`; toplu 6: #184, #186, #191, #194) · /v2/ yayında: https://mutemadiyennn.github.io/deutsch-werkstatt/v2/ (`v2-20261122-1`, gh-pages `b22ecb412298`, damga `mwsfczxi`; etiketsiz yayın, ad gh-pages iletisinde — PM 7053100321) · v1 **2026-11-20a** yayında
Yeni oturum: `CLAUDE.md` (okuma listesi: AHTAPOT → YOL_HARITASI → OGRETIM_DONGUSU → BEYIN → MIMARI → TASARIM …) → bu dosya → `DECISIONS.md`. "Sıradaki adım"dan devam et; hiçbir iş baştan başlatılmaz (PM-007 §4).

## Acil paket — gerçek telefon bulguları (2026-11-29, zincir kolu)
- #333: P0-1 yarım ses tiki (ses düğümü bugünkü turdan; eksiz bitiş yalnız tur yarım başlamadıysa), P0-2 tamamlanan düğüm dokunulur, P0-3 düğüm/etiket/BAŞLA aralıkları, gölge P0 geri bildirim çubuğun üstüne kaydırılır (`v2_golge_bant.py`), P0-4 Yavaş kademe kuralı (D-129; cihaz doğrulaması bekliyor). Kalıcı e2e: `v2_yarim_ses.py`, `v2_bugun.py` düğüm denetimi. #334 P0-6 kapalı uçlu görev "denetleyemedi"ye düşmez. Sırada: P0-8, P0-5, mikrofon bileşeni, kaldığı yerden devam; T-B tabakaları `/home/claude/tur/`.

## Acil paket — #335 (P0-8 mikrofondan sonra ses)
- #335: tanıma sonuçta durdurulur; seslendirmeden önce açık tanıma kapatılır (konuşma kimliği beklemeden önce alınır); Dinle gözcüsü `gozcuyleCal`: sabit 8 sn yok, sınır = beklenen süre × 2 + 4 sn, ilerledikçe yenilenir, "Ses çalınamadı" yalnız hiç ilerleme yoksa (`speech.gozcu.test.ts`, `speech.mikses.test.ts`). Cihaz doğrulaması bekliyor (yeni kabuk derlemesi gerekmez).

## Çalışma düzeni ve kapı (2026-11-20 akşam)
- **PM-079 "önce ölçüt, sonra iş"** → [`CALISMA_DUZENI.md`](CALISMA_DUZENI.md) (#169): hazır tanımı, öz-denetim, tek geçişte tam bakış; yerleşim bekçisi ve yol süzgeci ayrı PR'lar (hazır tanımı #12 7047348069).
- **GitHub Actions bu depoda GitHub tarafından kapalı** (16:53 UTC'den beri). Kabul **KAPI oturumunda** (PM 7047288255): temiz worktree, `ci-v2.yml` sırası, WebKit üç cihaz; PR'a "[KAPI] <commit> — YEŞİL/KIRMIZI". Ortak betik `scripts/kapi.sh` (dal `kapi/betik`). Yayın ve medya hatları durdu; kod PR'ları KAPI sırasıyla birleşir.
- **Hedef ekranlar:** `design/TARGET3c` (kalıp, yapboz + K10, söyle, gün sonu sınaması, Yol, Bahçe boş hâli; TASARIM "Hedef 3c").

## Hat G (ANA-G): gezinme kuralı (PM-133, PM-142 md. 3, PM-144 md. 1.2; 2026-11-27)
- Dal `v2/gezinme-donus`. Kural TASARIM TS-1.1; döküm `docs/v2/qa/gezinme.md`. `core/donus.ts` (giriş yığını, birim testli) + `services/gezinme.ts`; bütün `ProgressHeader`/`TopBar` geri hedefi, akışın X'i ve "Sıradaki adım" giriş noktasından. Tam ekran akışta sol düğme X (aynı akışın üst adımında ‹). Akış X'i artık Köy'ün gün listesine değil girdiği ekrana; akıştan açılan durak akışa döner. Alt sekme son konumunu açar, etkin sekmeye ikinci dokunuş köke.
- Sınama: gezgin `donus_savlari` (DN-2). Takip: kenardan kaydırma kabukta kapalı (ANA-K), eski kuşak ekran akışın ilerleme çubuğunu taşımıyor (ANA-T "tek yol").
- #267 (`plan-not` PM finali) main'de (`8b6a6c7`); #275 tabanı main.

## Hat K (ANA-K): Kabuk 1.6 (PM-128, PM-142 md. 2.1; 2026-11-27)
- Dal `ana-k/kabuk-1.6`, PR #271 (yalnız `ios-build.yml`): `server.url` ve "Tekrar dene" doğrudan `/v2/`; Capacitor `^8`, konuşma tanıma 7.0.1 sabit; derlemede kabuk adresi + izin anahtarı denetimi.
- **Açık:** IPA koşusu yok. Actions 20.11'den beri kapalı (koşu #19 sonuncusu); bu oturumdan `workflow_dispatch` 403. #12'de [PM-İSTEK].

## Hat F (ANA-F7): Köy listeleri haftaya göre katlanır (PM-122 md. 2.1; 2026-11-24)
- Dal `v2/koy-hafta-katla`. Sinema, Radyo, Kütüphane (okuma), Pazar meydanı (prova): listedeki son hafta açık, öbür haftalar tek satır (dokununca açılır); son 4 haftadan eskisi tek "1.–N. hafta" satırında (`haftaKatla`, `YAKIN_HAFTA`). "Yalnız açılmış günler" kuralı (#224) aynen. 52 haftalık fikstürde dört sayfa gezgin sınırının (80) altında (`koy.test.ts`); e2e `v2_koy_hafta.py`.
- Takip: plan yalnız içinde bulunulan haftanın gün dosyasını yüklediği için (#243) önceki haftaların okuma ve provası Kütüphane/Pazar'da görünmüyor (katlama hazır, veri yok).

## Hat K (ANA-K): kabukta ses, mikrofon, tanılama (PM-132, PM-137, PM-142 md. 2.2–2.4; 2026-11-27)
- Dal `ana-k/kabukta-ses`.
  - **Ses kökü:** `Ders.tsx`'in "Önce dinle" ve "Dinle" adımları satırları konuşansız çalıyordu, bütün sahne tek sesle okunuyordu. Artık her satır `speaker`/`r` ile çalınıyor; dinlerken konuşanın adı ve renk noktası ekranda.
  - **Mikrofon kökü:** `MicButton`'da başlatan dokunuşun `click`'i kaydı hemen durduruyordu; iOS'ta boş tanıma "diger"e düşüyordu. Başlatan dokunuş artık yutuluyor; açık kalmış oturum önce kapatılıyor; eklentinin Almanca/İngilizce metinleri sınıflanıyor; "diger"de ham metin görünüyor; hata kutusu taşmıyor.
  - **Ben → Tanılama:** kabuk, Almanca sesler, son sahnenin atamaları, son tanıma hatası.
- Açık: toplam JS bütçesi 377 B aşıyor (D-126; #12'de [PM-İSTEK]).

## Hat F (ANA-F4): sınav günü uçtan uca (PM-110, PM-112 B; 2026-11-23)
- Dal `v2/sinav-gunu` (yığın #231 → #243 → #244 + main). `Gun.sinav_bolumler` (55: dinleme + okuma, 56: yazma + konuşma), `Deneme` şeması (`packages/shared/src/deneme.ts`, assess/*.json; pakette `index.files.deneme`), doğrulayıcı (bölüm denemede yok / iki günde aynı / hiç açılmıyor hata; sınav gününde medya, prova, gün sınavı hata), dikiş (sınav günü halkasız geçerli), hafta kapısı (sınav gününün can_do'su denemeyle sınanır).
- Uygulama: sınav günü tek adım "Deneme sınavı" (`#/sinav/<gün>`, `#/sinav/<gün>/<bölüm>`); gün yalnız o günün bölümleri bitince biter (`m1:sinav:<deneme>:<bölüm>`); deneme ekranı ayrı parçada. Sınama `tests/e2e/v2_sinav.py`.
- İçerik tarafı ([İÇ-İŞ] #12): #222 `gun-55/56.json`'a `sinav_bolumler` eklenmeli (yoksa uyarı, deneme her gün bütünüyle açılır).

## Hat B (ANA-B): Hedef 3 kabuğu (PM-084; 2026-11-22)
- **Sekme çerçevesi** (dal `v2/sekme-cercevesi`): dört sekme **Bugün · Yol · Köy · Ben** (`#/today`, `#/yol`, `#/koy`, `#/ben`; ayarlar `#/ben/ayarlar`), simgeler ve etkin durum `design/TARGET3`. Eski `#/learn`, `#/progress`, `#/profile` adresleri yeni yerlerine yönlenir. Ben ekranı gelene kadar Ben sekmesi bugünkü İlerlemem ekranını açar. Sınama: `tests/e2e/v2_sekme.py`.
- **Köy** (dal `v2/koy`, #195'in üstünde): `#/koy` = köyün adı + dükkân ızgarası (Bahçe · Sinema · Radyo · Atölye · Kütüphane · Pazar meydanı; kilitli: Kafe · Tiyatro · Gazete bayisi) + yalnız dinlenmemiş ses kaydı varken "Telefonun" kartı. Mekân sayfaları `#/koy/<bahce|sinema|radyo|kutuphane|pazar>` eski Öğren ekranının girişlerini taşır (Öğren ekranı kalktı; `#/learn` Köy'e yönlenir). Sayılar cihazdaki gerçek veriden (`core/koy.ts`). Sınama: `core/koy.test.ts`, `tests/e2e/v2_koy.py`.
- Sıradaki (aynı hat, yığınlı PR): Ben (PM-084 md. 5); ardından PM-086 "Kendi kelimem". Birleştirme sırası hat A'da (`[TOPLU-ADAY]`).

## Hat H (ANA-H): A1 seviye tespiti (PM-115, PM-117 C; 2026-11-23)
- **#257** (dal `v2/seviye-tespiti-sema`, PR 1/3): madde havuzu şeması (`packages/shared/src/tespit.ts`), çözücü + doğrulayıcı (`content/tools/tespit.ts`, `content:validate` dosya varsa), `derinSec` (motorla ortak derin seçim), `policy.json` → `seviye_tespiti`; biçim `content/v2/assess/TESPIT_FORMAT.md`, [BİÇİM] #12 7111346629. Havuzu (`assess/a1-seviye-tespiti.json`) içerik oturumu yazar.
- **#260** (dal `v2/tespit-motor`, #257 üstünde, PR 2a/3, arayüzsüz): motor `web/src/core/tespit.ts` (tarama → oturmuş hafta → derin yalnız zayıf haftada → rapor → karar; eşitlik geçer, hafta oranı yalnız üretimden, ölçülmeyen hafta A2'yi açmaz) + derleme paketi `tespit.json`.
- **#264** (dal `v2/tespit-ekran`, #260 + #245 birleşik, PR 2b/3; #245'in yerine): ekranlar `web/src/screens/Seviye.tsx` (`#/seviye` giriş/sürdür, madde + "Bilmiyorum", bölüm arası; `#/seviye/rapor` karar kartı, beceri ve hafta çubukları, zayıf listeler, "Raporu kopyala", karara göre tek birincil), depo `services/tespit.ts` (`seviye:tespit`: cevaplar, rapor, uygulanan karar), Bugün daveti / Ben satırı / Ayarlar'ın dibinde elle değiştirme `ui/tespitDurum.tsx`. Kurulumdan gelen öğrencide tespit bitmeden gün açılmaz. Eski 16 soruluk yoklama ve "Yine de A2" kalktı. e2e `tests/e2e/v2_seviye.py` (fikstür `content/tools/fixtures/tespit-e2e`, sekiz hafta); kabul listesi `docs/v2/qa/seviye-tespiti.md`.
- **PM-124 md. 4** (dal `v2/plan-ara-bolme`, #264 üstünde): "Planımı gör" ara hâli `#/seviye/plan` (zorlanılan cümleler + Rehber + "Bunları tekrar et" + tek satır not; A2 kapalı). Seviye + sınav günü ekranları ayrı parçada (`seviye-*.js`); Firebase adlı yükleme, zod JSON şeması ve Dexie UMD sarmalayıcısı paketten çıktı (`web/vite.config.ts` `paketInceltme`), `preact/compat` kalktı. JS: ilk açılış 235,4 → 214,7 KB, toplam 303.080 → 280.492 B (sınır 307.200; boşluk 26,1 KB).
- Sıradaki: PR 3/3 A1 tamamlama planı + çıkış yoklaması + A2 kapısı + tespit sonuçlarının "yapabiliyorum" kanıtı (cuma).

## Hat E (ANA-E): yapay zekâ güvencesi (PM-112 A; 2026-11-23)
- **#248** (dal `ai/dil-guvencesi`): dil güvencesi çalışma anında (D-127). Öz-sınama satırında `dil` (yeniden/yedek), günlük özette `dil_yeniden` / `dil_yedek`; canlı 20 koşu ölçümü birleşip dağıtılınca `node worker/scripts/oz-sinama.mjs <adres>`.
- **#218 takipleri** (dal `web/yz-hata-takip`, #218'in üstünde): öğrenci dilinde hata metinleri, "Bu ne demek?" yedeğinde kalıp bütün, seviye tespitinde denetim hatası "yanlış" sayılmaz.

## Sıradaki adım (PM-050: "İlk Hafta" dikey dilimi önce; 2026-11-18 23:45 UTC)
**İmza yol haritası:** [`docs/v2/IMZA_YOL_HARITASI.md`](IMZA_YOL_HARITASI.md) — #54'ün her satırı için ekran tarifi ve sıra (PM-048).
1. Birleştirme sırası: #61 (veri). Birleşenler: #60 (02:30), #64 (02:12), #59 (01:57), #43 (01:37), #55 (00:27), #52 (23:05), #48 (23:07), #50 (23:34), #51 (23:54), #49 (23:54).
2. **PM-049 Kelime Bahçesi** (dal `v2/bahce`): sekiz soru türü, FSRS vadesi, yanlışta başka örnek ve fotoğraf, kalıcılık kuralı; `strictNumberWords` oynatıcıya burada bağlanır.
3. PM-050 sırası: video ve ses soru oynatıcısı + dikte → ders yolu ve XP → yeni Bugün + Pomodoro (PM-047) → konuşma provası. Öne alınan mühendislik: çevrimdışı, veri güvenliği, hata sınırı.
4. Sonra: heceleme yuvaları (İçerik Motoru isteği), PM-039.1 (deploy-v2 CI'a bağlı), #45 arayüz P0'ları.

## Birleşenler (2026-11-20, sabah)
- **#128** PM-074 G2 + md. 2–3: başlık tam (satır kırpma yok), medyada tek oynat + hız anahtarı, senaryoda birincil eylem dinlemek, "Durdur" döngüyü durdurur (PM final 7032771560)
- **#136** C: örnek alanı sabit, "Başka cümle"de kart ve sayfa zıplamaz; tanıtımda görsel 160 px; kare ölçütü geri (PM final 7031426806)
- **#137** B4 "Fotoğraftaki ne?" yalnızca seçilmiş fotoğrafla ve çevrimiçi · **#138** B9 tur sonu metni
- **#140** Kabuk 1. adım: kabuk sürümü ve eklentiler "Ses ve mikrofon"da; `ios-build.yml` hatayı gizlemez; `docs/v2/KABUK.md` (PM yanıtları §4)
- **#143** (g) dokuz arayüz cümlesi (okur + PM onaylı metinler)
- İÇ: #110 gün sınavı · #107 · #116 · #142 K1 çekirdek
- **İnceleme modeli:** Fable kotası 14:00 UTC'ye kadar dolu; incelemeler aynı `inceleme` tanımıyla Opus'ta (PM'e bildirildi #12 7033691327, itiraz yok)

## Birleşenler (2026-11-20, gece)
- **#123** Worker adresi derleme yapılandırmasında; tespit ekranı sağlayıcı kapısında (00:15, `431419f`)
- **#122** PM-069 P0: öğretilmemiş boşluk sorulmaz; tanıtımda en çok 3 eşdizim, "Daha fazla", örnek cümle tam genişlikte (D-119)
- **#134** (#126'nın içeriği) tanıtım ile ilk soru arası ≥ 2, köprü sorusu. #126 yanlışlıkla eski taban dalına birleşmişti; #134 ile main'e geldi.
- **#125** Workers AI sağlayıcısı (deneme), D-120; Worker dağıtımı 05:37
- **#130** v1 "Yeni uygulama (2.0) → Aç" + "her açılışta yeni uygulamayı aç" (Kurulum ilk kart); v2'de "Eski uygulamaya dön" → **v1 2026-11-20a yayında** (gh-pages `7781564`)
- **#135** P0: "kendi cümleni kur" öğretmeden sorulmaz (kararlılık ≥ 7 gün + İlk Hafta + kalıp; `web/src/policy.json`, `yeni_ekran: false`)
- **CI kararlılığı:**
  - #129 e2e sunucusu çok iş parçacıklı;
  - #132 gün sonu çipleri beklenir;
  - #133 `ucak` C içerik çakışması ve `v2_core` Bugün düzen geçişi ("today-min kayboldu" çözüldü) + sade `not_configured` metni;
  - #131 "Başka cümle" kare ölçüsü köprü (B): CI'da DOM, kare günlükte; #136 (C) ile geri dönecek.

## Birleşenler (2026-11-20/21 gece; iki toplu KAPI, ağaç eşitliği)
- **1. toplu** (7051559435 → main `02759eb`): #164 Kabuk 1.5 seslendirme · #171 `kapi.sh` · #174 `yayin.sh` · #172 yerleşim bekçisi (rapor kipi) · #175 yerleşim B3.
- **2. toplu** (7054668007 → main `2e2229b`): #178 yerleşim B7 · #168 AK-10 1. adım (küme, cümle kapısı; AK-3 istisnası PM-080 §4) · #176 AK-10 2. adım (planlayıcı `planGun`) · #159 A9 gerçek insan klibi (2., 4., 5. gün) + #173 · #167 bahçe dönüşüm testi · #179 omurga taslağı.
- Yayın: `02759eb` (gh-pages `739ad26`, etiketsiz ilk) → `2e2229b` (`v2-20261121-1`, gh-pages `010848884a22`). Etiket itmesi vekilde kapalı (#12 7052720939); ad gh-pages iletisinde (#180).

## Açık PR'lar (2026-11-21 02:20 UTC)
| PR | Dal | Teslim | Durum |
|---|---|---|---|
| #180 | `kapi/yayin-etiketsiz` | `yayin.sh` etiketsiz (ad iletide), `medya` dalı Releases'in üstüne; `v2-rollback.sh` ad/commit | inceleme + 2 fark doğrulaması ONAY; KAPI |
| #181 | `cf/workers-builds` | Worker Cloudflare Workers Builds komutu + telefon adımları + D-125 (PM-081 C, D) | 1. tur → fark ONAY; KAPI; bağlantıyı proje sahibi kurar |
| #182 | `medya-kart-foto-1` | MEDYA: 1.–7. gün kart fotoğrafları (14 kart) | MEDYA oturumu |
| #183 | `v2/halka-turleri` | AK-10 3. adım: `resimden_sec`, `eslestir` (TARGET3b 3–4) | inceleme 1. tur; PM final |
| #184 | `v2/akis-ekran` (#183 üstüne) | AK-10 4. adım: Halka ekranı `#/akis/<gün>` (4a + 4b) + 5. adım e2e (`v2_akis.py --tam`) | inceleme sırada; PM final |
| #185 | `v2/yerlesim-b5b4` | Yerleşim B5 + B4 (+ B7 ardılı) | inceleme 1. tur; PM final |

**Sıradaki (ANA):** inceleme turları → toplu KAPI (#180, #181, #183, #184, #185) → birleştir, yayınla. Sonra: `klip-01` ölçüm kaydı `medya` dalındaki metne (sha `46bc784c…`; örneklem onayı İÇ), Noto Emoji katmanı (PM-081 B; İÇ haritası `content/resim-harita`), LS-16.3 öğrenci simülasyonu (AK-10 5. adım), bekçiyi kırmızı kipe alma (#185 sonrası).

**Bekleyen kararlar:**
- B14 kota: 21.11 00:05 UTC denemesi kurulu, 20.11 18:00 UTC tek istekli yoklama kurulu (PM 7028983301).
- Canlı `/v1/health` provider değerini bu oturum okuyamıyor (ağ izni); #144 birleşince Worker dağıtım özetinde görünecek.

## Birleşenler (2026-11-19)
- Gece (ANA): #114 Google girişi onarımı · #115/#118 raf iskeleti ve durumları · #113 B16 hızlı şerit · #108 B11b günlük görevler ve sandık · #117 B15 ses ve mikrofon · #109 şema (gun_sinavi, fills_tr) · #119 canlı duman denetimi · #124 ses ekranı sade (PM 7022085356) · #121 B12 3. parça: kartta açık fotoğraf, tek satır atıf
- Gün içi: #76 A11 · #77 B7 · #78 B1 · #84 · #85 · #86 · #87 B10 · #88 B4 · #89 · #90 · #92 B13 · #93 B3 · #94 B2 · #97 · #98 B12-1 · #99 B12-2 · #100 · #101 · #104 B11a · #105 · #111 · İÇ: #81 #82 #83 #91 #95 #96 #102 #103 #106 #112
- #66 M1 A5b ders yolu (06:45) · #67 M1 A6 Bugün + Pomodoro (07:30) · #65 A5a temel ders · #62/#63/#69 İÇ içerik · #71/#72 profil (D-061)

## Birleşenler (2026-11-18)
- #52 gizlilik (23:05) → v1 **2026-11-18c** yayında · #48 46 kalıp (23:07): kayıttaki 61 kalıbın hepsi onaylı.

## Ölçümler (PM-046 A)
- Okur turu ortalaması: PM-032 partisi 5 tur (çip ölçütü tur 4'te eklendi), 46 kalıp 3 tur. Hedef ≤ 1,5. Geri dönen hata türleri (tırnak, noktalı virgül, "aynı durumda" göndermesi, olumsuzluğu kaybeden çip) yazar talimatına eklendi.

## Yarım işler (PM-042 C)
| İş | Dal | Durum |
|---|---|---|
| Konuşma provası, yapay zekâsız (#58 A7) | `v2/prova` | #68 birleşti |
| Ses 1. adım + mikrofon (#58 B15, PM-064) | `v2/ses-b15` | #117 birleşti (D-117; 2 inceleme turu, P1'ler kapandı): karaktere göre sabit ses, Yavaş yalnızca hız, Profil → Ses ve mikrofon, kabukta yerel tanıma önce. Bilinen: aynı günün iki kaydı arasında doğrudan adres değişince Medya yeniden yüklenmiyor (ayrı iş); 2. adım doğal ses denemesi |
| Öğretilmeden boşluk yok (PM-069 P0) | `v2/bosluk-ogretim` | PR açıldı (D-119): Bahçe yalnızca cevabı gösterilmiş boşluğu sorar, tanıtımda bütün eşdizimler; doğrulayıcı sayacı 184 (1. tur sonrası sıkı ölçü; İÇ iş listesi). Sırada PM-069 P1 #3 (tanıtım–soru aralığı), #2 (ders tekrarı), #4 (A9 video), #5 (görselle anlam) |
| Yerleşim B5 + B4 (+ B7 ardılı) | `v2/yerlesim-b5b4` | PR #185: `core/ayrac.ts` (Öğren, alan, kalıp bağı, Sözlük, Kalıplar), Profil ve Öğren açıklamaları ≤ 2 satır (okur), bekçi giriş animasyonunu bekler; bilinen sınır: test WebKit'inde Almanca heceleme sözlüğü yok, son kademedeki tire yalnız cihazda görülür |
| Kapalı medya rafı (#58 B12) | `v2/medya-rafi`, `v2/raf-doldur` | 1. parça #98 birleşti (D-112); 2. parça PR #99 doldurma hattı (Pixabay → gizli depo; "Fail closed" onayı `RAF_FAIL_CLOSED=1` olmadan itmez); sırada fotoğraf yolu ve doğrulayıcı; proje sahibinin adımları bekleniyor; iskelet kipi #115 birleşti (Function + saglik.txt gizli depoda, koşu 44585624937 başarılı); raf durumu ayrımı #118 birleşti (bağlandı / parola doğru raf boş / parola yanlış / parola Pages'te yok / koruma yok / ulaşılamıyor); 3. parça PR açıldı (D-118): 40 seçilmiş açık fotoğraf kartta atıfla, kapalı medya doğrulayıcı kuralı; kapalı fotoğrafın raftan bağlanması ilk doldurma koşusundan sonra |
| Google girişi onarımı + hesap kimliği (PM 7017264235, 7017394092) | `v2/giris-uid` | #114 birleşti: `initializeAuth`'a web'de `popupRedirectResolver` (kök neden: `auth/argument-error`); engellenince yönlendirme; bilinmeyen hatada kod; Profil → Hesap kimliği + Kopyala. Bilinen: Safari'de yönlendirme sonucu sessiz düşebilir (ayrı iş) |
| Kalıp kartı (#58 B2) | `v2/kalip-karti` | #94 birleşti (D-110). 957/957 dolguda Türkçe anlam (`fills_tr`, #116) |
| Şölen 1 (#58 B10, PM-059) | `v2/solen-1` | PR #87: 1. tur 5 P1 + 9 P2 düzeltildi (D-107 sonu); 2. tur bekliyor |
| Doğrulayıcı B4 (#58 B4, #54 D16) | `v2/dogrulayici-b4` | PR #88: 1. tur 5 P1 düzeltildi (D-108); 0 hata, 126 uyarı; İÇ iş listesi: 7 şiddet tanıma kartında kullanım uyarısı, 46/119/167 kart kuralı; 2. tur bekliyor |
| Öğrenci günlüğü N4, N6, N8 (7057160147) | `v2/medya-rich` | PR #188: medyada `**` ham görünmez (Rich/plain; e2e her adımda), metin adımında dinle düğmesi sağda, Bahçe "Yarın N kart" yalnız kartlar ve tur sınırıyla |
| Bahçe değişen cümle (PM-062, #58 B13) | `v2/bahce-donusum` | #92 birleşti (D-111) |
| Şölen 1 (#58 B10, PM-059) | `v2/solen-1` | #87 birleşti (D-107) |
| Şema: gün sınavı + kalıp dolgu anlamı (İÇ 7014566898; PM-066.3, PM-067.1) | `v2/sema-sinav-dolgu` | #109 birleşti; PR #109 geçmişi: (2. tur P1-A: fills_tr e2e diskten; `gun_sinavi.dikte` eklendi); İÇ içeriği bu alanlarla yazıyor |
| Hızlı şerit "Biliyorum, sına beni" (#58 B16, PM-066 1, 2, 4, 5, 6) | `v2/hizli-serit` | #113 birleşti (D-116; 1. tur P1 düzeltildi); madde 3 PR'ına kalan P2: `DAILY_ACTIVE` sına kapsamı, son kartın hemen sınanmaması, başarısız sınav izi, `sinaKabul` üretim yolunda, artikel notu, tespit yükleme yarışı, pasif yola sınanmamış "doğru" (srs.ts:73), e2e boşlukları (8 sn olumsuz yön, dünkü tarih, "1. gün ≤ 25 dk" ölçüsü — PM'e sorulacak); sırada madde 3 "Günü sınavla geç" (İÇ `gun_sinavi` içeriği, #109 şeması). M2 girdisi (PM-067 2–6): dinle→resmi seç, sesli boşluk, takılan kelime, karışan çiftler (fark kartı), günlük yeni kart sınırı |
| Şölen 2 / B11b görevler ve sandık (PM-065 5–7) | `v2/gunluk-gorev` | #108 birleşti (D-115 + eki): Bugün = yol + görev şeridi; görev başına sandık ve tören; Odak ekranı; yerleşim kuralları; sırada B11c tören, Filiz, büyüyen bahçe + B11b P2 (görev listesi gün içinde sabit, STT yoksa sesli görev yok, 20 pt) |
| Şölen 1 küçük düzeltmeler (PM 7011722598 1–5) | `v2/solen-duzelt` | #100 birleşti (D-113). B11e girdisi (madde 6–7): tur sonunda büyüyen bahçe parçası, kartı soran karakterin avatarı (WORLD), seans başına vurgu rengi; doğru anında parlak ton + kısa ölçek (reduce-motion: yalnızca renk) |
| Şölen 2 / B11a yol haritası (PM-065 1–4) | `v2/yol-haritasi` | #104 birleşti (D-114) |
| Gün sonu özeti + yerel kullanım ölçümü (#58 B3) | `v2/gun-sonu` | #93 birleşti (D-109) |
| Doğrulayıcı B4 (#58 B4, #54 D16) | `v2/dogrulayici-b4` | #88 birleşti (D-108) |
| Değerlendirme doğruluğu (#58 A11) | `v2/degerlendirme` | PR #76: 1. tur P0 (V2 aşırı kabul) ve P1'ler düzeltildi; kalıcı permütasyon taraması; 2. tur bekliyor (D-104) |
| Heceleme yuvaları (harf yuvalı değerlendirme, ad/soyad) | `v2/degerlendirme` | #76 içinde (D-104 madde 3) |
| Sözlük arama (#58 B1) | `v2/sozluk-ara` | PR açıldı: çevrimdışı DE↔TR, kart, "Duyduğum kelime" olarak Bahçe'ye |
| Açık fotoğraf yerel yoldan (PM 7055725467 md. 4) | `v2/foto-yerel` | PR açıldı: `medya` dalının fotoğrafları `yayin.sh` ile `.medya/foto/`'ya, derleme `medya:foto/<ad>` (ve dalın eski raw adresi) kayıtlarını pakete alır (`content/<sürüm>/media/`, uçak modu); `acik.py` dalın `atif.json`'unu okur |
| Dinleme hızı ayarı etkili (#58 B7) | `v2/dinleme-hizi` | PR açıldı: Yavaş seçiliyse her cümle ilk kez yavaş, tekrarında normal; medya 0,75× |
| Çevrimdışı medya (#58 A12 son parça) | `v2/cevrimdisi-medya` | PR #74: medya pakette, servis işçisi ayrı önbellek + 206 aralıklı yanıt, uçak modu e2e; 2. tur bulguları düzeltildi |
| Heceleme yuvaları (harf yuvalı değerlendirme, ad/soyad) | — | tasarım bekliyor |
| AKIS AK-10 4. adım: Halka ekranı + 5. adım e2e | `v2/akis-ekran` | PR #184 (#183 üstüne): `#/akis/<gün>`; bayrak `policy.akis.gunler` boş (1. gün halkaları `gun-01.json`'a İÇ taşıyınca açılır); dersin kalanı DersEkrani'nda; LS-16.3 simülasyonu sırada · **birleşti** (toplu 6, main `987f6ae`, 22.11) |
| AKIS bayrak (pilot, PM 7059008858 + 7061394696 md. 5) | `v2/akis-bayrak` | PR #193 (#186 üstüne): `policy.akis.gunler [1]` — 1. gün akışla; 1. tur DEĞİŞİKLİK GEREKLİ (7063588812, 7 P1) → PM 1. tur (7067321013): F1 "der Herr" kapandı (kök neden e2e fikstürü: `yeni_kartlar` ile halkalar uyuşmuyordu; planlayıcıda bugünün kartı = liste ∪ halka kartları; değişmez kural testi), F2 simülasyon `19ffa7f`'te öğretilmeden istenen 0 (Chromium; `qa/akis/gun-01-ogrenci.md` Ek 2), P0-1 karar (a) uygulanmış (`dikteSuz`; şart 1 testli, şart 2 takip: atlanan basamak tekrar turuna girmiyor); main `987f6ae` birleşik; fark doğrulaması + KAPI + PM finali sırada |
| Günlük hatırlatma v2'de (PM-121 md. 3.3; v1 kapanınca): akşam tek yerel bildirim, Ben → Çalışma düzenim'den kapat/saat; v1'in 7101–7107/7200 bildirimleri silinir (ANA-F6) | `v2/gunluk-hatirlatma` (#208 üstünde) | PR açık; birim + `v2_hatirlatma.py` |
| Hedef 3 · Ben: Ne kazandım, kanıttan noktalar, bu hafta, Çalışma düzenim (eski İlerlemem, sıfırsız) (PM-084 md. 5; hat B, ANA-B2) | `v2/ben` | PR #208: inceleme ONAY 7089745874, PM finali 7090163848; main birleşimi fark ONAY 7119708511 (ANA-F6). İmza: ANA-B2 |
| Köy takip a + Ben takip d: Sinema ve Radyo yalnız açılmış günleri listeler; "rafı bağla" Medya rafı kartına iner (#200 ve #208 PM finalleri; hat B, ANA-B3) | `v2/sinema-acik-gun` (#208 üstünde) | PR #224, inceleme ONAY, PM finali bekliyor. İmza: ANA-B3 |
| Köy takip c: Atölye'nin açtığı Kalıplar başlığı mekân sayfalarıyla aynı ölçü/hizada (#200 PM finali; hat B, ANA-B3) | `v2/kalip-baslik` (#224 üstünde) | PR #233, inceleme ONAY 7090943540; PM finali bekliyor. İmza: ANA-B3 |
| AKIS pilot düzeltmeleri (PM 7055715440 md. 1–6, TARGET3c) | `v2/akis-pilot` | PR #186 (#184 üstüne): çubuk/elmas ilerleme, kalıp yuvası ve K(t) içi örnekler, adsız profilde ad maddesi geçilir, durak girişi öğrenci cümlesi, tablo/hatırlatma/görev gövdeleri, akışta çeldirici yalnız halka ve bilinenlerden (3 şık yoksa tanıtım, kanıt yok); 1. tur P1-1…P1-6 düzeltildi, fark doğrulaması · **birleşti** (toplu 6, main `987f6ae`, 22.11) |
| AKIS AK-10 3. adım: `resimden_sec`, `eslestir` (TARGET3b 3–4) | `v2/halka-turleri` | PR #183: çekirdek + bileşenler + e2e (`v2_halka_tur.py`); yalnız e2e'de `#/__halka-turleri`; görülen fotoğraf servis işçisi önbelleğinde (`dw2-foto`); ekrana bağlanması #184 |
| Ses: kabukta yavaş kademeleri duraklarla, hız ölçümü (gecikme + üç kademe), üst güvenli alan şeridi (PM 7061304527, 7061337043) | `v2/ses-olcum` | PR #194: 1. tur DEĞİŞİKLİK GEREKLİ (7063836097) → P1-1 taşma, P1-2 kabukta karar/uyarı, P1-3 STATUS düzeltildi; fark doğrulaması · **birleşti** (toplu 6, main `987f6ae`, 22.11) |
| Bildirim balonu dokunuşu yutmaz (`pointer-events: none`); gezgin `#/ben/ayarlar` öğe 55 kırmızısı (hat B, ANA-B3) | `v2/toast-gecirgen` | PR #230, inceleme ONAY 7090814300; takip: Ayarlar'da balonun yeri |
| Kelime fotoğrafı önce raftan: kart + resimden seç; Profil'de raf kayıt sayısı (PM 7088230583 md. 3; hat B, ANA-B2) | `v2/raf-kart-foto` | PR #204: 1. tur DEĞİŞİKLİK GEREKLİ (7088839434) → P1-1 atıf `sorgular`dan, P2-1/2/3/6 düzeltildi; fark doğrulaması. KAPI kırmızısı (7123119259, WebKit: yeniden yüklemede raf fotoğrafı gelmiyor) → kapalı önbellek Cache Storage'dan IndexedDB'ye (`meta` → `raf:depo:`; ANA-F7). İmza: ANA-B2 |

## İçerik sayacı (PM-015; hedef / taslak / onaylı / yayında) — 2026-11-20
| Seviye | Kelime kartı | Kalıp | Senaryo (tam) | Mini senaryo | Diyalog grafiği | Okuma | Dinleme | Haber | Madde bankası |
|---|---|---|---|---|---|---|---|---|---|
| A1 | — / 505 / 505 / 0 | — / 40 / 40 / 0 | — / 1 / 0 / 0 | — / 1 / 0 / 0 | 0 | 0 | 0 | 0 | seviye tespiti 2241 (tüm seviyeler) |
| A2 | — / 463 / 463 / 0 | — / 10 / 10 / 0 | — / 2 / 0 / 0 | — / 2 / 0 / 0 | 0 | 0 | 0 | 0 | — |
| B1 | — / 192 / 192 / 0 | — / 11 / 11 / 0 | 0 | 0 | 0 | 0 | 0 | 0 | — |
| B2, C1, C2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | — |
Kalıpların 61'i de onaylı (main, `patterns.json`). Hedef sütunu (günlük: yazar ≥2 ünite parçası, lex 150–200 kart, dilbilimci aynı gün) hat başlayınca günlük doldurulur. BY-8 tükenme tahmini: K2 motoru (R1) gelene kadar hesaplanamaz.
R0 temel paket: 11 ders, 201 öğretim öğesi, 401 alıştırma; 10'u main'de (#51), r0-11 "Sonu kişiye göre değişir" (Präsens kişi ekleri; M1 2. gün, PM kararı #122 20.11) main (#141). Kelime sayıları `card:false` işlev kelimelerini saymaz.
B5 (PM 20.11 05:32, ders profili): 1. gün dersi r0-01 "söyle" ağırlıklı (#145; tr_de 10 → 4, listen_and_respond 3 → 9); 2. gün dersi r0-02 "dinle" ağırlıklı (#147; tr_de 9 → 4, listen_and_respond 3 → 11); 3. gün dersi r0-03 "sayı" profili (#155; pick 5 → 3, tr_de 10 → 6, transform 4 → 7, listen_and_respond 3 → 9).
PM-078 D omurga taslağı: `content/v2/curriculum/omurga.json` (52 hafta; 1 / 2–8 A1 / 9–24 A2 / 25–52 B1; ilk 8 hafta gün gün; birikimli kelime A1 695, A2 1370, B1 2425, Goethe ≈650/1300/2400). Yazar → dilbilimci (11 düzeltme) → okur (2 tur, 49 → 0, 2. turda 3 satır düzeltildi). PM okuması bekliyor.
PM-078 C (cümle kapısı) ölçümü (#161; kural 2. sürüm PM #163 kararlarıyla: yalnızca gösterilen biçim bilinir, kalıp bütün olarak, kendi kartı olan sözcük kartıyla): M1 155 kartın 46'sında bilinmeyensiz örnek; görev cümlesi hiç olmayan 58 kart; her karta 2 görev cümlesi için 168 ilk karşılaşma cümlesi (1.–3. gün 115); gün cümlelerinde görev ihlali 65. Rapor `docs/v2/reviews/c-olcum-m1.md`.
PM-078 B (Halka) 1. gün önerisi, 2. sürüm: 5 halka (5/5/4/5/6 kart; kart ilk kullanıldığı halkada), halka kalıpları, 50 görev cümlesi (bilinmeyen 0, her birinde accepted 3), 5 mini sahne (ortam + soru). Yazar → dilbilimci (son metin KAPANDI) → okur (GERİ 0). `docs/v2/reviews/halka/gun-01-halkalar.json`; şema (AKIS AK-5) gelince `gun-01.json`'a taşınır.
PM-078 B (Halka) 2. ve 3. gün önerisi: 2. gün 5 halka (aylar, doğum günü, mevsim ve izin, açık/kapalı), 3. gün 5 halka (sayılar, numara, adres, yeni ofis); her gün 50 görev cümlesi (bilinmeyen 0, accepted ≥3), halka başına önceki günden ≥2 cümle, günde bir çıkarım sorusu. Yazar → dilbilimci (KAPANDI) → okur (2 tur, 22 → 0). `docs/v2/reviews/halka/gun-0{2,3}-halkalar.json`.
PM-084 hat C (1a): 2. ve 3. gün halkaları `gun-02.json` / `gun-03.json` içinde (AK-5; öneri dosyalarıyla eşit). Takas: `wohnen` ve `kommen` 2. güne, `offen` 3. güne (2. gün 26, 3. gün 25, 5. gün 24 kart). 2. günün kalıp çerçevelerine o adımın kartlarıyla kurulan 5 görev cümlesi (am …, Ihr …, Im August habe ich …, Wann ist …?, von … bis …); 3. gün h4'te 1 cümle değişti. 2. gün 57, 3. gün 50 görev cümlesi; her kalıp çerçevesinde örnek var. Dilbilimci (6 madde, KAPANDI) → okur (6/6).
PM-078 B (Halka) 4. ve 5. gün önerisi: 4. gün 5 halka (fırında fiyat, küçük ekmek ve poşet, kasada toplam, nakit/kart, pazar ve yaş), 5. gün 5 halka (saat ve süre, halb/Viertel, günün bölümleri, randevu uyuyor mu, doktor yine burada); her gün 25 kart (F2 küçük sözcükleri: 4. gün Euro, Cent, noch; 5. gün schon, nur, gern, dann), 50 görev cümlesi (bilinmeyen 0, accepted ≥3), 10 kalıp, 5 sahne. Yeni kartlar `lx:Euro`, `lx:Cent` (batch-015). 3. günde #177 takibi (im Büro kalıbı, h4 sorusu). Yazar → dilbilimci (KAPANDI) → okur (2 tur, 11 → 0).
PM-078 B (Halka) 6. ve 7. gün önerisi: 6. gün 5 halka (tarih ve sıra sayıları, ad ve soyad, soru sözcükleri, form bilgileri, neden/ne sıklıkla/ne kadar; 22 kart, F2 ekleri oft, sehr), 7. gün M1 kapısı 4 halka (kendimi anlatıyorum, randevu istiyorum, tekrar eder misiniz, yiyebilir miyim; 17 kart, görev cümlelerinin çoğu 1.–6. günün tekrarı); 44 + 34 görev cümlesi (bilinmeyen 0, accepted ≥3). Yazar → dilbilimci (KAPANDI) → okur (2 tur, 6 → 0).
PM 7052062209 (İÇ 2, 5): `wohnen` ve `kommen` kartları 2. güne (r0-11 onları 2. günde öğretiyor), `offen` 3. güne; 2. gün 26, 3. gün 25, 5. gün 24 kart (2. günün öteki 23 kartını r0-02 öğretiyor, ilke sayı eşitliğinden önce). `zu` = "fazla": M1 halkaları, gün dosyaları, r0-05 ve 12 partide 120'yi aşkın Türkçe satır; okur 96/96. Gün toplamı (b) ölçümü denetçide rapor kipinde (2.–7. gün dünün kartları 33/6/26/4/7/10).
B7 adsız biçimler (hazır tanımı 7050003328): M1 gün dosyaları ve 7 temel derste 98 `_adsiz` alanı (50 nesne, 18'i adsız hâlde yeniden kuruldu); kapsamdaki 14 dosyada B7 uyarısı 0. Yazar → dilbilimci (10 bulgu, KAPANDI) → okur (73 satırda 2 geri, kapandı). Yuvasız kardeş alanlardaki "adını söyle" çelişkileri (Ç1–Ç6) ANA'da. Senaryolar ve `patterns.json` sonraki parti.
PM-084 hat C (1b): 4.–7. gün halkaları `gun-04.json` … `gun-07.json` içinde (AK-5; öneri dosyalarıyla eşit): 1. hafta 34 halka, 335 görev cümlesi, hafta içinde aynı cümle iki kez yok. Doğrulayıcının taşımada çıkardığı 9 hata içerikte kapandı: 5. gün h1 kalıbına **zu spät – zu früh**, 6. gün h1 kalıbına **der Zweite – der Dritte – der Vierte** eklendi, 6. gün h4'te 1 cümle değişti; ayın günü tek başına büyük harfle (der Zweite, am Dritten). Halkalardaki 5 ad yuvalı maddeye `_adsiz` biçimi (5.–7. günde B7 uyarısı 0). Dilbilimci (3 + 6 madde, ek turlarla KAPANDI) → okur (9/9) → örneklem (114 madde; halkalarda 100'de 1 hata, düzeltildi; adsız yönerge çelişkileri Ç1–Ç6 ANA'da).
PM-081 B kelime resmi 2. katman: `content/v2/media/resim/harita.json` kart → Noto Emoji (Apache 2.0); yalnız tek anlama gelen somut kartlar, 135 kart (1.–7. gün 27; açık fotoğraf ya da emoji 28/155, medya dalındaki yeni fotoğraflarla 34), 48 kartta "aynı halkada çıkmasın" notu. Yazar → dilbilimci (142'den 8 çıkarıldı, 2 değişti; MEDYA adaylarından Tüte; KAPANDI). Paketleme ve `resimSecenekleri` ANA'da. PM-081 A1: FORMAT.md A9 "derlenmiş metin.json medya dalında".
B4 kart kuralları (#88, #96): parti dosyalarında K1 isim boşluğu, 3+ eşdizim ve somut kelimede örnek başına fotoğraf sorgusu uyarıları 0 (150 kart kapandı). Doğrulayıcının "görselsiz örnek" sayacında kalan 82 kart eski `lexemes.v1.json` kartları; taban 0 / 0 / 82 (ANA, birleştirmede).
B5 fotoğraf seçimi (#91): 308 yerin 40'ına açık lisanslı fotoğraf seçildi, 220'si reddedildi, 48'i soyut; 332 kısa ikinci sorgu A10 hattına verildi. Hedef somut kelimelerin %85'i; Openverse sonrası ikinci tur.
Gün sınavı (#110, PM-066 madde 3): M1'in 7 gününe `gun_sinavi`, gün başına 11 madde (4 dikte, 4 yazılı üretim, 2 sesli üretim, 1 mini prova), toplam 77; yazar → dilbilimci (22 düzeltme) → okur (157 satır, GERİ 0).
A9 örneklem (#173): klip-01 ve klip-07 metni eksik turlu (ANA elle hizalama), klip-06 iki sözcük makine kulağı bekliyor; üçünde `orneklem_onay` açık. klip-06 7. tur diktesi ve gölgesi çıktı; klip-04/05 `ortam_tr` bağlı olmayan günü anmıyor.
PM-062 (cümle havuzu): M1'in 155 kartında en az 6 örnek ve en az 6 boşluk (155 × 6 örnek, 936 boşluk); yazar → dilbilimci → okur, 4 grup.
K1 çekirdeğin kalanı (PM-062 sırası, sıklığa göre): K1 çekirdeğin tamamı (1.205 kart: M1 155 + K1 kalanı 1.050) en az 6 örnek + 6 boşluğa çıktı (grup 05–25; 24–25 sıklık listesi dışındaki 106 K1 kartı); sıradaki gruplar aynı hattan. PM-069 boşluk kuralı (cevap yalnızca kartın kelimesi ya da eşdizimi): sözlükte kural dışı boşluk 684 → 4; kalan 4'ü sayacın yanlış alarmı. Küçük kelime boşlukları (PM 20.11 04:20): M1'de 128, K1'in kalanında 779; sözlükte artikel, edat ya da iyelik soran boşluk 0. Kişiye göre fiil ipuçlarının 458'i mastarı da gösteriyor (`docs/v2/reviews/lexicon-pm069-bosluk.md`).
Okur turu (PM-046, hedef ≤1,5): kelime 001–003 5 tur, R0 6 tur, M1 kartları 8 tur (hedef tutmadı). Geri dönen türler (hata notunda Türkçe niyet, çelişen ipucu) yazar ve lex görevine eklendi.
B6 (`forms`, eşdizim, fotoğraf sorgusu; #58): 927 kartın tamamı (#81: 825, #83: 102). Okur turu B6: 13 grupta 32 tur (grup başına 2,5; hedef tutmadı). `forms` alanı boş kalan 17 kart #85'in `also_ok` alanıyla dolduruldu (#102). Sözlükte 1.266 kartta 7.598 boşluk; 331 kartta 1.108 boşlukta `also_ok` (#102 öncesi 4; #103 M1 cümle havuzu ve K1 6 cümle turuyla). Bahçe ipucu artık soru sırasında kapalı (#85).
Sözlüğün tamamı onaylı: taslak partiler 004–008'deki 394 girdi tam incelemeden geçti (Almanca örnekler, eşdizim, kart verisi; 8 grupta 139 kartta düzeltme, kalan 0) ve okurdan geçti. `lx:Million` B1 → A2.

## Açık PR'lar (2026-11-19 23:40 UTC, geçmiş — güncel tablo yukarıda)
| PR | Dal | Teslim | Durum |
|---|---|---|---|
| #122 | `v2/bosluk-ogretim` | PM-069 P0: öğretilmemiş boşluk sorulmaz; tanıtımda eşdizimler ve çoğul | 2 tur inceleme; PM Gördüm; WebKit "Başka cümle" karesi düzeltiliyor |
| #123 | `v2/api-adres` | Worker adresi derleme yapılandırmasında | **[PM-KİLİT]**: alt alan adı nötrleşince (PM 7024109445) |
| #125 | `v2/workers-ai` (#123 üstüne) | Workers AI sağlayıcısı (deneme), D-120 | 2. tur ONAY; WebKit 3/3 yeşil; #123'ü bekler; PM Gördüm bekler |
| #126 | `v2/bahce-aralik` (#122 üstüne) | PM-069 madde 3: tanıtım ile ilk soru arası ≥2, köprü | 2. tur düzeltildi; PM Gördüm bekler |
| #128 | `v2/baslik-dugme` | PM-074 G2 + md. 2–3: üst çubuk başlığı tam (sığmazsa çip alt satıra), medyada tek oynat + hız anahtarı (B7 korunur), senaryoda birincil eylem dinlemek, altyazılı dinleme yeniden çalınır | 1. tur DEĞİŞİKLİK GEREKLİ → P1-1/2/3 ve P2-1…7 düzeltildi; 2. tur inceleme ve PM final bekler |
| — | `v2/esdizim-uc` | PM 7024150313: en çok 3 eşdizim, "Daha fazla" | #122 birleşince PR |
| #159 | `v2/a9-klip` | PM-069 madde 4 + PM-078 F: hattın ölçtüğü klipler günün videosu (bugün 2., 4., 5. gün; 1., 6., 7. gün İÇ örneklem onayı bekliyor); ön öğretim dinlemeden önce | inceleme 1. tur DEĞİŞİKLİK GEREKLİ → düzeltildi, 2. tur |
| — | `kaynak/gorsel` | B14 boy denemesi (512 / 768×576) | 20.11 00:12 UTC koşusu |

### Birleştirme turu (PM-007, 2026-11-17)
- `main`'e birleşti: #2 (T04), #3 (çalışma düzeni), #18 (v2_core bekleme düzeltmesi), #20 (PM tasarım dili), #16 (PM gereksinim kaydı), #19 (yığının tepesi: #4–#17'nin bütün commit'leri, merge commit ile SHA'lar korunarak), #21 (PM yol haritası).
- Kapatıldı (gerekçe PR'da: "#19 ile main'e birleşti"): #4, #5, #6, #7, #8, #9, #10, #11, #13, #14, #15, #17.
- #19 kabulü: check + WebKit iPhone 15 + iPhone 16 Pro Max yeşil (`ecf5fa0`). iPhone 15'teki uzun basma testi hedefi JS ile seçecek şekilde sağlamlaştırıldı.
- /v2/ yayını: deploy-v2 → gh-pages `v2/` (etiketler `v2-20261117-1`, `v2-20261117-2`).

## PM kanalı (D-080)
- Genel talimatlar: issue #12; PR'a özgü: PR altında `[PM]` yorumları. Her anlamlı adımda ve her birleştirmeden önce okunur; her talimata ✓/✗ yanıtı.
- Bekleme gerekirse send_later ile 60 dk'da bir #12 kontrolü.
- Son okuma: 2026-11-17 23:10 UTC.
- PM-001 ✓ (v2; v1 kalıntıları T05'te onay bekliyor) · PM-002 → R1 · PM-003/004/005 ✓ · PM-005.1 ✓ (#16 birleşti) · PM-006 sırada (#20 birleşti) · PM-007 ✓ (birleştirme turu; v1 17b kapıdan sonra yayın) · PM-008 ✓ (RQ-Ş13…Ş32) · PM-009 ✓ (RQ-S28, LS-0.4, LS-17 R6–R8, LS-17.2) · PM-010 ✓ (#21 birleşti, R1-44/45) · PM-011 ✓ (KUTUPHANE.md, YOL §2.1, R1-47…49) · PM-012 ✓ (KUTUPHANE §11–12) · PM-013 → #34 · PM-014 ✓ (4 belge, okuma listesi, R1-50…57, KAYNAKLAR §5.1) · PM-015 ✓ (KUTUPHANE §10.1, içerik sayacı; hat: Advent dilbilimcide) · PM-016 → plan R1-58…60, ilk PR (TS-5.1) hazır · PM-017 → okur tanımı + R1-61, şema PR'ı sırada · PM-018 ✓ (belgelerin güncel hâli alındı) · PM-019 ✓ (R1-62; Worker'da Gemini kapatma ayrı PR) · PM-020 ✓ (METIN_MERDIVENI.md, R1-63) · PM-021 ✓ (R2) · PM-022 ✓ (R1-64) · PM-017 eki ✓ (IFADE_ORNEK.html/png, R1-65).
- Son okuma: 2026-11-18 00:00 UTC.
- Not: YOL_HARITASI.md'deki sınav günü ve ondan türeyen R5 tarihi D-075/PM-001 gereği nötrleştirildi (yalnızca cihaz profilinde); #12'de bildirildi.

## R1 görev dökümü — "İlk telefon" (LS-17 R1; kabul: LS-16.3 simülasyonu ilk hafta senaryosunu baştan sona tamamlar + yapay zekâsız gün geçer)
| # | Görev | LS / kaynak | Durum |
|---|---|---|---|
| R1-01 | İlk ekran "İlk cümlen": doğrudan konuşma, ilk başarı ≤60 sn; giriş zorunlu değil, veri önce cihazda | LS-2.1, LS-2.2, PM-002 | yapılacak |
| R1-02 | Kısa profil tek ekran (ad, hitap, zorlanılan durumlar, günlük süre, bağlam soruları), hepsi isteğe bağlı | LS-2.1 (1:40), D-061 | kısmen (ad+hitap var) |
| R1-03 | Oyun gibi seviye tespiti ≤5 dk (3 hızda dinleme, 5 kurma, mini telefon), atlanabilir, "sınav" kelimesi yok | LS-2.1 (3:00) | yapılacak (mevcut tespit 12–15 dk) |
| R1-04 | 60 sn "kendini anlat" kaydı (yalnızca cihazda), aylık karşılaştırma | LS-2.1 (8:00), LS-16.1, H4 §9 | yapılacak |
| R1-05 | "Nasıl öğreneceksin" 3 kart + bugünün planı, ilk seans hemen | LS-2.1 (9:00–9:30) | yapılacak |
| R1-06 | Giriş/eşitleme önerisi ilk oturumdan sonra; YZ özellikleri girişe kadar YZ'siz yedekle | PM-002, LS-14.2 | yapılacak |
| R1-07 | Pilotta kullanılan kalıplar reviewed | LS-17 R1, D-063 | sürüyor (yazar 61/61 bitti; dilbilimci: pilotun 14'ü kapandı, kalan 47 inceleniyor) |
| R1-08 | İçerik: strateji 01–03, telefon 01–02, arzt 01 — yer tutucular, iki heceleme, dünyaya bağlama, reviewed | LS-2.3, H4-c, PM P1/P2 | sürüyor (01'ler dil incelemesinden geçti; 02–03 beklemede) |
| R1-09 | Kurma merdiveni 10 basamak; basamak 3–5 kalıp verisinden üretilir | LS-6.2 | kısmen |
| R1-10 | Hız turu (4 sn, kişisel rekor; yalnızca doğru üretilmiş öğeler) | LS-6.4 | yapılacak |
| R1-11 | Önce konuşma: mikrofon varsayılan, yazma isteğe bağlı | LS-6.5 | kısmen |
| R1-12 | Kulak Salonu basamak 1–2 + "sonraki cümleyi tahmin et" + sayı/saat/heceleme 2 dk akışı | LS-8.1, 8.2, 8.4 | kısmen (senaryo dinlemesi) |
| R1-13 | Bağlam modları: Masa + **Araba** (ekransız beklemeli hatırlama, sesli komutlar, otomatik ilerleme, güvenlik notu) | LS-5.5 | yapılacak |
| R1-14 | Günlük motor: 4 seans = 4 kol, "Bugün nasılsın?", etkinlik türü değişimi, ≥4 gün şablonu | LS-5.1–5.4 | yapılacak |
| R1-15 | Döngüsüzlük çekirdeği: 14 gün kuralı, aynı tip ≤2 art arda, yenilik oranı ölçümü | LS-12.3, H4-d | yapılacak |
| R1-16 | Tekrar ekranı: FSRS kuyruğu, günlük yük 12 aktif / 25 pasif, 25 dk üstünde otomatik azaltma | LS-7.3, 7.4 | yapılacak |
| R1-17 | Oyunlaştırma: XP tablosu, seri (+dondurucu), günlük 3 küçük hedef, kombo | LS-13.2, 13.5, 13.6, 13.8 | yapılacak |
| R1-18 | Gelen arama kademe 1 (yerel bildirim + tam ekran zil + arama kartı); pilot: Dr. Weber'in muayenehanesinden randevu hatırlatma | LS-9.2, H4-e | yapılacak |
| R1-19 | Gerçek konuşma öncesi (2 dk prova + arama kartı) / sonrası (hatırlananı anlat → koç) + hukuki uyarı | LS-10.5 | yapılacak |
| R1-20 | Kurtarma modu (10 dk; seri bozulmaz; 2 gün açılmazsa öneri) | LS-10.6, H4 §10 | yapılacak |
| R1-21 | Hatadan mini ders (aynı D1/D2 hatası 2 kez → ertesi gün S1'de 3 dk) | LS-10.3 | yapılacak |
| R1-22 | Yerel ölçüm: açılış, tamamlama/bırakma, ekran bazında bırakma noktası, yenilik oranı | LS-16.2 | kısmen (aşama 1–2, rol oyunu süresi) |
| R1-23 | /v2/ yayını + v1 Bugün'e "Yeni: Gerçek hayat dersleri" kartı (v1 17b, tam v1 kapısı) | H2 hızlı hat, PM-007 | sürüyor (/v2/ yayında; v1 17b PR'da) |
| R1-24 | LS-16.3 öğrenci simülasyonu (qa, bilgi kısıtlı): 6 madde, ekran görüntüleriyle | LS-16.3 | yapılacak |
| R1-25 | Kelime çeşitliliği: yanlış öğe ~4 madde sonra başka cümle + başka fotoğrafla (en çok 3 kez), sonraki oturumlarda da farklı; son 3 cümle ve son fotoğraf tekrar etmez; kart yüzleri döner (tanıma / üretme / dinleme); birim + e2e (v1 vartest eşdeğeri) | PM-003, RQ-S10, RQ-Ş07 | yapılacak |
| R1-26 | Fotoğraf: Worker /photos Pixabay → Pexels → fotoğrafsız; PIXABAY_KEY yalnızca Worker'da; kullanım şartları + atıf DECISIONS'a; somut kelime = kelimenin kendisi, soyut = cümlenin sahnesi; düşük güvende fotoğraf yok | PM-003, RQ-S11 | kısmen: PR #189 Worker `/v1/pixabay` MEDYA aracı (jetonlu; fotoğraflar seçilip açık depoya girer, uygulama Pixabay'e doğrudan gitmez). Uygulama içi Pixabay → Pexels sırası yok (PM 7055725467 md. 2) |
| R1-27 | YZ dayanıklılığı: Cloudflare Workers AI ikincil sağlayıcı (yalnızca ücretsiz pay aşımında **reddettiği** doğrulanırsa; yalnızca equiv/explain/say_it); sıra kural → Gemini → (Workers AI) → YZ'siz; Profil'de "yapay zekâ durumu" satırı; iki sağlayıcı için dayanıklılık testleri | PM-004, RQ-S19, RQ-S20, LS-14 | yapılacak |
| R1-28 | iOS yerel veri kalıcılığı: gerçek iPhone'da doğrula; eşitleme + haftalık otomatik yedek; veri kaybı testi | RQ-P01, RQ-V23 | yapılacak |
| R1-29 | Mikrofon izninin tekrar sorulması (WKWebView): gerçek iPhone'da doğrula; gerekirse kabukta kalıcı izin | RQ-P02 | yapılacak |
| R1-30 | Premium Almanca ses rehberi (iOS ayarları, isteğe bağlı) + en iyi Almanca sesin otomatik seçimi | RQ-P03, RQ-V27 | yapılacak |
| R1-31 | Konuşma tanıma hatası cezasız: hoşgörülü eşleme, "Doğru söyledim", yazarak yedek | RQ-P04, RQ-V24 | kısmen ("Benim cevabım da doğru" var) |
| R1-32 | Gün sınırı 04:00 Europe/Berlin (seri, günlük hedef, Pomodoro günü) | RQ-P05 | yapılacak |
| R1-33 | Çevrimdışı: bugünün içeriği ve sesleri önceden önbellekte | RQ-P06 | yapılacak |
| R1-34 | Bildirimler: sessiz saatler, günde en çok 2 (hatırlatma + gelen arama) | RQ-P07 | yapılacak |
| R1-35 | Güncelleme yalnızca oturum aralarında uygulanır | RQ-P20 | yapılacak |
| R1-36 | Güvenli alan 59 px testi; seslendirme filtresi (noktalama okunmaz, karışık dilli satır bölünür) testi | RQ-K07, RQ-K08, RQ-V26 | kısmen (ttsClean taşındı) |
| R1-37 | Mikrofon güvenilirliği: 50 denemede ≥49; düğmeden kayda ≤300 ms; ikinci dokunuş iptal; oturum sonunda mikrofon tamamen kapalı; izin sonrası ilk kart çalışır; seviye göstergesi | PM-008 §1, RQ-Ş13 | yapılacak |
| R1-38 | Doğal ses öncelikli: ücretsiz katmanda önceden üretilmiş içerik sesleri (pilot senaryolar), cihaz sesi yedek; "yavaş" ≈0,7×; diyalogda karakter başına ayrı ses. Sağlayıcı yalnızca faturasız doğrulanırsa (PM-004 kuralı) | PM-008 §2/3/8, RQ-Ş14/15/20, LS-8.6 | yapılacak (önce sağlayıcı araştırması, DECISIONS) |
| R1-39 | Geçiş ve gösterim kuralları: doğru cevaptan sonra ses + açıklama bitmeden otomatik geçiş yok; cevap sorudan önce görünmez; duraklat/devam (1–2 sn geri sarma) | PM-008 §5/6/7, RQ-Ş17/18/19 | yapılacak |
| R1-40 | Çalışma ekranı kaydırmasız tek ekran (iPhone 15 + SE) — görsel test | PM-008 §10, RQ-Ş22 | yapılacak |
| R1-41 | DESIGN.md uygulaması (PM-006) + sayaçlar taşmaz (üst sınır/biçim testi) | PM-006, PM-008 §12, RQ-Ş24 | sıradaki |
| R1-42 | Kesintili kullanım: oturum madde düzeyinde kaydedilir, her an bırakılıp kaldığı yerden sürer | PM-008 §20, RQ-Ş32 | kısmen (bölüm düzeyi) |
| R1-43 | (PM-008 §19'un R1 parçası) haftalık özetin paylaşım menüsüyle gönderilmesi → R1-45 ile birlikte | RQ-Ş31 | yapılacak |
| R1-44 | Bugün'ün en üstünde "Bugünün adımı": bugün yapabilir hale gelinecek tek şey; gün sonunda başarıldıysa Raute dolar; 3 gün adımsızsa koç planı sadeleştirir | PM-010 §5, YOL_HARITASI §3 | yapılacak |
| R1-45 | "Haftalık özeti paylaş": tek dokunuşla kişisel bilgi içermeyen sayılar (odak dk, sesli cümle, yeni kalıcı öğe, gerçek görev, İngilizceye kaçma, takılınan ekranlar) iOS paylaşım menüsüyle | PM-010 §5, YOL_HARITASI §3 | yapılacak |
| R1-46 | R1 raporu: altı kapı (öğrenci, öğretmen, dilbilimci, test uzmanı, tüketici, CEO) için ayrı kanıt | PM-010 §3, YOL_HARITASI §1 | yapılacak |
| R1-47 | K2 üretici alıştırma motoru (yapım gereği doğru cümle; 1.000 rastgele cümlede dilbilimci hata ≤ %0,5) | PM-011, KT-1.1 | yapılacak |
| R1-48 | İçerik öğesi etiketleri: seviye / alan / gramer / bant / katman | PM-011 | yapılacak |
| R1-49 | Üretim/öğrenme oranı ölçümü (%70/%30 haftalık esnek hedef) | PM-011, KT-3.1, PM-018 | yapılacak |
| R1-50 | Öğrenci modeli (K0–K5 kanıt düzeyleri, FSRS) + hazırlık kontrolü | PM-014, BY-13, OD | yapılacak |
| R1-51 | `requires` alanı + doğrulayıcı kuralı "öğretmeden isteme" (OD-7) | PM-014, OD | yapılacak |
| R1-52 | Planlayıcı kısıtları (katı: hazırlık, güvenlik, süre, bildirim tavanı; çözümsüz plan 0) + OD-6.1 birim testi + IE-9 kuralları | PM-014, PM-018, BY-13, IE-10 | yapılacak |
| R1-53 | Flashback ve hasta modu | PM-014, BY-13 | yapılacak |
| R1-54 | `policy.json` (bütün eşiklerin tek kaynağı) | PM-014, PM-018 | yapılacak |
| R1-55 | Uçak modu: CI WebKit testi + gerçek cihaz kontrol listesi | PM-014, BY-12, TS-4.5 | yapılacak |
| R1-56 | IE-2'nin 8 öncelikli biçimi canlı: 1 sesli mesaj, 2 gelen arama, 3 posta kutusu, 5 "Haklı mıyım?", 11 kulak oyunları, 13 hız turu, 16 sesli günlük, 17 görünmez kurallar; IE-1 her alt başlıktan ≥2 metin türü | PM-014, IE-10 | yapılacak |
| R1-57 | Değerlendirici adım 1–4 ve 6 (BY) | BY-13 | yapılacak |
| R1-58 | TASARIM TS-5: 1 belirteç/bileşen + emoji/gösterge/saniye temizliği · 2 dört sekme (Bugün, Yol, Köy, Ben) · 3 önce-ses oynatıcı · 4 Köy (Bahçe, Atölye, Kafe), Telefon (sesli mesaj), Posta kutusu (ilk 3 mektup) · 5 mola, flashback, hasta modu, gelen arama kademe 1 | PM-016, TS-5 | 1 hazır (dal), 2–5 yapılacak |
| R1-59 | MIMARI MM-1 katmanları ve MM-4 kuralları CI'da; mevcut kodun taşınması | PM-016, MM | yapılacak |
| R1-60 | CI WebKit matrisine iPhone 15 Pro Max (proje sahibinin cihazı); iPhone 15 küçük ekran kontrolü | PM-016 | yapılacak (tasarım PR'ında) |
| R1-61 | Açıklama standardı OD-9: şema + doğrulayıcı + okur ajanı + 323 açıklamanın çevrimi | PM-017 | sürüyor: şema/doğrulayıcı/arayüz #39; telefon/01 çevrildi; 15 kalıp + 3 Advent okurdan geçti (#40); kalan aykırı 226 (arzt/01, strategie/01, 46 taslak kalıp) |
| R1-62 | Yapay zekâ sağlayıcı sırası (PM-019): Gemini yapılandırmayla kapalı (kod silinmez); Katman 1 cihaz modeli varsayılan sohbet partneri; Katman 2 Cloudflare Workers AI yalnızca şartlar + ücretsiz pay + ücretsiz ret doğrulanırsa (DECISIONS); Profil'de "cihaz → çevrimiçi → yapay zekâsız" | PM-019, BY-0.1 | yapılacak (doğrulama önce) |
| R1-63 | Metin merdiveni: Kolay/Orta/Zor/Acımasız (B2'de Usta), kilitli basamaklar, metin başına 4 Raute, 2–3 hafta sonra üst basamakla dönüş; işaret katmanı (MT-4), 30 soru ailesi (MT-2), asgari görev uyarısı (uzun ≥20, diyalog ≥14, kısa ≥7); posta kutusunda 3 mektup + telefonda 5 sesli mesaj merdiveniyle; Wasserzähler mektubu + 26 görev referans içerik (dilbilimci + okur) | PM-020, MT | yapılacak |
| R1-64 | "Anlamadım" / "Hata var": her ifade kartında, açıklamada, görevde; cihazda kayıt → haftalık özete; "anlamadım" alan açıklama onarılana kadar "Neden böyle?" açık; 2 kez "anlamadım" → otomatik okur kuyruğu; onarım ≤48 saat | PM-022 | yapılacak |
| R1-65 | İfade kartı açıklaması IFADE_ORNEK.png'ye göre: Alltag panelinde çipler + "Aynı anlam" + ne zaman; "Neden böyle?" alt sayfası (kelime başına tek fikir); telefon/01 ilk çevrilen içerik | PM-017 eki | yapılacak (şema PR'ı hazır) |

R2'ye (PM-021): Katman 1 eklentisi model kullanılabilirliğini ve **nedenini** ayırt eder (cihaz uygun değil / Apple Intelligence kapalı / dil uyuşmazlığı / model iniyor), nedene göre tek ekranlık Türkçe rehber gösterir, rehber hiçbir zaman engel değildir ("Şimdi değil" → Katman 0); gerçek cihaz kontrol listesine (BY-12.1b) "dil uyuşmazlığı → rehber" adımı. Cihaz bilgisi depoya/kayda yazılmaz. R2: Haber Odası ve Okuma Salonu metin merdiveniyle (PM-020).

Sonraki sürümlere (PM-014/018): R2 dallanan diyalog grafikleri, karakter hafızası, olay zamanlayıcısı + gelen kutusu, gömülü gecikmeli kontrol, hata bankası (80 desen), haftalık rapor, yerel konuşma tanıma (iOS SpeechAnalyzer → SFSpeechRecognizer; Web API son yedek) ve ses eklentileri (AVSpeechSynthesizer), **Katman 1 teknik denemesi (R2'ye alındı)**, IE-1 her alt başlıktan ≥5 tür, grup sohbeti, meslek paketleri, sınav biçimi seçimi (cihazda) · R3 Katman 1 sohbet partneri (deneme geçerse), dünya simülasyonu, kısa form yerleştirme, kişisel FSRS · R4–R5 seviye sınavı provaları, sınav geri sayımı (cihazda). Paket sesleri CI'da açık lisanslı yerel ses sentezi ile (ses başına lisans); veri Capacitor Filesystem/SQLite; boyut bütçesi. Gemini (Katman 2): AEA şartları kararı proje sahibinde — karar gelene kadar uygulama Katman 2 olmadan tam çalışacak şekilde kurulur, Worker kodu silinmez (PM-018).
| — | Advent / Weihnachtsmarkt mini senaryoları (3), R1'den bağımsız, 27.11.2026'ya kadar | LS-17.0, D-073, YOL_HARITASI §2 | hazır: dilbilimci + okur onaylı, PR #40 (#39'un üstünde) |

R2'ye işlenenler (PM-008): RQ-Ş27 dış kaynak görevleri · RQ-Ş28 evde Almanca · RQ-Ş30 geçmişi anlatma · RQ-Ş31 kart paylaşımı. R3: RQ-Ş29 iş arama/iş görüşmesi alanı (21. alan). R6–R8: PM-009 (LS-17).

### REQUIREMENTS.md → R1 eşlemesi (PM-005.4)
R1 işaretli bütün maddeler yukarıdaki görevlere bağlı. Yer almayanların gerekçesi:
- **A (RQ-S):** S01, S02, S05, S09 R1'de yalnızca ilk dilimle (R1-08, R1-12, R1-18); kalanı R2–R4. S03 mola sohbeti → R2 (kayıtta da R2). S04 → R1-08 (strateji) + R1-22 ölçüm. S06/S07/S14 → içerik standardı ve D-060 (her PR). S08 → R1-09, R1-10, LS-6.3. S10/S11 → R1-25/26. S12/S13 → R1-14 (+ek seans). S15 → R1-15. S16 → R1-13 (araba; spor R2). S17 → R1-17. S18 → R1-19. S19/S20/S21 → R1-27 + değişmez kurallar. S22 → ayar ✓ (yol R5). S24 → EK1/EK2 (her PR). S25 → R1-23, R1-28/29. S26 → R1-24. S27 → R1-04, R1-22.
- **C (RQ-Ş):** Ş01 → yumuşak bekleme + hazır içerik ✓, R1-27. Ş02 → R1-15 + WORLD. Ş03 → R1-21 (LS-10.2). Ş04 → R1-14 (tek Bugün yolu). Ş05 → aşama 5–6 ✓. Ş06 → R1-04, R1-17. Ş07 → R1-25. Ş08 → K1/K2 kartları (sürüyor). Ş09 → partner/gözlemci ✓, altın set (H3-8). Ş10 → ✓ (kural + "kontrol edilemedi" cezasız). Ş11 → R1-27. Ş12 → senaryo standardı + kalıplar (#15).
- **D (RQ-V):** R1'de V01 (Bugün ✓), V04 (araba: R1-13; spor/mutfak R2), V05 (Pomodoro ✓; 14 günlük grafik, seri, dondurucu, 100 dk kutlaması → R1-17), V06 (R1-13), V07 (hız turu R1-10), V11 (R1-09), V24 (R1-31), V25 ✓, V26 (R1-36), V27 (R1-30). Diğerleri R2+ (kayıttaki kararlarıyla): V02 koç R2, V03 B1 yolu R5, V08 "Duyduğum kelime" kısmen ✓, V09 canlı sohbet R2, V10 R1-08 ilk dilim, V12 4/3/2 → **R1'e alınmadı** (LS-17 R1 kapsamında yok; araba modunun akıcılık etkinliği beklemeli hatırlama ile başlar), V13 shadowing kısmen ✓, V14–V16 R2–R4, V17 ödev yardımcısı R2 (PM-005.6), V18 aylık ölçüm R1-04 ilk adım, V19 koç R2, V20 R2, V21 R3, V22 rozet/maskot R1-17 (kapatılabilir), V23 R1-28, V28 arşiv (sahip onayı).
- **E (RQ-P):** P01 R1-28 · P02 R1-29 · P03 R1-30 · P04 R1-31 · P05 R1-32 · P06 R1-33 · P07 R1-34 · P08 R1-04 (+R2 koç) · P09 R1-13 (araba) · P11 R1-12 · P13 R1-19 · P14 R1-20 + R1-17 · P15 otomatik koyu tema ✓, yatmadan önce modu R2 · P16 R1-13 (ekran kapalıyken ses; pil ölçümü gerçek cihazda) · P17 ✓ (EK2 §1) · P20 R1-35. P10, P12, P18 R2; P19 her sürüm (dilbilimci).

## Çalışan ajanlar
- dilbilimci: Advent mini senaryoları (çalışma ağacı `v2/advent-mini`), OD-9 açıklama kuralıyla.
- Durdurulanlar (proje sahibi): kalıp incelemesi (61/61 işaretli, son rapor yok → 47'si onay bekliyor) ve #8–#19 bağımsız incelemesi. Proje sahibi açıkça istemedikçe yeniden başlatılmaz.

## Bekleyenler (depo dışında)
- YAZAR'ın strategie/telefon/arzt 02–04 dosyaları `/home/claude/hold/` altında (D-063: kalıplar incelenene kadar). Oturum kapanırsa kaybolabilir; yeniden üretilebilir.
- T05 listesi (`/home/claude/private/T05_LISTE.md`) proje sahibinin onayını bekliyor.

## LS durum tablosu (yapılacak / sürüyor / bitti / ertelendi)
| LS | Konu | Durum | Not |
|---|---|---|---|
| 0.1–0.3 | Kuzey yıldızı, ölçütler, anti-hedefler | sürüyor | ölçütlerin ölçümü LS-16 ile |
| 2.1 | İlk açılış, ilk 10 dk | yapılacak | R1; bugünkü ilk kurulum form tabanlı (LS-2.1'e aykırı) → yeniden yapılacak |
| 2.2 | İlk başarı ≤60 sn | yapılacak | R1 |
| 2.3 | İlk hafta seti | sürüyor | strateji/telefon/arzt 01 var (taslak); mola sohbeti, hikâye 1, gerçek görev yok |
| 2.4 | İlk hafta sonu ölçütü | yapılacak | R1 simülasyonu |
| 3.1 | 7 bileşen ayrı ölçüm | yapılacak | şu an yalnızca A (dinleme) ve B (kurma) kısmen |
| 4.1–4.2 | Türkçe konuşana özel notlar | sürüyor | mistakes_tr var; ipucu kartları, artikel oyunu, telaffuz yok |
| 5.1 | 4 seans = 4 kol | yapılacak | planlayıcının seans → etkinlik eşlemesi basit |
| 5.2–5.3 | Etkinlik değişimi, 4 gün şablonu | yapılacak | H4 §4 ile |
| 5.4 | "Bugün nasılsın?" seçimi | yapılacak | |
| 5.5 | Bağlam modları | yapılacak | R1: Masa + Araba; R2: spor, toplu taşıma |
| 5.6 | Sesli drama | yapılacak | R2 |
| 5.7 | Kurs senkronu | yapılacak | |
| 6.1 | Birim ifade/kalıp | bitti | D-050 ifade kartları |
| 6.2 | Kurma merdiveni 10 basamak | sürüyor | aşama 3–6 var; basamak 3–5 ve 8 kalıp verisine bağlı (kalıplar yazılıyor) |
| 6.3 | "Almanca nasıl derim?" | sürüyor | yerel + say_it_de var; 3 katmanlı cevap (kalıp + başka sözle) eksik |
| 6.4 | Hız turu | yapılacak | R1 |
| 6.5 | Önce konuşma, yazma isteğe bağlı | sürüyor | mikrofon her alanda; varsayılan hâlâ yazma alanı |
| 6.6 | ≥80 üretim, ≥%50 sesli | sürüyor | ≥80 doğrulayıcıda; %50 sesli kuralı yok |
| 7.1–7.2 | Kelime seçimi, aile, bileşik ayırıcı | sürüyor | aile ✓ (ifade kartı); bileşik ayırıcı yok |
| 7.3 | Pasif/aktif FSRS | bitti | srs.ts; kalıcılık kuralı |
| 7.4 | Günlük yük 12/25, otomatik azaltma | yapılacak | tekrar ekranı yok |
| 7.5 | "Duyduğum kelime" | sürüyor | dokun → listeye ✓; 5 sn ekleme ekranı ve öncelik yok |
| 7.6 | "Şunları anlayabilirsin" | yapılacak | |
| 8.1–8.5 | Kulak Salonu | sürüyor | senaryo dinlemesi var; basamaklı salon, tahmin sorusu, yutulan ses dersleri, sayı/saat akışı yok |
| 9.1 | Destekli → bağımsız | bitti | partner/gözlemci ayrımı, 4 destek düzeyi |
| 9.2 | Gelen arama | yapılacak | R1 kademe 1 |
| 9.3 | Mola sohbeti | yapılacak | R2 |
| 9.4 | 4/3/2 monoloğu | yapılacak | |
| 9.5 | Telaffuz öncelikleri | yapılacak | temel shadowing var |
| 9.6 | Benim cümlelerim | yapılacak | R2 |
| 10.1–10.4 | Koç, düzeltme önceliği, mini ders, haftalık | yapılacak | rapor en çok 3 düzeltme ✓ (feedback_tr) |
| 10.5 | Gerçek konuşma öncesi/sonrası | yapılacak | R1 |
| 10.6 | Kurtarma modu | yapılacak | R1 |
| 11.1–11.3 | Görev merdiveni, telefon maruz kalma, günlük | yapılacak | senaryolarda dış görev (mission) var |
| 12.1 | Başarı bandı %80–85 | sürüyor | %70 kapısı + %50 geri dönüş var; bant ayarı yok |
| 12.2 | Aşama geçişleri | bitti | BLUEPRINT §9 |
| 12.3 | Döngüsüzlük | yapılacak | H4-d |
| 12.4 | Planlayıcı girdileri | yapılacak | |
| 13.1–13.9 | Oyunlaştırma | yapılacak | R1: XP, seri, 3 günlük hedef |
| 14.1–14.2 | YZ içerik uydurmaz; YZ'siz ders | bitti | yapay zekâsız mod her ekranda |
| 14.3 | Gizlilik | bitti | D-061: ad gitmez, yalnızca hitap |
| 14.4 | Kota %80 önceliklendirme | yapılacak | |
| 15.1–15.2 | B1 yolu | ertelendi | R5 |
| 16.1–16.2 | Öğrenme/deneyim ölçütleri | sürüyor | aşama 1–2 süresi ve rol oyunu süresi (p50/p95) ölçülüyor |
| 16.3 | Öğrenci simülasyonu | yapılacak | qa ajanı, her sürümde |
| 16.4 | PR'larda LS kimlikleri | sürüyor | #9'dan itibaren |
| 17.0 | Advent / Weihnachtsmarkt (27.11.2026) | yapılacak | D-073: yalnızca incelenmiş kalıplarla |
| 17.1 | Takvim gerçekçiliği | sürüyor | |

## H3 teslimleri (PEDAGOGY §10)
| # | Teslim | Durum |
|---|---|---|
| 1 | PEDAGOGY / CONTENT_PLAN | PEDAGOGY ✓ · CONTENT_PLAN ✗ |
| 2 | Şema ve doğrulayıcı | ✓ |
| 3 | Sıklık listesi / kapsam raporu | sıklık ✓ · kapsam raporu ✗ (B1 referans PDF'i bekleniyor) |
| 4 | Kalıplar | sürüyor (P0) |
| 5 | K1 kelime | 800/1.000 (taslak) |
| 6 | Pilot senaryolar | 3/11 depoda (taslak), 8'i beklemede |
| 7 | Oynatıcı | kısmen |
| 8 | YZ katmanı | kısmen (altın setler yok) |

## Ölçümler
- JS ≈157 KB gzip (bütçe 250) · birim testleri 88/88 · içerik 0 hata
- WebKit (CI, #7): iPhone 15 ✓, iPhone 16 Pro Max ✓
- Rol oyunu p50/p95: gerçek model yok (Worker anahtarı bekleniyor); istemci ölçümü hazır

## Açık sorular (proje sahibi)
- Cloudflare + secret'lar (adımlar `docs/v2/CLOUDFLARE_TELEFON.md`; Gemini anahtarında faturalandırma kontrolü eklendi)
- B1 referans listesi PDF'i (depoya girmez)
- LEX: kaba kelime 809 · lx:Deutsch/deutsch
- T05 onayı

## Sıradaki adım
1. H4-b: WORLD.md (karakterler, 26 hafta, takvim) → PR.
2. Kalıplar biter bitmez dilbilimci (önce pilotun 14'ü) → H4-c: 01'lere yer tutucu, iki heceleme biçimi, dünyaya bağlama → dilbilimci.
3. LS-17.0 Advent mini senaryoları (2–3), 27.11'e kadar yayında.
4. H3 kontrol noktası raporu (durmadan) → R1 görev dökümü (LS kimlikleriyle) ve uygulama.
