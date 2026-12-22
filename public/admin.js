
const $ = (id) => document.getElementById(id);

let adminData = {
  settings: {},
  members: [],
  numbers: [],
  results: []
};

async function api(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || data.error || "Request failed.");
  }

  return data;
}

function message(id, text, success = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.style.color = success ? "#14753a" : "#b13b32";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showDashboard() {
  $("loginSection").classList.add("admin-hidden");
  $("dashboard").classList.remove("admin-hidden");
}

function showLogin() {
  $("dashboard").classList.add("admin-hidden");
  $("loginSection").classList.remove("admin-hidden");
}

function renderQrPreview() {
  const image = $("adminQrPreview");
  const placeholder = $("adminQrPlaceholder");
  if (!image || !placeholder) return;

  const qr = adminData.settings?.qrCode;

  if (qr) {
    image.src = qr;
    image.hidden = false;
    placeholder.hidden = true;
  } else {
    image.removeAttribute("src");
    image.hidden = true;
    placeholder.hidden = false;
  }
}

function renderAdminWhatsapp() {
  const link = $("adminWhatsappLink");
  if (!link) return;

  const number = String(adminData.settings?.whatsapp || "")
    .replace(/\D/g, "");

  if (number) {
    link.href = `https://wa.me/${number}`;
    link.style.display = "flex";
  } else {
    link.style.display = "none";
  }
}

async function loadAdminData() {
  adminData = await api("/api/admin");

  const settings = adminData.settings || {};

  $("websiteName").value = settings.websiteName || "";
  $("whatsappNumber").value = settings.whatsapp || "";
  $("websiteNotice").value = settings.notice || "";

  renderQrPreview();
  renderAdminWhatsapp();
  renderAdminMembers();
  renderAdminNumbers();
  renderAdminResults();
}

async function login() {
  const password = $("adminPassword").value;

  if (!password) {
    message("loginMessage", "Please enter admin password.");
    return;
  }

  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ password })
    });

    $("adminPassword").value = "";
    await loadAdminData();
    showDashboard();
    message("loginMessage", "");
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

    await loadAdminData();
    message("settingsMessage", "Settings saved successfully.", true);
  } catch (error) {
    message("settingsMessage", error.message);
  }
}

async function readImage(input) {
  const file = input?.files?.[0];
  if (!file) return null;

  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be smaller than 5 MB.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read image."));
    reader.readAsDataURL(file);
  });
}

async function uploadImage(type) {
  const isLogo = type === "logo";
  const input = isLogo ? $("logoFile") : $("qrFile");
  const messageId = isLogo ? "logoMessage" : "qrMessage";

  try {
    const image = await readImage(input);
    if (!image) throw new Error("Please select an image first.");

    await api(`/api/image/${type}`, {
      method: "PUT",
      body: JSON.stringify({ image })
    });

    input.value = "";
    await loadAdminData();
    message(messageId, "Image uploaded successfully.", true);
  } catch (error) {
    message(messageId, error.message);
  }
}

async function deleteImage(type) {
  const messageId = type === "logo" ? "logoMessage" : "qrMessage";

  if (!confirm("Are you sure you want to delete this image?")) return;

  try {
    await api(`/api/image/${type}`, { method: "DELETE" });
    await loadAdminData();
    message(messageId, "Image deleted successfully.", true);
  } catch (error) {
    message(messageId, error.message);
  }
}

function resetMemberForm() {
  $("memberName").value = "";
  $("memberId").value = "";
  $("memberTicket").value = "";
  $("memberMobile").value = "";
  $("memberDate").value = "";
  $("memberPrize").value = "";
  $("memberPrizeDetails").value = "";
  $("memberPhoto").value = "";
  $("memberVerified").value = "false";
  $("memberEditId").value = "";

  $("memberFormHeading").textContent = "Add New Member";
  $("saveMemberButton").textContent = "SAVE MEMBER";
}

async function saveMember(event) {
  event.preventDefault();

  try {
    const editId = $("memberEditId").value;

    const member = {
      name: $("memberName").value.trim(),
      memberId: $("memberId").value.trim(),
      ticketNumber: $("memberTicket").value.trim(),
      mobile: $("memberMobile").value.trim(),
      registrationDate: $("memberDate").value,
      prizeAmount: $("memberPrize").value.trim(),
      prizeDetails: $("memberPrizeDetails").value.trim(),
      verified: $("memberVerified").value === "true"
    };

    if (!member.name || !member.memberId ||
        !member.ticketNumber || !member.mobile) {
      throw new Error("Please complete all required member fields.");
    }

    const photo = await readImage($("memberPhoto"));
    if (photo) member.photo = photo;

    if (editId) {
      await api(`/api/members/${encodeURIComponent(editId)}`, {
        method: "PATCH",
        body: JSON.stringify(member)
      });
    } else {
      await api("/api/members", {
        method: "POST",
        body: JSON.stringify(member)
      });
    }

    resetMemberForm();
    await loadAdminData();
    message("memberMessage", "Member saved successfully.", true);
  } catch (error) {
    message("memberMessage", error.message);
  }
}

function renderAdminMembers() {
  const container = $("membersList");
  if (!container) return;

  if (!adminData.members?.length) {
    container.innerHTML = "<p>No members added yet.</p>";
    return;
  }

  container.innerHTML = adminData.members.map(member => `
    <div class="admin-item">
      ${member.photo
        ? `<img src="${escapeHtml(member.photo)}" alt="Member"
             style="width:65px;height:65px;object-fit:cover;border-radius:10px">`
        : ""}
      <div class="admin-list-info">
        <strong>${escapeHtml(member.name)}</strong>
        <small>Member ID: ${escapeHtml(member.memberId)}</small>
        <small>Ticket: ${escapeHtml(member.ticketNumber)}</small>
        <small>Mobile: ${escapeHtml(member.mobile)}</small>
        <small class="admin-status ${member.verified ? "yes" : "no"}">
          ${member.verified ? "VERIFIED" : "UNVERIFIED"}
        </small>
      </div>
      <div>
        <button class="admin-button gold" type="button"
          data-action="edit-member" data-id="${escapeHtml(member.id)}">EDIT</button>
        <button class="admin-button" type="button"
          data-action="toggle-member" data-id="${escapeHtml(member.id)}">
          ${member.verified ? "UNVERIFY" : "VERIFY"}
        </button>
        <button class="admin-button red" type="button"
          data-action="delete-member" data-id="${escapeHtml(member.id)}">DELETE</button>
      </div>
    </div>
  `).join("");
}

function editMember(id) {
  const member = adminData.members.find(
    item => String(item.id) === String(id)
  );
  if (!member) return;

  $("memberEditId").value = member.id;
  $("memberName").value = member.name || "";
  $("memberId").value = member.memberId || "";
  $("memberTicket").value = member.ticketNumber || "";
  $("memberMobile").value = member.mobile || "";
  $("memberDate").value = member.registrationDate || "";
  $("memberPrize").value = member.prizeAmount || "";
  $("memberPrizeDetails").value = member.prizeDetails || "";
  $("memberVerified").value = member.verified ? "true" : "false";

  $("memberFormHeading").textContent = "Edit Member";
  $("saveMemberButton").textContent = "UPDATE MEMBER";

  $("memberName").scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

async function toggleMember(id) {
  const member = adminData.members.find(
    item => String(item.id) === String(id)
  );
  if (!member) return;

  try {
    await api(`/api/members/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ verified: !member.verified })
    });
    await loadAdminData();
  } catch (error) {
    alert(error.message);
  }
}

async function deleteMember(id) {
  if (!confirm("Delete this member permanently?")) return;

  try {
    await api(`/api/members/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    await loadAdminData();
  } catch (error) {
    alert(error.message);
  }
}

function renderAdminNumbers() {
  const container = $("numbersList");
  if (!container) return;

  container.innerHTML = adminData.numbers?.length
    ? adminData.numbers.map(item => `
      <div class="admin-item">
        <div class="admin-list-info">
          <strong>${escapeHtml(item.number)}</strong>
          <small>${escapeHtml(item.title || "")}</small>
          <small>${escapeHtml(item.date || "")}</small>
        </div>
        <button class="admin-button red" type="button"
          data-action="delete-number" data-id="${escapeHtml(item.id)}">DELETE</button>
      </div>
    `).join("")
    : "<p>No archive numbers added.</p>";
}

async function saveNumber() {
  const number = $("archiveNumber").value.trim();

  if (!number) {
    message("numberMessage", "Please enter lottery number.");
    return;
  }

  try {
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

    await loadAdminData();
    message("numberMessage", "Archive number saved.", true);
  } catch (error) {
    message("numberMessage", error.message);
  }
}

async function deleteNumber(id) {
  if (!confirm("Delete this archive number?")) return;

  try {
    await api(`/api/numbers/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    await loadAdminData();
  } catch (error) {
    alert(error.message);
  }
}

function renderAdminResults() {
  const container = $("resultsList");
  if (!container) return;

  container.innerHTML = adminData.results?.length
    ? adminData.results.map(item => `
      <div class="admin-item">
        <div class="admin-list-info">
          <strong>${escapeHtml(item.title)}</strong>
          <small>Number: ${escapeHtml(item.number)}</small>
          <small>Date: ${escapeHtml(item.date || "")}</small>
          <small>Source: ${escapeHtml(item.source || "")}</small>
        </div>
        <button class="admin-button red" type="button"
          data-action="delete-result" data-id="${escapeHtml(item.id)}">DELETE</button>
      </div>
    `).join("")
    : "<p>No results added yet.</p>";
}

async function saveResult() {
  const title = $("resultTitle").value.trim();
  const number = $("resultNumber").value.trim();

  if (!title || !number) {
    message("resultMessage", "Enter result title and number.");
    return;
  }

  try {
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

    await loadAdminData();
    message("resultMessage", "Result saved successfully.", true);
  } catch (error) {
    message("resultMessage", error.message);
  }
}

async function deleteResult(id) {
  if (!confirm("Delete this result?")) return;

  try {
    await api(`/api/results/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    await loadAdminData();
  } catch (error) {
    alert(error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("loginButton").addEventListener("click", login);

  $("adminPassword").addEventListener("keydown", event => {
    if (event.key === "Enter") login();
  });

  $("logoutButton").addEventListener("click", logout);
  $("saveSettingsButton").addEventListener("click", saveSettings);

  $("uploadLogoButton").addEventListener("click", () => uploadImage("logo"));
  $("deleteLogoButton").addEventListener("click", () => deleteImage("logo"));
  $("uploadQrButton").addEventListener("click", () => uploadImage("qrCode"));
  $("deleteQrButton").addEventListener("click", () => deleteImage("qrCode"));

  $("memberForm").addEventListener("submit", saveMember);
  $("cancelEditButton").addEventListener("click", resetMemberForm);

  $("saveNumberButton").addEventListener("click", saveNumber);
  $("saveResultButton").addEventListener("click", saveResult);

  $("membersList").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action === "edit-member") editMember(id);
    if (action === "toggle-member") toggleMember(id);
    if (action === "delete-member") deleteMember(id);
  });

  $("numbersList").addEventListener("click", event => {
    const button = event.target.closest("[data-action='delete-number']");
    if (button) deleteNumber(button.dataset.id);
  });

  $("resultsList").addEventListener("click", event => {
    const button = event.target.closest("[data-action='delete-result']");
    if (button) deleteResult(button.dataset.id);
  });

  loadAdminData()
    .then(showDashboard)
    .catch(showLogin);
});
