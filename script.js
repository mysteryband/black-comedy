(() => {
  "use strict";

  let accessTimer = null;

  const router = document.querySelector("[data-router]");
  const player = document.querySelector("[data-audio-player]");
  const networkTitle = document.querySelector("[data-network-title]");
  const networkSubtitle = document.querySelector("[data-network-subtitle]");
  const networkStatus = document.querySelector("[data-network-status]");
  const networkChannel = document.querySelector("[data-network-channel]");
  const siteType = document.body.dataset.site || "band";

  // Edit these mappings when a member becomes associated with a different city record.
  const memberLocationLinks = {
    "ENT-01/C": { id: "TR-19/X", name: "BLACK MARKET" },
    "ENT-02/O": { id: "AC-01/W", name: "WHITE ACADEMY" },
    "ENT-03/G": { id: "AC-02/G", name: "GREY ACADEMY" },
    "ENT-04/D": { id: "AC-05/GL", name: "VESPER ACADEMY" },
  };

  const memberNames = { "ENT-01/C": "BLACK CAT", "ENT-02/O": "SUGAR", "ENT-03/G": "GHOST", "ENT-04/D": "SEREN" };
  const locationMemberLinks = Object.fromEntries(
    Object.entries(memberLocationLinks).map(([memberId, location]) => [
      location.id,
      {
        id: memberId,
        name: memberNames[memberId] || "MEMBER RECORD",
      },
    ]),
  );
  Object.assign(locationMemberLinks, {
    "DT-04/S": { id: "ENT-02/O", name: "SUGAR" },
    "ST-12/M": { id: "ENT-01/C", name: "BLACK CAT" },
  });

  const setText = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = value;
  };

  function parseRoute() {
    if (siteType === "city" || siteType === "archive") {
      return { route: siteType, params: new URLSearchParams(window.location.search) };
    }
    const rawHash = window.location.hash.slice(1) || "band";
    const [rawRoute, rawQuery = ""] = rawHash.split("?");
    const aliases = { home: "band", album: "music", "aether-city": "city" };
    const route = aliases[rawRoute] || rawRoute;
    const allowed = new Set(["band", "music", "live"]);
    return {
      route: allowed.has(route) ? route : "band",
      params: new URLSearchParams(rawQuery),
    };
  }

  function setNetworkIdentity(route) {
    const isCity = route === "city";
    const isArchive = route === "archive";
    if (networkTitle) networkTitle.textContent = isCity ? "AETHER CITY" : isArchive ? "SSB ARCHIVE" : "BLACKCOMEDY";
    if (networkSubtitle) networkSubtitle.textContent = isCity ? "MUNICIPAL NETWORK" : isArchive ? "RESTRICTED ACCESS" : "EXPERIMENTAL ROCK UNIT";
    if (networkStatus) networkStatus.textContent = isCity ? "PUBLIC ACCESS TERMINAL" : isArchive ? "CLASSIFIED RECORD" : "TRANSMISSION 08.21";
    if (networkChannel) networkChannel.textContent = isCity ? "CITY NETWORK / ONLINE" : isArchive ? "AUTHORIZATION REQUIRED" : "RING VALLEY FREQUENCY";
  }

  function setRoute(route) {
    if (!(router instanceof HTMLElement)) return;
    router.classList.remove("mode-band", "mode-music", "mode-live", "mode-city", "mode-archive");
    router.classList.add(`mode-${route}`);
    setNetworkIdentity(route);
    document.querySelectorAll("[data-route]").forEach((link) => {
      link.classList.toggle("current", link.dataset.route === route);
    });
  }

  function setSelected(trigger) {
    const { recordTrigger: type, recordId: id } = trigger.dataset;
    document.querySelectorAll("[data-record-trigger]").forEach((item) => {
      const matches = item.dataset.recordTrigger === type && item.dataset.recordId === id;
      const isMapPoint = item.classList.contains("map-point");
      item.setAttribute("aria-pressed", String(matches));
      item.classList.toggle("selected", matches && !isMapPoint);
      item.classList.toggle("active", matches && type === "location" && isMapPoint);
      const state = item.querySelector(".entry-state");
      if (state) state.textContent = matches ? "■" : "○";
    });
  }

  function updateRecordLink(trigger, isMember) {
    const container = document.querySelector("[data-record-links]");
    const link = document.querySelector("[data-record-link]");
    const label = document.querySelector("[data-record-link-label]");
    if (!(container instanceof HTMLElement) || !(link instanceof HTMLAnchorElement)) return;

    const relation = isMember
      ? memberLocationLinks[trigger.dataset.recordId]
      : locationMemberLinks[trigger.dataset.recordId];

    if (!relation) {
      container.hidden = true;
      return;
    }

    container.hidden = false;
    if (label) label.textContent = isMember ? "ASSOCIATED LOCATION" : "KNOWN SIGNALS: 01 / ASSOCIATED RECORD";
    link.textContent = relation.name;
    link.href = isMember
      ? `aether-city.html?location=${encodeURIComponent(relation.id)}`
      : `index.html#band?member=${encodeURIComponent(relation.id)}`;
  }

  function showRecord(trigger, updateAddress = true) {
    const panel = document.querySelector("[data-record-panel]");
    const indicator = document.querySelector("[data-access-indicator]");
    const image = document.querySelector("img[data-record-image]");
    const isMember = trigger.dataset.recordTrigger === "member";

    setSelected(trigger);
    panel?.classList.toggle("member-record", isMember);
    setText("[data-record-value-kind]", isMember ? "MEMBER RECORD" : "LOCATION RECORD");
    setText("[data-record-value-title]", trigger.dataset.recordName || "UNKNOWN");
    setText("[data-record-value-stamp]", trigger.dataset.recordStatus || "UNKNOWN");
    setText("[data-record-value-file]", trigger.dataset.recordId || "UNKNOWN");
    setText("[data-record-value-status]", trigger.dataset.recordStatus || "UNKNOWN");
    setText("[data-record-value-access]", trigger.dataset.recordAccess || "REDACTED");
    setText("[data-record-value-instrument]", trigger.dataset.recordInstrument || "—");
    setText("[data-record-value-signal]", trigger.dataset.recordSignal || "—");
    setText("[data-record-value-note]", trigger.dataset.recordNote || "NO RECORD RECOVERED.");
    setText("[data-record-value-frame]", `FRAME ${trigger.dataset.recordId || "UNKNOWN"}`);
    setText("[data-surveillance-label]", isMember ? "ENTITY TRACE / PARTIAL" : "CAM 02 / NO VISUAL");
    setText("[data-surveillance-value]", isMember ? (trigger.dataset.recordInstrument || "SIGNAL") : "SIGNAL LOST");
    updateRecordLink(trigger, isMember);

    if (image && trigger.dataset.recordImage) {
      image.dataset.fallbackName = trigger.dataset.recordImage;
      image.closest(".image-frame")?.classList.remove("image-missing");
      image.src = trigger.dataset.recordImage;
    }

    if (updateAddress) {
      if (isMember) {
        window.history.replaceState(null, "", `#band?member=${encodeURIComponent(trigger.dataset.recordId || "")}`);
      } else {
        window.history.replaceState(null, "", `?location=${encodeURIComponent(trigger.dataset.recordId || "")}`);
      }
    }

    if (accessTimer) window.clearTimeout(accessTimer);
    panel?.classList.add("accessing");
    indicator?.classList.replace("ready", "busy");
    setText("[data-access-indicator] span", "ACCESSING FILE...");
    accessTimer = window.setTimeout(() => {
      panel?.classList.remove("accessing");
      indicator?.classList.replace("busy", "ready");
      setText("[data-access-indicator] span", "SIGNAL ACQUIRED");
    }, 360);
  }

  function applyRoute() {
    const { route, params } = parseRoute();
    setRoute(route);
    if (route === "band") {
      const id = params.get("member");
      const trigger = (id && document.querySelector(`[data-record-trigger="member"][data-record-id="${CSS.escape(id)}"]`))
        || document.querySelector('[data-record-trigger="member"]');
      if (trigger instanceof HTMLElement) showRecord(trigger, false);
    }
    if (route === "city") {
      const id = params.get("location");
      const trigger = (id && document.querySelector(`.location-list [data-record-id="${CSS.escape(id)}"]`))
        || document.querySelector('.location-list [data-record-trigger="location"].selected')
        || document.querySelector('.location-list [data-record-trigger="location"]');
      if (trigger instanceof HTMLElement) showRecord(trigger, false);
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const trigger = target?.closest("[data-record-trigger]");
    if (trigger instanceof HTMLElement) showRecord(trigger);

    const track = target?.closest("[data-audio-src]");
    if (track instanceof HTMLButtonElement && player instanceof HTMLAudioElement) {
      document.querySelectorAll("[data-audio-src]").forEach((item) => item.classList.remove("active"));
      track.classList.add("active");
      player.src = track.dataset.audioSrc || "";
      setText("[data-audio-title]", track.dataset.audioName || "UNKNOWN TRACK");
      setText("[data-audio-status]", "LOADING AUDIO CHANNEL...");
      player.play().then(() => setText("[data-audio-status]", "PLAYING / SIGNAL STABLE")).catch(() => {
        setText("[data-audio-status]", "AUDIO FILE REQUIRED / CHECK ASSETS/AUDIO");
      });
    }
  });

  window.addEventListener("hashchange", applyRoute);
  player?.addEventListener("ended", () => setText("[data-audio-status]", "TRANSMISSION COMPLETE"));
  player?.addEventListener("error", () => setText("[data-audio-status]", "AUDIO FILE REQUIRED / CHECK ASSETS/AUDIO"));

  document.querySelectorAll("img[data-fallback-name]").forEach((image) => {
    const showMissingFile = () => {
      const frame = image.closest(".image-frame");
      frame?.classList.add("image-missing");
      const label = frame?.querySelector(".missing-image");
      if (label) label.textContent = `MISSING: ${image.dataset.fallbackName}`;
    };
    image.addEventListener("error", showMissingFile);
    image.addEventListener("load", () => image.closest(".image-frame")?.classList.remove("image-missing"));
    if (image.complete && image.naturalWidth === 0) showMissingFile();
  });

  applyRoute();
})();
