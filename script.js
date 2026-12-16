const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("nav");
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuBtn.setAttribute("aria-expanded", "false");
}));

const form = document.getElementById("memoryForm");
const savedNotes = document.getElementById("savedNotes");
const formNote = document.getElementById("formNote");
const clearBtn = document.getElementById("clearNotes");
const STORAGE_KEY = "shusank-class-memory-notes-v1";

function getNotes() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function renderNotes() {
  const notes = getNotes();
  savedNotes.innerHTML = "";
  if (!notes.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Your batch's notes will appear here.";
    savedNotes.appendChild(empty);
    return;
  }
  notes.slice().reverse().forEach(note => {
    const card = document.createElement("article");
    card.className = "saved-note";
    const date = document.createElement("small");
    date.textContent = note.date;
    const name = document.createElement("b");
    name.textContent = note.name;
    const message = document.createElement("p");
    message.textContent = note.message;
    card.append(date, name, message);
    savedNotes.appendChild(card);
  });
}
form.addEventListener("submit", event => {
  event.preventDefault();
  const name = document.getElementById("person").value.trim();
  const message = document.getElementById("message").value.trim();
  if (!name || !message) return;
  const notes = getNotes();
  notes.push({ name, message, date: new Date().toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.slice(-30)));
    form.reset();
    formNote.textContent = "Memory added on this device. To share it with everyone, add a shared database later.";
    renderNotes();
  } catch {
    formNote.textContent = "Your browser could not save this note. Try clearing some browser storage.";
  }
});
clearBtn.addEventListener("click", () => {
  if (confirm("Clear all memory notes saved in this browser?")) {
    localStorage.removeItem(STORAGE_KEY);
    renderNotes();
  }
});
renderNotes();
