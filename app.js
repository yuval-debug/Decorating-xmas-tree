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
const hasConfig = !firebaseConfig.apiKey.startsWith("YOUR_");

if (hasConfig && window.firebase) {
  firebase.initializeApp(firebaseConfig);
  giftsRef = firebase.database().ref("gifts");
}

const pickBtn = document.getElementById("pick-btn");
const resetBtn = document.getElementById("reset-btn");
const hint = document.getElementById("hint");
const treeBox = document.getElementById("tree-box");
const giftsLayer = document.getElementById("gifts-layer");

const formBox = document.getElementById("form-box");
const giftForm = document.getElementById("gift-form");
const spotLabel = document.getElementById("spot-label");
const giftSelect = document.getElementById("gift-select");
const nameInput = document.getElementById("name-input");
const msgInput = document.getElementById("msg-input");
const cancelBtn = document.getElementById("cancel-btn");

const readBox = document.getElementById("read-box");
const readImg = document.getElementById("read-img");
const readFrom = document.getElementById("read-from");
const readMsg = document.getElementById("read-msg");
const closeReadBtn = document.getElementById("close-read-btn");

let pickingSpot = false;
let spot = null;

pickBtn.addEventListener("click", () => {
  pickingSpot = true;
  hint.textContent = "Now tap a spot on the tree!";
});

resetBtn.addEventListener("click", () => {
  const confirmed = confirm("Remove all ornaments from the tree?");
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

treeBox.addEventListener("click", (e) => {
  if (!pickingSpot) return;

  const box = treeBox.getBoundingClientRect();
  const x = (((e.clientX - box.left) / box.width) * 100).toFixed(1);
  const y = (((e.clientY - box.top) / box.height) * 100).toFixed(1);

  spot = { x: Number(x), y: Number(y) };
  pickingSpot = false;
  hint.textContent = 'Click "Hang a Gift", then click a spot on the tree.';
  spotLabel.textContent = `Spot: ${spot.x}%, ${spot.y}%`;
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
  spot = null;
  formBox.classList.add("hidden");
});

function drawGifts(list) {
  giftsLayer.innerHTML = "";

  list.forEach((item) => {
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