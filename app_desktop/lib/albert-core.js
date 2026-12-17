'use strict';

const https = require('https');

const ALBERT_API_URL = 'https://albert.api.etalab.gouv.fr/v1/chat/completions';
const DEFAULT_MODEL = 'lightonocr-3-4b';
const OCR_PROMPT =
  'Extrais tout le texte de cette image en conservant la mise en forme. Réponds uniquement en Markdown.';

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

/**
 * Envoie une image (données brutes encodées en base64) à l'API Albert OCR.
 *
 * @param {string} base64   - Contenu du fichier image encodé en base64
 * @param {string} mime     - Type MIME (image/jpeg, image/png, ...)
 * @param {string} apiKey   - Clé API Albert (Bearer)
 * @param {string} model    - Modèle OCR (défaut : lightonocr-3-4b)
 * @returns {Promise<object>} Réponse JSON de l'API, avec le champ `pages` normalisé.
 */
function ocrBase64(base64, mime, apiKey, model) {
  if (model === undefined || model === null || model === '') {
    model = DEFAULT_MODEL;
  }
  if (!apiKey) {
    return Promise.reject(
      new Error("La clé API Albert n'est pas configurée. Ouvrez les Réglages pour la saisir.")
    );
  }

  const dataUrl = 'data:' + mime + ';base64,' + base64;
  const payload = JSON.stringify({
    model: model,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: OCR_PROMPT },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
    max_tokens: 4096,
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      ALBERT_API_URL,
      {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(
              new Error('Erreur HTTP ' + res.statusCode + ' : ' + data.slice(0, 500))
            );
            return;
          }
          try {
            const parsed = JSON.parse(data);
            const content =
              parsed.choices && parsed.choices[0] && parsed.choices[0].message
                ? parsed.choices[0].message.content || ''
                : '';
            parsed.pages = content ? [{ index: 0, markdown: content }] : [];
            resolve(parsed);
          } catch (err) {
            resolve(data);
          }
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

module.exports = { ocrBase64, DEFAULT_MODEL, MIME_TYPES };
