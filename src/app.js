document.addEventListener("DOMContentLoaded", () => {
  const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
  };

  let giftsRef = null;
  const hasConfig = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_");

  if (hasConfig && window.firebase) {
    try {
      firebase.initializeApp(firebaseConfig);
      giftsRef = firebase.database().ref("gifts");
    } catch (err) {
      console.warn("Firebase skipped, using localStorage:", err);
    }
  }

  // Blinking dots aligned along the tree garland (index 0 = near the top crown)
  const LIGHT_SPOTS = [
    { x: 26, y: 17 },
    { x: 20, y: 25 },
    { x: 32, y: 33 },
    { x: 17, y: 40 },
    { x: 35, y: 47 },
    { x: 23, y: 53 }
  ];

  const ELF_SPOT = { x: 26, y: 14 };

  const pickBtn = document.getElementById("pick-btn");
  const resetBtn = document.getElementById("reset-btn");
  const hint = document.getElementById("hint");
  const treeBox = document.getElementById("tree-box");
  const lightsLayer = document.getElementById("lights-layer");
  const giftsLayer = document.getElementById("gifts-layer");

  const trunkSecretBtn = document.getElementById("trunk-secret-btn");
  const startSearchPrompt = document.getElementById("start-search-prompt");
  const startSearchBtn = document.getElementById("start-search-btn");

  const huntStation = document.getElementById("hunt-station");
  const gleeBadge = document.getElementById("glee-badge");
  const sockCountTag = document.getElementById("sock-count-tag");
  const timmyLine = document.getElementById("timmy-line");
  const coalBtn = document.getElementById("coal-btn");
  const sockBtn = document.getElementById("sock-btn");
  const present1Btn = document.getElementById("present-1-btn");
  const present2Btn = document.getElementById("present-2-btn");

  const formBox = document.getElementById("form-box");
  const giftForm = document.getElementById("gift-form");
  const spotLabel = document.getElementById("spot-label");
  const giftSelect = document.getElementById("gift-select");
  const giftPreviewImg = document.getElementById("gift-preview-img");
  const nameInput = document.getElementById("name-input");
  const msgInput = document.getElementById("msg-input");
  const cancelBtn = document.getElementById("cancel-btn");

  const readBox = document.getElementById("read-box");
  const readImg = document.getElementById("read-img");
  const readFrom = document.getElementById("read-from");
  const readMsg = document.getElementById("read-msg");
  const closeReadBtn = document.getElementById("close-read-btn");

  const spookBox = document.getElementById("spook-box");
  const closeSpookBtn = document.getElementById("close-spook-btn");

  let latestGifts = [];
  let pickingSpot = false;
  let spot = null;

  // Hunt state: locked until tree stump button -> Start the Search is clicked
  let searchActive = false;
  let hasCoal = false;
  let coalInSockCount = 0;
  let trailStep = 0;
  let trailTimer = null;
  let presentsCount = 0;
  let elfSpooked = false;

  function setHearthAccess(enabled) {
    huntStation.classList.toggle("hearth-locked", !enabled);
    coalBtn.disabled = !enabled;
    sockBtn.disabled = !enabled;
    present1Btn.disabled = !enabled || presentsCount >= 1;
    present2Btn.disabled = !enabled || presentsCount >= 2;
  }

  setHearthAccess(false);

  pickBtn.addEventListener("click", () => {
    pickingSpot = true;
    hint.textContent = "Now tap a spot on the tree!";
  });

  resetBtn.addEventListener("click", () => {
    const confirmed = window.confirm("Remove all ornaments from the tree?");
    if (!confirmed) return;

    pickingSpot = false;
    spot = null;
    hint.textContent = 'Click "Hang a Gift", then click a spot on the tree.';

    if (giftsRef) {
      giftsRef.remove();
    } else {
      localStorage.removeItem("myTreeGifts");
      drawGifts([]);
    }
  });

  trunkSecretBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    startSearchPrompt.classList.remove("hidden");
  });

  startSearchBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    searchActive = true;
    hasCoal = false;
    coalInSockCount = 0;
    trailStep = 0;
    presentsCount = 0;
    elfSpooked = false;

    sockCountTag.textContent = "0";
    gleeBadge.textContent = "0 / 2";
    timmyLine.textContent = "Timmy";
    setHearthAccess(true);

    startSearchPrompt.classList.add("hidden");
    startPlainBlinkLights();
    drawGifts(latestGifts);
  });

  coalBtn.addEventListener("click", () => {
    if (!searchActive) return;
    hasCoal = true;
    timmyLine.textContent = "Timmy — Coal";
  });

  sockBtn.addEventListener("click", () => {
    if (!searchActive || !hasCoal) return;
    hasCoal = false;
    coalInSockCount += 1;
    sockCountTag.textContent = String(coalInSockCount);
    timmyLine.textContent = "Timmy — Sock";

    startOneByOneLights();
    if (!elfSpooked) {
      drawGifts(latestGifts);
    }
  });

  function placeSmallPresent(btnEl) {
    if (!searchActive) return;
    presentsCount += 1;
    btnEl.disabled = true;
    gleeBadge.textContent = `${Math.min(presentsCount, 2)} / 2`;

    if (presentsCount >= 2) {
      elfSpooked = true;
      timmyLine.textContent = "Timmy — Too Much Glee";
      drawGifts(latestGifts);
      spookBox.classList.remove("hidden");
    } else {
      timmyLine.textContent = "Timmy — 1 Present";
    }
  }

  present1Btn.addEventListener("click", () => placeSmallPresent(present1Btn));
  present2Btn.addEventListener("click", () => placeSmallPresent(present2Btn));

  closeSpookBtn.addEventListener("click", () => {
    spookBox.classList.add("hidden");
  });

  function clearLightTimer() {
    if (trailTimer) {
      clearInterval(trailTimer);
      trailTimer = null;
    }
  }

  function startPlainBlinkLights() {
    clearLightTimer();
    lightsLayer.innerHTML = "";

    LIGHT_SPOTS.forEach((pt) => {
      const dot = document.createElement("div");
      dot.className = "tree-light plain-blink";
      dot.style.left = `${pt.x}%`;
      dot.style.top = `${pt.y}%`;
      lightsLayer.appendChild(dot);
    });
  }

  function startOneByOneLights() {
    clearLightTimer();
    trailStep = 0;

    function renderTrailFrame() {
      lightsLayer.innerHTML = "";
      LIGHT_SPOTS.forEach((pt, idx) => {
        const dot = document.createElement("div");
        dot.className = "tree-light";
        dot.style.left = `${pt.x}%`;
        dot.style.top = `${pt.y}%`;

        if (idx === 0 && trailStep >= LIGHT_SPOTS.length) {
          dot.classList.add("double-blink");
        } else if (idx < trailStep) {
          dot.classList.add("lit-steady");
        }

        lightsLayer.appendChild(dot);
      });

      if (trailStep < LIGHT_SPOTS.length) {
        trailStep += 1;
      }
    }

    renderTrailFrame();
    trailTimer = setInterval(renderTrailFrame, 450);
  }

  treeBox.addEventListener("click", (e) => {
    if (!pickingSpot) return;
    if (e.target === trunkSecretBtn || startSearchPrompt.contains(e.target)) return;

    const box = treeBox.getBoundingClientRect();
    const x = (((e.clientX - box.left) / box.width) * 100).toFixed(1);
    const y = (((e.clientY - box.top) / box.height) * 100).toFixed(1);

    spot = { x: Number(x), y: Number(y) };
    pickingSpot = false;
    hint.textContent = 'Click "Hang a Gift", then click a spot on the tree.';
    spotLabel.textContent = `Spot: ${spot.x}%, ${spot.y}%`;
    giftPreviewImg.src = giftSelect.value;
    formBox.classList.remove("hidden");
  });

  giftSelect.addEventListener("change", () => {
    giftPreviewImg.src = giftSelect.value;
  });

  cancelBtn.addEventListener("click", () => {
    formBox.classList.add("hidden");
    spot = null;
  });

  giftForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!spot) return;

    const newGift = {
      x: spot.x,
      y: spot.y,
      gift: giftSelect.value,
      name: nameInput.value.trim(),
      message: msgInput.value.trim()
    };

    if (giftsRef) {
      giftsRef.push(newGift);
    } else {
      const saved = JSON.parse(localStorage.getItem("myTreeGifts") || "[]");
      saved.push(newGift);
      localStorage.setItem("myTreeGifts", JSON.stringify(saved));
      drawGifts(saved);
    }

    giftForm.reset();
    giftPreviewImg.src = giftSelect.value;
    spot = null;
    formBox.classList.add("hidden");
  });

  function drawElfPeeker() {
    if (!searchActive || coalInSockCount < 1 || elfSpooked) return;

    const elfEl = document.createElement("div");
    elfEl.className = "elf-peeker";
    elfEl.style.left = `${ELF_SPOT.x}%`;
    elfEl.style.top = `${ELF_SPOT.y}%`;

    const img = document.createElement("img");
    img.src = "elf.png";
    img.alt = "Lost EotS";
    img.onerror = () => {
      img.remove();
      const badge = document.createElement("div");
      badge.className = "elf-fallback";
      badge.textContent = "🧝";
      elfEl.appendChild(badge);
    };
    elfEl.appendChild(img);

    elfEl.addEventListener("click", (e) => {
      e.stopPropagation();
      readImg.src = "elf.png";
      readImg.onerror = () => {
        readImg.src = "gift1.png";
      };
      readFrom.textContent = "You Found the Lost EotS!";
      readMsg.textContent = "Right where it all starts at the tree—and with just the right amount of glee!";
      readBox.classList.remove("hidden");
    });

    giftsLayer.appendChild(elfEl);
  }

  function drawGifts(list) {
    latestGifts = Array.isArray(list) ? list : [];
    giftsLayer.innerHTML = "";
    drawElfPeeker();

    latestGifts.forEach((item) => {
      const el = document.createElement("div");
      el.className = "gift-item";
      el.style.left = `${item.x}%`;
      el.style.top = `${item.y}%`;

      const img = document.createElement("img");
      img.src = item.gift || "gift1.png";
      img.alt = item.name || "Gift";
      el.appendChild(img);

      el.addEventListener("click", (e) => {
        e.stopPropagation();
        readImg.src = item.gift || "gift1.png";
        readFrom.textContent = `From: ${item.name}`;
        readMsg.textContent = item.message;
        readBox.classList.remove("hidden");
      });

      giftsLayer.appendChild(el);
    });
  }

  closeReadBtn.addEventListener("click", () => {
    readBox.classList.add("hidden");
  });

  startPlainBlinkLights();

  if (giftsRef) {
    giftsRef.on("value", (snap) => {
      const data = snap.val() || {};
      drawGifts(Object.values(data));
    });
  } else {
    drawGifts(JSON.parse(localStorage.getItem("myTreeGifts") || "[]"));
  }
});