
const THEME_STORAGE_KEY = "KCMYS_THEME";

function getSystemTheme() {
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  const activeTheme = savedTheme || getSystemTheme();
  applyTheme(activeTheme, false);

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      if (!localStorage.getItem(THEME_STORAGE_KEY)) {
        applyTheme(e.matches ? "dark" : "light", false);
      }
    });
  }
}

function applyTheme(theme, savePreference = true) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", theme);

  if (savePreference) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (e) { }
  }

  const logoEl = document.getElementById("appBrandLogo");
  if (logoEl) {
    logoEl.src = isDark ? "logo-dark.png" : "logo-light.png";
  }

  const toggleIcon = document.getElementById("themeToggleIcon");
  const toggleLabel = document.getElementById("themeToggleLabel");
  const toggleBtn = document.getElementById("btnThemeToggle");
  if (toggleIcon) {
    toggleIcon.className = isDark ? "ph ph-sun" : "ph ph-moon";
  }
  if (toggleLabel) {
    toggleLabel.textContent = isDark ? "Aydınlık" : "Karanlık";
  }
  if (toggleBtn) {
    toggleBtn.title = isDark ? "Aydınlık Moda Geç" : "Karanlık Moda Geç";
  }

  const mobileIcon = document.getElementById("mobileThemeIcon");
  const mobileText = document.getElementById("mobileThemeText");
  if (mobileIcon) {
    mobileIcon.className = isDark ? "ph ph-sun" : "ph ph-moon";
    mobileIcon.style.color = isDark ? "#f59e0b" : "#38bdf8";
  }
  if (mobileText) {
    mobileText.textContent = isDark ? "Aydınlık Mod" : "Karanlık Mod";
  }

  if (window.AndroidBridge && typeof window.AndroidBridge.setStatusBarTheme === "function") {
    try {
      window.AndroidBridge.setStatusBarTheme(isDark);
    } catch (e) { }
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next, true);
  showToast(next === "dark" ? "Karanlık moda geçildi" : "Aydınlık moda geçildi", "info");
}
window.toggleTheme = toggleTheme;
initTheme();

const STORAGE_KEY = "KCMYS_FIRMS_DATA_V1";
const LOCATION_FILTER_KEY = "KCMYS_SAVED_LOCATION_FILTER";

function saveLocationFilterPref(province, district) {
  try {
    localStorage.setItem(LOCATION_FILTER_KEY, JSON.stringify({ province: province || "", district: district || "" }));
  } catch (e) { }
}

function loadSavedLocationFilter() {
  try {
    const raw = localStorage.getItem(LOCATION_FILTER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function restoreSavedLocationFilter() {
  const saved = loadSavedLocationFilter();
  if (saved && saved.province) {
    const provFilter = document.getElementById("gridProvinceFilter");
    const distFilter = document.getElementById("gridDistrictFilter");
    if (provFilter && TURKEY_LOCATIONS[saved.province]) {
      provFilter.value = saved.province;
      state.filters.province = saved.province;
      updateDistrictSelect(provFilter, distFilter, saved.district || "");
      if (saved.district) {
        distFilter.value = saved.district;
        state.filters.district = saved.district;
      }
    }
  }
}

let state = {
  companies: [],
  filters: {
    search: "",
    province: "",
    district: "",
    sector: "",
    status: "",
    reminderOnly: false
  },
  sortCol: "name",
  sortAsc: true,
  activeCell: { row: 0, col: "name", val: "" },
  pendingImport: {
    rawRows: [],
    headers: [],
    fileName: "",
    mappings: {}
  }
};

let currentViewMode = "table";

function setViewMode(mode) {
  currentViewMode = mode;
  const tabTable = document.getElementById("tabBtnTable");
  const tabCards = document.getElementById("tabBtnCards");
  const gridTable = document.getElementById("mainExcelGrid");
  const cardsView = document.getElementById("mobileCardsView");

  if (mode === "cards") {
    tabTable?.classList.remove("active");
    tabCards?.classList.add("active");
    if (gridTable) gridTable.style.display = "none";
    if (cardsView) cardsView.style.display = "flex";
  } else {
    tabCards?.classList.remove("active");
    tabTable?.classList.add("active");
    if (cardsView) cardsView.style.display = "none";
    if (gridTable) gridTable.style.display = "table";
  }
}
window.setViewMode = setViewMode;

function toggleMobileMenu(force) {
  const menu = document.getElementById("mobileActionMenu");
  const backdrop = document.getElementById("mobileMenuBackdrop");
  if (!menu || !backdrop) return;
  const shouldOpen = typeof force === "boolean" ? force : !menu.classList.contains("active");
  if (shouldOpen) {
    menu.classList.add("active");
    backdrop.classList.add("active");
  } else {
    menu.classList.remove("active");
    backdrop.classList.remove("active");
  }
}
window.toggleMobileMenu = toggleMobileMenu;

function toggleMobileFilters() {
  const row = document.getElementById("filterSelectsRow");
  const btn = document.getElementById("btnToggleMobileFilters");
  if (!row) return;
  const isOpen = row.classList.toggle("show-mobile");
  if (btn) {
    btn.classList.toggle("btn-primary", isOpen);
  }
}
window.toggleMobileFilters = toggleMobileFilters;

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  loadLocalData();
  initDropdowns();
  restoreSavedLocationFilter();
  bindGridEvents();
  if (window.innerWidth <= 768) {
    setViewMode("cards");
  } else {
    setViewMode("table");
  }
  renderGrid();
  updateServerStatusUI();

  if (window.AndroidBridge && typeof window.AndroidBridge.requestNotificationPermission === "function") {
    try {
      window.AndroidBridge.requestNotificationPermission();
    } catch (e) { }
  } else if ("Notification" in window && Notification.permission === "default") {
    try {
      Notification.requestPermission();
    } catch (e) { }
  }

  setTimeout(() => {
    checkDueReminders(false);
  }, 1200);

  setInterval(() => {
    checkDueReminders(false);
  }, 30 * 60 * 1000);

  initFirebaseAuth();
});

function loadLocalData() {
  const local = localStorage.getItem(STORAGE_KEY);
  if (local) {
    try {
      let loaded = JSON.parse(local);
      if (Array.isArray(loaded)) {
        const sampleIds = ["geo-101", "geo-102", "geo-103", "geo-104", "geo-105", "geo-106"];
        loaded = loaded.filter(c => !sampleIds.includes(c.id));
      } else {
        loaded = [];
      }
      state.companies = loaded;
      saveLocalData();
    } catch (e) {
      state.companies = [];
      saveLocalData();
    }
  } else {
    state.companies = [];
    saveLocalData();
  }
}

function saveLocalData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.companies));
    updateCounters();
  } catch (err) {
    if (err && (err.name === "QuotaExceededError" || err.code === 22)) {
      showToast("Depolama kotası (5MB) aşıldı! Lütfen bazı kayıtları temizleyin.", "error");
    } else {
      showToast("Veri kaydedilemedi: " + (err ? err.message : "Depolama hatası"), "error");
    }
  }
}

function debounce(fn, delay = 200) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function initDropdowns() {
  const provFilter = document.getElementById("gridProvinceFilter");
  const secFilter = document.getElementById("gridSectorFilter");
  const recProv = document.getElementById("recProvince");
  const recSec = document.getElementById("recSector");

  const provList = Object.keys(TURKEY_LOCATIONS).sort((a, b) => a.localeCompare(b, "tr"));
  provList.forEach(p => {
    provFilter.appendChild(new Option(p, p));
    recProv.appendChild(new Option(p, p));
  });

  SECTORS.forEach(s => {
    secFilter.appendChild(new Option(s, s));
    recSec.appendChild(new Option(s, s));
  });

  initDeviceSelectors();
}

function getCustomCatalogModels() {
  try {
    const raw = localStorage.getItem("kcmys_custom_catalog_models");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveCustomCatalogModel(category, brand, modelName) {
  try {
    const models = getCustomCatalogModels();
    models.push({ category, brand, modelName, addedAt: new Date().toISOString() });
    localStorage.setItem("kcmys_custom_catalog_models", JSON.stringify(models));
  } catch (e) {
    console.warn("Custom model localStorage error", e);
  }
}

function loadCustomCatalogModels() {
  const customList = getCustomCatalogModels();
  if (!customList || !customList.length) return;

  customList.forEach(item => {
    const cat = item.category;
    const brand = item.brand || "Özel";
    const model = item.modelName;
    if (TURKEY_EQUIPMENT_CATALOG[cat]) {
      if (!TURKEY_EQUIPMENT_CATALOG[cat].brands[brand]) {
        TURKEY_EQUIPMENT_CATALOG[cat].brands[brand] = [];
      }
      if (!TURKEY_EQUIPMENT_CATALOG[cat].brands[brand].includes(model)) {
        TURKEY_EQUIPMENT_CATALOG[cat].brands[brand].unshift(model);
      }
    }
  });
}

function getCatalogModelsForCategory(catKey) {
  const catData = TURKEY_EQUIPMENT_CATALOG[catKey];
  if (!catData || !catData.brands) return [];

  const list = [];
  Object.keys(catData.brands).forEach(brand => {
    catData.brands[brand].forEach(model => {
      if (model && model !== "Kullanmıyor" && model !== "Diğer") {
        list.push({ brand, model });
      }
    });
  });
  return list;
}

function initDeviceSelectors() {
  loadCustomCatalogModels();

  const categories = [
    { key: "equip1", inputId: "recEquip1", dropdownId: "dropdown-equip1", shelfId: "chips-equip1" },
    { key: "equip2", inputId: "recEquip2", dropdownId: "dropdown-equip2", shelfId: "chips-equip2" },
    { key: "equip3", inputId: "recEquip3", dropdownId: "dropdown-equip3", shelfId: "chips-equip3" },
    { key: "equip4", inputId: "recEquip4", dropdownId: "dropdown-equip4", shelfId: "chips-equip4" },
    { key: "equip5", inputId: "recEquip5", dropdownId: "dropdown-equip5", shelfId: "chips-equip5" }
  ];

  categories.forEach(cat => {
    setupDeviceAutocomplete(cat.key, cat.inputId, cat.dropdownId, cat.shelfId);
  });

  updateAllFrequentModelChips();
  setupCustomModelAdder();
}

// En sık kaydedilen modelleri dinamik hesapla (en fazla 5 adet)
function getTopFrequentModels(catKey, maxCount = 5) {
  const counts = {};
  if (Array.isArray(state.companies)) {
    state.companies.forEach(comp => {
      const dev = comp.devices && comp.devices[catKey];
      if (dev && typeof dev === "string") {
        const parts = dev.split(",").map(s => s.trim()).filter(Boolean);
        parts.forEach(p => {
          if (p.toLowerCase() !== "kullanmıyor" && p.toLowerCase() !== "kullanmiyor") {
            counts[p] = (counts[p] || 0) + 1;
          }
        });
      }
    });
  }

  const results = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxCount)
    .map(entry => entry[0]);

  // Yeterli kayıt yoksa katalogdaki popüler modellerle tamamla
  if (results.length < maxCount) {
    const catalogList = getCatalogModelsForCategory(catKey);
    for (const item of catalogList) {
      if (!results.includes(item.model)) {
        results.push(item.model);
        if (results.length >= maxCount) break;
      }
    }
  }

  return results;
}

// Model listesini virgüle göre ayrıştırıp dizi olarak al
function getSelectedModelsFromInput(val) {
  if (!val) return [];
  return val.split(",")
    .map(s => s.trim())
    .filter(s => s && s.toLowerCase() !== "kullanmıyor" && s.toLowerCase() !== "kullanmiyor");
}

// İmleç konumuna göre kullanıcının o an yazdığı / düzenlediği model parçasını bul
function getDeviceInputTokenInfo(inputElem) {
  const text = inputElem.value || "";
  const cursorPos = (inputElem.selectionStart !== null && inputElem.selectionStart !== undefined)
    ? inputElem.selectionStart
    : text.length;

  const lastCommaBefore = text.lastIndexOf(",", cursorPos - 1);
  const start = lastCommaBefore === -1 ? 0 : lastCommaBefore + 1;

  const nextCommaAfter = text.indexOf(",", cursorPos);
  const end = nextCommaAfter === -1 ? text.length : nextCommaAfter;

  const rawToken = text.substring(start, end);
  const token = rawToken.trim();

  return {
    text,
    cursorPos,
    start,
    end,
    token,
    rawToken,
    before: text.substring(0, start),
    after: text.substring(end)
  };
}

// Seçilen modeli satıra virgüle göre ekle / tamamla ve bir sonraki model için devam et
function insertDeviceModel(inputId, modelToInsert) {
  const inputElem = document.getElementById(inputId);
  if (!inputElem) return;

  const trimmedModel = (modelToInsert || "").trim();
  if (!trimmedModel) return;

  if (trimmedModel.toLowerCase() === "kullanmıyor" || trimmedModel.toLowerCase() === "kullanmiyor") {
    setDeviceValue(inputId, "Kullanmıyor");
    return;
  }

  let currentVal = inputElem.value || "";
  if (currentVal.trim().toLowerCase() === "kullanmıyor" || currentVal.trim().toLowerCase() === "kullanmiyor") {
    currentVal = "";
  }

  const tokenInfo = getDeviceInputTokenInfo(inputElem);

  let prefix = tokenInfo.before.trimEnd();
  if (prefix.length > 0 && !prefix.endsWith(",")) {
    prefix += ", ";
  } else if (prefix.endsWith(",")) {
    prefix += " ";
  }

  let suffix = tokenInfo.after.trimStart();
  if (suffix.startsWith(",")) {
    suffix = suffix.substring(1).trimStart();
  }

  // Zaten ekli olan modelleri kontrol et (yazılmakta olan token hariç)
  const otherModels = getSelectedModelsFromInput(prefix + " " + suffix);
  const alreadyExists = otherModels.some(m => m.toLowerCase() === trimmedModel.toLowerCase());

  let newVal = "";
  if (alreadyExists) {
    // Model zaten başka yerde ekliyse, yazılan taslak parçayı temizle
    newVal = (prefix + suffix).trim();
    if (newVal.length > 0 && !newVal.endsWith(",")) {
      newVal += ", ";
    }
  } else {
    // Modeli ekle ve ardına virgül boşluk koyarak devam ettir
    if (suffix.length > 0) {
      newVal = prefix + trimmedModel + ", " + suffix;
    } else {
      newVal = prefix + trimmedModel + ", ";
    }
  }

  inputElem.value = newVal;

  // İmleci eklenen modelin ve virgülün hemen sonrasına konumlandır
  let newCursorPos = newVal.length;
  if (!alreadyExists && suffix.length > 0) {
    newCursorPos = prefix.length + trimmedModel.length + 2;
  }
  try {
    inputElem.setSelectionRange(newCursorPos, newCursorPos);
  } catch (e) { }

  inputElem.focus();

  const clearBtn = document.querySelector(`.btn-clear-device-input[data-target="${inputId}"]`);
  if (clearBtn) {
    clearBtn.style.display = inputElem.value ? "flex" : "none";
  }

  syncChipsWithInput(inputId);
}

// Chip butonuna tıklandığında modeli ekle veya kaldır (aç-kapa)
function toggleDeviceModelFromChip(inputId, catKey, model) {
  const inputElem = document.getElementById(inputId);
  if (!inputElem) return;

  const trimmedModel = (model || "").trim();
  if (!trimmedModel) return;

  if (trimmedModel.toLowerCase() === "kullanmıyor" || trimmedModel.toLowerCase() === "kullanmiyor") {
    setDeviceValue(inputId, "Kullanmıyor");
    const dropdown = document.getElementById(`dropdown-${catKey}`);
    if (dropdown) dropdown.style.display = "none";
    return;
  }

  let rawVal = (inputElem.value || "").trim();
  if (rawVal.toLowerCase() === "kullanmıyor" || rawVal.toLowerCase() === "kullanmiyor") {
    rawVal = "";
  }

  let models = getSelectedModelsFromInput(rawVal);
  const existingIdx = models.findIndex(m => {
    const normM = normalizeSearchText(m);
    const normT = normalizeSearchText(trimmedModel);
    return normM === normT || normM.endsWith(" " + normT) || normT.endsWith(" " + normM);
  });

  if (existingIdx !== -1) {
    // Zaten listede var -> kaldır
    models.splice(existingIdx, 1);
  } else {
    // Listede yok -> ekle
    models.push(trimmedModel);
  }

  if (models.length > 0) {
    inputElem.value = models.join(", ") + ", ";
  } else {
    inputElem.value = "";
  }

  const dropdown = document.getElementById(`dropdown-${catKey}`);
  if (dropdown) dropdown.style.display = "none";

  const clearBtn = document.querySelector(`.btn-clear-device-input[data-target="${inputId}"]`);
  if (clearBtn) {
    clearBtn.style.display = inputElem.value ? "flex" : "none";
  }

  syncChipsWithInput(inputId);
  inputElem.focus();
  try {
    inputElem.setSelectionRange(inputElem.value.length, inputElem.value.length);
  } catch (e) { }
}

// Seçim kutusunun altındaki önerileri kullanıcının en sık kaydettiği modellere göre oluştur (max 5)
function renderFrequentModelChips(catKey) {
  const shelfElem = document.getElementById(`chips-${catKey}`);
  if (!shelfElem) return;

  const topModels = getTopFrequentModels(catKey, 5);
  shelfElem.innerHTML = "";

  if (topModels.length === 0) {
    shelfElem.style.display = "none";
    return;
  }

  shelfElem.style.display = "flex";

  const inputMap = {
    equip1: "recEquip1",
    equip2: "recEquip2",
    equip3: "recEquip3",
    equip4: "recEquip4",
    equip5: "recEquip5"
  };
  const inputId = inputMap[catKey];

  topModels.forEach(model => {
    const chipBtn = document.createElement("button");
    chipBtn.type = "button";
    chipBtn.className = "quick-chip-btn";
    chipBtn.textContent = model;
    chipBtn.title = `${model} ekle / kaldır`;

    chipBtn.addEventListener("click", () => {
      if (inputId) {
        toggleDeviceModelFromChip(inputId, catKey, model);
      }
    });

    shelfElem.appendChild(chipBtn);
  });

  if (inputId) {
    syncChipsWithInput(inputId);
  }
}

function updateAllFrequentModelChips() {
  ["equip1", "equip2", "equip3", "equip4", "equip5"].forEach(cat => {
    renderFrequentModelChips(cat);
  });
}

function normalizeSearchText(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .replace(/i/g, "i")
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
}

function setupDeviceAutocomplete(catKey, inputId, dropdownId, shelfId) {
  const inputElem = document.getElementById(inputId);
  const dropdownElem = document.getElementById(dropdownId);
  const shelfElem = document.getElementById(shelfId);
  const clearBtn = document.querySelector(`.btn-clear-device-input[data-target="${inputId}"]`);
  const catData = TURKEY_EQUIPMENT_CATALOG[catKey];

  if (!inputElem || !dropdownElem || !catData) return;

  const modelsList = getCatalogModelsForCategory(catKey);

  // Clear button logic
  if (clearBtn) {
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setDeviceValue(inputId, "");
      inputElem.focus();
      renderDropdownItems("");
    });
  }

  function renderDropdownItems(query = "") {
    const normQ = normalizeSearchText(query);
    dropdownElem.innerHTML = "";

    const currentEnteredModels = getSelectedModelsFromInput(inputElem.value);

    // "Kullanmıyor" seçeneği
    if (!normQ || normalizeSearchText("Kullanmıyor").includes(normQ)) {
      const noneItem = document.createElement("div");
      noneItem.className = "autocomplete-item autocomplete-none-item";
      noneItem.innerHTML = `<span class="autocomplete-item-text"><i class="ph ph-prohibit"></i> <strong>Kullanmıyor</strong></span>`;
      noneItem.addEventListener("mousedown", (e) => {
        e.preventDefault();
        setDeviceValue(inputId, "Kullanmıyor");
        dropdownElem.style.display = "none";
      });
      dropdownElem.appendChild(noneItem);
    }

    let filtered = [];
    if (!normQ) {
      const frequent = getTopFrequentModels(catKey, 5);
      frequent.forEach(p => {
        const found = modelsList.find(m => m.model === p);
        filtered.push(found || { brand: "Sık Kullanılan", model: p });
      });
      modelsList.slice(0, 25).forEach(m => {
        if (!filtered.some(f => f.model === m.model)) {
          filtered.push(m);
        }
      });
    } else {
      filtered = modelsList.filter(item => {
        const normModel = normalizeSearchText(item.model);
        const normBrand = normalizeSearchText(item.brand);
        return normModel.includes(normQ) || normBrand.includes(normQ);
      }).slice(0, 35);
    }

    if (filtered.length === 0 && normQ) {
      const emptyDiv = document.createElement("div");
      emptyDiv.className = "autocomplete-empty-state";
      emptyDiv.innerHTML = `Eşleşen katalog modeli yok.<br><span style="color:#38bdf8; cursor:pointer;" id="applyCustomBtn_${inputId}"><strong>"${escapeHTML(query)}"</strong> modelini ekle</span>`;
      dropdownElem.appendChild(emptyDiv);

      emptyDiv.querySelector(`#applyCustomBtn_${inputId}`)?.addEventListener("mousedown", (e) => {
        e.preventDefault();
        insertDeviceModel(inputId, query.trim());
        dropdownElem.style.display = "none";
      });
    } else {
      filtered.forEach(item => {
        const itemElem = document.createElement("div");
        itemElem.className = "autocomplete-item";

        // Bu model satırda zaten ekli mi kontrol et
        const isAlreadySelected = currentEnteredModels.some(m => {
          const normM = normalizeSearchText(m);
          const normItem = normalizeSearchText(item.model);
          return normM === normItem || normM.endsWith(" " + normItem) || normItem.endsWith(" " + normM);
        });

        if (isAlreadySelected) {
          itemElem.classList.add("already-selected-item");
        }

        let displayText = escapeHTML(item.model);
        if (normQ) {
          const normM = normalizeSearchText(item.model);
          const idx = normM.indexOf(normQ);
          if (idx !== -1) {
            const before = item.model.substring(0, idx);
            const matched = item.model.substring(idx, idx + query.length);
            const after = item.model.substring(idx + query.length);
            displayText = `${escapeHTML(before)}<mark>${escapeHTML(matched)}</mark>${escapeHTML(after)}`;
          }
        }

        const selectedBadge = isAlreadySelected
          ? `<span style="font-size:0.72rem; color:#10b981; margin-left:0.4rem; display:inline-flex; align-items:center; gap:0.2rem;"><i class="ph ph-check-circle"></i> Ekli</span>`
          : "";

        itemElem.innerHTML = `
          <span class="autocomplete-item-text">${displayText}${selectedBadge}</span>
          <span class="autocomplete-brand-pill">${escapeHTML(item.brand)}</span>
        `;

        itemElem.addEventListener("mousedown", (e) => {
          e.preventDefault();
          insertDeviceModel(inputId, item.model);
          dropdownElem.style.display = "none";
        });

        dropdownElem.appendChild(itemElem);
      });
    }

    dropdownElem.style.display = "flex";
  }

  inputElem.addEventListener("focus", () => {
    const tokenInfo = getDeviceInputTokenInfo(inputElem);
    renderDropdownItems(tokenInfo.token);
  });

  inputElem.addEventListener("click", () => {
    const tokenInfo = getDeviceInputTokenInfo(inputElem);
    renderDropdownItems(tokenInfo.token);
  });

  inputElem.addEventListener("input", () => {
    updateClearBtnState();
    const tokenInfo = getDeviceInputTokenInfo(inputElem);
    renderDropdownItems(tokenInfo.token);
    syncChipsWithInput(inputId);
  });

  inputElem.addEventListener("keydown", (e) => {
    const items = dropdownElem.querySelectorAll(".autocomplete-item");
    let activeIdx = -1;
    items.forEach((item, idx) => {
      if (item.classList.contains("active-item")) activeIdx = idx;
    });

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (dropdownElem.style.display === "none") {
        const tokenInfo = getDeviceInputTokenInfo(inputElem);
        renderDropdownItems(tokenInfo.token);
        return;
      }
      const nextIdx = (activeIdx + 1) % items.length;
      items.forEach(it => it.classList.remove("active-item"));
      if (items[nextIdx]) {
        items[nextIdx].classList.add("active-item");
        items[nextIdx].scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevIdx = activeIdx <= 0 ? items.length - 1 : activeIdx - 1;
      items.forEach(it => it.classList.remove("active-item"));
      if (items[prevIdx]) {
        items[prevIdx].classList.add("active-item");
        items[prevIdx].scrollIntoView({ block: "nearest" });
      }
    } else if (e.key === "Enter") {
      if (activeIdx !== -1 && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].dispatchEvent(new MouseEvent("mousedown"));
      } else {
        dropdownElem.style.display = "none";
      }
    } else if (e.key === "Escape") {
      dropdownElem.style.display = "none";
    }
  });

  function updateClearBtnState() {
    if (clearBtn) {
      clearBtn.style.display = inputElem.value ? "flex" : "none";
    }
  }

  document.addEventListener("click", (e) => {
    if (!inputElem.contains(e.target) && !dropdownElem.contains(e.target) && (!clearBtn || !clearBtn.contains(e.target))) {
      dropdownElem.style.display = "none";
    }
  });
}

function setDeviceValue(inputId, value) {
  const inputElem = document.getElementById(inputId);
  if (!inputElem) return;

  inputElem.value = value || "";

  const clearBtn = document.querySelector(`.btn-clear-device-input[data-target="${inputId}"]`);
  if (clearBtn) {
    clearBtn.style.display = inputElem.value ? "flex" : "none";
  }

  syncChipsWithInput(inputId);
}

function syncChipsWithInput(inputId) {
  const inputElem = document.getElementById(inputId);
  if (!inputElem) return;
  const currentVal = (inputElem.value || "").trim();

  const catKey = inputElem.getAttribute("data-category") || inputId.replace("rec", "").toLowerCase();
  const shelfElem = document.querySelector(`.quick-chip-shelf[id*="${catKey}"]`);
  if (!shelfElem) return;

  const currentModels = getSelectedModelsFromInput(currentVal);
  const isNone = currentVal.toLowerCase() === "kullanmıyor" || currentVal.toLowerCase() === "kullanmiyor";

  shelfElem.querySelectorAll(".quick-chip-btn").forEach(btn => {
    const txt = btn.textContent.trim();
    if (txt === "Kullanmıyor") {
      if (isNone || (!currentVal && currentModels.length === 0)) {
        btn.classList.add("active-chip");
      } else {
        btn.classList.remove("active-chip");
      }
    } else {
      const matched = currentModels.some(m => {
        const normM = normalizeSearchText(m);
        const normTxt = normalizeSearchText(txt);
        return normM === normTxt || normM.endsWith(" " + normTxt) || normTxt.endsWith(" " + normM);
      });
      if (matched) {
        btn.classList.add("active-chip");
      } else {
        btn.classList.remove("active-chip");
      }
    }
  });
}

function setupCustomModelAdder() {
  const toggleBtn = document.getElementById("btnToggleCustomModelBox");
  const box = document.getElementById("customModelBox");
  const saveBtn = document.getElementById("btnSaveCustomModel");

  if (toggleBtn && box) {
    toggleBtn.onclick = () => {
      const isHidden = box.style.display === "none";
      box.style.display = isHidden ? "block" : "none";
    };
  }

  if (saveBtn) {
    saveBtn.onclick = () => {
      const cat = document.getElementById("newModelCat").value;
      const brand = document.getElementById("newModelBrand").value.trim();
      const model = document.getElementById("newModelName").value.trim();

      if (!brand || !model) {
        showToast("Lütfen hem Marka hem Model adını giriniz!", "info");
        return;
      }

      const fullModelName = model.toLowerCase().includes(brand.toLowerCase()) ? model : `${brand} ${model}`;

      saveCustomCatalogModel(cat, brand, fullModelName);

      if (!TURKEY_EQUIPMENT_CATALOG[cat].brands[brand]) {
        TURKEY_EQUIPMENT_CATALOG[cat].brands[brand] = [];
      }
      if (!TURKEY_EQUIPMENT_CATALOG[cat].brands[brand].includes(fullModelName)) {
        TURKEY_EQUIPMENT_CATALOG[cat].brands[brand].unshift(fullModelName);
      }

      initDeviceSelectors();

      const selectMap = {
        equip1: "recEquip1",
        equip2: "recEquip2",
        equip3: "recEquip3",
        equip4: "recEquip4",
        equip5: "recEquip5"
      };
      if (selectMap[cat]) {
        insertDeviceModel(selectMap[cat], fullModelName);
      }

      document.getElementById("newModelBrand").value = "";
      document.getElementById("newModelName").value = "";
      if (box) box.style.display = "none";

      showToast(`"${fullModelName}" kataloğa eklendi ve seçildi!`, "success");
    };
  }
}


function updateDistrictSelect(provSelect, distSelect, selectedVal = "") {
  const prov = provSelect.value;
  distSelect.innerHTML = '<option value="">Tüm İlçeler</option>';

  if (!prov || !TURKEY_LOCATIONS[prov]) {
    distSelect.disabled = true;
    return;
  }

  distSelect.disabled = false;
  const districts = TURKEY_LOCATIONS[prov].sort((a, b) => a.localeCompare(b, "tr"));
  districts.forEach(d => {
    const opt = new Option(d, d);
    if (selectedVal && selectedVal === d) opt.selected = true;
    distSelect.appendChild(opt);
  });
}

function bindGridEvents() {

  document.getElementById("gridSearchInput")?.addEventListener("input", debounce(e => {
    state.filters.search = e.target.value.trim().toLowerCase();
    renderGrid();
  }, 200));

  const provFilter = document.getElementById("gridProvinceFilter");
  const distFilter = document.getElementById("gridDistrictFilter");
  provFilter?.addEventListener("change", e => {
    state.filters.province = e.target.value;
    state.filters.district = "";
    updateDistrictSelect(provFilter, distFilter);
    saveLocationFilterPref(state.filters.province, "");
    renderGrid();
  });

  distFilter?.addEventListener("change", e => {
    state.filters.district = e.target.value;
    saveLocationFilterPref(state.filters.province, state.filters.district);
    renderGrid();
  });

  document.getElementById("gridSectorFilter")?.addEventListener("change", e => {
    state.filters.sector = e.target.value;
    renderGrid();
  });

  const pills = document.querySelectorAll(".status-filter-pills .pill:not(#filterReminderDueBtn)");
  pills.forEach(p => {
    p.addEventListener("click", () => {
      document.querySelectorAll(".status-filter-pills .pill").forEach(x => x.classList.remove("active"));
      p.classList.add("active");
      state.filters.status = p.getAttribute("data-status");
      state.filters.reminderOnly = false;
      renderGrid();
    });
  });

  const remDueBtn = document.getElementById("filterReminderDueBtn");
  if (remDueBtn) {
    remDueBtn.addEventListener("click", () => {
      const isAlreadyActive = remDueBtn.classList.contains("active");
      document.querySelectorAll(".status-filter-pills .pill").forEach(x => x.classList.remove("active"));
      if (isAlreadyActive) {
        state.filters.reminderOnly = false;
        document.querySelector(".status-filter-pills .pill[data-status='']")?.classList.add("active");
      } else {
        remDueBtn.classList.add("active");
        state.filters.reminderOnly = true;
        state.filters.status = "";
      }
      renderGrid();
    });
  }

  document.querySelectorAll(".btn-reminder-day").forEach(btn => {
    btn.addEventListener("click", () => {
      const days = parseInt(btn.getAttribute("data-days"), 10);
      const reminderInput = document.getElementById("recReminder");
      const lastContactInput = document.getElementById("recLastContact");

      document.querySelectorAll(".btn-reminder-day").forEach(b => b.classList.remove("active-day"));

      if (days === 0) {
        if (reminderInput) reminderInput.value = "";
        return;
      }

      btn.classList.add("active-day");
      let base = lastContactInput && lastContactInput.value ? new Date(lastContactInput.value) : new Date();
      if (isNaN(base.getTime())) base = new Date();
      base.setDate(base.getDate() + days);
      if (reminderInput) reminderInput.value = base.toISOString().slice(0, 10);
    });
  });

  document.getElementById("btnClearFilters")?.addEventListener("click", () => {
    state.filters = { search: "", province: "", district: "", sector: "", status: "", reminderOnly: false };
    const sInput = document.getElementById("gridSearchInput");
    if (sInput) sInput.value = "";
    if (provFilter) provFilter.value = "";
    if (distFilter) {
      distFilter.value = "";
      distFilter.disabled = true;
      distFilter.innerHTML = '<option value="">Önce İl Seçiniz</option>';
    }
    const secFilter = document.getElementById("gridSectorFilter");
    if (secFilter) secFilter.value = "";
    document.querySelectorAll(".status-filter-pills .pill").forEach((p, idx) => p.classList.toggle("active", idx === 0));
    saveLocationFilterPref("", "");
    renderGrid();
    showToast("Filtreler sıfırlandı", "info");
  });

  document.querySelectorAll(".excel-grid th[data-col]").forEach(th => {
    th.addEventListener("click", () => {
      const col = th.getAttribute("data-col");
      if (state.sortCol === col) {
        state.sortAsc = !state.sortAsc;
      } else {
        state.sortCol = col;
        state.sortAsc = true;
      }
      renderGrid();
    });
  });

  const excelInput = document.getElementById("excelFileInput");
  excelInput?.addEventListener("change", handleExcelFileSelect);

  document.getElementById("btnExportXLSX")?.addEventListener("click", exportToXLSX);
  document.getElementById("btnDownloadTemplate")?.addEventListener("click", downloadSampleTemplate);
  document.getElementById("btnConfirmImport")?.addEventListener("click", processImportWithMappings);

  const formulaInput = document.getElementById("formulaBarInput");
  const btnFormulaSave = document.getElementById("btnFormulaSave");
  if (formulaInput) {
    formulaInput.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveActiveCellFromFormula();
      }
    });
  }
  if (btnFormulaSave) {
    btnFormulaSave.addEventListener("click", () => {
      saveActiveCellFromFormula();
    });
  }

  document.getElementById("btnThemeToggle")?.addEventListener("click", toggleTheme);
  document.getElementById("btnAddNewRow")?.addEventListener("click", () => openRecordModal());

  const recProv = document.getElementById("recProvince");
  const recDist = document.getElementById("recDistrict");
  recProv?.addEventListener("change", () => updateDistrictSelect(recProv, recDist));

  document.getElementById("recordForm")?.addEventListener("submit", handleRecordSubmit);

  document.getElementById("btnOpenServerModal")?.addEventListener("click", openServerModal);
  document.getElementById("btnTestServer")?.addEventListener("click", testServerConnection);
  document.getElementById("btnSaveServerConfig")?.addEventListener("click", saveServerSettings);
  document.getElementById("btnSyncPush")?.addEventListener("click", pushDataToServer);
  document.getElementById("btnSyncPull")?.addEventListener("click", pullDataFromServer);

  document.getElementById("tabBtnTable")?.addEventListener("click", () => setViewMode("table"));
  document.getElementById("tabBtnCards")?.addEventListener("click", () => setViewMode("cards"));

  document.getElementById("btnMobileMenuToggle")?.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMobileMenu();
  });
  document.getElementById("btnToggleMobileFilters")?.addEventListener("click", toggleMobileFilters);
  document.getElementById("btnMobileAdd")?.addEventListener("click", () => openRecordModal());
  document.getElementById("mobileFabBtn")?.addEventListener("click", () => openRecordModal());
  document.getElementById("btnScanCamera")?.addEventListener("click", triggerCardCameraScan);
  document.getElementById("btnScanPhoto")?.addEventListener("click", triggerCardPhotoScan);
  document.getElementById("inputScanCardFile")?.addEventListener("change", handleCardFileInputChange);
  document.getElementById("btnScanBusinessCard")?.addEventListener("click", triggerCardCameraScan);

  document.querySelectorAll("[data-close-modal]").forEach(b => {
    b.addEventListener("click", () => {
      document.querySelectorAll(".modal-overlay").forEach(m => m.classList.remove("active"));
    });
  });

  const gridTableBody = document.getElementById("gridTableBody");
  if (gridTableBody) {
    gridTableBody.addEventListener("click", e => {
      const editBtn = e.target.closest("[data-action='edit']");
      if (editBtn) {
        openRecordModal(editBtn.getAttribute("data-id"));
        return;
      }
      const delBtn = e.target.closest("[data-action='delete']");
      if (delBtn) {
        deleteRecord(delBtn.getAttribute("data-id"));
        return;
      }
      const cell = e.target.closest("td[data-cell-coord]");
      if (cell) {
        selectCell(cell, cell.getAttribute("data-cell-coord"), cell.getAttribute("data-cell-val") || cell.textContent.trim());
      }
    });

    gridTableBody.addEventListener("dblclick", e => {
      const tr = e.target.closest("tr[data-id]");
      if (tr) {
        openRecordModal(tr.getAttribute("data-id"));
      }
    });
  }

  const mobileCardsContainer = document.getElementById("mobileCardsView");
  if (mobileCardsContainer) {
    mobileCardsContainer.addEventListener("click", e => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.getAttribute("data-action");
      const id = actionEl.getAttribute("data-id");
      if (action === "edit") {
        openRecordModal(id);
      } else if (action === "delete") {
        deleteRecord(id);
      }
    });
  }
}

function getFilteredData() {
  return state.companies.filter(c => {
    if (state.filters.search) {
      const q = state.filters.search;
      const combined = `${c.name} ${c.province} ${c.district} ${c.address || ''} ${c.sector} ${c.contactPerson} ${c.phone} ${c.notes} ${c.devices?.equip1} ${c.devices?.equip2} ${c.devices?.equip3} ${c.devices?.equip4} ${c.devices?.equip5} ${c.lastContactDate || ''} ${c.reminderDate || ''}`.toLowerCase();
      if (!combined.includes(q)) return false;
    }
    if (state.filters.province && c.province !== state.filters.province) return false;
    if (state.filters.district && c.district !== state.filters.district) return false;
    if (state.filters.sector && c.sector !== state.filters.sector) return false;
    if (state.filters.status && c.status !== state.filters.status) return false;
    if (state.filters.reminderOnly && !isReminderDue(c.reminderDate)) return false;
    return true;
  }).sort((a, b) => {
    let valA = a[state.sortCol] || "";
    let valB = b[state.sortCol] || "";
    if (state.sortCol === "location") {
      valA = `${a.province} ${a.district}`;
      valB = `${b.province} ${b.district}`;
    }
    if (typeof valA === "string") {
      return state.sortAsc ? valA.localeCompare(valB, "tr") : valB.localeCompare(valA, "tr");
    }
    return state.sortAsc ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
  });
}

function renderGrid() {
  const filtered = getFilteredData();
  const tbody = document.getElementById("gridTableBody");
  updateCounters(filtered.length);
  renderMobileCards(filtered);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="16" style="text-align:center; padding: 3rem; color: var(--text-tertiary);">
          <i class="ph ph-database" style="font-size:2rem; display:block; margin-bottom:0.5rem;"></i>
          Filtrelerle eşleşen kayıt bulunamadı. "Excel Yükle" veya "Yeni Kayıt" ile veri ekleyebilirsiniz.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map((c, idx) => {
    const rowNum = idx + 1;
    const statusTag = getStatusTagHTML(c.status);
    const lastContactFormatted = formatDisplayDate(c.lastContactDate);
    const reminderTag = getReminderBadgeHTML(c.reminderDate);

    return `
      <tr data-id="${escapeAttr(c.id)}" data-row="${rowNum}">
        <td class="cell-index">${rowNum}</td>
        <td class="cell-company-name" data-cell-coord="A${rowNum}" data-col-prop="name" data-cell-val="${escapeAttr(c.name)}">
          ${escapeHTML(c.name)}
        </td>
        <td class="cell-location" data-cell-coord="B${rowNum}" data-col-prop="location" data-cell-val="${escapeAttr(c.province)} / ${escapeAttr(c.district || '-')}">
          <i class="ph ph-map-pin" style="color:#64748b;"></i> ${escapeHTML(c.province)} / ${escapeHTML(c.district || '-')}
        </td>
        <td data-cell-coord="ADDR${rowNum}" data-col-prop="address" data-cell-val="${escapeAttr(c.address || '')}">
          ${c.address ? `
            <a href="javascript:void(0)" class="cell-address-link" onclick="openMapNavigation('${escapeAttr(c.address)}', '${escapeAttr(c.province || '')}', '${escapeAttr(c.district || '')}', event)" title="Navigasyon / Haritada Aç: ${escapeAttr(c.address)} (${escapeAttr(c.district ? c.district + ', ' : '')}${escapeAttr(c.province || '')})">
              <i class="ph ph-navigation-arrow"></i>
              <span>${escapeHTML(c.address)}</span>
            </a>
          ` : `<span style="color:var(--text-tertiary); font-size:0.75rem;">-</span>`}
        </td>
        <td data-cell-coord="C${rowNum}" data-col-prop="sector" data-cell-val="${escapeAttr(c.sector)}">
          <span class="tag-sector">${escapeHTML(c.sector)}</span>
        </td>
        <td data-cell-coord="D${rowNum}" data-col-prop="contact" data-cell-val="${escapeAttr(c.contactPerson || '')} - ${escapeAttr(c.phone || '')}">
          <div style="display:flex; flex-direction:column; line-height:1.2;">
            <span style="font-weight:600;">${escapeHTML(c.contactPerson || '-')}</span>
            ${c.phone ? `<a href="tel:${escapeAttr(c.phone.replace(/[^0-9+]/g, ''))}" class="cell-phone" onclick="event.stopPropagation()">${escapeHTML(c.phone)}</a>` : ''}
            ${window.FirebaseService?.isAdmin() && c.createdByName ? `<span class="rep-tag-badge" style="font-size:0.65rem; margin-top:2px;"><i class="ph ph-user"></i> ${escapeHTML(c.createdByName)}</span>` : ''}
          </div>
        </td>
        <td data-cell-coord="E${rowNum}" data-col-prop="status" data-cell-val="${escapeAttr(c.status)}">
          ${statusTag}
        </td>
        <td class="cell-date" data-cell-coord="F${rowNum}" data-col-prop="lastContactDate" data-cell-val="${escapeAttr(c.lastContactDate || '')}">
          <i class="ph ph-calendar-blank" style="color:#60a5fa; font-size:0.75rem;"></i> ${lastContactFormatted}
        </td>
        <td data-cell-coord="G${rowNum}" data-col-prop="reminderDate" data-cell-val="${escapeAttr(c.reminderDate || '')}">
          ${reminderTag}
        </td>
        <td class="cell-device-val" data-cell-coord="H${rowNum}" data-col-prop="equip1" data-cell-val="${escapeAttr(c.devices?.equip1 || '')}">
          ${formatDevice(c.devices?.equip1)}
        </td>
        <td class="cell-device-val" data-cell-coord="I${rowNum}" data-col-prop="equip2" data-cell-val="${escapeAttr(c.devices?.equip2 || '')}">
          ${formatDevice(c.devices?.equip2)}
        </td>
        <td class="cell-device-val" data-cell-coord="J${rowNum}" data-col-prop="equip3" data-cell-val="${escapeAttr(c.devices?.equip3 || '')}">
          ${formatDevice(c.devices?.equip3)}
        </td>
        <td class="cell-device-val" data-cell-coord="K${rowNum}" data-col-prop="equip4" data-cell-val="${escapeAttr(c.devices?.equip4 || '')}">
          ${formatDevice(c.devices?.equip4)}
        </td>
        <td class="cell-device-val" data-cell-coord="L${rowNum}" data-col-prop="equip5" data-cell-val="${escapeAttr(c.devices?.equip5 || '')}">
          ${formatDevice(c.devices?.equip5)}
        </td>
        <td style="color:var(--text-secondary); max-width:220px;" title="${escapeAttr(c.notes || '')}" data-cell-coord="M${rowNum}" data-col-prop="notes" data-cell-val="${escapeAttr(c.notes || '')}">
          ${escapeHTML(c.notes || '-')}
        </td>
        <td style="text-align:center;">
          <div style="display:flex; justify-content:center; gap:0.25rem;">
            <button type="button" class="btn-toolbar" style="padding:0.2rem 0.4rem; font-size:0.75rem;" title="Düzenle" data-action="edit" data-id="${escapeAttr(c.id)}">
              <i class="ph ph-pencil"></i>
            </button>
            <button type="button" class="btn-toolbar" style="padding:0.2rem 0.4rem; font-size:0.75rem; color:#f87171;" title="Sil" data-action="delete" data-id="${escapeAttr(c.id)}">
              <i class="ph ph-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function renderMobileCards(filtered) {
  const container = document.getElementById("mobileCardsView");
  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding: 3rem 1rem; color: var(--text-tertiary);">
        <i class="ph ph-database" style="font-size:2.5rem; display:block; margin-bottom:0.75rem; color:#475569;"></i>
        <div style="font-weight:600; font-size:1rem; color:#94a3b8; margin-bottom:0.35rem;">Kayıt Bulunamadı</div>
        <div style="font-size:0.8rem;">Seçili filtrelere uygun firma bulunamadı. Filtreleri temizleyebilir veya yeni kayıt ekleyebilirsiniz.</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((c, idx) => {
    const statusTag = getStatusTagHTML(c.status);
    const lastContactFormatted = formatDisplayDate(c.lastContactDate);
    const reminderTag = getReminderBadgeHTML(c.reminderDate);

    const rawPhone = c.phone || "";
    const cleanPhone = rawPhone.replace(/\D/g, "");
    let waPhone = cleanPhone;
    if (waPhone.startsWith("0")) waPhone = "9" + waPhone;
    if (waPhone.length === 10) waPhone = "90" + waPhone;
    const waUrl = waPhone ? `https://wa.me/${waPhone}` : null;
    const telUrl = cleanPhone ? `tel:${cleanPhone}` : null;

    const devList = [];
    if (c.devices?.equip1 && c.devices.equip1 !== "Kullanmıyor") devList.push({ label: "Ekipman 1", val: c.devices.equip1 });
    if (c.devices?.equip2 && c.devices.equip2 !== "Kullanmıyor") devList.push({ label: "Ekipman 2", val: c.devices.equip2 });
    if (c.devices?.equip3 && c.devices.equip3 !== "Kullanmıyor") devList.push({ label: "Ekipman 3", val: c.devices.equip3 });
    if (c.devices?.equip4 && c.devices.equip4 !== "Kullanmıyor") devList.push({ label: "Ekipman 4", val: c.devices.equip4 });
    if (c.devices?.equip5 && c.devices.equip5 !== "Kullanmıyor") devList.push({ label: "Ekipman 5", val: c.devices.equip5 });

    const devBadgesHtml = devList.length > 0
      ? devList.map(d => `<span class="card-eq-badge"><strong>${d.label}:</strong> ${escapeHTML(d.val)}</span>`).join("")
      : `<span style="color:var(--text-tertiary); font-size:0.72rem;">Kayıtlı cihaz yok</span>`;

    return `
      <div class="crm-card" data-id="${escapeAttr(c.id)}">
        <div class="card-header-row">
          <div class="card-title-group" data-action="edit" data-id="${escapeAttr(c.id)}" style="cursor:pointer;">
            <div class="card-company-name">${escapeHTML(c.name)}</div>
            <div class="card-location-sector">
              <span><i class="ph ph-map-pin" style="color:#60a5fa;"></i> ${escapeHTML(c.province)} / ${escapeHTML(c.district || '-')}</span>
              <span class="tag-sector" style="font-size:0.7rem; padding:0.1rem 0.35rem;">${escapeHTML(c.sector)}</span>
              ${window.FirebaseService?.isAdmin() && c.createdByName ? `<span class="rep-tag-badge"><i class="ph ph-user"></i> ${escapeHTML(c.createdByName)}</span>` : ''}
            </div>
          </div>
          <div>${statusTag}</div>
        </div>

        <div class="card-contact-row">
          <div style="display:flex; flex-direction:column; gap:0.1rem;">
            <span class="card-contact-person"><i class="ph ph-user" style="color:#94a3b8;"></i> ${escapeHTML(c.contactPerson || 'Yetkili Belirtilmedi')}</span>
            ${c.phone ? `<span style="font-family:var(--font-mono); font-size:0.75rem; color:#94a3b8;">${escapeHTML(c.phone)}</span>` : '<span style="font-size:0.72rem; color:var(--text-tertiary);">Telefon yok</span>'}
          </div>
          <div class="card-quick-actions">
            ${telUrl ? `
              <a href="${telUrl}" class="btn-card-call" title="Telefonla Ara">
                <i class="ph ph-phone-call"></i>
              </a>
            ` : ''}
            ${waUrl ? `
              <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn-card-wa" title="WhatsApp ile Mesaj Gönder">
                <i class="ph ph-whatsapp-logo"></i>
              </a>
            ` : ''}
          </div>
        </div>

        <div class="card-address-block" onclick="openMapNavigation('${escapeAttr(c.address || '')}', '${escapeAttr(c.province || '')}', '${escapeAttr(c.district || '')}', event)" title="Navigasyon / Haritada Aç">
          <div class="card-address-content">
            <i class="ph ph-navigation-arrow"></i>
            <span class="card-address-text">${escapeHTML(c.address ? `${c.address}, ${c.district ? c.district + ' / ' : ''}${c.province}` : `${c.province} / ${c.district || '-'}`)}</span>
          </div>
          <button type="button" class="btn-card-nav" onclick="openMapNavigation('${escapeAttr(c.address || '')}', '${escapeAttr(c.province || '')}', '${escapeAttr(c.district || '')}', event)">
            <i class="ph ph-arrow-up-right"></i> Yol Tarifi
          </button>
        </div>

        <div class="card-date-row">
          <div><i class="ph ph-calendar-blank" style="color:#60a5fa;"></i> Son Görüşme: <strong class="card-date-val">${lastContactFormatted}</strong></div>
          <div style="display:inline-flex; align-items:center; gap:0.25rem;">Hatırlatıcı: ${reminderTag}</div>
        </div>

        <div class="card-equipments-tags">
          ${devBadgesHtml}
        </div>

        ${c.notes ? `<div class="card-notes-snippet"><i class="ph ph-note" style="color:#38bdf8;"></i> ${escapeHTML(c.notes)}</div>` : ''}

        <div class="card-footer-buttons">
          <button type="button" class="btn-toolbar" style="font-size:0.75rem; padding:0.25rem 0.6rem;" data-action="edit" data-id="${escapeAttr(c.id)}">
            <i class="ph ph-pencil"></i> Düzenle
          </button>
          <button type="button" class="btn-toolbar" style="font-size:0.75rem; padding:0.25rem 0.6rem; color:#f87171;" data-action="delete" data-id="${escapeAttr(c.id)}">
            <i class="ph ph-trash"></i> Sil
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return escapeHTML(dateStr);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

function isReminderDue(dateStr) {
  if (!dateStr) return false;
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  return diffDays <= 3;
}

function getReminderBadgeHTML(dateStr) {
  if (!dateStr) {
    return `<span style="color:var(--text-tertiary); font-size:0.75rem;">Yok</span>`;
  }
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return escapeHTML(dateStr);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  const diffTime = target - today;
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  const dateFormatted = formatDisplayDate(dateStr);

  if (diffDays < 0) {
    return `<span class="tag-reminder tag-rem-overdue" title="Takip Tarihi: ${dateFormatted}"><i class="ph ph-warning-circle"></i> Gecikti (${Math.abs(diffDays)}g)</span>`;
  } else if (diffDays === 0) {
    return `<span class="tag-reminder tag-rem-overdue" title="Bugün görüşme zamanı!"><i class="ph ph-bell"></i> BUGÜN</span>`;
  } else if (diffDays <= 3) {
    return `<span class="tag-reminder tag-rem-soon" title="Takip: ${dateFormatted}"><i class="ph ph-hourglass-medium"></i> ${diffDays} gün kaldı</span>`;
  } else {
    return `<span class="tag-reminder tag-rem-future" title="Takip: ${dateFormatted}"><i class="ph ph-calendar"></i> ${dateFormatted} (${diffDays}g)</span>`;
  }
}

const notifiedReminderKeys = new Set();

function getReminderNotificationId(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % 2147483640) + 1;
}

function checkDueReminders(manualTrigger = false) {
  if (!state.companies || state.companies.length === 0) {
    if (manualTrigger) {
      showToast("Kayıtlı firma bulunamadı.", "info");
    }
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueItems = [];

  state.companies.forEach(c => {
    if (!c.reminderDate) return;
    const target = new Date(c.reminderDate);
    if (isNaN(target.getTime())) return;
    target.setHours(0, 0, 0, 0);

    const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) {
      dueItems.push({ company: c, diffDays });
    }
  });

  let newNotificationsSent = 0;

  dueItems.forEach(item => {
    const c = item.company;
    const diff = item.diffDays;
    const key = `${c.id}_${c.reminderDate}_${diff === 0 ? "today" : "overdue"}`;

    if (!manualTrigger && notifiedReminderKeys.has(key)) {
      return;
    }
    notifiedReminderKeys.add(key);

    const title = diff === 0
      ? `Görüşme Zamanı: ${c.name}`
      : `Gecikmiş Takip: ${c.name}`;

    const contactParts = [c.contactPerson, c.phone].filter(Boolean);
    const contactStr = contactParts.length > 0 ? ` (${contactParts.join(" - ")})` : "";
    const message = diff === 0
      ? `Bugün görüşme zamanı!${contactStr}`
      : `${Math.abs(diff)} gün gecikti!${contactStr}`;

    const notifId = getReminderNotificationId(c.id + "_" + c.reminderDate);

    if (window.AndroidBridge && typeof window.AndroidBridge.sendReminderNotification === "function") {
      try {
        window.AndroidBridge.sendReminderNotification(notifId, title, message);
        newNotificationsSent++;
      } catch (e) { }
    } else if ("Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(title, { body: message, icon: "logo-dark.png" });
        newNotificationsSent++;
      } catch (e) { }
    }
  });

  if (manualTrigger) {
    if (dueItems.length > 0) {
      showToast(`${dueItems.length} adet hatırlatıcı bildirimi iletildi!`, "success");
    } else {
      showToast("Bugün veya geçmiş tarihli bekleyen hatırlatıcı yok.", "info");
    }
  } else if (newNotificationsSent > 0) {
    showToast(`${newNotificationsSent} adet hatırlatıcı bildirimi iletildi`, "info");
  }
}
window.checkDueReminders = checkDueReminders;


function getStatusTagHTML(status) {
  if (status === "Satın alabilir") {
    return `<span class="tag-status tag-potential"><span class="dot"></span> Satın Alabilir</span>`;
  } else if (status === "Takas düşünüyor") {
    return `<span class="tag-status tag-trade"><span class="dot"></span> Takas Düşünüyor</span>`;
  } else if (status === "İkinci el düşünüyor") {
    return `<span class="tag-status tag-secondhand"><span class="dot"></span> İkinci El</span>`;
  } else {
    return `<span class="tag-status tag-passive"><span class="dot"></span> Düşünmüyor</span>`;
  }
}

function formatDevice(val) {
  if (!val || val === "Kullanmıyor" || val === "-") {
    return `<span class="cell-device-none">-</span>`;
  }
  return escapeHTML(val);
}

function selectCell(tdElement, coord, val) {
  document.querySelectorAll(".excel-grid td.active-cell").forEach(td => td.classList.remove("active-cell"));
  tdElement.classList.add("active-cell");

  const row = tdElement.closest("tr");
  const compId = row ? row.getAttribute("data-id") : null;
  const colProp = tdElement.getAttribute("data-col-prop");

  state.activeCellInfo = {
    element: tdElement,
    coord: coord,
    val: val,
    companyId: compId,
    colProp: colProp
  };

  document.getElementById("activeCellAddress").textContent = coord;
  const formulaInput = document.getElementById("formulaBarInput");
  formulaInput.value = val;
  const saveBtn = document.getElementById("btnFormulaSave");
  if (saveBtn) saveBtn.style.display = colProp ? "inline-flex" : "none";
  document.getElementById("barActiveCellCoords").textContent = coord;
}

function saveActiveCellFromFormula() {
  if (!state.activeCellInfo || !state.activeCellInfo.companyId || !state.activeCellInfo.colProp) {
    return;
  }
  const formulaInput = document.getElementById("formulaBarInput");
  const newVal = formulaInput.value.trim();
  const comp = state.companies.find(c => c.id === state.activeCellInfo.companyId);
  if (!comp) return;

  const prop = state.activeCellInfo.colProp;
  const deviceProps = ["equip1", "equip2", "equip3", "equip4", "equip5"];

  if (deviceProps.includes(prop)) {
    if (!comp.devices) comp.devices = {};
    comp.devices[prop] = newVal || "Kullanmıyor";
  } else if (prop === "location") {
    const parts = newVal.split("/").map(s => s.trim());
    comp.province = parts[0] || comp.province;
    if (parts[1]) comp.district = parts[1];
  } else {
    comp[prop] = newVal;
  }

  saveLocalData();
  renderGrid();
  showToast(`[${state.activeCellInfo.coord}] güncellendi: ${newVal || 'Boş'}`, "success");
}

function updateCounters(filteredCount) {
  const total = state.companies.length;
  document.getElementById("barTotalCount").textContent = total;
  document.getElementById("barFilteredCount").textContent = filteredCount !== undefined ? filteredCount : total;

  const countGreen = state.companies.filter(c => c.status === "Satın alabilir").length;
  const countBlue = state.companies.filter(c => c.status === "Takas düşünüyor").length;
  const countYellow = state.companies.filter(c => c.status === "İkinci el düşünüyor").length;
  const countRed = state.companies.filter(c => c.status === "Düşünmüyor").length;

  document.getElementById("countAll").textContent = total;
  document.getElementById("countGreen").textContent = countGreen;
  document.getElementById("countBlue").textContent = countBlue;
  document.getElementById("countYellow").textContent = countYellow;
  document.getElementById("countRed").textContent = countRed;

  const countReminderDue = state.companies.filter(c => isReminderDue(c.reminderDate)).length;
  const countReminderElem = document.getElementById("countReminderDue");
  if (countReminderElem) {
    countReminderElem.textContent = countReminderDue;
  }
}

function handleExcelFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (evt) {
    try {
      const data = new Uint8Array(evt.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      const rawJson = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      if (!rawJson || rawJson.length < 2) {
        alert("Excel dosyası boş veya başlık satırı okunamadı!");
        return;
      }

      const headers = rawJson[0].map(h => String(h || "").trim()).filter(h => h.length > 0);
      const dataRows = rawJson.slice(1).filter(row => row.some(cell => cell !== undefined && cell !== ""));

      const detectedMappings = SmartColumnMapper.autoDetectMappings(headers);

      state.pendingImport = {
        rawRows: dataRows,
        headers: headers,
        fileName: file.name,
        mappings: detectedMappings
      };

      openSmartMapperModal();

    } catch (err) {
      alert("Excel dosyası okunurken hata oluştu: " + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
  e.target.value = "";
}

function openSmartMapperModal() {
  const { fileName, rawRows, headers, mappings } = state.pendingImport;
  document.getElementById("mapperFileName").textContent = fileName;
  document.getElementById("mapperRowCount").textContent = rawRows.length;
  document.getElementById("mapperColCount").textContent = headers.length;

  const container = document.getElementById("mappingRowsContainer");
  container.innerHTML = "";

  Object.keys(TARGET_SCHEMA).forEach(fieldKey => {
    const fieldDef = TARGET_SCHEMA[fieldKey];
    const mapping = mappings[fieldKey] || { header: "", confidence: 0 };

    const row = document.createElement("div");
    row.className = "mapping-row";

    const selectOptions = ['<option value="">-- Eşleme Yapma (Boş Bırak) --</option>'];
    headers.forEach(h => {
      const isSelected = (h === mapping.header);
      selectOptions.push(`<option value="${escapeAttr(h)}" ${isSelected ? 'selected' : ''}>${escapeHTML(h)}</option>`);
    });

    const confidenceBadge = mapping.confidence > 0
      ? `<span class="match-badge">%${Math.round(mapping.confidence * 100)} Eşleşti</span>`
      : `<span style="font-size:0.7rem; color:var(--text-tertiary);">Eşleşmedi</span>`;

    row.innerHTML = `
      <div class="target-field-info">
        <span class="target-field-label">${fieldDef.label}</span>
        ${fieldDef.required ? '<span class="target-field-req">* Zorunlu Alan</span>' : ''}
      </div>
      <div class="mapping-select-wrapper">
        <select class="mapper-select" data-field="${fieldKey}">
          ${selectOptions.join("")}
        </select>
        ${confidenceBadge}
      </div>
    `;

    row.querySelector("select").addEventListener("change", (e) => {
      state.pendingImport.mappings[fieldKey] = {
        header: e.target.value,
        confidence: e.target.value ? 1.0 : 0
      };
      renderMapperPreviewTable();
    });

    container.appendChild(row);
  });

  renderMapperPreviewTable();
  document.getElementById("smartMapperModal").classList.add("active");
}

function renderMapperPreviewTable() {
  const { rawRows, headers, mappings } = state.pendingImport;
  const table = document.getElementById("mapperPreviewTable");
  const previewRows = rawRows.slice(0, 3);

  let theadHTML = "<tr>";
  headers.forEach(h => theadHTML += `<th>${escapeHTML(h)}</th>`);
  theadHTML += "</tr>";

  let tbodyHTML = "";
  previewRows.forEach(row => {
    tbodyHTML += "<tr>";
    headers.forEach((h, colIndex) => {
      const cellVal = row[colIndex] !== undefined ? row[colIndex] : "";
      tbodyHTML += `<td>${escapeHTML(String(cellVal))}</td>`;
    });
    tbodyHTML += "</tr>";
  });

  table.innerHTML = `<thead>${theadHTML}</thead><tbody>${tbodyHTML}</tbody>`;
}

function processImportWithMappings() {
  const { rawRows, headers, mappings } = state.pendingImport;

  const headerIndexMap = {};
  headers.forEach((h, idx) => headerIndexMap[h] = idx);

  const importedCompanies = [];

  rawRows.forEach((row, rowIdx) => {
    const getVal = (fieldKey) => {
      const mappedHeader = mappings[fieldKey]?.header;
      if (!mappedHeader || headerIndexMap[mappedHeader] === undefined) return "";
      const val = row[headerIndexMap[mappedHeader]];
      return val !== undefined && val !== null ? String(val).trim() : "";
    };

    const name = getVal("name");
    if (!name) return;

    const provinceRaw = getVal("province");
    const normalizedProvince = SmartColumnMapper.normalizeProvince(provinceRaw);

    const districtRaw = getVal("district");
    const sectorRaw = getVal("sector");
    const normalizedSector = SmartColumnMapper.normalizeSector(sectorRaw);

    const statusRaw = getVal("status");
    const normalizedStatus = SmartColumnMapper.normalizeStatus(statusRaw);

    const company = {
      id: "geo-imp-" + Date.now() + "-" + rowIdx,
      name: name,
      province: normalizedProvince,
      district: districtRaw,
      address: getVal("address"),
      sector: normalizedSector,
      contactPerson: getVal("contactPerson"),
      title: getVal("title"),
      phone: getVal("phone"),
      email: getVal("email"),
      status: normalizedStatus,
      lastContactDate: getVal("lastContactDate") || new Date().toISOString().slice(0, 10),
      reminderDate: getVal("reminderDate") || "",
      devices: {
        equip1: getVal("equip1") || "Kullanmıyor",
        equip2: getVal("equip2") || "Kullanmıyor",
        equip3: getVal("equip3") || "Kullanmıyor",
        equip4: getVal("equip4") || "Kullanmıyor",
        equip5: getVal("equip5") || "Kullanmıyor"
      },
      notes: getVal("notes"),
      createdAt: new Date().toISOString()
    };

    importedCompanies.push(company);
  });

  if (importedCompanies.length === 0) {
    alert("İçe aktarılacak geçerli kayıt bulunamadı! 'Firma Adı' alanının eşleştiğinden emin olun.");
    return;
  }

  state.companies = [...importedCompanies, ...state.companies];
  saveLocalData();
  renderGrid();
  document.getElementById("smartMapperModal").classList.remove("active");
  showToast(`${importedCompanies.length} adet firma başarıyla içe aktarıldı!`, "success");
}

function sanitizeExcelCell(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);

  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function exportToXLSX() {
  const filtered = getFilteredData();
  if (filtered.length === 0) {
    showToast("Dışa aktarılacak veri bulunamadı", "info");
    return;
  }

  const exportData = filtered.map(c => ({
    "Firma Adı": sanitizeExcelCell(c.name),
    "İl": sanitizeExcelCell(c.province),
    "İlçe": sanitizeExcelCell(c.district || ""),
    "Açık Adres": sanitizeExcelCell(c.address || ""),
    "Sektör": sanitizeExcelCell(c.sector),
    "Yetkili Kişi": sanitizeExcelCell(c.contactPerson || ""),
    "Ünvan": sanitizeExcelCell(c.title || ""),
    "Telefon": sanitizeExcelCell(c.phone || ""),
    "E-Posta": sanitizeExcelCell(c.email || ""),
    "Satış Durumu": sanitizeExcelCell(c.status),
    "Son Görüşme Tarihi": sanitizeExcelCell(c.lastContactDate || ""),
    "Hatırlatıcı / Takip Tarihi": sanitizeExcelCell(c.reminderDate || ""),
    "Ekipman 1": sanitizeExcelCell(c.devices?.equip1 || ""),
    "Ekipman 2": sanitizeExcelCell(c.devices?.equip2 || ""),
    "Ekipman 3": sanitizeExcelCell(c.devices?.equip3 || ""),
    "Ekipman 4": sanitizeExcelCell(c.devices?.equip4 || ""),
    "Ekipman 5": sanitizeExcelCell(c.devices?.equip5 || ""),
    "Açıklama / Görüşme Notları": sanitizeExcelCell(c.notes || "")
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Müşteri Listesi");

  worksheet["!cols"] = [
    { wch: 30 }, { wch: 15 }, { wch: 15 }, { wch: 30 }, { wch: 18 },
    { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 25 },
    { wch: 18 }, { wch: 18 }, { wch: 22 },
    { wch: 22 }, { wch: 22 }, { wch: 20 },
    { wch: 18 }, { wch: 20 }, { wch: 45 }
  ];

  const fileName = `KC_MYS_Export_${new Date().toISOString().slice(0, 10)}.xlsx`;

  if (window.AndroidBridge && typeof window.AndroidBridge.shareExcelFile === "function") {
    try {
      const base64Str = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' });
      window.AndroidBridge.shareExcelFile(base64Str, fileName);
      return;
    } catch (err) {

    }
  }

  XLSX.writeFile(workbook, fileName);
  showToast(`${filtered.length} firma .xlsx formatında indirildi`, "success");
}

function downloadSampleTemplate() {
  const sampleData = [
    {
      "Firma / Kurum Adı": "Örnek Firma A.Ş.",
      "Şehir": "Ankara",
      "İlçe": "Çankaya",
      "Açık Adres": "Örnek Mah. Atatürk Bulvarı No:10 Çankaya / Ankara",
      "Kategori": "Genel",
      "Görüşülen Yetkili": "Ahmet Yılmaz",
      "Ünvan": "Satış Müdürü",
      "GSM": "0532 555 12 34",
      "E-Posta": "iletisim@ornekfirma.com",
      "Potansiyel Durum": "Satın alabilir",
      "Son Görüşme Tarihi": "2026-09-25",
      "Hatırlatıcı / Takip Tarihi": "2026-10-02",
      "Ekipman 1": "Kullanmıyor",
      "Ekipman 2": "Kullanmıyor",
      "Ekipman 3": "Kullanmıyor",
      "Ekipman 4": "Kullanmıyor",
      "Ekipman 5": "Kullanmıyor",
      "Görüşme Detayı": "Örnek görüşme notu."
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Şablon");
  XLSX.writeFile(workbook, "KC_MYS_Yukleme_Sablonu.xlsx");
  showToast("Örnek Excel şablonu indirildi", "info");
}

function openRecordModal(id = null) {
  const modal = document.getElementById("recordModal");
  const form = document.getElementById("recordForm");
  form.reset();

  const scanSec = document.getElementById("modalCardScanSection");
  if (scanSec) {
    scanSec.style.display = "block";
  }

  const recProv = document.getElementById("recProvince");
  const recDist = document.getElementById("recDistrict");
  const recAddress = document.getElementById("recAddress");

  if (id) {
    const comp = state.companies.find(c => c.id === id);
    if (!comp) return;

    document.getElementById("recordModalTitle").innerHTML = `<i class="ph ph-note-pencil"></i> Firmayı Düzenle: ${escapeHTML(comp.name)}`;
    document.getElementById("recId").value = comp.id;
    document.getElementById("recName").value = comp.name || "";
    document.getElementById("recSector").value = comp.sector || (SECTORS[0] || "Genel");
    document.getElementById("recProvince").value = comp.province || "";
    updateDistrictSelect(recProv, recDist, comp.district || "");
    if (recAddress) recAddress.value = comp.address || "";

    document.getElementById("recContact").value = comp.contactPerson || "";
    document.getElementById("recTitle").value = comp.title || "";
    document.getElementById("recPhone").value = comp.phone || "";
    document.getElementById("recStatus").value = comp.status || "Satın alabilir";

    document.getElementById("recLastContact").value = comp.lastContactDate || (comp.createdAt ? comp.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10));
    document.getElementById("recReminder").value = comp.reminderDate || "";
    document.querySelectorAll(".btn-reminder-day").forEach(b => b.classList.remove("active-day"));

    setDeviceValue("recEquip1", comp.devices?.equip1 || "Kullanmıyor");
    setDeviceValue("recEquip2", comp.devices?.equip2 || "Kullanmıyor");
    setDeviceValue("recEquip3", comp.devices?.equip3 || "Kullanmıyor");
    setDeviceValue("recEquip4", comp.devices?.equip4 || "Kullanmıyor");
    setDeviceValue("recEquip5", comp.devices?.equip5 || "Kullanmıyor");
    document.getElementById("recNotes").value = comp.notes || "";
  } else {
    document.getElementById("recordModalTitle").innerHTML = `<i class="ph ph-plus"></i> Yeni Firma / Müşteri Satırı Ekle`;
    document.getElementById("recId").value = "";

    const activeProv = state.filters.province || (loadSavedLocationFilter()?.province) || "";
    const activeDist = state.filters.district || (loadSavedLocationFilter()?.district) || "";
    if (activeProv && TURKEY_LOCATIONS[activeProv]) {
      recProv.value = activeProv;
      updateDistrictSelect(recProv, recDist, activeDist);
    } else {
      recProv.value = "";
      recDist.disabled = true;
      recDist.innerHTML = '<option value="">Önce İl Seçiniz</option>';
    }

    if (recAddress) recAddress.value = "";
    document.getElementById("recLastContact").value = new Date().toISOString().slice(0, 10);
    document.getElementById("recReminder").value = "";
    document.querySelectorAll(".btn-reminder-day").forEach(b => b.classList.remove("active-day"));

    setDeviceValue("recEquip1", "");
    setDeviceValue("recEquip2", "");
    setDeviceValue("recEquip3", "");
    setDeviceValue("recEquip4", "");
    setDeviceValue("recEquip5", "");
    document.getElementById("recNotes").value = "";
  }

  updateAllFrequentModelChips();
  modal.classList.add("active");
}

async function handleRecordSubmit(e) {
  e.preventDefault();
  const id = document.getElementById("recId").value;
  const name = document.getElementById("recName").value.trim();
  const sector = document.getElementById("recSector").value;
  const province = document.getElementById("recProvince").value;
  const district = document.getElementById("recDistrict").value;
  const address = document.getElementById("recAddress") ? document.getElementById("recAddress").value.trim() : "";
  const contactPerson = document.getElementById("recContact").value.trim();
  const title = document.getElementById("recTitle").value.trim();
  const phone = document.getElementById("recPhone").value.trim();
  const status = document.getElementById("recStatus").value;
  const lastContactDate = document.getElementById("recLastContact").value;
  const reminderDate = document.getElementById("recReminder").value;

  const getDeviceInputVal = (id) => {
    const raw = document.getElementById(id)?.value.trim() || "";
    if (!raw) {
      return "";
    }
    if (raw.toLowerCase() === "kullanmıyor" || raw.toLowerCase() === "kullanmiyor") {
      return "Kullanmıyor";
    }
    const parts = raw.split(",")
      .map(s => s.trim())
      .filter(s => s && s.toLowerCase() !== "kullanmıyor" && s.toLowerCase() !== "kullanmiyor");

    if (parts.length === 0) {
      return "Kullanmıyor";
    }
    const unique = [];
    const seen = new Set();
    parts.forEach(p => {
      const lower = p.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        unique.push(p);
      }
    });
    return unique.join(", ");
  };

  const equip1 = getDeviceInputVal("recEquip1") || "Kullanmıyor";
  const equip2 = getDeviceInputVal("recEquip2") || "Kullanmıyor";
  const equip3 = getDeviceInputVal("recEquip3") || "Kullanmıyor";
  const equip4 = getDeviceInputVal("recEquip4") || "Kullanmıyor";
  const equip5 = getDeviceInputVal("recEquip5") || "Kullanmıyor";
  const notes = document.getElementById("recNotes").value.trim();

  if (!name) {
    showToast("Lütfen Firma / Kurum Adı giriniz!", "info");
    document.getElementById("recName").focus();
    return;
  }
  if (!sector) {
    showToast("Lütfen Sektör seçiniz!", "info");
    document.getElementById("recSector").focus();
    return;
  }
  if (!province) {
    showToast("Lütfen İl seçiniz!", "info");
    document.getElementById("recProvince").focus();
    return;
  }
  if (!district) {
    showToast("Lütfen İlçe seçiniz!", "info");
    document.getElementById("recDistrict").focus();
    return;
  }
  if (!contactPerson) {
    showToast("Lütfen Yetkili Kişi adını giriniz!", "info");
    document.getElementById("recContact").focus();
    return;
  }
  if (!title) {
    showToast("Lütfen Yetkili Ünvanını giriniz!", "info");
    document.getElementById("recTitle").focus();
    return;
  }
  if (!phone) {
    showToast("Lütfen Telefon / GSM numarası giriniz!", "info");
    document.getElementById("recPhone").focus();
    return;
  }
  if (!status) {
    showToast("Lütfen Satış Durumu seçiniz!", "info");
    document.getElementById("recStatus").focus();
    return;
  }
  if (!lastContactDate) {
    showToast("Lütfen Son Görüşme Tarihini seçiniz!", "info");
    document.getElementById("recLastContact").focus();
    return;
  }
  if (!notes) {
    showToast("Lütfen Açıklama ve Görüşme Notlarını doldurunuz!", "info");
    document.getElementById("recNotes").focus();
    return;
  }

  const devices = {
    equip1,
    equip2,
    equip3,
    equip4,
    equip5
  };

  if (window.FirebaseService && window.FirebaseService.currentUser) {
    try {
      const recordPayload = {
        name, province, district, address, sector, contactPerson, title, phone, status,
        lastContactDate, reminderDate, devices, notes
      };
      if (id) recordPayload.id = id;
      await window.FirebaseService.saveCompany(recordPayload);
      showToast(`${name} buluta kaydedildi`, "success");
    } catch (err) {
      console.error("Bulut kaydetme hatası:", err);
      showToast("Buluta kaydedilemedi: " + err.message, "error");
      return;
    }
  } else {
    if (id) {
      const idx = state.companies.findIndex(c => c.id === id);
      if (idx !== -1) {
        state.companies[idx] = {
          ...state.companies[idx],
          name, province, district, address, sector, contactPerson, title, phone, status,
          lastContactDate, reminderDate,
          devices, notes,
          updatedAt: new Date().toISOString()
        };
        showToast(`${name} güncellendi`, "success");
      }
    } else {
      const newRecord = {
        id: "geo-" + Date.now(),
        name, province, district, address, sector, contactPerson, title, phone, status,
        lastContactDate, reminderDate,
        devices, notes,
        createdAt: new Date().toISOString()
      };
      state.companies.unshift(newRecord);
      showToast(`${name} başarıyla eklendi`, "success");
    }
    saveLocalData();
    renderGrid();
  }

  updateAllFrequentModelChips();
  document.getElementById("recordModal").classList.remove("active");

  if (reminderDate) {
    setTimeout(() => {
      checkDueReminders(false);
    }, 500);
  }
}

async function deleteRecord(id) {
  const comp = state.companies.find(c => c.id === id);
  if (!comp) return;

  if (confirm(`"${comp.name}" firmasını silmek istediğinize emin misiniz?`)) {
    if (window.FirebaseService && window.FirebaseService.currentUser) {
      try {
        await window.FirebaseService.deleteCompany(id);
        showToast("Kayıt buluttan silindi", "info");
      } catch (err) {
        showToast("Silme hatası: " + err.message, "error");
      }
    } else {
      state.companies = state.companies.filter(c => c.id !== id);
      saveLocalData();
      renderGrid();
      showToast("Kayıt silindi", "info");
    }
    updateAllFrequentModelChips();
  }
}

function openServerModal() {
  const config = SyncService.getServerConfig();
  document.getElementById("serverUrlInput").value = config.serverUrl || "";
  document.getElementById("serverApiKeyInput").value = config.apiKey || "";
  document.getElementById("serverEnabledCheckbox").checked = !!config.enabled;
  document.getElementById("serverTestResult").textContent = config.enabled ? "Aktif" : "Devre Dışı";
  document.getElementById("serverModal").classList.add("active");
}

async function testServerConnection() {
  const url = document.getElementById("serverUrlInput").value.trim();
  const key = document.getElementById("serverApiKeyInput").value.trim();
  const resultElem = document.getElementById("serverTestResult");

  resultElem.textContent = "Bağlanıyor...";
  resultElem.style.color = "#38bdf8";

  try {
    const ok = await SyncService.testConnection(url, key);
    if (ok) {
      resultElem.textContent = "Bağlantı Başarılı!";
      resultElem.style.color = "#34d399";
    }
  } catch (err) {
    resultElem.textContent = "Hata: " + err.message;
    resultElem.style.color = "#f87171";
  }
}

function saveServerSettings() {
  const config = {
    serverUrl: document.getElementById("serverUrlInput").value.trim(),
    apiKey: document.getElementById("serverApiKeyInput").value.trim(),
    enabled: document.getElementById("serverEnabledCheckbox").checked,
    lastSyncTime: SyncService.getServerConfig().lastSyncTime
  };
  SyncService.saveServerConfig(config);
  updateServerStatusUI();
  document.getElementById("serverModal").classList.remove("active");
  showToast("Sunucu ayarları kaydedildi", "success");
}

async function pushDataToServer() {
  try {
    await SyncService.pushToServer(state.companies);
    showToast("Veriler sunucuya başarıyla gönderildi (PUSH)", "success");
    updateServerStatusUI();
  } catch (err) {
    alert("Sunucuya gönderme başarısız: " + err.message);
  }
}

async function pullDataFromServer() {
  try {
    const serverCompanies = await SyncService.pullFromServer();
    if (confirm(`Sunucudan ${serverCompanies.length} adet kayıt geldi. Yerel veriler yenilensin mi?`)) {
      state.companies = serverCompanies;
      saveLocalData();
      renderGrid();
      showToast("Sunucudan veriler çekildi (PULL)", "success");
      updateServerStatusUI();
    }
  } catch (err) {
    alert("Sunucudan çekme başarısız: " + err.message);
  }
}

function updateServerStatusUI() {
  const config = SyncService.getServerConfig();
  const dot = document.getElementById("serverStatusDot");
  const text = document.getElementById("serverStatusText");

  if (!dot || !text) return;

  if (config.enabled && config.serverUrl) {
    dot.className = "status-indicator-dot";
    text.textContent = "Sunucu Bağlı";
  } else {
    dot.className = "status-indicator-dot offline";
    text.textContent = "Yerel Mod";
  }
}

function showToast(msg, type = "success") {

  if (window.AndroidBridge) {
    try {
      if (typeof window.AndroidBridge.showToast === "function") {
        window.AndroidBridge.showToast(msg, false);
      }
      if (typeof window.AndroidBridge.vibrate === "function") {
        window.AndroidBridge.vibrate(30);
      }
    } catch (e) {

    }
  }

  const shelf = document.getElementById("toastShelf");
  if (!shelf) return;

  const t = document.createElement("div");
  t.className = "toast-msg";
  const icon = type === "success" ? "ph-check-circle" : "ph-info";
  t.innerHTML = `<i class="ph ${icon}" style="font-size:1.15rem; color:${type === 'success' ? '#34d399' : '#38bdf8'};"></i> <span>${escapeHTML(msg)}</span>`;
  shelf.appendChild(t);

  setTimeout(() => {
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 250);
  }, 3000);
}

function escapeHTML(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(str) {
  if (!str) return "";
  return String(str).replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

window.handleAndroidBackPressed = function () {
  const activeModal = document.querySelector(".modal-overlay.active");
  if (activeModal) {
    activeModal.classList.remove("active");
    return true;
  }
  return false;
};

function openMapNavigation(addressOrQuery, province = "", district = "", event = null) {
  if (province && typeof province === "object" && typeof province.stopPropagation === "function") {
    event = province;
    province = "";
    district = "";
  } else if (district && typeof district === "object" && typeof district.stopPropagation === "function") {
    event = district;
    district = "";
  }

  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }

  let parts = [];
  const cleanAddr = (addressOrQuery || "").trim();
  if (cleanAddr && cleanAddr !== "-" && cleanAddr !== "/") {
    parts.push(cleanAddr);
  }

  const cleanDist = (district || "").trim();
  const cleanProv = (province || "").trim();

  const normQuery = typeof normalizeTr === "function" ? normalizeTr(cleanAddr) : cleanAddr.toLowerCase();

  // İlçeyi adreste yoksa ekle
  if (cleanDist && cleanDist !== "-" && !normQuery.includes(typeof normalizeTr === "function" ? normalizeTr(cleanDist) : cleanDist.toLowerCase())) {
    parts.push(cleanDist);
  }

  // İli adreste yoksa ekle
  if (cleanProv && cleanProv !== "-" && !normQuery.includes(typeof normalizeTr === "function" ? normalizeTr(cleanProv) : cleanProv.toLowerCase())) {
    parts.push(cleanProv);
  }

  const fullQuery = parts.join(", ").trim();

  if (!fullQuery) {
    showToast("Navigasyon için adres veya il/ilçe bilgisi bulunmuyor", "info");
    return;
  }

  if (window.AndroidBridge && typeof window.AndroidBridge.openNavigation === "function") {
    try {
      window.AndroidBridge.openNavigation(fullQuery);
      return;
    } catch (e) { }
  }
  const encoded = encodeURIComponent(fullQuery);
  window.open(`https://www.google.com/maps/search/?api=1&query=${encoded}`, "_blank");
}
window.openMapNavigation = openMapNavigation;

function testModalAddressNav() {
  const addr = document.getElementById("recAddress")?.value || "";
  const prov = document.getElementById("recProvince")?.value || "";
  const dist = document.getElementById("recDistrict")?.value || "";
  openMapNavigation(addr, prov, dist);
}
window.testModalAddressNav = testModalAddressNav;

function triggerCardCameraScan() {
  if (window.AndroidBridge && typeof window.AndroidBridge.scanBusinessCard === "function") {
    window.AndroidBridge.scanBusinessCard();
  } else {
    // Bilgisayarda / web tarayıcısında dosya seçiciyi aç
    const fileInput = document.getElementById("inputScanCardFile");
    if (fileInput) {
      fileInput.click();
    }
  }
}
window.triggerCardCameraScan = triggerCardCameraScan;
window.triggerCardScan = triggerCardCameraScan;

function triggerCardPhotoScan() {
  if (window.AndroidBridge && typeof window.AndroidBridge.pickCardImage === "function") {
    window.AndroidBridge.pickCardImage();
  } else {
    const fileInput = document.getElementById("inputScanCardFile");
    if (fileInput) {
      fileInput.click();
    }
  }
}
window.triggerCardPhotoScan = triggerCardPhotoScan;

async function handleCardFileInputChange(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const indicator = document.getElementById("scanProcessingIndicator");
  const indicatorText = document.getElementById("scanProcessingText");
  if (indicator) {
    indicator.style.display = "flex";
    if (indicatorText) indicatorText.textContent = "Fotoğraf taranıyor, bilgiler ayrıştırılıyor...";
  }

  try {
    const base64Data = await fileToBase64(file);

    // 1. pywebview js_api varsa doğrudan dene
    if (window.pywebview && window.pywebview.api && typeof window.pywebview.api.ocr_image === "function") {
      const res = await window.pywebview.api.ocr_image(base64Data);
      if (res && res.success) {
        window.onBusinessCardScanned(res);
        return;
      }
    }

    // 2. Yerel HTTP OCR servisini (/api/ocr) dene
    try {
      const resp = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64Data })
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json && json.success) {
          window.onBusinessCardScanned(json);
          return;
        }
      }
    } catch (httpErr) {
      console.warn("Yerel OCR endpoint çağrılamadı:", httpErr);
    }

    showToast("Fotoğraftan metin okunamadı veya OCR servisine ulaşılamadı", "error");
  } catch (err) {
    console.error("Görsel işleme hatası:", err);
    showToast("Görsel işleme hatası: " + err.message, "error");
  } finally {
    if (indicator) indicator.style.display = "none";
    e.target.value = "";
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
    reader.readAsDataURL(file);
  });
}

function normalizeTr(str) {
  if (!str) return "";
  return String(str)
    .toLocaleLowerCase("tr")
    .replace(/i̇/g, "i")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .trim();
}

function formatTitleCaseTr(str) {
  if (!str) return "";
  const keepUpper = [
    "A.Ş.", "A.S.", "LTD.", "ŞTİ.", "STI.",
    "LTD", "ŞTİ", "STI", "A.Ş", "A.S", "KDV", "TC", "T.C."
  ];
  return str.split(/\s+/).map(word => {
    const cleanUpper = word.toLocaleUpperCase("tr");
    if (keepUpper.includes(cleanUpper) || /^\d+[-/]\d+/.test(word)) {
      return word.toLocaleUpperCase("tr");
    }
    if (/^no['’]?lu$/i.test(word)) {
      return "No'lu";
    }
    const lower = word.toLocaleLowerCase("tr");
    return lower.charAt(0).toLocaleUpperCase("tr") + lower.slice(1);
  }).join(" ");
}

function parseBusinessCardText(rawLines, fullText) {
  const result = {
    name: "",
    contact: "",
    title: "",
    phone: "",
    email: "",
    province: "",
    district: "",
    address: "",
    sector: ""
  };

  if ((!rawLines || rawLines.length === 0) && !fullText) return result;

  const lines = (rawLines && rawLines.length > 0)
    ? rawLines.map(l => l.trim()).filter(l => l.length > 0)
    : (fullText || "").split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

  if (lines.length === 0) return result;

  const phoneRegex = /(?:(?:\+?90\s*)|0)?\s*[1-9]\d{2}[\s.-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}/;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

  const companyKeywords = [
    "lihkab", "lisansli", "burosu", "ofisi", "muhendislik", "musavirlik",
    "harita kadastro", "kadastro", "harita", "jeodezi", "fotogrametri", "geomatik",
    "insaat", "mimarlik", "enerji", "sanayi", "ticaret", "ltd", "sti", "a.s", "as",
    "sirketi", "holding", "grup", "group", "belediye", "belediyesi", "mudurlugu", "bakanligi", "dairesi"
  ];

  const titleKeywords = [
    "lisansli harita kadastro muhendisi", "harita kadastro muhendisi", "kadastro muhendisi",
    "harita muhendisi", "harita muh", "geomatik muhendisi", "geomatik muh",
    "jeodezi ve fotogrametri", "jeodezi muhendisi",
    "insaat muhendisi", "insaat muh", "cevre muhendisi", "ziraat muhendisi", "orman muhendisi",
    "maden muhendisi", "elektrik muhendisi", "makine muhendisi",
    "muhendis", "muhendisi", "muh.",
    "harita teknikeri", "tekniker", "teknisyen", "topograf",
    "mimar", "ic mimar", "peyzaj mimari", "sehir plancisi", "sehir ve bolge plancisi",
    "genel mudur", "sirket muduru", "bolge muduru", "mudur", "muduru", "mudur yardimcisi",
    "genel koordinator", "koordinator", "santiye sefi", "proje muduru", "proje yoneticisi",
    "yonetici", "kurucu", "ortak", "sahibi", "buro sahibi", "yetkili", "uzman", "danisman",
    "yonetim kurulu", "baskan", "baskani"
  ];

  const addressKeywords = [
    "mah.", "mahallesi", "cad.", "caddesi", "sok.", "sokağı", "sokak", "sk.",
    "bulv.", "bulvarı", "bulvar", "no:", "no :", "kat:", "kat :", "k:", "daire:", "d:",
    "blok", "apt.", "apartmanı", "plaza", "iş merkezi", "is merkezi", "sitesi", "mevkii", "pk:"
  ];

  // 1. Telefon Tespiti
  for (let l of lines) {
    const match = l.match(phoneRegex);
    if (match) {
      let clean = match[0].replace(/\D/g, "");
      if (clean.length === 10) clean = "0" + clean;
      if (clean.startsWith("90") && clean.length === 12) clean = "0" + clean.slice(2);
      if (clean.length === 11) {
        result.phone = `${clean.slice(0, 4)} ${clean.slice(4, 7)} ${clean.slice(7, 9)} ${clean.slice(9, 11)}`;
      } else {
        result.phone = match[0].trim();
      }
      break;
    }
  }

  // 2. E-posta Tespiti
  for (let l of lines) {
    const match = l.match(emailRegex);
    if (match) {
      result.email = match[0].trim();
      break;
    }
  }

  // 3. İl ve İlçe Tespiti
  const combinedAllText = (fullText || "") + " " + lines.join(" ");
  const normCombined = normalizeTr(combinedAllText);
  if (typeof TURKEY_LOCATIONS !== "undefined") {
    const provKeys = Object.keys(TURKEY_LOCATIONS);
    for (let p of provKeys) {
      const pNorm = normalizeTr(p);
      if (normCombined.includes(pNorm)) {
        result.province = p;
        const districts = TURKEY_LOCATIONS[p] || [];
        for (let d of districts) {
          const dNorm = normalizeTr(d);
          if (normCombined.includes(dNorm)) {
            result.district = d;
            break;
          }
        }
        break;
      }
    }
    if (!result.province) {
      for (let p of provKeys) {
        const districts = TURKEY_LOCATIONS[p] || [];
        for (let d of districts) {
          const dNorm = normalizeTr(d);
          if (normCombined.includes(dNorm)) {
            result.province = p;
            result.district = d;
            break;
          }
        }
        if (result.province) break;
      }
    }
  }

  // 4. Kategori Varsayılanı
  result.sector = (typeof SECTORS !== "undefined" && SECTORS[0]) ? SECTORS[0] : "Genel";

  // 5. Açık Adres Tespiti
  const addressLines = [];
  lines.forEach(line => {
    const norm = normalizeTr(line);
    const hasAddrKw = addressKeywords.some(kw => norm.includes(normalizeTr(kw)));
    if (hasAddrKw) {
      let cleanLine = line.replace(emailRegex, "").trim();
      if (cleanLine) addressLines.push(cleanLine);
    }
  });
  if (addressLines.length > 0) {
    result.address = addressLines.join(" ");
  }

  // 6. Yetkili Kişi Tespiti (Contact Person)
  let contactIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const norm = normalizeTr(raw);

    if (phoneRegex.test(raw) || emailRegex.test(raw) || norm.includes("www.") || norm.includes("http")) continue;
    if (addressKeywords.some(kw => norm.includes(normalizeTr(kw)))) continue;
    if (norm.includes("ltd") || norm.includes("sti") || norm.includes("a.s") || norm.includes("sirketi") || norm.includes("belediye") || norm.includes("mudurlugu") || norm.includes("bakanligi") || norm.includes("burosu")) continue;
    if (/^\d+/.test(raw.trim())) continue;

    const isExactTitle = titleKeywords.some(tk => norm === tk || (norm.includes("muhendis") && (norm.includes("harita") || norm.includes("insaat") || norm.includes("geomatik") || norm.includes("kadastro"))));
    if (isExactTitle) continue;

    const words = raw.trim().split(/\s+/);
    if (words.length >= 2 && words.length <= 4) {
      const isAlpha = words.every(w => /^[a-zA-ZçğıöşüÇĞİÖŞÜ.]+$/.test(w));
      const allCapitalized = words.every(w => /^[A-ZÇĞİÖŞÜ]/.test(w));
      if (isAlpha && allCapitalized) {
        result.contact = formatTitleCaseTr(raw);
        contactIdx = i;
        break;
      }
    }
  }

  // 7. Ünvan Tespiti (Title)
  // KURAL A: Kişi adının doğrudan bir altındaki satır kartvizitlerde ünvandır
  if (contactIdx !== -1 && contactIdx + 1 < lines.length) {
    const candidate = lines[contactIdx + 1].trim();
    const candNorm = normalizeTr(candidate);
    const isDisqualified =
      phoneRegex.test(candidate) ||
      emailRegex.test(candidate) ||
      addressKeywords.some(kw => candNorm.includes(normalizeTr(kw))) ||
      candNorm.includes("ltd") || candNorm.includes("sti") || candNorm.includes("a.s") ||
      candNorm.includes("www.") || candNorm.includes("http");

    if (!isDisqualified && candidate.length > 2 && candidate.length < 60) {
      result.title = formatTitleCaseTr(candidate);
    }
  }

  // KURAL B: Eğer alt satırdan bulunamadıysa anahtar kelimeler ile tara
  if (!result.title) {
    for (let i = 0; i < lines.length; i++) {
      if (i === contactIdx) continue;
      const raw = lines[i];
      const norm = normalizeTr(raw);
      if (phoneRegex.test(raw) || emailRegex.test(raw)) continue;
      if (addressKeywords.some(kw => norm.includes(normalizeTr(kw)))) continue;
      if (norm.includes("ltd") || norm.includes("sti") || norm.includes("a.s") || norm.includes("sirketi")) continue;

      for (let t of titleKeywords) {
        if (norm.includes(t)) {
          result.title = formatTitleCaseTr(raw);
          break;
        }
      }
      if (result.title) break;
    }
  }

  // 8. Firma / Kurum Adı Tespiti (Multi-line Birleştirme)
  const companyLines = [];
  const limitIdx = contactIdx !== -1 ? contactIdx : lines.length;

  for (let i = 0; i < limitIdx; i++) {
    const raw = lines[i];
    const norm = normalizeTr(raw);

    if (phoneRegex.test(raw) || emailRegex.test(raw)) continue;
    if (addressKeywords.some(kw => norm.includes(normalizeTr(kw)))) continue;
    if (raw === result.contact || raw === result.title) continue;

    const isCompanyLine = companyKeywords.some(kw => norm.includes(kw)) ||
      norm.includes("no'lu") || norm.includes("nolu") || norm.includes("lisansli") ||
      /^\d+[-/]\d+/.test(raw) ||
      (i === 0 && raw.length >= 3 && raw.length <= 40);

    if (isCompanyLine) {
      companyLines.push(raw);
    }
  }

  if (companyLines.length > 0) {
    if (companyLines.length >= 2 && companyLines[0].length <= 8 && !/[-:]$/.test(companyLines[0])) {
      result.name = companyLines[0].toLocaleUpperCase("tr") + " - " + formatTitleCaseTr(companyLines.slice(1).join(" "));
    } else {
      result.name = formatTitleCaseTr(companyLines.join(" "));
    }
  } else {
    for (let l of lines) {
      const norm = normalizeTr(l);
      if (l === result.contact || l === result.title) continue;
      if (phoneRegex.test(l) || emailRegex.test(l)) continue;
      if (addressKeywords.some(kw => norm.includes(normalizeTr(kw)))) continue;
      if (companyKeywords.some(kw => norm.includes(kw))) {
        result.name = formatTitleCaseTr(l);
        break;
      }
    }
    if (!result.name && lines.length > 0) {
      for (let l of lines) {
        if (l !== result.contact && l !== result.title && !phoneRegex.test(l) && !emailRegex.test(l)) {
          result.name = formatTitleCaseTr(l);
          break;
        }
      }
    }
  }

  return result;
}

window.onBusinessCardScanned = function (rawJson) {
  try {
    let data;
    if (typeof rawJson === "string") {
      data = JSON.parse(rawJson);
    } else {
      data = rawJson;
    }
    const lines = data.lines || [];
    const parsed = parseBusinessCardText(lines, data.fullText || "");

    openRecordModal();

    if (parsed.name) document.getElementById("recName").value = parsed.name;
    if (parsed.contact) document.getElementById("recContact").value = parsed.contact;
    if (parsed.title) document.getElementById("recTitle").value = parsed.title;
    if (parsed.phone) document.getElementById("recPhone").value = parsed.phone;
    if (parsed.address) document.getElementById("recAddress").value = parsed.address;

    if (parsed.sector) {
      const recSec = document.getElementById("recSector");
      if (recSec) recSec.value = parsed.sector;
    }

    if (parsed.province) {
      const recProv = document.getElementById("recProvince");
      const recDist = document.getElementById("recDistrict");
      recProv.value = parsed.province;
      updateDistrictSelect(recProv, recDist, parsed.district || "");
      if (parsed.district) {
        recDist.value = parsed.district;
      }
    }

    if (parsed.email) {
      const recNotes = document.getElementById("recNotes");
      if (recNotes) {
        if (!recNotes.value) {
          recNotes.value = `E-posta: ${parsed.email}`;
        } else if (!recNotes.value.includes(parsed.email)) {
          recNotes.value += `\nE-posta: ${parsed.email}`;
        }
      }
    }

    if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === "function") {
      window.AndroidBridge.vibrate(50);
    }

    showToast("Kartvizit başarıyla tarandı ve aktarıldı!", "success");
  } catch (err) {
    showToast("Kartvizit ayrıştırılırken hata: " + err.message, "error");
  }
};

/* ==========================================================
   FIREBASE MULTI-USER & AUTHENTICATION CONTROLLER (v2.0.0)
   ========================================================== */

function initFirebaseAuth() {
  if (!window.FirebaseService || !window.FirebaseService.isReady) {
    const notifyNotConfigured = () => {
      toggleMobileMenu(false);
      showToast("Firebase bağlantısı yapılandırılmadı. Uygulama Yerel Modda çalışıyor. Bulut kurulumu için README.md dosyasına bakın.", "info");
    };
    document.getElementById("btnOpenAuthModal")?.addEventListener("click", notifyNotConfigured);
    document.getElementById("btnMobileAuthAction")?.addEventListener("click", notifyNotConfigured);
    return;
  }

  const authModal = document.getElementById("authModal");
  const userProfileModal = document.getElementById("userProfileModal");
  const btnOpenAuth = document.getElementById("btnOpenAuthModal");
  const btnMobileAuth = document.getElementById("btnMobileAuthAction");

  const tabLogin = document.getElementById("tabAuthLogin");
  const tabRegister = document.getElementById("tabAuthRegister");
  const formLogin = document.getElementById("authLoginForm");
  const formRegister = document.getElementById("authRegisterForm");
  const btnForgot = document.getElementById("btnForgotPass");
  const btnLogout = document.getElementById("btnLogoutUser");
  const btnMigrate = document.getElementById("btnMigrateLocalData");

  const adminRepSelect = document.getElementById("adminRepSelect");
  const mobileRepSelect = document.getElementById("mobileRepSelect");

  const handleAuthButtonClick = () => {
    if (window.FirebaseService.currentUser) {
      openUserProfileModal();
    } else {
      authModal.classList.add("active");
    }
  };

  btnOpenAuth?.addEventListener("click", handleAuthButtonClick);
  btnMobileAuth?.addEventListener("click", () => {
    toggleMobileMenu(false);
    handleAuthButtonClick();
  });

  tabLogin?.addEventListener("click", () => {
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
    formLogin.style.display = "block";
    formRegister.style.display = "none";
  });

  tabRegister?.addEventListener("click", () => {
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
    formRegister.style.display = "block";
    formLogin.style.display = "none";
  });

  formLogin?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("authLoginEmail").value.trim();
    const pass = document.getElementById("authLoginPass").value;
    const submitBtn = document.getElementById("btnSubmitLogin");

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Giriş Yapılıyor...`;

    try {
      await window.FirebaseService.login(email, pass);
      authModal.classList.remove("active");
      showToast("Giriş başarılı! Bulut verileri eşitleniyor...", "success");
    } catch (err) {
      console.error(err);
      let msg = "Giriş başarısız: ";
      if (err.code === "auth/invalid-credential" || err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        msg += "E-posta adresi veya şifre hatalı!";
      } else {
        msg += err.message;
      }
      showToast(msg, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="ph ph-sign-in"></i> Giriş Yap`;
    }
  });

  formRegister?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("authRegName").value.trim();
    const email = document.getElementById("authRegEmail").value.trim();
    const pass = document.getElementById("authRegPass").value;
    const submitBtn = document.getElementById("btnSubmitRegister");

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Kayıt Yapılıyor...`;

    try {
      await window.FirebaseService.register(name, email, pass);
      authModal.classList.remove("active");
      showToast(`Hoş geldiniz ${name}! Hesabınız oluşturuldu.`, "success");
    } catch (err) {
      console.error(err);
      let msg = "Kayıt başarısız: ";
      if (err.code === "auth/email-already-in-use") {
        msg += "Bu e-posta adresi zaten kullanımda!";
      } else if (err.code === "auth/weak-password") {
        msg += "Şifre en az 6 karakter olmalıdır!";
      } else {
        msg += err.message;
      }
      showToast(msg, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i class="ph ph-user-plus"></i> Hesabı Oluştur ve Giriş Yap`;
    }
  });

  btnForgot?.addEventListener("click", async () => {
    const email = document.getElementById("authLoginEmail").value.trim();
    if (!email) {
      showToast("Lütfen önce E-Posta kutucuğuna adresinizi yazın!", "info");
      document.getElementById("authLoginEmail").focus();
      return;
    }
    try {
      await window.FirebaseService.sendPasswordReset(email);
      showToast(`Şifre sıfırlama bağlantısı ${email} adresine gönderildi.`, "success");
    } catch (err) {
      showToast("Şifre sıfırlama hatası: " + err.message, "error");
    }
  });

  btnLogout?.addEventListener("click", async () => {
    if (confirm("Bulut oturumunu kapatıp yerel moda geçmek istediğinize emin misiniz?")) {
      await window.FirebaseService.logout();
      userProfileModal.classList.remove("active");
      showToast("Oturum kapatıldı, yerel moda geçildi", "info");
    }
  });

  btnMigrate?.addEventListener("click", async () => {
    const rawLocal = localStorage.getItem(STORAGE_KEY);
    if (!rawLocal) {
      showToast("Cihazınızda aktarılacak yerel kayıt bulunamadı!", "info");
      return;
    }
    try {
      const parsed = JSON.parse(rawLocal);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        showToast("Cihazınızda aktarılacak yerel kayıt bulunamadı!", "info");
        return;
      }
      if (confirm(`Cihazınızdaki ${parsed.length} adet yerel kayıt bulut hesabınıza aktarılacak. Onaylıyor musunuz?`)) {
        btnMigrate.disabled = true;
        btnMigrate.innerHTML = `<i class="ph ph-spinner ph-spin"></i> Aktarılıyor...`;
        const count = await window.FirebaseService.migrateLocalCompanies(parsed);
        showToast(`${count} adet yerel kayıt buluta aktarıldı!`, "success");
        userProfileModal.classList.remove("active");
      }
    } catch (err) {
      showToast("Aktarım hatası: " + err.message, "error");
    } finally {
      btnMigrate.disabled = false;
      btnMigrate.innerHTML = `<i class="ph ph-cloud-arrow-up"></i> Cihazdaki Yerel Kayıtları Bu Hesaba Aktar`;
    }
  });

  const handleRepFilterChange = (val) => {
    window.FirebaseService.selectedRepFilter = val;
    if (adminRepSelect) adminRepSelect.value = val;
    if (mobileRepSelect) mobileRepSelect.value = val;
    window.FirebaseService.subscribeCompanies((cloudList) => {
      state.companies = cloudList;
      renderGrid();
      updateAllFrequentModelChips();
    });
  };

  adminRepSelect?.addEventListener("change", (e) => handleRepFilterChange(e.target.value));
  mobileRepSelect?.addEventListener("change", (e) => handleRepFilterChange(e.target.value));

  window.FirebaseService.auth.onAuthStateChanged(async (user) => {
    if (user) {
      window.FirebaseService.currentUser = user;
      await window.FirebaseService.fetchUserProfile(user.uid);
      updateAuthUI(true);

      window.FirebaseService.subscribeCompanies((cloudList) => {
        state.companies = cloudList;
        renderGrid();
        updateAllFrequentModelChips();
      }, (err) => {
        showToast("Bulut bağlantı uyarısı: " + err.message, "info");
      });
    } else {
      window.FirebaseService.currentUser = null;
      window.FirebaseService.userProfile = null;
      updateAuthUI(false);
      loadLocalData();
      renderGrid();
      updateAllFrequentModelChips();
    }
  });
}

function updateAuthUI(isLoggedIn) {
  const btnAuth = document.getElementById("btnOpenAuthModal");
  const authIcon = document.getElementById("authStatusIcon");
  const authLabel = document.getElementById("authStatusLabel");
  const adminFilterWrap = document.getElementById("adminRepFilterWrap");
  const mobileRepWrap = document.getElementById("mobileRepFilterWrap");

  const mobileUserName = document.getElementById("mobileUserNameDisplay");
  const mobileUserRole = document.getElementById("mobileUserRoleDisplay");
  const mobileAuthBtn = document.getElementById("btnMobileAuthAction");
  const mobileAvatar = document.getElementById("mobileUserAvatar");
  const statusBarText = document.getElementById("barStorageStatus");

  if (isLoggedIn && window.FirebaseService.currentUser) {
    const isAdmin = window.FirebaseService.isAdmin();
    const name = window.FirebaseService.getUserDisplayName();

    if (btnAuth) {
      btnAuth.className = "btn-toolbar btn-auth-pill " + (isAdmin ? "logged-in-admin" : "logged-in");
      if (authIcon) authIcon.className = isAdmin ? "ph ph-crown" : "ph ph-user-check";
      if (authLabel) authLabel.textContent = isAdmin ? `👑 ${name.split(" ")[0]}` : `👤 ${name.split(" ")[0]}`;
    }

    if (mobileUserName) mobileUserName.textContent = name;
    if (mobileUserRole) mobileUserRole.textContent = isAdmin ? "👑 Yönetici" : "👤 Satış Temsilcisi";
    if (mobileAuthBtn) {
      mobileAuthBtn.textContent = "Hesap";
      mobileAuthBtn.className = "btn-toolbar";
    }
    if (mobileAvatar) mobileAvatar.innerHTML = isAdmin ? `<i class="ph ph-crown" style="color:#f59e0b;"></i>` : (name.charAt(0).toUpperCase() || "T");

    if (statusBarText) statusBarText.textContent = isAdmin ? "Bulut: Yönetici" : "Bulut: Çevrimiçi";

    if (isAdmin) {
      if (adminFilterWrap) adminFilterWrap.style.display = "flex";
      if (mobileRepWrap) mobileRepWrap.style.display = "block";
      populateTeamFilterSelects();
    } else {
      if (adminFilterWrap) adminFilterWrap.style.display = "none";
      if (mobileRepWrap) mobileRepWrap.style.display = "none";
    }
  } else {
    if (btnAuth) {
      btnAuth.className = "btn-toolbar btn-auth-pill";
      if (authIcon) authIcon.className = "ph ph-cloud";
      if (authLabel) authLabel.textContent = "Bulut Girişi";
    }

    if (mobileUserName) mobileUserName.textContent = "Yerel Mod";
    if (mobileUserRole) mobileUserRole.textContent = "Cihaz Hafızası";
    if (mobileAuthBtn) {
      mobileAuthBtn.textContent = "Giriş";
      mobileAuthBtn.className = "btn-toolbar btn-primary";
    }
    if (mobileAvatar) mobileAvatar.innerHTML = `<i class="ph ph-user"></i>`;

    if (adminFilterWrap) adminFilterWrap.style.display = "none";
    if (mobileRepWrap) mobileRepWrap.style.display = "none";
    if (statusBarText) statusBarText.textContent = "Yerel Mod";
  }
}

async function populateTeamFilterSelects() {
  const adminRepSelect = document.getElementById("adminRepSelect");
  const mobileRepSelect = document.getElementById("mobileRepSelect");
  if (!adminRepSelect && !mobileRepSelect) return;

  const members = await window.FirebaseService.loadTeamMembers();
  let html = `<option value="all">👥 Tüm Ekip (Tümü)</option>`;
  members.forEach(m => {
    html += `<option value="${escapeAttr(m.uid)}">👤 ${escapeHTML(m.name || m.email)}</option>`;
  });

  if (adminRepSelect) {
    adminRepSelect.innerHTML = html;
    adminRepSelect.value = window.FirebaseService.selectedRepFilter;
  }
  if (mobileRepSelect) {
    mobileRepSelect.innerHTML = html;
    mobileRepSelect.value = window.FirebaseService.selectedRepFilter;
  }
}

function openUserProfileModal() {
  const modal = document.getElementById("userProfileModal");
  if (!modal || !window.FirebaseService.currentUser) return;

  const isAdmin = window.FirebaseService.isAdmin();
  const name = window.FirebaseService.getUserDisplayName();
  const email = window.FirebaseService.currentUser.email || "";

  document.getElementById("userProfileName").textContent = name;
  document.getElementById("userProfileEmail").textContent = email;
  document.getElementById("userProfileAvatar").textContent = name.charAt(0).toUpperCase() || "U";
  document.getElementById("userProfileAvatar").style.background = isAdmin ? "#f59e0b" : "#0284c7";

  document.getElementById("userProfileRoleBadge").innerHTML = isAdmin
    ? `<span class="role-badge-admin"><i class="ph ph-crown"></i> Sistem Yöneticisi</span>`
    : `<span class="role-badge-rep"><i class="ph ph-user"></i> Saha Satış Temsilcisi</span>`;

  document.getElementById("userProfileRecordCount").textContent = `${state.companies.length} Müşteri Kaydı`;

  modal.classList.add("active");
}

