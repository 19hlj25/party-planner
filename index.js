// =====================
// Config
// =====================
const COHORT = "2511-FTB-CT-WEB-PT"; // <-- replace me (ex: "2511-FTB-CT-WEB-PT")
const BASE_URL = `https://fsa-crud-2aa9294fe819.herokuapp.com/api/${COHORT}`;

// =====================
// State
// =====================
const state = {
  events: [],
  selectedEvent: null, // full event object (id, name, date, description, location)
  selectedEventId: null,
  guests: [],          // extension
  rsvps: [],           // extension
  isLoading: false,
  error: null,
};

// =====================
// API helpers (all try/catch)
// =====================
async function apiGet(path) {
  try {
    const res = await fetch(`${BASE_URL}${path}`);
    if (!res.ok) {
      throw new Error(`Request failed (${res.status}) for ${path}`);
    }
    const json = await res.json();
    // This API returns { success, data } schema. :contentReference[oaicite:3]{index=3}
    return json.data;
  } catch (err) {
    // rethrow so callers can handle, but ensure it was caught explicitly here
    throw err;
  }
}

async function fetchEvents() {
  try {
    state.isLoading = true;
    state.error = null;
    render();

    const events = await apiGet("/events"); // GET all events :contentReference[oaicite:4]{index=4}
    state.events = Array.isArray(events) ? events : [];
  } catch (err) {
    state.error = err.message || "Failed to fetch events.";
  } finally {
    state.isLoading = false;
    render();
  }
}

async function fetchSingleEvent(eventId) {
  try {
    state.isLoading = true;
    state.error = null;
    render();

    const event = await apiGet(`/events/${eventId}`); // GET single event :contentReference[oaicite:5]{index=5}
    state.selectedEvent = event;
  } catch (err) {
    state.error = err.message || "Failed to fetch selected event.";
    state.selectedEvent = null;
  } finally {
    state.isLoading = false;
    render();
  }
}

// =====================
// Extensions: guests + rsvps
// =====================
async function fetchGuestsAndRsvpsIfNeeded() {
  // You can call this once at startup; it enables the "guest list" extension.
  try {
    const [guests, rsvps] = await Promise.all([
      apiGet("/guests"), // :contentReference[oaicite:6]{index=6}
      apiGet("/rsvps"),  // :contentReference[oaicite:7]{index=7}
    ]);

    state.guests = Array.isArray(guests) ? guests : [];
    state.rsvps = Array.isArray(rsvps) ? rsvps : [];
    render();
  } catch (err) {
   
    state.error = state.error || (err.message || "Failed to fetch guests/RSVPs.");
    render();
  }
}

function getGuestsForSelectedEvent() {
  try {
    if (!state.selectedEvent) return [];

    const eventId = state.selectedEvent.id;
    const attendingGuestIds = new Set(
      state.rsvps
        .filter((r) => r.eventId === eventId)
        .map((r) => r.guestId)
    );

    return state.guests.filter((g) => attendingGuestIds.has(g.id));
  } catch (err) {
   
    return [];
  }
}


function App() {
  const container = document.createElement("div");
  container.className = "app";

  const header = document.createElement("header");
  header.className = "header";
  header.innerHTML = `<h1>Upcoming Parties</h1><p>Fullstack Convention Center Events</p>`;
  container.appendChild(header);

  const main = document.createElement("main");
  main.className = "main";

  main.appendChild(PartyList());
  main.appendChild(PartyDetails());

  container.appendChild(main);

  if (state.error) {
    const error = document.createElement("div");
    error.className = "error";
    error.textContent = state.error;
    container.appendChild(error);
  }

  return container;
}

function PartyList() {
  const section = document.createElement("section");
  section.className = "panel";

  const title = document.createElement("h2");
  title.textContent = "Parties";
  section.appendChild(title);

  if (state.isLoading && state.events.length === 0) {
    const p = document.createElement("p");
    p.textContent = "Loading parties...";
    section.appendChild(p);
    return section;
  }

  const ul = document.createElement("ul");
  ul.className = "list";

  state.events.forEach((evt) => {
    const li = document.createElement("li");
    li.className = "listItem";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "listButton";

    // Extension: style selected party differently
    const isSelected = state.selectedEventId === evt.id;
    if (isSelected) btn.classList.add("selected");

    btn.textContent = evt.name;

    btn.addEventListener("click", () => {
      // state change + fetch -> rerender
      state.selectedEventId = evt.id;
      state.selectedEvent = null;
      render();
      fetchSingleEvent(evt.id);
    });

    li.appendChild(btn);
    ul.appendChild(li);
  });

  section.appendChild(ul);
  return section;
}

function PartyDetails() {
  const section = document.createElement("section");
  section.className = "panel";

  const title = document.createElement("h2");
  title.textContent = "Details";
  section.appendChild(title);

  if (!state.selectedEventId) {
    const p = document.createElement("p");
    p.textContent = "Select a party to see details.";
    section.appendChild(p);
    return section;
  }

  if (state.isLoading && !state.selectedEvent) {
    const p = document.createElement("p");
    p.textContent = "Loading selected party...";
    section.appendChild(p);
    return section;
  }

  if (!state.selectedEvent) {
    const p = document.createElement("p");
    p.textContent = "No party details available.";
    section.appendChild(p);
    return section;
  }

  const evt = state.selectedEvent;

  const card = document.createElement("div");
  card.className = "card";

  const date = formatDate(evt.date);

  card.innerHTML = `
    <h3>${escapeHtml(evt.name)}</h3>
    <p><strong>ID:</strong> ${evt.id}</p>
    <p><strong>Date:</strong> ${date}</p>
    <p><strong>Location:</strong> ${escapeHtml(evt.location)}</p>
    <p><strong>Description:</strong> ${escapeHtml(evt.description)}</p>
  `;

  section.appendChild(card);

  // Extension: show guests who RSVP'd (if we fetched them)
  if (state.guests.length > 0 && state.rsvps.length > 0) {
    const guests = getGuestsForSelectedEvent();

    const guestTitle = document.createElement("h3");
    guestTitle.textContent = "Guest List";
    section.appendChild(guestTitle);

    if (guests.length === 0) {
      const p = document.createElement("p");
      p.textContent = "No RSVPs yet.";
      section.appendChild(p);
    } else {
      const ul = document.createElement("ul");
      ul.className = "guestList";
      guests.forEach((g) => {
        const li = document.createElement("li");
        li.textContent = `${g.name} (${g.email})`;
        ul.appendChild(li);
      });
      section.appendChild(ul);
    }
  }

  return section;
}

// =====================
// Rendering
// =====================
function render() {
  try {
    // "index.html is not modified" means: don't edit the file’s markup.
    // But we can safely render into the document body via JS.
    document.body.innerHTML = "";

    injectStylesOnce();

    const root = App();
    document.body.appendChild(root);
  } catch (err) {
    // explicitly caught
    console.error(err);
  }
}

// =====================
// Utilities
// =====================
let didInjectStyles = false;

function injectStylesOnce() {
  try {
    if (didInjectStyles) return;
    didInjectStyles = true;

    const style = document.createElement("style");
    style.textContent = `
      body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; margin: 0; padding: 0; }
      .app { padding: 16px; max-width: 1000px; margin: 0 auto; }
      .header h1 { margin: 0 0 4px; }
      .header p { margin: 0 0 16px; opacity: 0.7; }
      .main { display: grid; grid-template-columns: 1fr 2fr; gap: 16px; }
      .panel { border: 1px solid #ddd; border-radius: 12px; padding: 12px; background: #fff; }
      .list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
      .listButton { width: 100%; text-align: left; padding: 10px; border-radius: 10px; border: 1px solid #ddd; background: #fafafa; cursor: pointer; }
      .listButton:hover { background: #f0f0f0; }
      .listButton.selected { border-color: #333; background: #eaeaea; font-weight: 600; }
      .card { padding: 12px; border: 1px solid #eee; border-radius: 12px; background: #fafafa; }
      .error { margin-top: 16px; padding: 12px; border: 1px solid #f5c2c7; background: #f8d7da; border-radius: 12px; }
      .guestList { margin: 8px 0 0; padding-left: 18px; }
      @media (max-width: 800px) { .main { grid-template-columns: 1fr; } }
    `;
    document.head.appendChild(style);
  } catch (err) {
    // explicitly caught
    console.error(err);
  }
}

function formatDate(isoString) {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleString();
  } catch (err) {
    return isoString;
  }
}

function escapeHtml(str) {
  try {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  } catch (err) {
    return "";
  }
}

// =====================
// Init
// =====================
function init() {
  try {
    render();
    fetchEvents();
    // Uncomment to enable the guest list extension:
    fetchGuestsAndRsvpsIfNeeded();
  } catch (err) {
    // explicitly caught
    console.error(err);
  }
}

init();

