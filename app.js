const DB_NAME = "fotozoeker";
const STORE_NAME = "photos";
const translations = {
  hond: ["dog", "puppy", "retriever", "terrier", "poodle", "shepherd"],
  kat: ["cat", "kitten", "tabby", "feline", "siamese"],
  auto: ["car", "vehicle", "automobile", "wagon", "jeep", "cab", "limousine"],
  fiets: ["bicycle", "bike", "cycle", "mountain bike"],
  motor: ["motorcycle", "moped", "scooter"],
  strand: ["beach", "seashore", "sandbar", "coast"],
  zee: ["sea", "ocean", "seashore", "coral reef"],
  boot: ["boat", "ship", "canoe", "yacht", "vessel"],
  vliegtuig: ["airliner", "airplane", "aircraft", "wing"],
  vogel: ["bird", "eagle", "parrot", "duck", "goose", "owl"],
  bloem: ["flower", "daisy", "rose", "sunflower"],
  eten: ["food", "dish", "plate", "pizza", "sandwich", "fruit"],
  persoon: ["person", "man", "woman", "child", "people", "groom"],
  baby: ["baby", "infant", "child"],
  huis: ["house", "home", "building", "cottage"],
  tuin: ["garden", "yard", "greenhouse"],
  boom: ["tree", "forest", "woodland"],
  berg: ["mountain", "alp", "cliff", "volcano"],
  sneeuw: ["snow", "ski", "ice", "winter"],
  document: ["document", "paper", "book", "notebook", "envelope"],
  computer: ["computer", "laptop", "desktop", "monitor", "keyboard"],
  telefoon: ["phone", "cellular telephone", "mobile phone"],
};

const el = id => document.getElementById(id);
let records = [];
let model;

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function dbAll() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function dbPut(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(record);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

async function dbClear() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).clear();
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function thumbnail(file, max = 700) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Foto kon niet worden verkleind")), "image/jpeg", .82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Foto kon niet worden gelezen")); };
    img.src = url;
  });
}

function blobImage(blob) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => resolve({ img, url });
    img.onerror = reject;
    img.src = url;
  });
}

async function loadModel() {
  if (!model) {
    el("progress-text").textContent = "Herkenningsmodel wordt geladen…";
    await tf.ready();
    model = await mobilenet.load({ version: 2, alpha: 1.0 });
  }
  return model;
}

function searchTerms(input) {
  return input.toLocaleLowerCase("nl").trim().split(/\s+/).filter(Boolean).flatMap(term => [term, ...(translations[term] || [])]);
}

function matches(record, query) {
  if (!query.trim()) return true;
  const groups = query.toLocaleLowerCase("nl").trim().split(/\s+/).filter(Boolean);
  const haystack = `${record.name} ${record.labels.join(" ")}`.toLowerCase();
  return groups.every(group => [group, ...(translations[group] || [])].some(term => haystack.includes(term)));
}

function render() {
  const query = el("search-input").value;
  const found = records.filter(record => matches(record, query));
  el("gallery").replaceChildren(...found.map(record => {
    const button = document.createElement("button");
    button.className = "photo-card";
    button.type = "button";
    button.dataset.id = record.id;
    const img = document.createElement("img");
    img.src = URL.createObjectURL(record.image);
    img.alt = record.name || "Foto";
    img.onload = () => URL.revokeObjectURL(img.src);
    const label = document.createElement("span");
    label.textContent = record.labels[0] || "foto";
    button.append(img, label);
    button.addEventListener("click", () => showPhoto(record));
    return button;
  }));
  el("empty-state").hidden = records.length > 0;
  el("clear-button").hidden = records.length === 0;
  el("result-count").textContent = records.length === 0
    ? "Nog geen foto’s toegevoegd"
    : query ? `${found.length} van ${records.length} foto’s gevonden` : `${records.length} foto’s in je zoekbibliotheek`;
}

function showPhoto(record) {
  const image = el("dialog-image");
  image.src = URL.createObjectURL(record.image);
  image.onload = () => URL.revokeObjectURL(image.src);
  el("dialog-labels").textContent = `Herkend: ${record.labels.join(", ")}`;
  el("photo-dialog").showModal();
}

async function addPhotos(files) {
  if (!files.length) return;
  const wrap = el("progress-wrap");
  wrap.hidden = false;
  el("photo-input").disabled = true;
  try {
    const classifier = await loadModel();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      el("progress-text").textContent = `Foto ${i + 1} van ${files.length} analyseren…`;
      el("progress-bar").style.width = `${Math.round((i / files.length) * 100)}%`;
      const image = await thumbnail(file);
      const loaded = await blobImage(image);
      const predictions = await classifier.classify(loaded.img, 5);
      URL.revokeObjectURL(loaded.url);
      const record = {
        id: `${file.name}-${file.size}-${file.lastModified}`,
        name: file.name,
        image,
        labels: predictions.map(item => item.className.toLowerCase()),
        addedAt: Date.now(),
      };
      await dbPut(record);
      const old = records.findIndex(item => item.id === record.id);
      if (old >= 0) records[old] = record; else records.unshift(record);
      render();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    el("progress-bar").style.width = "100%";
    el("progress-text").textContent = `${files.length} foto’s verwerkt.`;
  } catch (error) {
    el("progress-text").textContent = `Het analyseren lukte niet: ${error.message}. Controleer je internetverbinding en probeer opnieuw.`;
  } finally {
    el("photo-input").disabled = false;
    el("photo-input").value = "";
  }
}

async function init() {
  records = (await dbAll()).sort((a, b) => b.addedAt - a.addedAt);
  render();
  el("photo-input").addEventListener("change", event => addPhotos([...event.target.files]));
  el("search-input").addEventListener("input", render);
  el("dialog-close").addEventListener("click", () => el("photo-dialog").close());
  el("photo-dialog").addEventListener("click", event => { if (event.target === el("photo-dialog")) el("photo-dialog").close(); });
  el("clear-button").addEventListener("click", async () => {
    if (!confirm("Alle lokaal opgeslagen voorbeelden en zoeklabels wissen? Je originele foto’s blijven behouden.")) return;
    await dbClear(); records = []; render();
  });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

window.addEventListener("DOMContentLoaded", init);
