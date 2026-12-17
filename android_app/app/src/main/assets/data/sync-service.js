
const SERVER_CONFIG_KEY = "KCMYS_SERVER_CONFIG";

class SyncService {
  static getServerConfig() {
    const saved = localStorage.getItem(SERVER_CONFIG_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch(e) {}
    }
    return {
      enabled: false,
      serverUrl: "",
      apiKey: "",
      autoSync: false,
      lastSyncTime: null
    };
  }

  static saveServerConfig(config) {
    localStorage.setItem(SERVER_CONFIG_KEY, JSON.stringify(config));
  }

  static validateServerUrl(url) {
    if (!url) throw new Error("Sunucu adresi boş olamaz");
    let trimmed = url.trim();
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      trimmed = "https://" + trimmed;
    }
    try {
      const parsed = new URL(trimmed);
      const isLocal = parsed.hostname === "localhost" ||
                      parsed.hostname === "127.0.0.1" ||
                      parsed.hostname.startsWith("192.168.") ||
                      parsed.hostname.startsWith("10.");
      if (parsed.protocol !== "https:" && !isLocal) {
        throw new Error("Güvenlik Uyarısı: Uzak sunucu senkronizasyonunda veri gizliliği için HTTPS protokolü zorunludur!");
      }
      return trimmed.replace(/\/$/, "");
    } catch (e) {
      throw new Error(e.message || "Geçersiz sunucu URL formatı");
    }
  }

  static async testConnection(serverUrl, apiKey) {
    const cleanUrl = this.validateServerUrl(serverUrl);

    try {
      const response = await fetch(`${cleanUrl}/health`, {
        method: "GET",
        headers: {
          "Authorization": apiKey ? `Bearer ${apiKey}` : "",
          "Content-Type": "application/json"
        }
      });
      return response.ok;
    } catch (err) {
      try {
        const fallback = await fetch(`${cleanUrl}/companies`, {
          method: "HEAD",
          headers: { "Authorization": apiKey ? `Bearer ${apiKey}` : "" }
        });
        return fallback.ok || fallback.status === 401 || fallback.status === 403;
      } catch (e2) {
        throw new Error("Sunucuya erişilemedi: " + err.message);
      }
    }
  }

  static async pushToServer(companies) {
    const config = this.getServerConfig();
    if (!config.enabled || !config.serverUrl) {
      throw new Error("Sunucu bağlantısı aktif değil");
    }

    const cleanUrl = this.validateServerUrl(config.serverUrl);
    const response = await fetch(`${cleanUrl}/companies/sync`, {
      method: "POST",
      headers: {
        "Authorization": config.apiKey ? `Bearer ${config.apiKey}` : "",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        companies,
        syncedAt: new Date().toISOString()
      })
    });

    if (!response.ok) {
      throw new Error(`Sunucu hatası (${response.status}): ${response.statusText}`);
    }

    config.lastSyncTime = new Date().toISOString();
    this.saveServerConfig(config);
    return await response.json();
  }

  static async pullFromServer() {
    const config = this.getServerConfig();
    if (!config.enabled || !config.serverUrl) {
      throw new Error("Sunucu bağlantısı aktif değil");
    }

    const cleanUrl = this.validateServerUrl(config.serverUrl);
    const response = await fetch(`${cleanUrl}/companies`, {
      method: "GET",
      headers: {
        "Authorization": config.apiKey ? `Bearer ${config.apiKey}` : "",
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Sunucu verisi alınamadı (${response.status})`);
    }

    const data = await response.json();
    config.lastSyncTime = new Date().toISOString();
    this.saveServerConfig(config);
    return Array.isArray(data) ? data : (data.companies || []);
  }
}
