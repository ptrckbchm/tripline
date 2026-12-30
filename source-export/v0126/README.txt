Tripline 0.12.6 - Sicherheits-/Stabilitaets-Testkandidat, NICHT fuer echte vertrauliche Reiseunterlagen freigegeben.

Basis: vom Nutzer bereitgestellte Version 0.12.5 (nicht auf dem iPhone getestet).
Aenderungen: serialisierte lokale AES-GCM-Speicherung; Ruecknahme fehlgeschlagener lokaler Bearbeitungen; grundlegende Tresor-Strukturpruefung; lokale Datenruecknahme bei fehlgeschlagenem Cloud-Import; Stop der Autosynchronisierung beim Microsoft-Trennen; Online-/Offline-Hinweis; Zustimmung vor Laden externer OCR-Skripte.

Bekannte Restrisiken: keine serverseitig atomare Konfliktabsicherung bei parallelen Uploads; externe OCR/CDN-Skripte nicht auditiert und nicht offline paketiert; iPhone Face ID, OCR, PDF und Offline-Neustart dieser Version noch nicht praktisch getestet. Die bestehende Verschluesselung wurde nicht extern auditiert.

Einrichtung: Datei v0126.zip direkt nach GitHub packages hochladen; GitHub Actions entpackt in v0126. Microsoft Entra SPA-Redirect https://ptrckbchm.github.io/tripline/v0126/ ergaenzen.

Vor Einsatz: verschluesseltes Backup jeder lokalen Datenbasis anfertigen. 0.12.1 und weitere bewiesene Versionen unveraendert lassen. Teste Offline-Neustart, Face ID, Backup und Wiederherstellung, Buchung speichern, Synchronisierung auf allen drei Geraeten. Keine gleichzeitigen Bearbeitungen.

Echte Tickets/Hotelbestaetigungen ausserhalb der App lokal in der iPhone Dateien-App sichern. Keine vertraulichen Daten fuer OCR-Tests verwenden.
