const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("nav");
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach((link) =>
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
  })
);

const form = document.getElementById("memoryForm");
const submitBtn = document.getElementById("submitMemory");
const savedNotes = document.getElementById("savedNotes");
const formNote = document.getElementById("formNote");
const loadMoreBtn = document.getElementById("loadMoreNotes");

const PAGE_SIZE = 50;
let currentNotes = [];
let offset = 0;

function formatDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createNoteCard(note) {
  const card = document.createElement("article");
  card.className = "saved-note";

  const date = document.createElement("small");
  date.textContent = formatDate(note.created_at);

  const name = document.createElement("b");
  name.textContent = note.name;

  const message = document.createElement("p");
  message.textContent = note.message;

  card.append(date, name, message);
  return card;
}

function renderNotes(notes) {
  savedNotes.innerHTML = "";
  if (!notes.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Your batch's notes will appear here. Be the first to leave one!";
    savedNotes.appendChild(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  notes.forEach((note) => fragment.appendChild(createNoteCard(note)));
  savedNotes.appendChild(fragment);
}

async function fetchNotes({ append = false } = {}) {
  try {
    const requestOffset = append ? offset : 0;
    const response = await fetch(
      `/api/memories?limit=${PAGE_SIZE}&offset=${requestOffset}`
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const incoming = Array.isArray(data.notes) ? data.notes : [];

    if (append) {
      const seenIds = new Set(currentNotes.map((note) => String(note.id)));
      incoming.forEach((note) => {
        if (!seenIds.has(String(note.id))) {
          currentNotes.push(note);
        }
      });
    } else {
      currentNotes = incoming;
    }

    offset = requestOffset + incoming.length;
    loadMoreBtn.hidden = !data.hasMore;
    renderNotes(currentNotes);
  } catch {
    loadMoreBtn.hidden = true;
    if (!currentNotes.length) {
      savedNotes.innerHTML = "";
      const errMsg = document.createElement("p");
      errMsg.className = "empty";
      errMsg.textContent = "Could not load memories right now. Please refresh to try again.";
      savedNotes.appendChild(errMsg);
    }
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const nameInput = document.getElementById("person");
  const messageInput = document.getElementById("message");
  const name = nameInput.value.trim();
  const message = messageInput.value.trim();
  if (!name || !message) return;

  submitBtn.disabled = true;
  const originalLabel = submitBtn.textContent;
  submitBtn.textContent = "Posting...";
  formNote.textContent = "Saving your memory to the shared wall...";

  try {
    const response = await fetch("/api/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, message }),
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload.error || "Could not save your memory.");
    }

    form.reset();
    formNote.textContent = "Memory posted! Everyone who visits this site can see it now.";
    if (payload.note) {
      currentNotes = [payload.note, ...currentNotes];
      offset += 1;
      renderNotes(currentNotes);
    } else {
      await fetchNotes({ append: false });
    }
  } catch (err) {
    formNote.textContent =
      err instanceof Error && err.message
        ? err.message
        : "Could not save your memory right now. Please try again.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
});

loadMoreBtn.addEventListener("click", async () => {
  loadMoreBtn.disabled = true;
  await fetchNotes({ append: true });
  loadMoreBtn.disabled = false;
});

fetchNotes();
