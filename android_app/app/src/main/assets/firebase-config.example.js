/**
 * KC MYS - Örnek Firebase Yapılandırma Dosyası
 *
 * Kullanım:
 * 1. Bu dosyayı `firebase-config.js` olarak kopyalayın (veya değerleri doğrudan `firebase-service.js` içine girin).
 * 2. Firebase Console -> Proje Ayarları -> Uygulamalarınız (Web) bölümünden aldığınız bilgileri aşağıya yapıştırın.
 * 3. `firebase-config.js` dosyasını .gitignore ile Git deposu dışında tutun; gizli anahtarları GitHub'a yüklemeyin.
 *
 * Detaylı kurulum adımları için kök dizindeki README.md dosyasına bakın.
 */

window.KC_FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_FIREBASE_APP_ID"
};

// Yönetici (admin) yetkisi tanımlamak istediğiniz e-posta adresleri (küçük harfle)
window.KC_ADMIN_EMAILS = [
  // "admin@example.com"
];
