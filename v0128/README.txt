Tripline 0.12.8 - Entwicklungs-/Review-Kandidat, NICHT fuer echte vertrauliche Reiseunterlagen freigegeben.

Basis: feature/v0127. Weder main, feature/v0127 noch Version 0.12.6 werden veraendert.

Dateien: Dokumente, Bestaetigungen, Tagesnotizbilder und Tagebuchfotos werden pro Datei mit einem zufaelligen AES-GCM-256-Schluessel verschluesselt. Schluessel werden mit dem vorhandenen Tresorschluessel verpackt; der Vault-Container und das OneDrive-Snapshotformat bleiben tripline098. Der Browser liest Uploads fragmentweise (5 MiB verschluesselte Fragmente) und nutzt Microsoft-Graph-Upload-Sitzungen. Fortschritt wird angezeigt; Sitzungen koennen bis zum Ablauf mit derselben Datei fortgesetzt werden. Abgelaufene Sitzungen koennen verworfen und neu begonnen werden.

Es gibt keine app-eigene Maximaldateigroesse. Die tatsaechliche Kapazitaet wird weiterhin durch Microsoft-Graph/OneDrive-/SharePoint-Dienst- und Kontingentgrenzen, Drosselung, Netzwerk, Browser, verfuegbaren Speicher und Geraet begrenzt. Es wird keine unbegrenzte Kapazitaet zugesichert. Upload-Sitzungs-URLs und Dateischluessel liegen ausschliesslich im verschluesselten lokalen Vault/Snapshot. Ein Vault-Backup enthaelt keine Datei-Ciphertexte.

Online heruntergeladene Dateien werden, wenn IndexedDB und der Browser-Speicherplatz es erlauben, als verschluesselte Ciphertexte lokal zwischengespeichert. Dateien ohne Cache benoetigen Internet. Browser koennen Offline-Caches jederzeit entfernen. Loeschen entfernt das OneDrive-Objekt und den Dateischluessel aus dem aktuellen Vault; OneDrive-Papierkorb, Replikate und aeltere Backups koennen die Ciphertexte/Schluessel noch enthalten. Das ist keine globale sichere Vernichtung.

Migration: alte eingebettete Dokumente/Fotos bleiben erhalten, bis sie einzeln erfolgreich hochgeladen wurden. Erst danach wird die lokale Base64-Kopie entfernt. Nach einem Fehlversuch bleibt die Quelldatei erhalten. Bei der Wiederherstellung wird der vorhandene Tresor nicht ohne Bestaetigung ersetzt.

Tagebuch: Rich-Text, Einzel- und Zeitraum-Eintraege, Orte/Laender, Timeline-Verknuepfung, mehrere verschluesselte Bilder, Galerie, Teilen/HTML-Export und Snapshot-Synchronisierung. Bilder im HTML-Export werden als separate Downloads ausgewiesen, nicht in das HTML eingebettet.

Erkennung: Screenshot-/Bild-OCR benoetigt Tesseract vom CDN und ausdrueckliche Zustimmung. PDF-Text wird mit PDF.js verarbeitet; maximal acht Seiten werden fuer die Buchungserkennung eingelesen. Grosse/komplexe Bilder und PDFs koennen wegen Browser-RAM, CPU, CDN-Verfuegbarkeit oder PDF-Struktur scheitern; es gibt dafuer keine garantierte Groessengrenze oder Erfolgszusage.

Karte: externe Leaflet-/OpenStreetMap-/Nominatim-Dienste werden nur nach Bestaetigung genutzt. Ortsnamen werden an Nominatim gesendet. Verbindungslinien sind schematisch, nicht routenfaehig. Reisekasse trennt Waehrungen und rechnet den 50/50-Ausgleich nach erfasstem Zahler.

Bekannte/nicht vollstaendig verifizierte Punkte: Live-Upload/Resume/Download/Loeschen, Drosselung und Konflikte muessen gegen ein autorisiertes Microsoft-Testkonto durchgefuehrt werden; die automatisierten Tests verwenden simulierte Upload-Transporte. Passkey-Registrierung/Face ID muss auf dem Zielgeraet und unter HTTPS getestet werden. Externe Dienste und bestehende Verschluesselung sind nicht extern auditiert. Offline-Dateien haengen von lokalem Ciphertext-Cache und verfuegbarem Browser-Speicher ab. Gleichzeitige OneDrive-Snapshot-Uploads haben weiterhin keine serverseitig atomare Konfliktverriegelung.

Automatische GitHub-Actions-Checks laufen bei Pushes auf `feature/v0128`, bei
Pull Requests gegen `feature/v0127` und manuell. Geprueft werden:

- Vorhandensein der separaten Web-App unter `/v0128/` und der Pages-Dateien
- Identitaet von `v0128/` und `source-export/v0128/`
- JavaScript-Syntax von `app.js`, `core.js` und `features.js` in beiden Baeumen
- Funktionstests fuer Migration, verschluesselte Dateiabschnitte/Upload-Fortsetzung,
  Tagebuch, Face-ID-Oberflaeche, Backup, Offline-Dateien und Tagesverschiebungen

Lokales Ergebnis: Syntaxpruefung erfolgreich fuer alle sechs JavaScript-Dateien;
Funktionstests erfolgreich mit 14/14 in `v0128/` und 14/14 in
`source-export/v0128/`; beide Verzeichnisbaeume sind identisch. Der Status des
GitHub-Actions-Laufs ist im Pull-Request unter Checks dokumentiert.

Microsoft Entra SPA-Redirect fuer Deployment: https://ptrckbchm.github.io/tripline/v0128/

Sicherheitspruefung: Kein dedizierter Secret-Scanner wurde installiert oder ausgefuehrt. Ein lokaler maskierter Pattern-Check fand keine Treffer; er ersetzt keinen etablierten Scanner oder ein vollstaendiges Sicherheitsaudit. Diese Pruefung bleibt offen.

Vor Einsatz: verschluesseltes Backup erstellen, Offline-Neustart und Cache-Entfernung testen, Altdatei-Migration, grosse Datei, unterbrochene Upload-Sitzung, Wiederherstellung, Face ID, OCR/PDF und Synchronisierung auf Zielgeraeten pruefen. Keine echten vertraulichen Belege fuer OCR- oder Kartentests verwenden.
