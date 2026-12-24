Tripline 0.8.2 - einmaliger Diagnose- und Wiederherstellungstest

1. In Entra als SPA-Redirect hinzufuegen:
https://ptrckbchm.github.io/tripline/v082/
2. Dateien index.html, app.js, style.css in GitHub-Ordner v082 laden.
3. Auf demselben Laptop und im selben Browser wie v081 oeffnen.
4. Mit Microsoft anmelden; danach lokalen Tresor mit v081-Testpasswort pruefen.
5. Cloud-Datei vergleichen. Nur wenn du sicher bist, dass keine ungesicherten
   Laptop-Aenderungen existieren: Cloud-Version sicher uebernehmen.
6. Die App startet vor dem Ersetzen einen verschluesselten Backup-Download.
   Bitte Dateidownload kontrollieren, erst danach bestaetigen.
7. In v081 die Notiz kontrollieren.

ACHTUNG: v082 ist eine separate Reparatur-/Diagnoseoberflaeche, keine komplette
Neufassung des Reiseplaners. Sie laedt NICHTS in OneDrive hoch.
Sie verwendet die bestehende lokale v081-Datei und die bestehende Cloud-Datei.
Der dirty-Marker wird nicht ignoriert: die Uebernahme erfolgt ausschliesslich
nach Benutzerbestaetigung, Backup und Versionspruefung. Unterschiedliche
Datenstaende koennen trotzdem legitime lokale Aenderungen enthalten.
Nur Testdaten. Kein Sicherheitsaudit. Keine Produktionsfreigabe.
