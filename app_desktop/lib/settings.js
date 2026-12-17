'use strict';

const fs = require('fs');
const path = require('path');
const { safeStorage } = require('electron');

const FILE_NAME = 'settings.json';

/**
 * Stocke les réglages de l'application (clé API, modèle, dossier de résultats)
 * dans le répertoire de données utilisateur d'Electron.
 *
 * La clé API est chiffrée avec le chiffrement système (DPAPI sur Windows)
 * via safeStorage quand il est disponible.
 */
class SettingsStore {
  constructor(userDataDir) {
    this.filePath = path.join(userDataDir, FILE_NAME);
    this.data = {
      apiKey: '',
      encrypted: false,
      model: null,
      resultsDir: '',
    };
    this.load();
  }

  load() {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (raw.apiKeyEnc) {
        try {
          if (safeStorage.isEncryptionAvailable() && raw.encrypted) {
            this.data.apiKey = safeStorage.decryptString(
              Buffer.from(raw.apiKeyEnc, 'base64')
            );
            this.data.encrypted = true;
          } else {
            this.data.apiKey = Buffer.from(raw.apiKeyEnc, 'base64').toString('utf8');
            this.data.encrypted = false;
          }
        } catch (e) {
          this.data.apiKey = '';
          this.data.encrypted = false;
        }
      }
      if (typeof raw.model === 'string' && raw.model.trim()) {
        this.data.model = raw.model.trim();
      }
      if (typeof raw.resultsDir === 'string' && raw.resultsDir.trim()) {
        this.data.resultsDir = raw.resultsDir.trim();
      }
    } catch (e) {
      console.error('Lecture des réglages impossible :', e.message);
    }
  }

  /**
   * Met à jour uniquement les champs fournis.
   * @param {object} changes - { apiKey?, model?, resultsDir? } (apiKey '' = effacer)
   */
  save(changes) {
    if (!fs.existsSync(path.dirname(this.filePath))) {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    }

    const out = {};
    let current = {};
    if (fs.existsSync(this.filePath)) {
      try {
        current = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      } catch (e) {
        current = {};
      }
    }

    if (changes.apiKey !== undefined) {
      if (changes.apiKey) {
        if (safeStorage.isEncryptionAvailable()) {
          out.apiKeyEnc = safeStorage
            .encryptString(changes.apiKey)
            .toString('base64');
          out.encrypted = true;
        } else {
          out.apiKeyEnc = Buffer.from(changes.apiKey, 'utf8').toString('base64');
          out.encrypted = false;
        }
        this.data.apiKey = changes.apiKey;
        this.data.encrypted = out.encrypted;
      } else {
        out.apiKeyEnc = '';
        out.encrypted = false;
        this.data.apiKey = '';
        this.data.encrypted = false;
      }
    } else if (current.apiKeyEnc !== undefined) {
      out.apiKeyEnc = current.apiKeyEnc;
      out.encrypted = !!current.encrypted;
    }

    if (changes.model !== undefined) {
      const model = changes.model.trim();
      if (model) {
        out.model = model;
        this.data.model = model;
      }
    } else if (current.model !== undefined) {
      out.model = current.model;
    }

    if (changes.resultsDir !== undefined) {
      const dir = changes.resultsDir.trim();
      out.resultsDir = dir;
      this.data.resultsDir = dir;
    } else if (current.resultsDir !== undefined) {
      out.resultsDir = current.resultsDir;
    }

    fs.writeFileSync(this.filePath, JSON.stringify(out, null, 2), 'utf8');
    return this.public;
  }

  get apiKey() {
    return this.data.apiKey;
  }

  get model() {
    return this.data.model || require('./albert-core').DEFAULT_MODEL;
  }

  get resultsDir() {
    return this.data.resultsDir;
  }

  get public() {
    return {
      hasApiKey: !!this.data.apiKey,
      encrypted: this.data.encrypted,
      model: this.model,
      resultsDir: this.data.resultsDir,
    };
  }
}

module.exports = SettingsStore;
