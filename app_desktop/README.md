# Albert OCR Desktop

Application **desktop** (Windows, macOS, Linux) pour l'OCR d'images via l'API
[Albert (LightOnOCR)](https://albert.api.etalab.gouv.fr/v1/chat/completions).
Elle reprend les fonctions du serveur web `albert_ocr_gui.js` existant, mais
sans serveur ni navigateur : on double-clique sur l'application.

> Fait partie du dépôt [Albert OCR](../../README.md). La version la plus à jour
> est distribuée via la section [Releases](https://github.com/Deuphro/OCRrequest/releases).

## Fonctionnalités

- Fenêtre autonome (Electron) — aucune installation requise pour les collègues.
- **Glisser-déposer** d'images (jpg, jpeg, png, webp) ou **choix de fichiers**.
- **Clé API collée une seule fois** dans *⚙️ Réglages* et conservée d'un lancement
  à l'autre. Chiffrée avec le chiffrement Windows (DPAPI via `safeStorage`)
  quand c'est disponible.
- Liste des résultats avec aperçu du Markdown, téléchargement en `.md`, suppression.
- **Dossier de résultats configurable** (par défaut dans les données de
  l'application ; peut pointer vers un dossier partagé du réseau).
- Modèle configurable (défaut : `lightonocr-3-4b`).

## Installation du projet (développeur)

Node.js (v20+) et npm sont nécessaires. **Important** : le dossier d'origine est
sur un partage réseau (`\\10.8.0.1\...`), or `npm` et `electron-builder`
travaillent mal en chemin UNC. Deux solutions :

1. Copier le dossier `app_desktop` en local (ex. `C:\dev\app_desktop`), puis :
   ```powershell
   cd C:\dev\app_desktop
   npm install
   npm start          # lance l'application en mode dev
   ```
2. Ou utiliser le script de build autonome (voir ci-dessous) qui copie, installe
   et compile tout seul.

## Construction du .exe pour les collègues

Depuis le dossier **partagé** (chemin UNC), utilisez le script fourni :

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-local.ps1
```

Ce script :
1. copie le projet dans `%LOCALAPPDATA%\AlbertOCR_Desktop_build`,
2. y lance `npm install` puis `npm run dist`,
3. ramène le `.exe` portable dans `app_desktop\release\`.

Le fichier `Albert-OCR-Desktop-1.0.0.exe` est **portable** : les collègues n'ont
qu'à double-cliquer dessus (aucun Node.js ni installation requise).

> Alternative si vous travaillez déjà depuis un disque local :
> `npm install && npm run dist` directement dans `app_desktop`.

## Distribution automatique via GitHub Actions (recommandé)

Si le dépôt est hébergé sur GitHub, le workflow `.github/workflows/release.yml`
construit l'application pour les **trois plateformes en parallèle** (Windows,
macOS, Linux) sur des machines gérées par GitHub à chaque `git push` :

1. **Artifact** (onglet *Actions*) : un binaire par plateforme est joint à
   chaque build (`Albert-OCR-Desktop (Windows)`, `(macOS)`, `(Linux)`).
2. **Release** : poussez une balise de version, GitHub crée la page de
   téléchargement avec tous les binaires joints :

   ```powershell
   git tag v1.0.0
   git push origin master --tags
   ```

   → lien direct à donner aux collègues :
   `https://github.com/<compte>/<depot>/releases/latest`

Ce workflow ne nécessite aucun secret, aucune clé : il compile le code public
du dépôt ; la clé API reste uniquement côté utilisateur (⚙️ Réglages).

## Où sont stockées les données ?

Par défaut, chaque utilisateur a son propre dossier de données
(`C:\Users\<utilisateur>\AppData\Roaming\Albert OCR Desktop`) contenant :

| Élément | Fichier | Contenu |
|---|---|---|
| Réglages | `settings.json` | Clé API (chiffrée si DPAPI dispo), modèle, dossier de résultats |
| Résultats | `ocr_results\index.json` + `*.json` + `*.md` | Historique des scans et leur Markdown |

Vous pouvez choisir un autre dossier de résultats dans ⚙️ Réglages (ex. le
dossier partagé `...\OCRrequest\ocr_results` pour que l'équipe partage un même
historique).

## Sécurité

- La clé API n'est **jamais** affichée (champ mot de passe) et n'est envoyée
  qu'à `albert.api.etalab.gouv.fr`.
- Le chiffrement DPAPI lie le fichier `settings.json` au compte Windows :
  un autre utilisateur du poste ne peut pas le relire.
- Dans le pire des cas (chiffrement indisponible), la clé est stockée encodée
  en base64 et l'application l'affiche clairement (⚠) — recollez-la après avoir
  vérifié.

## Dépannage

| Problème | Cause / solution |
|---|---|
| « Clé API manquante » au scan | Ouvrez ⚙️ Réglages et collez la clé Albert. |
| `npm install` échoue en chemin UNC | Utilisez `scripts\build-local.ps1` ou travaillez depuis un disque local. |
| Le .exe est signalé par Windows SmartScreen | C'est un exécutable non signé : « Plus d'infos » → « Exécuter quand même ». |
| Résultats « introuvables » | Le dossier de résultats a changé : vérifiez ⚙️ Réglages. |

## Commandes utiles

```powershell
npm start   # lancer en mode développement
npm run dist  # builder le .exe portable (depuis un disque local)
npm run pack  # dossier unpacked (utile pour déboguer)
```
