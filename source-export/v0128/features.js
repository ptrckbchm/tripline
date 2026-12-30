'use strict';

let v127Map = null;
const v128PreviewUrls = new Set();

function v127Wallet() {
  if (!data.wallet || !Array.isArray(data.wallet.participants) || data.wallet.participants.length !== 2) {
    data.wallet = { participants: ['Ich', 'Mitreisende'] };
  }

  async function v128DecryptBlob(fileRecord, encryptedBlob) {
    const fileKey = await TriplineV0128.unwrapFileKey(key, fileRecord.wrappedKey);
    const parts = [];
    let offset = 0;
    for (let index = 0; index < fileRecord.ivs.length; index++) {
      const plainSize = Math.min(fileRecord.chunkSize, fileRecord.size - index * fileRecord.chunkSize);
      const encryptedSize = plainSize + 28;
      const chunk = new Uint8Array(await encryptedBlob.slice(offset, offset + encryptedSize).arrayBuffer());
      parts.push(await TriplineV0128.decryptChunk(fileKey, fileRecord.id, index, chunk));
      offset += encryptedSize;
    }
    if (offset !== encryptedBlob.size) throw new Error('Dateigröße stimmt nicht mit dem verschlüsselten Manifest überein');
    return new Blob(parts, { type: fileRecord.type });
  }

  async function v128CachedPreview(fileId, image) {
    try {
      const fileRecord = data.remoteFiles.find(item => item.id === fileId);
      if (!fileRecord) return;
      const encrypted = await v128CacheGet(fileId);
      if (!encrypted) return;
      const plain = await v128DecryptBlob(fileRecord, encrypted);
      const url = URL.createObjectURL(plain);
      v128PreviewUrls.add(url);
      image.src = url;
    } catch (err) {
      console.warn('Offline-Bildvorschau konnte nicht entschlüsselt werden', err);
    }
  }

  async function v128RestartUpload(queue) {
    if (!confirm(`Unterbrochene Sitzung für „${queue.name}“ verwerfen? Die unvollständige OneDrive-Sitzung wird bestmöglich abgebrochen.`)) return;
    try { await fetch(queue.uploadUrl, { method: 'DELETE' }); }
    catch (err) { console.warn('Upload-Sitzung konnte nicht sofort abgebrochen werden und läuft serverseitig aus', err); }
    data.remoteFileQueues = data.remoteFileQueues.filter(item => item.id !== queue.id);
    await save();
    render();
    v128ChooseUpload(queue.owner);
  }
  return data.wallet;
}

function v128ExportDiary(entry) {
  const safe = renderRich(entry.text || '').innerHTML;
  const escape = value => String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]));
  const images = (entry.photos || []).map(photo =>
    `<li>${escape(photo.name || 'Erinnerungsbild')} — separat in Tripline herunterladen</li>`).join('');
  const html = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(entry.title)}</title><style>body{font:16px system-ui;max-width:760px;margin:32px auto;padding:20px;color:#29373b}img{max-width:100%}</style><h1>${escape(entry.title)}</h1><p>${escape(entry.start)} bis ${escape(entry.end)} · ${escape(entry.country)} · ${escape(entry.places)}</p><article>${safe}</article><ul>${images}</ul><small>Tripline-Tagebuchexport. Verschlüsselte OneDrive-Anhänge werden separat geladen.</small></html>`;
  const file = new File([html], 'tripline-tagebuch.html', { type: 'text/html' });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    navigator.share({ files: [file], title: entry.title }).catch(err => {
      if (err.name !== 'AbortError') download(new Blob([html], { type: 'text/html' }), file.name);
    });
  } else download(new Blob([html], { type: 'text/html' }), file.name);
}

function v127TextContent(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  return (doc.body.textContent || '').trim();
}

function v127MoreControl(content, textLength) {
  const controls = e('div', undefined, 'tile-controls');
  if (textLength > 220) {
    const more = btn('Mehr anzeigen', ev => {
      ev.stopPropagation();
      const expanded = content.classList.toggle('expanded');
      more.textContent = expanded ? 'Weniger anzeigen' : 'Mehr anzeigen';
    });
    more.className = 'tile-more';
    controls.append(more);
  }
  return controls;
}

async function v127AddNoteImage(day) {
  return v128NoteImage(day);
}

function v127MoveDay(from, to) {
  if (!to || from === to) return;
  if (Object.keys(data.days[to] || {}).length &&
      !confirm(`Am ${dateLabel(to)} sind bereits Inhalte. Diese Tagesinhalte beim Verschieben ersetzen?`)) return;
  edit(() => TriplineV0127.moveDay(data, from, to, true));
}

async function v127ChooseMoveDate(day) {
  const choice = await formDialog('Ganzen Tag verschieben', [
    { key: 'target', label: 'Neues Datum', type: 'date', value: day },
  ]);
  if (choice?.target) v127MoveDay(day, choice.target);
}

function dayCard(parent, day, trip) {
  const record = data.days[day] || {};
  const box = e('article', undefined, 'day' + (day < today() ? ' past' : '') + (day === today() ? ' today' : ''));
  box.id = day === today() ? 'today' : 'date-' + day;
  box.draggable = true;
  box.dataset.day = day;
  box.addEventListener('dragstart', event => {
    event.dataTransfer.setData('text/plain', day);
    event.dataTransfer.effectAllowed = 'move';
    box.classList.add('day-dragging');
  });
  box.addEventListener('dragend', () => box.classList.remove('day-dragging'));
  box.addEventListener('dragover', event => {
    event.preventDefault();
    box.classList.add('day-drop-target');
  });
  box.addEventListener('dragleave', () => box.classList.remove('day-drop-target'));
  box.addEventListener('drop', event => {
    event.preventDefault();
    box.classList.remove('day-drop-target');
    v127MoveDay(event.dataTransfer.getData('text/plain'), day);
  });

  const header = e('div', undefined, 'dayhead');
  const title = btn((data.collapsed['d' + day] ? '▸ ' : '▾ ') + dateLabel(day), () => edit(() => {
    data.collapsed['d' + day] = !data.collapsed['d' + day];
  }));
  const move = btn('Tag verschieben', () => v127ChooseMoveDate(day));
  move.className = 'move-day';
  header.append(title, move);
  box.append(header);

  if (!data.collapsed['d' + day]) {
    const grid = e('div', undefined, 'tiles');
    for (const name of ['Ort & Transit', 'Übernachtung', 'Aktivitäten', 'Notizen']) {
      const tile = e('section', undefined, 'tile');
      tile.append(e('b', name));
      if (name === 'Ort & Transit') {
        const from = record.from || '';
        const to = record.to || '';
        tile.append(e('div', from || to ? '● ' + (from || 'Start') + (to && to !== from ? '  →  ' + to : '') : 'Ort hinzufügen', 'tile-content'));
        if (record.transport) tile.append(e('small', record.transport));
        tile.append(btn('Bearbeiten', async () => {
          const value = await formDialog('Ort & Transit · ' + dateLabel(day), [
            { key: 'from', label: 'Startort', value: from },
            { key: 'to', label: 'Zielort', value: to },
            { key: 'transport', label: 'Verkehrsmittel', value: record.transport },
          ]);
          if (value) await edit(() => Object.assign((data.days[day] ??= {}), value));
        }));
      } else if (name === 'Übernachtung') {
        const booking = data.bookings.find(item => item.type === 'Hotel' && item.start <= day && item.end > day);
        const lodging = booking
          ? { hotel: booking.name, address: booking.place, checkin: booking.start, checkout: booking.end, document: docName(booking.documentId) }
          : (record.lodging || {});
        const content = e('div', undefined, 'tile-content');
        content.append(e('span', lodging.hotel || 'Unterkunft hinzufügen'));
        if (lodging.hotel) content.append(e('small', (lodging.address || '') + ' · ' + (lodging.checkin ? dateLabel(lodging.checkin) : '') + ' bis ' + (lodging.checkout ? dateLabel(lodging.checkout) : '')));
        if (lodging.document) content.append(e('small', 'Dokument: ' + lodging.document));
        tile.append(content);
        tile.append(btn('Bearbeiten', async () => {
          if (booking) {
            tab = 'Buchungen';
            render();
            return;
          }
          const value = await formDialog('Übernachtung · ' + dateLabel(day), [
            { key: 'hotel', label: 'Unterkunft', value: lodging.hotel },
            { key: 'address', label: 'Adresse', value: lodging.address },
            { key: 'checkin', label: 'Check-in', type: 'date', value: lodging.checkin || day },
            { key: 'checkout', label: 'Check-out', type: 'date', value: lodging.checkout || addDay(day, 1) },
            { key: 'document', label: 'Dokumenttitel', value: lodging.document },
          ]);
          if (value) await edit(() => { (data.days[day] ??= {}).lodging = value; });
        }));
      } else {
        const value = record[name] || '';
        const content = renderRich(value || '<p>Noch nichts eingetragen.</p>');
        content.classList.add('tile-content');
        tile.append(content);
        tile.append(v127MoreControl(content, v127TextContent(value).length));
        if (name === 'Notizen') {
          for (const photo of record.noteImages || []) {
            const image = e('img');
            image.src = photo.data;
            image.alt = photo.name || 'Bild in Tagesnotiz';
            image.className = 'day-note-image';
            tile.append(image);
          }
          tile.append(btn('Bild hinzufügen', () => v127AddNoteImage(day)));
        }
        tile.append(btn('Bearbeiten', async () => {
          const next = await richDialog(name + ' · ' + dateLabel(day), value);
          if (next !== null) await edit(() => { (data.days[day] ??= {})[name] = next; });
        }));
      }
      grid.append(tile);
    }
    box.append(grid);
  }
  for (const item of data.diary.filter(entry => entry.end === day)) {
    box.append(e('div', 'Reisetagebuch: ' + item.title + ' · ' + item.places, 'entry highlight'));
  }
  parent.append(box);
}

function v127BackupPanel(container) {
  const section = e('section', undefined, 'security-section');
  section.append(e('h3', 'Tresor & Backups'));
  section.append(e('p', 'Lokale Daten bleiben im bestehenden AES-GCM-verschlüsselten Tresor. Backups enthalten ebenfalls nur den verschlüsselten Tresor.', 'hint'));
  const backup = btn('Verschlüsseltes Backup herunterladen', () => {
    const raw = localStorage.getItem(STORE);
    if (!raw) return alert('Kein lokaler Tresor gefunden.');
    download(new Blob([raw], { type: 'application/json' }), 'tripline-v0127-verschluessertes-backup.json');
  });
  const input = e('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.setAttribute('aria-label', 'Verschlüsseltes Backup auswählen');
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const vault = JSON.parse(await file.text());
      if (vault.format !== 'tripline098' || vault.salt !== b64(salt)) throw new Error('Backup gehört nicht zu diesem Tresor oder hat ein unbekanntes Format');
      const restored = JSON.parse(TD.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(vault.iv) }, key, un64(vault.cipher))));
      if (!confirm('Backup entschlüsselt. Den aktuellen Tresor durch diesen Stand ersetzen?')) return;
      const previous = data;
      try {
        data = restored;
        migrate();
        await save();
      } catch (err) {
        data = previous;
        throw err;
      }
      render();
      alert('Verschlüsseltes Backup wiederhergestellt.');
    } catch (err) {
      alert('Backup konnte nicht wiederhergestellt werden: ' + err.message);
    }
  };
  section.append(row(backup, btn('Backup wiederherstellen', () => input.click()), btn('Tresor sperren', () => $('lock').click())));
  section.append(input);
  container.append(section);
}

function cloud(view) {
  const p = panel('OneDrive');
  p.append(e('p', navigator.onLine ? 'Online · Cloud-Aktionen nach Microsoft-Anmeldung' : 'Offline · Änderungen bleiben lokal', 'hint'));
  p.append(e('p', account ? 'Verbunden: ' + account.name + ' · ' + account.email : 'Kein Microsoft-Konto bestätigt', 'notice'), e('p', cloudStatus, 'hint'));
  p.append(row(
    btn('Microsoft-Konto wählen', authStart),
    btn('Microsoft trennen', () => {
      setAutoCheck(false);
      token = null;
      account = null;
      cloudItems = [];
      cloudStatus = 'Lokal getrennt';
      render();
    }),
    btn('Cloud prüfen', inspect),
    btn(autoSyncEnabled ? 'Autosync ausschalten' : 'Autosync einschalten', () => {
      if (!autoSyncEnabled && !confirm('Experimentelle automatische Synchronisierung aktivieren? Parallele Uploads sind nicht atomar abgesichert.')) return;
      setAutoCheck(!autoSyncEnabled);
      render();
    }),
    btn('Snapshot hochladen', upload),
  ));
  p.append(e('p', 'Cloud-Snapshots werden append-only gespeichert. Konflikte bei parallelen Uploads sind nicht atomar abgesichert.', 'hint'));
  for (const item of cloudItems) {
    const box = e('div', undefined, 'entry');
    box.append(e('span', item.name + ' · ' + (item.createdDateTime || ''), 'cloud-item-label'), btn('Übernehmen', () => importCloud(item)));
    p.append(box);
  }
  view.append(p);
}

function v127Security(view) {
  const p = panel('Sicherheit & Cloud');
  p.append(e('p', 'Tresor, Passkey/Face ID, Backups und OneDrive an einem Ort. Face ID ist gerätegebunden; das Tresorpasswort und ein verschlüsseltes Backup weiterhin sicher aufbewahren.', 'hint'));
  p.append(row(btn('Face ID / Passkey einrichten', () => faceEnable().catch(err => alert('Face ID: ' + err.message))), btn('Mit Face ID / Passkey entsperren', faceUnlock)));
  v127BackupPanel(p);
  cloud(p);
  view.append(p);
}

function v127Places() {
  const stops = [];
  for (const day of Object.keys(data.days).sort()) {
    const record = data.days[day] || {};
    for (const place of [record.from, record.to]) {
      if (place && !stops.some(stop => stop.name.toLowerCase() === place.trim().toLowerCase())) {
        stops.push({ name: place.trim(), day, source: 'Tagesroute' });
      }
    }
  }
  for (const booking of [...data.bookings].sort((a, b) => String(a.start).localeCompare(String(b.start)))) {
    const place = (booking.place || '').trim();
    if (place && !stops.some(stop => stop.name.toLowerCase() === place.toLowerCase())) {
      stops.push({ name: place, day: booking.start || '', source: booking.name || booking.type || 'Buchung' });
    }
  }
  return stops;
}

async function v127LoadMap(host, button) {
  if (!navigator.onLine) throw new Error('Die Karte benötigt eine Internetverbindung');
  if (!confirm('Für die Karte werden Ortsnamen an Nominatim und Kartenaufrufe an OpenStreetMap übertragen. Leaflet wird außerdem von einem CDN geladen. Fortfahren?')) return;
  const stops = v127Places();
  if (!stops.length) throw new Error('Noch keine Orte in Tagesrouten oder Buchungen eingetragen');
  button.disabled = true;
  button.textContent = 'Karte wird geladen …';
  try {
    if (!window.L) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.append(css);
      await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'L');
    }
    host.replaceChildren();
    host.classList.add('active-map');
    if (v127Map) v127Map.remove();
    v127Map = L.map(host).setView([20, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap-Mitwirkende',
      maxZoom: 18,
    }).addTo(v127Map);
    const points = [];
    const missing = [];
    for (const [index, stop] of stops.slice(0, 20).entries()) {
      if (index) await new Promise(resolve => setTimeout(resolve, 1100));
      try {
        const url = new URL('https://nominatim.openstreetmap.org/search');
        url.searchParams.set('format', 'jsonv2');
        url.searchParams.set('limit', '1');
        url.searchParams.set('q', stop.name);
        const response = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error('Ortssuche HTTP ' + response.status);
        const results = await response.json();
        if (results[0]) points.push({ ...stop, lat: Number(results[0].lat), lon: Number(results[0].lon) });
        else missing.push(stop.name);
      } catch (err) {
        missing.push(stop.name);
        console.warn('Ort konnte nicht gefunden werden: ' + stop.name, err);
      }
    }
    if (!points.length) throw new Error('Keiner der Orte konnte gefunden werden');
    for (const point of points) {
      const label = e('span', point.name + (point.day ? ' · ' + dateLabel(point.day) : '') + ' · ' + point.source);
      L.marker([point.lat, point.lon]).addTo(v127Map).bindPopup(label);
    }
    if (points.length > 1) {
      L.polyline(points.map(point => [point.lat, point.lon]), { color: '#718b7c', weight: 4, dashArray: '8 7' }).addTo(v127Map);
      host.append(e('div', 'Schematische Verbindung zwischen den gespeicherten Orten – keine navigationsfähige Route.', 'map-caption'));
    }
    if (missing.length || stops.length > 20) {
      host.append(e('div', `Nicht gefunden: ${missing.join(', ') || 'keine'}${stops.length > 20 ? ' · Es werden höchstens 20 Orte je Laden abgefragt.' : ''}`, 'map-caption'));
    }
    v127Map.fitBounds(L.latLngBounds(points.map(point => [point.lat, point.lon])), { padding: [24, 24], maxZoom: 12 });
    button.textContent = 'Karte aktualisieren';
  } catch (err) {
    button.disabled = false;
    button.textContent = 'Karte laden';
    throw err;
  }
}

function v127MapView(view) {
  if (v127Map) {
    v127Map.remove();
    v127Map = null;
  }
  const p = panel('Reisekarte');
  p.append(e('p', 'Orte kommen aus Tagesrouten und Buchungen. Die Linie ist eine schematische Verbindung, keine Wegbeschreibung. Ortssuche und Kartenkacheln sind externe Dienste.', 'hint'));
  const host = e('div', undefined, 'interactive-map');
  const load = btn('Karte laden', () => v127LoadMap(host, load).catch(err => alert('Karte konnte nicht geladen werden: ' + err.message)));
  const places = e('div', undefined, 'entry');
  for (const stop of v127Places()) places.append(e('div', (stop.day ? dateLabel(stop.day) + ' · ' : '') + stop.name + ' · ' + stop.source));
  if (!places.children.length) places.append(e('p', 'Füge Orte in Tagesrouten oder Buchungen hinzu.', 'hint'));
  p.append(load, host, e('h3', 'Gespeicherte Orte'), places);
  view.append(p);
}

function v127CostEdit(item) {
  const wallet = v127Wallet();
  formDialog(item ? 'Ausgabe bearbeiten' : 'Ausgabe erfassen', [
    { key: 'label', label: 'Beschreibung', value: item?.label || '' },
    { key: 'date', label: 'Datum', type: 'date', value: item?.date || today() },
    { key: 'amount', label: 'Betrag', type: 'number', value: String(item?.amount ?? '') },
    { key: 'currency', label: 'Währung', value: item?.currency || 'EUR' },
    { key: 'category', label: 'Kategorie', value: item?.category || '' },
    { key: 'subtype', label: 'Unterart', value: item?.subtype || '' },
    { key: 'country', label: 'Land', value: item?.country || '' },
    { key: 'paidBy', label: 'Bezahlt von', value: item?.paidBy || wallet.participants[0] },
  ]).then(async value => {
    if (!value) return;
    const amount = Number(String(value.amount).replace(',', '.'));
    if (!value.label.trim() || !Number.isFinite(amount) || amount < 0) return alert('Beschreibung und gültigen Betrag eingeben.');
    const category = costClass(value.label, value.category);
    await edit(() => {
      const updated = { ...value, amount, category: value.category || category[0], subtype: value.subtype || category[1], currency: value.currency.toUpperCase() };
      if (item) Object.assign(item, updated);
      else data.costs.push({ id: crypto.randomUUID(), ...updated });
    });
  }).catch(err => alert('Ausgabe konnte nicht gespeichert werden: ' + err.message));
}

function v127ConfigureWallet() {
  const wallet = v127Wallet();
  formDialog('Reisekasse · Beteiligte', [
    { key: 'first', label: 'Person 1', value: wallet.participants[0] },
    { key: 'second', label: 'Person 2', value: wallet.participants[1] },
  ]).then(value => {
    if (!value) return;
    if (!value.first.trim() || !value.second.trim() || value.first.trim() === value.second.trim()) return alert('Bitte zwei unterschiedliche Namen eingeben.');
    edit(() => { data.wallet = { participants: [value.first.trim(), value.second.trim()] }; });
  });
}

function splitCosts() {
  const wallet = v127Wallet();
  const items = allCostItems().map(item => ({ amount: item.amount, currency: item.currency, paidBy: item.ref.paidBy || wallet.participants[0] }));
  const result = TriplineV0127.settlement(items, wallet.participants);
  const overlay = e('div', undefined, 'overlay');
  const box = e('section', undefined, 'dialog');
  box.append(e('h2', 'Reisekasse · 50/50'), e('p', 'Zahler den jeweiligen Ausgaben zuordnen. Der Ausgleich wird pro Währung berechnet.', 'hint'));
  box.append(btn('Beteiligte bearbeiten', () => { overlay.remove(); v127ConfigureWallet(); }));
  if (!result.length) box.append(e('p', 'Noch keine Ausgaben erfasst.', 'hint'));
  for (const item of result) {
    box.append(e('p', `${item.currency}: Gesamt ${item.total.toFixed(2)} · Anteil je Person ${item.share.toFixed(2)}`));
    const balance = item.balances[0];
    box.append(e('p', Math.abs(balance) < 0.005
      ? 'Ausgeglichen.'
      : balance > 0
        ? `${wallet.participants[1]} zahlt ${item.currency} ${balance.toFixed(2)} an ${wallet.participants[0]}.`
        : `${wallet.participants[0]} zahlt ${item.currency} ${Math.abs(balance).toFixed(2)} an ${wallet.participants[1]}.`));
  }
  box.append(btn('Schließen', () => overlay.remove()));
  overlay.append(box);
  document.body.append(overlay);
}

function costs(view) {
  const wallet = v127Wallet();
  const p = panel('Kostenübersicht & Reisekasse');
  p.append(e('p', 'Buchungspreise werden automatisch mitgezählt. Weise jeder Ausgabe die zahlende Person zu; der Ausgleich wird 50/50 je Währung berechnet.', 'hint'));
  p.append(row(btn('+ Ausgabe erfassen', () => v127CostEdit()), btn('Beteiligte verwalten', v127ConfigureWallet), btn('50/50-Ausgleich anzeigen', splitCosts)));
  const entries = allCostItems();
  const filters = e('div', undefined, 'costfilters');
  const selects = [e('select'), e('select'), e('select')];
  const options = [
    ['Alle Kategorien', [...new Set(entries.map(item => item.category))]],
    ['Alle Unterarten', [...new Set(entries.map(item => item.subtype))]],
    ['Alle Länder', [...new Set(entries.map(item => item.country || 'Nicht zugeordnet'))]],
  ];
  selects.forEach((select, index) => {
    const [label, values] = options[index];
    select.add(new Option(label, ''));
    for (const value of values.sort()) select.add(new Option(value, value));
    filters.append(select);
  });
  const summary = e('div', undefined, 'costsummary');
  const list = e('div', undefined, 'costlist');
  p.append(filters, summary, list);
  function update() {
    const filtered = entries.filter(item => (!selects[0].value || item.category === selects[0].value) &&
      (!selects[1].value || item.subtype === selects[1].value) &&
      (!selects[2].value || (item.country || 'Nicht zugeordnet') === selects[2].value));
    const settlements = TriplineV0127.settlement(filtered.map(item => ({
      amount: item.amount,
      currency: item.currency,
      paidBy: item.ref.paidBy || wallet.participants[0],
    })), wallet.participants);
    summary.replaceChildren();
    for (const item of settlements) {
      const balance = item.balances[0];
      summary.append(e('p', `${item.currency}: ${item.total.toFixed(2)} gesamt · ${item.share.toFixed(2)} je Person · ` +
        (Math.abs(balance) < 0.005 ? 'ausgeglichen' : balance > 0
          ? `${wallet.participants[1]} → ${wallet.participants[0]}: ${balance.toFixed(2)}`
          : `${wallet.participants[0]} → ${wallet.participants[1]}: ${Math.abs(balance).toFixed(2)}`)));
    }
    list.replaceChildren();
    let lastDate = '';
    for (const item of filtered) {
      const date = item.date || 'Ohne Datum';
      if (date !== lastDate) {
        lastDate = date;
        list.append(e('h3', date === 'Ohne Datum' ? date : dateLabel(date), 'costdate'));
      }
      const card = e('div', undefined, 'costrow');
      const text = e('div');
      text.append(e('b', item.label), e('small', `${item.category} / ${item.subtype} · ${item.country || 'Land nicht zugeordnet'} · ${item.source}`));
      const payer = e('select', undefined, 'payer-select');
      for (const name of wallet.participants) payer.add(new Option('Zahler: ' + name, name));
      payer.value = wallet.participants.includes(item.ref.paidBy) ? item.ref.paidBy : wallet.participants[0];
      payer.onchange = () => edit(() => { item.ref.paidBy = payer.value; });
      card.append(text, payer, e('strong', item.amount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + item.currency));
      if (item.source === 'Manuell') card.append(btn('Bearbeiten', () => v127CostEdit(item.ref)));
      else card.append(btn('Buchung öffnen', () => bookingEdit(item.ref)));
      list.append(card);
    }
    if (!filtered.length) list.append(e('p', 'Keine passenden Ausgaben.', 'hint'));
  }
  selects.forEach(select => select.addEventListener('change', update));
  update();
  view.append(p);
}

function v127AttachDocument(doc) {
  return v128AttachDocument(doc);
}

function v127LegacyDocumentList(view) {
  const p = panel('Unterlagen');
  p.append(e('p', 'Dateien werden Ende-zu-Ende-verschlüsselt in OneDrive verwaltet.', 'hint'), btn('+ Unterlage', addDocument));
  for (const doc of data.docs) {
    const box = e('div', undefined, 'entry');
    const size = doc.file ? TriplineV0127.byteLength(doc.file) : 0;
    const linked = data.bookings.find(item => item.id === doc.bookingId)?.name || data.trips.find(item => item.id === doc.tripId)?.name || 'Ohne Zuordnung';
    box.append(e('h3', doc.name), e('p', `${doc.category || 'Unterlage'} · ${linked}${size ? ` · ${(size / 1024).toFixed(0)} KB` : ' · keine Datei'}`));
    box.append(row(
      btn('Datei anhängen / ersetzen', () => v127AttachDocument(doc)),
      btn('Datei öffnen', () => downloadDoc(doc)),
      btn('Bearbeiten', async () => {
        const value = await formDialog('Unterlage bearbeiten', [
          { key: 'name', label: 'Titel', value: doc.name },
          { key: 'category', label: 'Kategorie', value: doc.category },
          { key: 'tripId', label: 'Reise-ID', value: doc.tripId },
          { key: 'bookingId', label: 'Buchungs-ID', value: doc.bookingId },
        ]);
        if (value) await edit(() => Object.assign(doc, value));
      }),
      btn('Löschen', () => edit(() => {
        if (!confirm('Unterlage löschen?')) return false;
        data.docs = data.docs.filter(item => item.id !== doc.id);
      })),
    ));
    p.append(box);
  }
  view.append(p);
}

function render() {
  if (!data) return;
  for (const url of v128PreviewUrls) URL.revokeObjectURL(url);
  v128PreviewUrls.clear();
  if (tab !== 'Reisekarte' && v127Map) {
    v127Map.remove();
    v127Map = null;
  }
  const nav = $('nav');
  nav.replaceChildren();
  for (const name of ['Übersicht', 'Timeline', 'Buchungen', 'Tagebuch', 'Kosten', 'Unterlagen', 'Reisekarte', 'Sicherheit & Cloud']) {
    const button = btn(name, () => { tab = name; render(); });
    if (tab === name) button.className = 'active';
    nav.append(button);
  }
  const view = $('view');
  view.replaceChildren();
  const views = {
    'Übersicht': dashboard,
    Timeline: timeline,
    Buchungen: bookingsView,
    Tagebuch: diary,
    Kosten: costs,
    Unterlagen: documentList,
    Reisekarte: v127MapView,
    'Sicherheit & Cloud': v127Security,
  };
  (views[tab] || dashboard)(view);
}

costEdit = v127CostEdit;
window.addEventListener('beforeunload', () => {
  if (v127Map) v127Map.remove();
});

const V128_FILE_CHUNK = TriplineV0128.FILE_CHUNK_SIZE;
const V128_PLAIN_CHUNK = TriplineV0128.PLAIN_CHUNK_SIZE;
let v128DiaryAnchor = '';

function v128ArrayBufferFromDataUrl(value) {
  const [header, encoded] = String(value).split(',', 2);
  if (!encoded) throw new Error('Lokaler Dateiinhalt ist ungültig');
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return { bytes, type: header.match(/^data:([^;]+)/)?.[1] || 'application/octet-stream' };
}

function v128FileName(id) {
  return `tripline-v0128-${id}.enc`;
}

function v128SessionPath(name) {
  return `/me/drive/special/approot:/${encodeURIComponent(name)}:/createUploadSession`;
}

function v128IndexedDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('tripline-v0128-encrypted-file-cache', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Lokaler Dateicache konnte nicht geöffnet werden'));
  });
}

async function v128CacheGet(id) {
  const db = await v128IndexedDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('files').objectStore('files').get(id);
    request.onsuccess = () => { db.close(); resolve(request.result?.blob || null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

async function v128CachePut(id, blob) {
  if (!navigator.storage?.estimate) return false;
  const usage = await navigator.storage.estimate();
  if (Number.isFinite(usage.quota) && usage.quota - (usage.usage || 0) < blob.size * 1.15) return false;
  const db = await v128IndexedDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('files', 'readwrite');
    transaction.objectStore('files').put({ id, blob, savedAt: Date.now() });
    transaction.oncomplete = () => { db.close(); resolve(true); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}

async function v128CacheDelete(id) {
  const db = await v128IndexedDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('files', 'readwrite');
    transaction.objectStore('files').delete(id);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error); };
  });
}

async function v128AuthenticatedFetch(path, options = {}) {
  if (!token || Date.now() > expiry) throw new Error('Microsoft-Anmeldung fehlt oder ist abgelaufen');
  const response = await fetch(path.startsWith('https://') ? path : GRAPH + path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Microsoft Graph HTTP ${response.status}${body ? `: ${body.slice(0, 250)}` : ''}`);
  }
  return response;
}

function v128FreshIvs(size) {
  const count = Math.max(1, Math.ceil(size / V128_PLAIN_CHUNK));
  return Array.from({ length: count }, () => Array.from(rand(12)));
}

async function v128StartUpload(file, owner) {
  if (!account || !key) throw new Error('OneDrive-Konto und geöffneter Tresor erforderlich');
  const id = crypto.randomUUID();
  const fileKeyBytes = rand(32);
  const fileKey = await crypto.subtle.importKey('raw', fileKeyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const wrappedKey = await TriplineV0128.wrapFileKey(key, fileKeyBytes);
  const record = TriplineV0128.createUploadRecord(file, id, v128FreshIvs(file.size), wrappedKey);
  record.owner = owner;
  record.uploadName = v128FileName(id);
  const response = await v128AuthenticatedFetch(v128SessionPath(record.uploadName), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'fail', name: record.uploadName } }),
  });
  const session = await response.json();
  if (!session.uploadUrl || !session.expirationDateTime) throw new Error('OneDrive hat keine gültige Upload-Sitzung zurückgegeben');
  record.uploadUrl = session.uploadUrl;
  record.expiresAt = session.expirationDateTime;
  data.remoteFileQueues.push(record);
  await save();
  return record;
}

async function v128SessionState(queue) {
  if (Date.parse(queue.expiresAt) <= Date.now()) throw new Error('Upload-Sitzung abgelaufen; bitte neu starten');
  const response = await fetch(queue.uploadUrl);
  if (!response.ok) {
    if (response.status === 404 || response.status === 410) {
      try {
        const existing = await v128AuthenticatedFetch(`/me/drive/special/approot:/${encodeURIComponent(queue.uploadName)}`);
        return { completedItem: await existing.json() };
      } catch { /* expired upload session without a completed file */ }
    }
    throw new Error(`Upload-Sitzung HTTP ${response.status}; bitte neu starten`);
  }
  return response.json();
}

async function v128RunUpload(file, queue, progress) {
  if (file.name !== queue.name || file.size !== queue.size ||
      (queue.lastModified && file.lastModified && file.lastModified !== queue.lastModified)) {
    throw new Error('Bitte dieselbe Datei erneut auswählen (Name, Größe und Änderungszeit müssen übereinstimmen)');
  }
  const session = await v128SessionState(queue);
  if (session.completedItem?.id) {
    const record = {
      id: queue.id, driveItemId: session.completedItem.id, name: queue.name, size: queue.size,
      type: queue.type, lastModified: queue.lastModified, chunkSize: queue.chunkSize,
      ivs: queue.ivs, wrappedKey: queue.wrappedKey, encrypted: true,
      addedAt: new Date().toISOString(), etag: session.completedItem.eTag || '',
    };
    data.remoteFiles.push(record);
    data.remoteFileQueues = data.remoteFileQueues.filter(item => item.id !== queue.id);
    v128LinkFile(queue.owner, record);
    await save();
    progress.value = 100;
    return { record, result: { recovered: true } };
  }
  const offset = TriplineV0128.resumeOffset(session);
  const fileKey = await TriplineV0128.unwrapFileKey(key, queue.wrappedKey);
  let uploadedItem = null;
  const result = await TriplineV0128.uploadEncryptedChunks(file, {
    fileId: queue.id,
    fileKey,
    uploadUrl: queue.uploadUrl,
    ivs: queue.ivs,
    startOffset: offset,
    signal: undefined,
    onProgress: (done, total) => {
      progress.value = total ? Math.min(100, Math.round(done / total * 100)) : 100;
      progress.setAttribute('aria-valuetext', `${done} von ${total} Byte verschlüsselt hochgeladen`);
    },
    put: async (url, body, start, end, total, signal) => {
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Type': 'application/octet-stream',
        },
        body,
        signal,
      });
      if (response.ok && response.status !== 202) {
        try { uploadedItem = await response.clone().json(); } catch { uploadedItem = null; }
      }
      return response;
    },
  });
  if (!uploadedItem?.id) throw new Error('Upload-Sitzung meldete keinen abgeschlossenen OneDrive-Dateieintrag');
  const fileRecord = {
    id: queue.id,
    driveItemId: uploadedItem.id,
    name: queue.name,
    size: queue.size,
    type: queue.type,
    lastModified: queue.lastModified,
    chunkSize: queue.chunkSize,
    ivs: queue.ivs,
    wrappedKey: queue.wrappedKey,
    encrypted: true,
    addedAt: new Date().toISOString(),
    etag: uploadedItem.eTag || '',
  };
  data.remoteFiles.push(fileRecord);
  data.remoteFileQueues = data.remoteFileQueues.filter(item => item.id !== queue.id);
  v128LinkFile(queue.owner, fileRecord);
  await save();
  progress.value = 100;
  return { record: fileRecord, result };
}

function v128LinkFile(owner, fileRecord) {
  const { kind, id, day } = owner || {};
  if (kind === 'document') {
    const doc = data.docs.find(item => item.id === id);
    if (doc) {
      doc.fileRef = fileRecord.id;
      delete doc.legacyLocal;
      delete doc.legacyPendingUpload;
      delete doc.file;
    }
  } else if (kind === 'diary') {
    const entry = data.diary.find(item => item.id === id);
    if (entry) {
      entry.photos ??= [];
      entry.photos = entry.photos.filter(photo => photo.fileId !== fileRecord.id);
      entry.photos.push({ fileId: fileRecord.id, name: fileRecord.name });
      delete entry.photo;
    }
  } else if (kind === 'note') {
    const dayData = data.days[day];
    if (dayData) {
      dayData.noteImages ??= [];
      dayData.noteImages = dayData.noteImages.filter(photo => photo.fileId !== fileRecord.id);
      dayData.noteImages.push({ fileId: fileRecord.id, name: fileRecord.name });
    }
  }
}

function v128Progress() {
  const progress = e('progress');
  progress.max = 100;
  progress.value = 0;
  progress.className = 'upload-progress';
  return progress;
}

async function v128UploadFile(file, owner, progress, existingQueue = null) {
  let queue = existingQueue || await v128StartUpload(file, owner);
  if (!queue.owner) queue.owner = owner;
  await save();
  return v128RunUpload(file, queue, progress);
}

function v128ChooseUpload(owner, existingQueue = null, afterSuccess = () => {}, selectedFile = null) {
  const input = e('input');
  input.type = 'file';
  input.accept = '*/*';
  const run = async file => {
    if (!file) return;
    const overlay = e('div', undefined, 'overlay');
    const dialog = e('section', undefined, 'dialog');
    const progress = v128Progress();
    const status = e('p', 'Upload wird vorbereitet …', 'hint');
    const cancel = btn('Schließen', () => overlay.remove());
    dialog.append(e('h2', 'Verschlüsselter OneDrive-Upload'), e('p', `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MiB`), progress, status, cancel);
    overlay.append(dialog);
    document.body.append(overlay);
    try {
      const { record } = await v128UploadFile(file, owner, progress, existingQueue);
      status.textContent = 'Upload und Verschlüsselung abgeschlossen.';
      await afterSuccess(record);
      render();
      cancel.textContent = 'Schließen';
    } catch (err) {
      status.textContent = `Upload unterbrochen oder fehlgeschlagen: ${err.message}. Status bleibt für Wiederaufnahme im verschlüsselten Tresor gespeichert.`;
      console.error('OneDrive-Upload fehlgeschlagen', err);
      cancel.textContent = 'Schließen';
    }
  };
  input.onchange = () => run(input.files?.[0]);
  if (selectedFile) run(selectedFile);
  else input.click();
}

async function v128DownloadFile(fileId) {
  const fileRecord = data.remoteFiles.find(item => item.id === fileId);
  if (!fileRecord) throw new Error('Dateiverknüpfung nicht gefunden');
  let encryptedBlob = await v128CacheGet(fileRecord.id);
  if (!encryptedBlob) {
    if (!TriplineV0128.offlineFileAvailable(navigator.onLine, false)) throw new Error('Diese Datei ist nicht lokal zwischengespeichert und benötigt eine OneDrive-Verbindung');
    const response = await v128AuthenticatedFetch(`/me/drive/items/${encodeURIComponent(fileRecord.driveItemId)}/content`);
    encryptedBlob = await response.blob();
    try {
      if (!await v128CachePut(fileRecord.id, encryptedBlob)) console.info('Datei online geöffnet; Browser-Speicher reicht nicht für eine Offlinekopie.');
    } catch (err) {
      console.warn('Verschlüsselte Offlinekopie konnte nicht gespeichert werden', err);
    }
  }
  download(await v128DecryptBlob(fileRecord, encryptedBlob), fileRecord.name);
}

async function v128DeleteFile(fileRecord) {
  if (!confirm(`„${fileRecord.name}“ aus OneDrive löschen und den Dateischlüssel aus diesem Tresor entfernen? Kopien älterer Backups können weiterhin entschlüsseln.`)) return;
  const old = { ...fileRecord };
  fileRecord.pendingDelete = true;
  await save();
  try {
    const response = await fetch(GRAPH + `/me/drive/items/${encodeURIComponent(old.driveItemId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok && response.status !== 404) throw new Error(`Löschen HTTP ${response.status}`);
    try { await v128CacheDelete(old.id); } catch (err) { console.warn('Lokale verschlüsselte Cachekopie konnte nicht entfernt werden', err); }
    for (const doc of data.docs) if (doc.fileRef === old.id) delete doc.fileRef;
    for (const diary of data.diary) diary.photos = (diary.photos || []).filter(photo => photo.fileId !== old.id);
    for (const day of Object.values(data.days)) day.noteImages = (day.noteImages || []).filter(photo => photo.fileId !== old.id);
    data.remoteFiles = data.remoteFiles.filter(file => file.id !== old.id);
    await save();
    render();
  } catch (err) {
    fileRecord.pendingDelete = false;
    await save();
    throw err;
  }
}

async function v128MigrateLegacyFiles() {
  const pending = TriplineV0128.pendingLegacyFiles(data);
  if (!pending.length) return alert('Keine eingebetteten Altdateien für die Migration gefunden.');
  const { kind, owner, day, value } = pending[0];
  const { bytes, type } = v128ArrayBufferFromDataUrl(value.data.includes(',') ? value.data : `data:${value.type || 'application/octet-stream'};base64,${value.data}`);
  const file = new File([bytes], value.name || (kind === 'document' ? owner.name : 'Erinnerungsbild'), { type, lastModified: value.lastModified || 0 });
  const reference = kind === 'document'
    ? { kind: 'document', id: owner.id }
    : kind === 'diary'
      ? { kind: 'diary', id: owner.id }
      : { kind: 'note', id: owner.id, day };
  v128ChooseUpload(reference, null, async () => {
    await edit(() => {
      if (kind === 'document') {
        delete owner.legacyLocal;
        delete owner.legacyPendingUpload;
      } else {
        if (kind === 'diary') {
          owner.photos = owner.photos.filter(photo => photo !== value);
          delete owner.photo;
        } else {
          owner.noteImages = owner.noteImages.filter(photo => photo !== value);
        }
      }
    });
  });
}

function v128RemoteFilesPanel(parent) {
  const box = e('section', undefined, 'security-section');
  box.append(e('h3', 'OneDrive-Dateispeicher'), e('p', 'Dateien werden lokal in 5-MiB-Fragmenten gelesen, einzeln AES-GCM-verschlüsselt und über OneDrive-Upload-Sitzungen hochgeladen. Browser-RAM-Nutzung bleibt fragmentweise. Es gelten weiterhin OneDrive-/SharePoint- und Microsoft-Graph-Quoten, Kontolimits, Netzwerk- und Gerätebedingungen; Kapazität ist nicht unbegrenzt.', 'hint'));
  if (data.remoteFileQueues.length) {
    for (const queue of data.remoteFileQueues) {
      const status = e('div', undefined, 'entry');
      status.append(e('b', `${queue.name} · Upload unterbrochen`), e('p', `${queue.size} Byte · Upload-Sitzung läuft bis ${queue.expiresAt || 'unbekannt'}`));
      status.append(row(
        btn('Fortsetzen (Datei erneut auswählen)', () => v128ChooseUpload(queue.owner, queue)),
        btn('Sitzung verwerfen und neu starten', () => v128RestartUpload(queue).catch(err => alert(err.message))),
      ));
      box.append(status);
    }
  }
  const legacy = TriplineV0128.pendingLegacyFiles(data);
  if (legacy.length) {
    box.append(e('p', `${legacy.length} eingebettete Altdatei(en) belegen noch Browser-Speicher. Erst nach erfolgreichem Einzelupload werden sie lokal aus dem Tresor entfernt.`, 'notice'));
    box.append(btn('Nächste Altdatei migrieren', v128MigrateLegacyFiles));
  }
  for (const file of data.remoteFiles) {
    const rowBox = e('div', undefined, 'entry');
    rowBox.append(e('b', file.name), e('p', `${(file.size / (1024 * 1024)).toFixed(2)} MiB · verschlüsselt · OneDrive`));
    rowBox.append(row(
      btn('Herunterladen / entschlüsseln', () => v128DownloadFile(file.id).catch(err => alert('Datei nicht verfügbar: ' + err.message))),
      btn('OneDrive-Datei löschen', () => v128DeleteFile(file).catch(err => alert('Löschen fehlgeschlagen: ' + err.message))),
    ));
    box.append(rowBox);
  }
  if (!data.remoteFiles.length && !data.remoteFileQueues.length) box.append(e('p', 'Noch keine Dateien im separaten Dateispeicher.', 'hint'));
  parent.append(box);
}

function v128AttachDocument(doc) {
  v128ChooseUpload({ kind: 'document', id: doc.id });
}

function documentList(view) {
  const p = panel('Unterlagen · OneDrive');
  p.append(e('p', 'Anhänge werden Ende-zu-Ende mit einem pro Datei erzeugten AES-GCM-Schlüssel verschlüsselt, bevor sie OneDrive erreichen. Nur Dateimetadaten und verschlüsselt verpackte Dateischlüssel liegen im bestehenden AES-GCM-Vault.', 'hint'), btn('+ Unterlage', addDocument));
  for (const doc of data.docs) {
    const file = data.remoteFiles.find(item => item.id === doc.fileRef);
    const box = e('div', undefined, 'entry');
    box.append(e('h3', doc.name), e('p', `${doc.category || 'Unterlage'} · ${file ? `${(file.size / (1024 * 1024)).toFixed(2)} MiB · OneDrive verschlüsselt` : doc.legacyPendingUpload ? 'Eingebettete Altdatei – Migration erforderlich' : 'Keine Datei'}`));
    box.append(row(
      btn(file ? 'Datei ersetzen (neue Kopie)' : 'Datei zu OneDrive hinzufügen', () => v128AttachDocument(doc)),
      ...(file ? [btn('Datei öffnen', () => v128DownloadFile(file.id).catch(err => alert(err.message)))] : []),
      btn('Bearbeiten', async () => {
        const value = await formDialog('Unterlage bearbeiten', [
          { key: 'name', label: 'Titel', value: doc.name },
          { key: 'category', label: 'Kategorie', value: doc.category },
          { key: 'tripId', label: 'Reise-ID', value: doc.tripId },
          { key: 'bookingId', label: 'Buchungs-ID', value: doc.bookingId },
        ]);
        if (value) await edit(() => Object.assign(doc, value));
      }),
      btn('Verknüpfung entfernen', () => edit(() => {
        if (!confirm('Nur die Verknüpfung und Metadaten entfernen? Die verschlüsselte OneDrive-Datei bleibt erhalten.')) return false;
        data.docs = data.docs.filter(item => item.id !== doc.id);
      })),
    ));
    p.append(box);
  }
  v128RemoteFilesPanel(p);
  view.append(p);
}

function v128AttachDiaryPhoto(entry) {
  v128ChooseUpload({ kind: 'diary', id: entry.id });
}

function v128DiaryEdit(entry) {
  const current = entry || {};
  richDialog(entry ? 'Tagebucheintrag bearbeiten' : 'Neuer Tagebucheintrag', current.text || '').then(async html => {
    if (html === null) return;
    const value = await formDialog(entry ? 'Tagebuchdaten bearbeiten' : 'Neuer Tagebucheintrag', [
      { key: 'title', label: 'Titel', value: current.title || '' },
      { key: 'start', label: 'Beginn', type: 'date', value: current.start || today() },
      { key: 'end', label: 'Ende', type: 'date', value: current.end || current.start || today() },
      { key: 'country', label: 'Länder', value: current.country || '' },
      { key: 'places', label: 'Orte', value: current.places || '' },
      { key: 'linkedDay', label: 'Timeline-Tag (optional)', type: 'date', value: current.linkedDay || (current.start === current.end ? current.start : '') },
    ]);
    if (!value) return;
    if (!value.title.trim() || !value.start || !value.end || value.end < value.start) return alert('Titel und gültigen Zeitraum eingeben.');
    await edit(() => {
      if (entry) Object.assign(entry, { ...value, text: html });
      else data.diary.push({ id: crypto.randomUUID(), ...value, text: html, photos: [], placeIds: [] });
    });
  }).catch(err => alert('Tagebucheintrag konnte nicht gespeichert werden: ' + err.message));
}

function v128Diary(view) {
  const p = panel('Tagebuch & Erinnerungen');
  p.append(e('p', 'Chronologische Tage und Zeiträume mit Rich-Text, Orten, Ländern, Bildern, Timeline-Verknüpfungen, Export und verschlüsselter OneDrive-Synchronisierung.', 'hint'), btn('+ Tagebucheintrag', () => v128DiaryEdit()));
  const entries = [...data.diary].sort((a, b) => String(a.start).localeCompare(String(b.start)) || String(a.title).localeCompare(String(b.title)));
  for (const entry of entries) {
    const card = e('article', undefined, 'entry highlight diary-entry');
    card.id = 'diary-' + entry.id;
    if (entry.linkedDay) card.append(btn('Timeline öffnen · ' + dateLabel(entry.linkedDay), () => {
      tab = 'Timeline';
      timelineAnchor = entry.linkedDay;
      pastRange = 0;
      range = 30;
      render();
      requestAnimationFrame(() => document.getElementById('date-' + entry.linkedDay)?.scrollIntoView({ block: 'start' }));
    }));
    card.append(e('h3', entry.title), e('p', `${entry.start} bis ${entry.end} · ${entry.country || 'Land nicht angegeben'} · ${entry.places || 'Keine Orte'}`));
    card.append(renderRich(entry.text || ''));
    const gallery = e('div', undefined, 'diary-gallery');
    for (const photo of entry.photos || []) {
      if (photo.fileId) {
        const imageBox = e('div', undefined, 'diary-photo');
        const thumbnail = e('img');
        thumbnail.alt = photo.name || 'Tagebuchfoto';
        thumbnail.loading = 'lazy';
        v128CachedPreview(photo.fileId, thumbnail);
        const image = e('button', photo.name || 'Bild herunterladen');
        image.className = 'diary-photo-link';
        image.onclick = () => v128DownloadFile(photo.fileId).catch(err => alert('Bild nicht verfügbar: ' + err.message));
        imageBox.append(thumbnail, image, btn('OneDrive-Datei löschen', () => v128DeleteDiaryPhoto(entry, photo).catch(err => alert(err.message))));
        gallery.append(imageBox);
      } else if (photo.data) {
        const imageBox = e('div', undefined, 'diary-photo');
        const image = e('img');
        image.src = photo.data;
        image.alt = photo.name || 'Erinnerungsfoto';
        imageBox.append(image, btn('Altbild aus Eintrag entfernen', () => v128DeleteDiaryPhoto(entry, photo).catch(err => alert(err.message))));
        gallery.append(imageBox);
      }
    }
    if (entry.photo) {
      const image = e('img');
      image.src = entry.photo;
      image.alt = 'Erinnerungsfoto';
      gallery.append(image);
    }
    card.append(gallery, row(
      btn('Bild hinzufügen', () => v128AttachDiaryPhoto(entry)),
      btn('Bearbeiten', () => v128DiaryEdit(entry)),
      btn('HTML exportieren / teilen', () => v128ExportDiary(entry)),
      btn('Löschen', () => edit(() => {
        if (!confirm('Tagebucheintrag und Bildverknüpfungen entfernen? OneDrive-Dateien bleiben bis zum gesonderten Löschen erhalten.')) return false;
        data.diary = data.diary.filter(item => item.id !== entry.id);
      })),
    ));
    p.append(card);
  }
  if (!entries.length) p.append(e('p', 'Noch keine Erinnerungen.', 'hint'));
  view.append(p);
}

function v128NoteImage(day) {
  v128ChooseUpload({ kind: 'note', id: crypto.randomUUID(), day });
}

function v128DayCard(parent, day, trip) {
  v128LegacyDayCard(parent, day, trip);
  const box = parent.lastElementChild;
  for (const oldEntry of box.querySelectorAll('.entry.highlight')) {
    if (oldEntry.textContent.startsWith('Reisetagebuch:')) oldEntry.remove();
  }
  for (const entry of data.diary.filter(item => item.linkedDay === day || (item.start <= day && item.end >= day))) {
    const linked = e('button', `Reisetagebuch · ${entry.title} · ${entry.places || ''}`);
    linked.className = 'entry highlight linked-diary';
    linked.onclick = () => {
      tab = 'Tagebuch';
      render();
      requestAnimationFrame(() => document.getElementById('diary-' + entry.id)?.scrollIntoView({ block: 'center' }));
    };
    box.append(linked);
  }
  const noteTile = [...box.querySelectorAll('.tile')].find(tile => tile.querySelector('b')?.textContent === 'Notizen');
  if (!noteTile) return;
  noteTile.querySelectorAll('.day-note-image').forEach(image => image.remove());
  noteTile.querySelectorAll('button').forEach(button => {
    if (button.textContent === 'Bild hinzufügen') button.remove();
  });
  const record = data.days[day] || {};
  for (const photo of record.noteImages || []) {
    if (photo.fileId) {
      const thumbnail = e('img');
      thumbnail.alt = photo.name || 'Tagesnotizbild';
      thumbnail.loading = 'lazy';
      thumbnail.className = 'day-note-image';
      v128CachedPreview(photo.fileId, thumbnail);
      const image = btn('Bild öffnen · ' + (photo.name || 'Notizbild'), () =>
        v128DownloadFile(photo.fileId).catch(err => alert('Bild nicht verfügbar: ' + err.message)));
      image.className = 'note-photo-link';
      noteTile.append(thumbnail, image);
    } else if (photo.data) {
      const image = e('img');
      image.src = photo.data;
      image.alt = photo.name || 'Bild in Tagesnotiz';
      image.className = 'day-note-image';
      noteTile.append(image);
    }
  }
  noteTile.append(btn('Bild zu OneDrive hinzufügen', () => v128NoteImage(day)));
}

function v128BookingEdit(item, draft = null, initialFile = null) {
  const overlay = e('div', undefined, 'overlay');
  const box = e('form', undefined, 'dialog bookingdialog');
  box.append(e('h2', item ? 'Buchung bearbeiten' : 'Neue Buchung'));
  const fields = [
    ['type', 'Buchungsart', 'select', ['Hotel', 'Flug', 'Bahn', 'Bus', 'Mietwagen', 'Ticket']],
    ['name', 'Unterkunft / Anbieter', 'text'], ['place', 'Ort / Route', 'text'], ['country', 'Land', 'text'],
    ['start', 'Beginn / Check-in', 'date'], ['end', 'Ende / Check-out', 'date'], ['reference', 'Buchungsnummer', 'text'],
    ['price', 'Preis', 'number'], ['currency', 'Währung', 'select', ['EUR', 'USD', 'JPY', 'GBP']],
    ['tripId', 'Reise', 'select', [['', 'Keine Reise'], ...data.trips.map(trip => [trip.id, trip.name])]],
    ['documentId', 'Vorhandene Unterlage', 'select', [['', 'Keine'], ...data.docs.map(doc => [doc.id, doc.name])]],
  ];
  const inputs = {};
  for (const [field, label, type, choices] of fields) {
    const wrapper = e('label', label);
    const input = e(type === 'select' ? 'select' : 'input');
    input.name = field;
    if (type !== 'select') input.type = type;
    if (type === 'select') for (const choice of choices) {
      const [value, name] = Array.isArray(choice) ? choice : [choice, choice];
      input.add(new Option(name, value));
    }
    input.value = item?.[field] ?? draft?.[field] ?? (field === 'start' ? today() : field === 'end' ? addDay(today(), 1) : field === 'type' ? 'Hotel' : field === 'currency' ? 'EUR' : '');
    wrapper.append(input);
    box.append(wrapper);
    inputs[field] = input;
  }
  const label = e('label', 'Buchungsbestätigung – Datei wird verschlüsselt in OneDrive gespeichert');
  const file = e('input');
  file.type = 'file';
  file.accept = '*/*';
  label.append(file);
  box.append(label);
  const status = e('p', '', 'hint');
  box.append(status, row(btn('Abbrechen', () => overlay.remove()), e('button', 'Buchung speichern')));
  box.lastElementChild.firstElementChild.type = 'button';
  box.lastElementChild.lastElementChild.type = 'submit';
  overlay.append(box);
  document.body.append(overlay);
  box.onsubmit = async event => {
    event.preventDefault();
    const value = Object.fromEntries(Object.entries(inputs).map(([field, input]) => [field, input.value]));
    if (!value.name.trim() || !value.start || !value.end || value.end < value.start) return alert('Name und gültigen Zeitraum eingeben.');
    const attachment = file.files?.[0] || initialFile;
    try {
      status.textContent = 'Buchung wird gespeichert …';
      let booking;
      await edit(() => {
        booking = { id: item?.id || crypto.randomUUID(), ...value };
        if (item) Object.assign(item, booking);
        else data.bookings.push(booking);
      });
      if (attachment) {
        let doc = data.docs.find(entry => entry.id === booking.documentId);
        if (!doc) {
          doc = { id: crypto.randomUUID(), name: attachment.name, category: value.type, tripId: value.tripId, bookingId: booking.id };
          await edit(() => data.docs.push(doc));
          await edit(() => { booking.documentId = doc.id; });
        }
        overlay.remove();
        v128ChooseUpload({ kind: 'document', id: doc.id }, null, () => {}, attachment);
        return;
      }
      overlay.remove();
    } catch (err) {
      status.textContent = 'Speichern fehlgeschlagen: ' + err.message;
    }
  };
}

function v128BackupPanel(container) {
  const section = e('section', undefined, 'security-section');
  section.append(e('h3', 'Tresor & Backups'), e('p', 'Backups enthalten den verschlüsselten Vault. OneDrive-Dateien bleiben separat verschlüsselt; ihre Dateischlüssel sind im Vault verschlüsselt verpackt. Ein Backup enthält keine Cloud-Dateien selbst.', 'hint'));
  section.append(row(
    btn('Verschlüsseltes Backup herunterladen', () => {
      const raw = localStorage.getItem(STORE);
      if (raw) download(new Blob([raw], { type: 'application/json' }), 'tripline-v0128-verschluesseltes-backup.json');
      else alert('Kein lokaler Tresor vorhanden.');
    }),
    btn('Backup wiederherstellen', () => {
      const input = e('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          const backup = JSON.parse(await file.text());
          TriplineV0128.validateBackup(backup);
          if (backup.salt !== b64(salt)) throw new Error('Das Backup verwendet einen anderen Tresorschlüssel. Entsperre erst den passenden Tresor.');
          const restored = JSON.parse(TD.decode(await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: un64(backup.iv) }, key, un64(backup.cipher),
          )));
          if (!confirm('Vor dem Ersetzen ein aktuelles verschlüsseltes Backup herunterladen. Hast du es gespeichert?')) return;
          const before = data;
          try {
            data = restored;
            migrate();
            await save();
          } catch (err) {
            data = before;
            throw err;
          }
          render();
          alert('Backup wiederhergestellt.');
        } catch (err) {
          alert('Backup-Wiederherstellung fehlgeschlagen: ' + err.message);
        }
      };
      input.click();
    }),
    btn('Tresor sperren', () => $('lock').click()),
  ));
  container.append(section);
}

function v128CloudSettings(view) {
  const p = panel('Sicherheit & Cloud');
  p.append(e('p', 'Vault-Kompatibilität: AES-GCM-Containerformat tripline098 bleibt unverändert. Neue Felder sind optional/additiv. Verschlüsselte OneDrive-Dateien werden separat verwaltet; Vault-Backups enthalten Metadaten und Schlüsselhüllen, keine Dateibytes.', 'hint'));
  p.append(row(
    btn('Face ID / Passkey einrichten', () => faceEnable().catch(err => alert(err.message))),
    btn('Verschlüsseltes Vault-Backup', () => {
      const raw = localStorage.getItem(STORE);
      if (raw) download(new Blob([raw], { type: 'application/json' }), 'tripline-v0128-verschluesseltes-backup.json');
    }),
  ));
  v128RemoteFilesPanel(p);
  cloud(p);
  view.append(p);
}

async function v128AddDiaryPhoto(entry) {
  return v128AttachDiaryPhoto(entry);
}

async function v128DeleteDiaryPhoto(entry, photo) {
  if (photo.fileId) {
    const record = data.remoteFiles.find(file => file.id === photo.fileId);
    if (record) return v128DeleteFile(record);
  }
  await edit(() => {
    entry.photos = (entry.photos || []).filter(item => item !== photo);
    if (entry.photo === photo.data) delete entry.photo;
  });
}

async function v128MoveDay(from, to) {
  const result = TriplineV0128.moveDay(data, from, to, false);
  return result;
}

const v128LegacyDayCard = dayCard;
dayCard = v128DayCard;
bookingEdit = v128BookingEdit;
attachDiaryPhoto = v128AddDiaryPhoto;
diaryEdit = v128DiaryEdit;
diary = v128Diary;
exportDiary = v128ExportDiary;
v127BackupPanel = v128BackupPanel;
v127Security = v128CloudSettings;
v127AttachDocument = v128AttachDocument;
window.addEventListener('online', () => {
  if (tab === 'Sicherheit & Cloud' && data) render();
});
