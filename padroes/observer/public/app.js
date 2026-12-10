const chatEl = document.getElementById("chat");
const form = document.getElementById("form");
const promptInput = document.getElementById("prompt");
const sendBtn = document.getElementById("send");
const resetBtn = document.getElementById("reset");
const maosLivres = document.getElementById("maos-livres");
const sessionStatus = document.getElementById("session-status");
const systemPromptEl = document.getElementById("system-prompt");

let sessionId = null;
let handoff = false;
let responseWarning = "";
let handoffWarning = "";
let pendingAutoplay = false;

function markdownToSpeech(text) {
  let t = text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/\|/g, " ")
    .replace(/-{3,}/g, " ")
    .replace(/\n{3,}/g, "\n\n");
  return t.trim();
}

function speak(text, autoplay = false) {
  const plain = markdownToSpeech(text);
  if (!plain || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(plain);
  u.lang = "pt-BR";
  u.rate = 1.02;
  const voices = window.speechSynthesis.getVoices();
  const pt =
    voices.find((v) => v.lang?.toLowerCase().startsWith("pt")) ||
    voices.find((v) => v.lang?.toLowerCase().includes("pt"));
  if (pt) u.voice = pt;
  if (autoplay) setTimeout(() => window.speechSynthesis.speak(u), 400);
  return u;
}

function renderTts(plainSpeech, key, autoplay) {
  const row = document.createElement("div");
  row.className = "tts-row";
  const play = document.createElement("button");
  play.type = "button";
  play.textContent = "🔊 Ouvir resposta";
  const stop = document.createElement("button");
  stop.type = "button";
  stop.textContent = "⏹ Parar";
  const hint = document.createElement("span");
  hint.className = "tts-hint";
  hint.textContent = " Voz pt-BR (navegador)";
  play.addEventListener("click", () => {
    const u = speak(plainSpeech);
    if (u) window.speechSynthesis.speak(u);
  });
  stop.addEventListener("click", () => window.speechSynthesis.cancel());
  row.append(play, stop, hint);
  if (autoplay && maosLivres.checked) speak(plainSpeech, true);
  return row;
}

function osmLink(lat, lon, zoom = 16) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`;
}

/** Pontos vermelhos no mapa (equivalente ao pydeck ScatterplotLayer do Streamlit). */
function mountLeafletMap(mapEl, pins) {
  if (typeof L === "undefined") return;

  const map = L.map(mapEl, {
    preferCanvas: true,
    scrollWheelZoom: true,
  });

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors",
  }).addTo(map);

  const group = L.featureGroup();
  for (const p of pins) {
    const lat = Number(p.lat);
    const lon = Number(p.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const title = p.icao || p.label || "Heliponto";
    L.circleMarker([lat, lon], {
      radius: 10,
      color: "#9b1c1c",
      weight: 2,
      fillColor: "#dc2828",
      fillOpacity: 0.92,
    })
      .bindPopup(`<strong>${title}</strong>${p.label ? `<br>${p.label}` : ""}`)
      .addTo(group);
  }
  group.addTo(map);

  const fit = () => {
    map.invalidateSize({ animate: false, pan: false });
    if (group.getLayers().length === 0) return;
    if (group.getLayers().length === 1) {
      const ll = group.getLayers()[0].getLatLng();
      map.setView(ll, 14);
    } else {
      map.fitBounds(group.getBounds(), { padding: [32, 32], maxZoom: 14 });
    }
  };

  map.whenReady(() => {
    fit();
    requestAnimationFrame(fit);
    setTimeout(fit, 100);
    setTimeout(fit, 350);
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => fit()).observe(mapEl);
  }
}

function renderMap(payload, container) {
  let pins = payload.map_pins || [];
  if (!pins.length && payload.map_lat != null && payload.map_lon != null) {
    pins = [
      {
        lat: payload.map_lat,
        lon: payload.map_lon,
        label: payload.map_label || "",
        icao: "",
      },
    ];
  }
  if (!pins.length) return;

  const warn = document.createElement("p");
  warn.className = "map-warn";
  warn.textContent =
    "Mapa didático: não use para navegação, planejamento ou operação de voo.";
  container.appendChild(warn);

  const mapEl = document.createElement("div");
  mapEl.className = "map-box";
  mapEl.setAttribute("role", "img");
  mapEl.setAttribute("aria-label", `Mapa com ${pins.length} heliponto(s)`);
  container.appendChild(mapEl);
  chatEl.scrollTop = chatEl.scrollHeight;
  requestAnimationFrame(() => mountLeafletMap(mapEl, pins));

  if (pins.length === 1) {
    const p = pins[0];
    const a = document.createElement("a");
    a.className = "osm-link";
    a.href = osmLink(p.lat, p.lon);
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = `Abrir ${p.label || "heliponto"} no OpenStreetMap`;
    container.appendChild(a);
  } else {
    const det = document.createElement("details");
    det.open = pins.length <= 12;
    det.innerHTML = `<summary>Links OpenStreetMap (${pins.length} pontos)</summary><ul></ul>`;
    const ul = det.querySelector("ul");
    for (const p of pins) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = osmLink(p.lat, p.lon);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = p.icao || p.label || "Ponto";
      li.appendChild(a);
      ul.appendChild(li);
    }
    container.appendChild(det);
  }

  const cap = document.createElement("p");
  cap.className = "caption";
  cap.innerHTML =
    'Visualização didática — tiles © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.';
  container.appendChild(cap);
}

function appendMessage(role, display, jsonOut, isHandoff) {
  const wrap = document.createElement("article");
  wrap.className = `msg ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "🧑‍✈️" : "🚁";
  const body = document.createElement("div");
  body.className = "body";

  if (role === "assistant" && isHandoff) {
    const hb = document.createElement("div");
    hb.className = "handoff-box";
    hb.textContent = handoffWarning;
    body.appendChild(hb);
  }

  const content = document.createElement("div");
  content.className = "content";
  content.innerHTML = marked.parse(display, { breaks: true });
  body.appendChild(content);

  if (role === "assistant") {
    const cap = document.createElement("p");
    cap.className = "response-warn";
    cap.textContent = responseWarning;
    body.appendChild(cap);

    let speech = `${display}\n\n${responseWarning}`;
    if (isHandoff) speech += `\n\n${handoffWarning}`;
    body.appendChild(
      renderTts(speech, `msg-${Date.now()}`, pendingAutoplay && role === "assistant"),
    );
    pendingAutoplay = false;

    if (jsonOut) renderMap(jsonOut, body);

    const details = document.createElement("details");
    details.className = "json-out";
    details.innerHTML = "<summary>JSON validado (Pydantic V2)</summary>";
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(jsonOut, null, 2);
    details.appendChild(pre);
    body.appendChild(details);
  }

  wrap.append(avatar, body);
  chatEl.appendChild(wrap);
  chatEl.scrollTop = chatEl.scrollHeight;
}

function updateMetrics(m) {
  document.getElementById("m-messages").textContent = m.messageCount;
  document.getElementById("m-pruned").textContent = m.prunedCount;
  document.getElementById("m-tokens").textContent = m.tokensEstimate;
  document.getElementById("m-fallbacks").textContent = m.consecutiveFallbacks;
  document.getElementById("m-tma").textContent = m.lastTma;
  handoff = m.handoff;
  if (handoff) {
    sessionStatus.className = "banner err";
    sessionStatus.textContent = handoffWarning;
  } else {
    sessionStatus.className = "banner ok";
    sessionStatus.textContent = "Sessão ativa";
  }
}

async function loadHealth() {
  const res = await fetch("/api/health");
  const data = await res.json();
  document.getElementById("m-llm").textContent = data.llmOn ? "ON" : "OFF";
  document.getElementById("m-llm-detail").textContent = data.llmOn ? data.llm : "";
  systemPromptEl.textContent = data.systemPrompt;
  responseWarning = data.responseWarning;
  handoffWarning = data.handoffWarning;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (handoff) return;
  const message = promptInput.value.trim();
  if (!message) return;

  appendMessage("user", message, null, false);
  promptInput.value = "";
  sendBtn.disabled = true;

  try {
    if (maosLivres.checked) pendingAutoplay = true;
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, sessionId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Erro na API");

    sessionId = data.sessionId;
    if (data.blocked) {
      const hb = document.createElement("p");
      hb.className = "handoff-box";
      hb.textContent = data.handoffWarning;
      chatEl.appendChild(hb);
      return;
    }

    document.getElementById("m-llm").textContent = data.llmOn ? "ON" : "OFF";
    document.getElementById("m-llm-detail").textContent = data.llmOn ? data.llm : "";
    updateMetrics(data.metrics);
    appendMessage(
      "assistant",
      data.display,
      data.response,
      data.response.requires_handoff,
    );
  } catch (err) {
    appendMessage("assistant", `Erro: ${err.message}`, null, false);
  } finally {
    sendBtn.disabled = false;
    promptInput.focus();
  }
});

resetBtn.addEventListener("click", async () => {
  if (sessionId) {
    await fetch("/api/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
  }
  sessionId = null;
  handoff = false;
  chatEl.innerHTML = "";
  updateMetrics({
    messageCount: 0,
    prunedCount: 1,
    tokensEstimate: 0,
    consecutiveFallbacks: 0,
    lastTma: "—",
    handoff: false,
  });
  await loadHealth();
});

loadHealth().catch(console.error);
window.speechSynthesis?.onvoiceschanged?.(() => {});