
const $ = (id) => document.getElementById(id);

let adminData = {
  settings: {},
  members: [],
  numbers: [],
  results: []
};

let editingPhoto = "";

function message(id, text, success = false) {
  const element = $(id);
  if (!element) return;
  element.textContent = text;
  element.style.color = success ? "#13763a" : "#b42318";
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : {
        "Content-Type": "application/json"
      }),
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function showDashboard() {
  $("loginSection").classList.add("admin-hidden");
  $("dashboard").classList.remove("admin-hidden");
}

function showLogin() {
  $("dashboard").classList.add("admin-hidden");
  $("loginSection").classList.remove("admin-hidden");
}

async function login() {
  const password = $("adminPassword").value;

  if (!password) {
    message("loginMessage", "Please enter your password.");
    return;
  }

  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ password })
    });

    $("adminPassword").value = "";
    message("loginMessage", "Login successful.", true);
    showDashboard();
    await loadAdminData();
  } catch (error) {
    message("loginMessage", error.message);
  }
}

async function logout() {
  try {
    await api("/api/logout", { method: "POST" });
  } catch (error) {
    console.error(error);
  }

  showLogin();
}

async function loadAdminData() {
  try {
    adminData = await api("/api/admin");

    const settings = adminData.settings || {};

    $("websiteName").value = settings.websiteName || "";
    $("whatsappNumber").value = settings.whatsapp || "";
    $("websiteNotice").value = settings.notice || "";

    renderAdminMembers();
    renderAdminNumbers();
    renderAdminResults();
  } catch (error) {
    alert(error.message);
    if (error.message.toLowerCase().includes("unauthorized")) {
      showLogin();
    }
  }
}

async function saveSettings() {
  try {
    await api("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        websiteName: $("websiteName").value.trim(),
        whatsapp: $("whatsappNumber").value.trim(),
        notice: $("websiteNotice").value.trim()
      })
    });

    message("settingsMessage", "Settings saved successfully.", true);
  } catch (error) {
    message("settingsMessage", error.message);
  }
}

async function readImage(file) {
  if (!file) return "";

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }

  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Image must be smaller than 8 MB.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read image."));

    reader.readAsDataURL(file);
  });
}

async function uploadImage(type, fileInputId, messageId) {
  try {
    const file = $(fileInputId).files[0];

    if (!file) {
      throw new Error("Please select an image first.");
    }

    const image = await readImage(file);

    await api(`/api/image/${type}`, {
      method: "PUT",
      body: JSON.stringify({ image })
    });

    $(fileInputId).value = "";
    message(messageId, "Image uploaded successfully.", true);
  } catch (error) {
    message(messageId, error.message);
  }
}

async function deleteImage(type, messageId) {
  try {
    await api(`/api/image/${type}`, { method: "DELETE" });
    message(messageId, "Image deleted successfully.", true);
  } catch (error) {
    message(messageId, error.message);
  }
}

function renderAdminMembers() {
  const container = $("membersList");
  container.replaceChildren();

  const members = adminData.members || [];

  if (!members.length) {
    container.textContent = "No members added yet.";
    return;
  }

  members.forEach((member) => {
    const item = document.createElement("div");
    item.className = "admin-item";

    const info = document.createElement("div");

    const name = document.createElement("strong");
    name.textContent = member.name || "Unnamed member";

    const details = document.createElement("small");
    details.textContent =
      `Member ID: ${member.memberId || "-"} | Ticket: ${member.ticketNumber || "-"}`;

    const status = document.createElement("span");
    status.className = `admin-status ${member.verified ? "yes" : "no"}`;
    status.textContent = member.verified ? "VERIFIED" : "UNVERIFIED";

    info.append(name, details, status);

    const actions = document.createElement("div");

    const edit = document.createElement("button");
    edit.className = "admin-button gold";
    edit.textContent = "EDIT";
    edit.type = "button";
    edit.addEventListener("click", () => editMember(member));

    const remove = document.createElement("button");
    remove.className = "admin-button red";
    remove.textContent = "DELETE";
    remove.type = "button";
    remove.addEventListener("click", () => deleteMember(member.id));

    actions.append(edit, remove);
    item.append(info, actions);
    container.appendChild(item);
  });
}

function editMember(member) {
  $("memberEditId").value = member.id;
  $("memberFormHeading").textContent = "Edit Member";

  $("memberName").value = member.name || "";
  $("memberId").value = member.memberId || "";
  $("memberTicket").value = member.ticketNumber || "";
  $("memberMobile").value = member.mobile || "";
  $("memberDate").value = member.registrationDate || "";
  $("memberPrize").value = member.prizeAmount || "";
  $("memberPrizeDetails").value = member.prizeDetails || "";
  $("memberVerified").value = member.verified ? "true" : "false";

  editingPhoto = member.photo || "";

  $("memberFormHeading").scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function resetMemberForm() {
  $("memberEditId").value = "";
  $("memberFormHeading").textContent = "Add New Member";

  [
    "memberName",
    "memberId",
    "memberTicket",
    "memberMobile",
    "memberDate",
    "memberPrize",
    "memberPrizeDetails"
  ].forEach((id) => {
    $(id).value = "";
  });

  $("memberPhoto").value = "";
  $("memberVerified").value = "false";
  editingPhoto = "";
}

async function saveMember() {
  try {
    const id = $("memberEditId").value;

    const name = $("memberName").value.trim();
    const memberId = $("memberId").value.trim();
    const ticketNumber = $("memberTicket").value.trim();

    if (!name || !memberId || !ticketNumber) {
      throw new Error("Name, Member ID and Ticket Number are required.");
    }

    const selectedFile = $("memberPhoto").files[0];
    const photo = selectedFile
      ? await readImage(selectedFile)
      : editingPhoto;

    const member = {
      name,
      memberId,
      ticketNumber,
      mobile: $("memberMobile").value.trim(),
      registrationDate: $("memberDate").value,
      prizeAmount: $("memberPrize").value.trim(),
      prizeDetails: $("memberPrizeDetails").value.trim(),
      photo,
      verified: $("memberVerified").value === "true"
    };

    if (id) {
      await api(`/api/members/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(member)
      });
    } else {
      await api("/api/members", {
        method: "POST",
        body: JSON.stringify(member)
      });
    }

    message("memberMessage", "Member saved successfully.", true);
    resetMemberForm();
    await loadAdminData();
  } catch (error) {
    message("memberMessage", error.message);
  }
}

async function deleteMember(id) {
  if (!confirm("Are you sure you want to delete this member?")) return;

  try {
    await api(`/api/members/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });

    message("memberMessage", "Member deleted successfully.", true);
    await loadAdminData();
  } catch (error) {
    message("memberMessage", error.message);
  }
}

async function saveNumber() {
  try {
    const number = $("archiveNumber").value.trim();

    if (!number) throw new Error("Please enter a number.");

    await api("/api/numbers", {
      method: "POST",
      body: JSON.stringify({
        number,
        title: $("archiveTitle").value.trim(),
        date: $("archiveDate").value
      })
    });

    $("archiveNumber").value = "";
    $("archiveTitle").value = "";
    $("archiveDate").value = "";

    message("numberMessage", "Number added successfully.", true);
    await loadAdminData();
  } catch (error) {
    message("numberMessage", error.message);
  }
}

function renderAdminNumbers() {
  const container = $("numbersList");
  container.replaceChildren();

  const numbers = adminData.numbers || [];

  if (!numbers.length) {
    container.textContent = "No archived numbers.";
    return;
  }

  numbers.forEach((item) => {
    const row = document.createElement("div");
    row.className = "admin-item";

    const text = document.createElement("strong");
    text.textContent = `${item.number} — ${item.title || ""}`;

    const remove = document.createElement("button");
    remove.className = "admin-button red";
    remove.textContent = "DELETE";
    remove.type = "button";

    remove.addEventListener("click", async () => {
      if (!confirm("Delete this archived number?")) return;

      try {
        await api(`/api/numbers/${encodeURIComponent(item.id)}`, {
          method: "DELETE"
        });
        await loadAdminData();
      } catch (error) {
        message("numberMessage", error.message);
      }
    });

    row.append(text, remove);
    container.appendChild(row);
  });
}

async function saveResult() {
  try {
    const title = $("resultTitle").value.trim();
    const number = $("resultNumber").value.trim();

    if (!title || !number) {
      throw new Error("Result title and number are required.");
    }

    await api("/api/results", {
      method: "POST",
      body: JSON.stringify({
        title,
        number,
        date: $("resultDate").value,
        source: $("resultSource").value.trim()
      })
    });

    $("resultTitle").value = "";
    $("resultNumber").value = "";
    $("resultDate").value = "";
    $("resultSource").value = "";

    message("resultMessage", "Result published successfully.", true);
    await loadAdminData();
  } catch (error) {
    message("resultMessage", error.message);
  }
}

function renderAdminResults() {
  const container = $("resultsList");
  container.replaceChildren();

  const results = adminData.results || [];

  if (!results.length) {
    container.textContent = "No results published yet.";
    return;
  }

  results.forEach((result) => {
    const row = document.createElement("div");
    row.className = "admin-item";

    const text = document.createElement("strong");
    text.textContent = `${result.title} — ${result.number}`;

    const remove = document.createElement("button");
    remove.className = "admin-button red";
    remove.textContent = "DELETE";
    remove.type = "button";

    remove.addEventListener("click", async () => {
      if (!confirm("Delete this result?")) return;

      try {
        await api(`/api/results/${encodeURIComponent(result.id)}`, {
          method: "DELETE"
        });
        await loadAdminData();
      } catch (error) {
        message("resultMessage", error.message);
      }
    });

    row.append(text, remove);
    container.appendChild(row);
  });
}

$("loginButton").addEventListener("click", login);
$("adminPassword").addEventListener("keydown", (event) => {
  if (event.key === "Enter") login();
});
$("logoutButton").addEventListener("click", logout);
$("saveSettingsButton").addEventListener("click", saveSettings);
$("uploadLogoButton").addEventListener("click", () =>
  uploadImage("logo", "logoFile", "logoMessage")
);
$("deleteLogoButton").addEventListener("click", () =>
  deleteImage("logo", "logoMessage")
);
$("uploadQrButton").addEventListener("click", () =>
  uploadImage("qrCode", "qrFile", "qrMessage")
);
$("deleteQrButton").addEventListener("click", () =>
  deleteImage("qrCode", "qrMessage")
);
$("saveMemberButton").addEventListener("click", saveMember);
$("cancelEditButton").addEventListener("click", resetMemberForm);
$("saveNumberButton").addEventListener("click", saveNumber);
$("saveResultButton").addEventListener("click", saveResult);

async function checkExistingLogin() {
  try {
    await loadAdminData();
    showDashboard();
  } catch (error) {
    showLogin();
  }
}

checkExistingLogin();
