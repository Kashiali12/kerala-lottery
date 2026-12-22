
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  let adminData = {
    settings: {},
    members: [],
    numbers: [],
    results: []
  };

  async function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (!(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Server error");
    }

    return data;
  }

  function message(id, text, success = false) {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    el.style.color = success ? "#75e6a8" : "#ff9999";
  }

  function showLogin() {
    $("loginSection").classList.remove("admin-hidden");
    $("dashboard").classList.add("admin-hidden");
  }

  function showDashboard() {
    $("loginSection").classList.add("admin-hidden");
    $("dashboard").classList.remove("admin-hidden");
  }

  async function login() {
    const password = $("adminPassword").value;

    if (!password) {
      message("loginMessage", "Enter admin password.");
      return;
    }

    try {
      $("loginButton").disabled = true;

      await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ password })
      });

      $("adminPassword").value = "";
      await loadAdminData();
      showDashboard();
      message("loginMessage", "Login successful.", true);

    } catch (error) {
      message("loginMessage", error.message);
      showLogin();
    } finally {
      $("loginButton").disabled = false;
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
    const data = await api("/api/admin");

    adminData = {
      settings: data.settings || {},
      members: data.members || [],
      numbers: data.numbers || [],
      results: data.results || []
    };

    $("websiteName").value = adminData.settings.websiteName || "";
    $("whatsappNumber").value = adminData.settings.whatsapp || "";
    $("websiteNotice").value = adminData.settings.notice || "";

    renderMembers();
    renderNumbers();
    renderResults();
  }

  function renderMembers() {
    const container = $("membersList");
    container.replaceChildren();

    if (!adminData.members.length) {
      container.textContent = "No members added yet.";
      return;
    }

    adminData.members.forEach(member => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const info = document.createElement("div");

      const name = document.createElement("strong");
      name.textContent = member.name || "Member";

      const details = document.createElement("small");
      details.textContent =
        `ID: ${member.memberId || "-"} | Ticket: ${member.ticketNumber || "-"} | Prize: ${member.prizeAmount || "-"}`;

      const status = document.createElement("small");
      status.className = "admin-status " +
        (member.verified ? "yes" : "no");
      status.textContent = member.verified ? "✓ VERIFIED" : "UNVERIFIED";

      info.append(name, details, status);

      const actions = document.createElement("div");

      const edit = document.createElement("button");
      edit.className = "admin-button";
      edit.textContent = "EDIT";
      edit.type = "button";
      edit.onclick = () => editMember(member);

      const verify = document.createElement("button");
      verify.className = "admin-button gold";
      verify.textContent = member.verified ? "UNVERIFY" : "VERIFY";
      verify.type = "button";

      verify.onclick = async () => {
        try {
          await api(`/api/members/${encodeURIComponent(member.id)}`, {
            method: "PATCH",
            body: JSON.stringify({
              verified: !member.verified
            })
          });
          await loadAdminData();
          message("memberMessage", "Verification status updated.", true);
        } catch (error) {
          message("memberMessage", error.message);
        }
      };

      const remove = document.createElement("button");
      remove.className = "admin-button red";
      remove.textContent = "DELETE";
      remove.type = "button";

      remove.onclick = async () => {
        if (!confirm("Delete this member?")) return;

        try {
          await api(`/api/members/${encodeURIComponent(member.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
          message("memberMessage", "Member deleted.", true);
        } catch (error) {
          message("memberMessage", error.message);
        }
      };

      actions.append(edit, verify, remove);
      item.append(info, actions);
      container.appendChild(item);
    });
  }

  function editMember(member) {
    $("memberEditId").value = member.id;
    $("memberName").value = member.name || "";
    $("memberId").value = member.memberId || "";
    $("memberTicket").value = member.ticketNumber || "";
    $("memberMobile").value = member.mobile || "";
    $("memberDate").value = member.registrationDate || "";
    $("memberPrize").value = member.prizeAmount || "";
    $("memberPrizeDetails").value = member.prizeDetails || "";
    $("memberVerified").value = String(member.verified === true);
    $("memberPhoto").value = "";

    $("memberFormHeading").textContent = "Edit Member";
    $("saveMemberButton").textContent = "UPDATE MEMBER";

    window.scrollTo({
      top: $("memberFormHeading").getBoundingClientRect().top +
        window.scrollY - 30,
      behavior: "smooth"
    });
  }

  function resetMemberForm() {
    $("memberEditId").value = "";
    $("memberName").value = "";
    $("memberId").value = "";
    $("memberTicket").value = "";
    $("memberMobile").value = "";
    $("memberDate").value = "";
    $("memberPrize").value = "";
    $("memberPrizeDetails").value = "";
    $("memberPhoto").value = "";
    $("memberVerified").value = "false";

    $("memberFormHeading").textContent = "Add New Member";
    $("saveMemberButton").textContent = "SAVE MEMBER";
  }

  function renderNumbers() {
    const container = $("numbersList");
    container.replaceChildren();

    if (!adminData.numbers.length) {
      container.textContent = "No archived numbers.";
      return;
    }

    adminData.numbers.forEach(item => {
      const row = document.createElement("div");
      row.className = "admin-item";

      const title = document.createElement("strong");
      title.textContent = `${item.number} — ${item.title || ""}`;

      const remove = document.createElement("button");
      remove.className = "admin-button red";
      remove.textContent = "DELETE";
      remove.onclick = async () => {
        if (!confirm("Delete this archived number?")) return;
        try {
          await api(`/api/numbers/${encodeURIComponent(item.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
        } catch (error) {
          message("numberMessage", error.message);
        }
      };

      row.append(title, remove);
      container.appendChild(row);
    });
  }

  function renderResults() {
    const container = $("resultsList");
    container.replaceChildren();

    if (!adminData.results.length) {
      container.textContent = "No results published.";
      return;
    }

    adminData.results.forEach(item => {
      const row = document.createElement("div");
      row.className = "admin-item";

      const title = document.createElement("strong");
      title.textContent = `${item.title || "Result"} — ${item.number || ""}`;

      const remove = document.createElement("button");
      remove.className = "admin-button red";
      remove.textContent = "DELETE";

      remove.onclick = async () => {
        if (!confirm("Delete this result?")) return;
        try {
          await api(`/api/results/${encodeURIComponent(item.id)}`, {
            method: "DELETE"
          });
          await loadAdminData();
        } catch (error) {
          message("resultMessage", error.message);
        }
      };

      row.append(title, remove);
      container.appendChild(row);
    });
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

      message("settingsMessage", "Settings saved.", true);
    } catch (error) {
      message("settingsMessage", error.message);
    }
  }

  function readImage(file) {
    if (!file) {
      return Promise.reject(new Error("Please select an image."));
    }

    if (!file.type.startsWith("image/")) {
      return Promise.reject(new Error("Select an image file."));
    }

    if (file.size > 5 * 1024 * 1024) {
      return Promise.reject(new Error("Image must be under 5 MB."));
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Image could not be read."));
      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(type, inputId, messageId) {
    try {
      const image = await readImage($(inputId).files[0]);

      await api(`/api/image/${type}`, {
        method: "PUT",
        body: JSON.stringify({ image })
      });

      $(inputId).value = "";
      message(messageId, "Image uploaded successfully.", true);
    } catch (error) {
      message(messageId, error.message);
    }
  }

  async function deleteImage(type, messageId) {
    if (!confirm("Delete this image?")) return;

    try {
      await api(`/api/image/${type}`, {
        method: "DELETE"
      });
      message(messageId, "Image deleted.", true);
    } catch (error) {
      message(messageId, error.message);
    }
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

      const member = {
        name,
        memberId,
        ticketNumber,
        mobile: $("memberMobile").value.trim(),
        registrationDate: $("memberDate").value,
        prizeAmount: $("memberPrize").value.trim(),
        prizeDetails: $("memberPrizeDetails").value.trim(),
        verified: $("memberVerified").value === "true"
      };

      const file = $("memberPhoto").files[0];

      // Only replace the existing photo when a new photo is selected.
      if (file) {
        member.photo = await readImage(file);
      }

      if (id) {
        await api(`/api/members/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(member)
        });
      } else {
        if (!file) member.photo = "";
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

  async function saveNumber() {
    try {
      const number = $("archiveNumber").value.trim();
      if (!number) throw new Error("Enter lottery number.");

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
      message("numberMessage", "Number added successfully.", true);

    } catch (error) {
      message("numberMessage", error.message);
    }
  }

  async function saveResult() {
    try {
      const title = $("resultTitle").value.trim();
      const number = $("resultNumber").value.trim();

      if (!title || !number) {
        throw new Error("Enter result title and number.");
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

      await loadAdminData();
      message("resultMessage", "Result published successfully.", true);

    } catch (error) {
      message("resultMessage", error.message);
    }
  }

  $("loginButton").addEventListener("click", login);

  $("adminPassword").addEventListener("keydown", event => {
    if (event.key === "Enter") login();
  });

  $("logoutButton").addEventListener("click", logout);
  $("saveSettingsButton").addEventListener("click", saveSettings);
  $("saveMemberButton").addEventListener("click", saveMember);
  $("saveNumberButton").addEventListener("click", saveNumber);
  $("saveResultButton").addEventListener("click", saveResult);
  $("cancelEditButton").addEventListener("click", resetMemberForm);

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

  loadAdminData()
    .then(showDashboard)
    .catch(showLogin);
});
