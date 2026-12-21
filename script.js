const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#primary-nav");

if (menuButton && navigation) {
  menuButton.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!expanded));
    menuButton.querySelector(".sr-only").textContent = expanded ? "Navigation öffnen" : "Navigation schließen";
    navigation.classList.toggle("is-open", !expanded);
  });

  navigation.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.querySelector(".sr-only").textContent = "Navigation öffnen";
      navigation.classList.remove("is-open");
    });
  });
}

const year = document.querySelector("#current-year");
if (year) year.textContent = String(new Date().getFullYear());

const contactForm = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");
const addressInput = document.querySelector("#address");
const addressConsent = document.querySelector("#address-consent");
const addressCheckButton = document.querySelector("#check-address");
const addressStatus = document.querySelector("#address-status");
const addressResults = new Map();

if (addressInput && addressConsent && addressCheckButton && addressStatus) {
  addressCheckButton.addEventListener("click", async () => {
    const address = addressInput.value.trim();
    if (!address) {
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Bitte gib zuerst eine Adresse ein.";
      addressInput.focus();
      return;
    }

    if (!addressConsent.checked) {
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Bitte stimme der einmaligen Übermittlung an Photon zu, bevor du die Prüfung startest.";
      addressConsent.focus();
      return;
    }

    const cacheKey = address.toLocaleLowerCase("de");
    if (addressResults.has(cacheKey)) {
      const cached = addressResults.get(cacheKey);
      addressStatus.dataset.state = cached.state;
      addressStatus.textContent = cached.message;
      return;
    }

    addressCheckButton.disabled = true;
    addressCheckButton.setAttribute("aria-busy", "true");
    addressStatus.dataset.state = "checking";
    addressStatus.textContent = "Adresse wird geprüft …";

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10000);
      let response;
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(address)}&limit=5&lang=de`;
        response = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeout);
      }

      if (!response.ok) throw new Error(`Photon antwortete mit HTTP ${response.status}.`);
      const data = await response.json();
      const features = Array.isArray(data.features) ? data.features : [];
      const germanStates = features.map((feature) => {
        const properties = feature.properties || {};
        const state = String(properties.state || "").toLocaleLowerCase("de");
        const country = String(properties.countrycode || "").toLocaleLowerCase("de");
        return country === "de" && state ? state : "";
      }).filter(Boolean);
      const inSchleswigHolstein = germanStates.some((state) => state.includes("schleswig-holstein"));

      let result;
      if (inSchleswigHolstein) {
        result = {
          state: "success",
          message: "Die Kartenabfrage findet einen passenden Treffer in Schleswig-Holstein. Bitte prüfe die Schreibweise trotzdem kurz.",
        };
      } else if (germanStates.length > 0) {
        result = {
          state: "outside",
          message: "Die gefundenen Treffer liegen nicht in Schleswig-Holstein. Bitte überprüfe die Adresse; unser Einsatzgebiet ist Schleswig-Holstein.",
        };
      } else {
        result = {
          state: "unverified",
          message: "Der Kartendienst konnte das Bundesland nicht sicher bestimmen. Prüfe die Adresse oder sende die Anfrage ohne bestätigte Prüfung.",
        };
      }
      addressResults.set(cacheKey, result);
      addressStatus.dataset.state = result.state;
      addressStatus.textContent = result.message;
    } catch (error) {
      addressStatus.dataset.state = "error";
      addressStatus.textContent = error.name === "AbortError"
        ? "Die Adressprüfung hat zu lange gedauert. Du kannst die Adresse trotzdem in der Anfrage angeben."
        : "Der Kartendienst ist gerade nicht erreichbar. Du kannst die Adresse trotzdem in der Anfrage angeben.";
    } finally {
      addressCheckButton.disabled = false;
      addressCheckButton.removeAttribute("aria-busy");
    }
  });

  const checkAddressWhenReady = () => {
    const cacheKey = addressInput.value.trim().toLocaleLowerCase("de");
    if (addressConsent.checked && cacheKey && !addressResults.has(cacheKey)) {
      addressCheckButton.click();
    }
  };
  addressInput.addEventListener("blur", checkAddressWhenReady);
  addressConsent.addEventListener("change", checkAddressWhenReady);
}

if (contactForm && formStatus) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const values = new FormData(contactForm);
    const address = String(values.get("address") || "").trim();
    const addressResult = addressResults.get(address.toLocaleLowerCase("de"));
    if (addressResult?.state === "outside") {
      formStatus.textContent = "Die geprüfte Adresse liegt außerhalb von Schleswig-Holstein. Bitte korrigiere die Einsatzadresse, bevor du die Anfrage sendest.";
      addressInput.focus();
      return;
    }

    const service = values.get("service") || "Allgemeine Anfrage";
    const subject = `Anfrage: ${service}`;
    const body = [
      `Name: ${values.get("name")}`,
      `E-Mail: ${values.get("email")}`,
      `Leistung: ${service}`,
      `Einsatzadresse: ${address || "Nicht angegeben"}`,
      "",
      values.get("message"),
    ].join("\n");
    const mailto = `mailto:aundh.reinigungsservice@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    formStatus.textContent = "Ihr E-Mail-Programm sollte sich jetzt mit der vorbereiteten Anfrage öffnen.";
    window.location.href = mailto;
  });
}
