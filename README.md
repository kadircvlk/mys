<p align="center">
  <img src="docs/logo.png" alt="KC MYS Logo" width="128" height="128" />
</p>

<h1 align="center">KC MYS — Müşteri Yönetim ve Ekipman Takip Sistemi</h1>

<p align="center">
  <strong>Dinamik E-Tablo (Data-Grid), Mobil Kart Görünümü, Excel (.xlsx) Akıllı Aktarım, Kartvizit OCR ve Opsiyonel Firebase Bulut Senkronizasyonu destekli Web &amp; Android CRM uygulaması.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Web%20%7C%20Android-0284c7?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Android%20Package-com.kcmys.app-10b981?style=flat-square" alt="Package" />
  <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="License" />
</p>

---

## Özellikler

- **Çift Görünüm (E-Tablo &amp; Mobil Kartlar):** Masaüstünde formül çubuklu dinamik Excel tablosu, mobilde dokunmatik kart görünümü.
- **Çevrimdışı (Yerel) &amp; Bulut Modu:** Firebase bağlantısı olmadan `localStorage` ile tamamen çevrimdışı çalışır. İstenirse Firebase bağlanarak çok kullanıcılı gerçek zamanlı bulut senkronizasyonuna geçilebilir.
- **Çok Kullanıcılı Ekip Mimarisi:** Temsilciler (`rep`) yalnızca kendi müşteri kayıtlarını görür; yöneticiler (`admin`) tüm ekibi ve temsilci bazlı portföyleri filtreleyebilir.
- **Akıllı Excel (.xlsx / .xls / .csv) Aktarımı:** Sütun başlıklarını otomatik eşleştirir, tek tıkla Excel dışa aktarır ve örnek şablon indirir.
- **Kartvizit Tarama (Android ML Kit OCR):** Kamera veya galeriden kartvizit tarayarak firma, yetkili, telefon, e-posta ve il/ilçe bilgilerini otomatik doldurur.
- **Özelleştirilebilir Kategori &amp; Ekipman Parkuru:** Varsayılan tüm marka/model önerileri ve kaynaklar temizlenmiştir. Kendi iş kolunuza göre uygulama içinden veya koddan kolayca özelleştirebilirsiniz.
- **Türkiye 81 İl &amp; İlçe Kademeli Filtreleme:** İl seçimine göre otomatik ilçe filtreleme ve tek tıkla harita navigasyonu.
- **Hatırlatıcılar &amp; Bildirimler:** Takip tarihi gelen müşteriler için uygulama içi ve Android sistem bildirimleri.
- **Karanlık / Aydınlık Tema:** Sistem temasına duyarlı otomatik tema geçişi.

---

## Proje Yapısı

```text
kc-mys/
├── web/                              # Web & PWA kaynak kodları
│   ├── index.html                    # Ana uygulama arayüzü
│   ├── app.js                        # CRM, tablo, Excel ve OCR mantığı
│   ├── style.css                     # Karanlık & aydınlık tema stilleri
│   ├── firebase-service.js           # Firebase Auth & Firestore servis katmanı
│   ├── firebase-config.example.js    # Örnek Firebase yapılandırma şablonu
│   ├── manifest.json                 # PWA manifest dosyası
│   ├── logo.png / logo-dark.png / logo-light.png
│   ├── data/
│   │   ├── turkey-data.js            # 81 il/ilçe, kategoriler ve boş ekipman kataloğu
│   │   ├── smart-mapper.js           # Akıllı Excel sütun eşleştirici
│   │   ├── sync-service.js           # Opsiyonel REST API senkronizasyon servisi
│   │   └── mock-data.js              # Başlangıç verisi (boş)
│   └── libs/                         # Yerel kütüphaneler (SheetJS, Phosphor Icons, Firebase SDK)
├── android_app/                      # Native Kotlin Android Studio projesi (com.kcmys.app)
│   └── app/src/main/
│       ├── java/com/kcmys/app/MainActivity.kt
│       ├── res/                      # KC uygulama ikonları, temalar, FileProvider
│       └── assets/                   # web/ klasörünün senkronize kopyası
├── firestore.rules                   # Çok kullanıcılı Firestore Güvenlik Kuralları
├── package.json                      # Başlatma ve Android asset senkronizasyon betikleri
└── README.md
```

---

## Hızlı Başlangıç (Yerel Mod — Firebase Olmadan)

Uygulama, herhangi bir sunucu veya Firebase kurulumu gerektirmeden doğrudan **Yerel Modda** çalışır.

```bash
# 1. Depoyu klonlayın
git clone https://github.com/kadircvlk/mys.git
cd mys

# 2. Yerel web sunucusunu başlatın
npm start
# veya doğrudan Python ile:
python3 -m http.server 3000 --directory web
```

Tarayıcınızda `http://localhost:3000` adresini açarak hemen kullanmaya başlayabilirsiniz.

---

## Firebase Bağlantı Rehberi (Bulut &amp; Çok Kullanıcılı Mod)

Güvenlik amacıyla bu depoda **hiçbir Firebase API anahtarı veya proje bilgisi yer almamaktadır**. Kendi Firebase projenizi bağlamak için aşağıdaki adımları sırasıyla uygulayın:

### 1. Firebase Projesi Oluşturun
1. [Firebase Console](https://console.firebase.google.com/) adresine gidin ve **Add project (Proje ekle)** butonuna tıklayın.
2. Projenize bir isim verin (ör. `kc-mys-crm`) ve kurulumu tamamlayın.

### 2. Authentication (Kimlik Doğrulama) Servisini Açın
1. Sol menüden **Build &rarr; Authentication** bölümüne girin ve **Get started** butonuna tıklayın.
2. **Sign-in method** sekmesinden **Email/Password** sağlayıcısını seçin.
3. **Enable** anahtarını açın ve **Save** butonuna basın.

### 3. Cloud Firestore Veritabanını Oluşturun
1. Sol menüden **Build &rarr; Firestore Database** bölümüne gidin.
2. **Create database** butonuna tıklayın.
3. Konum (ör. `eur3 (europe-west)`) seçin ve **Start in production mode** seçeneğiyle veritabanını oluşturun.

### 4. Firestore Güvenlik Kurallarını (`firestore.rules`) Yükleyin
Proje kök dizininde hazır bulunan [`firestore.rules`](firestore.rules) dosyası:
- Temsilcilerin (`rep`) yalnızca kendi oluşturduğu (`createdByUid == request.auth.uid`) müşterileri görmesini ve düzenlemesini sağlar.
- Yöneticilerin (`admin`) tüm ekip üyelerini ve tüm müşteri kayıtlarını yönetmesine izin verir.
- İstemci tarafından yetki yükseltmesini (`role: "admin"` yazılmasını) engeller.

Kuralları aktif etmek için:
1. Firebase Console &rarr; **Firestore Database &rarr; Rules** sekmesini açın.
2. Depodaki [`firestore.rules`](firestore.rules) dosyasının içeriğini kopyalayıp editöre yapıştırın.
3. **Publish (Yayınla)** butonuna tıklayın.

*(Alternatif olarak Firebase CLI ile `firebase deploy --only firestore:rules` komutunu kullanabilirsiniz.)*

### 5. Web Uygulaması Kaydedin ve Yapılandırma Bilgilerini Alın
1. Firebase Console &rarr; Sol üstteki dişli simgesi (**Project settings / Proje ayarları**) bölümüne gidin.
2. **Your apps (Uygulamalarınız)** altında **Web (`</>`)** ikonuna tıklayın.
3. Uygulama takma adı girin (ör. `KC MYS Web`) ve **Register app** butonuna basın.
4. Ekranda verilen `firebaseConfig` nesnesindeki değerleri kopyalayın.

### 6. Yapılandırma Dosyasını Oluşturun (`firebase-config.js`)
Projedeki örnek şablon dosyasını kopyalayarak kendi yapılandırmanızı oluşturun:

```bash
cp web/firebase-config.example.js web/firebase-config.js
```

Ardından `web/firebase-config.js` dosyasını açıp kendi Firebase bilgilerinizi girin:

```javascript
window.KC_FIREBASE_CONFIG = {
  apiKey: "AIzaSy...",
  authDomain: "proje-adiniz.firebaseapp.com",
  projectId: "proje-adiniz",
  storageBucket: "proje-adiniz.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};

// Opsiyonel: Yönetici rolü tanınacak e-posta adresleri
window.KC_ADMIN_EMAILS = [
  "yonetici@sirketiniz.com"
];
```

> **Güvenlik Notu:** `web/firebase-config.js` ve `android_app/app/src/main/assets/firebase-config.js` dosyaları `.gitignore` içine eklenmiştir. Böylece kendi API bilgileriniz yanlışlıkla GitHub'a yüklenmez.

### 7. Yönetici (`admin`) Rolü Atama
Güvenlik kuralları gereği yeni kayıt olan her kullanıcı varsayılan olarak `"rep"` (temsilci) rolüyle oluşturulur. Bir kullanıcıya yönetici yetkisi vermek için:
1. Kullanıcı uygulama üzerinden normal şekilde kayıt olsun.
2. Firebase Console &rarr; **Firestore Database &rarr; Data &rarr; `users`** koleksiyonuna gidin.
3. İlgili kullanıcının dokümanını açın ve `role` alanını `"rep"` yerine `"admin"` olarak güncelleyin.

### 8. Android Uygulamasına Yansıtma
`web/firebase-config.js` dosyasını oluşturduktan sonra Android projesinin `assets` klasörünü güncelleyin:

```bash
npm run sync:android
```

---

## Kategori ve Ekipman Parkurunu Özelleştirme

Bu depoda tüm sektör/kategori önerileri ve ekipman/cihaz parkuru kaynakları **sıfırlanmış** olarak gelir:

- **Uygulama İçinden:** Yeni kayıt formundaki **"Kataloğa Yeni Marka / Model Ekle"** panelini kullanarak kendi marka ve modellerinizi anında ekleyebilirsiniz.
- **Kod Üzerinden:**
  - Kategorileri düzenlemek için [`web/data/turkey-data.js`](web/data/turkey-data.js) dosyasındaki `SECTORS` dizisini güncelleyin.
  - Ekipman slotlarını, başlıklarını ve hazır marka/model listelerini tanımlamak için aynı dosyadaki `EQUIPMENT_CATALOG` ve `EQUIPMENT_PACKAGE_PRESETS` nesnelerini düzenleyin.
  - Değişiklikleri Android uygulamasına aktarmak için `npm run sync:android` komutunu çalıştırın.

---

## Android APK Derleme

Android projesi `android_app/` klasöründe bulunur ve `com.kcmys.app` paket adıyla yapılandırılmıştır.

### Android Studio ile:
1. Android Studio'yu açın ve **Open** seçeneğiyle `kc-mys/android_app` klasörünü seçin.
2. Gradle senkronizasyonunun tamamlanmasını bekleyin.
3. **Build &rarr; Build Bundle(s) / APK(s) &rarr; Build APK(s)** menüsünden APK oluşturun.

### Komut Satırı (Gradle) ile:
```bash
# Web dosyalarını Android assets klasörüne kopyala ve Debug APK derle
npm run build:apk
```

Oluşturulan APK şu dizinde yer alır:
`android_app/app/build/outputs/apk/debug/app-debug.apk`

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
