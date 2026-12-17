const fs = require('fs');
const path = require('path');
const https = require('https');

const ALBERT_API_URL = 'https://albert.api.etalab.gouv.fr/v1/chat/completions';

/**
 * Envoie une image (.jpg, .jpeg, .png, .webp) à l'API Albert OCR.
 *
 * @param {string} imagePath - Chemin vers le fichier image
 * @param {object} options
 * @param {string} options.model - Modèle OCR (défaut: lightonocr)
 * @param {boolean} options.includeImageBase64 - Inclure l'image base64 dans la réponse
 * @param {string} options.apiKey - Clé API Albert (défaut: process.env.ALBERT_API_KEY)
 * @returns {Promise<object>} Réponse JSON de l'API
 */
function ocrImage(imagePath, options = {}) {
  const {
    model = 'lightonocr-3-4b',
    includeImageBase64 = false,
    apiKey = process.env.ALBERT_API_KEY,
  } = options;

  if (!apiKey) {
    throw new Error(
      'ALBERT_API_KEY est manquante. Définissez la variable d\'environnement ALBERT_API_KEY.'
    );
  }

  const ext = path.extname(imagePath).toLowerCase();
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  const mime = mimeTypes[ext] || 'application/octet-stream';

  if (!fs.existsSync(imagePath)) {
    throw new Error(`Fichier introuvable : ${imagePath}`);
  }

  // Lecture du fichier et encodage base64 → data URL
  const fileBuffer = fs.readFileSync(imagePath);
  const base64 = fileBuffer.toString('base64');
  const dataUrl = `data:${mime};base64,${base64}`;

  const payload = JSON.stringify({
    model,
    messages: [
      { role: 'user', content: [
      { type: 'text', text: 'Extrais tout le texte de cette image en conservant la mise en forme. Réponds uniquement en Markdown.' },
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
          Authorization: `Bearer ${apiKey}`,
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
            reject(new Error(`Erreur HTTP ${res.statusCode}: ${data}`));
            return;
          }
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices && parsed.choices[0] && parsed.choices[0].message ? (parsed.choices[0].message.content || '') : '';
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

// Utilisation en ligne de commande
async function main() {
  const imageFile = process.argv[2];
  const modelName = process.argv[3] || 'lightonocr';

  if (!imageFile) {
    console.error('Usage: node albert_ocr.js <image.jpg> [modèle]');
    process.exit(1);
  }

  try {
    const result = await ocrImage(imageFile, { model: modelName });

    console.log('ID OCR :', result.id);
    console.log('Modèle :', result.model);

    for (const page of result.pages || []) {
      console.log(`\n--- Page ${page.index} ---`);
      console.log(page.markdown || '');
    }
  } catch (err) {
    console.error('Erreur :', err.message);
    process.exit(1);
  }
}

main();
