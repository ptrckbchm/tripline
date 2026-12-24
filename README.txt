TRIPLINE 0.8.0 - TECHNISCHE TESTVERSION

1. In Entra fuer die bestehende SPA-Registrierung die Redirect-URI hinzufuegen:
   https://ptrckbchm.github.io/tripline/v080/
2. Diese Dateien nach GitHub in den Ordner v080 laden:
   index.html, app.js, style.css
3. https://ptrckbchm.github.io/tripline/v080/ oeffnen.
4. Testpasswort (nicht dein echtes Passwort) und kuenstliche Testdaten verwenden.
5. In Cloud mit separatem Tripline-Microsoft-Konto anmelden. Nach Rueckleitung
   Tresor erneut entsperren. Cloud-Status pruefen, dann ggf. hochladen.

GRENZEN / NICHT PRODUKTIV:
- Neue Testdaten, kein Import von 0.7.1. Routenkarte nur Platzhalter.
- Unterlagen und Kosten als Textfelder, keine Datei-Anhaenge.
- Geraeteuebergreifende Entschluesselung noch NICHT freigegeben:
  Bei abweichendem lokalem Salz wird Import absichtlich verweigert.
- Microsoft-Anmeldung verliert lokalen Tresorschluessel beim Redirect.
- Einfache ETag-Konfliktpruefung ist noch kein robustes Sync-Protokoll.
- Kein Sicherheits-Audit, keine Freigabe fuer persoenliche Daten.
- Keine Zusage, dass Microsoft Graph If-Match fuer diesen PUT-Endpunkt akzeptiert.
- Zugangstoken nur im RAM, aber Browser-JavaScript und GitHub-Deployment
  bleiben relevante Angriffsflaechen.
