# A & H Reinigungsservice – Website verwalten

## Dateien

- `index.html`: Texte, Abschnitte, Navigation und Bildpfade
- `impressum.html`: Impressum
- `datenschutz.html`: ausführliche Datenschutzhinweise
- `styles.css`: Farben, Abstände, Schriftgrößen und Smartphone-Layout
- `script.js`: Mobilmenü, Jahreszahl und E-Mail-Anfrageformular
- `assets/favicon.svg`: kleines Symbol im Browser-Tab
- `assets/clean-room.svg`: eigens erstellte Zimmerillustration im Bereich „Über uns“
- `assets/flyer.jpg`: dein Flyer, eingebunden im Bereich „Über uns“

## Website lokal starten

1. Den Ordner `a-h-reinigungsservice` auf den Computer herunterladen oder kopieren.
2. `index.html` doppelt anklicken. Die Website öffnet sich im Browser.
3. Für die spätere Veröffentlichung den ganzen Ordner unverändert hochladen.

Zum Testen mit einem lokalen Webserver kann im Terminal im Website-Ordner `python3 -m http.server 8000` gestartet und danach `http://localhost:8000` geöffnet werden. Beenden mit `Strg+C`.

## Texte ändern

`index.html` mit einem Texteditor öffnen, zum Beispiel Visual Studio Code oder dem Editor des Betriebssystems. Gewünschten Text suchen und ersetzen. HTML-Tags wie `<h1>`, `<p>` oder `<a>` stehen lassen, damit Aufbau und Darstellung erhalten bleiben.

Firmenname, E-Mail, Einsatzgebiet und Leistungsbeschreibungen sind direkt im HTML zu finden. Nach jeder Änderung speichern und die Seite im Browser neu laden.

## Bilder ändern und den Flyer verwenden

Die fünf Leistungsfotos sind aktuell als Bildadressen in `index.html` hinterlegt. Die Website verwendet Systemschriften des Geräts; Google Fonts wird nicht geladen. Jede Leistung hat ein `<img>`-Element mit `src` (Bildadresse) und `alt` (Bildbeschreibung). Für eigene Bilder:

1. Einen Ordner `assets` neben `index.html` anlegen oder verwenden.
2. Bilddatei, zum Beispiel `treppenhaus.webp`, dort ablegen.
3. In `index.html` den passenden Bildpfad auf `assets/treppenhaus.webp` setzen und den `alt`-Text passend beschreiben.

Du kannst deine eigenen Fotos hier hochladen. Für die fünf Leistungen sind je ein Bild für Treppenhaus, Praxis, Ferienwohnung, Büro und Haushalt am hilfreichsten. Am besten eignen sich helle, scharfe Bilder im Querformat, die du selbst aufgenommen hast oder für die du Nutzungsrechte hast.

Den Flyer können Sie zum Beispiel als `assets/flyer.jpg` ablegen und in einem Bild-Element in `index.html` einbinden. Für schnelle Ladezeiten sind komprimierte WebP-Bilder empfehlenswert. Die Leistungsbilder kommen derzeit von Unsplash; beim Anzeigen werden Bildanfragen an diesen Anbieter gestellt. Eigene, lokal gespeicherte Bilder vermeiden diese Drittanbieter-Anfragen.

## Neue Dienstleistung ergänzen

1. In `index.html` im Bereich `id="leistungen"` einen bestehenden `<article class="service-card">`-Block kopieren.
2. Nummer, Bildpfad, Bildbeschreibung, Überschrift und Kurztext anpassen.
3. Den passenden Eintrag im Auswahlfeld des Anfrageformulars (`<select id="service">`) ergänzen.
4. Speichern und prüfen, ob Karte und Auswahl am Smartphone und Computer gut aussehen.

Das Layout der Karten entsteht automatisch aus dem CSS-Raster in `styles.css`.

## Anfrageformular

Das Formular speichert keine Angaben auf der Website. Es verlangt Straße, Ort und fünfstellige PLZ; Kommas und Hausnummern sind nicht nötig. Sobald die Adresse vollständig ist und die Eingabe kurz pausiert oder das Feld verlassen wird, gleicht die Website zuerst PLZ und Ort, danach die Straße (und, falls angegeben, die Hausnummer) mit Photon (Kartensuche auf Basis von OpenStreetMap-Daten) ab. Beim Absenden startet eine noch nicht abgeschlossene Prüfung ebenfalls. Die Angaben werden dafür an Photon übermittelt. Das ist eine Kartenabfrage, keine KI und keine amtliche Bestätigung; der Dienst kann eine Adresse übersehen oder falsch zuordnen. Liegt ein Treffer außerhalb Schleswig-Holsteins, wird ein Hinweis angezeigt; die Anfrage kann trotzdem fortgesetzt werden. Ohne passenden Treffer oder wenn der Dienst nicht erreichbar ist, öffnet sich die Anfrage-E-Mail nicht. Für automatischen Versand oder Speicherung wäre ein eigener Formular-/Serverdienst erforderlich; dieser Entwurf bindet keinen solchen Dienst ein.

## Kostenlos veröffentlichen

1. Bei GitHub ein kostenloses Konto erstellen und ein öffentliches Repository für die Website anlegen (GitHub Pages ist im kostenlosen Tarif für öffentliche Repositories verfügbar).
2. Alle Dateien aus diesem Ordner (einschließlich `assets`) hochladen.
3. Im Repository unter **Settings → Pages** die Veröffentlichung vom Hauptbranch und dem Ordner `/ (root)` aktivieren.
4. Die angezeigte `github.io`-Adresse aufrufen. Änderungen werden nach erneutem Hochladen veröffentlicht.

Alternativ können Sie einen anderen kostenlosen statischen Hosting-Anbieter verwenden. Vor der Veröffentlichung Impressum und Datenschutzerklärung vervollständigen und die Hosting- sowie Bildnutzung berücksichtigen.

## Eigene .de-Domain verbinden

Eine `.de`-Domain ist in der Regel kostenpflichtig, auch wenn die Website selbst kostenlos gehostet wird. Domain bei einem Registrar registrieren und im Hosting-Dienst unter **Custom domain / Eigene Domain** eintragen. Danach die dort angezeigten DNS-Einträge (meist `A`/`AAAA` oder `CNAME`) beim Registrar setzen. DNS-Änderungen können eine Weile benötigen. HTTPS nach erfolgreicher Verbindung aktivieren.

## Rechtliches vor dem Start

Die Seiten `impressum.html` und `datenschutz.html` enthalten die aktuell bekannten Angaben und Abläufe. Die Privatanschrift im Impressum ist öffentlich sichtbar. Einfach erklärt: Das **Impressum** sagt, wer das Unternehmen betreibt und unter welcher ladungsfähigen Adresse es erreichbar ist. Die **Datenschutzhinweise** erklären, welche Daten die Website verarbeitet und an wen sie übermittelt. Aktualisieren Sie diese Seiten, wenn Anbieter oder Abläufe geändert werden.

- **Impressum:** die beantragte USt-IdNr. erst nach Erteilung ergänzen, falls sie anzugeben ist.
- **Datenschutz:** GitHub Pages, Gmail, Unsplash und Photon sowie die tatsächliche Weitergabe und Löschpraxis berücksichtigen.

Die Rechtstexte sind keine Rechtsberatung und sollten bei Bedarf fachkundig geprüft werden. Photon- und Unsplash-Bedingungen sowie eine mögliche Verarbeitung außerhalb des EWR sollten vor gewerblicher Nutzung überprüft werden.
