TRIPLINE 0.8.1 - EXPERIMENTELLE TESTVERSION

SPA-Umleitungsadresse in Microsoft Entra hinzufuegen:
https://ptrckbchm.github.io/tripline/v081/
Dateien index.html, app.js, style.css in GitHub-Ordner v081 laden.
Dann https://ptrckbchm.github.io/tripline/v081/ aufrufen.

ERSTES GERAET:
Neuen Test-Tresor anlegen. Testnotiz speichern. Unter Cloud bei Microsoft
anmelden; nach Redirect Tresor erneut entsperren. Cloud-Status pruefen,
dann verschluesselt hochladen.

ZWEITES GERAET (nur wenn dort noch KEIN lokaler v081-Tresor existiert):
Auf der Sperrseite 'Microsoft-Anmeldung fuer neues Geraet' waehlen.
Nach Rueckleitung Testpasswort des ERSTEN Geraets eingeben und
'Cloud-Tresor erstmalig uebernehmen' waehlen.

NICHT mit v080-Daten kompatibel. v080 bleibt unveraendert.
Cloud-Datei: Apps/Tripline/tripline-v081-test.json

WARNUNG: Nur Testdaten! Nicht sicherheitsgeprueft.
Der Cloud-Upload verwendet bedingte HTTP-Header; deren Durchsetzung durch
Microsoft Graph ist noch nicht empirisch verifiziert. Ein erneutes
Statuspruefen ersetzt keine atomare Konfliktkontrolle.
Bei lokalem Tresor auf dem zweiten Geraet wird Import absichtlich verweigert.
Kein automatisches Zusammenfuehren, keine Dateianhaenge, Karte Platzhalter.
Schutz gegen kompromittiertes GitHub, XSS und Passwortangriffe nicht auditiert.
