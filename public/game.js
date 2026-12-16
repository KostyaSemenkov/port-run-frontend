import { createRenderer } from "./city.js";
import { createAtlas } from "./atlas.js";
import { createNavigation } from "./navigation.js";
import { plaques } from "./demo.js";

const byId = (id) => document.getElementById(id);
const canvas = byId("city");
const renderer = createRenderer(canvas);
const atlas = createAtlas(renderer);
const form = byId("join-form");
const nickname = byId("nickname");
const help = byId("help");
const number = new Intl.NumberFormat("ru");
const keyMap = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "fire", ShiftLeft: "brake", ShiftRight: "brake", KeyE: "action",
};
const held = new Map();
const emptyInput = { up:false, down:false, left:false, right:false, brake:false, action:false, fire:false };
const weaponNames = { pistol: "Пистолет", smg: "Автомат", machinegun: "Пулемёт" };
let socket, myId, world, forcedGuest = false, guestSession, previousDeliveries, onlineCount;
let worldRequest = 0, connecting = false, noticeTimer, pingGeneration = 0, boardVersion = 0;
let listedCargo = "";
let nearPlaque, radioTimer, lastMission, lastRoomSize;
const feedback = byId("feedback");
const mapButtons = [...document.querySelectorAll("[data-map]")];
const descriptions = {
  port: "Забирайте грузы в доках и развозите их по портовым улицам.",
  neon: "Ночная смена среди вывесок, клубов и залов игровых автоматов.",
  polar: "Доставляйте грузы по широким дорогам между ангарами и радарами.",
};
const occupancy = new Map();
const requestedMap = new URLSearchParams(location.search).get("map");
let selected = mapButtons.some(btn => btn.dataset.map === requestedMap) ? requestedMap : "port";
let shareTimer, navigate;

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
function radio(message, duration = 5500) {
  const el = byId("radio-note");
  clearTimeout(radioTimer);
  el.textContent = message;
  el.hidden = !message;
  if (message) radioTimer = setTimeout(() => radio(""),duration);
}
function readPlaque() {
  if (nearPlaque) radio(nearPlaque.message,9000);
  if (myId) canvas.focus({preventScroll:true});
}
byId("plaque-action").addEventListener("click",readPlaque);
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
function reportOccupancy(id, value) {
  occupancy.set(id, value);
  text("count-" + id, (Number.isInteger(value) ? value : "—") + " / 10");
  if (id === selected) setCount(value);
}
async function health() {
  if (socket || connecting) return;
  const generation = ++pingGeneration;
  try {
    const status = await json("/api/health");
    if (socket || generation !== pingGeneration) return;
    for (const btn of mapButtons) {
      const id = btn.dataset.map;
      const count = status.maps?.find(m => m.id === id)?.online;
      reportOccupancy(id, count ?? (id === "port" ? status.online : null));
    }
    connection("Сервер онлайн","ok");
  } catch {
    if (socket || generation !== pingGeneration) return;
    for (const btn of mapButtons) reportOccupancy(btn.dataset.map, null);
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
function mapQuery() { return "?map=" + selected; }
async function loadWorld() {
  const request = ++worldRequest;
  world = null;
  byId("map-open").disabled = true;
  byId("join").disabled = true;
  byId("reload-world").disabled = true;
  byId("map-error").hidden = true;
  byId("canvas-wrap").classList.add("loading");
  text("view-label", "Загрузка карты…");
  for (const btn of mapButtons) {
    const active = btn.dataset.map === selected;
    btn.setAttribute("aria-pressed", String(active));
    if (active) {
      const name = btn.querySelector("b").textContent;
      text("map-name", name);
      document.title = "PORT RUN — " + name;
    }
  }
  text("map-description", descriptions[selected]);
  setCount(occupancy.get(selected));
  try {
    const data = await json("/api/world" + mapQuery());
    if (request !== worldRequest) return;
    if ((data.id ?? "port") !== selected) throw Error("Unexpected map");
    renderer.setWorld(data);
    navigate = createNavigation(data);
    atlas.setWorld(data);
    atlas.update(null,null,[],[]);
    world = data;
    byId("map-open").disabled = false;
    byId("join").disabled = connecting;
    text("view-label", "Обзор карты");
  } catch {
    if (request !== worldRequest) return;
    text("view-label", "Нет связи");
    byId("map-error").hidden = false;
  } finally {
    if (request === worldRequest) {
      byId("canvas-wrap").classList.remove("loading");
      byId("reload-world").disabled = false;
    }
  }
}
for (const btn of mapButtons) {
  btn.onclick = () => {
    if (socket || connecting || (btn.dataset.map === selected && world)) return;
    selected = btn.dataset.map;
    history.replaceState(null, "", mapQuery());
    announce("");
    byId("share-feedback").hidden = true;
    void loadWorld();
  };
}
byId("share").onclick = async () => {
  const url = new URL(mapQuery(), location.href).href;
  try {
    await navigator.clipboard.writeText(url);
    byId("share-feedback").hidden = false;
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => byId("share-feedback").hidden = true, 2500);
  } catch {
    release();
    window.prompt("Скопируйте ссылку на карту", url);
  }
  if (myId) canvas.focus({preventScroll:true});
};

function sendInput() {
  if (myId == null || socket?.readyState !== WebSocket.OPEN) return;
  const message = {type:"input", ...emptyInput, brake:atlas.open};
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
function toggleAtlas() {
  if (atlas.open) {
    atlas.close();
  } else if (world && !connecting && !help.open) {
    atlas.show();
    renderer.setPaused(true);
    release();
  }
}
byId("map-open").onclick = byId("map-close").onclick = byId("zones-open").onclick = toggleAtlas;
byId("atlas").addEventListener("close", () => {
  renderer.setPaused(atlas.open);
  release();
  if (myId) canvas.focus({preventScroll:true});
});
byId("atlas").addEventListener("click", ev => { if (ev.target === byId("atlas")) atlas.close(); });
canvas.addEventListener("click", ev => {
  if (renderer.onMiniMap(ev.offsetX,ev.offsetY)) toggleAtlas();
});
window.addEventListener("keydown",ev => {
  if (ev.code === "KeyM" && !ev.repeat && !ev.ctrlKey && !ev.altKey && !ev.metaKey &&
      !ev.target.closest?.("input,textarea")) {
    ev.preventDefault();
    toggleAtlas();
    return;
  }
  if (atlas.open) return;
  if (ev.code === "Escape" && document.body.classList.contains("expanded") && !help.open) {
    expand(false); return;
  }
  if (myId == null || help.open || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.("input,textarea")) return;
  if (ev.code === "KeyC" && nearPlaque && !ev.repeat) {
    ev.preventDefault();
    readPlaque();
    return;
  }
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
  for (const btn of mapButtons) btn.disabled = value;
  nickname.disabled = value;
  byId("join").disabled = value || !world;
  byId("guest").disabled = value;
  text("join",value ? "Подключение…" : "Начать смену");
}
function showGame(value) {
  byId("lobby").hidden = value;
  byId("active").hidden = !value;
  byId("speed-box").hidden = !value;
  byId("car-hud").hidden = !value;
  byId("touch-strip").hidden = !value;
  text("view-label",value ? "На смене" : "Обзор карты");
  text("panel-title", value ? "Диспетчерская" : "Выберите карту");
  if (!value) {
    if (atlas.open) atlas.close();
    atlas.update(null,null,[],[]);
    radio("");
    listedCargo = "";
    nearPlaque = lastMission = lastRoomSize = undefined;
    byId("plaque-action").hidden = true;
    byId("view-label").parentElement.classList.remove("pursued");
    text("map-status","Зоны сдачи");
    byId("map-status").parentElement.classList.remove("pickup");
    renderer.setFrame([],null,null,[]);
  }
}
function updateFrame({players,mission,patrols = [],cargo = [],weapons = [],shots = []}) {
  if (myId == null) return;
  if (onlineCount !== players.length) reportOccupancy(selected, players.length);
  const me = players.find(p => p.id === myId);
  if (!me) return;
  const destination = mission && world.stops.find(s => s.id === mission.target);
  const route = navigate(me,destination);
  renderer.setFrame(players,myId,mission,patrols,{cargo,weapons,shots,route});
  atlas.update(me,mission,cargo,weapons,route);
  text("driver-name",me.name);
  text("score",number.format(me.score));
  text("deliveries",number.format(me.deliveries));
  if (previousDeliveries !== undefined && previousDeliveries < me.deliveries) {
    announce("Заказ выполнен. Очки начислены!",true);
    radio("Деплой зелёный. Груз в проде.");
    void leaderboard();
  } else if (mission && lastMission === false) {
    radio("Сборка прошла. Контейнер едет на деплой.");
  } else if (players.length === 10 && lastRoomSize !== 10) {
    radio("Все 10 в городе. Оркестратор доволен.");
  }
  lastMission = Boolean(mission);
  lastRoomSize = players.length;
  previousDeliveries = me.deliveries;
  const driving = me.mode === "car";
  const wrecked = me.mode === "wreck";
  text("speed",wrecked ? me.respawnIn : driving ? Math.round(Math.abs(me.speed)*.45) : "Пешком");
  text("speed-unit",wrecked ? "с" : driving ? "км/ч" : "");
  text("weapon",weaponNames[me.weapon]);
  const health = byId("car-health");
  if (health.getAttribute("aria-valuenow") !== String(me.hp)) {
    health.setAttribute("aria-valuenow",me.hp);
    for (const [i,bar] of Array.from(health.children).entries()) bar.classList.toggle("lost",i >= me.hp);
  }
  text("cargo-count",cargo.length);
  const cargoKey = cargo.map(s => s.id).join(",");
  if (cargoKey !== listedCargo) {
    byId("cargo-list").replaceChildren(...cargo.map(s => {
      const item = document.createElement("li");
      item.textContent = s.name;
      return item;
    }));
    listedCargo = cargoKey;
  }
  const distance = s => Math.hypot(me.x-s.x,me.y-s.y);
  nearPlaque = wrecked ? undefined : (world.plaques ?? plaques).find(plaque => distance(plaque) <= 68);
  byId("plaque-action").hidden = !nearPlaque;
  const pickup = cargo.reduce((best,s) => best && distance(best) <= distance(s) ? best : s,null);
  const stop = destination || pickup;
  const canAct = !wrecked && stop && distance(stop) <= 52;
  const zone = mission ? world.deliveryStops.indexOf(mission.target) + 1 : 0;
  byId("map-status").parentElement.classList.toggle("pickup",!mission);
  byId("objective").parentElement.classList.toggle("delivering",Boolean(mission));
  const nearCar = me.mode === "foot" && Math.hypot(me.x-me.carX,me.y-me.carY)<=54;
  const pursued = patrols.some(p => p.chasing === myId);
  byId("view-label").parentElement.classList.toggle("pursued",pursued);
  text("view-label",wrecked ? "Машина выбыла" : pursued ? "Погоня" : driving ? "За рулём" : "Пешком");
  text("map-status",wrecked ? "Возвращение в город…" : canAct ? (mission ? "E · Сдать груз" : "E · Забрать груз") : nearCar ? "E · Сесть в машину" : stop ? (mission ? "Сдача №" + zone + " · " : "Ближайший груз · ") + stop.name : "Свободное перемещение");
  text("reward",mission ? "+" + number.format(mission.reward) + " оч." : "");
  text("objective",mission ? "Доставить груз" : "Забрать любой груз");
  text("objective-details",stop ? (zone ? "Зона №" + zone + " · " : "") + stop.name + (mission?.risky ? " · Рискованный заказ" : "") + (canAct ? " · Нажмите E" : "") : "");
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
  const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws" + mapQuery());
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
      if ((m.map ?? "port") !== selected) {
        explanation = "Карта на сервере обновилась. Перезагрузите страницу.";
        ws.close();
        return;
      }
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
      if (m.code === "full") reportOccupancy(selected, 10);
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
