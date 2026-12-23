# iPhone kabuğunu Codemagic ile derlemek (D-125 md. 2)

Uygulamanın iPhone kabuğu (Kabuk 1.6) GitHub Actions yerine Codemagic'te derlenir. Kabuk 1.6 doğrudan v2'yi açar (`/v2/`); telefondaki eski kabuk v1 ile açılıyorsa bu yeni kabuğu kurman gerekir. Ücret yok: Codemagic'in kişisel ücretsiz katmanı ayda 500 dakika macOS verir, kart istemez; pay dolarsa derleme durur, para çekilmez. Bir derleme yaklaşık 10–20 dakika sürer.

Derleme ayarları depo kökündeki `codemagic.yaml` dosyasındadır. Derleme yalnız sen başlatınca çalışır (kendiliğinden başlamaz). Gizli bir anahtar ya da şifre girmen gerekmez.

## İlk kez (bir kere yapılır)

1. Bilgisayarda ya da telefonda tarayıcıyla **codemagic.io** adresine git, **Sign up / Log in** de, **GitHub ile giriş** seç.
2. GitHub izin isterse Codemagic'e bu depoya erişim izni ver (yalnız bu depoyu seçmen yeterli).
3. Codemagic'te **Add application** (Uygulama ekle) de, kaynak olarak **GitHub**'ı seç, listeden bu depoyu seç.
4. Proje türü sorulursa **Other** (Diğer) seç. Codemagic depodaki `codemagic.yaml`'ı kendisi bulur.

## Her derlemede

5. Codemagic'te uygulamanı aç, **Start new build** (Yeni derleme başlat) düğmesine bas.
6. Açılan pencerede dal (branch) olarak **main**'i, iş akışı (workflow) olarak **iPhone kabuğu (imzasız IPA)**'yı seç, **Start new build** de.
7. Derleme bitince (yeşil tik) derleme sayfasının **Artifacts** (Yapıtlar) bölümünden **App.ipa**'yı indir. Yanındaki `kabuk.json` kabuğun sürümünü ve içindeki eklentileri yazar; kurmak için gerekmez.
8. `App.ipa`'yı bilgisayarına al; iPhone'u kabloyla bağla ve her zamanki gibi **Impactor** ile kur (Impactor'da dosyayı seç, Apple kimliğinle imzalat, kur).
9. iPhone'da uygulamayı aç. Doğrudan v2 açılmalı. **Profil → Ses ve mikrofon → Kabuk** satırında bugünün tarihi ve derleme numarası görünür.

## Derleme kırmızı biterse

- Derleme sayfasında kırmızı adımı aç; en alttaki `HATA:` satırını kopyalayıp #12'ye yaz. Kendin düzeltmeye çalışma: derleme ayarlarını geliştirici düzeltir.
- "server.url v2 değil", "yönlendirmesiz 200 vermedi" ya da "v2 uygulaması değil" yazıyorsa yayındaki sayfada sorun vardır (kabukta değil); yine #12'ye yaz.

## Geliştirici için not

- `codemagic.yaml`, `.github/workflows/ios-build.yml`'nin birebir karşılığıdır. Kabukta bir değişiklik önce `ios-build.yml`'de yapılır, sonra aynen `codemagic.yaml`'a taşınır; iki dosya ayrışmaz.
- Codemagic `main`'i klonlar; kabuk `gh-pages` dalındaki yayın dosyalarından kurulur (`git fetch origin gh-pages`). Kökteki `package.json` (npm çalışma alanları) ile çakışmasın diye bütün adımlar `kabuk/` klasöründe koşar. Yapıtlar: `kabuk/App.ipa`, `kabuk/kabuk.json`.
- Makine `mac_mini_m2` (ücretsiz katmanda faturasız açılan tek macOS türü). `triggering` bölümü bilerek yok: yalnız elle başlatılır.
