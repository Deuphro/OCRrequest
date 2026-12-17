'use strict';

const fs = require('fs');
const path = require('path');

const INDEX_FILE = 'index.json';

/**
 * Gère le stockage des résultats OCR (mêmes formats que la version serveur) :
 *   - <id>.json   : réponse complète de l'API (avec pages)
 *   - <id>.md     : Markdown extrait
 *   - index.json  : liste des entrées
 */
class ResultStore {
  constructor(dir) {
    this.dir = dir;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.indexFile = path.join(dir, INDEX_FILE);
    this.index = this._readIndex();
  }

  _readIndex() {
    try {
      if (fs.existsSync(this.indexFile)) {
        return JSON.parse(fs.readFileSync(this.indexFile, 'utf8'));
      }
    } catch (e) {
      console.error('Lecture index.json impossible :', e.message);
    }
    return [];
  }

  _saveIndex() {
    fs.writeFileSync(this.indexFile, JSON.stringify(this.index, null, 2), 'utf8');
  }

  list() {
    return this.index;
  }

  addEntry(entry) {
    this.index.unshift(entry);
    this._saveIndex();
  }

  getEntry(id) {
    return this.index.find((e) => e.id === id) || null;
  }

  updateEntry(id, patch) {
    const entry = this.getEntry(id);
    if (entry) {
      Object.assign(entry, patch);
      this._saveIndex();
    }
  }

  jsonPath(id) {
    return path.join(this.dir, id + '.json');
  }

  mdPath(id) {
    return path.join(this.dir, id + '.md');
  }

  getJson(id) {
    const p = this.jsonPath(id);
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
  }

  getMarkdown(id) {
    const p = this.mdPath(id);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  }

  saveFiles(id, resultJson, markdown) {
    fs.writeFileSync(this.jsonPath(id), JSON.stringify(resultJson, null, 2), 'utf8');
    fs.writeFileSync(this.mdPath(id), markdown, 'utf8');
  }

  remove(id) {
    let removedEntry = this.index.length;
    this.index = this.index.filter((e) => e.id !== id);
    const entryRemoved = this.index.length !== removedEntry;
    this._saveIndex();

    let fileRemoved = false;
    for (const p of [this.jsonPath(id), this.mdPath(id)]) {
      if (fs.existsSync(p)) {
        fs.unlinkSync(p);
        fileRemoved = true;
      }
    }
    return entryRemoved || fileRemoved;
  }
}

module.exports = ResultStore;
