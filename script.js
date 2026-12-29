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
const addressCheckButton = document.querySelector("#check-address");
const addressStatus = document.querySelector("#address-status");
let verifiedAddress = null;
let addressCheckInProgress = false;

function parseAddress(address) {
  const trimmed = address.trim().replace(/\s+/g, " ");
  const postalMatch = trimmed.match(/^(.+?)(?:\s*,\s*|\s+)(\d{5})\s+(.+)$/);
  if (!postalMatch) return null;

  const streetAndNumber = postalMatch[1].trim().replace(/,\s*$/, "");
  const houseMatch = streetAndNumber.match(/^(.+?)\s+(\d+[a-zA-Z]?(?:\s*[-/]\s*\d+[a-zA-Z]?)?)$/);
  if (!houseMatch) return null;

  return {
    street: houseMatch[1].trim(),
    houseNumber: houseMatch[2].replace(/\s+/g, "").toLocaleLowerCase("de"),
    postcode: postalMatch[2],
    locality: postalMatch[3].trim(),
  };
}

function normalizeAddressPart(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLocaleLowerCase("de")
    .replace(/[^a-z0-9]/g, "");
}

async function checkAddress() {
  const address = addressInput.value.trim();
  const parsed = parseAddress(address);
  if (!parsed) {
    verifiedAddress = null;
    addressStatus.dataset.state = "error";
    addressStatus.textContent = "Bitte gib Straße, Hausnummer, fünfstellige PLZ und Ort ein, z. B. „Dorfstraße 12, 24808 Jevenstedt“.";
    addressInput.focus();
    return false;
  }

  addressCheckInProgress = true;
  addressCheckButton.disabled = true;
  addressCheckButton.setAttribute("aria-busy", "true");
  addressStatus.dataset.state = "checking";
  addressStatus.textContent = "Vollständige Adresse wird abgeglichen …";

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    let response;
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(address)}&limit=10&lang=de`;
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
    const matchingFeature = features.find((feature) => {
      const properties = feature.properties || {};
      const country = String(properties.countrycode || "").toLocaleLowerCase("de");
      const street = normalizeAddressPart(properties.street);
      const houseNumber = normalizeAddressPart(properties.housenumber);
      const postcode = String(properties.postcode || "").replace(/\s/g, "");
      const locality = normalizeAddressPart(
        properties.city || properties.town || properties.village || properties.municipality,
      );
      return country === "de"
        && street === normalizeAddressPart(parsed.street)
        && houseNumber === normalizeAddressPart(parsed.houseNumber)
        && postcode === parsed.postcode
        && locality === normalizeAddressPart(parsed.locality);
    });

    if (addressInput.value.trim() !== address) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Die Adresse wurde während der Prüfung geändert. Bitte prüfe die aktuelle Eingabe erneut.";
      return false;
    }

    if (!matchingFeature) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = features.length
        ? "Kein exakter Treffer für Straße, Hausnummer, PLZ und Ort. Bitte korrigiere die vollständige Adresse und prüfe erneut."
        : "Kein Kartentreffer gefunden. Bitte prüfe Straße, Hausnummer, PLZ und Ort.";
      return false;
    }

    const state = String(matchingFeature.properties.state || "").toLocaleLowerCase("de");
    if (!state) {
      verifiedAddress = null;
      addressStatus.dataset.state = "unverified";
      addressStatus.textContent = "Der Kartendienst hat keinen eindeutigen Bundesland-Treffer geliefert. Bitte prüfe die Adresse später erneut.";
      return false;
    }
    const isInSchleswigHolstein = state.includes("schleswig-holstein");
    verifiedAddress = { value: address, isInSchleswigHolstein };
    addressStatus.dataset.state = isInSchleswigHolstein ? "success" : "outside";
    addressStatus.textContent = isInSchleswigHolstein
      ? "Adresse mit Straße, Hausnummer, PLZ und Ort in Schleswig-Holstein gefunden."
      : "Die vollständige Adresse wurde gefunden, liegt laut Kartendienst aber außerhalb Schleswig-Holsteins. Unser Einsatzgebiet ist Schleswig-Holstein.";
    return true;
  } catch (error) {
    verifiedAddress = null;
    addressStatus.dataset.state = "error";
    addressStatus.textContent = error.name === "AbortError"
      ? "Die Prüfung dauerte zu lange. Bitte versuche es erneut."
      : "Der Kartendienst ist gerade nicht erreichbar. Bitte versuche es später erneut.";
    return false;
  } finally {
    addressCheckInProgress = false;
    addressCheckButton.disabled = false;
    addressCheckButton.removeAttribute("aria-busy");
  }
}

if (addressInput && addressCheckButton && addressStatus) {
  addressCheckButton.addEventListener("click", checkAddress);
  addressInput.addEventListener("input", () => {
    verifiedAddress = null;
    addressStatus.textContent = "";
    delete addressStatus.dataset.state;
  });
}

if (contactForm && formStatus && addressInput) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    if (addressCheckInProgress) {
      formStatus.textContent = "Die Adressprüfung läuft noch. Bitte warte auf das Ergebnis und klicke dann erneut.";
      return;
    }

    const values = new FormData(contactForm);
    const address = String(values.get("address") || "").trim();
    if (!verifiedAddress || verifiedAddress.value !== address) {
      const isVerified = await checkAddress();
      if (!isVerified) {
        formStatus.textContent = "Die E-Mail wurde noch nicht vorbereitet. Bitte korrigiere die Adresse und lasse sie erfolgreich abgleichen.";
        addressInput.focus();
        return;
      }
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
