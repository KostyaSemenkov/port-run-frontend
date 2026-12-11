import { createRenderer } from "./city.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("city");
const renderer = createRenderer(canvas);
const form = byId("join-form");
const nickname = byId("nickname");
const help = byId("help");
const number = new Intl.NumberFormat("ru");
const keyMap = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "brake", KeyE: "action",
};
const held = new Map();
const emptyInput = { up:false, down:false, left:false, right:false, brake:false, action:false };
let socket, myId, world, forcedGuest = false, guestSession, previousDeliveries, onlineCount;
let worldRequest = false, connecting = false, noticeTimer, pingGeneration = 0, boardVersion = 0;
const feedback = byId("feedback");

function stored(area,key) { try { return window[area].getItem("portrun." + key); } catch { return null; } }
function store(area,key,value) { try { window[area].setItem("portrun." + key,value); } catch { /* Storage is optional for this session. */ } }
guestSession = Boolean(stored("sessionStorage","guestToken"));
let memoryToken = stored("sessionStorage","guestToken") || stored("localStorage","token");
nickname.value = (guestSession && stored("sessionStorage","guestName")) || stored("localStorage","name") || "";

function text(id, value) {
  const el = byId(id), str = String(value);
  if (el.textContent !== str) el.textContent = str;
}
function connection(label, state) {
  text("connection-text", label);
  byId("lamp").className = state;
}
function announce(message, transient = false) {
  clearTimeout(noticeTimer);
  feedback.textContent = message;
  feedback.hidden = !message;
  if (transient) noticeTimer = setTimeout(() => announce(""), 6000);
}
async function json(path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const r = await fetch(path, {cache:"no-store",signal:controller.signal});
    if (!r.ok) throw Error(r.status);
    return await r.json();
  } finally { clearTimeout(timeout); }
}
function setCount(value) {
  onlineCount = value;
  text("online-count", Number.isInteger(value) ? value : "—");
}
async function health() {
  if (socket || connecting) return;
  const generation = ++pingGeneration;
  try {
    const status = await json("/api/health");
    if (socket || generation !== pingGeneration) return;
    setCount(status.online);
    connection("Сервер онлайн","ok");
  } catch {
    if (socket || generation !== pingGeneration) return;
    setCount(null);
    connection("Сервер недоступен","fail");
  }
}
async function leaderboard() {
  const version = ++boardVersion;
  try {
    const {leaders} = await json("/api/leaderboard");
    if (version !== boardVersion) return;
    const nodes = leaders.slice(0,10).map((leader,i) => {
      const row = document.createElement("li");
      for (const [j,value] of [String(i+1).padStart(2,"0"),leader.name,number.format(leader.score)].entries()) {
        const el = document.createElement(j===2 ? "b":"span");
        el.textContent = value;
        if (j === 2) el.title = "Очки";
        row.append(el);
      }
      return row;
    });
    byId("leaders").replaceChildren(...nodes);
    text("leaders-empty","Пока нет доставок. Завершите первый заказ, чтобы попасть в рейтинг.");
    byId("leaders-empty").hidden = nodes.length > 0;
  } catch {
    if (version !== boardVersion) return;
    text("leaders-empty","Не удалось обновить рейтинг.");
    byId("leaders-empty").hidden = false;
  }
}
async function loadWorld() {
  if (worldRequest) return;
  worldRequest = true;
  byId("reload-world").disabled = true;
  try {
    world = await json("/api/world");
    renderer.setWorld(world);
    byId("map-error").hidden = true;
    byId("join").disabled = connecting;
  } catch {
    world = null;
    byId("map-error").hidden = false;
    byId("join").disabled = true;
  } finally {
    worldRequest = false;
    byId("reload-world").disabled = false;
  }
}

function sendInput() {
  if (myId == null || socket?.readyState !== WebSocket.OPEN) return;
  const message = {type:"input", ...emptyInput};
  for (const key of held.values()) message[key] = true;
  socket.send(JSON.stringify(message));
}
function setControl(source,key,down) {
  if (down && held.get(source) === key) return;
  if (down) held.set(source,key);
  else if (!held.delete(source)) return;
  sendInput();
  const stillHeld = new Set(held.values());
  for (const btn of document.querySelectorAll("[data-key]")) btn.classList.toggle("is-held",stillHeld.has(btn.dataset.key));
}
function release() {
  held.clear();
  sendInput();
  document.querySelectorAll(".is-held").forEach(el => el.classList.remove("is-held"));
}
window.addEventListener("keydown",ev => {
  if (ev.code === "Escape" && document.body.classList.contains("expanded") && !help.open) {
    expand(false); return;
  }
  if (myId == null || help.open || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.("input,textarea")) return;
  if (ev.code === "Space" && ev.target.closest?.("button,a")) return;
  const key = keyMap[ev.code];
  if (key) { ev.preventDefault(); setControl(ev.code,key,true); }
});
window.addEventListener("keyup", ev => {
  const key = keyMap[ev.code];
  if (key && held.has(ev.code)) { ev.preventDefault(); setControl(ev.code,key,false); }
});
for (const btn of document.querySelectorAll("[data-key]")) {
  btn.addEventListener("pointerdown", ev => {
    if (myId == null) return;
    ev.preventDefault();
    btn.setPointerCapture(ev.pointerId);
    setControl(ev.pointerId,btn.dataset.key,true);
  });
  for (const event of ["pointerup","pointercancel","lostpointercapture"]) {
    btn.addEventListener(event,ev => setControl(ev.pointerId,btn.dataset.key,false));
  }
}
window.addEventListener("blur",release);
document.addEventListener("visibilitychange",() => { if (document.hidden) release(); });
byId("help-open").onclick = () => { release(); help.showModal(); };
byId("help-close").onclick = () => help.close();
help.addEventListener("click", ev => { if (ev.target === help) help.close(); });
function expand(value) {
  document.body.classList.toggle("expanded",value);
  const label = value ? "Свернуть" : "Развернуть";
  text("expand-text",label);
  byId("expand").setAttribute("aria-label",label+" карту");
  byId("expand").title = label+" карту";
}
byId("expand").onclick = () => expand(!document.body.classList.contains("expanded"));
byId("reload-world").onclick = loadWorld;

function setBusy(value) {
  connecting = value;
  nickname.disabled = value;
  byId("join").disabled = value || !world;
  byId("guest").disabled = value;
  text("join",value ? "Подключение…" : "Войти в город");
}
function showGame(value) {
  byId("lobby").hidden = value;
  byId("active").hidden = !value;
  byId("speed-box").hidden = !value;
  byId("touch-strip").hidden = !value;
  text("view-label",value ? "На смене" : "Обзор города");
  if (!value) {
    byId("view-label").parentElement.classList.remove("pursued");
    text("map-status","Карта района");
    renderer.setFrame([],null,null,[]);
  }
}
function updateFrame({players,mission,patrols = []}) {
  if (myId == null) return;
  renderer.setFrame(players,myId,mission,patrols);
  setCount(players.length);
  const me = players.find(p => p.id === myId);
  if (!me) return;
  text("driver-name",me.name);
  text("score",number.format(me.score));
  text("deliveries",number.format(me.deliveries));
  if (previousDeliveries !== undefined && previousDeliveries < me.deliveries) {
    announce("Заказ выполнен. Очки начислены!",true);
    void leaderboard();
  }
  previousDeliveries = me.deliveries;
  const driving = me.mode === "car";
  text("speed",driving ? Math.round(Math.abs(me.speed)*.45) : "Пешком");
  text("speed-unit",driving ? "км/ч" : "");
  const stop = world?.stops.find(s => s.id === mission?.target);
  const pickup = mission?.phase === "pickup";
  const canAct = stop && Math.hypot(me.x-stop.x,me.y-stop.y)<=52;
  const nearCar = !driving && Math.hypot(me.x-me.carX,me.y-me.carY)<=54;
  const pursued = patrols.some(p => p.chasing === myId);
  byId("view-label").parentElement.classList.toggle("pursued",pursued);
  text("view-label",pursued ? "Погоня" : driving ? "За рулём" : "Пешком");
  text("map-status",canAct ? (pickup ? "E · Забрать груз" : "E · Сдать груз") : nearCar ? "E · Сесть в машину" : stop ? (pickup ? "За грузом · " : "Доставка · ") + stop.name : "Свободное перемещение");
  text("reward",mission ? "+" + number.format(mission.reward) + " оч." : "");
  text("objective",stop ? (pickup ? "Забрать груз" : "Доставить груз") : "Получение задания…");
  text("objective-details",stop ? stop.name + (mission.risky ? " · Рискованный заказ" : "") + (canAct ? " · Нажмите E" : "") : "");
}

function connect(asGuest = false) {
  if (socket || !world || !form.reportValidity()) return;
  const name = nickname.value.trim();
  if (!name) {
    nickname.setCustomValidity("Введите позывной.");
    nickname.reportValidity();
    return;
  }
  forcedGuest = asGuest;
  byId("guest").hidden = true;
  announce("");
  setBusy(true);
  ++pingGeneration;
  connection("Подключаемся…","");
  const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
  socket = ws;
  let explanation = "", intentional = false;
  const timeout = setTimeout(() => {
    if (myId == null && socket === ws) { explanation = "Сервер долго отвечает. Попробуйте войти снова."; ws.close(); }
  },11000);
  ws.onopen = () => {
    const token = asGuest ? undefined : memoryToken || undefined;
    ws.send(JSON.stringify({type:"join",name,token}));
  };
  ws.onmessage = ({data}) => {
    if (ws !== socket) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.type === "welcome") {
      clearTimeout(timeout);
      myId = m.id;
      previousDeliveries = undefined;
      memoryToken = m.token;
      if (forcedGuest || guestSession) {
        guestSession = true;
        store("sessionStorage","guestToken",m.token);
        store("sessionStorage","guestName",name);
      } else {
        store("localStorage","token",m.token);
        store("localStorage","name",name);
      }
      setBusy(false);
      showGame(true);
      text("driver-name",name);
      connection("В эфире","ok");
      canvas.focus({preventScroll:true});
      if (matchMedia("(max-width:780px)").matches) canvas.scrollIntoView({block:"start"});
    } else if (m.type === "state") updateFrame(m);
    else if (m.type === "notice") announce(m.message,true);
    else if (m.type === "error") {
      explanation = m.message || "Не удалось войти в город.";
      if (m.code === "in_use") byId("guest").hidden = false;
      if (m.code === "full") setCount(10);
      ws.close();
    }
  };
  byId("leave").onclick = () => { intentional = true; release(); ws.close(1000); };
  ws.onclose = () => {
    clearTimeout(timeout);
    if (socket !== ws) return;
    const wasPlaying = myId != null;
    myId = null;
    socket = null;
    release();
    showGame(false);
    setBusy(false);
    if (document.body.classList.contains("expanded")) expand(false);
    announce(explanation || (intentional ? "Смена завершена. Ваши очки сохранены." : wasPlaying ? "Связь прервалась. Войдите снова, чтобы продолжить." : "Не удалось подключиться. Попробуйте ещё раз."));
    void health();
    void leaderboard();
  };
  ws.onerror = () => { connection("Нет связи","fail"); };
}
nickname.addEventListener("input",() => nickname.setCustomValidity(""));
form.onsubmit = ev => { ev.preventDefault(); connect(); };
byId("guest").onclick = () => connect(true);
window.addEventListener("pagehide",() => { release(); if (socket?.readyState === WebSocket.OPEN) socket.close(1000); });
setInterval(() => { if (myId != null && !document.hidden && held.size) sendInput(); },200);
setInterval(() => { if (!document.hidden) { void health(); void leaderboard(); } },10000);
void loadWorld();
void health();
void leaderboard();
