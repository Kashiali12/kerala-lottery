
const $ = (id) => document.getElementById(id);

let publicData = {
  settings: {},
  members: [],
  numbers: [],
  results: []
};

function safeText(value) {
  return String(value ?? "");
}

function showMessage(element, message, success = false) {
  if (!element) return;
  element.textContent = message;
  element.style.color = success ? "#13763a" : "#b42318";
}

function imageOrFallback(url) {
  return url || "";
}

function formatDate(value) {
  if (!value) return "Not provided";
  return safeText(value);
}

function whatsappUrl(number) {
  const digits = safeText(number).replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : "";
}

async function loadPublicData() {
  try {
    const response = await fetch("/api/public");
    if (!response.ok) throw new Error("Could not load website data.");

    publicData = await response.json();

    renderSettings();
    renderMembers();
    renderResults();
    renderNumbers();
  } catch (error) {
    console.error(error);
    const members = $("verifiedMembers");
    if (members) {
      members.textContent = "Website data could not be loaded. Please try again later.";
    }
  }
}

function renderSettings() {
  const settings = publicData.settings || {};
  const name = settings.websiteName || "KERALA LOTTERY";

  if ($("siteName")) $("siteName").textContent = name;
  if ($("footerSiteName")) $("footerSiteName").textContent = name;
  if ($("currentYear")) $("currentYear").textContent = new Date().getFullYear();

  const logo = $("logoLetter");
  if (logo) {
    if (settings.logo) {
      logo.textContent = "";
      logo.style.backgroundImage = `url("${settings.logo}")`;
      logo.style.backgroundSize = "cover";
      logo.style.backgroundPosition = "center";
    } else {
      logo.style.backgroundImage = "none";
      logo.textContent = "KL";
    }
  }

  const link = $("whatsappLink");
  const url = whatsappUrl(settings.whatsapp);

  if (link) {
    if (url) {
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "flex";
    } else {
      link.removeAttribute("href");
      link.style.display = "none";
    }
  }
}

function renderMembers() {
  const container = $("verifiedMembers");
  if (!container) return;

  const members = (publicData.members || []).filter(
    (member) => member.verified === true
  );

  container.replaceChildren();

  if (!members.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No verified members have been added yet.";
    container.appendChild(empty);
    return;
  }

  members.forEach((member) => {
    const card = document.createElement("article");
    card.className = "member-card";

    if (member.photo) {
      const photo = document.createElement("img");
      photo.src = imageOrFallback(member.photo);
      photo.alt = "Member photo";
      photo.loading = "lazy";
      card.appendChild(photo);
    }

    const name = document.createElement("h3");
    name.textContent = safeText(member.name);
    card.appendChild(name);

    const badge = document.createElement("span");
    badge.className = "verified-badge";
    badge.textContent = "✓ VERIFIED";
    card.appendChild(badge);

    const memberId = document.createElement("p");
    memberId.textContent = `Member ID: ${safeText(member.memberId)}`;
    card.appendChild(memberId);

    container.appendChild(card);
  });
}

function renderResults() {
  const container = $("latestResults");
  if (!container) return;

  container.replaceChildren();

  const results = publicData.results || [];

  if (!results.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No lottery results have been published yet.";
    container.appendChild(empty);
    return;
  }

  results.forEach((result) => {
    const card = document.createElement("article");
    card.className = "result-card";

    const title = document.createElement("h3");
    title.textContent = safeText(result.title || "Lottery Result");

    const number = document.createElement("p");
    number.textContent = `Number: ${safeText(result.number)}`;

    const date = document.createElement("p");
    date.textContent = `Date: ${formatDate(result.date)}`;

    card.append(title, number, date);
    container.appendChild(card);
  });
}

function renderNumbers() {
  const container = $("lotteryNumbers");
  if (!container) return;

  container.replaceChildren();

  const numbers = publicData.numbers || [];

  if (!numbers.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No archived numbers have been added yet.";
    container.appendChild(empty);
    return;
  }

  numbers.forEach((item) => {
    const card = document.createElement("article");
    card.className = "number-card";

    const title = document.createElement("h3");
    title.textContent = safeText(item.number);

    const description = document.createElement("p");
    description.textContent = safeText(item.title);

    const date = document.createElement("p");
    date.textContent = `Date: ${formatDate(item.date)}`;

    card.append(title, description, date);
    container.appendChild(card);
  });
}

function renderTicketProfile(member) {
  const profile = $("ticketProfile");
  if (!profile) return;

  profile.hidden = false;

  if ($("profilePhoto")) {
    $("profilePhoto").src = member.photo || "";
    $("profilePhoto").style.display = member.photo ? "block" : "none";
  }

  if ($("profileName")) $("profileName").textContent = safeText(member.name);
  if ($("profileMemberId")) $("profileMemberId").textContent = safeText(member.memberId);
  if ($("profileTicket")) $("profileTicket").textContent = safeText(member.ticketNumber);
  if ($("profileDate")) $("profileDate").textContent = formatDate(member.registrationDate);
  if ($("profilePrize")) $("profilePrize").textContent = safeText(member.prizeAmount || "Not provided");
  if ($("profilePrizeDetails")) $("profilePrizeDetails").textContent = safeText(member.prizeDetails || "Not provided");
}

async function checkTicket() {
  const input = $("ticketNumber");
  const message = $("ticketMessage");
  const profile = $("ticketProfile");

  if (profile) profile.hidden = true;

  const number = input ? input.value.trim() : "";

  if (!number) {
    showMessage(message, "Please enter your ticket number.");
    return;
  }

  showMessage(message, "Checking ticket number...", true);

  try {
    const response = await fetch(
      `/api/ticket-check?number=${encodeURIComponent(number)}`
    );

    const data = await response.json();

    if (!response.ok || !data.member) {
      showMessage(message, data.message || "No verified member found for this ticket number.");
      return;
    }

    showMessage(message, "Verified member record found.", true);
    renderTicketProfile(data.member);
  } catch (error) {
    console.error(error);
    showMessage(message, "Unable to check right now. Please try again.");
  }
}

const checkButton = $("checkTicketBtn");
if (checkButton) {
  checkButton.addEventListener("click", checkTicket);
}

const ticketInput = $("ticketNumber");
if (ticketInput) {
  ticketInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") checkTicket();
  });
}

loadPublicData();
