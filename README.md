# Albert OCR — extraction de texte via l'API Albert (LightOnOCR)

Ce dépôt contient plusieurs façons d'utiliser l'OCR d'images avec l'API
[Albert](https://albert.api.etalab.gouv.fr/v1/chat/completions) :

| Élément | Description |
|---|---|
| `albert_ocr.js` | Script en ligne de commande : `node albert_ocr.js image.jpg` |
| `albert_ocr_gui.js` + `interface.html` | Serveur web local (port 3000) + interface de scan |
| `demarrer_serveur.ps1` | Lance le serveur web depuis le partage réseau |
| `app_desktop/` | **Application desktop Windows (Electron)** — recommandé pour les collègues |

> Les résultats OCR (`ocr_results/`) sont volontairement exclus du dépôt
> (données générées). Voir `app_desktop/README.md` pour tout ce qui concerne
> l'appli desktop : configuration de la clé API, construction du `.exe`,
> dépannage.

## Distribution de l'application desktop

Dès que le dépôt est hébergé sur **GitHub**, un workflow automatique
(`.github/workflows/release.yml`) construit l'application pour les **trois
plateformes en parallèle** (Windows, macOS, Linux) à chaque `git push` :

- **Téléchargement direct après chaque build** : onglet *Actions* du dépôt →
  build le plus récent → section *Artifacts* → `Albert-OCR-Desktop (Windows)`,
  `(macOS)` ou `(Linux)`.
- **Page de téléchargement officielle pour les collègues** : il suffit de
  créer une **balise de version** et la *Release* est générée automatiquement
  avec tous les binaires joints (`.exe` Windows, `.zip` macOS,
  `.AppImage` Linux) :

  ```powershell
  git tag v1.0.0
  git push origin master --tags    # après le premier push du dépôt
  ```

  → GitHub publie alors une Release `v1.0.0` avec
  `Albert-OCR-Desktop-1.0.0.exe` en pièce jointe (lien `github.com/<user>/<repo>/releases`).

La clé API n'est **jamais** embarquée dans l'exe : chaque utilisateur colle la
sienne dans ⚙️ Réglages (stockée chiffrée sur son poste).
