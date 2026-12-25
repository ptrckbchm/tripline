Tripline 0.12.2 - Dashboard und experimenteller Versionszweigschutz

Installation:
- Neuen GitHub Ordner v0122 erstellen, alle Dateien dieses Ordners hochladen.
- Microsoft Entra SPA Redirect: https://ptrckbchm.github.io/tripline/v0122/
- Nach GitHub Actions Deployment die neue Adresse online aufrufen und anschliessend Offline testen.
- 0.12.1 und 0.11.0 unveraendert lassen. Vorher auf allen Geraeten verschluesselte Backups erstellen.

Neu:
- Dashboard mit naechster Reise, Countdown, Buchungen, Ausgaben, Erinnerungen und Schnellzugriff.
- Snapshots ab 0.12.2 enthalten Eltern-Version und Geraetekennung als Metadaten.
- Bei erkanntem abzweigendem Verlauf werden automatische Uebernahmen und Uploads blockiert.
- Automatische Synchronisierung bleibt optional und arbeitet nur bei geoeffneter App und gueltigem Microsoft-Token.

Grenzen:
- Keine serverseitig atomare Schreibsperre. Gleichzeitige Uploads koennen noch konkurrieren.
- Kein automatisches Zusammenfuehren paralleler Aenderungen.
- Bereits vorhandene 0.12.1-Snapshots besitzen keine Eltern-Metadaten. Bei unklarer Basis manuell pruefen.
- Vollstaendige Browser-/iPhone- und Sicherheitspruefung stehen aus. Nur Testdaten.
- Face ID und Offline-Speicherung aus 0.12.1 wurden uebernommen, muessen erneut getestet werden.
