# Albert OCR

> Extraction de texte (OCR) à partir d'images, propulsée par l'API
> [Albert (LightOnOCR)](https://albert.api.etalab.gouv.fr/v1/chat/completions).

![Build](https://github.com/Deuphro/OCRrequest/actions/workflows/release.yml/badge.svg)
![Version](https://img.shields.io/github/v/release/Deuphro/OCRrequest?sort=semver&color=blue)
![Plateformes](https://img.shields.io/badge/plateformes-Windows%20%7C%20macOS%20%7C%20Linux-4cc2ff)

---

**Albert OCR** convertit captures d'écran, scans et photos en **texte Markdown
exploitable**, en une ou plusieurs images traitées en série. Idéal pour
numériser des documents (factures, formulaires, articles…) directement depuis
son poste de travail.

## Sommaire

- [Modes d'utilisation](#-modes-dutilisation)
- [Fonctionnalités](#-fonctionnalités)
- [Démarrage rapide](#-démarrage-rapide)
- [Configuration de la clé API](#-configuration-de-la-clé-api)
- [Développement](#-développement)
- [Distribution des binaires](#-distribution-des-binaires)
- [Structure du dépôt](#-structure-du-dépôt)
- [Sécurité & vie privée](#-sécurité--vie-privée)
- [Licence](#-licence)

## 🧩 Modes d'utilisation

| Mode | Composants | Description |
|---|---|---|
| 🖥️ Desktop *(recommandé)* | [`app_desktop/`](app_desktop/README.md) | Application autonome **Windows, macOS, Linux** — glisser-déposer, historique, export Markdown |
| 🌐 Web local | [`albert_ocr_gui.js`](albert_ocr_gui.js) + [`interface.html`](interface.html) | Serveur HTTP local (port 3000) |
| ⌨️ CLI | [`albert_ocr.js`](albert_ocr.js) | `node albert_ocr.js image.jpg` → sortie Markdown |

## ✨ Fonctionnalités

- **OCR en série** : plusieurs images d'un coup, un fichier Markdown par document ;
- **Glisser-déposer** ou sélection de fichiers (`jpg`, `jpeg`, `png`, `webp`) ;
- **Historique des analyses** : aperçu, export `.md`, suppression ;
- **Paramétrage local** : modèle (défaut `lightonocr-3-4b`), dossier de résultats, clé API ;
- **Multi-plateforme** : binaires Windows, macOS et Linux générés automatiquement par CI ;
- **Aucune installation** sur le poste des utilisateurs finaux.

## 🚀 Démarrage rapide

### 1. Application desktop — recommandée

Téléchargez le binaire de votre plateforme depuis la section
**[Releases](https://github.com/Deuphro/OCRrequest/releases)** :

| Système | Fichier |
|---|---|
| Windows | `Albert-OCR-Desktop-<version>.exe` (portable) |
| macOS | `Albert-OCR-Desktop-<version>-mac.zip` |
| Linux | `Albert-OCR-Desktop-<version>-linux.AppImage` |

Double-cliquez, collez votre **clé API** dans ⚙️ *Réglages*, glissez vos
images : l'OCR se lance immédiatement.

📖 Guide complet (fonctionnement, stockage des données, sécurité, dépannage) :
[`app_desktop/README.md`](app_desktop/README.md)

### 2. Ligne de commande

```bash
ALBERT_API_KEY=ma-cle node albert_ocr.js image.jpg
```

> Sous PowerShell : `$env:ALBERT_API_KEY = "ma-cle"` puis
> `node albert_ocr.js image.jpg`.

### 3. Serveur web local (usage interne)

```powershell
powershell -ExecutionPolicy Bypass -File .\demarrer_serveur.ps1
# Puis ouvrez http://localhost:3000
```

Le script gère le montage du partage réseau, lance le serveur et donne accès
à l'historique commun (`ocr_results/`).

## 🔑 Configuration de la clé API

Une clé est requise pour interroger l'API Albert. Obtenez-la sur le
[portail Albert](https://albert.api.etalab.gouv.fr/), puis :

| Mode | Emplacement de la clé |
|---|---|
| Desktop | ⚙️ **Réglages** dans l'application — stockée **chiffrée** sur le poste (DPAPI Windows / Keychain macOS) |
| CLI & serveur web | Variable d'environnement `ALBERT_API_KEY` |

La clé n'est **jamais** stockée dans le dépôt ni embarquée dans les binaires
distribués.

## 🛠️ Développement

Prérequis : **Node.js ≥ 20** et **npm**.

```powershell
cd app_desktop
npm install
npm start          # lance l'application en mode développement
npm run dist       # construit le .exe portable Windows
npm run dist:mac   # construit le bundle macOS
npm run dist:linux # construit l'AppImage Linux
```

> ⚠️ `npm` et `electron-builder` fonctionnent mal sur des chemins en partage
> réseau (UNC) : travaillez depuis un disque local, ou utilisez
> `scripts\build-local.ps1` qui copie le projet, compile et rapatrie le
> résultat automatiquement.

## 📦 Distribution des binaires

Le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml)
construit automatiquement l'application pour **Windows, macOS et Linux**
(matrice de builds sur GitHub Actions) :

- **À chaque `git push` sur `master`** → les binaires sont disponibles en
  *artifacts* dans l'onglet **Actions** ;
- **À chaque balise `vX.Y.Z`** → une **Release GitHub** est publiée avec les
  trois binaires joints, prête à être donnée aux utilisateurs :

```powershell
git push origin master
git tag v1.0.0 && git push origin v1.0.0
```

→ Page de téléchargement : `https://github.com/Deuphro/OCRrequest/releases/latest`

## 🗂️ Structure du dépôt

| Chemin | Rôle |
|---|---|
| `.github/workflows/release.yml` | CI : build Windows / macOS / Linux + publication des Releases |
| `app_desktop/` | Application desktop Electron (interface, réglages, stockage) |
| `albert_ocr.js` | Module OCR partagé + script de ligne de commande |
| `albert_ocr_gui.js` / `interface.html` | Serveur web local + interface de scan |
| `demarrer_serveur.ps1` | Lancement du serveur web depuis un partage réseau |
| `ocr_results/` | Résultats générés — exclus du dépôt (données utilisateur) |

## 🔒 Sécurité & vie privée

- Aucun secret dans le dépôt : les clés API vivent sur le poste de chaque
  utilisateur, **chiffrées** ;
- Les images envoyées le sont **uniquement** vers `albert.api.etalab.gouv.fr` ;
- Binaires non signés : Windows SmartScreen et macOS Gatekeeper demandent une
  confirmation au premier lancement (comportement normal pour un outil
  distribué en interne).

## 📄 Licence

Distribué sous licence **MIT** — voir [LICENSE](LICENSE).

