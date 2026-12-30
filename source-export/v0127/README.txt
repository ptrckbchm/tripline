Tripline 0.12.7 - Funktions-/Stabilitaets-Testkandidat, NICHT fuer echte vertrauliche Reiseunterlagen freigegeben.

Basis: source-export/v0126; 0.12.6 bleibt unveraendert. Tresorformat, lokaler Speicherplatz, Verschluesselung und Cloud-Snapshotformat bleiben kompatibel.
Aenderungen: scrollbare Aktivitaets-/Notizeditoren, gleich hohe Tageskacheln mit ausklappbarem Text, Tagesverschiebung per Drag-and-drop oder Datumsauswahl, Bilder in Tagesnotizen, erweiterte verschluesselte Dokumentanhaenge, gemeinsamer Reiter Sicherheit & Cloud, interaktive OSM-Karte mit Orten/Verbindungen und Zahlerzuordnung mit 50/50-Ausgleich.
Fokustests: `node --test v0127/tests/v0127.test.js`

Dokumente: maximal 1 MB pro Datei und 1,2 MB insgesamt im Tresor; Dateien bleiben in der bestehenden verschluesselten Tresorstruktur. Browser-Speicherquoten variieren. Bilder in Tagesnotizen werden lokal verkleinert.
Karte: erst nach ausdruecklichem Klick werden Leaflet-CDN, OpenStreetMap-Kacheln und Nominatim-Ortssuche genutzt. Orte werden an diese Dienste uebertragen; Routenkanten verbinden gefundene Orte schematisch und sind keine navigationsfaehige Wegbeschreibung.

Bekannte Restrisiken: keine serverseitig atomare Konfliktabsicherung bei parallelen Uploads; externe Karten-/CDN-Dienste und OCR/CDN-Skripte nicht extern auditiert; Face ID, OCR, PDF und Offline-Neustart dieser Version muessen praktisch getestet werden. Die bestehende Verschluesselung wurde nicht extern auditiert.

Einrichtung: Microsoft Entra SPA-Redirect https://ptrckbchm.github.io/tripline/v0127/ ergaenzen.
Vor Einsatz: verschluesseltes Backup jeder lokalen Datenbasis anfertigen. 0.12.6 und weitere Versionen unveraendert lassen. Teste Offline-Neustart, Face ID, Backup/Wiederherstellung, groessere Dateien, Kartenfreigabe, Tagesverschiebung und Synchronisierung auf allen Geraeten. Keine gleichzeitigen Bearbeitungen.

Echte Tickets/Hotelbestaetigungen ausserhalb der App lokal in der iPhone Dateien-App sichern. Keine vertraulichen Daten fuer OCR- oder Karten-Tests verwenden.
