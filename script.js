(function () {
  "use strict";

  var STORAGE_KEY = "battle-board-counters-v1";
  var MAX_VILLAINS = 4;
  var DEFAULT_STATE = {
    player: { hp: 592, block: 234, energy: 6 },
    gold: 1234,
    villains: [{ id: "villain-1", name: "Villain 1", hp: 100, block: 0 }]
  };

  var page = document.body.dataset.page;
  var liveStatus = document.getElementById("live-status");
  var state = loadState();

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clampNumber(value, minimum, maximum, fallback) {
    var number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(maximum, Math.max(minimum, Math.round(number)));
  }

  function normalizeState(saved) {
    var next = clone(DEFAULT_STATE);
    if (!saved || typeof saved !== "object") return next;

    if (saved.player && typeof saved.player === "object") {
      next.player.hp = clampNumber(saved.player.hp, 0, 999, next.player.hp);
      next.player.block = clampNumber(saved.player.block, 0, 999, next.player.block);
      next.player.energy = clampNumber(saved.player.energy, 0, 9, next.player.energy);
    }

    next.gold = clampNumber(saved.gold, 0, 9999, next.gold);

    if (Array.isArray(saved.villains)) {
      next.villains = saved.villains.slice(0, MAX_VILLAINS).map(function (villain, index) {
        var fallbackName = "Villain " + (index + 1);
        return {
          id: typeof villain.id === "string" && villain.id ? villain.id : makeId(),
          name: typeof villain.name === "string" && villain.name.trim()
            ? villain.name.trim().slice(0, 24)
            : fallbackName,
          hp: clampNumber(villain.hp, 0, 999, 100),
          block: clampNumber(villain.block, 0, 999, 0)
        };
      });
    }

    return next;
  }

  function loadState() {
    try {
      return normalizeState(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    } catch (error) {
      return clone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // The counters still work for this visit when storage is unavailable.
    }
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "villain-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatValue(value, digits) {
    return String(value).padStart(digits, "0");
  }

  function placeName(index, digits) {
    var places = ["ones", "tens", "hundreds", "thousands"];
    return places[digits - index - 1] || "number";
  }

  function dataAttributes(options) {
    var attributes = [
      "data-scope=\"" + options.scope + "\"",
      "data-metric=\"" + (options.metric || "") + "\"",
      "data-digits=\"" + options.digits + "\""
    ];
    if (options.id) attributes.push("data-id=\"" + escapeHtml(options.id) + "\"");
    return attributes.join(" ");
  }

  function focusKey(action, options, suffix) {
    return [action, options.scope, options.metric || "value", options.id || "none", suffix || "main"].join(":");
  }

  function statMarkup(options) {
    var formatted = formatValue(options.value, options.digits);
    var wheels = formatted.split("").map(function (digitText, index) {
      var digit = Number(digitText);
      var previous = (digit + 9) % 10;
      var next = (digit + 1) % 10;
      var place = placeName(index, options.digits);
      var common = dataAttributes(options) + " data-place=\"" + index + "\"";
      return [
        "<span class=\"digit-wheel\">",
        "<button class=\"wheel-preview\" type=\"button\" data-counter-action=\"rotate\" data-direction=\"-1\" ",
        common,
        " data-focus-key=\"", focusKey("rotate-up", options, index), "\"",
        " aria-label=\"Rotate ", escapeHtml(options.ariaLabel), " ", place, " digit down\">", previous, "</button>",
        "<span class=\"wheel-current\" aria-hidden=\"true\">", digit, "</span>",
        "<button class=\"wheel-preview\" type=\"button\" data-counter-action=\"rotate\" data-direction=\"1\" ",
        common,
        " data-focus-key=\"", focusKey("rotate-down", options, index), "\"",
        " aria-label=\"Rotate ", escapeHtml(options.ariaLabel), " ", place, " digit up\">", next, "</button>",
        "</span>"
      ].join("");
    }).join("");

    var attributes = dataAttributes(options);
    var atMinimum = options.value <= 0;
    var maximum = Math.pow(10, options.digits) - 1;
    var atMaximum = options.value >= maximum;

    return [
      "<section class=\"stat-panel ", options.className, "\" aria-label=\"", escapeHtml(options.ariaLabel), " counter\">",
      "<h2 class=\"stat-label\">", escapeHtml(options.label), "</h2>",
      "<div class=\"stat-controls\">",
      "<button class=\"counter-adjust\" type=\"button\" data-counter-action=\"adjust\" data-delta=\"-1\" ", attributes,
      " data-focus-key=\"", focusKey("decrease", options), "\" aria-label=\"Decrease ", escapeHtml(options.ariaLabel), "\"",
      atMinimum ? " disabled" : "", ">&minus;</button>",
      "<div class=\"digit-bank\" role=\"spinbutton\" tabindex=\"0\" ", attributes,
      " data-focus-key=\"", focusKey("keyboard", options), "\"",
      " style=\"--digits: ", options.digits, "\" aria-label=\"", escapeHtml(options.ariaLabel),
      ". Current value ", options.value, ". Use up and down arrow keys to adjust.\"",
      " aria-valuemin=\"0\" aria-valuemax=\"", maximum, "\" aria-valuenow=\"", options.value, "\">",
      wheels,
      "</div>",
      "<button class=\"counter-adjust\" type=\"button\" data-counter-action=\"adjust\" data-delta=\"1\" ", attributes,
      " data-focus-key=\"", focusKey("increase", options), "\" aria-label=\"Increase ", escapeHtml(options.ariaLabel), "\"",
      atMaximum ? " disabled" : "", ">+</button>",
      "</div>",
      "</section>"
    ].join("");
  }

  function playerMarkup() {
    return [
      "<div class=\"counter-device player-device\" aria-label=\"Player counter device\">",
      "<div class=\"counter-body\">",
      statMarkup({ scope: "player", metric: "hp", value: state.player.hp, digits: 3, label: "HP", ariaLabel: "Player HP", className: "stat-hp" }),
      statMarkup({ scope: "player", metric: "block", value: state.player.block, digits: 3, label: "Block", ariaLabel: "Player Block", className: "stat-block" }),
      statMarkup({ scope: "player", metric: "energy", value: state.player.energy, digits: 1, label: "Energy", ariaLabel: "Player Energy", className: "stat-energy" }),
      "</div>",
      "</div>"
    ].join("");
  }

  function goldMarkup() {
    return [
      "<div class=\"counter-device gold-device\" aria-label=\"Gold counter device\">",
      "<div class=\"counter-body\">",
      statMarkup({ scope: "gold", metric: "value", value: state.gold, digits: 4, label: "Gold", ariaLabel: "Gold", className: "stat-gold" }),
      "</div>",
      "</div>"
    ].join("");
  }

  function villainMarkup(villain) {
    var hpLabel = villain.name + " HP";
    var blockLabel = villain.name + " Block";
    var inputId = "villain-name-" + villain.id;
    return [
      "<article class=\"villain-card\" data-villain-id=\"", escapeHtml(villain.id), "\">",
      "<div class=\"counter-device villain-device\">",
      "<div class=\"villain-card-header\">",
      "<label class=\"sr-only\" for=\"", escapeHtml(inputId), "\">Villain name</label>",
      "<input class=\"villain-name\" id=\"", escapeHtml(inputId), "\" data-villain-name data-id=\"", escapeHtml(villain.id),
      "\" maxlength=\"24\" value=\"", escapeHtml(villain.name), "\" autocomplete=\"off\">",
      "<button class=\"remove-villain\" type=\"button\" data-page-action=\"remove-villain\" data-id=\"", escapeHtml(villain.id),
      "\" aria-label=\"Remove ", escapeHtml(villain.name), "\">&times;</button>",
      "</div>",
      "<div class=\"counter-body\">",
      statMarkup({ scope: "villain", metric: "hp", id: villain.id, value: villain.hp, digits: 3, label: "HP", ariaLabel: hpLabel, className: "stat-hp" }),
      statMarkup({ scope: "villain", metric: "block", id: villain.id, value: villain.block, digits: 3, label: "Block", ariaLabel: blockLabel, className: "stat-block" }),
      "</div>",
      "</div>",
      "</article>"
    ].join("");
  }

  function renderPage() {
    if (page === "player") {
      var playerRoot = document.getElementById("player-counter");
      if (playerRoot) playerRoot.innerHTML = playerMarkup();
    }

    if (page === "gold") {
      var goldRoot = document.getElementById("gold-counter");
      if (goldRoot) goldRoot.innerHTML = goldMarkup();
    }

    if (page === "villain") {
      var villainRoot = document.getElementById("villain-list");
      var count = document.getElementById("villain-count");
      var addButton = document.getElementById("add-villain");
      if (villainRoot) {
        villainRoot.innerHTML = state.villains.length
          ? state.villains.map(villainMarkup).join("")
          : "<div class=\"empty-villains\"><p>No villains deployed. Add one when the encounter begins.</p></div>";
      }
      if (count) count.textContent = state.villains.length + " / " + MAX_VILLAINS + " deployed";
      if (addButton) {
        addButton.disabled = state.villains.length >= MAX_VILLAINS;
        addButton.textContent = state.villains.length >= MAX_VILLAINS ? "Party full" : "Add villain";
      }
    }
  }

  function getVillain(id) {
    return state.villains.find(function (villain) { return villain.id === id; });
  }

  function readCounter(element) {
    if (element.dataset.scope === "player") return state.player[element.dataset.metric];
    if (element.dataset.scope === "gold") return state.gold;
    if (element.dataset.scope === "villain") {
      var villain = getVillain(element.dataset.id);
      return villain ? villain[element.dataset.metric] : 0;
    }
    return 0;
  }

  function writeCounter(element, value) {
    if (element.dataset.scope === "player") state.player[element.dataset.metric] = value;
    if (element.dataset.scope === "gold") state.gold = value;
    if (element.dataset.scope === "villain") {
      var villain = getVillain(element.dataset.id);
      if (villain) villain[element.dataset.metric] = value;
    }
  }

  function counterLabel(element) {
    if (element.dataset.scope === "player") {
      var labels = { hp: "Player HP", block: "Player Block", energy: "Player Energy" };
      return labels[element.dataset.metric] || "Player counter";
    }
    if (element.dataset.scope === "gold") return "Gold";
    if (element.dataset.scope === "villain") {
      var villain = getVillain(element.dataset.id);
      var metricLabel = element.dataset.metric === "block" ? "Block" : "HP";
      return (villain ? villain.name : "Villain") + " " + metricLabel;
    }
    return "Counter";
  }

  function setCounter(element, nextValue, focus) {
    var digits = Number(element.dataset.digits);
    var maximum = Math.pow(10, digits) - 1;
    var value = clampNumber(nextValue, 0, maximum, 0);
    writeCounter(element, value);
    saveState();
    renderPage();
    restoreFocus(focus);
    announce(counterLabel(element) + " is now " + value + ".");
  }

  function rotateDigit(element) {
    var digits = Number(element.dataset.digits);
    var formatted = formatValue(readCounter(element), digits).split("");
    var place = Number(element.dataset.place);
    var direction = Number(element.dataset.direction);
    formatted[place] = String((Number(formatted[place]) + direction + 10) % 10);
    setCounter(element, Number(formatted.join("")), element.dataset.focusKey);
  }

  function restoreFocus(key) {
    if (!key) return;
    window.requestAnimationFrame(function () {
      var elements = document.querySelectorAll("[data-focus-key]");
      Array.prototype.some.call(elements, function (element) {
        if (element.dataset.focusKey === key) {
          element.focus();
          return true;
        }
        return false;
      });
    });
  }

  function announce(message) {
    if (!liveStatus) return;
    liveStatus.textContent = "";
    window.requestAnimationFrame(function () {
      liveStatus.textContent = message;
    });
  }

  function nextVillainName() {
    var used = state.villains.map(function (villain) { return villain.name.toLowerCase(); });
    for (var number = 1; number <= MAX_VILLAINS; number += 1) {
      if (used.indexOf(("Villain " + number).toLowerCase()) === -1) return "Villain " + number;
    }
    return "New Villain";
  }

  function addVillain() {
    if (state.villains.length >= MAX_VILLAINS) return;
    var villain = { id: makeId(), name: nextVillainName(), hp: 100, block: 0 };
    state.villains.push(villain);
    saveState();
    renderPage();
    announce(villain.name + " added. " + state.villains.length + " of " + MAX_VILLAINS + " deployed.");
    window.requestAnimationFrame(function () {
      var card = document.querySelector("[data-villain-id=\"" + villain.id + "\"]");
      if (!card) return;
      card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "end" });
      var input = card.querySelector(".villain-name");
      if (input) {
        input.focus();
        input.select();
      }
    });
  }

  function handlePageAction(button) {
    var action = button.dataset.pageAction;

    if (action === "add-villain") addVillain();

    if (action === "remove-villain") {
      var villain = getVillain(button.dataset.id);
      if (!villain) return;
      if (!window.confirm("Remove " + villain.name + " and its counter values?")) return;
      state.villains = state.villains.filter(function (item) { return item.id !== villain.id; });
      saveState();
      renderPage();
      announce(villain.name + " removed.");
    }

    if (action === "reset-player") {
      if (!window.confirm("Reset HP, Block, and Energy to their starting values?")) return;
      state.player = clone(DEFAULT_STATE.player);
      saveState();
      renderPage();
      announce("Player counters reset.");
    }

    if (action === "reset-gold") {
      if (!window.confirm("Reset gold to its starting value?")) return;
      state.gold = DEFAULT_STATE.gold;
      saveState();
      renderPage();
      announce("Gold reset.");
    }

    if (action === "reset-villains") {
      if (!window.confirm("Remove the current villains and restore the starting villain?")) return;
      state.villains = clone(DEFAULT_STATE.villains);
      saveState();
      renderPage();
      announce("Villain counters reset.");
    }
  }

  document.addEventListener("click", function (event) {
    var counterButton = event.target.closest("[data-counter-action]");
    if (counterButton) {
      if (counterButton.dataset.counterAction === "adjust") {
        setCounter(
          counterButton,
          readCounter(counterButton) + Number(counterButton.dataset.delta),
          counterButton.dataset.focusKey
        );
      }
      if (counterButton.dataset.counterAction === "rotate") rotateDigit(counterButton);
      return;
    }

    var pageButton = event.target.closest("[data-page-action]");
    if (pageButton) handlePageAction(pageButton);
  });

  document.addEventListener("keydown", function (event) {
    var counter = event.target.closest(".digit-bank");
    if (!counter) return;
    var nextValue;
    if (event.key === "ArrowUp") nextValue = readCounter(counter) + 1;
    if (event.key === "ArrowDown") nextValue = readCounter(counter) - 1;
    if (event.key === "Home") nextValue = 0;
    if (event.key === "End") nextValue = Math.pow(10, Number(counter.dataset.digits)) - 1;
    if (typeof nextValue === "number") {
      event.preventDefault();
      setCounter(counter, nextValue, counter.dataset.focusKey);
    }
  });

  document.addEventListener("input", function (event) {
    if (!event.target.matches("[data-villain-name]")) return;
    var villain = getVillain(event.target.dataset.id);
    if (!villain) return;
    villain.name = event.target.value.slice(0, 24);
    saveState();
  });

  document.addEventListener("change", function (event) {
    if (!event.target.matches("[data-villain-name]")) return;
    var villain = getVillain(event.target.dataset.id);
    if (!villain) return;
    if (!event.target.value.trim()) {
      villain.name = "Unnamed Villain";
      event.target.value = villain.name;
      saveState();
    }
    announce("Villain renamed to " + villain.name + ".");
  });

  renderPage();
}());
