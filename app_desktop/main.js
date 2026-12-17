'use strict';

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { ocrBase64, MIME_TYPES } = require('./lib/albert-core');
const SettingsStore = require('./lib/settings');
const ResultStore = require('./lib/result-store');

let mainWindow = null;
let settings = null;
let store = null;

function defaultResultsDir() {
  return path.join(app.getPath('userData'), 'ocr_results');
}

function initStore(dir) {
  store = new ResultStore(dir && dir.trim() ? dir.trim() : defaultResultsDir());
}

function markdownFromPages(pages) {
  return (pages || [])
    .map((p) => '# Page ' + p.index + '\n\n' + (p.markdown || ''))
    .join('\n\n---\n\n');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 820,
    minHeight: 600,
    title: 'Albert OCR Desktop',
    autoHideMenuBar: true,
    backgroundColor: '#f5f7fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ---------------------------------------------------------------- IPC

function registerIpc() {
  // Réglages ------------------------------------------------------
  ipcMain.handle('settings:get', () => ({
    ...settings.public,
    resultsDir: store.dir,
    defaultResultsDir: defaultResultsDir(),
    appVersion: app.getVersion(),
  }));

  ipcMain.handle('settings:save', (event, payload) => {
    const changes = {};
    if (typeof payload.apiKey === 'string') changes.apiKey = payload.apiKey;
    if (typeof payload.model === 'string') changes.model = payload.model;
    if (typeof payload.resultsDir === 'string') changes.resultsDir = payload.resultsDir;

    settings.save(changes);
    if (changes.resultsDir !== undefined) {
      initStore(settings.resultsDir);
    }
    return settings.public;
  });

  ipcMain.handle('settings:browse', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: 'Choisir le dossier de résultats',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths.length) return null;
    return r.filePaths[0];
  });

  // Fichiers ------------------------------------------------------
  ipcMain.handle('dialog:selectFiles', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: 'Sélectionner des images à analyser',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
    });
    return r.canceled ? [] : r.filePaths;
  });

  ipcMain.handle('scan:files', async (event, paths) => {
    const results = [];
    for (const filePath of paths || []) {
      const filename = path.basename(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const id = crypto.randomUUID();
      const entry = {
        id: id,
        filename: filename,
        model: settings.model,
        status: 'processing',
        createdAt: new Date().toISOString(),
      };
      store.addEntry(entry);

      try {
        if (!fs.existsSync(filePath)) {
          throw new Error('Fichier introuvable : ' + filePath);
        }
        const base64 = fs.readFileSync(filePath).toString('base64');
        const result = await ocrBase64(base64, mime, settings.apiKey, settings.model);

        const pages = result.pages || [];
        const markdown = markdownFromPages(pages);
        store.saveFiles(id, result, markdown);
        store.updateEntry(id, {
          status: 'success',
          pages: pages.length,
          markdownPreview: (pages[0] && pages[0].markdown ? pages[0].markdown : '').slice(0, 200),
        });

        const item = { id: id, filename: filename, status: 'success', pages: pages.length };
        results.push(item);
        if (mainWindow) mainWindow.webContents.send('scan:progress', item);
      } catch (err) {
        store.updateEntry(id, { status: 'error', error: err.message });
        const item = { id: id, filename: filename, status: 'error', error: err.message };
        results.push(item);
        if (mainWindow) mainWindow.webContents.send('scan:progress', item);
      }
    }
    return results;
  });

  // Résultats -----------------------------------------------------
  ipcMain.handle('results:list', () => store.list());

  ipcMain.handle('result:get', (event, id) => store.getJson(id));

  ipcMain.handle('result:download', async (event, id) => {
    const markdown = store.getMarkdown(id);
    const entry = store.getEntry(id);
    let defaultName = id;
    if (entry && entry.filename) {
      defaultName = entry.filename.replace(/\.[^.]+$/, '') + '.md';
    } else {
      defaultName = id + '.md';
    }
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Enregistrer le Markdown',
      defaultPath: defaultName,
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    });
    if (r.canceled || !r.filePath) return { canceled: true, saved: false };

    if (!markdown) {
      return { canceled: false, saved: false, error: 'Aucun contenu Markdown pour ce résultat.' };
    }
    try {
      fs.writeFileSync(r.filePath, markdown, 'utf8');
      return { canceled: false, saved: true, filePath: r.filePath };
    } catch (err) {
      return { canceled: false, saved: false, error: err.message };
    }
  });

  ipcMain.handle('result:delete', (event, id) => ({ deleted: store.remove(id) }));

  ipcMain.handle('shell:reveal', (event, filePath) => {
    if (filePath && fs.existsSync(filePath)) shell.showItemInFolder(filePath);
    return true;
  });
}

// ---------------------------------------------------------------- Cycle de vie

const SMOKE_TEST = process.argv.includes('--smoke-test');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    settings = new SettingsStore(app.getPath('userData'));
    initStore(settings.resultsDir || defaultResultsDir());
    registerIpc();
    createWindow();

    if (SMOKE_TEST) {
      mainWindow.webContents.on('did-fail-load', (_e, code, desc) => {
        console.error('SMOKE_TEST: échec de chargement (' + code + ') ' + desc);
        app.exit(1);
      });
      mainWindow.webContents.on('did-finish-load', async () => {
        try {
          const rendererOk = await mainWindow.webContents.executeJavaScript(
            `new Promise((resolve) => {
              const started = Date.now();
              function check() {
                const status = document.getElementById('keyStatus');
                const done = status && status.textContent !== '…';
                if (done) return resolve({ api: typeof window.api === 'object' && typeof window.api.getSettings === 'function', status: status.textContent });
                if (Date.now() - started > 5000) return resolve({ api: !!window.api, status: status ? status.textContent : null, timeout: true });
                setTimeout(check, 100);
              }
              check();
            })`
          );
          console.log('SMOKE_TEST: fenêtre chargée OK - renderer=' + JSON.stringify(rendererOk));
          if (!rendererOk || !rendererOk.api) {
            console.error('SMOKE_TEST: window.api indisponible dans le renderer');
            app.exit(1);
            return;
          }
          setTimeout(() => app.quit(), 300);
        } catch (err) {
          console.error('SMOKE_TEST: erreur renderer : ' + err.message);
          app.exit(1);
        }
      });
      mainWindow.webContents.on('render-process-gone', (_e, details) => {
        console.error('SMOKE_TEST: rendu interrompu : ' + (details && details.reason));
        app.exit(1);
      });
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

