const firebaseConfig = {
  apiKey: "AIzaSyDeOlYxa0uOgyMhMpR4S1HDe7o6EpAOjw0",
  authDomain: "remember-ai-note.firebaseapp.com",
  databaseURL: "https://remember-ai-note-default-rtdb.firebaseio.com",
  projectId: "remember-ai-note",
  storageBucket: "remember-ai-note.firebasestorage.app",
  messagingSenderId: "1035334180948",
  appId: "1:1035334180948:web:e3680968d8fe8d4f44cdc1"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Global Variables
let currentUser = null;
let memoryBank = [];
let characters = [];
let currentCalDate = new Date();

// ---------------- AUTH ----------------
function loginWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch(error => {
    alert("Login failed: " + error.message);
  });
}

function logout() {
  auth.signOut();
}

auth.onAuthStateChanged(user => {
  if (user) {
    currentUser = user;
    document.getElementById('loginSection').style.display = 'none';
    document.getElementById('appSection').style.display = 'flex';
    loadUserData();
  } else {
    currentUser = null;
    document.getElementById('loginSection').style.display = 'flex';
    document.getElementById('appSection').style.display = 'none';
    memoryBank = [];
    characters = [];
  }
});

// ---------------- FIRESTORE ----------------
function loadUserData() {
  const userDocRef = db.collection('users').doc(currentUser.uid);

  userDocRef.collection('characters').onSnapshot(snapshot => {
    characters = [];
    snapshot.forEach(doc => {
      characters.push({ id: doc.id, ...doc.data() });
    });
    renderCharacters();
  });

  userDocRef.collection('tasks')
    .orderBy('timestamp', 'asc')
    .onSnapshot(snapshot => {
      memoryBank = [];
      snapshot.forEach(doc => {
        memoryBank.push({ id: doc.id, ...doc.data() });
      });
      displayTimeline(memoryBank);
      renderCalendar();
    });
}

// ---------------- TAB ----------------
function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));

  document.getElementById(`${tabId}-tab`).classList.add('active');

  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.innerText.toLowerCase().includes(tabId)) {
      btn.classList.add('active');
    }
  });

  if (tabId === 'calendar') renderCalendar();
}

// ---------------- CHARACTERS ----------------
function addCharacter() {
  const role = document.getElementById('charRole').value.trim();
  const name = document.getElementById('charName').value.trim();

  if (role && name) {
    db.collection('users').doc(currentUser.uid).collection('characters').add({
      role: role.toLowerCase(),
      name: name
    });

    document.getElementById('charRole').value = '';
    document.getElementById('charName').value = '';
  }
}

function renderCharacters() {
  const list = document.getElementById('characterList');
  list.innerHTML = '';

  characters.forEach(char => {
    list.innerHTML += `
      <div class="char-card">
        <div><strong>${char.role.toUpperCase()}</strong>: ${char.name}</div>
        <button onclick="deleteCharacter('${char.id}')"
          style="padding:5px 10px; background:#ff4d4d; color:white; border:none; border-radius:5px;">
          Delete
        </button>
      </div>
    `;
  });
}

function deleteCharacter(id) {
  db.collection('users').doc(currentUser.uid)
    .collection('characters').doc(id).delete();
}

// ---------------- INPUT ----------------
document.getElementById('sendBtn').addEventListener('click', processInput);

document.getElementById('smartInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    processInput();
  }
});

function processInput() {
  const text = document.getElementById('smartInput').value.trim();
  if (!text) return;

  document.getElementById('smartInput').value = '';

  const lower = text.toLowerCase();

  if (lower.startsWith("what") || lower.startsWith("show") || text.includes("?")) {
    handleQuery(text);
  } else {
    handleNewTask(text);
  }
}

// ---------------- TASK HANDLING ----------------
function handleNewTask(text) {
  const dateObj = extractDate(text);
  const person = extractPersonContext(text);

  db.collection('users').doc(currentUser.uid).collection('tasks').add({
    text: text,
    date: dateObj.formatted,
    displayDate: dateObj.display,
    timestamp: dateObj.timestamp,
    person: person
  });

  addBotMessage(`Saved! Date: ${dateObj.display} | Context: ${person}`);
}

function handleQuery(text) {
  const lower = text.toLowerCase();
  const person = extractPersonContext(text);
  const dateObj = extractDate(text);

  let filtered = [...memoryBank];
  let msg = "Here are your tasks:";

  if (lower.includes("tomorrow")) {
    const t = new Date();
    t.setDate(t.getDate() + 1);

    const formatted = formatDate(t);
    filtered = filtered.filter(t => t.date === formatted);
    msg = "Tasks for tomorrow:";
  }

  else if (lower.includes("today")) {
    const formatted = formatDate(new Date());
    filtered = filtered.filter(t => t.date === formatted);
    msg = "Tasks for today:";
  }

  else if (dateObj.display !== "Today") {
    filtered = filtered.filter(t => t.date === dateObj.formatted);
    msg = `Tasks for ${dateObj.display}:`;
  }

  if (person !== "Unknown") {
    filtered = filtered.filter(t => t.person === person);
  }

  if (filtered.length === 0) {
    addBotMessage("No matching tasks.");
  } else {
    addBotMessage(msg);
    displayTimeline(filtered);
  }
}

// ---------------- HELPERS ----------------
function extractPersonContext(text) {
  const lower = text.toLowerCase();

  for (let c of characters) {
    if (lower.includes(c.role) || lower.includes(c.name.toLowerCase())) {
      return `${c.name} (${c.role})`;
    }
  }
  return "Unknown";
}

function extractDate(text) {
  let lower = text.toLowerCase();
  let target = new Date();
  let display = "Today";

  if (lower.includes("tomorrow")) {
    target.setDate(target.getDate() + 1);
    display = "Tomorrow";
  }

  return {
    formatted: formatDate(target),
    display: display,
    timestamp: target.getTime()
  };
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

// ---------------- UI ----------------
function addBotMessage(msg) {
  const div = document.createElement('div');
  div.className = 'bot-response';
  div.innerText = msg;

  const tc = document.getElementById('timelineContainer');
  tc.prepend(div);
}

function displayTimeline(tasks) {
  const tc = document.getElementById('timelineContainer');
  const bots = tc.querySelectorAll('.bot-response');

  tc.innerHTML = '';
  bots.forEach(b => tc.appendChild(b));

  tasks.forEach(task => {
    tc.innerHTML += `
      <div class="timeline-card">
        <div style="font-size:0.8rem; color:gray;">
          ${task.displayDate} | ${task.person}
        </div>
        <div>${task.text}</div>
        <button onclick="deleteTask('${task.id}')"
          style="margin-top:8px;">
          Delete
        </button>
      </div>
    `;
  });
}

function deleteTask(id) {
  db.collection('users').doc(currentUser.uid)
    .collection('tasks').doc(id).delete();
}

// ---------------- CALENDAR ----------------
function changeMonth(dir) {
  currentCalDate.setMonth(currentCalDate.getMonth() + dir);
  renderCalendar();
}

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  const monthYear = document.getElementById('calendarMonthYear');

  grid.innerHTML = '';

  const year = currentCalDate.getFullYear();
  const month = currentCalDate.getMonth();

  const names = ["January","February","March","April","May","June","July","August","September","October","November","December"];

  monthYear.innerText = `${names[month]} ${year}`;

  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    grid.innerHTML += `<div></div>`;
  }

  for (let d = 1; d <= days; d++) {
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dayTasks = memoryBank.filter(t => t.date === dateStr);

    const div = document.createElement('div');
    div.className = `cal-day ${dayTasks.length ? 'has-task' : ''}`;
    div.innerHTML = `${d}<br><small>${dayTasks.length ? dayTasks.length + ' Tasks' : ''}</small>`;

    div.onclick = () => showTasksForDate(dateStr, `${names[month]} ${d}, ${year}`);

    grid.appendChild(div);
  }
}

function showTasksForDate(dateStr, displayDate) {
  document.getElementById('selectedDateTitle').innerText = `Tasks for ${displayDate}`;
  const list = document.getElementById('dateTasksList');

  list.innerHTML = '';

  const tasks = memoryBank.filter(t => t.date === dateStr);

  if (!tasks.length) {
    list.innerHTML = "<p>No tasks</p>";
    return;
  }

  tasks.forEach(t => {
    list.innerHTML += `
      <div class="timeline-card">
        <div style="font-size:0.8rem;">${t.person}</div>
        <div>${t.text}</div>
      </div>
    `;
  });
}