const STORAGE_KEY = "hifbc-bugallon-attendance";
const ACTIVITY_KEY = "hifbc-bugallon-activity";
const MEMBERS_KEY = "hifbc-bugallon-members";

const DEFAULT_MEMBERS = ["Khrisha", "Shakia", "Arren", "Rene"];
const sundays = [
  "2026-05-03",
  "2026-05-10",
  "2026-05-17",
  "2026-05-24",
  "2026-05-31",
  "2026-06-07",
  "2026-06-14",
  "2026-06-21",
  "2026-06-28",
  "2026-07-05",
  "2026-07-12",
];
const colors = ["#7b1f1f", "#b38d2f", "#c45a1a", "#5c1515"];

function loadMembers() {
  try {
    const raw = localStorage.getItem(MEMBERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return [...DEFAULT_MEMBERS];
}

function saveMembers() {
  localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
}

let members = loadMembers();

const pageMeta = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Welcome back! Here's your Sunday attendance overview.",
  },
  members: {
    title: "Members",
    subtitle: "Mark Present, Absent, or Late for each member.",
  },
  sundays: {
    title: "Sundays",
    subtitle: "Browse attendance by Sunday date.",
  },
  attendance: {
    title: "Attendance",
    subtitle: "Admin can mark Present, Absent, or Late for all members.",
  },
  reports: {
    title: "Reports",
    subtitle: "Full attendance grid by Sunday.",
  },
  notifications: {
    title: "Notifications",
    subtitle: "All recent attendance activity.",
  },
  settings: {
    title: "Settings",
    subtitle: "Reset or clear attendance data.",
  },
};

let records = loadRecords();
let activity = loadActivity();
let currentView = "dashboard";
let modalDraft = {};
let selectedSunday;
let calendarMonth;
let calendarYear;

function recordKey(name, sunday) {
  return `${name}__${sunday}`;
}

function nowTime() {
  return new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatSunday(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return (
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }) + " · Sunday"
  );
}

function initials(name) {
  return name.slice(0, 2).toUpperCase();
}

function createDefaultRecords() {
  const list = [];
  const defaults = ["Present", "Present", "Present", "Late", "Absent"];
  let seed = 1;
  for (const sunday of sundays) {
    for (const name of members) {
      const x = Math.sin(seed++) * 10000;
      const status = defaults[Math.floor((x - Math.floor(x)) * defaults.length)];
      list.push({ name, sunday, status, time: "8:15 AM" });
    }
  }
  return list;
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  const list = createDefaultRecords();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  return list;
}

function saveRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadActivity() {
  try {
    const raw = localStorage.getItem(ACTIVITY_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return [
    { icon: "✓", title: "July 12 Sunday attendance ready", time: "Just now" },
  ];
}

function saveActivity() {
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity.slice(0, 40)));
}

function addActivity(icon, title) {
  activity.unshift({ icon, title, time: "Just now" });
  saveActivity();
}

function getRecord(name, sunday) {
  return records.find((r) => r.name === name && r.sunday === sunday);
}

function setStatus(name, sunday, status, silent = false) {
  let rec = getRecord(name, sunday);
  if (!rec) {
    rec = { name, sunday, status, time: nowTime() };
    records.push(rec);
  } else {
    rec.status = status;
    rec.time = nowTime();
  }
  saveRecords();
  if (!silent) {
    addActivity(status === "Present" ? "✓" : status === "Absent" ? "✕" : "◷", `${name} marked ${status}`);
    showToast(`${name} → ${status}`);
  }
}

function markAllForSunday(sunday, status) {
  members.forEach((name) => setStatus(name, sunday, status, true));
  addActivity("✓", `All members marked ${status} · ${formatSunday(sunday)}`);
  showToast(`All members marked ${status}`);
  renderAll();
}

function latestSunday() {
  return sundays[sundays.length - 1];
}

function toIsoDate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function isSundayDate(year, month, day) {
  return new Date(year, month, day).getDay() === 0;
}

function ensureSunday(iso) {
  if (!sundays.includes(iso)) {
    sundays.push(iso);
    sundays.sort();
    saveSundays();
  }
}

function saveSundays() {
  localStorage.setItem("hifbc-bugallon-sundays", JSON.stringify(sundays));
}

function loadSundays() {
  try {
    const raw = localStorage.getItem("hifbc-bugallon-sundays");
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return null;
}

const storedSundays = loadSundays();
if (storedSundays && storedSundays.length) {
  storedSundays.forEach((s) => {
    if (!sundays.includes(s)) sundays.push(s);
  });
  sundays.sort();
}

selectedSunday = latestSunday();
const selectedDate = new Date(`${selectedSunday}T12:00:00`);
calendarMonth = selectedDate.getMonth();
calendarYear = selectedDate.getFullYear();

function sundaySummary(iso) {
  const list = recordsForSunday(iso);
  const present = countByStatus(list, "Present");
  const absent = countByStatus(list, "Absent");
  const late = countByStatus(list, "Late");
  const marked = present + absent + late;
  if (!marked) return "none";
  if (absent === members.length) return "absent";
  if (present === members.length) return "present";
  if (late > 0 || absent > 0) return "mixed";
  return "partial";
}

function selectSunday(iso) {
  ensureSunday(iso);
  selectedSunday = iso;
  const d = new Date(`${iso}T12:00:00`);
  calendarMonth = d.getMonth();
  calendarYear = d.getFullYear();

  const filter = document.getElementById("sundayFilter");
  const membersFilter = document.getElementById("membersSundayFilter");
  if (filter) filter.value = iso;
  if (membersFilter) membersFilter.value = iso;

  renderAll();
  showToast(formatSunday(iso));
}

function renderCalendar() {
  const el = document.getElementById("calendar");
  const label = document.getElementById("calendarMonthLabel");
  if (!el || !label) return;

  label.textContent = new Date(calendarYear, calendarMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = `<div class="calendar-weekdays">${weekdays
    .map((d) => `<span>${d}</span>`)
    .join("")}</div><div class="calendar-days">`;

  for (let i = 0; i < firstDay; i++) {
    html += `<span class="calendar-day empty"></span>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = toIsoDate(calendarYear, calendarMonth, day);
    const isSunday = isSundayDate(calendarYear, calendarMonth, day);
    const hasRecord = sundays.includes(iso);
    const summary = hasRecord ? sundaySummary(iso) : "";
    const classes = [
      "calendar-day",
      isSunday ? "sunday" : "",
      hasRecord ? "has-attendance" : "",
      summary ? `status-${summary}` : "",
      iso === selectedSunday ? "selected" : "",
    ]
      .filter(Boolean)
      .join(" ");

    if (isSunday) {
      html += `<button type="button" class="${classes}" data-action="pick-sunday" data-sunday="${iso}">${day}</button>`;
    } else {
      html += `<span class="${classes.replace("calendar-day", "calendar-day other")}">${day}</span>`;
    }
  }

  html += `</div>`;
  el.innerHTML = html;
}

function recordsForSunday(sunday) {
  return members.map((name) => {
    const rec = getRecord(name, sunday);
    return (
      rec || {
        name,
        sunday,
        status: "Unmarked",
        time: "—",
      }
    );
  });
}

function countByStatus(list, status) {
  return list.filter((r) => r.status === status).length;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toast.hidden = true;
  }, 2200);
}

function memberChip(name) {
  const color = colors[members.indexOf(name) % colors.length];
  return `
    <div class="member">
      <span class="member-avatar" style="background:${color}">${initials(name)}</span>
      ${name}
    </div>`;
}

function actionButtons(name, sunday, current) {
  return ["Present", "Absent", "Late"]
    .map(
      (status) => `
      <button type="button" class="action-btn ${status.toLowerCase()} ${
        current === status ? "active" : ""
      }" data-action="set" data-name="${name}" data-sunday="${sunday}" data-status="${status}">
        ${status}
      </button>`
    )
    .join("");
}

function renderStats() {
  const sunday = selectedSunday || latestSunday();
  const list = recordsForSunday(sunday);
  const present = countByStatus(list, "Present");
  const absent = countByStatus(list, "Absent");
  const late = countByStatus(list, "Late");
  const marked = present + absent + late;
  const rate = marked ? (((present + late * 0.5) / marked) * 100).toFixed(1) : "0.0";

  document.getElementById("stats").innerHTML = `
    <div class="stat-card">
      <div><h3>Present</h3><p>${present}</p></div>
      <div class="stat-icon present">✓</div>
    </div>
    <div class="stat-card">
      <div><h3>Absent</h3><p>${absent}</p></div>
      <div class="stat-icon absent">✕</div>
    </div>
    <div class="stat-card">
      <div><h3>Late Arrivals</h3><p>${late}</p></div>
      <div class="stat-icon late">◷</div>
    </div>
    <div class="stat-card">
      <div><h3>Attendance Rate</h3><p>${rate}%</p></div>
      <div class="stat-icon rate">%</div>
    </div>`;
}

function renderActivity(limit = 5) {
  const html = activity
    .slice(0, limit)
    .map(
      (a) => `
      <li>
        <div class="activity-icon">${a.icon}</div>
        <div>
          <strong>${a.title}</strong>
          <span>${a.time}</span>
        </div>
      </li>`
    )
    .join("") || `<li><div class="activity-icon">○</div><div><strong>No activity yet</strong><span>Mark attendance to begin</span></div></li>`;

  document.getElementById("activityList").innerHTML = html;
  document.getElementById("allActivityList").innerHTML = activity
    .map(
      (a) => `
      <li>
        <div class="activity-icon">${a.icon}</div>
        <div>
          <strong>${a.title}</strong>
          <span>${a.time}</span>
        </div>
      </li>`
    )
    .join("") || `<li><div class="activity-icon">○</div><div><strong>No activity yet</strong><span>—</span></div></li>`;
}

function filteredRecords(list) {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (r) =>
      r.name.toLowerCase().includes(q) ||
      formatSunday(r.sunday).toLowerCase().includes(q) ||
      r.status.toLowerCase().includes(q)
  );
}

function renderRecent() {
  const sunday = selectedSunday || latestSunday();
  const list = recordsForSunday(sunday);
  const groups = {
    Present: list.filter((r) => r.status === "Present"),
    Absent: list.filter((r) => r.status === "Absent"),
    Late: list.filter((r) => r.status === "Late"),
    Unmarked: list.filter((r) => r.status === "Unmarked"),
  };

  document.getElementById("dashboardSundayLabel").textContent = formatSunday(sunday);

  const columns = ["Present", "Absent", "Late"]
    .map((status) => {
      const people = groups[status];
      const items =
        people.length > 0
          ? people
              .map(
                (r) => `
            <li>
              ${memberChip(r.name)}
              <div class="status-actions">${actionButtons(r.name, r.sunday, r.status)}</div>
            </li>`
              )
              .join("")
          : `<li class="empty-list">No one ${status.toLowerCase()}</li>`;

      return `
        <div class="status-column ${status.toLowerCase()}">
          <div class="status-column-head">
            <span class="pill ${status}">${status}</span>
            <strong>${people.length}</strong>
          </div>
          <ul>${items}</ul>
        </div>`;
    })
    .join("");

  const unmarkedNote =
    groups.Unmarked.length > 0
      ? `<p class="unmarked-note">${groups.Unmarked.length} unmarked: ${groups.Unmarked
          .map((r) => r.name)
          .join(", ")}</p>`
      : "";

  document.getElementById("sundayStatusLists").innerHTML = columns + unmarkedNote;
}

function renderMembers() {
  const sunday =
    document.getElementById("membersSundayFilter").value || latestSunday();
  const q = document.getElementById("searchInput").value.trim().toLowerCase();

  document.getElementById("membersBody").innerHTML = members
    .filter((name) => !q || name.toLowerCase().includes(q))
    .map((name) => {
      const rec = getRecord(name, sunday);
      const status = rec ? rec.status : "Unmarked";
      const mine = records.filter((r) => r.name === name);
      const present = countByStatus(mine, "Present");
      const absent = countByStatus(mine, "Absent");
      const late = countByStatus(mine, "Late");
      const total = present + absent + late;
      const rate = total ? Math.round(((present + late * 0.5) / total) * 100) : 0;
      return `
        <tr>
          <td>${memberChip(name)}</td>
          <td>${formatSunday(sunday)}</td>
          <td><span class="pill ${status}">${status}</span></td>
          <td>${actionButtons(name, sunday, status)}</td>
          <td>${rate}%</td>
        </tr>`;
    })
    .join("");
}

function renderSundays() {
  document.getElementById("sundaysBody").innerHTML = [...sundays]
    .reverse()
    .map((sunday) => {
      const list = recordsForSunday(sunday);
      return `
        <tr>
          <td>${formatSunday(sunday)}</td>
          <td>${countByStatus(list, "Present")}</td>
          <td>${countByStatus(list, "Absent")}</td>
          <td>${countByStatus(list, "Late")}</td>
          <td>
            <button type="button" class="btn-primary" data-action="open-mark" data-sunday="${sunday}">
              Mark
            </button>
          </td>
        </tr>`;
    })
    .join("");
}

function fillSundayFilters() {
  const options = [...sundays]
    .reverse()
    .map((s) => `<option value="${s}">${formatSunday(s)}</option>`)
    .join("");
  const filter = document.getElementById("sundayFilter");
  const membersFilter = document.getElementById("membersSundayFilter");
  const modal = document.getElementById("modalSunday");
  const current = filter.value || selectedSunday || latestSunday();
  const membersCurrent = membersFilter.value || selectedSunday || latestSunday();
  filter.innerHTML = options;
  membersFilter.innerHTML = options;
  modal.innerHTML = options;
  filter.value = current;
  membersFilter.value = membersCurrent;
  modal.value = current;
}

function renderAttendance() {
  const sunday = document.getElementById("sundayFilter").value || latestSunday();
  const list = filteredRecords(recordsForSunday(sunday));
  document.getElementById("attendanceBody").innerHTML = list
    .map(
      (r) => `
      <tr>
        <td>${memberChip(r.name)}</td>
        <td>${formatSunday(r.sunday)}</td>
        <td><span class="pill ${r.status}">${r.status}</span></td>
        <td>${r.time}</td>
        <td>${actionButtons(r.name, r.sunday, r.status)}</td>
      </tr>`
    )
    .join("");
}

function renderReport() {
  document.getElementById("reportHeader").innerHTML =
    `<th>Member</th>` +
    sundays.map((s) => {
      const d = new Date(`${s}T12:00:00`);
      return `<th>${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</th>`;
    }).join("");

  document.getElementById("reportBody").innerHTML = members
    .map((name) => {
      const cells = sundays
        .map((sunday) => {
          const rec = getRecord(name, sunday);
          const status = rec ? rec.status : "Unmarked";
          return `<td><span class="pill ${status}">${status}</span></td>`;
        })
        .join("");
      return `<tr><td>${memberChip(name)}</td>${cells}</tr>`;
    })
    .join("");
}

function renderAll() {
  fillSundayFilters();
  renderStats();
  renderRecent();
  renderCalendar();
  renderMembers();
  renderSundays();
  renderAttendance();
  renderReport();
  renderActivity(currentView === "notifications" ? 40 : 5);
}

function showView(view) {
  currentView = view;
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });
  document.querySelectorAll(".view").forEach((el) => {
    el.classList.toggle("active", el.id === `view-${view}`);
  });
  document.getElementById("pageTitle").textContent = pageMeta[view].title;
  document.getElementById("pageSubtitle").textContent = pageMeta[view].subtitle;
  renderAll();
}

function openMarkModal(sunday) {
  fillSundayFilters();
  const selected =
    sunday ||
    selectedSunday ||
    document.getElementById("membersSundayFilter").value ||
    document.getElementById("sundayFilter").value ||
    latestSunday();
  document.getElementById("modalSunday").value = selected;
  modalDraft = {};
  members.forEach((name) => {
    const rec = getRecord(name, selected);
    modalDraft[name] = rec ? rec.status : "Unmarked";
  });
  renderMarkList();
  document.getElementById("markModal").hidden = false;
}

function closeMarkModal() {
  document.getElementById("markModal").hidden = true;
}

function renderMarkList() {
  document.getElementById("markList").innerHTML = members
    .map((name) => {
      const status = modalDraft[name] || "Unmarked";
      return `
        <div class="mark-row">
          ${memberChip(name)}
          <div class="mark-actions">
            ${["Present", "Absent", "Late"]
              .map(
                (s) => `
              <button type="button" class="action-btn ${s.toLowerCase()} ${
                status === s ? "active" : ""
              }" data-action="draft" data-name="${name}" data-status="${s}">
                ${s}
              </button>`
              )
              .join("")}
          </div>
        </div>`;
    })
    .join("");
}

function saveModalAttendance() {
  const sunday = document.getElementById("modalSunday").value;
  members.forEach((name) => {
    const status = modalDraft[name];
    if (status && status !== "Unmarked") {
      setStatus(name, sunday, status, true);
    }
  });
  addActivity("✓", `Attendance saved · ${formatSunday(sunday)}`);
  showToast("Attendance saved");
  closeMarkModal();
  renderAll();
}

function openNewMemberModal() {
  document.getElementById("newMemberName").value = "";
  document.getElementById("newMemberModal").hidden = false;
  document.getElementById("newMemberName").focus();
}

function closeNewMemberModal() {
  document.getElementById("newMemberModal").hidden = true;
}

function addMember(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    showToast("Please enter a name");
    return;
  }
  if (members.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
    showToast("Member already exists");
    return;
  }

  members.push(trimmed);
  saveMembers();

  sundays.forEach((sunday) => {
    records.push({
      name: trimmed,
      sunday,
      status: "Unmarked",
      time: "—",
    });
  });
  saveRecords();

  addActivity("◎", `${trimmed} added as new member`);
  showToast(`${trimmed} added`);
  closeNewMemberModal();
  renderAll();
}

function exportCsv() {
  const header = ["Member", ...sundays];
  const rows = members.map((name) => [
    name,
    ...sundays.map((sunday) => {
      const rec = getRecord(name, sunday);
      return rec ? rec.status : "Unmarked";
    }),
  ]);
  const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hifbc-bugallon-attendance.csv";
  a.click();
  URL.revokeObjectURL(url);
  addActivity("▤", "Attendance report exported");
  showToast("CSV exported");
  renderActivity();
}

document.getElementById("nav").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-view]");
  if (!btn) return;
  showView(btn.dataset.view);
});

document.getElementById("searchInput").addEventListener("input", () => {
  renderMembers();
  renderAttendance();
});

[
  "markAttendanceBtn",
  "markFromMembersBtn",
  "markFromSundaysBtn",
  "markFromAttendanceBtn",
].forEach((id) => {
  document.getElementById(id).addEventListener("click", () => openMarkModal());
});

document.getElementById("viewAllActivityBtn").addEventListener("click", () => {
  showView("notifications");
});

document.getElementById("closeModalBtn").addEventListener("click", closeMarkModal);
document.getElementById("cancelModalBtn").addEventListener("click", closeMarkModal);
document.getElementById("saveAttendanceBtn").addEventListener("click", saveModalAttendance);

document.getElementById("markModal").addEventListener("click", (e) => {
  if (e.target.id === "markModal") closeMarkModal();
});

document.getElementById("modalSunday").addEventListener("change", () => {
  const sunday = document.getElementById("modalSunday").value;
  members.forEach((name) => {
    const rec = getRecord(name, sunday);
    modalDraft[name] = rec ? rec.status : "Unmarked";
  });
  renderMarkList();
});

document.getElementById("modalAllPresent").addEventListener("click", () => {
  members.forEach((name) => (modalDraft[name] = "Present"));
  renderMarkList();
});
document.getElementById("modalAllAbsent").addEventListener("click", () => {
  members.forEach((name) => (modalDraft[name] = "Absent"));
  renderMarkList();
});
document.getElementById("modalAllLate").addEventListener("click", () => {
  members.forEach((name) => (modalDraft[name] = "Late"));
  renderMarkList();
});

document.getElementById("sundayFilter").addEventListener("change", renderAttendance);

document.getElementById("membersSundayFilter").addEventListener("change", renderMembers);

document.getElementById("membersAllPresentBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("membersSundayFilter").value, "Present");
});
document.getElementById("membersAllAbsentBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("membersSundayFilter").value, "Absent");
});
document.getElementById("membersAllLateBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("membersSundayFilter").value, "Late");
});

document.getElementById("markAllPresentBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("sundayFilter").value, "Present");
});
document.getElementById("markAllAbsentBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("sundayFilter").value, "Absent");
});
document.getElementById("markAllLateBtn").addEventListener("click", () => {
  markAllForSunday(document.getElementById("sundayFilter").value, "Late");
});

document.getElementById("exportReportBtn").addEventListener("click", exportCsv);

document.getElementById("newMemberBtn").addEventListener("click", openNewMemberModal);
document.getElementById("closeNewMemberBtn").addEventListener("click", closeNewMemberModal);
document.getElementById("cancelNewMemberBtn").addEventListener("click", closeNewMemberModal);
document.getElementById("saveNewMemberBtn").addEventListener("click", () => {
  addMember(document.getElementById("newMemberName").value);
});
document.getElementById("newMemberModal").addEventListener("click", (e) => {
  if (e.target.id === "newMemberModal") closeNewMemberModal();
});
document.getElementById("newMemberName").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addMember(e.target.value);
});

document.getElementById("clearActivityBtn").addEventListener("click", () => {
  activity = [];
  saveActivity();
  showToast("Activity cleared");
  renderActivity(40);
});

document.getElementById("resetDataBtn").addEventListener("click", () => {
  members = [...DEFAULT_MEMBERS];
  saveMembers();
  records = createDefaultRecords();
  saveRecords();
  activity = [{ icon: "⚙", title: "Sample data restored", time: "Just now" }];
  saveActivity();
  showToast("Sample data restored");
  renderAll();
});

document.getElementById("clearAllBtn").addEventListener("click", () => {
  records = members.flatMap((name) =>
    sundays.map((sunday) => ({
      name,
      sunday,
      status: "Unmarked",
      time: "—",
    }))
  );
  saveRecords();
  activity = [{ icon: "⚙", title: "All records cleared", time: "Just now" }];
  saveActivity();
  showToast("All records cleared");
  renderAll();
});

document.body.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;

  if (action === "set") {
    setStatus(btn.dataset.name, btn.dataset.sunday, btn.dataset.status);
    renderAll();
  }

  if (action === "draft") {
    modalDraft[btn.dataset.name] = btn.dataset.status;
    renderMarkList();
  }

  if (action === "open-mark") {
    openMarkModal(btn.dataset.sunday);
  }

  if (action === "pick-sunday") {
    selectSunday(btn.dataset.sunday);
  }
});

document.getElementById("calendarPrev").addEventListener("click", () => {
  calendarMonth -= 1;
  if (calendarMonth < 0) {
    calendarMonth = 11;
    calendarYear -= 1;
  }
  renderCalendar();
});

document.getElementById("calendarNext").addEventListener("click", () => {
  calendarMonth += 1;
  if (calendarMonth > 11) {
    calendarMonth = 0;
    calendarYear += 1;
  }
  renderCalendar();
});

showView("dashboard");
