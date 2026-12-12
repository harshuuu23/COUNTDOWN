(() => {
  "use strict";

  const config = window.POOKIE_COUNTDOWN_CONFIG;
  if (!config || !Array.isArray(config.letters)) {
    return;
  }

  const STORAGE_KEY = "pookie_opened_letters_v1";
  const TARGET_MS = Date.parse(config.birthdayTargetIso);

  // DOM References
  const cdDays = document.getElementById("cd-days");
  const cdHours = document.getElementById("cd-hours");
  const cdMinutes = document.getElementById("cd-minutes");
  const cdSeconds = document.getElementById("cd-seconds");
  const arrivedNote = document.getElementById("birthday-arrived-note");
  const scrollBtn = document.getElementById("scroll-to-letters-btn");
  const lettersSection = document.getElementById("letters-section");
  const lettersGrid = document.getElementById("letters-grid");
  const unlockedCounter = document.getElementById("unlocked-counter");
  const istClockPill = document.getElementById("ist-clock-pill");
  const lockedToast = document.getElementById("locked-toast");

  const giftBoxTrigger = document.getElementById("gift-box-trigger");
  const giftWhisper = document.getElementById("gift-whisper");

  const modal = document.getElementById("letter-modal");
  const modalEnvelopeStage = document.getElementById("modal-envelope-stage");
  const openingEnvelope = document.getElementById("opening-envelope");
  const letterPaper = document.getElementById("letter-paper");
  const modalDate = document.getElementById("modal-letter-date");
  const modalTitle = document.getElementById("modal-letter-title");
  const modalBody = document.getElementById("modal-letter-body");
  const modalSignOff = document.getElementById("modal-letter-signoff");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalBackBtn = document.getElementById("modal-back-btn");

  const istFormatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: config.timeZone,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });

  const envelopeStateMap = new Map();
  let openedIds = loadOpenedIds();
  let toastTimer = null;
  let modalTimers = [];
  let lastFocusedElement = null;

  const GIFT_WHISPERS = [
    "Shhh… it's still a secret until your birthday! ♡",
    "Patience, Pookie! Good things take a little waiting. ✦",
    "Almost time… keep that pretty smile ready! ♡"
  ];
  let giftWhisperIdx = 0;

  function loadOpenedIds() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveOpenedId(id) {
    openedIds.add(id);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...openedIds]));
    } catch {
      // Ignore storage errors in private/restricted browsing modes.
    }
  }

  function pad2(value) {
    return String(Math.max(0, value)).padStart(2, "0");
  }

  function formatRemainingShort(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (days > 0) {
      return `Opens in ${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;
    }
    return `Opens in ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;
  }

  function createLockSvg() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");

    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", "5");
    rect.setAttribute("y", "11");
    rect.setAttribute("width", "14");
    rect.setAttribute("height", "9");
    rect.setAttribute("rx", "2.2");
    rect.setAttribute("stroke", "currentColor");
    rect.setAttribute("stroke-width", "1.9");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M8 11V8a4 4 0 1 1 8 0v3");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.9");
    path.setAttribute("stroke-linecap", "round");

    svg.appendChild(rect);
    svg.appendChild(path);
    return svg;
  }

  function createOpenEnvelopeSvg() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");

    const path1 = document.createElementNS(svgNS, "path");
    path1.setAttribute("d", "M4 9.5 12 4l8 5.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9.5Z");
    path1.setAttribute("stroke", "currentColor");
    path1.setAttribute("stroke-width", "1.8");
    path1.setAttribute("stroke-linejoin", "round");

    const path2 = document.createElementNS(svgNS, "path");
    path2.setAttribute("d", "m4.5 10 7.5 5 7.5-5");
    path2.setAttribute("stroke", "currentColor");
    path2.setAttribute("stroke-width", "1.8");
    path2.setAttribute("stroke-linecap", "round");
    path2.setAttribute("stroke-linejoin", "round");

    svg.appendChild(path1);
    svg.appendChild(path2);
    return svg;
  }

  function createFoldLinesSvg(theme) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 340 248");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "env-folds-svg");
    svg.setAttribute("aria-hidden", "true");

    const strokeColor =
      theme === "burgundy" ? "rgba(216, 185, 162, 0.25)" : "rgba(23, 43, 69, 0.14)";
    const bottomTint =
      theme === "burgundy" ? "rgba(23, 43, 69, 0.22)" : "rgba(185, 229, 245, 0.35)";

    const bottomPoly = document.createElementNS(svgNS, "polygon");
    bottomPoly.setAttribute("points", "0,248 170,118 340,248");
    bottomPoly.setAttribute("fill", bottomTint);

    const lineLeft = document.createElementNS(svgNS, "line");
    lineLeft.setAttribute("x1", "0");
    lineLeft.setAttribute("y1", "248");
    lineLeft.setAttribute("x2", "170");
    lineLeft.setAttribute("y2", "118");
    lineLeft.setAttribute("stroke", strokeColor);
    lineLeft.setAttribute("stroke-width", "1.2");

    const lineRight = document.createElementNS(svgNS, "line");
    lineRight.setAttribute("x1", "340");
    lineRight.setAttribute("y1", "248");
    lineRight.setAttribute("x2", "170");
    lineRight.setAttribute("y2", "118");
    lineRight.setAttribute("stroke", strokeColor);
    lineRight.setAttribute("stroke-width", "1.2");

    svg.appendChild(bottomPoly);
    svg.appendChild(lineLeft);
    svg.appendChild(lineRight);
    return svg;
  }

  function buildEnvelopeCards() {
    const fragment = document.createDocumentFragment();

    config.letters.forEach((letter) => {
      const unlockMs = Date.parse(letter.unlockIso);

      const card = document.createElement("button");
      card.type = "button";
      card.className = `envelope-card envelope-card--${letter.theme}`;
      card.dataset.letterId = String(letter.id);

      const shell = document.createElement("div");
      shell.className = "envelope-shell";

      // Diagonal paper fold seams
      shell.appendChild(createFoldLinesSvg(letter.theme));

      // Triangular top flap
      const flap = document.createElement("div");
      flap.className = "env-flap";
      const flapShape = document.createElement("div");
      flapShape.className = "env-flap-shape";
      flap.appendChild(flapShape);
      shell.appendChild(flap);

      // Heart wax seal
      const seal = document.createElement("div");
      seal.className = "env-seal";
      seal.setAttribute("aria-hidden", "true");
      seal.textContent = "♥";
      shell.appendChild(seal);

      // Card content
      const content = document.createElement("div");
      content.className = "env-content";

      const topRow = document.createElement("div");
      topRow.className = "env-top-row";

      const dateBadge = document.createElement("span");
      dateBadge.className = "env-date-badge";
      dateBadge.textContent = letter.dateLabel;

      const statusIcon = document.createElement("span");
      statusIcon.className = "env-status-icon";

      topRow.appendChild(dateBadge);
      topRow.appendChild(statusIcon);

      const bottomInfo = document.createElement("div");
      bottomInfo.className = "env-bottom-info";

      const title = document.createElement("h3");
      title.className = "env-title";
      title.textContent = letter.title;

      const statusPill = document.createElement("span");
      statusPill.className = "env-status-pill";

      const readHint = document.createElement("span");
      readHint.className = "env-read-hint";

      bottomInfo.appendChild(title);
      bottomInfo.appendChild(statusPill);
      bottomInfo.appendChild(readHint);

      content.appendChild(topRow);
      content.appendChild(bottomInfo);
      shell.appendChild(content);
      card.appendChild(shell);

      card.addEventListener("click", () => handleEnvelopeClick(letter));

      envelopeStateMap.set(letter.id, {
        letter,
        unlockMs,
        card,
        statusIcon,
        statusPill,
        readHint,
        lastUnlocked: null
      });

      fragment.appendChild(card);
    });

    lettersGrid.appendChild(fragment);
  }

  function showLockedToast(letter) {
    if (!lockedToast) return;
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }

    lockedToast.textContent = `Patience, Pookie ♡ "${letter.title}" opens on ${letter.dateLabel} at 12:00 AM IST.`;
    lockedToast.hidden = false;

    toastTimer = window.setTimeout(() => {
      lockedToast.hidden = true;
    }, 3400);
  }

  function handleEnvelopeClick(letter) {
    const entry = envelopeStateMap.get(letter.id);
    if (!entry) return;

    const nowMs = Date.now();
    if (nowMs < entry.unlockMs) {
      entry.card.classList.remove("is-shaking");
      // Force reflow so rapid clicks re-trigger shake smoothly
      void entry.card.offsetWidth;
      entry.card.classList.add("is-shaking");
      showLockedToast(letter);
      return;
    }

    openLetterModal(letter);
  }

  function clearModalTimers() {
    modalTimers.forEach((id) => window.clearTimeout(id));
    modalTimers = [];
  }

  function populateLetterPaper(letter) {
    modalDate.textContent = letter.dateLabel;
    modalTitle.textContent = letter.title;
    modalSignOff.textContent = letter.signOff;

    letterPaper.classList.toggle("letter-paper--sky", letter.theme === "sky");

    modalBody.textContent = "";

    const greetingP = document.createElement("p");
    greetingP.className = "paper-greeting";
    greetingP.textContent = letter.greeting;
    modalBody.appendChild(greetingP);

    letter.paragraphs.forEach((para) => {
      const p = document.createElement("p");
      p.className = para.emphasis
        ? "paper-paragraph paper-paragraph--emphasis"
        : "paper-paragraph";
      p.textContent = para.text;
      modalBody.appendChild(p);
    });
  }

  function openLetterModal(letter) {
    clearModalTimers();
    lastFocusedElement = document.activeElement;

    // Never populate modal content unless unlocked right now
    const entry = envelopeStateMap.get(letter.id);
    if (!entry || Date.now() < entry.unlockMs) {
      return;
    }

    saveOpenedId(letter.id);
    updateEnvelopeEntry(entry, Date.now());

    populateLetterPaper(letter);

    // Reset animation state
    openingEnvelope.className =
      letter.theme === "sky" ? "opening-envelope opening-envelope--sky" : "opening-envelope";
    modalEnvelopeStage.classList.remove("is-hidden");
    letterPaper.classList.remove("is-visible");
    letterPaper.scrollTop = 0;

    modal.hidden = false;
    document.body.style.overflow = "hidden";

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      modalEnvelopeStage.classList.add("is-hidden");
      letterPaper.classList.add("is-visible");
      letterPaper.focus();
      return;
    }

    // Smooth choreography: lift -> seal glow -> flap opens -> letter slides -> paper unfolds
    modalTimers.push(
      window.setTimeout(() => {
        openingEnvelope.classList.add("is-lifting");
      }, 20)
    );

    modalTimers.push(
      window.setTimeout(() => {
        openingEnvelope.classList.add("is-glowing");
      }, 280)
    );

    modalTimers.push(
      window.setTimeout(() => {
        openingEnvelope.classList.add("is-opening");
      }, 520)
    );

    modalTimers.push(
      window.setTimeout(() => {
        openingEnvelope.classList.add("is-sliding");
      }, 860)
    );

    modalTimers.push(
      window.setTimeout(() => {
        modalEnvelopeStage.classList.add("is-hidden");
        letterPaper.classList.add("is-visible");
        letterPaper.focus();
      }, 1220)
    );
  }

  function closeLetterModal() {
    clearModalTimers();
    modal.hidden = true;
    document.body.style.overflow = "";
    modalBody.textContent = "";

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }

  function updateEnvelopeEntry(entry, nowMs) {
    const isUnlocked = nowMs >= entry.unlockMs;
    const isOpened = openedIds.has(entry.letter.id);

    if (entry.lastUnlocked !== isUnlocked) {
      entry.lastUnlocked = isUnlocked;
      entry.card.classList.toggle("is-unlocked", isUnlocked);
      entry.card.classList.toggle("is-locked", !isUnlocked);

      entry.statusIcon.textContent = "";
      entry.statusIcon.appendChild(
        isUnlocked ? createOpenEnvelopeSvg() : createLockSvg()
      );
    }

    if (isUnlocked) {
      entry.statusPill.className = "env-status-pill env-status-pill--unlocked";
      entry.statusPill.textContent = "UNLOCKED";
      entry.readHint.textContent = isOpened ? "Opened ♡ Click to read again" : "Tap to open letter ♡";
      entry.card.setAttribute(
        "aria-label",
        `${entry.letter.dateLabel}: ${entry.letter.title}. Unlocked. Click to open letter.`
      );
    } else {
      const remainingMs = entry.unlockMs - nowMs;
      const countdownText = formatRemainingShort(remainingMs);
      entry.statusPill.className = "env-status-pill env-status-pill--locked";
      entry.statusPill.textContent = countdownText;
      entry.readHint.textContent = "Locked until midnight IST";
      entry.card.setAttribute(
        "aria-label",
        `${entry.letter.dateLabel}: ${entry.letter.title}. Locked. ${countdownText}.`
      );
    }
  }

  function updateMainCountdown(nowMs) {
    const diffMs = Math.max(0, TARGET_MS - nowMs);
    const totalSeconds = Math.floor(diffMs / 1000);

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    cdDays.textContent = pad2(days);
    cdHours.textContent = pad2(hours);
    cdMinutes.textContent = pad2(minutes);
    cdSeconds.textContent = pad2(seconds);

    if (arrivedNote) {
      arrivedNote.hidden = diffMs > 0;
    }
  }

  function tick() {
    const nowMs = Date.now();
    updateMainCountdown(nowMs);

    if (istClockPill) {
      istClockPill.textContent = `IST: ${istFormatter.format(new Date(nowMs))}`;
    }

    let unlockedCount = 0;
    envelopeStateMap.forEach((entry) => {
      updateEnvelopeEntry(entry, nowMs);
      if (nowMs >= entry.unlockMs) {
        unlockedCount += 1;
      }
    });

    if (unlockedCounter) {
      unlockedCounter.textContent = `${unlockedCount} of ${config.letters.length} letters unlocked`;
    }
  }

  // Smooth scroll from hero CTA button
  if (scrollBtn && lettersSection) {
    scrollBtn.addEventListener("click", () => {
      lettersSection.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // Modal controls
  if (modalCloseBtn) {
    modalCloseBtn.addEventListener("click", closeLetterModal);
  }
  if (modalBackBtn) {
    modalBackBtn.addEventListener("click", closeLetterModal);
  }
  if (modal) {
    modal.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.dataset.closeModal === "true") {
        closeLetterModal();
      }
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal && !modal.hidden) {
      closeLetterModal();
    }
  });

  // Final gift box gentle anticipation interaction
  if (giftBoxTrigger && giftWhisper) {
    giftBoxTrigger.addEventListener("click", () => {
      giftBoxTrigger.classList.remove("is-sparkling");
      void giftBoxTrigger.offsetWidth;
      giftBoxTrigger.classList.add("is-sparkling");
      giftWhisper.textContent = GIFT_WHISPERS[giftWhisperIdx % GIFT_WHISPERS.length];
      giftWhisperIdx += 1;
    });
  }

  // Scroll reveal animations
  function initScrollReveal() {
    const targets = document.querySelectorAll(".reveal-on-scroll");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-in-view"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  // Delicate sky-blue & champagne ambient floating particles
  function initAmbientSky() {
    const canvas = document.getElementById("ambient-sky");
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let rafId = null;

    const COLORS = [
      "rgba(135, 206, 235, 0.65)",
      "rgba(221, 243, 252, 0.55)",
      "rgba(216, 185, 162, 0.45)",
      "rgba(217, 160, 175, 0.38)"
    ];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.min(52, Math.max(22, Math.floor((width * height) / 28000)));
      particles = Array.from({ length: targetCount }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.9 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.08 - Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        color: COLORS[i % COLORS.length]
      }));
    }

    function render(time) {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += 0.015;

        if (p.y < -10) p.y = height + 10;
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const alphaScale = 0.55 + 0.45 * Math.sin(p.phase);
        ctx.globalAlpha = alphaScale;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(render);
    }

    resize();
    window.addEventListener("resize", resize);
    rafId = window.requestAnimationFrame(render);

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && rafId === null) {
        rafId = window.requestAnimationFrame(render);
      }
    });
  }

  // Boot
  buildEnvelopeCards();
  tick();
  initScrollReveal();
  initAmbientSky();

  window.setInterval(tick, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      tick();
    }
  });
})();
