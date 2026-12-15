/* ===================================================
   DayZen - Custom background (vanilla JS, no modules)
   Lets the user pick a preset, upload an image, or paste an
   image URL. The choice is saved in localStorage under
   `dayzen_background` and restored on every page.
   =================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "dayzen_background";
  var MAX_FILE_BYTES = 2 * 1024 * 1024; // keep the base64 copy inside localStorage's ~5MB budget
  var DEFAULT_DIM = 20;
  var PRESETS = [
    { name: "Emerald", value: "linear-gradient(135deg, #d1fae5 0%, #34d399 50%, #059669 100%)" },
    { name: "Sunset", value: "linear-gradient(135deg, #fde68a 0%, #fb923c 55%, #be123c 100%)" },
    { name: "Ocean", value: "linear-gradient(135deg, #bae6fd 0%, #3b82f6 55%, #1e3a8a 100%)" },
    { name: "Midnight", value: "linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #0f172a 100%)" }
  ];

  var config = null;
  var ui = null;

  // ---------- storage ----------
  function readConfig() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var cfg = JSON.parse(raw);
      if (!cfg || typeof cfg.background !== "string" || !cfg.background) return null;
      var dim = Number(cfg.dim);
      if (!isFinite(dim)) dim = DEFAULT_DIM;
      return { background: cfg.background, dim: clampDim(dim) };
    } catch (e) {
      return null;
    }
  }

  function writeConfig(cfg) {
    try {
      if (!cfg) window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clampDim(dim) {
    return Math.min(80, Math.max(0, Number(dim) || 0));
  }

  // ---------- applying ----------
  function apply() {
    var body = document.body;
    var root = document.documentElement;
    if (!config || !config.background) {
      body.classList.remove("dayzen-custom-bg");
      root.style.removeProperty("--dayzen-bg-image");
      return;
    }
    var alpha = clampDim(config.dim) / 100;
    root.style.setProperty(
      "--dayzen-bg-image",
      "linear-gradient(rgba(0, 0, 0, " + alpha + "), rgba(0, 0, 0, " + alpha + ")), " + config.background
    );
    body.classList.add("dayzen-custom-bg");
  }

  function setConfig(next) {
    if (!writeConfig(next)) {
      showMsg("Could not save the background (browser storage is full). Try a smaller image or use an image URL.", true);
      return false;
    }
    config = next;
    apply();
    syncUI();
    return true;
  }

  function cssUrl(value) {
    return 'url("' + String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "") + '")';
  }

  // ---------- messages ----------
  function showMsg(text, isError) {
    if (!ui || !ui.msg) return;
    ui.msg.textContent = text || "";
    ui.msg.classList.toggle("is-error", Boolean(isError));
  }

  // ---------- UI ----------
  function buildUI() {
    if (document.querySelector(".dayzen-bg-btn")) return;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dayzen-bg-btn";
    btn.id = "dayzen-bg-btn";
    btn.title = "Customize background";
    btn.setAttribute("aria-label", "Customize background");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-controls", "dayzen-bg-panel");
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="4" width="18" height="16" rx="2"></rect>' +
      '<circle cx="8.5" cy="9.5" r="1.5"></circle>' +
      '<path d="M21 16l-5-5-6 6-2.5-2.5L3 19"></path></svg>';

    var panel = document.createElement("section");
    panel.className = "dayzen-bg-panel";
    panel.id = "dayzen-bg-panel";
    panel.hidden = true;
    panel.setAttribute("aria-label", "Custom background settings");
    panel.innerHTML = [
      '<div class="dayzen-bg-head">',
      '  <span class="dayzen-bg-title">Custom background</span>',
      '  <button type="button" class="dayzen-bg-close" aria-label="Close background settings">&times;</button>',
      '</div>',
      '<p class="dayzen-bg-hint">Pick a preset, upload an image, or paste an image URL. Saved in this browser.</p>',
      '<div class="dayzen-bg-presets" role="group" aria-label="Preset backgrounds"></div>',
      '<label class="dayzen-bg-upload">',
      '  <input type="file" accept="image/*" class="dayzen-bg-file">',
      '  <span>Upload image</span>',
      '</label>',
      '<div class="dayzen-bg-url-row">',
      '  <input type="url" class="dayzen-bg-url" placeholder="https://example.com/bg.jpg" aria-label="Image URL">',
      '  <button type="button" class="dayzen-bg-apply">Apply</button>',
      '</div>',
      '<label class="dayzen-bg-dim-row">Dim',
      '  <input type="range" min="0" max="80" step="5" class="dayzen-bg-dim" aria-label="Background dim">',
      '  <span class="dayzen-bg-dim-value">20%</span>',
      '</label>',
      '<button type="button" class="dayzen-bg-clear">Clear background</button>',
      '<p class="dayzen-bg-msg" role="status"></p>'
    ].join("");

    // preset swatches
    var presetsWrap = panel.querySelector(".dayzen-bg-presets");
    var presetButtons = [];
    PRESETS.forEach(function (preset) {
      var pbtn = document.createElement("button");
      pbtn.type = "button";
      pbtn.className = "dayzen-bg-preset";
      pbtn.title = preset.name;
      pbtn.setAttribute("aria-label", "Use " + preset.name + " preset");
      pbtn.setAttribute("aria-pressed", "false");
      pbtn.style.background = preset.value;
      pbtn.addEventListener("click", function () {
        if (setConfig({ background: preset.value, dim: currentDim() })) showMsg("Preset applied.");
      });
      presetsWrap.appendChild(pbtn);
      presetButtons.push({ el: pbtn, value: preset.value });
    });

    document.body.appendChild(btn);
    document.body.appendChild(panel);

    ui = {
      btn: btn,
      panel: panel,
      file: panel.querySelector(".dayzen-bg-file"),
      url: panel.querySelector(".dayzen-bg-url"),
      applyBtn: panel.querySelector(".dayzen-bg-apply"),
      dim: panel.querySelector(".dayzen-bg-dim"),
      dimValue: panel.querySelector(".dayzen-bg-dim-value"),
      clearBtn: panel.querySelector(".dayzen-bg-clear"),
      msg: panel.querySelector(".dayzen-bg-msg"),
      presetButtons: presetButtons
    };

    function currentDim() {
      return ui.dim ? clampDim(ui.dim.value) : (config ? config.dim : DEFAULT_DIM);
    }

    function openPanel(open) {
      ui.panel.hidden = !open;
      ui.btn.setAttribute("aria-expanded", String(open));
      if (open) syncUI();
    }

    btn.addEventListener("click", function () {
      openPanel(ui.panel.hidden);
    });
    panel.querySelector(".dayzen-bg-close").addEventListener("click", function () {
      openPanel(false);
      btn.focus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !ui.panel.hidden) {
        openPanel(false);
        btn.focus();
      }
    });

    // ---- upload ----
    ui.file.addEventListener("change", function () {
      var file = ui.file.files && ui.file.files[0];
      ui.file.value = "";
      if (!file) return;
      if (!file.type || file.type.indexOf("image/") !== 0) {
        showMsg("Please choose an image file.", true);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        showMsg("Image is too large (max 2 MB). Use a smaller image or paste an image URL.", true);
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        if (setConfig({ background: cssUrl(reader.result), dim: currentDim() })) showMsg("Image applied.");
      };
      reader.onerror = function () {
        showMsg("Could not read that image file.", true);
      };
      reader.readAsDataURL(file);
    });

    // ---- image URL ----
    function applyUrl() {
      var value = ui.url.value.trim();
      if (!value) {
        showMsg("Paste an image URL first.", true);
        return;
      }
      if (setConfig({ background: cssUrl(value), dim: currentDim() })) {
        showMsg("Image URL applied.");
        ui.url.value = "";
      }
    }
    ui.applyBtn.addEventListener("click", applyUrl);
    ui.url.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyUrl();
      }
    });

    // ---- dim ----
    ui.dim.addEventListener("input", function () {
      var dim = clampDim(ui.dim.value);
      ui.dimValue.textContent = dim + "%";
      if (!config) return;
      config = { background: config.background, dim: dim };
      apply();
      if (!writeConfig(config)) showMsg("Could not save the dim setting (storage full).", true);
    });

    // ---- clear ----
    ui.clearBtn.addEventListener("click", function () {
      config = null;
      writeConfig(null);
      apply();
      ui.url.value = "";
      showMsg("Default background restored.");
      syncUI();
    });

    syncUI();
  }

  function syncUI() {
    if (!ui) return;
    var dim = config ? config.dim : DEFAULT_DIM;
    ui.dim.value = String(dim);
    ui.dimValue.textContent = dim + "%";
    ui.dim.disabled = !config;
    ui.presetButtons.forEach(function (item) {
      item.el.setAttribute("aria-pressed", String(Boolean(config && config.background === item.value)));
    });
  }

  // ---------- boot ----------
  function init() {
    config = readConfig();
    apply();
    buildUI();
    syncUI();
  }

  config = readConfig();
  if (document.body) apply();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
