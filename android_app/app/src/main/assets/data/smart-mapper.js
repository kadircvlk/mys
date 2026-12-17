const TARGET_SCHEMA = {
  name: {
    label: "Firma / Kurum Adı",
    required: true,
    aliases: [
      "firma", "şirket", "sirket", "müşteri", "musteri", "firma adı", "firma adi",
      "şirket adı", "unvan", "ünvan", "ticari unvan", "ad", "kurum", "cari", "cari adı"
    ]
  },
  province: {
    label: "İl / Şehir",
    required: true,
    aliases: [
      "il", "şehir", "sehir", "vilayet", "il adı", "ili", "bölge", "lokasyon"
    ]
  },
  district: {
    label: "İlçe",
    required: false,
    aliases: [
      "ilçe", "ilce", "semt", "ilçesi", "kasaba", "yöre"
    ]
  },
  address: {
    label: "Açık Adres / Konum",
    required: false,
    aliases: [
      "adres", "açık adres", "acik adres", "işyeri adresi", "ofis adresi", "address", "konum", "cadde", "sokak", "yer"
    ]
  },
  sector: {
    label: "Kategori / Sektör",
    required: false,
    aliases: [
      "sektör", "sektor", "alan", "faaliyet", "faaliyet alanı", "iş kolu", "kategori", "tür", "tip"
    ]
  },
  contactPerson: {
    label: "Yetkili Kişi",
    required: false,
    aliases: [
      "yetkili", "yetkili kişi", "yetkili kisi", "ilgili", "kontak", "muhatap",
      "temsilci", "ad soyad", "yetkili adı", "sorumlu", "görüşülen kişi"
    ]
  },
  title: {
    label: "Ünvan / Görev",
    required: false,
    aliases: [
      "ünvan", "unvan", "görev", "gorev", "pozisyon", "sıfat", "meslek"
    ]
  },
  phone: {
    label: "Telefon / GSM",
    required: false,
    aliases: [
      "telefon", "tel", "gsm", "cep", "mobil", "phone", "iletişim", "irtibat no", "tel no"
    ]
  },
  email: {
    label: "E-Posta",
    required: false,
    aliases: [
      "eposta", "e-posta", "email", "mail", "e posta", "elektronik posta"
    ]
  },
  status: {
    label: "Satış Durumu (Potansiyel)",
    required: false,
    aliases: [
      "durum", "satış durumu", "potansiyel", "aşama", "durumu", "status", "ilgi", "satış"
    ]
  },
  lastContactDate: {
    label: "Son Görüşme Tarihi",
    required: false,
    aliases: [
      "son görüşme", "son gorusme", "görüşme tarihi", "gorusme tarihi", "son temas", "ziyaret tarihi", "tarih", "contact date"
    ]
  },
  reminderDate: {
    label: "Hatırlatıcı / Takip Tarihi",
    required: false,
    aliases: [
      "hatırlatıcı", "hatirlatici", "hatırlatma", "takip tarihi", "sonraki görüşme", "randevu", "termin", "reminder"
    ]
  },
  equip1: {
    label: "Ekipman 1",
    required: false,
    aliases: ["ekipman 1", "cihaz 1", "equip1", "ekipman"]
  },
  equip2: {
    label: "Ekipman 2",
    required: false,
    aliases: ["ekipman 2", "cihaz 2", "equip2"]
  },
  equip3: {
    label: "Ekipman 3",
    required: false,
    aliases: ["ekipman 3", "cihaz 3", "equip3"]
  },
  equip4: {
    label: "Ekipman 4",
    required: false,
    aliases: ["ekipman 4", "cihaz 4", "equip4"]
  },
  equip5: {
    label: "Ekipman 5",
    required: false,
    aliases: ["ekipman 5", "cihaz 5", "equip5"]
  },
  notes: {
    label: "Açıklama / Görüşme Notları",
    required: false,
    aliases: [
      "açıklama", "aciklama", "not", "notlar", "görüşme notu", "gorusme", "ziyaret", "detay", "yorum", "bilgi"
    ]
  }
};

class SmartColumnMapper {
  static autoDetectMappings(incomingHeaders) {
    const mappings = {};
    const usedHeaders = new Set();

    Object.keys(TARGET_SCHEMA).forEach(fieldKey => {
      const fieldDef = TARGET_SCHEMA[fieldKey];
      let bestMatch = null;
      let highestScore = 0;

      incomingHeaders.forEach(header => {
        if (!header || usedHeaders.has(header)) return;
        const cleanHeader = this.normalizeText(String(header));

        if (cleanHeader === fieldKey.toLowerCase()) {
          bestMatch = header;
          highestScore = 1.0;
          return;
        }

        fieldDef.aliases.forEach(alias => {
          const cleanAlias = this.normalizeText(alias);
          if (cleanHeader === cleanAlias) {
            if (highestScore < 0.95) {
              highestScore = 0.95;
              bestMatch = header;
            }
          } else if (cleanHeader.includes(cleanAlias) || cleanAlias.includes(cleanHeader)) {
            const score = 0.75;
            if (score > highestScore) {
              highestScore = score;
              bestMatch = header;
            }
          }
        });
      });

      if (bestMatch && highestScore >= 0.7) {
        mappings[fieldKey] = {
          header: bestMatch,
          confidence: highestScore
        };
        usedHeaders.add(bestMatch);
      } else {
        mappings[fieldKey] = {
          header: "",
          confidence: 0
        };
      }
    });

    return mappings;
  }

  static normalizeText(str) {
    if (!str) return "";
    return str
      .toLowerCase()
      .replace(/[\s\-_.\/\\*]+/g, " ")
      .trim();
  }

  static normalizeStatus(val) {
    if (!val) return "Satın alabilir";
    const text = this.normalizeText(String(val));

    if (
      text.includes("satın") ||
      text.includes("alabilir") ||
      text.includes("potansiyel") ||
      text.includes("sıcak") ||
      text.includes("yüksek") ||
      text.includes("olumlu") ||
      text.includes("teklif") ||
      text.includes("evet")
    ) {
      return "Satın alabilir";
    }

    if (text.includes("takas") || text.includes("değişim") || text.includes("yenileme")) {
      return "Takas düşünüyor";
    }

    if (
      text.includes("ikinci") ||
      text.includes("2. el") ||
      text.includes("2.el") ||
      text.includes("çıkma") ||
      text.includes("revizyon")
    ) {
      return "İkinci el düşünüyor";
    }

    if (
      text.includes("düşünmüyor") ||
      text.includes("dusunmuyor") ||
      text.includes("hayır") ||
      text.includes("yok") ||
      text.includes("pasif") ||
      text.includes("olumsuz") ||
      text.includes("bütçe yok")
    ) {
      return "Düşünmüyor";
    }

    return "Satın alabilir";
  }

  static normalizeProvince(val) {
    if (!val) return "Ankara";
    const clean = String(val).trim();

    if (TURKEY_LOCATIONS[clean]) return clean;

    const lowerClean = clean.toLowerCase();
    const found = Object.keys(TURKEY_LOCATIONS).find(
      p => p.toLowerCase() === lowerClean || lowerClean.includes(p.toLowerCase())
    );

    return found || clean;
  }

  static normalizeSector(val) {
    if (!val) return SECTORS[0] || "Genel";
    const clean = String(val).trim();
    const lowerClean = this.normalizeText(clean);

    const matched = SECTORS.find(s => this.normalizeText(s) === lowerClean);
    return matched || clean;
  }
}
