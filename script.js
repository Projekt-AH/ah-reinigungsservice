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
const addressStatus = document.querySelector("#address-status");
let verifiedAddress = null;
let addressCheckInProgress = false;
let addressCheckPromise = null;
let addressCheckTimer = null;

function parseAddress(address) {
  const trimmed = address.trim().replace(/\s+/g, " ");
  const postcodes = [...trimmed.matchAll(/\b(\d{5})\b/g)];
  if (postcodes.length !== 1) return null;

  const postcode = postcodes[0][1];
  const withoutPostcode = trimmed.replace(postcodes[0][0], " ").replace(/[,.]+/g, " ");
  const tokens = withoutPostcode.split(/\s+/).filter(Boolean);
  const candidates = [];

  tokens.forEach((token, index) => {
    if (!/^\d+[a-z]?(?:[-/]\d+[a-z]?)?$/i.test(token)) return;
    const street = tokens.slice(0, index).join(" ");
    const locality = tokens.slice(index + 1).join(" ");
    if (!street || !locality) return;
    candidates.push({
      street,
      houseNumber: token.replace(/\s+/g, "").toLocaleLowerCase("de"),
      postcode,
      locality,
    });
  });

  return candidates.length ? candidates : null;
}

function normalizeAddressPart(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .toLocaleLowerCase("de")
    .replace(/[^a-z0-9]/g, "");
}

function getLocalityNames(properties) {
  return [properties.city, properties.town, properties.village, properties.municipality]
    .filter(Boolean)
    .map(normalizeAddressPart);
}

async function performAddressCheck() {
  const address = addressInput.value.trim();
  const parsedCandidates = parseAddress(address);
  if (!parsedCandidates) {
    verifiedAddress = null;
    addressStatus.dataset.state = "error";
    addressStatus.textContent = "Schreib bitte Straße, Hausnummer, Ort und fünfstellige PLZ dazu, zum Beispiel „Maxstraße 14 Maxstadt 12345“.";
    addressInput.focus();
    return false;
  }

  const postcode = parsedCandidates[0].postcode;
  const localities = [...new Set(parsedCandidates.map((candidate) => candidate.locality))];
  addressCheckInProgress = true;
  addressStatus.dataset.state = "checking";
  addressStatus.textContent = "Schritt 1 von 2: Ort und Postleitzahl werden geprüft …";

  try {
    const fetchPhoton = async (query) => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10000);
      try {
        const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=10&lang=de`;
        const response = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Photon antwortete mit HTTP ${response.status}.`);
        return await response.json();
      } finally {
        window.clearTimeout(timeout);
      }
    };

    const locationFeatures = [];
    for (const locality of localities) {
      const locationData = await fetchPhoton(`${locality} ${postcode}`);
      const features = Array.isArray(locationData.features) ? locationData.features : [];
      locationFeatures.push(...features);
    }

    if (addressInput.value.trim() !== address) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Die Adresse wurde während der Prüfung geändert. Bitte starte die Prüfung für die neue Eingabe erneut.";
      return false;
    }

    const locationFeature = locationFeatures.find((feature) => {
      const properties = feature.properties || {};
      const country = String(properties.countrycode || "").toLocaleLowerCase("de");
      const resultPostcode = String(properties.postcode || "").replace(/\s/g, "");
      const resultLocalities = getLocalityNames(properties);
      return country === "de"
        && resultPostcode === postcode
        && localities.some((locality) => resultLocalities.includes(normalizeAddressPart(locality)));
    });

    if (!locationFeature) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Ort und Postleitzahl konnten wir noch nicht gemeinsam finden. Bitte prüfe die PLZ und den Ortsnamen.";
      return false;
    }

    addressStatus.textContent = "Schritt 2 von 2: Straße und Hausnummer werden abgeglichen …";
    const fullAddressData = await fetchPhoton(address);
    const addressFeatures = Array.isArray(fullAddressData.features) ? fullAddressData.features : [];

    if (addressInput.value.trim() !== address) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Die Adresse wurde während der Prüfung geändert. Bitte starte die Prüfung für die neue Eingabe erneut.";
      return false;
    }

    const matchingFeature = addressFeatures.find((feature) => {
      const properties = feature.properties || {};
      const country = String(properties.countrycode || "").toLocaleLowerCase("de");
      const resultPostcode = String(properties.postcode || "").replace(/\s/g, "");
      const resultLocalities = getLocalityNames(properties);
      return country === "de"
        && normalizeAddressPart(properties.street) !== ""
        && normalizeAddressPart(properties.housenumber) !== ""
        && parsedCandidates.some((candidate) => (
          normalizeAddressPart(properties.street) === normalizeAddressPart(candidate.street)
          && normalizeAddressPart(properties.housenumber) === normalizeAddressPart(candidate.houseNumber)
          && resultPostcode === candidate.postcode
          && resultLocalities.includes(normalizeAddressPart(candidate.locality))
        ));
    });

    if (!matchingFeature) {
      verifiedAddress = null;
      addressStatus.dataset.state = "error";
      addressStatus.textContent = "Ort und PLZ passen. Straße und Hausnummer konnten wir noch nicht eindeutig finden – bitte prüfe die Schreibweise.";
      return false;
    }

    const state = String(matchingFeature.properties.state || locationFeature.properties.state || "").toLocaleLowerCase("de");
    if (!state) {
      verifiedAddress = null;
      addressStatus.dataset.state = "unverified";
      addressStatus.textContent = "Adresse gefunden, aber das Bundesland war nicht eindeutig. Bitte versuche es noch einmal.";
      return false;
    }
    const isInSchleswigHolstein = state.includes("schleswig-holstein");
    verifiedAddress = { value: address, isInSchleswigHolstein };
    addressStatus.dataset.state = isInSchleswigHolstein ? "success" : "outside";
    addressStatus.textContent = isInSchleswigHolstein
      ? "Danke! Wir haben Ort, PLZ, Straße und Hausnummer in Schleswig-Holstein gefunden."
      : "Adresse gefunden. Der Ort liegt laut Kartendienst außerhalb Schleswig-Holsteins; dein Anliegen kannst du trotzdem senden.";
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
    if (addressInput.value.trim() !== address) scheduleAddressCheck(250);
  }
}

function checkAddress() {
  if (addressCheckPromise) return addressCheckPromise;
  addressCheckPromise = performAddressCheck().finally(() => {
    addressCheckPromise = null;
  });
  return addressCheckPromise;
}

function scheduleAddressCheck(delay = 900) {
  window.clearTimeout(addressCheckTimer);
  if (!parseAddress(addressInput.value)) return;
  addressCheckTimer = window.setTimeout(() => {
    const address = addressInput.value.trim();
    if (!verifiedAddress || verifiedAddress.value !== address) checkAddress();
  }, delay);
}

if (addressInput && addressStatus) {
  addressInput.addEventListener("input", () => {
    verifiedAddress = null;
    addressStatus.textContent = "";
    delete addressStatus.dataset.state;
    scheduleAddressCheck();
    if (parseAddress(addressInput.value)) {
      addressStatus.dataset.state = "waiting";
      addressStatus.textContent = "Wir prüfen die Adresse automatisch, sobald du fertig bist.";
    }
  });
  addressInput.addEventListener("blur", () => scheduleAddressCheck(0));
}

if (contactForm && formStatus && addressInput) {
  contactForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const values = new FormData(contactForm);
    const address = String(values.get("address") || "").trim();
    if (!verifiedAddress || verifiedAddress.value !== address) {
      window.clearTimeout(addressCheckTimer);
      formStatus.textContent = addressCheckInProgress
        ? "Die Adressprüfung läuft noch – einen kleinen Moment bitte."
        : "Wir prüfen die Adresse noch kurz …";
      const isVerified = await checkAddress();
      if (!isVerified) {
        formStatus.textContent = "Die E-Mail ist noch nicht vorbereitet. Bitte prüfe die Rückmeldung bei der Adresseingabe.";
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
