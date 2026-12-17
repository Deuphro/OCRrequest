'use strict';

// ---------------------------------------------------------------- Références DOM
const dropZone = document.getElementById('dropZone');
const selectBtn = document.getElementById('selectBtn');
const fileList = document.getElementById('fileList');
const alertBox = document.getElementById('alert-box');
const keyStatus = document.getElementById('keyStatus');
const versionLabel = document.getElementById('versionLabel');
const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const apiKeyInput = document.getElementById('apiKeyInput');
const modelInput = document.getElementById('modelInput');
const resultsDirInput = document.getElementById('resultsDirInput');
const encryptionNote = document.getElementById('encryptionNote');
const toggleKeyBtn = document.getElementById('toggleKeyBtn');
const browseDirBtn = document.getElementById('browseDirBtn');
const cancelSettings = document.getElementById('cancelSettings');
const saveSettingsBtn = document.getElementById('saveSettings');

let currentSettings = null;
let busy = false;

// ---------------------------------------------------------------- Aides
function showAlert(msg, isError) {
  alertBox.textContent = msg;
  alertBox.style.display = 'block';
  alertBox.style.background = isError ? '#fee2e2' : '#dcfce7';
  alertBox.style.borderColor = isError ? '#fca5a5' : '#86efac';
  alertBox.style.color = isError ? '#991b1b' : '#166534';
  clearTimeout(showAlert._t);
  showAlert._t = setTimeout(function () { alertBox.style.display = 'none'; }, 6000);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text == null ? '' : text);
  return div.innerHTML;
}

// ---------------------------------------------------------------- Réglages
async function refreshSettings() {
  try {
    currentSettings = await window.api.getSettings();
  } catch (err) {
    showAlert('Impossible de lire les réglages : ' + err.message, true);
    return;
  }
  const s = currentSettings;
  if (versionLabel) versionLabel.textContent = 'v' + s.appVersion;
  keyStatus.classList.remove('ok', 'ko', 'warn');
  if (s.hasApiKey) {
    keyStatus.classList.add(s.encrypted ? 'ok' : 'warn');
    keyStatus.textContent = s.encrypted
      ? '🔑 Clé API configurée (chiffrée)'
      : '🔑 Clé API configurée (⚠ non chiffrée)';
  } else {
    keyStatus.classList.add('ko');
    keyStatus.textContent = '❌ Clé API manquante';
  }
  modelInput.value = s.model || '';
  resultsDirInput.value = s.resultsDir || '';
}

// ---------------------------------------------------------------- Résultats
async function loadResults() {
  try {
    const list = await window.api.listResults();
    renderList(Array.isArray(list) ? list : []);
  } catch (err) {
    showAlert('Erreur lors du chargement des résultats : ' + err.message, true);
  }
}

function renderList(list) {
  if (!list.length) {
    fileList.innerHTML = '<div class="empty">Aucun fichier scanné pour le moment.</div>';
    return;
  }
  fileList.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const item of list) frag.appendChild(cardFor(item));
  fileList.appendChild(frag);
}

function cardFor(item) {
  const card = document.createElement('div');
  card.className = 'card';
  card.dataset.id = item.id;

  const top = document.createElement('div');
  top.className = 'header';

  const left = document.createElement('div');
  left.style.minWidth = '0';
  const h3 = document.createElement('h3');
  h3.textContent = item.filename;
  h3.title = item.filename;
  const meta = document.createElement('div');
  meta.className = 'meta';
  const date = new Date(item.createdAt).toLocaleString('fr-FR');
  const dateSpan = document.createElement('span');
  dateSpan.textContent = date;
  const modelSpan = document.createElement('span');
  modelSpan.textContent = item.model || '';
  const badge = document.createElement('span');
  badge.id = 'badge-' + item.id;
  badge.className = 'badge ' + (item.status || '');
  badge.textContent = item.status === 'processing' ? 'Traitement en cours…' : item.status;
  meta.appendChild(dateSpan);
  meta.appendChild(modelSpan);
  meta.appendChild(badge);
  left.appendChild(h3);
  left.appendChild(meta);

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.id = 'actions-' + item.id;
  fillActions(actions, item);

  top.appendChild(left);
  top.appendChild(actions);
  card.appendChild(top);

  const section = document.createElement('div');
  section.className = 'md-section';
  section.id = 'md-' + item.id;
  const h4 = document.createElement('h4');
  h4.textContent = 'Contenu Markdown';
  const pre = document.createElement('pre');
  pre.id = 'md-content-' + item.id;
  pre.textContent = 'Chargement…';
  section.appendChild(h4);
  section.appendChild(pre);
  card.appendChild(section);

  return card;
}

function fillActions(el, item) {
  el.innerHTML = '';
  function mk(label, cls, fn) {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', fn);
    el.appendChild(b);
  }
  if (item.status === 'success') {
    mk('Voir le Markdown', 'btn-view-md', () => toggleMD(item.id));
    mk('Télécharger .md', 'btn-download', () => downloadMD(item.id));
    mk('Supprimer', 'btn-delete', () => deleteResult(item.id));
  } else if (item.status === 'error') {
    const err = document.createElement('span');
    err.className = 'badge error';
    err.textContent = 'Erreur : ' + (item.error || 'inconnue');
    el.appendChild(err);
    mk('Supprimer', 'btn-delete', () => deleteResult(item.id));
  } else {
    const sp = document.createElement('span');
    sp.className = 'badge processing';
    sp.innerHTML = '<span class="spinner"></span>Traitement…';
    el.appendChild(sp);
  }
}

function updateCard(item) {
  const card = fileList.querySelector('.card[data-id="' + item.id + '"]');
  if (!card) { loadResults(); return; }
  const actionsEl = document.getElementById('actions-' + item.id);
  if (actionsEl) fillActions(actionsEl, item);
  const badge = document.getElementById('badge-' + item.id);
  if (badge) {
    badge.className = 'badge ' + (item.status || '');
    badge.textContent = item.status === 'processing'
      ? 'Traitement en cours…'
      : item.status === 'success' ? 'succès' : 'erreur';
  }
}

// ---------------------------------------------------------------- Actions résultats
async function toggleMD(id) {
  const section = document.getElementById('md-' + id);
  if (!section) return;
  if (section.classList.contains('visible')) {
    section.classList.remove('visible');
    return;
  }
  const pre = document.getElementById('md-content-' + id);
  try {
    const data = await window.api.getResult(id);
    const pages = (data && data.pages) || [];
    const md = pages.map((p, i) => '# Page ' + (p.index !== undefined ? p.index : i + 1) + '\n\n' + (p.markdown || '')).join('\n\n---\n\n');
    if (pre) pre.textContent = md || '(aucune page retournée)';
  } catch (err) {
    if (pre) pre.textContent = 'Erreur : ' + err.message;
  }
  section.classList.add('visible');
}

async function downloadMD(id) {
  try {
    const r = await window.api.downloadMd(id);
    if (!r) return;
    if (r.saved) {
      const open = confirm('Fichier enregistré :\n' + r.filePath + '\n\nOuvrir son emplacement ?');
      if (open) window.api.revealFile(r.filePath);
    } else if (r.error) {
      showAlert("Échec de l'enregistrement : " + r.error, true);
    }
  } catch (err) {
    showAlert('Erreur : ' + err.message, true);
  }
}

async function deleteResult(id) {
  if (!confirm('Supprimer ce résultat ?')) return;
  try {
    await window.api.deleteResult(id);
    loadResults();
  } catch (err) {
    showAlert('Erreur suppression : ' + err.message, true);
  }
}

// ---------------------------------------------------------------- Scan
async function scanPaths(paths) {
  if (!paths.length) return;
  if (busy) { showAlert('Un traitement est déjà en cours.', true); return; }
  busy = true;
  dropZone.classList.add('disabled');
  try {
    const results = await window.api.scan(paths);
    for (const r of results) {
      if (r.status === 'error') {
        showAlert('Erreur sur ' + r.filename + ' : ' + (r.error || 'inconnue'), true);
      }
    }
  } catch (err) {
    showAlert('Erreur interne : ' + err.message, true);
  } finally {
    busy = false;
    dropZone.classList.remove('disabled');
    loadResults();
  }
}

dropZone.addEventListener('click', async () => {
  if (busy) return;
  const paths = await window.api.selectFiles();
  await scanPaths(paths);
});
selectBtn.addEventListener('click', async () => {
  const paths = await window.api.selectFiles();
  await scanPaths(paths);
});
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (!busy) dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (busy) return;
  const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
  const paths = files.map((f) => window.api.getPathForFile(f)).filter(Boolean);
  await scanPaths(paths);
});

// ---------------------------------------------------------------- Modale réglages
function openSettings() {
  if (!currentSettings) return;
  apiKeyInput.value = '';
  modelInput.value = currentSettings.model || '';
  resultsDirInput.value = currentSettings.resultsDir || '';
  const note = encryptionNote;
  note.style.display = 'block';
  if (currentSettings.hasApiKey) {
    if (currentSettings.encrypted) {
      note.className = 'ok';
      note.textContent = '✅ Clé actuelle : configurée et chiffrée avec Windows.';
    } else {
      note.className = 'warn';
      note.textContent = '⚠️ Clé actuelle enregistrée sans chiffrement système. Recollez-la pour l\'activer.';
    }
  } else {
    note.className = 'warn';
    note.textContent = '❌ Aucune clé configurée : collez la clé API pour activer les scans.';
  }
  settingsModal.classList.add('visible');
}
function closeSettings() { settingsModal.classList.remove('visible'); }

settingsBtn.addEventListener('click', openSettings);
cancelSettings.addEventListener('click', closeSettings);
settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) closeSettings(); });

toggleKeyBtn.addEventListener('click', () => {
  const show = apiKeyInput.type === 'password';
  apiKeyInput.type = show ? 'text' : 'password';
  toggleKeyBtn.textContent = show ? '🙈' : '👁';
});

browseDirBtn.addEventListener('click', async () => {
  const dir = await window.api.browseResultsDir();
  if (dir) resultsDirInput.value = dir;
});

saveSettingsBtn.addEventListener('click', async () => {
  const payload = { model: modelInput.value, resultsDir: resultsDirInput.value };
  if (apiKeyInput.value) payload.apiKey = apiKeyInput.value;
  try {
    await window.api.saveSettings(payload);
    closeSettings();
    await refreshSettings();
    loadResults();
    showAlert('Réglages enregistrés.', false);
  } catch (err) {
    showAlert('Erreur lors de la sauvegarde : ' + err.message, true);
  }
});

// ---------------------------------------------------------------- Initialisation
window.api.onScanProgress((item) => { if (item) updateCard(item); });
refreshSettings();
loadResults();


