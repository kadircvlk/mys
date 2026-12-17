/**
 * KC MYS - Firebase Cloud & Multi-User Service
 * v2.0.0
 *
 * NOT: Güvenlik nedeniyle Firebase yapılandırma bilgileri bu depoda boş bırakılmıştır.
 * Bulut senkronizasyonunu aktif etmek için README.md dosyasındaki "Firebase Bağlantı Rehberi"
 * adımlarını izleyerek `firebase-config.js` oluşturun veya aşağıdaki FIREBASE_CONFIG nesnesini doldurun.
 */

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

const FIREBASE_CONFIG = (typeof window !== "undefined" && window.KC_FIREBASE_CONFIG)
  ? window.KC_FIREBASE_CONFIG
  : DEFAULT_FIREBASE_CONFIG;

const ADMIN_EMAILS = (typeof window !== "undefined" && Array.isArray(window.KC_ADMIN_EMAILS))
  ? window.KC_ADMIN_EMAILS.map(e => String(e).trim().toLowerCase()).filter(Boolean)
  : [];

function isFirebaseConfigured(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  return required.every(key => {
    const val = String(cfg[key] || "").trim();
    return val.length > 0 && !val.startsWith("YOUR_");
  });
}

class FirebaseServiceClass {
  constructor() {
    this.app = null;
    this.auth = null;
    this.db = null;
    this.isReady = false;
    this.isConfigured = isFirebaseConfigured(FIREBASE_CONFIG);
    this.currentUser = null;
    this.userProfile = null;
    this.companiesUnsubscribe = null;
    this.teamMembers = [];
    this.selectedRepFilter = "all"; // 'all' veya belirli bir uid

    this.init();
  }

  init() {
    if (!this.isConfigured) {
      console.info("KC MYS: Firebase yapılandırılmamış, uygulama Yerel Modda çalışıyor.");
      return;
    }

    try {
      if (typeof firebase !== "undefined") {
        this.app = firebase.initializeApp(FIREBASE_CONFIG);
        this.auth = firebase.auth();
        this.db = firebase.firestore();

        // Çevrimdışı yerel önbellek desteğini aktifleştir
        this.db.enablePersistence({ synchronizeTabs: true }).catch(err => {
          console.warn("Firestore offline persistence notice:", err.code);
        });

        this.isReady = true;
      }
    } catch (err) {
      console.error("Firebase başlatılamadı:", err);
    }
  }

  isAdmin() {
    if (!this.currentUser) return false;
    const email = (this.currentUser.email || "").toLowerCase();
    if (ADMIN_EMAILS.includes(email)) return true;
    return !!(this.userProfile && this.userProfile.role === "admin");
  }

  getUserDisplayName() {
    if (this.userProfile && this.userProfile.name) return this.userProfile.name;
    if (this.currentUser && this.currentUser.displayName) return this.currentUser.displayName;
    if (this.currentUser && this.currentUser.email) return this.currentUser.email.split("@")[0];
    return "Kullanıcı";
  }

  async login(email, password) {
    if (!this.isReady) throw new Error("Firebase bağlantısı yapılandırılmadı. Lütfen README.md kurulum adımlarını inceleyin.");
    const cred = await this.auth.signInWithEmailAndPassword(email.trim(), password);
    await this.fetchUserProfile(cred.user.uid);
    return cred.user;
  }

  async register(name, email, password) {
    if (!this.isReady) throw new Error("Firebase bağlantısı yapılandırılmadı. Lütfen README.md kurulum adımlarını inceleyin.");
    const trimmedEmail = email.trim();
    const cred = await this.auth.createUserWithEmailAndPassword(trimmedEmail, password);
    const user = cred.user;

    await user.updateProfile({ displayName: name.trim() }).catch(() => {});

    const profileData = {
      uid: user.uid,
      name: name.trim(),
      email: trimmedEmail,
      role: "rep",
      createdAt: new Date().toISOString()
    };

    await this.db.collection("users").doc(user.uid).set(profileData, { merge: true });
    this.userProfile = profileData;
    return user;
  }

  async logout() {
    if (this.companiesUnsubscribe) {
      this.companiesUnsubscribe();
      this.companiesUnsubscribe = null;
    }
    this.currentUser = null;
    this.userProfile = null;
    if (this.auth) {
      await this.auth.signOut();
    }
  }

  async sendPasswordReset(email) {
    if (!this.isReady) throw new Error("Firebase bağlantısı yapılandırılmadı.");
    await this.auth.sendPasswordResetEmail(email.trim());
  }

  async fetchUserProfile(uid) {
    if (!this.db || !uid) return null;
    try {
      const doc = await this.db.collection("users").doc(uid).get();
      if (doc.exists) {
        this.userProfile = doc.data();
      } else {
        this.userProfile = {
          uid,
          name: this.currentUser?.displayName || (this.currentUser?.email || "").split("@")[0],
          email: this.currentUser?.email || "",
          role: "rep",
          createdAt: new Date().toISOString()
        };
        await this.db.collection("users").doc(uid).set(this.userProfile);
      }
      return this.userProfile;
    } catch (err) {
      console.warn("Profil getirilemedi:", err);
      return null;
    }
  }

  async loadTeamMembers() {
    if (!this.db || !this.isAdmin()) return [];
    try {
      const snap = await this.db.collection("users").get();
      const list = [];
      snap.forEach(d => {
        list.push(d.data());
      });
      list.sort((a, b) => (a.name || "").localeCompare(b.name || "", "tr"));
      this.teamMembers = list;
      return list;
    } catch (err) {
      console.warn("Ekip üyeleri getirilemedi:", err);
      return [];
    }
  }

  subscribeCompanies(onDataChanged, onError) {
    if (this.companiesUnsubscribe) {
      this.companiesUnsubscribe();
      this.companiesUnsubscribe = null;
    }

    if (!this.db || !this.currentUser) return;

    let query = this.db.collection("companies");
    const isAdmin = this.isAdmin();

    if (!isAdmin) {
      // Standart temsilci sadece kendi müşterilerini görür
      query = query.where("createdByUid", "==", this.currentUser.uid);
    } else if (this.selectedRepFilter && this.selectedRepFilter !== "all") {
      // Yönetici belirli bir temsilciyi filtrelediyse
      query = query.where("createdByUid", "==", this.selectedRepFilter);
    }

    this.companiesUnsubscribe = query.onSnapshot(snapshot => {
      const list = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        list.push({
          ...data,
          id: doc.id
        });
      });

      // Tarihe göre sırala (en yeni en üstte)
      list.sort((a, b) => {
        const tA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const tB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return tB - tA;
      });

      if (typeof onDataChanged === "function") {
        onDataChanged(list);
      }
    }, err => {
      console.error("Firestore şirketler dinleme hatası:", err);
      if (typeof onError === "function") onError(err);
    });
  }

  async saveCompany(companyObj) {
    if (!this.db || !this.currentUser) throw new Error("Oturum açık değil");

    const uid = this.currentUser.uid;
    const authorName = this.getUserDisplayName();
    const id = companyObj.id && !companyObj.id.startsWith("rec-")
      ? companyObj.id
      : this.db.collection("companies").doc().id;

    const dataToSave = {
      ...companyObj,
      id,
      createdByUid: companyObj.createdByUid || uid,
      createdByName: companyObj.createdByName || authorName,
      updatedAt: new Date().toISOString()
    };

    if (!companyObj.createdAt) {
      dataToSave.createdAt = new Date().toISOString();
    }

    await this.db.collection("companies").doc(id).set(dataToSave, { merge: true });
    return dataToSave;
  }

  async deleteCompany(id) {
    if (!this.db || !this.currentUser) throw new Error("Oturum açık değil");
    await this.db.collection("companies").doc(id).delete();
  }

  async migrateLocalCompanies(localList) {
    if (!this.db || !this.currentUser || !Array.isArray(localList) || localList.length === 0) return 0;
    const batch = this.db.batch();
    const uid = this.currentUser.uid;
    const authorName = this.getUserDisplayName();

    let count = 0;
    localList.forEach(item => {
      const docRef = this.db.collection("companies").doc();
      batch.set(docRef, {
        ...item,
        id: docRef.id,
        createdByUid: uid,
        createdByName: authorName,
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      count++;
    });

    await batch.commit();
    return count;
  }
}

window.FirebaseService = new FirebaseServiceClass();
