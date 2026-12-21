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

  // Guide lights on the tree (index 0 is near the top where it all starts)
  const LIGHT_SPOTS = [
    { x: 50, y: 15 },
    { x: 38, y: 34 },
    { x: 62, y: 36 },
    { x: 30, y: 56 },
    { x: 70, y: 58 },
    { x: 24, y: 76 }
  ];

  const ELF_SPOT = { x: 50, y: 13 };

  const pickBtn = document.getElementById("pick-btn");
  const resetBtn = document.getElementById("reset-btn");
  const hint = document.getElementById("hint");
  const treeBox = document.getElementById("tree-box");
  const customLightsImg = document.getElementById("custom-lights-img");
  const lightsPropPreview = document.getElementById("lights-prop-preview");
  const toggleLightsOverlayBtn = document.getElementById("toggle-lights-overlay-btn");
  const lightsDropZone = document.getElementById("lights-drop-zone");
  const lightsDropLabel = document.getElementById("lights-drop-label");
  const lightsFileInput = document.getElementById("lights-file-input");

  const lightsLayer = document.getElementById("lights-layer");
  const giftsLayer = document.getElementById("gifts-layer");

  const trunkSecretBtn = document.getElementById("trunk-secret-btn");
  const startSearchPrompt = document.getElementById("start-search-prompt");
  const startSearchBtn = document.getElementById("start-search-btn");
  const huntStation = document.getElementById("hunt-station");

  const gleeBadge = document.getElementById("glee-badge");
  const timmyLine = document.getElementById("timmy-line");
  const coalBtn = document.getElementById("coal-btn");
  const sockBtn = document.getElementById("sock-btn");
  const present1Btn = document.getElementById("present-1-btn");
  const present2Btn = document.getElementById("present-2-btn");
  const placedPresentsRow = document.getElementById("placed-presents-row");
  const presentStatus = document.getElementById("present-status");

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
  let lightsOverlayVisible = true;

  // Hunt state
  let searchActive = false;
  let hasCoal = false;
  let coalInSockCount = 0;
  let trailStep = 0;
  let trailTimer = null;
  let presentsCount = 0;
  let elfSpooked = false;

  function applyLightsImageFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      customLightsImg.src = dataUrl;
      lightsPropPreview.src = dataUrl;
      lightsPropPreview.style.display = "inline-block";
      lightsOverlayVisible = true;
      customLightsImg.classList.remove("hidden");
      lightsDropLabel.textContent = `Loaded: ${file.name}`;
    };
    reader.readAsDataURL(file);
  }

  toggleLightsOverlayBtn.addEventListener("click", () => {
    lightsOverlayVisible = !lightsOverlayVisible;
    if (lightsOverlayVisible && customLightsImg.getAttribute("src")) {
      customLightsImg.classList.remove("hidden");
    } else {
      customLightsImg.classList.add("hidden");
    }
  });

  lightsFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) applyLightsImageFile(file);
  });

  lightsDropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    lightsDropZone.classList.add("drag-over");
  });

  lightsDropZone.addEventListener("dragleave", () => {
    lightsDropZone.classList.remove("drag-over");
  });

  lightsDropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    lightsDropZone.classList.remove("drag-over");
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) applyLightsImageFile(file);
  });

  giftSelect.addEventListener("change", () => {
    giftPreviewImg.src = giftSelect.value;
  });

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

  // Tap hidden spot at the bottom of the trunk to reveal "Start the Search"
  trunkSecretBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!searchActive) {
      startSearchPrompt.classList.remove("hidden");
    }
  });

  // Start the hunt when "Start the Search" is clicked
  startSearchBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    searchActive = true;
    hasCoal = false;
    coalInSockCount = 0;
    trailStep = 0;
    presentsCount = 0;
    elfSpooked = false;

    present1Btn.disabled = false;
    present2Btn.disabled = false;
    placedPresentsRow.innerHTML = "";
    gleeBadge.textContent = "Glee Presents: 0 / 2";
    presentStatus.textContent = "0 small presents placed (2 spooks the EotS!)";
    timmyLine.textContent =
      '"Search started! Lights are blinking plain on/off. Grab coal from the fire and put it in my sock!"';

    startSearchPrompt.classList.add("hidden");
    huntStation.classList.remove("hidden");

    startPlainBlinkLights();
    drawGifts(latestGifts);
  });

  coalBtn.addEventListener("click", () => {
    if (!searchActive) return;
    hasCoal = true;
    timmyLine.textContent = '"Got a hot chunk of coal! Drop it in my sock!"';
  });

  sockBtn.addEventListener("click", () => {
    if (!searchActive) return;
    if (!hasCoal) {
      timmyLine.textContent = '"Hey, grab coal from the fire first!"';
      return;
    }

    hasCoal = false;
    coalInSockCount += 1;
    timmyLine.textContent =
      '"Sock loaded with coal (#' + coalInSockCount + ')! Watch the lights light one by one—the double-blinker shows where he hides!"';

    startOneByOneLights();
    if (!elfSpooked) {
      drawGifts(latestGifts);
    }
  });

  function placeSmallPresent(label) {
    if (!searchActive) return;
    presentsCount += 1;
    gleeBadge.textContent = `Glee Presents: ${Math.min(presentsCount, 2)} / 2`;
    presentStatus.textContent = `${presentsCount} small present(s) placed (${label})`;

    const thumb = document.createElement("img");
    thumb.src = "small-present1.png";
    thumb.alt = label;
    thumb.className = "placed-present-thumb";
    thumb.onerror = () => thumb.remove();
    placedPresentsRow.appendChild(thumb);

    if (presentsCount >= 2) {
      elfSpooked = true;
      present1Btn.disabled = true;
      present2Btn.disabled = true;
      timmyLine.textContent = '"Way too much glee with two presents! You scared the EotS!"';
      drawGifts(latestGifts);
      spookBox.classList.remove("hidden");
    } else {
      timmyLine.textContent = '"Ooh, one small present... careful, one more might be too much glee!"';
    }
  }

  present1Btn.addEventListener("click", () => placeSmallPresent("Present 1"));
  present2Btn.addEventListener("click", () => placeSmallPresent("Present 2"));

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

  if (giftsRef) {
    giftsRef.on("value", (snap) => {
      const data = snap.val() || {};
      drawGifts(Object.values(data));
    });
  } else {
    drawGifts(JSON.parse(localStorage.getItem("myTreeGifts") || "[]"));
  }
});