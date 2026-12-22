
document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  let publicData = {};

  function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function show(id, visible = true) {
    const element = $(id);
    if (element) element.classList.toggle("hidden", !visible);
  }

  async function api(url) {
    const response = await fetch(url);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  }

  function renderSettings(settings = {}) {
    const name = settings.websiteName || "Kerala Lottery";

    if ($("siteName")) $("siteName").textContent = name;
    if ($("footerSiteName")) $("footerSiteName").textContent = name;
    if ($("currentYear")) {
      $("currentYear").textContent = new Date().getFullYear();
    }

    if ($("logoLetter")) {
      if (settings.logo) {
        $("logoLetter").innerHTML =
          `<img src="${safe(settings.logo)}" alt="Logo"
          style="width:100%;height:100%;object-fit:contain;border-radius:50%">`;
      } else {
        $("logoLetter").textContent = "KL";
      }
    }

    if ($("websiteNotice")) {
      $("websiteNotice").textContent = settings.notice || "";
    }

    const qr = $("publicQrCode");
    if (qr) {
      if (settings.qrCode) {
        qr.src = settings.qrCode;
        qr.alt = "QR Code";
        show("qrCard", true);
      } else {
        qr.removeAttribute("src");
        show("qrCard", false);
      }
    }

    const whatsapp = $("whatsappLink");
    if (whatsapp) {
      const number = String(settings.whatsapp || "").replace(/\D/g, "");
      if (number) {
        whatsapp.href = `https://wa.me/${number}`;
        whatsapp.target = "_blank";
        whatsapp.rel = "noopener noreferrer";
        whatsapp.style.display = "inline-flex";
      } else {
        whatsapp.style.display = "none";
      }
    }
  }

  function renderMembers(members = []) {
    const container = $("membersGrid");
    if (!container) return;

    const verified = members.filter(member => member.verified === true);

    if (!verified.length) {
      container.innerHTML =
        `<p>No verified members available yet.</p>`;
      return;
    }

    container.innerHTML = verified.map(member => `
      <article class="winner-card">
        ${
          member.photo
            ? `<img class="member-photo"
                src="${safe(member.photo)}"
                alt="${safe(member.name)}">`
            : `<div class="member-photo"
                style="display:grid;place-items:center;background:#164b38;color:#e8bd58">
                KL
              </div>`
        }

        <h3>${safe(member.name)}</h3>

        <span class="verified-badge">
          ✓ VERIFIED MEMBER
        </span>

        <p>Member ID: ${safe(member.memberId || "-")}</p>
        <p>Ticket Number: ${safe(member.ticketNumber || "-")}</p>
        <p>Registration: ${safe(member.registrationDate || "-")}</p>

        <div class="winning-prize">
          <span>WINNING PRIZE</span>
          <strong>${safe(member.prizeAmount || "Not Announced")}</strong>
          <p>${safe(member.prizeDetails || "")}</p>
        </div>
      </article>
    `).join("");
  }

  function renderResults(results = []) {
    const container = $("latestResultsGrid");
    if (!container) return;

    if (!results.length) {
      container.innerHTML = "<p>No lottery results available yet.</p>";
      return;
    }

    container.innerHTML = results.map(result => `
      <article class="result-card">
        <h3>${safe(result.title || "Lottery Result")}</h3>
        <h2>${safe(result.number || "-")}</h2>
        <p>Date: ${safe(result.date || "-")}</p>
        ${result.source ? `<p>${safe(result.source)}</p>` : ""}
      </article>
    `).join("");
  }

  function renderArchive(numbers = []) {
    const container = $("lotteryNumbers");
    if (!container) return;

    if (!numbers.length) {
      container.innerHTML = "<p>No archived lottery numbers available.</p>";
      return;
    }

    container.innerHTML = numbers.map(item => `
      <article class="archive-card">
        <h3>${safe(item.title || "Lottery Number")}</h3>
        <h2>${safe(item.number || "-")}</h2>
        <p>Date: ${safe(item.date || "-")}</p>
      </article>
    `).join("");
  }

  async function loadWebsite() {
    try {
      publicData = await api("/api/public");

      renderSettings(publicData.settings || {});
      renderMembers(publicData.members || []);
      renderResults(publicData.results || []);
      renderArchive(publicData.numbers || []);

    } catch (error) {
      console.error("Website loading error:", error);
    }
  }

  async function checkTicket() {
    const ticket = $("ticketNumber")?.value.trim() || "";
    const mobile = $("mobileNumber")?.value.trim() || "";
    const message = $("ticketMessage");

    if (!ticket || !mobile) {
      if (message) {
        message.textContent = "Please enter ticket number and registered mobile number.";
      }
      show("ticketProfile", false);
      return;
    }

    const button = $("checkTicketBtn");
    if (button) button.disabled = true;

    if (message) message.textContent = "Checking your details...";

    try {
      const params = new URLSearchParams({ number: ticket, mobile });
      const result = await api(`/api/ticket-check?${params.toString()}`);

      const member = result.member || result;

      if (result.success === false || result.found === false || !member.name) {
        throw new Error("No verified member found with these details.");
      }

      if ($("profilePhoto")) {
        $("profilePhoto").src = member.photo || "";
        $("profilePhoto").style.display = member.photo ? "block" : "none";
      }

      if ($("profileName")) $("profileName").textContent = member.name || "-";
      if ($("profileMemberId")) $("profileMemberId").textContent = member.memberId || "-";
      if ($("profileTicket")) $("profileTicket").textContent = member.ticketNumber || "-";
      if ($("profileDate")) $("profileDate").textContent = member.registrationDate || "-";
      if ($("profilePrize")) $("profilePrize").textContent = member.prizeAmount || "Not Announced";
      if ($("profilePrizeDetails")) {
        $("profilePrizeDetails").textContent = member.prizeDetails || "";
      }

      show("ticketProfile", true);

      if (message) message.textContent = "Verified member record found.";

    } catch (error) {
      show("ticketProfile", false);
      if (message) message.textContent = error.message;
    } finally {
      if (button) button.disabled = false;
    }
  }

  $("checkTicketBtn")?.addEventListener("click", checkTicket);

  $("ticketNumber")?.addEventListener("keydown", event => {
    if (event.key === "Enter") checkTicket();
  });

  $("mobileNumber")?.addEventListener("keydown", event => {
    if (event.key === "Enter") checkTicket();
  });

  $("menuButton")?.addEventListener("click", () => {
    $("sidePanel")?.classList.toggle("open");
  });

  $("sidePanel")?.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      $("sidePanel")?.classList.remove("open");
    });
  });

  loadWebsite();
});
