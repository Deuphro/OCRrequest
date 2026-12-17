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
