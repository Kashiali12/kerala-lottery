
const $ = (id) => document.getElementById(id);

const safe = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const money = (value) =>
  value === null || value === undefined || value === ""
    ? "Not specified"
    : safe(value);

async function api(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Unable to load information.");
  }

  return data;
}

function setMessage(id, message, success = false) {
  const element = $(id);
  if (!element) return;

  element.textContent = message;
  element.style.color = success ? "#14753a" : "#b13b32";
}

function renderSettings(settings = {}) {
  const name = settings.websiteName || "KERALA LOTTERY";

  if ($("siteName")) $("siteName").textContent = name;
  if ($("footerSiteName")) $("footerSiteName").textContent = name;

  const logo = $("logoLetter");

  if (logo) {
    if (settings.logo) {
      const img = document.createElement("img");
      img.src = settings.logo;
      img.alt = "Website Logo";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "contain";
      logo.replaceChildren(img);
    } else {
      logo.textContent = "KL";
    }
  }

  if ($("websiteNotice")) {
    $("websiteNotice").textContent = settings.notice || "";
  }

  const whatsapp = $("whatsappLink");

  if (whatsapp) {
    const number = String(settings.whatsapp || "").replace(/\D/g, "");

    if (number) {
      whatsapp.href = `https://wa.me/${number}`;
      whatsapp.style.display = "flex";
    } else {
      whatsapp.style.display = "none";
    }
  }

  const qrCard = $("qrCard");
  const qrImage = $("publicQrCode");

  if (qrCard && qrImage) {
    if (settings.qrCode) {
      qrImage.src = settings.qrCode;
      qrCard.hidden = false;
    } else {
      qrImage.removeAttribute("src");
      qrCard.hidden = true;
    }
  }
}

function renderMembers(members = []) {
  const container = $("verifiedMembers");
  if (!container) return;

  const verified = members.filter(member => member.verified === true);

  if (!verified.length) {
    container.innerHTML =
      '<p class="loading-text">No verified members available.</p>';
    return;
  }

  container.innerHTML = verified.map(member => `
    <article class="winner-card">
      ${member.photo
        ? `<img src="${safe(member.photo)}" alt="Member photo" loading="lazy">`
        : ""}
      <h3>${safe(member.name || "Member")}</h3>
      <span class="verified-badge">✓ VERIFIED MEMBER</span>
      <p>Member ID: ${safe(member.memberId || "-")}</p>
      <p>Ticket Number: ${safe(member.ticketNumber || "-")}</p>
      ${member.registrationDate
        ? `<p>Registered: ${safe(member.registrationDate)}</p>`
        : ""}
      ${member.prizeAmount
        ? `<span class="winning-prize">Prize: ${money(member.prizeAmount)}</span>`
        : ""}
      ${member.prizeDetails
        ? `<p>${safe(member.prizeDetails)}</p>`
        : ""}
    </article>
  `).join("");
}

function renderResults(results = []) {
  const container = $("latestResults");
  if (!container) return;

  if (!results.length) {
    container.innerHTML =
      '<p class="loading-text">No results published yet.</p>';
    return;
  }

  container.innerHTML = results.map(result => `
    <article class="result-card">
      <h3>${safe(result.title || "Lottery Result")}</h3>
      <div class="result-number">${safe(result.number || "-")}</div>
      <p>Date: ${safe(result.date || "-")}</p>
      ${result.source ? `<p>Source: ${safe(result.source)}</p>` : ""}
    </article>
  `).join("");
}

function renderNumbers(numbers = []) {
  const container = $("lotteryNumbers");
  if (!container) return;

  if (!numbers.length) {
    container.innerHTML =
      '<p class="loading-text">No archived numbers available.</p>';
    return;
  }

  container.innerHTML = numbers.map(item => `
    <article class="number-card">
      <h3>${safe(item.number || "-")}</h3>
      <p>${safe(item.title || "Lottery Number")}</p>
      <p>${safe(item.date || "")}</p>
    </article>
  `).join("");
}

async function loadWebsite() {
  try {
    const data = await api("/api/public");

    renderSettings(data.settings || {});
    renderMembers(data.members || []);
    renderResults(data.results || []);
    renderNumbers(data.numbers || []);
  } catch (error) {
    console.error("Website loading error:", error);

    ["verifiedMembers", "latestResults", "lotteryNumbers"].forEach(id => {
      if ($(id)) {
        $(id).innerHTML =
          '<p class="loading-text">Unable to load information. Please try again later.</p>';
      }
    });
  }
}

async function checkTicket() {
  const ticket = $("ticketNumber")?.value.trim() || "";
  const mobile = $("mobileNumber")?.value.trim() || "";

  if (!ticket || !mobile) {
    setMessage(
      "ticketMessage",
      "Please enter both ticket number and registered mobile number."
    );

    if ($("ticketProfile")) $("ticketProfile").hidden = true;
    return;
  }

  const button = $("checkTicketBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "CHECKING...";
  }

  setMessage("ticketMessage", "");

  try {
    const params = new URLSearchParams({
      number: ticket,
      mobile
    });

    const data = await api(`/api/ticket-check?${params.toString()}`);

    if (!data.found || !data.member || data.member.verified !== true) {
      throw new Error(data.message || "No verified member found.");
    }

    const member = data.member;

    $("profileName").textContent = member.name || "-";
    $("profileMemberId").textContent = member.memberId || "-";
    $("profileTicket").textContent = member.ticketNumber || "-";
    $("profileDate").textContent = member.registrationDate || "-";
    $("profilePrize").textContent = member.prizeAmount || "Not specified";
    $("profilePrizeDetails").textContent =
      member.prizeDetails || "Not specified";

    const photo = $("profilePhoto");

    if (member.photo) {
      photo.src = member.photo;
      photo.style.display = "block";
    } else {
      photo.removeAttribute("src");
      photo.style.display = "none";
    }

    $("ticketProfile").hidden = false;

    setMessage(
      "ticketMessage",
      "Verified member record found.",
      true
    );

    $("ticketProfile").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

  } catch (error) {
    if ($("ticketProfile")) $("ticketProfile").hidden = true;
    setMessage("ticketMessage", error.message || "Verification failed.");
  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = 'CHECK YOUR TICKET <span>→</span>';
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if ($("currentYear")) {
    $("currentYear").textContent = new Date().getFullYear();
  }

  $("checkTicketBtn")?.addEventListener("click", checkTicket);

  $("ticketNumber")?.addEventListener("keydown", event => {
    if (event.key === "Enter") checkTicket();
  });

  $("mobileNumber")?.addEventListener("keydown", event => {
    if (event.key === "Enter") checkTicket();
  });

  loadWebsite();
});
