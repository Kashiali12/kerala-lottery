
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  const loginSection = $("loginSection");
  const dashboard = $("dashboard");
  const loginButton = $("loginButton");
  const loginForm = $("loginForm");
  const loginMessage = $("loginMessage");

  let adminData = {
    settings: {},
    members: [],
    numbers: [],
    results: []
  };

  function showMessage(id, text, success = false) {
    const el = $(id);
    if (!el) return;

    el.textContent = text;
    el.style.color = success ? "#13763a" : "#b42318";
  }

  function showLogin() {
    if (loginSection) loginSection.hidden = false;
    if (dashboard) dashboard.classList.add("admin-hidden");
    if ($("dashboardSection")) $("dashboardSection").hidden = true;
  }

  function showDashboard() {
    if (loginSection) loginSection.hidden = true;
    if (dashboard) dashboard.classList.remove("admin-hidden");
    if ($("dashboardSection")) $("dashboardSection").hidden = false;
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...(options.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Server error: ${response.status}`);
    }

    return data;
  }

  async function login() {
    const passwordInput = $("adminPassword");
    const password = passwordInput?.value || "";

    if (!password) {
      showMessage("loginMessage", "Please enter your password.");
      return;
    }

    if (loginButton) {
      loginButton.disabled = true;
      loginButton.textContent = "PLEASE WAIT...";
    }

    showMessage("loginMessage", "Checking password...", true);

    try {
      await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ password })
      });

      if (passwordInput) passwordInput.value = "";

      await loadAdminData();
      showDashboard();
      showMessage("adminMessage", "Login successful.", true);

    } catch (error) {
      showLogin();
      showMessage("loginMessage", error.message);
    } finally {
      if (loginButton) {
        loginButton.disabled = false;
        loginButton.textContent = "LOGIN";
      }
    }
  }

  async function logout() {
    try {
      await api("/api/logout", { method: "POST" });
    } catch (error) {
      console.error(error);
    }

    showLogin();
    showMessage("loginMessage", "You have logged out.", true);
  }

  async function loadAdminData() {
    const data = await api("/api/admin");

    adminData = {
      settings: data.settings || {},
      members: data.members || [],
      numbers: data.numbers || [],
      results: data.results || []
    };

    if ($("websiteName")) {
      $("websiteName").value = adminData.settings.websiteName || "";
    }

    if ($("whatsappNumber")) {
      $("whatsappNumber").value = adminData.settings.whatsapp || "";
    }

    if ($("websiteNotice")) {
      $("websiteNotice").value = adminData.settings.notice || "";
    }

    renderMembers();
    renderNumbers();
    renderResults();
  }

  function renderMembers() {
    const container = $("membersList") || $("adminMembersList");
    if (!container) return;

    container.replaceChildren();

    if (!adminData.members.length) {
      container.textContent = "No members added yet.";
      return;
    }

    adminData.members.forEach((member) => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const info = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = member.name || "Member";

      const details = document.createElement("small");
      details.textContent =
        `Member ID: ${member.memberId || "-"} | Ticket: ${member.ticketNumber || "-"} | ${member.details || ""}`;

      const status = document.createElement("small");
      status.textContent = member.verified ? "VERIFIED" : "UNVERIFIED";
      status.style.color = member.verified ? "#13763a" : "#b42318";

      info.append(name, details, status);

      const actions = document.createElement("div");

      const verify = document.createElement("button");
      verify.type = "button";
      verify.className = "admin-button gold";
      verify.textContent = member.verified ? "UNVERIFY" : "VERIFY";

      verify.addEventListener("click", async () => {
        try {
          await api(`/api/members/${encodeURIComponent(member.id)}`, {
            method: "PATCH",
            body: JSON.stringify({ verified: !member.verified })
          });
          await loadAdminData();
        } catch (error) {
          showMessage("memberMessage", error.message);
        }
      });

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-button red";
      remove.textContent = "DELETE";

      remove.addEventListener("click", async () => {
        if (!confirm("Delete this member?")) return;

        try {
          await api(`/api/members/${encodeURIComponent(member.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
        } catch (error) {
          showMessage("memberMessage", error.message);
        }
      });

      actions.append(verify, remove);
      item.append(info, actions);
      container.appendChild(item);
    });
  }

  function renderNumbers() {
    const container = $("numbersList");
    if (!container) return;

    container.replaceChildren();

    adminData.numbers.forEach((item) => {
      const row = document.createElement("div");
      row.className = "admin-item";

      const title = document.createElement("strong");
      title.textContent = `${item.number} — ${item.title || ""}`;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-button red";
      remove.textContent = "DELETE";

      remove.addEventListener("click", async () => {
        if (!confirm("Delete this number?")) return;

        try {
          await api(`/api/numbers/${encodeURIComponent(item.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
        } catch (error) {
          showMessage("numberMessage", error.message);
        }
      });

      row.append(title, remove);
      container.appendChild(row);
    });

    if (!adminData.numbers.length) {
      container.textContent = "No archived numbers.";
    }
  }

  function renderResults() {
    const container = $("resultsList");
    if (!container) return;

    container.replaceChildren();

    adminData.results.forEach((item) => {
      const row = document.createElement("div");
      row.className = "admin-item";

      const title = document.createElement("strong");
      title.textContent = `${item.title} — ${item.number}`;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-button red";
      remove.textContent = "DELETE";

      remove.addEventListener("click", async () => {
        if (!confirm("Delete this result?")) return;

        try {
          await api(`/api/results/${encodeURIComponent(item.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
        } catch (error) {
          showMessage("resultMessage", error.message);
        }
      });

      row.append(title, remove);
      container.appendChild(row);
    });

    if (!adminData.results.length) {
      container.textContent = "No results published.";
    }
  }

  async function saveSettings() {
    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          websiteName: $("websiteName")?.value.trim() || "",
          whatsapp: $("whatsappNumber")?.value.trim() || "",
          notice: $("websiteNotice")?.value.trim() || ""
        })
      });

      showMessage("settingsMessage", "Settings saved.", true);
    } catch (error) {
      showMessage("settingsMessage", error.message);
    }
  }

  async function readImage(file) {
    if (!file) throw new Error("Please select an image.");

    if (!file.type.startsWith("image/")) {
      throw new Error("Please select an image file.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image must be smaller than 5 MB.");
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read image."));
      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(type, inputId, messageId) {
    try {
      const image = await readImage($(inputId)?.files[0]);

      await api(`/api/image/${type}`, {
        method: "PUT",
        body: JSON.stringify({ image })
      });

      $(inputId).value = "";
      showMessage(messageId, "Image uploaded successfully.", true);
    } catch (error) {
      showMessage(messageId, error.message);
    }
  }

  async function deleteImage(type, messageId) {
    if (!confirm("Delete this image?")) return;

    try {
      await api(`/api/image/${type}`, { method: "DELETE" });
      showMessage(messageId, "Image deleted.", true);
    } catch (error) {
      showMessage(messageId, error.message);
    }
  }

  async function saveMember() {
    try {
      const id = $("memberEditId")?.value || "";
      const name = $("memberName")?.value.trim() || "";
      const memberId = $("memberId")?.value.trim() || "";
      const ticketNumber = $("memberTicket")?.value.trim() || "";

      if (!name || !memberId || !ticketNumber) {
        throw new Error("Name, Member ID and Ticket Number are required.");
      }

      const file = $("memberPhoto")?.files[0];
      const photo = file ? await readImage(file) : "";

      const member = {
        name,
        memberId,
        ticketNumber,
        mobile: $("memberMobile")?.value.trim() || "",
        registrationDate: $("memberDate")?.value || "",
        prizeAmount: $("memberPrize")?.value.trim() || "",
        prizeDetails: $("memberPrizeDetails")?.value.trim() || "",
        photo,
        verified: $("memberVerified")?.value === "true"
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

      showMessage("memberMessage", "Member saved.", true);
      $("memberEditId").value = "";
      $("memberPhoto").value = "";
      await loadAdminData();
    } catch (error) {
      showMessage("memberMessage", error.message);
    }
  }

  async function saveNumber() {
    try {
      await api("/api/numbers", {
        method: "POST",
        body: JSON.stringify({
          number: $("archiveNumber").value.trim(),
          title: $("archiveTitle").value.trim(),
          date: $("archiveDate").value
        })
      });

      showMessage("numberMessage", "Number added.", true);
      await loadAdminData();
    } catch (error) {
      showMessage("numberMessage", error.message);
    }
  }

  async function saveResult() {
    try {
      await api("/api/results", {
        method: "POST",
        body: JSON.stringify({
          title: $("resultTitle").value.trim(),
          number: $("resultNumber").value.trim(),
          date: $("resultDate").value,
          source: $("resultSource").value.trim()
        })
      });

      showMessage("resultMessage", "Result added.", true);
      await loadAdminData();
    } catch (error) {
      showMessage("resultMessage", error.message);
    }
  }

  // Login works with either form-submit or button-click HTML.
  if (loginForm) {
    loginForm.addEventListener("submit", (event) => {
      event.preventDefault();
      login();
    });
  }

  if (loginButton) {
    loginButton.addEventListener("click", login);
  }

  $("adminPassword")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      login();
    }
  });

  $("logoutButton")?.addEventListener("click", logout);
  $("saveSettingsButton")?.addEventListener("click", saveSettings);
  $("saveMemberButton")?.addEventListener("click", saveMember);
  $("saveNumberButton")?.addEventListener("click", saveNumber);
  $("saveResultButton")?.addEventListener("click", saveResult);

  $("cancelEditButton")?.addEventListener("click", () => {
    $("memberEditId").value = "";
    $("memberFormHeading").textContent = "Add New Member";
  });

  $("uploadLogoButton")?.addEventListener("click", () =>
    uploadImage("logo", "logoFile", "logoMessage")
  );

  $("deleteLogoButton")?.addEventListener("click", () =>
    deleteImage("logo", "logoMessage")
  );

  $("uploadQrButton")?.addEventListener("click", () =>
    uploadImage("qrCode", "qrFile", "qrMessage")
  );

  $("deleteQrButton")?.addEventListener("click", () =>
    deleteImage("qrCode", "qrMessage")
  );

  // Older HTML compatibility
  $("uploadQRButton")?.addEventListener("click", () =>
    uploadImage("qrCode", "qrUpload", "adminMessage")
  );

  $("deleteQRButton")?.addEventListener("click", () =>
    deleteImage("qrCode", "adminMessage")
  );

  $("refreshButton")?.addEventListener("click", async () => {
    try {
      await loadAdminData();
      showDashboard();
    } catch (error) {
      showMessage("adminMessage", error.message);
    }
  });

  // Check existing session
  loadAdminData()
    .then(showDashboard)
    .catch(() => showLogin());
});
