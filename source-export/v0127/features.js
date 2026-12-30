'use strict';

const V127_FILE_LIMIT = 1_000_000;
const V127_TOTAL_FILE_LIMIT = 1_200_000;
let v127Map = null;

function v127Wallet() {
  if (!data.wallet || !Array.isArray(data.wallet.participants) || data.wallet.participants.length !== 2) {
    data.wallet = { participants: ['Ich', 'Mitreisende'] };
  }
  return data.wallet;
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
  const input = e('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 12_000_000) {
      alert('Bitte ein Bild mit höchstens 12 MB auswählen.');
      return;
    }
    let url;
    try {
      url = URL.createObjectURL(file);
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error('Bild konnte nicht geöffnet werden'));
        image.src = url;
      });
      const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.78));
      if (!blob) throw new Error('Bild konnte nicht komprimiert werden');
      const encoded = b64(new Uint8Array(await blob.arrayBuffer()));
      await edit(() => {
        const record = (data.days[day] ??= {});
        record.noteImages ??= [];
        record.noteImages.push({ name: file.name, data: `data:image/jpeg;base64,${encoded}` });
      });
    } catch (err) {
      alert('Bild konnte nicht gespeichert werden: ' + err.message);
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  };
  input.click();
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
      if (file.size > 20_000_000) throw new Error('Backup ist größer als 20 MB');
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
  const input = e('input');
  input.type = 'file';
  input.accept = '.pdf,image/*,.txt,.eml,application/pdf,text/plain,message/rfc822';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const message = TriplineV0127.validateDocument(file, data.docs, doc.id, V127_FILE_LIMIT, V127_TOTAL_FILE_LIMIT);
    if (message) return alert(message);
    try {
      const encoded = b64(new Uint8Array(await file.arrayBuffer()));
      await edit(() => {
        doc.file = { name: file.name, type: file.type || 'application/octet-stream', data: encoded };
      });
    } catch (err) {
      alert('Datei konnte nicht gespeichert werden: ' + err.message);
    }
  };
  input.click();
}

function documentList(view) {
  const p = panel('Unterlagen');
  p.append(e('p', 'Anhänge bleiben im bestehenden verschlüsselten Tresor. Maximal 1 MB pro Datei und 1,2 MB Dateianhänge insgesamt, damit lokale Speicherung und verschlüsselte Backups handhabbar bleiben.', 'hint'), btn('+ Unterlage', addDocument));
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
