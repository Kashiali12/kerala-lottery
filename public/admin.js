
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  let members = [];
  let numbers = [];
  let results = [];
  let settings = {};

  const loginSection = $("loginSection");
  const dashboardSection = $("dashboardSection");

  function showMessage(id, message, success = true) {
    const element = $(id);
    if (!element) return;

    element.textContent = message;
    element.style.color = success ? "#087442" : "#b93838";
  }

  async function api(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        ...(options.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401) {
        showDashboard(false);
      }

      throw new Error(data.message || "Request failed.");
    }

    return data;
  }

  function showDashboard(loggedIn) {
    if (loginSection) loginSection.hidden = loggedIn;
    if (dashboardSection) dashboardSection.hidden = !loggedIn;
  }

  function createButton(text, className, callback) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    button.addEventListener("click", callback);
    return button;
  }

  function createItem(title, details, actions) {
    const item = document.createElement("div");
    item.className = "admin-item";

    const info = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;

    const description = document.createElement("p");
    description.textContent = details || "";

    info.append(heading, description);

    const buttons = document.createElement("div");
    buttons.className = "admin-actions";

    actions.forEach((button) => buttons.appendChild(button));

    item.append(info, buttons);
    return item;
  }

  function renderList(id, items, emptyText, renderer) {
    const container = $(id);
    if (!container) return;

    container.replaceChildren();

    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = emptyText;
      container.appendChild(empty);
      return;
    }

    items.forEach((item) => {
      container.appendChild(renderer(item));
    });
  }

  // Load admin information
  async function loadAdmin() {
    try {
      const data = await api("/api/admin");

      settings = data.settings || {};
      members = Array.isArray(data.members) ? data.members : [];
      numbers = Array.isArray(data.numbers) ? data.numbers : [];
      results = Array.isArray(data.results) ? data.results : [];

      $("websiteName").value = settings.websiteName || "";
      $("logoLetter").value = settings.logoLetter || "KL";
      $("whatsappNumber").value = settings.whatsapp || "";
      $("websiteNotice").value = settings.notice || "";

      if (settings.logo) {
        $("logoPreview").src = settings.logo;
        $("logoPreview").hidden = false;
      } else {
        $("logoPreview").hidden = true;
      }

      if (settings.qrCode) {
        $("qrPreview").src = settings.qrCode;
        $("qrPreview").hidden = false;
      } else {
        $("qrPreview").hidden = true;
      }

      renderMembers();
      renderNumbers();
      renderResults();

      showDashboard(true);
      showMessage("adminMessage", "Dashboard loaded successfully.");

    } catch (error) {
      showDashboard(false);
      showMessage("loginMessage", error.message, false);
    }
  }

  // Login
  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const password = $("adminPassword").value;

    try {
      await api("/api/login", {
        method: "POST",
        body: JSON.stringify({ password })
      });

      $("adminPassword").value = "";
      showMessage("loginMessage", "Login successful.");
      await loadAdmin();

    } catch (error) {
      showMessage("loginMessage", error.message, false);
    }
  });

  // Logout
  $("logoutButton").addEventListener("click", async () => {
    try {
      await api("/api/logout", { method: "POST" });
      showDashboard(false);
      showMessage("loginMessage", "You have logged out.");
    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  });

  // Refresh
  $("refreshButton").addEventListener("click", loadAdmin);

  // Save website settings
  $("settingsForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const updatedSettings = {
      websiteName: $("websiteName").value.trim(),
      logoLetter: $("logoLetter").value.trim() || "KL",
      whatsapp: $("whatsappNumber").value.trim(),
      notice: $("websiteNotice").value.trim()
    };

    try {
      await api("/api/settings", {
        method: "PUT",
        body: JSON.stringify(updatedSettings)
      });

      showMessage("adminMessage", "Website settings saved.");
      await loadAdmin();

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  });

  // Convert selected image to base64
  function readImage(input) {
    return new Promise((resolve, reject) => {
      const file = input.files && input.files[0];

      if (!file) {
        reject(new Error("Please select an image first."));
        return;
      }

      const allowed = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif"
      ];

      if (!allowed.includes(file.type)) {
        reject(new Error("Please select a PNG, JPG, WEBP or GIF image."));
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        reject(new Error("Image must be smaller than 5 MB."));
        return;
      }

      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Image could not be read."));

      reader.readAsDataURL(file);
    });
  }

  async function uploadImage(type, inputId, previewId) {
    try {
      const image = await readImage($(inputId));

      await api("/api/image/" + type, {
        method: "PUT",
        body: JSON.stringify({ image })
      });

      $(previewId).src = image;
      $(previewId).hidden = false;
      $(inputId).value = "";

      showMessage("adminMessage", "Image uploaded successfully.");

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  }

  async function deleteImage(type, previewId) {
    if (!confirm("Are you sure you want to remove this image?")) return;

    try {
      await api("/api/image/" + type, {
        method: "DELETE"
      });

      $(previewId).removeAttribute("src");
      $(previewId).hidden = true;

      showMessage("adminMessage", "Image removed successfully.");

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  }

  $("uploadLogoButton").addEventListener("click", () => {
    uploadImage("logo", "logoUpload", "logoPreview");
  });

  $("deleteLogoButton").addEventListener("click", () => {
    deleteImage("logo", "logoPreview");
  });

  $("uploadQRButton").addEventListener("click", () => {
    uploadImage("qrCode", "qrUpload", "qrPreview");
  });

  $("deleteQRButton").addEventListener("click", () => {
    deleteImage("qrCode", "qrPreview");
  });

  // Members
  $("memberForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const member = {
      name: $("memberName").value.trim(),
      details: $("memberDetails").value.trim(),
      date: $("memberDate").value
    };

    try {
      await api("/api/members", {
        method: "POST",
        body: JSON.stringify(member)
      });

      $("memberForm").reset();
      showMessage("adminMessage", "Member added. Verify them before public display.");
      await loadAdmin();

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  });

  function renderMembers() {
    renderList(
      "adminMembersList",
      members,
      "No members added yet.",
      (member) => {
        const verifyButton = createButton(
          member.verified ? "Unverify" : "Verify Member",
          "btn btn-secondary btn-small",
          async () => {
            try {
              await api("/api/members/" + encodeURIComponent(member.id), {
                method: "PATCH",
                body: JSON.stringify({
                  verified: !member.verified
                })
              });

              showMessage("adminMessage", "Member status updated.");
              await loadAdmin();

            } catch (error) {
              showMessage("adminMessage", error.message, false);
            }
          }
        );

        const deleteButton = createButton(
          "Delete",
          "btn btn-danger btn-small",
          async () => {
            if (!confirm("Delete this member?")) return;

            try {
              await api("/api/members/" + encodeURIComponent(member.id), {
                method: "DELETE"
              });

              showMessage("adminMessage", "Member deleted.");
              await loadAdmin();

            } catch (error) {
              showMessage("adminMessage", error.message, false);
            }
          }
        );

        return createItem(
          member.name || "Member",
          (member.details || "") +
          " | " +
          (member.verified ? "Verified" : "Not verified"),
          [verifyButton, deleteButton]
        );
      }
    );
  }

  // Lottery numbers
  $("numberForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const numberData = {
      title: $("numberTitle").value.trim(),
      number: $("lotteryNumber").value.trim(),
      date: $("numberDate").value
    };

    try {
      await api("/api/numbers", {
        method: "POST",
        body: JSON.stringify(numberData)
      });

      $("numberForm").reset();
      showMessage("adminMessage", "Lottery number added.");
      await loadAdmin();

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  });

  function renderNumbers() {
    renderList(
      "adminNumbersList",
      numbers,
      "No lottery numbers added yet.",
      (item) => {
        const deleteButton = createButton(
          "Delete",
          "btn btn-danger btn-small",
          async () => {
            if (!confirm("Delete this lottery number?")) return;

            try {
              await api("/api/numbers/" + encodeURIComponent(item.id), {
                method: "DELETE"
              });

              showMessage("adminMessage", "Lottery number deleted.");
              await loadAdmin();

            } catch (error) {
              showMessage("adminMessage", error.message, false);
            }
          }
        );

        return createItem(
          item.title || "Lottery Number",
          "Number: " + (item.number || "") + " | " + (item.date || ""),
          [deleteButton]
        );
      }
    );
  }

  // Winning results
  $("resultForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const resultData = {
      title: $("resultTitle").value.trim(),
      number: $("resultNumber").value.trim(),
      date: $("resultDate").value,
      source: $("resultSource").value.trim()
    };

    try {
      await api("/api/results", {
        method: "POST",
        body: JSON.stringify(resultData)
      });

      $("resultForm").reset();
      showMessage("adminMessage", "Result published.");
      await loadAdmin();

    } catch (error) {
      showMessage("adminMessage", error.message, false);
    }
  });

  function renderResults() {
    renderList(
      "adminResultsList",
      results,
      "No results published yet.",
      (item) => {
        const deleteButton = createButton(
          "Delete",
          "btn btn-danger btn-small",
          async () => {
            if (!confirm("Delete this result?")) return;

            try {
              await api("/api/results/" + encodeURIComponent(item.id), {
                method: "DELETE"
              });

              showMessage("adminMessage", "Result deleted.");
              await loadAdmin();

            } catch (error) {
              showMessage("adminMessage", error.message, false);
            }
          }
        );

        return createItem(
          item.title || "Lottery Result",
          "Number: " + (item.number || "") +
          " | Date: " + (item.date || "") +
          " | Source: " + (item.source || ""),
          [deleteButton]
        );
      }
    );
  }

  // Check existing login session
  loadAdmin();
});
