
"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  // Mobile navigation
  const menuToggle = $("menuToggle");
  const mainNav = $("mainNav");

  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
      mainNav.classList.toggle("open");
    });

    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
      });
    });
  }

  // Current year
  if ($("currentYear")) {
    $("currentYear").textContent = new Date().getFullYear();
  }

  // Safe text helper
  function makeElement(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined && value !== null) {
      element.textContent = String(value);
    }
    return element;
  }

  function showEmpty(container, message) {
    if (!container) return;
    container.replaceChildren(
      makeElement("p", "empty-state", message)
    );
  }

  function addInfoCard(container, title, details, date, verified) {
    if (!container) return;

    const card = makeElement("article", "info-card");
    card.appendChild(makeElement("h3", "", title));

    if (details) {
      card.appendChild(makeElement("p", "", details));
    }

    if (date) {
      card.appendChild(makeElement("p", "card-date", date));
    }

    if (verified) {
      card.appendChild(
        makeElement("span", "verified-label", "✓ Verified Member")
      );
    }

    container.appendChild(card);
  }

  // Load public website information
  async function loadWebsite() {
    try {
      const response = await fetch("/api/public", {
        method: "GET",
        headers: { "Accept": "application/json" }
      });

      if (!response.ok) {
        throw new Error("Website information could not be loaded.");
      }

      const data = await response.json();

      const settings = data.settings || {};
      const members = Array.isArray(data.members) ? data.members : [];
      const numbers = Array.isArray(data.numbers) ? data.numbers : [];
      const results = Array.isArray(data.results) ? data.results : [];

      // Website name
      const websiteName =
        settings.websiteName || "Kerala Lottery Information";

      if ($("siteTitle")) {
        $("siteTitle").textContent = websiteName;
      }

      document.title = websiteName;

      // Website logo
      const logo = $("siteLogo");
      const logoLetter = $("logoLetter");

      if (logo && settings.logo) {
        logo.src = settings.logo;
        logo.hidden = false;

        if (logoLetter) logoLetter.hidden = true;

        logo.onerror = () => {
          logo.hidden = true;
          if (logoLetter) logoLetter.hidden = false;
        };
      } else {
        if (logo) logo.hidden = true;
        if (logoLetter) {
          logoLetter.hidden = false;
          logoLetter.textContent = "KL";
        }
      }

      // Website notice
      if ($("notice")) {
        $("notice").textContent =
          settings.notice ||
          "Independent information portal. Not an official Government website.";
      }

      // WhatsApp contact
      const whatsapp = $("whatsappLink");
      if (whatsapp) {
        const phone = String(settings.whatsapp || "").replace(/\D/g, "");

        if (phone) {
          whatsapp.href = "https://wa.me/" + phone;
          whatsapp.hidden = false;
        } else {
          whatsapp.hidden = true;
        }
      }

      // QR code
      const qrSection = $("qrSection");
      const qrImage = $("publicQR");

      if (qrSection && qrImage) {
        if (settings.qrCode) {
          qrImage.src = settings.qrCode;
          qrSection.hidden = false;
        } else {
          qrImage.removeAttribute("src");
          qrSection.hidden = true;
        }
      }

      // Lottery numbers
      const numbersContainer = $("numbersList");

      if (numbersContainer) {
        numbersContainer.replaceChildren();

        if (numbers.length === 0) {
          showEmpty(numbersContainer, "No lottery numbers published yet.");
        } else {
          numbers.forEach((item) => {
            addInfoCard(
              numbersContainer,
              item.title || "Lottery Number",
              "Number: " + (item.number || "Not provided"),
              item.date || "",
              false
            );
          });
        }
      }

      // Winning results
      const resultsContainer = $("resultsList");

      if (resultsContainer) {
        resultsContainer.replaceChildren();

        if (results.length === 0) {
          showEmpty(resultsContainer, "No results published yet.");
        } else {
          results.forEach((item) => {
            const card = makeElement("article", "info-card");

            card.appendChild(
              makeElement("h3", "", item.title || "Lottery Result")
            );

            card.appendChild(
              makeElement(
                "p",
                "",
                "Number: " + (item.number || "Not provided")
              )
            );

            if (item.date) {
              card.appendChild(makeElement("p", "card-date", item.date));
            }

            if (item.source) {
              const source = makeElement("p", "", "Source: " + item.source);
              card.appendChild(source);
            }

            resultsContainer.appendChild(card);
          });
        }
      }

      // Verified members only
      const membersContainer = $("membersList");

      if (membersContainer) {
        membersContainer.replaceChildren();

        if (members.length === 0) {
          showEmpty(membersContainer, "No verified members available yet.");
        } else {
          members
            .filter((member) => member.verified === true)
            .forEach((member) => {
              addInfoCard(
                membersContainer,
                member.name || "Member",
                member.details || "",
                member.date || "",
                true
              );
            });

          if (!membersContainer.children.length) {
            showEmpty(
              membersContainer,
              "No verified members available yet."
            );
          }
        }
      }

    } catch (error) {
      console.error("Website loading error:", error);

      showEmpty(
        $("numbersList"),
        "Unable to load lottery numbers. Please try again later."
      );

      showEmpty(
        $("resultsList"),
        "Unable to load results. Please try again later."
      );

      showEmpty(
        $("membersList"),
        "Unable to load members. Please try again later."
      );
    }
  }

  // Ticket check
  const ticketForm = $("ticketForm");

  if (ticketForm) {
    ticketForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const input = $("ticketNumber");
      const message = $("ticketMessage");

      if (!input || !message) return;

      const number = input.value.trim();

      if (!number) {
        message.textContent = "Please enter your ticket number.";
        message.style.color = "#b93838";
        return;
      }

      message.textContent = "Checking...";
      message.style.color = "#68776f";

      try {
        const response = await fetch(
          "/api/ticket-check?number=" + encodeURIComponent(number),
          {
            method: "GET",
            headers: { "Accept": "application/json" }
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Ticket check failed.");
        }

        message.textContent =
          data.message || "Please verify your ticket through official sources.";

        message.style.color = data.found ? "#087442" : "#b07818";

      } catch (error) {
        message.textContent =
          error.message || "Unable to check ticket. Please try again.";

        message.style.color = "#b93838";
      }
    });
  }

  loadWebsite();
});
