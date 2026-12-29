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

function setAddressStatus(state, message) {
  addressStatus.dataset.state = state;
  addressInput.dataset.checkState = state;
  addressStatus.textContent = message;
}

function clearAddressStatus() {
  addressInput.removeAttribute("data-check-state");
  addressStatus.textContent = "";
  delete addressStatus.dataset.state;
}

function parseAddress(address) {
  const trimmed = address.trim().replace(/\s+/g, " ");
  const postcodes = [...trimmed.matchAll(/\b(\d{5})\b/g)];
  if (postcodes.length !== 1) return null;

  const postcode = postcodes[0][1];
  const withoutPostcode = trimmed.replace(postcodes[0][0], " ").trim();
  let streetAndNumber = "";
  let locality = "";
  const commaParts = withoutPostcode.split(",").map((part) => part.trim()).filter(Boolean);
  if (commaParts.length >= 2) {
    streetAndNumber = commaParts[0];
    locality = commaParts.slice(1).join(" ");
  } else {
    const tokens = withoutPostcode.replace(/[,.]+/g, " ").split(/\s+/).filter(Boolean);
    const numberIndex = tokens.findIndex((token) => /^\d+[a-z]?(?:[-/]\d+[a-z]?)?$/i.test(token));
    if (numberIndex >= 0) {
      streetAndNumber = tokens.slice(0, numberIndex + 1).join(" ");
      locality = tokens.slice(numberIndex + 1).join(" ");
    } else {
      const streetType = /(?:straße|strasse|str\.?|weg|platz|allee|ring|gasse|damm|chaussee|stieg|ufer|markt|kamp|steig|graben|kai|wall|pfad)$/i;
      const streetEndIndex = tokens.findIndex((token, index) => streetType.test(tokens.slice(0, index + 1).join(" ")));
      if (streetEndIndex >= 0) {
        streetAndNumber = tokens.slice(0, streetEndIndex + 1).join(" ");
        locality = tokens.slice(streetEndIndex + 1).join(" ");
      }
    }
  }

  streetAndNumber = streetAndNumber.replace(/[,.]+$/g, "").trim();
  locality = locality.replace(/^[,.]+|[,.]+$/g, "").trim();
  if (!streetAndNumber || !locality) return null;

  const tokens = streetAndNumber.split(/\s+/);
  const lastToken = tokens[tokens.length - 1];
  const hasHouseNumber = /^\d+[a-z]?(?:[-/]\d+[a-z]?)?$/i.test(lastToken);
  const street = hasHouseNumber ? tokens.slice(0, -1).join(" ") : streetAndNumber;
  const houseNumber = hasHouseNumber ? lastToken.replace(/\s+/g, "").toLocaleLowerCase("de") : null;
  if (!street) return null;

  return [{
    street,
    houseNumber,
    postcode,
    locality,
  }];
}

function getIncompleteAddressMessage(address) {
  const trimmed = address.trim();
  if (!/\b\d{5}\b/.test(trimmed)) {
    return "Es fehlt noch die Postleitzahl (fünfstellig).";
  }

  const withoutPostcode = trimmed.replace(/\b\d{5}\b/g, " ").trim();
  const commaParts = withoutPostcode.split(",").map((part) => part.trim()).filter(Boolean);
  if (commaParts.length >= 2) {
    if (!commaParts[0]) return "Es fehlt noch die Straße.";
    if (!commaParts.slice(1).join(" ").trim()) return "Es fehlt noch der Ort.";
    return "Bitte prüfe Straße, Ort und Postleitzahl noch einmal.";
  }

  const tokens = withoutPostcode.replace(/[,.]+/g, " ").split(/\s+/).filter(Boolean);
  const numberIndex = tokens.findIndex((token) => /^\d+[a-z]?(?:[-/]\d+[a-z]?)?$/i.test(token));
  if (numberIndex >= 0) {
    if (numberIndex === 0) return "Es fehlt noch die Straße.";
    if (numberIndex === tokens.length - 1) return "Es fehlt noch der Ort.";
    return "Bitte prüfe Straße und Ort noch einmal.";
  }

  const streetType = /(?:straße|strasse|str\.?|weg|platz|allee|ring|gasse|damm|chaussee|stieg|ufer|markt|kamp|steig|graben|kai|wall|pfad)$/i;
  const streetEndIndex = tokens.findIndex((token, index) => streetType.test(tokens.slice(0, index + 1).join(" ")));
  if (streetEndIndex < 0) return "Es fehlt noch die Straße.";
  if (streetEndIndex === tokens.length - 1) return "Es fehlt noch der Ort.";
  return "Bitte prüfe Straße, Ort und Postleitzahl noch einmal.";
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
    setAddressStatus("incomplete", getIncompleteAddressMessage(address));
    addressInput.focus();
    return false;
  }

  const postcode = parsedCandidates[0].postcode;
  const localities = [...new Set(parsedCandidates.map((candidate) => candidate.locality))];
  addressCheckInProgress = true;
  setAddressStatus("checking", "Schritt 1 von 2: Ort und PLZ werden geprüft …");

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
      setAddressStatus("error", "Die Adresse hat sich geändert. Wir prüfen die neue Eingabe gleich noch einmal.");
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
      setAddressStatus("error", "Ort und PLZ konnten wir noch nicht gemeinsam finden. Bitte überprüfe deine Adresse.");
      return false;
    }

    setAddressStatus("checking", "Schritt 2 von 2: Straße und Hausnummer werden geprüft …");
    const fullAddressData = await fetchPhoton(address);
    const addressFeatures = Array.isArray(fullAddressData.features) ? fullAddressData.features : [];

    if (addressInput.value.trim() !== address) {
      verifiedAddress = null;
      setAddressStatus("error", "Die Adresse hat sich geändert. Wir prüfen die neue Eingabe gleich noch einmal.");
      return false;
    }

    const matchingFeature = addressFeatures.find((feature) => {
      const properties = feature.properties || {};
      const country = String(properties.countrycode || "").toLocaleLowerCase("de");
      const resultPostcode = String(properties.postcode || "").replace(/\s/g, "");
      const resultLocalities = getLocalityNames(properties);
      return country === "de"
        && normalizeAddressPart(properties.street) !== ""
        && parsedCandidates.some((candidate) => (
          normalizeAddressPart(properties.street) === normalizeAddressPart(candidate.street)
          && (!candidate.houseNumber
            || normalizeAddressPart(properties.housenumber) === normalizeAddressPart(candidate.houseNumber))
          && resultPostcode === candidate.postcode
          && resultLocalities.includes(normalizeAddressPart(candidate.locality))
        ));
    });

    if (!matchingFeature) {
      verifiedAddress = null;
      setAddressStatus("error", "Ort und PLZ stimmen. Straße oder Hausnummer konnten wir nicht finden – bitte überprüfe die Schreibweise.");
      return false;
    }

    const state = String(matchingFeature.properties.state || locationFeature.properties.state || "").toLocaleLowerCase("de");
    if (!state) {
      verifiedAddress = null;
      setAddressStatus("unverified", "Adresse gefunden, aber das Bundesland ist nicht eindeutig. Bitte versuche es noch einmal.");
      return false;
    }
    const isInSchleswigHolstein = state.includes("schleswig-holstein");
    verifiedAddress = { value: address, isInSchleswigHolstein };
    setAddressStatus(
      isInSchleswigHolstein ? "success" : "outside",
      isInSchleswigHolstein
        ? "Deine Adresse ist richtig – wir haben sie in Schleswig-Holstein gefunden."
        : "Adresse gefunden, aber außerhalb Schleswig-Holsteins. Du kannst deine Anfrage trotzdem senden.",
    );
    return true;
  } catch (error) {
    verifiedAddress = null;
    setAddressStatus(
      "error",
      error.name === "AbortError"
        ? "Die Prüfung dauert zu lange. Bitte überprüfe deine Adresse und versuche es erneut."
        : "Der Adressdienst ist gerade nicht erreichbar. Bitte versuche es später erneut.",
    );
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
  const address = addressInput.value.trim();
  if (!address) return;
  addressCheckTimer = window.setTimeout(() => {
    if (!parseAddress(address)) {
      verifiedAddress = null;
      setAddressStatus("incomplete", getIncompleteAddressMessage(address));
      return;
    }
    if (!verifiedAddress || verifiedAddress.value !== address) checkAddress();
  }, delay);
}

if (addressInput && addressStatus) {
  addressInput.addEventListener("input", () => {
    verifiedAddress = null;
    clearAddressStatus();
    scheduleAddressCheck();
    if (parseAddress(addressInput.value)) {
      setAddressStatus("waiting", "Wir prüfen die Adresse automatisch, sobald du fertig bist.");
    } else if (addressInput.value.trim()) {
      setAddressStatus("incomplete", getIncompleteAddressMessage(addressInput.value));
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
