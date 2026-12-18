# Rice Roleplay - LSPD Dosya Oluşturucu

Los Santos Polis Departmanı (LSPD) suç dosyaları ve raporları için **tek sayfalık** şablon oluşturucu — Rice Roleplay FiveM sunucusu için. Memur bilgileri doldurur, canlı önizlemeyi görür ve nihai belgeyi Discord'da paylaşmak için **yüksek kaliteli PNG** olarak indirir. Arayüz ve belgedeki tüm metinler Türkçedir.

## Teknoloji

- **React 18** + **Vite**
- **Tailwind CSS 3** (koyu tema)
- **lucide-react** — arayüz ikonları
- **html2canvas** — belge konteynerini PNG'ye çevirir (Türkçe karakterler İ/ı/Ş/ş/Ğ/ğ/Ü/ü/Ö/ö/Ç/ç dahil doğru render edilir)

## Kurulum & Çalıştırma

```bash
npm install
npm run dev
```

Sonra tarayıcıda Vite'ın gösterdiği adresi aç (genelde `http://localhost:5173`).

Production build:

```bash
npm run build
npm run preview
```

## Logo / marka

Amblem sabittir: Rice Roleplay "R" + palmiye motifinin polis rozeti biçimine uyarlanmış saf SVG hâli — `src/components/RiceBadge.jsx`. Üst çubukta, belge başlığında ve soluk arka plan filigranında aynı bileşen kullanılır. Şeklini/renklerini düzenlemek için doğrudan bu dosyadaki SVG yollarını değiştir. Sunucu/departman adları `src/constants.js` → `ORG` nesnesinden yönetilir.

## Nasıl çalışır

| Panel | Rol |
| --- | --- |
| **Sol panel** (`src/components/FormPanel.jsx`) | Tüm giriş alanları: belge türü & durum, Dosya No (otomatik/elle), tarih-saat, memur adı & rozet no, şüpheliler, bölüm başlığı, olay özeti, suçlamalar, kanıt görselleri + açıklamalar. |
| **Sağ panel** (`src/components/DocumentPreview.jsx`) | Resmî, koyu renkli kolluk belgesi. Yazdıkça anında güncellenir. |

**PNG çıktısı** (`src/lib/exportImage.js`): `html2canvas` YALNIZCA `DocumentPreview` konteynerini yakalar (`previewRef`). Sol paneldeki butonlar ve inputlar görüntüye girmez. `scale: 3` ile ~2460px genişliğinde keskin çıktı alınır.

## Dosya yapısı

```
src/
├─ App.jsx                     # Tüm state + iki panelli düzen
├─ constants.js                # ORG (Rice Roleplay/LSPD), belge türleri, durumlar & renkler
├─ lib/
│  ├─ helpers.js               # Dosya No üretimi, tarih, dosya → dataURL
│  └─ exportImage.js           # html2canvas PNG çıktısı
└─ components/
   ├─ FormPanel.jsx            # Sol panel (form + sürükle-bırak kanıt yükleyici)
   ├─ DocumentPreview.jsx      # Sağ panel (yakalanan belge)
   ├─ RiceBadge.jsx            # Sabit SVG amblem (Rice "R" + palmiye, polis rozeti stili)
   └─ ui/Inputs.jsx            # Tekrar kullanılabilir input/select/textarea
```

## Notlar

- Kanıt görselleri `FileReader` ile base64 data-URL olarak saklanır → `html2canvas`'ta CORS sorunu olmaz.
- Tailwind v3 kullanılır (v4'ün `oklch` renkleri `html2canvas` ile uyumsuzdur).
- Oluşturulan belgeler kurgusaldır ve yalnızca roleplay içindir.

## Neon ve Vercel Production

1. Vercel'de `wybepd → Settings → Git` altında `aminsharifli/WYBEPD` bağlantısını doğrulayın. `Settings → Environments → Production` altında Production branch'i ve `Settings → Build and Deployment` altında kök dizinin repo kökü olduğunu kontrol edin. `Settings → Domains` altında `www.wybe-lspd.site` alan adını kontrol edin.
2. `Settings → Environment Variables` altında `DATABASE_URL` değişkeninin Neon entegrasyonundan geldiğini ve Production ortamına tanımlı olduğunu doğrulayın. Eksikse Neon kaynağının Vercel entegrasyonunda `wybepd` projesinin Production ortamına bağlı olduğunu kontrol edin. Aynı ekranda `JWT_SECRET` eksikse **Add New** ile ekleyin, **Production** ve **Sensitive** seçeneklerini seçin ve güvenli biçimde üretilmiş rastgele bir değer kaydedin.
3. Neon kontrol panelinde Production veritabanını besleyen dalı ve veritabanını seçin. **Connect** penceresinde **Connection pooling** seçeneğini kapatın ve bağlantı dizesini yerel `.env` dosyasına `DATABASE_URL_UNPOOLED` olarak ekleyin.
4. Node.js 24 ile bağımlılıkları `npm ci` komutuyla kurun. Önce `npm run migrate:postgres -- --check-source` komutuyla SQLite sayılarını kontrol edin. Ardından `npm run migrate:postgres` komutunu çalıştırın. Betik SQLite dosyasını salt okunur açar, yedi tablonun satır sayılarını ve içeriklerini karşılaştırır ve tüm tablolar eşleşirse işlemi tamamlar. Hedefte fazladan veya farklı kayıt varsa işlem geri alınır. Aynı veriyle tekrar çalıştırılabilir.
5. `npm run typecheck` ve `npm run build` başarılı olduktan sonra doğrulanan Production branch'ine push edin. Deploy hazır olduğunda ana sayfayı ve `/api/health` adresinde HTTP 200 ile `{"ok":true}` yanıtını kontrol edin. Mevcut hesabınızla oturum açıp yetkili bir ekranı açın.

Beklenen SQLite sayıları kullanıcı 21, rütbe 16, tim 8, roster 15, slider 4, yorum 14 ve dosya 5. Kullanıcı kimlikleri ile bcrypt şifre özetleri aynı şekilde aktarılır. Yerel geliştirme için `.env` dosyasında geliştirme PostgreSQL adresini `DATABASE_URL` olarak tanımlayın, bu veritabanını migrasyonla hazırlayın ve `npm run dev` komutunu çalıştırın.

Slider yönetimi HTTP veya HTTPS görsel adresi kabul eder. Mevcut yerel slider görseli Vite'ın statik dosyaları arasında aynı URL'den sunulur. SQLite dosyaları, yerel yüklemeler ve ortam değişkeni dosyaları Git ve Vercel yüklemelerinin dışında tutulur.

Profil bannerı ve hizmet geçmişi için, bu sürüm yayınlanmadan önce hedef PostgreSQL veritabanında bir kez `npm run migrate:profile` çalıştırın. Komut `DATABASE_URL_UNPOOLED` kullanır ve mevcut kayıtları silmeden şemayı ekler. Yeni işlemler bu profil sürümü devreye girdikten sonra kaydedilir. Eski dosya ve yorum kayıtları üzerinden yalnızca mevcut geçmiş gösterilir.
