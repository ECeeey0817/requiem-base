import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, onSnapshot, setDoc, updateDoc, addDoc, deleteDoc, collection, query, orderBy, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getDatabase, ref, onValue, onChildAdded, onDisconnect, set, remove, push } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import {
  APP_VERSION,
  ADMIN_PASSWORD,
  TEAM_COLORS,
  DEFAULT_PUBG_STATS,
  DEFAULT_ROLES,
  DEFAULT_ACTIVITY_PRESETS,
  DEFAULT_GAYA_PRESETS,
  DOODLE_PALETTE,
  BG_RATIO_W,
  BG_RATIO_H,
  PAD_X,
  PAD_TOP,
  PAD_BOT
} from "./presets.js?v=223b";

const firebaseConfig = {
  apiKey: "AIzaSyCYyYdI5uzv5Y0f8bnvH6CGU9dXBkS5aJY",
  authDomain: "requiem-base.firebaseapp.com",
  databaseURL: "https://requiem-base-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "requiem-base",
  storageBucket: "requiem-base.firebasestorage.app",
  messagingSenderId: "545871009365",
  appId: "1:545871009365:web:78602a30ac5d516956a6dc"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const rtdb = getDatabase(app);

const params = new URLSearchParams(window.location.search);
const roomId = params.get("room") || "default";
const pageJoinedAt = Date.now();
appVersionBadge.textContent = APP_VERSION;
footerVersion.textContent = APP_VERSION;
gayaDock.addEventListener("dblclick", (e) => e.preventDefault(), { passive: false });

const liveBgDoodleCanvas = document.getElementById("liveBgDoodleCanvas");
function resizeLiveBgCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  liveBgDoodleCanvas.width = Math.round(window.innerWidth * dpr);
  liveBgDoodleCanvas.height = Math.round(window.innerHeight * dpr);
  renderDoodleBackground();
}
window.addEventListener("resize", resizeLiveBgCanvas);
setTimeout(resizeLiveBgCanvas, 0);

let allowSplashDismiss = false;
window.dismissBootSplash = () => {
  if (!allowSplashDismiss) return;
  if (!bootSplash.classList.contains("fade-out")) {
    bootSplash.classList.add("fade-out");
    setTimeout(() => { bootSplash.style.display = "none"; }, 500);
  }
};

let fxParticles = [], fxAnimId = null;
function resizeFxCanvas() {
  fxCanvas.width = window.innerWidth;
  fxCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeFxCanvas);
resizeFxCanvas();

function launchConfetti(count = 85) {
  resizeFxCanvas();
  const colors = ["#f2a900", "#ffffff", "#ff6b2b", "#29b6f6", "#66bb6a", "#ffd54f"];
  const ox = window.innerWidth / 2, oy = window.innerHeight * 0.36;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 11;
    fxParticles.push({
      x: ox + (Math.random() - 0.5) * 140,
      y: oy + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 4,
      size: 4 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 14,
      life: 1,
      decay: 0.008 + Math.random() * 0.01
    });
  }
  if (!fxAnimId) stepFx();
}
function stepFx() {
  const ctx = fxCanvas.getContext("2d");
  ctx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  fxParticles = fxParticles.filter(p => p.life > 0);
  for (const p of fxParticles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.28;
    p.vx *= 0.99;
    p.rot += p.vrot;
    p.life -= p.decay;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.translate(p.x, p.y);
    ctx.rotate((p.rot * Math.PI) / 180);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
  if (fxParticles.length) fxAnimId = requestAnimationFrame(stepFx);
  else fxAnimId = null;
}

let userId = localStorage.getItem("rqb_userId");
if (!userId) {
  userId = Math.random().toString(36).slice(2, 10);
  localStorage.setItem("rqb_userId", userId);
}
let myName = localStorage.getItem("rqb_myName") || "";
let myRole = localStorage.getItem("rqb_myRole") || "";
let roleState = JSON.parse(localStorage.getItem("rqb_roleDayState") || "{}");
let stickersVisible = localStorage.getItem("rqb_stickersVisible") !== "0";
let placingStickerId = null;
let prevRoomStatus = null, lastMkRunId = null, mkAnimTimer = null;
let lastAmidaCelebratedKey = null;
let pollCountdownTimer = null, lastFinalizedPollId = null;
let lastShuffleRunId = null, shuffleStepTimers = [], shuffleSpinTimer = null;

let currentViewers = [], currentHostId = null, roomData = {};
let nameLocksMap = {}, myLockConfirmed = false;
let profilesMap = {}, activeProfileUid = null, profileEditDraft = null, profileEditMode = false;
let warSelectedUids = new Set(), warDraftTeams = [];
let amidaSlots = {}, amidaStrokes = {}, amidaLive = {}, amidaExcludeMode = false;
let doodleStrokes = {}, doodleLive = {}, myDoodleStrokeKeys = [];
let galleryItemsMap = {}, stickersMap = {}, pollVotes = {}, amidaAnimFrame = null;
let brushColor = "#ffffff", brushSize = 4, doodleEraserMode = false, doodleFocusMode = false;
let doodleHue = 0, doodleLight = 55;
let logoBrushColor = "#f2a900", logoBrushSize = 6, logoEraserMode = false, logoExpanded = false, logoFocusMode = false, logoNormStrokes = [], logoCurrentStroke = null;
let logoHue = 40, logoLight = 55;

const viewTransform = { doodle: { scale: 1, cx: 0.5, cy: 0.5 }, logo: { scale: 1, cx: 0.5, cy: 0.5 } };

const roomRef = doc(db, "rooms", roomId);
const roomPresenceRef = ref(rtdb, `presence/${roomId}`);
const nameLocksRef = ref(rtdb, `nameLocks/${roomId}`);
const profilesRef = ref(rtdb, `profiles/${roomId}`);
const stickersRef = ref(rtdb, `stickers/${roomId}`);
const hostRef = ref(rtdb, `host/${roomId}`);
const danmakuRef = ref(rtdb, `danmaku/${roomId}`);
const activityRef = ref(rtdb, `activity/${roomId}`);
const pollVotesRef = ref(rtdb, `pollVotes/${roomId}`);
const amidaSlotsRef = ref(rtdb, `amidaSlots/${roomId}`);
const amidaStrokesRef = ref(rtdb, `amidaStrokes/${roomId}`);
const amidaLiveRef = ref(rtdb, `amidaLive/${roomId}`);
const doodleStrokesRef = ref(rtdb, `doodleStrokes/${roomId}`);
const doodleLiveRef = ref(rtdb, `doodleLive/${roomId}`);
const galleryColRef = collection(db, "rooms", roomId, "gallery");
const requestColRef = collection(db, "rooms", roomId, "featureRequests");

window.openModal = (id) => document.getElementById(id).classList.remove("hidden");
window.closeModal = (id) => document.getElementById(id).classList.add("hidden");

// ===== 起動画面（キャッシュに名前があれば1タップ、同セッション内ならスキップ） =====
const enteredSessionKey = `rqb_entered_session_${roomId}`;

function syncBootSplashUI() {
  if (sessionStorage.getItem(enteredSessionKey) === "1") {
    allowSplashDismiss = true;
    bootSplash.style.display = "none";
    return;
  }
  if (myName) {
    bootNameWrap.classList.add("hidden");
    enterBaseBtn.textContent = `${myName} として参加する`;
  } else {
    bootNameWrap.classList.remove("hidden");
    enterBaseBtn.textContent = "参加する";
  }
}
syncBootSplashUI();

window.enterBase = () => {
  if (!myName) {
    const inputName = (bootNameInput.value || "").trim();
    if (!inputName) {
      alert("プレイヤー名を入力してください。");
      bootNameInput.focus();
      return;
    }
    myName = inputName;
    localStorage.setItem("rqb_myName", inputName);
    registerNameLock(inputName);
    renderPlayerCardUI();
    setupPresence(inputName);
  }

  // SE（AudioContext）を起こす
  ensureAudioCtx();
  playSe("lock");

  // 読み上げ（TTS）を実音声でしっかり起こす
  if ("speechSynthesis" in window) {
    try {
      if (!cachedJaVoice) loadJaVoice();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      const u = new SpeechSynthesisUtterance(`${myName}が参加しました`);
      u.lang = "ja-JP";
      u.rate = 1.15;
      u.volume = 0.85;
      if (cachedJaVoice) u.voice = cachedJaVoice;
      u.onend = () => { ttsUnlocked = true; };
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  // 他のメンバーにも1セッション1回だけ入室チャット通知
  const joinKey = `rqb_announced_join_${roomId}_${userId}`;
  if (!sessionStorage.getItem(joinKey)) {
    sessionStorage.setItem(joinKey, "1");
    sendDanmaku(`💬 ${myName}が参加しました`, "#a5d6a7", "custom");
  }

  sessionStorage.setItem(enteredSessionKey, "1");
  allowSplashDismiss = true;
  window.dismissBootSplash();
};

// ===== 誰かがミニゲームで遊んでいたら「プレイ中」バッジを出してジャンプ =====
const liveGamesBar = document.getElementById("liveGamesBar");
const GAME_META = [
  { key: "oldmaid", label: "ババ抜き", file: "./oldmaid.html", check: (v) => v && v.status === "playing" },
  { key: "uno", label: "UNO", file: "./uno.html", check: (v) => v && v.status === "playing" },
  { key: "sync", label: "以心伝心", file: "./sync.html", check: (v) => v && v.status === "answering" },
  { key: "clash", label: "数字かぶりNG", file: "./clash.html", check: (v) => v && v.status === "picking" && v.picks && Object.keys(v.picks).length > 0 }
];
const activeGamesMap = {};

function renderLiveGamesBar() {
  if (!liveGamesBar) return;
  const list = GAME_META.filter(g => activeGamesMap[g.key]);
  if (!list.length) {
    liveGamesBar.classList.add("hidden");
    liveGamesBar.innerHTML = "";
    return;
  }
  liveGamesBar.classList.remove("hidden");
  liveGamesBar.innerHTML = list.map(g =>
    `<button type="button" class="live-game-btn" onclick="location.href='${g.file}' + location.search">🟢 ${escapeHtml(g.label)} プレイ中！（参加）</button>`
  ).join("");
}

GAME_META.forEach(g => {
  onValue(ref(rtdb, `games/${g.key}/${roomId}`), (snap) => {
    activeGamesMap[g.key] = g.check(snap.val());
    renderLiveGamesBar();
  });
});

// ===== フリーコメント読み上げ =====
let ttsUnlocked = false, cachedJaVoice = null;
function loadJaVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  cachedJaVoice =
    voices.find(v => v.lang && v.lang.toLowerCase().startsWith("ja")) ||
    voices.find(v => v.name && /kyoko|otoya|siri|japanese|ja/i.test(v.name)) ||
    null;
  return cachedJaVoice;
}
if ("speechSynthesis" in window) {
  loadJaVoice();
  window.speechSynthesis.onvoiceschanged = loadJaVoice;
}
function unlockTts() {
  if (!("speechSynthesis" in window) || ttsUnlocked) return;
  try {
    loadJaVoice();
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(" ");
    u.lang = "ja-JP";
    u.volume = 0.01;
    u.rate = 2.0;
    if (cachedJaVoice) u.voice = cachedJaVoice;
    u.onend = () => { ttsUnlocked = true; };
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
["pointerdown", "touchstart", "keydown"].forEach(ev =>
  document.addEventListener(ev, unlockTts, { passive: true, capture: true })
);
function speakText(rawText) {
  if (!("speechSynthesis" in window)) return;
  const cleaned = String(rawText || "").replace(/^💬\s*/, "").replace(/[\u{1F300}-\u{1FAFF}]/gu, "").trim();
  if (!cleaned) return;
  try {
    if (!cachedJaVoice) loadJaVoice();
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const uttr = new SpeechSynthesisUtterance(cleaned);
    uttr.lang = "ja-JP";
    uttr.rate = 1.15;
    uttr.pitch = 1.0;
    uttr.volume = 1.0;
    if (cachedJaVoice) uttr.voice = cachedJaVoice;
    window.speechSynthesis.speak(uttr);
  } catch (e) {}
}

// ===== プロフィール＆レーダーチャート =====
onValue(profilesRef, (snap) => {
  profilesMap = snap.val() || {};
  if (!memberDirModal.classList.contains("hidden")) renderMemberDirectory();
  if (!warRoomModal.classList.contains("hidden")) renderWarRoom();
  if (!profileModal.classList.contains("hidden") && activeProfileUid && !profileEditMode) renderProfileView(activeProfileUid);
});
function getAllKnownUids() {
  const s = new Set();
  currentViewers.forEach(v => s.add(v.userId));
  Object.keys(nameLocksMap || {}).forEach(u => s.add(u));
  Object.keys(profilesMap || {}).forEach(u => s.add(u));
  if (userId && myName) s.add(userId);
  return [...s];
}
function getMemberDisplayName(uid) {
  const v = currentViewers.find(x => x.userId === uid);
  if (v?.name) return v.name;
  if (nameLocksMap[uid]?.name) return nameLocksMap[uid].name;
  if (profilesMap[uid]?.name) return profilesMap[uid].name;
  if (uid === userId && myName) return myName;
  return "メンバー";
}
function getMemberRole(uid) {
  const v = currentViewers.find(x => x.userId === uid);
  if (v?.role) return v.role;
  if (uid === userId && myRole) return myRole;
  return "";
}
function isMemberOnline(uid) { return currentViewers.some(v => v.userId === uid); }
function getProfileData(uid) {
  const p = profilesMap[uid] || {};
  const stats = Array.isArray(p.stats) && p.stats.length >= 3
    ? p.stats.map(s => ({ label: String(s.label || "項目"), value: Math.max(0, Math.min(100, Number(s.value) || 0)) }))
    : DEFAULT_PUBG_STATS.map(s => ({ ...s }));
  const avg = stats.length ? Math.round(stats.reduce((a, b) => a + b.value, 0) / stats.length) : 0;
  return { userId: uid, name: getMemberDisplayName(uid), avatar: p.avatar || "", bio: p.bio || "", stats, avg };
}
function setAvatarElement(el, avatarUrl, fallbackName) {
  el.innerHTML = avatarUrl
    ? `<img src="${avatarUrl}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;">`
    : (fallbackName || "?").slice(0, 1).toUpperCase();
}
function drawRadarChart(canvas, stats) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2 + 4, radius = Math.min(W, H) * 0.33, n = Math.max(3, stats.length);
  ctx.clearRect(0, 0, W, H);
  for (let level = 1; level <= 5; level++) {
    const r = (radius * level) / 5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = level === 5 ? "rgba(242,169,0,0.45)" : "rgba(255,255,255,0.12)";
    ctx.lineWidth = level === 5 ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#eceff1";
    ctx.fillText(stats[i].label.slice(0, 7), cx + Math.cos(a) * (radius + 26), cy + Math.sin(a) * (radius + 22));
  }
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const val = Math.max(0, Math.min(100, Number(stats[i].value) || 0)) / 100;
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    const x = cx + Math.cos(a) * (radius * val), y = cy + Math.sin(a) * (radius * val);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "rgba(242, 169, 0, 0.28)";
  ctx.fill();
  ctx.strokeStyle = "#f2a900";
  ctx.lineWidth = 2.5;
  ctx.stroke();
}
function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  return `rgba(${parseInt(h.slice(0, 2), 16) || 242}, ${parseInt(h.slice(2, 4), 16) || 169}, ${parseInt(h.slice(4, 6), 16) || 0}, ${alpha})`;
}
function drawOverlapRadarChart(canvas, members) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2 + 4, radius = Math.min(W, H) * 0.33;
  const labels = DEFAULT_PUBG_STATS.map(s => s.label), n = labels.length;
  ctx.clearRect(0, 0, W, H);
  for (let level = 1; level <= 5; level++) {
    const r = (radius * level) / 5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = level === 5 ? "rgba(242,169,0,0.45)" : "rgba(255,255,255,0.12)";
    ctx.lineWidth = level === 5 ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#eceff1";
    ctx.fillText(labels[i], cx + Math.cos(a) * (radius + 26), cy + Math.sin(a) * (radius + 22));
  }
  if (!members.length) {
    ctx.fillStyle = "#8c969c";
    ctx.fillText("上のリストからメンバーを選択", cx, cy);
    return;
  }
  members.slice(0, 6).forEach((m, mIdx) => {
    const color = TEAM_COLORS[mIdx % TEAM_COLORS.length];
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const found = m.stats.find(s => s.label === labels[i]);
      const val = (found ? found.value : m.avg) / 100;
      const a = -Math.PI / 2 + (Math.PI * 2 * i) / n;
      const x = cx + Math.cos(a) * (radius * val), y = cy + Math.sin(a) * (radius * val);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = hexToRgba(color, 0.16);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });
}
function renderWarTeams() {
  if (!warDraftTeams.length) {
    warTeamsGrid.innerHTML = `<span class="status-note">メンバーを選択して「戦力バランスで自動編成」を押してください。</span>`;
    warApplyTeamsBtn.classList.add("hidden");
    return;
  }
  warApplyTeamsBtn.classList.remove("hidden");
  warTeamsGrid.innerHTML = warDraftTeams.map((team, tIdx) => {
    const avg = team.length ? Math.round(team.reduce((a, b) => a + b.avg, 0) / team.length) : 0;
    const nextIdx = (tIdx + 1) % warDraftTeams.length;
    const rows = team.map((m, mIdx) =>
      `<div class="war-team-member"><span>${escapeHtml(m.name)} <small style="color:var(--pubg-yellow);">${m.avg}</small></span>${warDraftTeams.length > 1 ? `<button type="button" class="war-move-btn" onclick="moveWarMember(${tIdx}, ${mIdx}, ${nextIdx})">T${nextIdx + 1}へ</button>` : ""}</div>`
    ).join("");
    return `<div class="war-team-box" style="--team-color:${TEAM_COLORS[tIdx % TEAM_COLORS.length]}"><div class="team-header"><span>TEAM ${tIdx + 1}</span><span>平均 ${avg}</span></div>${rows || `<div class="status-note" style="margin:0;">なし</div>`}</div>`;
  }).join("");
}
window.renderWarRoom = () => {
  const sortMode = warSortSelect.value, list = getAllKnownUids().map(uid => getProfileData(uid));
  sortMode === "total_desc"
    ? list.sort((a, b) => b.avg - a.avg || a.name.localeCompare(b.name, "ja"))
    : list.sort((a, b) => a.name.localeCompare(b.name, "ja"));
  warMemberList.innerHTML = list.length ? list.map(m =>
    `<div class="war-member-row ${warSelectedUids.has(m.userId) ? "selected" : ""}" onclick="toggleWarSelect('${escapeAttr(m.userId)}')"><div class="war-member-left"><span>${warSelectedUids.has(m.userId) ? "☑" : "☐"}</span><span class="war-badge ${isMemberOnline(m.userId) ? "on" : ""}">${isMemberOnline(m.userId) ? "ON" : "OFF"}</span><span style="font-size:13px;font-weight:800;color:#fff;">${escapeHtml(m.name)}</span></div><span class="war-score">総合 ${m.avg}</span></div>`
  ).join("") : `<span class="status-note">登録されているメンバーがまだいません。</span>`;
  const selectedProfiles = list.filter(m => warSelectedUids.has(m.userId));
  drawOverlapRadarChart(warRoomRadarCanvas, selectedProfiles);
  warRadarLegend.innerHTML = selectedProfiles.slice(0, 6).map((m, idx) =>
    `<span class="war-legend-item"><span class="war-legend-dot" style="background:${TEAM_COLORS[idx % TEAM_COLORS.length]};"></span>${escapeHtml(m.name)} (${m.avg})</span>`
  ).join("");
  renderWarTeams();
};
window.openWarRoom = () => {
  if (document.activeElement !== warRoomMemoInput) warRoomMemoInput.value = roomData.warRoomMemo || "";
  if (!warSelectedUids.size) getAllKnownUids().slice(0, 4).forEach(uid => warSelectedUids.add(uid));
  renderWarRoom();
  openModal("warRoomModal");
};
window.toggleWarSelect = (uid) => { warSelectedUids.has(uid) ? warSelectedUids.delete(uid) : warSelectedUids.add(uid); renderWarRoom(); };
window.warSelectAll = () => { getAllKnownUids().forEach(uid => warSelectedUids.add(uid)); renderWarRoom(); };
window.warClearSelection = () => { warSelectedUids.clear(); renderWarRoom(); };
window.saveWarRoomMemo = async () => { await setDoc(roomRef, { warRoomMemo: warRoomMemoInput.value }, { merge: true }); playSe("lock"); alert("戦力会議メモを保存しました！"); };
window.autoBalanceWarTeams = () => {
  const selected = [...warSelectedUids].map(uid => getProfileData(uid));
  if (selected.length < 2) { alert("2人以上選択してください。"); return; }
  const count = Math.max(2, Math.min(selected.length, parseInt(warTeamCount.value, 10) || 2));
  selected.sort((a, b) => b.avg - a.avg);
  const teams = Array.from({ length: count }, () => []);
  selected.forEach((m) => { teams.sort((a, b) => a.reduce((s, x) => s + x.avg, 0) - b.reduce((s, x) => s + x.avg, 0)); teams[0].push(m); });
  warDraftTeams = teams;
  playSe("lock");
  renderWarTeams();
};
window.moveWarMember = (fromIdx, memberIdx, toIdx) => {
  const [m] = warDraftTeams[fromIdx].splice(memberIdx, 1);
  if (m) warDraftTeams[toIdx].push(m);
  renderWarTeams();
};
window.applyWarTeamsToResult = async () => {
  if (!warDraftTeams.length) return;
  const teamsObj = {};
  warDraftTeams.forEach((t, idx) => { teamsObj[`TEAM ${idx + 1}`] = t.map(m => m.name); });
  await setDoc(roomRef, { mode: "random", status: "done", teams: teamsObj, shuffleRunId: null, updatedAt: Date.now() }, { merge: true });
  closeModal("warRoomModal");
  playSe("fanfare");
  launchConfetti(80);
  teamResultCard.scrollIntoView({ behavior: "smooth", block: "center" });
};

function renderProfileView(uid) {
  const p = getProfileData(uid);
  profileModalTitle.textContent = `${p.name} のページ`;
  profileNameView.textContent = p.name;
  const role = getMemberRole(uid);
  profileRoleView.innerHTML = role ? `<span class="role-tag" style="margin-left:0;">${escapeHtml(role)}</span>` : "";
  profileBioView.textContent = p.bio || "まだ紹介文がありません。「編集する」から設定できます。";
  setAvatarElement(profileAvatarView, p.avatar, p.name);
  drawRadarChart(profileRadarCanvas, p.stats);
  profileStatSummary.innerHTML = p.stats.map(s => `<div class="stat-pill"><span>${escapeHtml(s.label)}</span><strong>${s.value}</strong></div>`).join("");
}
function renderProfileStatEditor() {
  if (!profileEditDraft) return;
  profileStatEditorList.innerHTML = profileEditDraft.stats.map((s, idx) =>
    `<div class="stat-edit-row"><input type="text" value="${escapeAttr(s.label)}" maxlength="10" oninput="updateDraftStatLabel(${idx}, this.value)"><input type="range" min="0" max="100" value="${s.value}" oninput="updateDraftStatVal(${idx}, this.value)"><span class="stat-val-badge" id="draftStatVal_${idx}">${s.value}</span><button type="button" class="role-chip-del" onclick="removeProfileStatRow(${idx})">×</button></div>`
  ).join("");
}
window.openProfileModal = (uid) => {
  const targetUid = uid || userId;
  if (!targetUid) return;
  activeProfileUid = targetUid;
  profileEditMode = false;
  profileViewArea.classList.remove("hidden");
  profileEditArea.classList.add("hidden");
  profileEditToggleBtn.textContent = "編集する";
  renderProfileView(targetUid);
  openModal("profileModal");
};
window.toggleProfileEditMode = () => {
  if (!activeProfileUid) return;
  if (profileEditMode) { cancelProfileEdit(); return; }
  const p = getProfileData(activeProfileUid);
  profileEditDraft = { avatar: p.avatar, bio: p.bio, stats: p.stats.map(s => ({ ...s })) };
  profileEditMode = true;
  profileViewArea.classList.add("hidden");
  profileEditArea.classList.remove("hidden");
  profileEditToggleBtn.textContent = "閲覧に戻る";
  profileBioInput.value = profileEditDraft.bio;
  setAvatarElement(profileAvatarEditPreview, profileEditDraft.avatar, p.name);
  renderProfileStatEditor();
};
window.cancelProfileEdit = () => {
  profileEditMode = false;
  profileEditDraft = null;
  profileViewArea.classList.remove("hidden");
  profileEditArea.classList.add("hidden");
  profileEditToggleBtn.textContent = "編集する";
  if (activeProfileUid) renderProfileView(activeProfileUid);
};
window.updateDraftStatLabel = (idx, val) => { if (profileEditDraft?.stats[idx]) profileEditDraft.stats[idx].label = val; };
window.updateDraftStatVal = (idx, val) => {
  const num = Math.max(0, Math.min(100, Number(val) || 0));
  if (profileEditDraft?.stats[idx]) profileEditDraft.stats[idx].value = num;
  const b = document.getElementById(`draftStatVal_${idx}`);
  if (b) b.textContent = num;
};
window.addProfileStatRow = () => {
  if (!profileEditDraft || profileEditDraft.stats.length >= 10) return;
  profileEditDraft.stats.push({ label: "新項目", value: 50 });
  renderProfileStatEditor();
};
window.removeProfileStatRow = (idx) => {
  if (!profileEditDraft || profileEditDraft.stats.length <= 3) return;
  profileEditDraft.stats.splice(idx, 1);
  renderProfileStatEditor();
};
window.resetProfileStatsDefault = () => {
  if (!profileEditDraft) return;
  profileEditDraft.stats = DEFAULT_PUBG_STATS.map(s => ({ ...s }));
  renderProfileStatEditor();
};
window.clearProfileAvatarDraft = () => {
  if (!profileEditDraft) return;
  profileEditDraft.avatar = "";
  setAvatarElement(profileAvatarEditPreview, "", getMemberDisplayName(activeProfileUid));
};
window.onProfileAvatarPicked = (e) => {
  const file = e.target.files?.[0];
  if (!file || !profileEditDraft) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext("2d"), m = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, 160, 160);
      profileEditDraft.avatar = c.toDataURL("image/jpeg", 0.78);
      setAvatarElement(profileAvatarEditPreview, profileEditDraft.avatar, getMemberDisplayName(activeProfileUid));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
  e.target.value = "";
};
window.saveProfileEdit = async () => {
  if (!activeProfileUid || !profileEditDraft) return;
  const stats = profileEditDraft.stats.map(s => ({ label: (s.label || "項目").trim().slice(0, 10) || "項目", value: Math.max(0, Math.min(100, Number(s.value) || 0)) }));
  const payload = { userId: activeProfileUid, name: getMemberDisplayName(activeProfileUid), avatar: profileEditDraft.avatar || "", bio: profileBioInput.value.trim(), stats, updatedAt: Date.now() };
  await set(ref(rtdb, `profiles/${roomId}/${activeProfileUid}`), payload);
  profilesMap[activeProfileUid] = payload;
  cancelProfileEdit();
  playSe("lock");
};
function renderMemberDirectory() {
  const uids = getAllKnownUids().sort((a, b) => getMemberDisplayName(a).localeCompare(getMemberDisplayName(b), "ja"));
  memberDirGrid.innerHTML = uids.length ? uids.map(uid => {
    const p = getProfileData(uid), role = getMemberRole(uid);
    const av = p.avatar ? `<img class="member-dir-avatar" src="${p.avatar}" alt="">` : `<div class="member-dir-avatar">${escapeHtml(p.name.slice(0, 1).toUpperCase())}</div>`;
    return `<div class="member-dir-card" onclick="closeModal('memberDirModal'); openProfileModal('${escapeAttr(uid)}')">${av}<div style="font-size:13px;font-weight:800;color:#fff;">${escapeHtml(p.name)}</div><div style="font-size:10px;color:var(--text-muted);margin-top:2px;">総合 ${p.avg}</div>${role ? `<div style="margin-top:3px;"><span class="role-tag" style="margin-left:0;">${escapeHtml(role)}</span></div>` : ""}</div>`;
  }).join("") : `<span class="status-note">まだ登録メンバーがいません。</span>`;
}
window.openMemberDirectory = () => { renderMemberDirectory(); openModal("memberDirModal"); };

// ===== ステッカー・スタンプ・SE・コメント =====
function updateStickersVisibleUI() {
  document.body.classList.toggle("stickers-hidden", !stickersVisible);
  stickerToggleLabel.textContent = `ステッカー表示：${stickersVisible ? "ON" : "OFF"}`;
}
updateStickersVisibleUI();
window.toggleStickersVisible = () => { stickersVisible = !stickersVisible; localStorage.setItem("rqb_stickersVisible", stickersVisible ? "1" : "0"); updateStickersVisibleUI(); };
window.clearAllStickers = async () => { if (confirm("画面に貼られているステッカーをすべて剥がしますか？")) { await remove(stickersRef); closeModal("menuModal"); } };
window.startStickerPlacement = (id) => {
  if (!galleryItemsMap[id]) return;
  placingStickerId = id;
  stickersVisible = true;
  updateStickersVisibleUI();
  closeModal("galleryModal");
  closeModal("galleryPreviewModal");
  document.body.classList.add("sticker-placing");
  stickerPlaceBanner.classList.remove("hidden");
};
window.cancelStickerPlacement = () => { placingStickerId = null; document.body.classList.remove("sticker-placing"); stickerPlaceBanner.classList.add("hidden"); };
window.removeSticker = (key) => remove(ref(rtdb, `stickers/${roomId}/${key}`));
document.addEventListener("click", (e) => {
  if (!placingStickerId || e.target.closest("#stickerPlaceBanner") || e.target.closest(".modal-overlay:not(.hidden)")) return;
  const item = galleryItemsMap[placingStickerId];
  if (!item?.image) { cancelStickerPlacement(); return; }
  push(stickersRef, {
    image: item.image,
    xPct: Math.max(8, Math.min(92, (e.pageX / Math.max(1, window.innerWidth)) * 100)),
    yPx: Math.max(48, e.pageY),
    rot: (Math.random() * 18 - 9).toFixed(1),
    by: myName || "メンバー",
    createdAt: Date.now()
  });
  playSe("lock");
  cancelStickerPlacement();
}, true);
onValue(stickersRef, (snap) => {
  stickersMap = snap.val() || {};
  stickerLayer.innerHTML = Object.entries(stickersMap).map(([key, s]) =>
    s?.image ? `<div class="sticker-item" style="left:${s.xPct || 50}%;top:${s.yPx || 120}px;--rot:${s.rot || 0}deg;"><img src="${s.image}" alt="Sticker"><button class="sticker-del" onclick="event.stopPropagation();removeSticker('${escapeAttr(key)}')">×</button></div>` : ""
  ).join("");
});
window.sendStampDanmaku = (id) => {
  const item = galleryItemsMap[id];
  if (!item?.image) return;
  const r = push(danmakuRef);
  set(r, { kind: "image", image: item.image, by: myName || item.by || "", ts: Date.now() });
  setTimeout(() => remove(r), 10000);
  closeModal("galleryModal");
  closeModal("galleryPreviewModal");
};

let audioCtx = null;
function ensureAudioCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}
["pointerdown", "touchstart", "keydown"].forEach(ev =>
  document.addEventListener(ev, () => ensureAudioCtx(), { passive: true, capture: true })
);
function playTone(ctx, freq, startOffset, duration, type = "triangle", volume = 0.14) {
  const now = ctx.currentTime + startOffset, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}
function playSe(kind) {
  const ctx = ensureAudioCtx();
  if (!ctx || ctx.state !== "running") return;
  if (kind === "tick") playTone(ctx, 740, 0, 0.045, "square", 0.06);
  else if (kind === "lock") { playTone(ctx, 660, 0, 0.09, "triangle", 0.14); playTone(ctx, 990, 0.06, 0.16, "triangle", 0.16); }
  else if (kind === "start") { playTone(ctx, 440, 0, 0.08, "triangle", 0.12); playTone(ctx, 554, 0.07, 0.08, "triangle", 0.12); playTone(ctx, 659, 0.14, 0.18, "triangle", 0.14); }
  else if (kind === "fanfare") { playTone(ctx, 523.25, 0, 0.11, "triangle", 0.16); playTone(ctx, 659.25, 0.11, 0.11, "triangle", 0.16); playTone(ctx, 783.99, 0.22, 0.11, "triangle", 0.16); playTone(ctx, 1046.5, 0.34, 0.42, "triangle", 0.18); }
  else if (kind === "chime") { playTone(ctx, 1318.5, 0, 0.55, "sine", 0.14); playTone(ctx, 1975.5, 0.01, 0.35, "sine", 0.06); }
}

const activeOffscreen = new Map();
let lastActivityEmit = {};
function emitActivity(sectionId, label) {
  const now = Date.now();
  if (lastActivityEmit[sectionId] && now - lastActivityEmit[sectionId] < 1200) return;
  lastActivityEmit[sectionId] = now;
  const r = push(activityRef);
  set(r, { sectionId, label, by: myName || "メンバー", uid: userId, ts: now });
  setTimeout(() => remove(r), 7000);
}
onChildAdded(activityRef, (snap) => {
  const v = snap.val();
  if (!v?.sectionId || v.uid === userId || (v.ts && v.ts < pageJoinedAt - 1500)) return;
  activeOffscreen.set(v.sectionId, { ...v, expiresAt: Date.now() + 5500 });
  renderActivityNav();
});
function renderActivityNav() {
  const now = Date.now(), tops = [], bots = [];
  for (const [secId, info] of activeOffscreen.entries()) {
    if (info.expiresAt < now) { activeOffscreen.delete(secId); continue; }
    const el = document.getElementById(secId);
    if (!el || el.classList.contains("hidden")) continue;
    const rect = el.getBoundingClientRect();
    if (rect.bottom < 40) tops.push(info);
    else if (rect.top > window.innerHeight - 100) bots.push(info);
  }
  const mkHtml = (arr, arrow) => arr.slice(-2).map(it =>
    `<button class="activity-pill" onclick="jumpToSection('${escapeAttr(it.sectionId)}')"><span class="dir">${arrow}</span>${escapeHtml(it.by)} ${escapeHtml(it.label)}</button>`
  ).join("");
  activityNavTop.innerHTML = mkHtml(tops, "↑");
  activityNavBottom.innerHTML = mkHtml(bots, "↓");
}
window.jumpToSection = (id) => { document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }); activeOffscreen.delete(id); renderActivityNav(); };
window.addEventListener("scroll", () => renderActivityNav(), { passive: true });
setInterval(renderActivityNav, 1200);

// ===== 名前・ロック・エラー =====
function hslToHex(h, s = 95, l = 55) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  const x = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${x(f(0))}${x(f(8))}${x(f(4))}`;
}
function syncHslUI(target, hexColor) {
  if (target === "logo") {
    logoColorPreview.style.background = hexColor;
    logoLightSlider.style.setProperty("--hue-color", hslToHex(logoHue, 95, 50));
    logoHueSlider.value = String(logoHue);
    logoLightSlider.value = String(logoLight);
  } else {
    doodleColorPreviewExpand.style.background = hexColor;
    const hh = hslToHex(doodleHue, 95, 50);
    doodleLightExpand.style.setProperty("--hue-color", hh);
    doodleHueExpand.value = String(doodleHue);
    doodleLightExpand.value = String(doodleLight);
  }
}
window.onHslSliderChange = (target, hue, lightness) => {
  if (target === "logo") {
    if (hue !== null) logoHue = Number(hue) || 0;
    if (lightness !== null) logoLight = Number(lightness) || 55;
    const hex = hslToHex(logoHue, 95, logoLight);
    logoEraserMode = false; logoBrushColor = hex; syncLogoToolbarUI(); syncHslUI("logo", hex);
  } else {
    if (hue !== null) doodleHue = Number(hue) || 0;
    if (lightness !== null) doodleLight = Number(lightness) || 55;
    const hex = hslToHex(doodleHue, 95, doodleLight);
    doodleEraserMode = false; brushColor = hex; syncDoodleToolbarUI(); syncHslUI("doodle", hex);
  }
};
syncHslUI("doodle", brushColor);
syncHslUI("logo", logoBrushColor);

function renderPlayerCardUI() {
  if (myName) {
    playerCard.classList.add("slim");
    playerRegisterArea.classList.add("hidden");
    playerSlimArea.classList.remove("hidden");
    playerSlimName.textContent = myName;
  } else {
    playerCard.classList.remove("slim");
    playerRegisterArea.classList.remove("hidden");
    playerSlimArea.classList.add("hidden");
    myNameInput.value = "";
  }
  updateMyRoleUI();
}
function getTodayKey() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}
function isRolledToday() { return roleState.date === getTodayKey() && !!roleState.rolledToday; }
function saveRoleState() { localStorage.setItem("rqb_roleDayState", JSON.stringify(roleState)); }
function updateMyRoleUI() {
  const locked = isRolledToday() && !!myRole;
  myRoleDisplay.textContent = myRole || "未設定";
  rollRoleBtn.disabled = isRolledToday();
  clearRoleBtn.disabled = locked;
  roleLockNote.textContent = locked
    ? "本日分の通り名は確定済み（翌日から変更可）"
    : (isRolledToday() ? "本日の通り名ガチャは使用済み（翌日から再抽選可）" : "1日1回まで回せます（設定した日は外せません）");
}
function registerNameLock(name) {
  if (!name) return;
  myLockConfirmed = true;
  set(ref(rtdb, `nameLocks/${roomId}/${userId}`), { userId, name, updatedAt: Date.now() }).catch(() => {});
}
window.saveMyName = () => {
  if (myName) { alert("名前はロックされています。"); return; }
  const name = myNameInput.value.trim();
  if (!name) return;
  if (!confirm(`プレイヤー名を「${name}」で確定しますか？`)) return;
  myName = name;
  localStorage.setItem("rqb_myName", name);
  registerNameLock(name);
  renderPlayerCardUI();
  syncBootSplashUI();
  setupPresence(name);
};
function renderNameUnlockList() {
  const entries = Object.entries(nameLocksMap || {})
    .map(([uid, v]) => ({ userId: uid, name: v?.name || "(不明)", updatedAt: v?.updatedAt || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, "ja"));
  nameUnlockList.innerHTML = entries.length
    ? entries.map(item =>
      `<div class="unlock-row"><div class="unlock-info"><div class="unlock-name">${escapeHtml(item.name)}${item.userId === userId ? "（この端末）" : ""}</div><div class="unlock-meta">ID: ${escapeHtml(item.userId)}</div></div><button class="btn-unlock-one" onclick="unlockTargetName('${escapeAttr(item.userId)}','${escapeAttr(item.name)}')">解除</button></div>`
    ).join("")
    : `<span class="status-note">ロック登録なし</span>`;
}
window.openNameUnlockManager = () => {
  if (prompt("管理者パスワード：") !== ADMIN_PASSWORD) { alert("パスワードが違います。"); return; }
  closeModal("menuModal");
  renderNameUnlockList();
  openModal("nameUnlockModal");
};
window.unlockTargetName = async (targetUid, targetName) => {
  if (!confirm(`「${targetName}」のロックを解除しますか？`)) return;
  await remove(ref(rtdb, `nameLocks/${roomId}/${targetUid}`));
  await remove(ref(rtdb, `presence/${roomId}/${targetUid}`));
};
onValue(nameLocksRef, (snap) => {
  nameLocksMap = snap.val() || {};
  if (myName && !nameLocksMap[userId]) {
    if (myLockConfirmed) {
      myLockConfirmed = false;
      myName = "";
      localStorage.removeItem("rqb_myName");
      remove(ref(rtdb, `presence/${roomId}/${userId}`)).catch(() => {});
      renderPlayerCardUI();
      syncBootSplashUI();
      alert("管理者によって名前のロックが解除されました。");
    } else registerNameLock(myName);
  } else if (myName) myLockConfirmed = true;
  if (!nameUnlockModal.classList.contains("hidden")) renderNameUnlockList();
});
async function reportError(context, err) {
  const code = "RQB-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  errorCodeBadge.textContent = code;
  errorDetailText.textContent = `発生箇所: ${context} / 詳細: ${err?.message || String(err || "Unknown")}`;
  openModal("errorModal");
  try { await addDoc(collection(db, "errorLogs"), { code, version: APP_VERSION, roomId, context, userId, createdAt: Date.now() }); } catch (e) {}
}
window.addEventListener("error", (e) => reportError("window.error", e.error || e.message));
window.addEventListener("unhandledrejection", (e) => reportError("unhandledrejection", e.reason));

// ===== キャンバスズーム・ロゴ装飾・お絵かき（08カードなし＆背景比率固定） =====
function clampViewPan(vt) { const h = 0.5 / vt.scale; vt.cx = Math.max(h, Math.min(1 - h, vt.cx)); vt.cy = Math.max(h, Math.min(1 - h, vt.cy)); }
function screenToViewNorm(canvas, clientX, clientY, vt) {
  const r = canvas.getBoundingClientRect();
  const sx = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
  const sy = Math.max(0, Math.min(1, (clientY - r.top) / Math.max(1, r.height)));
  const span = 1 / vt.scale;
  return { x: Math.max(0, Math.min(1, vt.cx + (sx - 0.5) * span)), y: Math.max(0, Math.min(1, vt.cy + (sy - 0.5) * span)) };
}
function applyViewTransformToCtx(ctx, W, H, vt) {
  ctx.translate(W / 2, H / 2);
  ctx.scale(vt.scale, vt.scale);
  ctx.translate(-vt.cx * W, -vt.cy * H);
}
function updateViewLabels() {
  doodleViewLabel.textContent = `表示倍率: ${viewTransform.doodle.scale.toFixed(1)}x`;
  logoViewLabel.textContent = `表示倍率: ${viewTransform.logo.scale.toFixed(1)}x`;
}
window.resetDoodleView = () => { viewTransform.doodle = { scale: 1, cx: 0.5, cy: 0.5 }; updateViewLabels(); renderDoodleAll(); };
window.resetLogoView = () => { viewTransform.logo = { scale: 1, cx: 0.5, cy: 0.5 }; updateViewLabels(); drawLogoOutlineGuide(); redrawLogoPaint(); };
function attachTwoFingerPanZoom(canvas, vtKey, onRedraw) {
  const pointers = new Map();
  let prevCenter = null, prevDist = null;
  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      prevCenter = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      prevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      const pts = [...pointers.values()];
      const center = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const vt = viewTransform[vtKey], r = canvas.getBoundingClientRect();
      if (prevDist && dist > 10) vt.scale = Math.max(1, Math.min(4, vt.scale * (dist / prevDist)));
      if (prevCenter && r.width > 0 && r.height > 0) {
        vt.cx -= (center.x - prevCenter.x) / r.width / vt.scale;
        vt.cy -= (center.y - prevCenter.y) / r.height / vt.scale;
      }
      clampViewPan(vt);
      prevCenter = center;
      prevDist = dist;
      updateViewLabels();
      onRedraw();
    }
  });
  const rel = (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) { prevCenter = null; prevDist = null; } };
  canvas.addEventListener("pointerup", rel);
  canvas.addEventListener("pointercancel", rel);
  return () => pointers.size >= 2;
}
function fitCanvasToRatio(canvas, ratioW, ratioH, maxHeightRatio = 0.54) {
  const box = canvas.parentElement;
  if (!box) return;
  const rect = box.getBoundingClientRect();
  const availW = Math.max(240, (rect.width || window.innerWidth) - 16);
  const availH = Math.max(120, Math.min((rect.height || window.innerHeight * maxHeightRatio), window.innerHeight * maxHeightRatio));
  let cssW = availW, cssH = cssW * (ratioH / ratioW);
  if (cssH > availH) { cssH = availH; cssW = cssH * (ratioW / ratioH); }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
  canvas.style.margin = "0 auto";
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
}

const logoGuideCanvas = document.getElementById("logoGuideCanvas");
const logoPaintCanvas = document.getElementById("logoPaintCanvas");
let logoDrawing = false;
const isLogoMultiTouch = attachTwoFingerPanZoom(logoPaintCanvas, "logo", () => { drawLogoOutlineGuide(); redrawLogoPaint(); });
function syncLogoToolbarUI() {
  document.querySelectorAll(".logo-color-btn").forEach(b => b.classList.toggle("active", !logoEraserMode && b.dataset.color === logoBrushColor));
  logoEraserBtn.classList.toggle("active", logoEraserMode);
}
function renderLogoPalette() {
  logoPaletteGrid.innerHTML = DOODLE_PALETTE.map(hex =>
    `<button type="button" class="color-btn logo-color-btn" data-color="${hex}" style="background:${hex};" onclick="setLogoBrush('${hex}')"></button>`
  ).join("");
  syncLogoToolbarUI();
}
renderLogoPalette();
function renderLogoGuideTo(ctx, W, H, useVT) {
  const s = W / 520;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (useVT) applyViewTransformToCtx(ctx, W, H, viewTransform.logo);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${54 * s}px sans-serif`;
  ctx.strokeStyle = "rgba(236,239,241,0.65)";
  ctx.lineWidth = 2.5 * s;
  ctx.strokeText("ReQuiEm Base", W / 2, H / 2 - 6 * s);
  ctx.restore();
}
function renderLogoStrokesTo(ctx, W, H, useVT, inc) {
  const s = W / 520;
  ctx.save();
  if (useVT) applyViewTransformToCtx(ctx, W, H, viewTransform.logo);
  const all = inc && logoCurrentStroke ? [...logoNormStrokes, logoCurrentStroke] : logoNormStrokes;
  all.forEach(st => {
    if (!st?.pts?.length) return;
    ctx.save();
    ctx.globalCompositeOperation = st.erase ? "destination-out" : "source-over";
    ctx.strokeStyle = st.color;
    ctx.lineWidth = (st.erase ? st.size * 2.2 : st.size) * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(st.pts[0].x * W, st.pts[0].y * H);
    for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i].x * W, st.pts[i].y * H);
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}
function drawLogoOutlineGuide() {
  renderLogoGuideTo(logoGuideCanvas.getContext("2d"), logoGuideCanvas.width, logoGuideCanvas.height, logoExpanded || logoFocusMode || viewTransform.logo.scale > 1);
}
function redrawLogoPaint() {
  const ctx = logoPaintCanvas.getContext("2d");
  ctx.clearRect(0, 0, logoPaintCanvas.width, logoPaintCanvas.height);
  renderLogoStrokesTo(ctx, logoPaintCanvas.width, logoPaintCanvas.height, logoExpanded || logoFocusMode || viewTransform.logo.scale > 1, true);
}
function syncLogoCanvasSize() {
  const wrap = logoPaintCanvas.parentElement;
  if (!wrap) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = wrap.getBoundingClientRect();
  const w = Math.max(320, Math.round((r.width || 520) * dpr)), h = Math.round(w * (140 / 520));
  [logoGuideCanvas, logoPaintCanvas].forEach(c => { c.width = w; c.height = h; });
  drawLogoOutlineGuide();
  redrawLogoPaint();
}
window.openLogoEditor = () => { openModal("logoEditorModal"); requestAnimationFrame(() => requestAnimationFrame(syncLogoCanvasSize)); };
window.closeLogoEditor = () => { logoExpanded = logoFocusMode = false; logoEditorModal.classList.remove("fullscreen-modal", "draw-focus"); closeModal("logoEditorModal"); };
window.toggleLogoExpand = () => { logoExpanded = logoEditorModal.classList.toggle("fullscreen-modal"); logoExpandBtn.textContent = logoExpanded ? "縮小" : "拡大"; requestAnimationFrame(syncLogoCanvasSize); };
window.toggleLogoDrawFocus = () => { logoFocusMode = logoEditorModal.classList.toggle("draw-focus"); logoFocusBtn.textContent = logoFocusMode ? "通常枠" : "書く枠を拡大"; requestAnimationFrame(syncLogoCanvasSize); };
window.undoLogoPaint = () => { if (logoNormStrokes.length) { logoNormStrokes.pop(); redrawLogoPaint(); } };
window.setLogoBrush = (c) => { logoEraserMode = false; logoBrushColor = c; syncLogoToolbarUI(); syncHslUI("logo", c); };
window.toggleLogoEraser = () => { logoEraserMode = !logoEraserMode; syncLogoToolbarUI(); };
window.setLogoSize = (size) => { logoBrushSize = size; };
window.clearLogoPaint = () => { logoNormStrokes = []; logoCurrentStroke = null; redrawLogoPaint(); };
logoPaintCanvas.addEventListener("pointerdown", (e) => {
  if (isLogoMultiTouch()) return;
  logoDrawing = true;
  const pt = screenToViewNorm(logoPaintCanvas, e.clientX, e.clientY, viewTransform.logo);
  logoCurrentStroke = { color: logoBrushColor, size: logoBrushSize, erase: logoEraserMode, pts: [pt] };
  logoPaintCanvas.setPointerCapture(e.pointerId);
  redrawLogoPaint();
});
logoPaintCanvas.addEventListener("pointermove", (e) => {
  if (!logoDrawing || !logoCurrentStroke || isLogoMultiTouch()) return;
  logoCurrentStroke.pts.push(screenToViewNorm(logoPaintCanvas, e.clientX, e.clientY, viewTransform.logo));
  redrawLogoPaint();
});
const finishLogoDraw = () => {
  if (!logoDrawing) return;
  logoDrawing = false;
  if (logoCurrentStroke?.pts?.length) logoNormStrokes.push(logoCurrentStroke);
  logoCurrentStroke = null;
  redrawLogoPaint();
};
logoPaintCanvas.addEventListener("pointerup", finishLogoDraw);
logoPaintCanvas.addEventListener("pointercancel", finishLogoDraw);
window.applyLogoArtToRoom = async () => {
  const out = document.createElement("canvas");
  out.width = 520;
  out.height = 140;
  const octx = out.getContext("2d");
  renderLogoGuideTo(octx, 520, 140, false);
  renderLogoStrokesTo(octx, 520, 140, false, false);
  await setDoc(roomRef, { logoArt: { image: out.toDataURL("image/png"), by: myName || "メンバー", savedAt: Date.now() } }, { merge: true });
  closeLogoEditor();
};
window.resetRoomLogoArt = async () => {
  if (confirm("初期ロゴに戻しますか？")) {
    await setDoc(roomRef, { logoArt: null }, { merge: true });
    clearLogoPaint();
    closeLogoEditor();
  }
};
function renderHeaderLogoArt(art) {
  if (art?.image) {
    customLogoImg.src = art.image;
    customLogoMeta.textContent = `Logo By: ${art.by || "メンバー"}`;
    customLogoBox.classList.remove("hidden");
    defaultLogoBox.classList.add("hidden");
  } else {
    customLogoBox.classList.add("hidden");
    defaultLogoBox.classList.remove("hidden");
  }
}

const doodleExpandCanvas = document.getElementById("doodleExpandCanvas");
let doodleDrawing = false, doodleCurrentPts = [], lastDoodleSync = 0;
const isDoodleMultiTouch = attachTwoFingerPanZoom(doodleExpandCanvas, "doodle", () => renderDoodleAll());
function syncDoodleToolbarUI() {
  document.querySelectorAll(".doodle-color-btn").forEach(b => b.classList.toggle("active", !doodleEraserMode && b.dataset.color === brushColor));
  document.getElementById("doodleEraserExpand")?.classList.toggle("active", doodleEraserMode);
}
function renderDoodlePalettes() {
  doodlePaletteExpand.innerHTML = DOODLE_PALETTE.map(hex =>
    `<button type="button" class="color-btn doodle-color-btn" data-color="${hex}" style="background:${hex};" onclick="setBrushColor('${hex}')"></button>`
  ).join("");
  syncDoodleToolbarUI();
}
window.setBrushColor = (c) => { doodleEraserMode = false; brushColor = c; syncDoodleToolbarUI(); syncHslUI("doodle", c); };
window.toggleDoodleEraser = () => { doodleEraserMode = !doodleEraserMode; syncDoodleToolbarUI(); };
window.setBrushSize = (size, btn) => {
  brushSize = size;
  document.querySelectorAll(".doodle-size-btn").forEach(b => b.classList.toggle("active", b.textContent === btn.textContent));
};
renderDoodlePalettes();
function getActiveStrokeStyle() { return doodleEraserMode ? { color: "#0d0f10", size: brushSize * 2.4 } : { color: brushColor, size: brushSize }; }
function toNormPts(pts, W, H) { return (pts || []).map(p => ({ x: p.x > 1 ? p.x / W : p.x, y: p.y > 1 ? p.y / H : p.y })); }
function drawNormPolyline(ctx, pts, color, width, isDotFlag = false) {
  if (!pts?.length) return;
  const W = ctx.canvas.width, H = ctx.canvas.height, npts = toNormPts(pts, W, H);
  if (isDotFlag || npts.length === 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(npts[0].x * W, npts[0].y * H, Math.max(2, width / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(npts[0].x * W, npts[0].y * H);
  for (let i = 1; i < npts.length; i++) ctx.lineTo(npts[i].x * W, npts[i].y * H);
  ctx.stroke();
}
function drawNormPolylineFit(ctx, pts, color, width, isDotFlag, rect) {
  if (!pts?.length || !rect) return;
  const npts = toNormPts(pts, BG_RATIO_W, BG_RATIO_H);
  const mapX = (nx) => rect.x + nx * rect.w;
  const mapY = (ny) => rect.y + ny * rect.h;
  if (isDotFlag || npts.length === 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mapX(npts[0].x), mapY(npts[0].y), Math.max(2, width / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(mapX(npts[0].x), mapY(npts[0].y));
  for (let i = 1; i < npts.length; i++) ctx.lineTo(mapX(npts[i].x), mapY(npts[i].y));
  ctx.stroke();
}
function drawAuthorTag(ctx, pt, name) {
  if (!pt || !name) return;
  ctx.save();
  ctx.font = "bold 11px sans-serif";
  ctx.fillStyle = "#f2a900";
  ctx.fillText(name, pt.x + 8, pt.y - 8);
  ctx.restore();
}
function attachDoodleEvents(canvas) {
  canvas.addEventListener("pointerdown", (e) => {
    if (isDoodleMultiTouch()) return;
    doodleDrawing = true;
    doodleCurrentPts = [screenToViewNorm(canvas, e.clientX, e.clientY, viewTransform.doodle)];
    canvas.setPointerCapture(e.pointerId);
    renderDoodleAll();
    emitActivity("quickDoodleBtn", "がお絵かきしてます");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!doodleDrawing || isDoodleMultiTouch()) return;
    doodleCurrentPts.push(screenToViewNorm(canvas, e.clientX, e.clientY, viewTransform.doodle));
    renderDoodleAll();
    if (Date.now() - lastDoodleSync > 60) {
      lastDoodleSync = Date.now();
      const st = getActiveStrokeStyle();
      set(ref(rtdb, `doodleLive/${roomId}/${userId}`), { points: doodleCurrentPts, color: st.color, size: st.size, by: myName || "メンバー" });
    }
  });
  const finish = () => {
    if (!doodleDrawing) return;
    doodleDrawing = false;
    remove(ref(rtdb, `doodleLive/${roomId}/${userId}`));
    if (doodleCurrentPts.length) {
      const st = getActiveStrokeStyle();
      const r = push(doodleStrokesRef, { points: doodleCurrentPts, color: st.color, size: st.size, by: myName || "メンバー", uid: userId });
      myDoodleStrokeKeys.push(r.key);
    }
    doodleCurrentPts = [];
    renderDoodleAll();
  };
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
}
attachDoodleEvents(doodleExpandCanvas);
window.undoDoodle = () => {
  while (myDoodleStrokeKeys.length) {
    const k = myDoodleStrokeKeys.pop();
    if (k && doodleStrokes[k]) { remove(ref(rtdb, `doodleStrokes/${roomId}/${k}`)); return; }
  }
};
onValue(doodleStrokesRef, (s) => { doodleStrokes = s.val() || {}; renderDoodleAll(); });
onValue(doodleLiveRef, (s) => { doodleLive = s.val() || {}; renderDoodleAll(); });
function getDoodleAuthors() { const s = new Set(); Object.values(doodleStrokes).forEach(v => v.by && s.add(v.by)); return [...s]; }

// 縦持ちでも 520:220 比率を保ったまま中央に反映
function renderDoodleBackground() {
  const ctx = liveBgDoodleCanvas.getContext("2d");
  const W = liveBgDoodleCanvas.width, H = liveBgDoodleCanvas.height;
  if (!W || !H) return;
  ctx.clearRect(0, 0, W, H);

  const targetRatio = BG_RATIO_W / BG_RATIO_H;
  const screenRatio = W / H;
  let drawW = W, drawH = H;
  if (screenRatio > targetRatio) drawW = H * targetRatio;
  else drawH = W / targetRatio;

  const rect = { x: (W - drawW) / 2, y: (H - drawH) / 2, w: drawW, h: drawH };
  const scale = Math.max(1, drawW / BG_RATIO_W);

  Object.values(doodleStrokes).forEach(s => {
    if (s?.points) drawNormPolylineFit(ctx, s.points, s.color || "#fff", (s.size || 4) * scale, !!s.isDot, rect);
  });
  const liveEntries = Object.entries(doodleLive || {});
  liveEntries.forEach(([uid, s]) => {
    if (uid !== userId && s?.points) drawNormPolylineFit(ctx, s.points, s.color || "#fff", (s.size || 4) * scale, !!s.isDot, rect);
  });
  if (doodleDrawing && doodleCurrentPts.length) {
    const st = getActiveStrokeStyle();
    drawNormPolylineFit(ctx, doodleCurrentPts, st.color, st.size * scale, false, rect);
  }
  const activeNames = liveEntries.map(([, s]) => s?.by).filter(Boolean);
  const someoneDrawing = activeNames.length > 0 || doodleDrawing;
  liveBgDoodleCanvas.classList.toggle("active", someoneDrawing);
  if (typeof quickDoodleBtn !== "undefined" && quickDoodleBtn && quickDoodleSub) {
    quickDoodleBtn.classList.toggle("drawing-now", someoneDrawing);
    quickDoodleSub.textContent = activeNames.length
      ? `🖌 ${activeNames[0]} らが描画中！`
      : (doodleDrawing ? "🖌 あなたが描画中" : "みんなと描く（背景に反映）");
  }
}
function renderDoodleOn(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  applyViewTransformToCtx(ctx, W, H, viewTransform.doodle);
  Object.values(doodleStrokes).forEach(s => drawNormPolyline(ctx, s.points, s.color || "#fff", s.size || 4, !!s.isDot));
  Object.entries(doodleLive).forEach(([uid, s]) => {
    if (uid !== userId && s.points) {
      drawNormPolyline(ctx, s.points, s.color || "#fff", s.size || 4, !!s.isDot);
      const npts = toNormPts(s.points, W, H);
      drawAuthorTag(ctx, { x: npts[npts.length - 1].x * W, y: npts[npts.length - 1].y * H }, s.by);
    }
  });
  if (doodleDrawing && doodleCurrentPts.length) {
    const st = getActiveStrokeStyle();
    drawNormPolyline(ctx, doodleCurrentPts, st.color, st.size);
  }
  ctx.restore();
}
function renderDoodleAll() {
  renderDoodleOn(doodleExpandCanvas);
  renderDoodleBackground();
}
window.openExpandedDoodle = () => {
  doodleFocusMode = false;
  doodleExpandModal.classList.remove("draw-focus");
  openModal("doodleExpandModal");
  requestAnimationFrame(() => requestAnimationFrame(() => { fitCanvasToRatio(doodleExpandCanvas, BG_RATIO_W, BG_RATIO_H, 0.54); renderDoodleAll(); }));
};
window.toggleDoodleDrawFocus = () => {
  doodleFocusMode = doodleExpandModal.classList.toggle("draw-focus");
  doodleFocusBtn.textContent = doodleFocusMode ? "通常枠" : "書く枠を拡大";
  requestAnimationFrame(() => fitCanvasToRatio(doodleExpandCanvas, BG_RATIO_W, BG_RATIO_H, doodleFocusMode ? 0.74 : 0.54));
};
window.closeExpandedDoodle = () => {
  doodleFocusMode = false;
  doodleExpandModal.classList.remove("draw-focus");
  closeModal("doodleExpandModal");
  renderDoodleAll();
};
window.clearDoodle = () => {
  if (confirm("全消去しますか？")) { myDoodleStrokeKeys = []; remove(doodleStrokesRef); remove(doodleLiveRef); }
};
window.applyToHeader = async (side) => {
  await setDoc(roomRef, { [side === "left" ? "headerArtLeft" : "headerArtRight"]: { image: doodleExpandCanvas.toDataURL("image/png"), by: getDoodleAuthors().join(", ") || myName || "メンバー", savedAt: Date.now() } }, { merge: true });
  alert("ヘッダーに反映しました！");
};
window.clearHeaderArtSlot = async (side) => {
  if (confirm("外しますか？")) await setDoc(roomRef, { [side === "left" ? "headerArtLeft" : "headerArtRight"]: null }, { merge: true });
};
function renderHeaderSlot(elId, art, side) {
  document.getElementById(elId).innerHTML = art?.image
    ? `<div class="header-art-frame"><img class="header-art-img" src="${art.image}" alt="Art"></div><div class="header-art-outside"><span class="header-art-meta">Art By: ${escapeHtml(art.by || "メンバー")}</span><button class="header-art-del" onclick="clearHeaderArtSlot('${side}')">外す</button></div>`
    : "";
}

// ===== コメント・プリセット・ロビー・HOST =====
function getActiveGayaPresets() { return Array.isArray(roomData.danmakuPresets) ? roomData.danmakuPresets : DEFAULT_GAYA_PRESETS; }
function renderGayaPresets() {
  const list = getActiveGayaPresets();
  gayaScrollList.innerHTML = list.map(p => `<button class="gaya-btn" onclick="sendDanmaku('${escapeAttr(p.text)}','${escapeAttr(p.color || "#fff")}','gaya')">${escapeHtml(p.text)}</button>`).join("");
  gayaEditorList.innerHTML = list.map((p, i) => `<span class="role-chip"><span style="color:${escapeAttr(p.color || "#fff")};">${escapeHtml(p.text)}</span><button class="role-chip-del" onclick="removeGayaPreset(${i})">×</button></span>`).join("");
}
window.addGayaPreset = async () => { const text = newGayaTextInput.value.trim(); if (!text) return; newGayaTextInput.value = ""; await setDoc(roomRef, { danmakuPresets: [...getActiveGayaPresets(), { text, color: newGayaColorInput.value || "#fff" }] }, { merge: true }); };
window.removeGayaPreset = async (i) => { const next = [...getActiveGayaPresets()]; next.splice(i, 1); await setDoc(roomRef, { danmakuPresets: next }, { merge: true }); };
window.resetGayaPresetsToDefault = async () => { if (confirm("初期化しますか？")) await setDoc(roomRef, { danmakuPresets: [...DEFAULT_GAYA_PRESETS] }, { merge: true }); };
window.toggleGayaDock = () => { const c = gayaDock.classList.toggle("collapsed"); document.body.classList.toggle("dock-collapsed", c); gayaDockToggleBtn.textContent = c ? "開く" : "畳む"; };
window.sendDanmaku = (text, color = "#fff", kind = "gaya") => { const r = push(danmakuRef); set(r, { text, color, kind, by: myName || "", ts: Date.now() }); setTimeout(() => remove(r), 9000); };
window.sendCustomDanmaku = () => { const t = danmakuInput.value.trim(); if (!t) return; danmakuInput.value = ""; sendDanmaku(`💬 ${myName ? myName + ": " : ""}${t}`, "#fff3b0", "custom"); };
onChildAdded(danmakuRef, (snap) => {
  const v = snap.val();
  if (!v || (v.ts && v.ts < pageJoinedAt - 1500)) return;
  if (v.kind === "custom" && v.text) speakText(v.text);
  if (v.kind === "image" && v.image) {
    const el = document.createElement("div");
    el.className = "danmaku-stamp";
    el.style.top = (10 + Math.random() * 58) + "vh";
    el.style.animationDuration = "5.8s";
    el.innerHTML = `<img src="${v.image}" alt="Stamp">`;
    danmakuLayer.appendChild(el);
    setTimeout(() => el.remove(), 6000);
    return;
  }
  if (!v.text) return;
  const el = document.createElement("div");
  el.className = v.kind === "custom" ? "danmaku-item custom" : "danmaku-item";
  el.textContent = v.text;
  el.style.color = v.color || "#fff";
  el.style.top = (v.kind === "custom" ? 16 + Math.random() * 44 : 8 + Math.random() * 70) + "vh";
  el.style.animationDuration = "5s";
  danmakuLayer.appendChild(el);
  setTimeout(() => el.remove(), 5200);
});

function getActiveActivityPresets() { return Array.isArray(roomData.activityPresets) ? roomData.activityPresets : DEFAULT_ACTIVITY_PRESETS; }
function renderActivityPresets() {
  const presets = getActiveActivityPresets();
  pollPresetChips.innerHTML = presets.map(p => `<button class="preset-chip" onclick="appendPollOptionFromPreset('${escapeAttr(p)}')">+ ${escapeHtml(p)}</button>`).join("");
  mkPresetChips.innerHTML = presets.map(p => `<button class="preset-chip" onclick="addMkCandidateValue('${escapeAttr(p)}')">+ ${escapeHtml(p)}</button>`).join("");
  activityPresetEditorList.innerHTML = presets.map((p, i) => `<span class="role-chip">${escapeHtml(p)}<button class="role-chip-del" onclick="removeActivityPreset(${i})">×</button></span>`).join("");
}
window.appendPollOptionFromPreset = (val) => { const empty = [pollOpt1, pollOpt2, pollOpt3, pollOpt4].find(i => !i.value.trim()); (empty || pollOpt4).value = String(val ?? ""); };
window.clearPollInputs = () => [pollQInput, pollOpt1, pollOpt2, pollOpt3, pollOpt4, pollMinutesInput].forEach((i, idx) => i.value = idx === 5 ? "0" : "");
window.addActivityPreset = async () => { const v = newActivityPresetInput.value.trim(); if (!v) return; newActivityPresetInput.value = ""; await setDoc(roomRef, { activityPresets: [...getActiveActivityPresets(), v] }, { merge: true }); };
window.removeActivityPreset = async (i) => { const next = [...getActiveActivityPresets()]; next.splice(i, 1); await setDoc(roomRef, { activityPresets: next }, { merge: true }); };
window.resetActivityPresetsToDefault = async () => { await setDoc(roomRef, { activityPresets: [...DEFAULT_ACTIVITY_PRESETS] }, { merge: true }); };

function getMkCandidates() { return Array.isArray(roomData.mkCandidates) ? roomData.mkCandidates : []; }
window.addMkCandidateValue = async (val) => { if (currentHostId !== userId) return; const cur = [...getMkCandidates()]; if (!cur.includes(val)) await setDoc(roomRef, { mkCandidates: [...cur, val] }, { merge: true }); };
window.addMkCandidate = async () => { if (currentHostId !== userId) return; const val = mkCustomInput.value.trim(); if (!val) return; mkCustomInput.value = ""; await window.addMkCandidateValue(val); };
window.removeMkCandidate = async (i) => { if (currentHostId !== userId) return; const cur = [...getMkCandidates()]; cur.splice(i, 1); await setDoc(roomRef, { mkCandidates: cur }, { merge: true }); };
window.loadAllPresetsToMk = async () => { if (currentHostId === userId) await setDoc(roomRef, { mkCandidates: [...getActiveActivityPresets()] }, { merge: true }); };
window.clearMkCandidates = async () => { if (currentHostId === userId) await setDoc(roomRef, { mkCandidates: [], mkPick: null }, { merge: true }); };
function renderMarioKartBoard() {
  const isMeHost = currentHostId === userId;
  mkHostControls.classList.toggle("hidden", !isMeHost);
  mkHostActions.classList.toggle("hidden", !isMeHost);
  mkGuestNote.classList.toggle("hidden", isMeHost);
  const candidates = getMkCandidates(), pick = roomData.mkPick || null;
  mkCandidateGrid.innerHTML = candidates.length
    ? candidates.map((c, i) => `<div class="mk-tile" data-mk-idx="${i}">${escapeHtml(c)}${isMeHost ? `<button class="mk-tile-del" onclick="removeMkCandidate(${i})">×</button>` : ""}</div>`).join("")
    : `<span class="status-note">候補なし</span>`;
  if (pick?.runId && pick.runId !== lastMkRunId && pick.candidates?.length >= 2) { lastMkRunId = pick.runId; playMarioKartAnimation(pick); }
  else if (pick?.winner) { mkWinnerText.textContent = pick.winner; mkWinnerBox.classList.remove("hidden"); }
  else mkWinnerBox.classList.add("hidden");
}
function playMarioKartAnimation(pick) {
  if (mkAnimTimer) { clearTimeout(mkAnimTimer); mkAnimTimer = null; }
  mkWinnerBox.classList.add("hidden");
  const tiles = [...mkCandidateGrid.querySelectorAll(".mk-tile")], count = pick.candidates.length, totalSteps = Math.max(18, count * 5) + (pick.winnerIndex % count);
  let step = 0;
  const tick = () => {
    tiles.forEach(t => t.classList.remove("active", "locked"));
    const el = tiles[step % count];
    if (el) el.classList.add("active");
    step++;
    if (step <= totalSteps) {
      playSe("tick");
      const ratio = step / totalSteps;
      mkAnimTimer = setTimeout(tick, ratio < 0.55 ? 55 : ratio < 0.82 ? 130 : ratio < 0.94 ? 260 : 440);
    } else {
      tiles.forEach(t => t.classList.remove("active", "locked"));
      const winEl = tiles[pick.winnerIndex % tiles.length];
      if (winEl) winEl.classList.add("locked");
      mkWinnerText.textContent = pick.winner;
      mkWinnerBox.classList.remove("hidden");
      playSe("fanfare");
      launchConfetti(60);
      if (currentHostId === userId) sendDanmaku(`次：${pick.winner}！`, "#f2a900", "custom");
    }
  };
  tick();
}
window.startMarioKartPick = async () => {
  if (currentHostId !== userId) return;
  const candidates = getMkCandidates();
  if (candidates.length < 2) return;
  const wi = Math.floor(Math.random() * candidates.length);
  emitActivity("matchShuffleCard", "が Match Shuffle を回してます");
  await setDoc(roomRef, { mkPick: { runId: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, candidates, winnerIndex: wi, winner: candidates[wi] } }, { merge: true });
};

function getActiveRoles() { return Array.isArray(roomData.roles) ? roomData.roles : DEFAULT_ROLES; }
function renderRoleEditor() {
  const roles = getActiveRoles();
  roleCountLabel.textContent = roles.length;
  roleEditorList.innerHTML = roles.map((r, i) => `<span class="role-chip">${escapeHtml(r)}<button class="role-chip-del" onclick="removeRoleItem(${i})">×</button></span>`).join("");
}
window.addRoleItem = async () => { const v = newRoleInput.value.trim(); if (!v) return; newRoleInput.value = ""; await setDoc(roomRef, { roles: [...getActiveRoles(), v] }, { merge: true }); };
window.removeRoleItem = async (i) => { const next = [...getActiveRoles()]; next.splice(i, 1); await setDoc(roomRef, { roles: next }, { merge: true }); };
window.resetRolesToDefault = async () => { await setDoc(roomRef, { roles: [...DEFAULT_ROLES] }, { merge: true }); };

function syncMyPresence() { if (myName) set(ref(rtdb, `presence/${roomId}/${userId}`), { userId, name: myName, role: myRole || "", place: "Base", joinedAt: Date.now() }); }
function setupPresence(name) {
  if (!name) return;
  const r = ref(rtdb, `presence/${roomId}/${userId}`);
  onValue(ref(rtdb, ".info/connected"), (s) => { if (s.val() === true) { onDisconnect(r).remove(); syncMyPresence(); } });
}
window.rollMyRole = () => {
  if (isRolledToday()) return;
  const roles = getActiveRoles();
  myRole = roles[Math.floor(Math.random() * roles.length)];
  roleState = { date: getTodayKey(), rolledToday: true };
  localStorage.setItem("rqb_myRole", myRole);
  saveRoleState();
  updateMyRoleUI();
  syncMyPresence();
  playSe("lock");
};
window.clearMyRole = () => {
  if (isRolledToday() && myRole) return;
  myRole = "";
  localStorage.removeItem("rqb_myRole");
  updateMyRoleUI();
  syncMyPresence();
};
renderPlayerCardUI();
if (myName) setupPresence(myName);

onValue(roomPresenceRef, (snap) => {
  currentViewers = Object.entries(snap.val() || {}).map(([id, v]) => ({ userId: id, name: v.name, role: v.role || "", place: v.place || "Base" }));
  viewerCount.textContent = currentViewers.length;
  renderViewerList();
  if (!warRoomModal.classList.contains("hidden")) renderWarRoom();
});
function renderViewerList() {
  const excluded = roomData.excluded || [], isMeHost = currentHostId === userId;
  viewerList.innerHTML = currentViewers.length ? currentViewers.map(v =>
    `<span class="viewer-chip ${excluded.includes(v.userId) ? "excluded" : ""}" onclick="${isMeHost ? `toggleExclude('${v.userId}')` : `openProfileModal('${v.userId}')`}"><span class="dot"></span>${escapeHtml(v.name)}<span class="role-tag">${escapeHtml(v.role || "未設定")}</span><span class="place-tag">${escapeHtml(v.place || "Base")}</span><button type="button" class="chip-prof-btn" onclick="event.stopPropagation();openProfileModal('${v.userId}')">👤</button></span>`
  ).join("") : `<span class="status-note">接続待機中...</span>`;
}
window.toggleExclude = async (uid) => { if (currentHostId === userId) { const ex = roomData.excluded || []; await updateDoc(roomRef, { excluded: ex.includes(uid) ? arrayRemove(uid) : arrayUnion(uid) }); } };
window.addManualMember = async () => { const n = manualNameInput.value.trim(); if (!n) return; manualNameInput.value = ""; await setDoc(roomRef, { manualMembers: arrayUnion(n) }, { merge: true }); };
window.removeManualMember = async (n) => { await setDoc(roomRef, { manualMembers: arrayRemove(n) }, { merge: true }); };
function renderManualMembers() { manualMemberList.innerHTML = (roomData.manualMembers || []).map(n => `<span class="viewer-chip manual" onclick="removeManualMember('${escapeAttr(n)}')">${escapeHtml(n)}<span class="chip-x">×</span></span>`).join(""); }

// HOSTがいる場合は他メンバーの03パネルを非表示、降りたら全員に表示
onValue(hostRef, (snap) => {
  const d = snap.val();
  if (!d) {
    currentHostId = null;
    hostPanel.classList.remove("hidden");
    hostStatusLabel.textContent = "HOST不在";
    hostStatusLabel.style.color = "var(--text-muted)";
    claimHostBtn.classList.remove("hidden");
    [otherHostNote, hostControls, hostBadge, pollHostCreator, pollCloseBtn, pollFinalizeBtn, amidaExcludeModeBtn].forEach(el => el.classList.add("hidden"));
    amidaExcludeMode = false;
  } else {
    currentHostId = d.userId;
    const isMe = currentHostId === userId;
    hostPanel.classList.toggle("hidden", !isMe);
    hostStatusLabel.textContent = `HOST: ${d.name}`;
    hostStatusLabel.style.color = "var(--pubg-yellow)";
    claimHostBtn.classList.add("hidden");
    otherHostNote.classList.toggle("hidden", isMe);
    [hostControls, hostBadge, pollHostCreator, pollCloseBtn, pollFinalizeBtn, amidaExcludeModeBtn].forEach(el => el.classList.toggle("hidden", !isMe));
    if (!isMe) amidaExcludeMode = false;
  }
  renderViewerList();
  renderMarioKartBoard();
  renderAmidaSlots();
  renderAmidaExcluded();
});
window.claimHost = () => {
  if (!myName) { alert("先に名前を登録してください。"); return; }
  onDisconnect(hostRef).remove();
  set(hostRef, { userId, name: myName });
};
window.releaseHost = () => set(hostRef, null);

// ===== 投票・あみだ・シャッフル =====
window.startPoll = async () => {
  const q = pollQInput.value.trim() || "次なにやる？", opts = [pollOpt1, pollOpt2, pollOpt3, pollOpt4].map(i => i.value.trim()).filter(Boolean);
  if (opts.length < 2) { alert("選択肢を2つ以上入力してください。"); return; }
  const mins = Math.max(0, Math.min(30, parseInt(pollMinutesInput.value, 10) || 0)), now = Date.now(), deadlineAt = mins > 0 ? now + mins * 60 * 1000 : null;
  await remove(pollVotesRef);
  emitActivity("pollCard", "が投票を開始しました");
  await setDoc(roomRef, { poll: { question: q, options: opts, createdAt: now, deadlineAt } }, { merge: true });
};
window.closePoll = async () => { await remove(pollVotesRef); await setDoc(roomRef, { poll: null }, { merge: true }); };
window.finalizePoll = async () => {
  const poll = roomData.poll;
  if (!poll?.options) return;
  const pollId = String(poll.createdAt || "");
  if (!pollId || lastFinalizedPollId === pollId) return;
  lastFinalizedPollId = pollId;
  const votes = Object.values(pollVotes || {}), counts = poll.options.map((opt, idx) => ({ opt, cnt: votes.filter(v => v.idx === idx).length })), maxCnt = Math.max(0, ...counts.map(c => c.cnt));
  const winners = counts.filter(c => c.cnt === maxCnt).map(c => c.opt);
  playSe("chime");
  if (currentHostId === userId) {
    sendDanmaku(votes.length === 0 ? `投票締切「${poll.question}」：投票なし` : `投票締切：${winners.join(" / ")}（${maxCnt}票）`, "#f2a900", "custom");
    await remove(pollVotesRef);
    await setDoc(roomRef, { poll: null }, { merge: true });
  }
};
window.castPollVote = (idx) => {
  if (roomData.poll) {
    set(ref(rtdb, `pollVotes/${roomId}/${userId}`), { idx, name: myName || "匿名" });
    emitActivity("pollCard", "が投票しました");
  }
};
onValue(pollVotesRef, (snap) => { pollVotes = snap.val() || {}; renderPoll(); });
function updatePollCountdown() {
  const poll = roomData.poll;
  if (!poll?.deadlineAt) { pollCountdownLabel.textContent = "無期限"; return; }
  const remMs = poll.deadlineAt - Date.now();
  if (remMs <= 0) { pollCountdownLabel.textContent = "締め切り中..."; finalizePoll(); return; }
  const sec = Math.ceil(remMs / 1000);
  pollCountdownLabel.textContent = `残り ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
function renderPoll() {
  if (pollCountdownTimer) { clearInterval(pollCountdownTimer); pollCountdownTimer = null; }
  const poll = roomData.poll;
  if (!poll?.options) { pollActiveArea.classList.add("hidden"); pollEmptyNote.classList.remove("hidden"); pollTotalVotes.textContent = ""; return; }
  pollActiveArea.classList.remove("hidden");
  pollEmptyNote.classList.add("hidden");
  pollQuestionTitle.textContent = poll.question;
  const votes = Object.values(pollVotes), total = votes.length, myVote = pollVotes[userId]?.idx ?? -1;
  pollTotalVotes.textContent = `計 ${total} 票`;
  pollOptionsList.innerHTML = poll.options.map((opt, idx) => {
    const cnt = votes.filter(v => v.idx === idx).length, pct = total ? Math.round((cnt / total) * 100) : 0;
    return `<button class="poll-option-btn ${myVote === idx ? "voted" : ""}" onclick="castPollVote(${idx})"><div class="poll-bar" style="width:${pct}%;"></div><div class="poll-content"><span>${myVote === idx ? "✓ " : ""}${escapeHtml(opt)}</span><span>${cnt}票 (${pct}%)</span></div></button>`;
  }).join("");
  updatePollCountdown();
  if (poll.deadlineAt) pollCountdownTimer = setInterval(updatePollCountdown, 500);
}

window.setMode = async (mode) => { await setDoc(roomRef, { mode, status: "idle", teams: null, amidaData: null }, { merge: true }); };
window.changeTeamCount = (d) => { teamCount.value = Math.max(2, Math.min(20, (parseInt(teamCount.value) || 2) + d)); onTeamCountChange(); };
window.onTeamCountChange = async () => { if (currentHostId === userId) await setDoc(roomRef, { teamCount: Math.max(2, Math.min(20, parseInt(teamCount.value) || 2)) }, { merge: true }); };
window.changeAmidaSlots = async (d) => {
  const prev = parseInt(amidaSlotCount.value) || 4, val = Math.max(2, Math.min(16, prev + d));
  if (val === prev) return;
  amidaSlotCount.value = val;
  await remove(amidaStrokesRef);
  await remove(amidaLiveRef);
  await setDoc(roomRef, { amidaSlotCount: val, status: "idle", amidaData: null, teams: null }, { merge: true });
};

window.addAmidaManualMember = async () => {
  if (currentHostId !== userId) return;
  const name = amidaManualNameInput.value.trim();
  if (!name) return;
  amidaManualNameInput.value = "";
  await setDoc(roomRef, { amidaManualMembers: arrayUnion(name) }, { merge: true });
};
window.removeAmidaManualMember = async (name) => {
  if (currentHostId !== userId) return;
  await setDoc(roomRef, { amidaManualMembers: arrayRemove(name), amidaExcluded: arrayRemove(name) }, { merge: true });
  Object.entries(amidaSlots).forEach(([k, v]) => { if (v?.manual && v.name === name) remove(ref(rtdb, `amidaSlots/${roomId}/${k}`)); });
};
function renderAmidaManualMembers() {
  const list = roomData.amidaManualMembers || [], ex = roomData.amidaExcluded || [], isMeHost = currentHostId === userId;
  amidaManualMemberList.innerHTML = list.map(name =>
    `<span class="viewer-chip manual ${ex.includes(name) ? "excluded" : ""}" onclick="${isMeHost ? `toggleAmidaExcludeName('${escapeAttr(name)}')` : ""}">${escapeHtml(name)}${isMeHost ? `<span class="chip-x" onclick="event.stopPropagation();removeAmidaManualMember('${escapeAttr(name)}')">×</span>` : ""}</span>`
  ).join("");
}
window.toggleAmidaExcludeMode = () => {
  if (currentHostId !== userId) return;
  amidaExcludeMode = !amidaExcludeMode;
  amidaExcludeModeBtn.textContent = `除外モード: ${amidaExcludeMode ? "ON" : "OFF"}`;
  amidaExcludeModeBtn.classList.toggle("active", amidaExcludeMode);
};
window.toggleAmidaExcludeName = async (name) => {
  if (currentHostId !== userId || !name) return;
  const ex = roomData.amidaExcluded || [];
  await setDoc(roomRef, { amidaExcluded: ex.includes(name) ? arrayRemove(name) : arrayUnion(name) }, { merge: true });
};
function renderAmidaExcluded() {
  const ex = roomData.amidaExcluded || [], isMeHost = currentHostId === userId;
  amidaExcludedList.innerHTML = ex.map(name => `<span class="viewer-chip excluded" onclick="${isMeHost ? `toggleAmidaExcludeName('${escapeAttr(name)}')` : ""}">除外中: ${escapeHtml(name)}</span>`).join("");
}

function normPoint(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width))), y: Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height))) };
}
function syncFullscreenCanvasSize(canvas) {
  const r = canvas.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
}
function drawPolyline(ctx, pts, color, width) {
  if (!pts || pts.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

const amidaCanvas = document.getElementById("amidaCanvas"), amidaExpandCanvas = document.getElementById("amidaExpandCanvas"), stageAmidaCanvas = document.getElementById("stageAmidaCanvas");
let amidaDrawing = false, amidaCurrentPts = [], lastAmidaSync = 0, activeAmidaDrawCanvas = amidaCanvas;
function getNearestLaneX(x, slotCount, W) {
  const stepX = slotCount > 1 ? (W - PAD_X * 2) / (slotCount - 1) : 0;
  let bestCol = 0, bestDist = Infinity;
  for (let c = 0; c < slotCount; c++) { const d = Math.abs(x - (PAD_X + c * stepX)); if (d < bestDist) { bestDist = d; bestCol = c; } }
  return { col: bestCol, x: PAD_X + bestCol * stepX };
}
function attachAmidaEvents(canvas) {
  canvas.addEventListener("pointerdown", (e) => {
    if ((roomData.mode || "random") !== "amida" || roomData.status === "amida_run" || roomData.status === "done") return;
    activeAmidaDrawCanvas = canvas;
    amidaDrawing = true;
    amidaCurrentPts = [normPoint(canvas, e)];
    canvas.setPointerCapture(e.pointerId);
    emitActivity("amidaPanel", "があみだくじに線を引いてます");
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!amidaDrawing || activeAmidaDrawCanvas !== canvas) return;
    amidaCurrentPts.push(normPoint(canvas, e));
    drawAmidaPreview();
    if (Date.now() - lastAmidaSync > 60) {
      lastAmidaSync = Date.now();
      set(ref(rtdb, `amidaLive/${roomId}/${userId}`), { points: amidaCurrentPts, by: myName || "メンバー" });
    }
  });
  const finish = () => {
    if (!amidaDrawing || activeAmidaDrawCanvas !== canvas) return;
    amidaDrawing = false;
    remove(ref(rtdb, `amidaLive/${roomId}/${userId}`));
    if (amidaCurrentPts.length >= 2) {
      const slotCount = roomData.amidaSlotCount || 4, W = canvas.width;
      const sLane = getNearestLaneX(amidaCurrentPts[0].x * W, slotCount, W);
      const eLane = getNearestLaneX(amidaCurrentPts[amidaCurrentPts.length - 1].x * W, slotCount, W);
      push(amidaStrokesRef, { points: [{ x: sLane.x / W, y: amidaCurrentPts[0].y }, ...amidaCurrentPts, { x: eLane.x / W, y: amidaCurrentPts[amidaCurrentPts.length - 1].y }], by: myName || "メンバー" });
    }
    amidaCurrentPts = [];
    drawAmidaPreview();
  };
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
}
attachAmidaEvents(amidaCanvas);
attachAmidaEvents(amidaExpandCanvas);
onValue(amidaSlotsRef, (snap) => { amidaSlots = snap.val() || {}; renderAmidaSlots(); drawAmidaPreview(); });
onValue(amidaStrokesRef, (snap) => { amidaStrokes = snap.val() || {}; drawAmidaPreview(); });
onValue(amidaLiveRef, (snap) => { amidaLive = snap.val() || {}; drawAmidaPreview(); });
function scaleStrokePoints(pts, W, H) { return toNormPts(pts, W, H).map(p => ({ x: p.x * W, y: p.y * H })); }
function drawAmidaPreviewOn(canvas) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, slotCount = roomData.amidaSlotCount || 4, stepX = slotCount > 1 ? (W - PAD_X * 2) / (slotCount - 1) : 0, ex = roomData.amidaExcluded || [];
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = "#455a64";
  ctx.lineWidth = 2;
  for (let c = 0; c < slotCount; c++) {
    const x = PAD_X + c * stepX;
    ctx.beginPath(); ctx.moveTo(x, PAD_TOP); ctx.lineTo(x, H - PAD_BOT); ctx.stroke();
    const slot = amidaSlots[c], isEx = slot && ex.includes(slot.name);
    ctx.fillStyle = isEx ? "#ef5350" : (slot ? "#fff" : "#555");
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(slot ? `${slot.name.slice(0, 5)}${isEx ? "(外)" : ""}` : `#${c + 1}`, x, PAD_TOP - 10);
    ctx.fillStyle = "#f2a900";
    ctx.fillText("?", x, H - 12);
  }
  Object.values(amidaStrokes).forEach(s => drawPolyline(ctx, scaleStrokePoints(s.points, W, H), "#f2a900", 3));
  Object.entries(amidaLive).forEach(([uid, s]) => {
    if (uid !== userId && s.points) {
      const pts = scaleStrokePoints(s.points, W, H);
      drawPolyline(ctx, pts, "rgba(242,169,0,0.65)", 3);
      drawAuthorTag(ctx, pts[pts.length - 1], s.by);
    }
  });
  if (amidaDrawing && activeAmidaDrawCanvas === canvas && amidaCurrentPts.length > 1) drawPolyline(ctx, scaleStrokePoints(amidaCurrentPts, W, H), "#fff", 3);
}
function drawAmidaPreview() {
  if ((roomData.mode || "random") !== "amida" || roomData.status === "amida_run" || roomData.status === "done") return;
  if (amidaAnimFrame) { cancelAnimationFrame(amidaAnimFrame); amidaAnimFrame = null; }
  drawAmidaPreviewOn(amidaCanvas);
  drawAmidaPreviewOn(amidaExpandCanvas);
}
function renderAmidaSlots() {
  const count = roomData.amidaSlotCount || 4, ex = roomData.amidaExcluded || [];
  let iAmIn = false, html = "";
  for (let i = 0; i < count; i++) {
    const slot = amidaSlots[i], isMine = slot?.userId === userId, isEx = slot && ex.includes(slot.name);
    if (isMine && !isEx) iAmIn = true;
    html += `<button class="amida-slot-btn ${isEx ? "excluded" : (isMine ? "mine" : (slot ? "taken" : ""))}" onclick="pickAmidaSlot(${i})"><div>#${i + 1}</div><div style="margin-top:4px;font-size:11px;">${slot ? escapeHtml(slot.name) + (isEx ? " (外)" : "") : "空き"}</div></button>`;
  }
  amidaSlotGrid.innerHTML = html;
  amidaLeaveBtn.classList.toggle("hidden", !iAmIn || roomData.status === "amida_run");
}
window.pickAmidaSlot = async (idx) => {
  if (roomData.status === "amida_run") return;
  const excluded = roomData.amidaExcluded || [], slot = amidaSlots[idx];
  if (amidaExcludeMode && currentHostId === userId) {
    if (slot?.name) {
      await setDoc(roomRef, { amidaExcluded: excluded.includes(slot.name) ? arrayRemove(slot.name) : arrayUnion(slot.name) }, { merge: true });
      renderAmidaSlots(); renderAmidaExcluded(); renderAmidaManualMembers(); drawAmidaPreview();
    }
    return;
  }
  if (!myName) { alert("先に名前を登録してください。"); return; }
  if (slot && excluded.includes(slot.name)) { alert("除外中の参加者の枠です。"); return; }
  if (slot && slot.userId !== userId) return;
  Object.entries(amidaSlots).forEach(([k, v]) => { if (v?.userId === userId && parseInt(k) !== idx) remove(ref(rtdb, `amidaSlots/${roomId}/${k}`)); });
  if (slot?.userId === userId) remove(ref(rtdb, `amidaSlots/${roomId}/${idx}`));
  else set(ref(rtdb, `amidaSlots/${roomId}/${idx}`), { userId, name: myName });
};
window.leaveAmidaSlot = () => Object.entries(amidaSlots).forEach(([k, v]) => { if (v?.userId === userId) remove(ref(rtdb, `amidaSlots/${roomId}/${k}`)); });
window.resetAmidaAll = async () => {
  if (confirm("あみだの枠・除外・線をリセットしますか？")) {
    remove(amidaSlotsRef);
    remove(amidaStrokesRef);
    remove(amidaLiveRef);
    await setDoc(roomRef, { amidaExcluded: [], amidaManualMembers: [] }, { merge: true });
  }
};
window.openExpandedAmida = () => {
  openModal("amidaExpandModal");
  requestAnimationFrame(() => { syncFullscreenCanvasSize(amidaExpandCanvas); drawAmidaPreviewOn(amidaExpandCanvas); });
};
function buildAmidaPaths(slotCount, strokes, W, H) {
  const stepX = slotCount > 1 ? (W - PAD_X * 2) / (slotCount - 1) : 0, bridges = [], loopsByCol = Array.from({ length: slotCount }, () => []);
  if (strokes) Object.values(strokes).forEach(s => {
    const pts = scaleStrokePoints(s.points, W, H);
    if (!pts || pts.length < 2) return;
    const sLane = getNearestLaneX(pts[0].x, slotCount, W), eLane = getNearestLaneX(pts[pts.length - 1].x, slotCount, W);
    if (sLane.col === eLane.col) { loopsByCol[sLane.col].push(pts); return; }
    bridges.push({ leftCol: Math.min(sLane.col, eLane.col), rightCol: Math.max(sLane.col, eLane.col), y: (pts[0].y + pts[pts.length - 1].y) / 2, pts: sLane.col < eLane.col ? pts : [...pts].reverse() });
  });
  bridges.sort((a, b) => a.y - b.y);
  const results = [];
  for (let startCol = 0; startCol < slotCount; startCol++) {
    let curCol = startCol, curY = PAD_TOP;
    const pathPts = [{ x: PAD_X + curCol * stepX, y: PAD_TOP }];
    for (const b of bridges) {
      if (b.y < curY - 2) continue;
      if (curCol === b.leftCol) { pathPts.push({ x: PAD_X + curCol * stepX, y: b.pts[0].y }, ...b.pts); curCol = b.rightCol; curY = b.y; }
      else if (curCol === b.rightCol) { const rev = [...b.pts].reverse(); pathPts.push({ x: PAD_X + curCol * stepX, y: rev[0].y }, ...rev); curCol = b.leftCol; curY = b.y; }
    }
    loopsByCol[curCol].forEach(lp => pathPts.push(...lp));
    pathPts.push({ x: PAD_X + curCol * stepX, y: H - PAD_BOT });
    results.push({ startCol, endCol: curCol, pts: pathPts });
  }
  return results;
}
function buildBalancedGoals(slotCount, teamCountVal) {
  const goals = [];
  for (let i = 0; i < slotCount; i++) goals.push(`TEAM ${(i % teamCountVal) + 1}`);
  for (let i = goals.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [goals[i], goals[j]] = [goals[j], goals[i]]; }
  return goals;
}
window.startRandomShuffle = async () => {
  const excluded = roomData.excluded || [], pool = [...currentViewers.filter(v => !excluded.includes(v.userId)).map(v => v.name), ...(roomData.manualMembers || [])];
  if (pool.length < 2) { alert("対象メンバーが2人以上必要です。"); return; }
  const count = Math.max(2, parseInt(teamCount.value) || 2);
  if (count > pool.length) { alert("チーム数がメンバー数を超えています。"); return; }
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; }
  const teamsObj = {};
  for (let i = 0; i < count; i++) teamsObj[`TEAM ${i + 1}`] = [];
  shuffled.forEach((m, idx) => teamsObj[`TEAM ${(idx % count) + 1}`].push(m));
  await setDoc(roomRef, { status: "shuffling", pool, teams: teamsObj, shuffleRunId: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, updatedAt: Date.now() }, { merge: true });
};
window.startAmida = async () => {
  const slotCount = roomData.amidaSlotCount || 4, teamCountVal = roomData.teamCount || 2, ex = roomData.amidaExcluded || [], manuals = (roomData.amidaManualMembers || []).filter(n => !ex.includes(n));
  const nextSlots = { ...amidaSlots }, alreadyNames = new Set(Object.values(nextSlots).filter(Boolean).map(v => v.name)), toPlace = manuals.filter(n => !alreadyNames.has(n));
  let placeIdx = 0;
  for (let i = 0; i < slotCount && placeIdx < toPlace.length; i++) {
    if (!nextSlots[i]) {
      const name = toPlace[placeIdx++];
      nextSlots[i] = { userId: `manual_${name}`, name, manual: true };
      await set(ref(rtdb, `amidaSlots/${roomId}/${i}`), nextSlots[i]);
    }
  }
  if (placeIdx < toPlace.length) { alert("空き枠が足りません。"); return; }
  const participants = [];
  for (let i = 0; i < slotCount; i++) { const slot = nextSlots[i]; if (slot?.name && !ex.includes(slot.name)) participants.push({ idx: i, name: slot.name }); }
  if (participants.length < 2) { alert("除外されていない参加者が2人以上必要です。"); return; }
  const goals = buildBalancedGoals(slotCount, teamCountVal), animDuration = Math.min(12000, 4200 + Object.keys(amidaStrokes || {}).length * 400), amidaRunId = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(roomRef, { status: "amida_run", amidaRunId, amidaData: { slotCount, goals, slots: nextSlots, excluded: ex, strokes: amidaStrokes, animDuration }, teams: null }, { merge: true });
  const computed = buildAmidaPaths(slotCount, amidaStrokes, stageAmidaCanvas.width, stageAmidaCanvas.height), teamsObj = {};
  for (let i = 0; i < teamCountVal; i++) teamsObj[`TEAM ${i + 1}`] = [];
  participants.forEach(p => { const route = computed.find(r => r.startCol === p.idx); teamsObj[goals[route ? route.endCol : p.idx]].push(p.name); });
  setTimeout(() => setDoc(roomRef, { status: "done", amidaRunId, teams: teamsObj, updatedAt: Date.now() }, { merge: true }), animDuration + 600);
};

function stopShuffleAnimation() {
  shuffleStepTimers.forEach(t => clearTimeout(t));
  shuffleStepTimers = [];
  if (shuffleSpinTimer) { clearInterval(shuffleSpinTimer); shuffleSpinTimer = null; }
}
function renderShuffleBoard(entries, revealedMap, rollingSlot, statusText) {
  const myTeamEntry = entries.find(([, members]) => myName && members.includes(myName));
  const allDone = !rollingSlot && entries.every(([tName, members]) => (revealedMap[tName] || []).length === members.length);
  const bannerHtml = allDone && myName ? `<div class="my-team-banner">あなたは <span>${escapeHtml(myTeamEntry ? myTeamEntry[0] : "対象外")}</span> になりました！</div>` : "";
  const boxHtml = `<div class="shuffling-box"><div class="shuffling-label">${allDone ? "ASSIGNMENT COMPLETE" : "STEP SHUFFLE"}</div><div class="shuffling-name">${escapeHtml(statusText)}</div></div>`;
  const gridHtml = `<div class="team-grid">` + entries.map(([name, members], idx) => {
    const rev = revealedMap[name] || [], isRolling = rollingSlot?.teamName === name;
    const rows = members.map((m, mIdx) => mIdx < rev.length
      ? `<div class="team-member ${allDone && myName && rev[mIdx] === myName ? "mine" : ""}">${escapeHtml(rev[mIdx])}</div>`
      : (isRolling && mIdx === rev.length ? `<div class="team-member rolling">${escapeHtml(rollingSlot.candidate)}</div>` : `<div class="team-member empty-slot">抽選中...</div>`)
    ).join("");
    return `<div class="team-card ${isRolling ? "is-rolling" : ""}" style="--team-color:${TEAM_COLORS[idx % TEAM_COLORS.length]}"><div class="team-header"><span>${escapeHtml(name)}</span><span>${rev.length}/${members.length}</span></div>${rows}</div>`;
  }).join("") + `</div>`;
  teamResult.innerHTML = stageTeamResult.innerHTML = bannerHtml + boxHtml + gridHtml;
}
function playStepByStepShuffle(teamsObj, pool) {
  stopShuffleAnimation();
  const entries = Object.entries(teamsObj).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })), assignments = [], maxLen = Math.max(0, ...entries.map(([, m]) => m.length));
  for (let r = 0; r < maxLen; r++) for (const [teamName, members] of entries) if (r < members.length) assignments.push({ teamName, member: members[r] });
  const total = assignments.length, singleCount = Math.max(0, total - 2), revealedMap = {};
  entries.forEach(([tName]) => { revealedMap[tName] = []; });
  let elapsed = 0;
  for (let i = 0; i < singleCount; i++) {
    const item = assignments[i], startAt = elapsed, rollMs = 520;
    const tStart = setTimeout(() => {
      if (shuffleSpinTimer) clearInterval(shuffleSpinTimer);
      const names = pool.length ? pool : [item.member];
      const tick = () => { playSe("tick"); renderShuffleBoard(entries, revealedMap, { teamName: item.teamName, candidate: names[Math.floor(Math.random() * names.length)] }, `${item.teamName} を抽選中...`); };
      tick();
      shuffleSpinTimer = setInterval(tick, 65);
    }, startAt);
    const tLock = setTimeout(() => {
      if (shuffleSpinTimer) { clearInterval(shuffleSpinTimer); shuffleSpinTimer = null; }
      playSe("lock");
      revealedMap[item.teamName].push(item.member);
      renderShuffleBoard(entries, revealedMap, null, `${item.teamName} に「${item.member}」確定！`);
    }, startAt + rollMs);
    shuffleStepTimers.push(tStart, tLock);
    elapsed += rollMs + 220;
  }
  if (total > singleCount) {
    const tFinal = setTimeout(() => {
      if (shuffleSpinTimer) { clearInterval(shuffleSpinTimer); shuffleSpinTimer = null; }
      for (let i = singleCount; i < total; i++) revealedMap[assignments[i].teamName].push(assignments[i].member);
      playSe("fanfare");
      launchConfetti(90);
      renderShuffleBoard(entries, revealedMap, null, "ラスト2人、一斉確定！");
      stageOverlayTitle.textContent = "TEAM ASSIGNMENT";
      shuffleStepTimers = [];
      if (currentHostId === userId) setDoc(roomRef, { status: "done", updatedAt: Date.now() }, { merge: true }).catch(() => {});
    }, elapsed + 160);
    shuffleStepTimers.push(tFinal);
  }
}
function drawFinalAmida(data) {
  if (amidaAnimFrame) { cancelAnimationFrame(amidaAnimFrame); amidaAnimFrame = null; }
  const ctx = stageAmidaCanvas.getContext("2d"), W = stageAmidaCanvas.width, H = stageAmidaCanvas.height, { slotCount, goals, slots, strokes } = data, ex = data.excluded || [], stepX = slotCount > 1 ? (W - PAD_X * 2) / (slotCount - 1) : 0, computed = buildAmidaPaths(slotCount, strokes, W, H), paths = [];
  let pIdx = 0;
  for (let c = 0; c < slotCount; c++) {
    const slot = slots[c];
    if (!slot || ex.includes(slot.name)) continue;
    const color = TEAM_COLORS[pIdx++ % TEAM_COLORS.length], pts = (computed.find(r => r.startCol === c) || {}).pts || [{ x: PAD_X + c * stepX, y: PAD_TOP }, { x: PAD_X + c * stepX, y: H - PAD_BOT }], cumDist = [0];
    let totalDist = 0;
    for (let i = 1; i < pts.length; i++) { totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); cumDist.push(totalDist); }
    paths.push({ name: slot.name.slice(0, 6), color, pts, cumDist, totalDist });
  }
  function drawFrame(progress) {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#455a64";
    ctx.lineWidth = 2;
    for (let c = 0; c < slotCount; c++) {
      const x = PAD_X + c * stepX;
      ctx.beginPath(); ctx.moveTo(x, PAD_TOP); ctx.lineTo(x, H - PAD_BOT); ctx.stroke();
      const slot = slots[c], isEx = slot && ex.includes(slot.name);
      ctx.fillStyle = isEx ? "#ef5350" : (slot ? "#fff" : "#555");
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(slot ? `${slot.name.slice(0, 5)}${isEx ? "(外)" : ""}` : `#${c + 1}`, x, PAD_TOP - 10);
      ctx.fillStyle = "#f2a900";
      ctx.fillText(goals[c].replace("TEAM ", "T"), x, H - 12);
    }
    if (strokes) Object.values(strokes).forEach(s => drawPolyline(ctx, scaleStrokePoints(s.points, W, H), "rgba(242,169,0,0.45)", 2));
    paths.forEach(p => {
      const target = p.totalDist * progress;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.pts[0].x, p.pts[0].y);
      let hx = p.pts[0].x, hy = p.pts[0].y;
      for (let i = 1; i < p.pts.length; i++) {
        if (p.cumDist[i] <= target) { ctx.lineTo(p.pts[i].x, p.pts[i].y); hx = p.pts[i].x; hy = p.pts[i].y; }
        else {
          const seg = p.cumDist[i] - p.cumDist[i - 1], ratio = seg > 0 ? (target - p.cumDist[i - 1]) / seg : 0;
          hx = p.pts[i - 1].x + (p.pts[i].x - p.pts[i - 1].x) * ratio;
          hy = p.pts[i - 1].y + (p.pts[i].y - p.pts[i - 1].y) * ratio;
          ctx.lineTo(hx, hy);
          break;
        }
      }
      ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.fillRect(hx - 20, hy - 8, 40, 16);
      ctx.fillStyle = "#000";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.name, hx, hy);
    });
  }
  if (roomData.status === "amida_run") {
    const dur = data.animDuration || 4200, start = performance.now();
    const step = (now) => { const p = Math.min(1, (now - start) / dur); drawFrame(p); if (p < 1 && roomData.status === "amida_run") amidaAnimFrame = requestAnimationFrame(step); };
    amidaAnimFrame = requestAnimationFrame(step);
  } else drawFrame(1);
}
function renderTeams(teamsObj) {
  const entries = Object.entries(teamsObj).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  const myTeamEntry = entries.find(([, members]) => myName && members.includes(myName));
  const bannerHtml = myName ? `<div class="my-team-banner">あなたは <span>${escapeHtml(myTeamEntry ? myTeamEntry[0] : "対象外")}</span> になりました！</div>` : "";
  const gridHtml = `<div class="team-grid">` + entries.map(([name, members], idx) =>
    `<div class="team-card cinematic-in ${myTeamEntry?.[0] === name ? "is-mine" : ""}" style="--i:${idx}; --team-color:${TEAM_COLORS[idx % TEAM_COLORS.length]}"><div class="team-header"><span>${escapeHtml(name)}</span><span>${members.length}</span></div>${members.map(m => `<div class="team-member ${myName && m === myName ? "mine" : ""}">${escapeHtml(m)}</div>`).join("")}</div>`
  ).join("") + `</div>`;
  teamResult.innerHTML = stageTeamResult.innerHTML = bannerHtml + gridHtml;
}
window.resetResults = async () => { if (confirm("結果をリセットしますか？")) await setDoc(roomRef, { status: "idle", teams: null, amidaData: null, shuffleRunId: null }, { merge: true }); };

onSnapshot(roomRef, (docSnap) => {
  if (!docSnap.exists()) {
    setDoc(roomRef, {
      mode: "random", status: "idle", teamCount: 2, amidaSlotCount: 4,
      excluded: [], manualMembers: [], amidaExcluded: [], amidaManualMembers: [],
      teams: null, poll: null, logoArt: null, warRoomMemo: "",
      roles: [...DEFAULT_ROLES], danmakuPresets: [...DEFAULT_GAYA_PRESETS],
      activityPresets: [...DEFAULT_ACTIVITY_PRESETS], mkCandidates: [...DEFAULT_ACTIVITY_PRESETS], mkPick: null
    });
    return;
  }
  roomData = docSnap.data();
  const mode = roomData.mode || "random";
  if (!warRoomModal.classList.contains("hidden") && document.activeElement !== warRoomMemoInput) warRoomMemoInput.value = roomData.warRoomMemo || "";
  renderHeaderLogoArt(roomData.logoArt);
  renderHeaderSlot("headerArtLeftSlot", roomData.headerArtLeft, "left");
  renderHeaderSlot("headerArtRightSlot", roomData.headerArtRight, "right");
  renderPoll();
  renderRoleEditor();
  renderGayaPresets();
  renderActivityPresets();
  renderMarioKartBoard();
  tabRandom.classList.toggle("active", mode === "random");
  tabAmida.classList.toggle("active", mode === "amida");
  hostRandomArea.classList.toggle("hidden", mode !== "random");
  hostAmidaArea.classList.toggle("hidden", mode !== "amida");
  amidaPanel.classList.toggle("hidden", mode !== "amida");
  if (document.activeElement.id !== "teamCount") teamCount.value = roomData.teamCount || 2;
  if (document.activeElement.id !== "amidaSlotCount") amidaSlotCount.value = roomData.amidaSlotCount || 4;
  renderViewerList();
  renderManualMembers();
  renderAmidaManualMembers();
  renderAmidaExcluded();
  renderAmidaSlots();
  const startedNow = (roomData.status === "shuffling" && prevRoomStatus !== "shuffling") || (roomData.status === "amida_run" && prevRoomStatus !== "amida_run");
  if (startedNow) { playSe("start"); openModal("stageOverlayModal"); (mode === "amida" ? amidaPanel : teamResultCard).scrollIntoView({ behavior: "smooth", block: "center" }); }
  if (roomData.status === "done" && mode === "amida" && roomData.amidaData) {
    const amidaKey = String(roomData.amidaRunId || roomData.updatedAt || JSON.stringify(roomData.amidaData.goals || []));
    if (lastAmidaCelebratedKey !== amidaKey && prevRoomStatus === "amida_run") { lastAmidaCelebratedKey = amidaKey; playSe("fanfare"); launchConfetti(95); }
  }
  prevRoomStatus = roomData.status;
  if (roomData.status === "shuffling") {
    stageAmidaCanvas.classList.add("hidden");
    stageOverlayTitle.textContent = "RANDOM ORGANIZING...";
    const runId = roomData.shuffleRunId || `${roomData.teamCount || 2}_${(roomData.pool || []).join(",")}`;
    if (runId !== lastShuffleRunId && roomData.teams) { lastShuffleRunId = runId; playStepByStepShuffle(roomData.teams, roomData.pool || []); }
  } else if ((roomData.status === "amida_run" || roomData.status === "done") && mode === "amida" && roomData.amidaData) {
    stopShuffleAnimation();
    stageAmidaCanvas.classList.remove("hidden");
    stageOverlayTitle.textContent = "AMIDA RUN";
    drawFinalAmida(roomData.amidaData);
    if (roomData.status === "done" && roomData.teams) renderTeams(roomData.teams);
    else stageTeamResult.innerHTML = "";
  } else if (roomData.status === "done" && roomData.teams) {
    if (!shuffleStepTimers.length) { stopShuffleAnimation(); stageAmidaCanvas.classList.add("hidden"); stageOverlayTitle.textContent = "TEAM ASSIGNMENT"; renderTeams(roomData.teams); }
  } else {
    stopShuffleAnimation();
    closeModal("stageOverlayModal");
    stageAmidaCanvas.classList.add("hidden");
    stageTeamResult.innerHTML = "";
    drawAmidaPreview();
    teamResult.innerHTML = `<span class="status-note">代表者が開始するまでお待ちください...</span>`;
  }
}, (e) => reportError("roomSnapshot", e));

// ===== 要望・画廊 =====
window.submitFeatureRequest = async () => { const t = requestTextInput.value.trim(); if (!t) return; requestTextInput.value = ""; await addDoc(requestColRef, { text: t, by: myName || "匿名", createdAt: Date.now() }); };
window.deleteFeatureRequest = async (id) => { if (confirm("削除しますか？")) await deleteDoc(doc(db, "rooms", roomId, "featureRequests", id)); };
onSnapshot(query(requestColRef, orderBy("createdAt", "desc")), (snap) => {
  requestList.innerHTML = snap.empty ? `<span class="status-note">まだ要望はありません。</span>` : snap.docs.map(d => {
    const v = d.data(), dt = new Date(v.createdAt || Date.now()).toLocaleString("ja-JP", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit" });
    return `<div class="req-item"><div class="req-text">${escapeHtml(v.text || "")}</div><div class="req-meta"><span>${escapeHtml(v.by || "匿名")} / ${dt}</span><button class="header-art-del" onclick="deleteFeatureRequest('${d.id}')">削除</button></div></div>`;
  }).join("");
});
window.saveToGallery = async () => {
  await addDoc(galleryColRef, { image: doodleExpandCanvas.toDataURL("image/png"), by: getDoodleAuthors().join(", ") || myName || "メンバー", createdAt: Date.now() });
  alert("画廊に保存しました！");
};
window.deleteGalleryItem = async (id) => { if (confirm("削除しますか？")) await deleteDoc(doc(db, "rooms", roomId, "gallery", id)); };
function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || "").split(",");
  if (parts.length < 2) return null;
  const mime = (parts[0].match(/data:([^;]+)/) || [])[1] || "image/png", bin = atob(parts[1]), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
window.downloadGalleryImage = (id, withBg = true) => {
  const item = galleryItemsMap[id];
  if (!item?.image) return;
  const filename = `requiem-${id}.png`;
  const triggerDownload = (dataUrl) => {
    const blob = dataUrlToBlob(dataUrl);
    if (blob && URL?.createObjectURL) {
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  };
  if (!withBg) { triggerDownload(item.image); return; }
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || BG_RATIO_W;
    c.height = img.naturalHeight || BG_RATIO_H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0c0e0f";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    triggerDownload(c.toDataURL("image/png"));
  };
  img.src = item.image;
};
window.viewGalleryImage = (id) => {
  const item = galleryItemsMap[id];
  if (!item?.image) return;
  const dt = new Date(item.createdAt || Date.now()).toLocaleString("ja-JP", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit" });
  galleryPreviewTitle.textContent = `作品プレビュー（${item.by || "メンバー"}）`;
  galleryPreviewImg.src = item.image;
  galleryPreviewMeta.textContent = `作成者: ${item.by || "メンバー"} / ${dt}`;
  galleryPreviewStampBtn.onclick = () => sendStampDanmaku(id);
  galleryPreviewStickerBtn.onclick = () => startStickerPlacement(id);
  galleryPreviewSaveBtn.onclick = () => downloadGalleryImage(id, true);
  openModal("galleryPreviewModal");
};
onSnapshot(query(galleryColRef, orderBy("createdAt", "desc")), (snap) => {
  galleryItemsMap = {};
  if (snap.empty) { galleryGrid.innerHTML = `<span class="status-note">作品はありません。</span>`; return; }
  galleryGrid.innerHTML = snap.docs.map(d => {
    const v = d.data();
    galleryItemsMap[d.id] = v;
    const dt = new Date(v.createdAt || Date.now()).toLocaleString("ja-JP", { month:"numeric", day:"numeric", hour:"2-digit", minute:"2-digit" });
    return `<div class="gallery-item"><img src="${v.image}" alt="Art" onclick="viewGalleryImage('${d.id}')"><div class="gallery-meta">${escapeHtml(v.by || "メンバー")}<br>${dt}</div><div class="row" style="gap:4px;margin-bottom:4px;"><button class="btn-primary" style="flex:1;padding:6px 4px;font-size:11px;" onclick="sendStampDanmaku('${d.id}')">弾幕</button><button class="nav-btn" style="flex:1;padding:6px 4px;font-size:11px;" onclick="startStickerPlacement('${d.id}')">貼る</button></div><div class="row" style="gap:4px;"><button class="nav-btn" style="flex:1;padding:6px 4px;font-size:11px;color:#cfd8dc;" onclick="downloadGalleryImage('${d.id}',true)">保存</button><button class="btn-reset" style="width:auto;margin-top:0;padding:6px 8px;font-size:11px;" onclick="deleteGalleryItem('${d.id}')">削除</button></div></div>`;
  }).join("");
});

function escapeHtml(s) { return String(s).replace(/[&<>"']/g, m => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[m])); }
function escapeAttr(s) { return String(s).replace(/'/g, "\\'"); }
