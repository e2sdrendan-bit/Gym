# Project 365

Application web progressive (PWA) personnelle d'entraînement, de récupération et de suivi.
Local-first : **toutes les données restent sur le téléphone**. Aucun compte, aucun serveur, aucune IA payante.

## Installer sur iPhone

1. Ouvre l'adresse de l'app dans **Safari**.
2. Bouton Partager → **Sur l'écran d'accueil**.
3. Utilise toujours l'app depuis l'icône (les données de Safari et de l'icône ne sont pas partagées).
4. Fais une sauvegarde chaque semaine : Profil → **Sauvegarder maintenant** → enregistre dans Fichiers / iCloud Drive.

## Ce que fait la version 0.1 (MVP)

- Accueil en 2 minutes (profil saisi sur le téléphone, rien dans le code).
- Écran **Aujourd'hui** : jour X/365 (puis année 2, 3…), séance du jour, check-in, eau.
- **Check-in du matin** → indicateur de disponibilité (aide à la décision, pas une mesure).
- **Séance guidée** : réglages, consignes, échauffement, saisie charge/reps/difficulté pré-remplie, minuteur de repos, remplacement, douleur, pause/reprise, sauvegarde après chaque série.
- **Calibration des charges** par machine et par gym (aucun test de force maximale).
- **Moteur de progression** (double progression) avec **hiérarchie de décision** : sécurité > récupération > fatigue > progression > optimisation.
- **File de séances numérotées** : une séance manquée ne se perd pas et ne se double jamais. Raison en un tap.
- Pauses et vacances, date de départ modifiable, programme sans fin (blocs de 6 semaines qui se poursuivent après le jour 365).
- Progrès : charges, volume par muscle, records, assiduité, sommeil, poids.
- **Sauvegarde vérifiée** (empreinte SHA-256), **chiffrement facultatif** (AES-256-GCM, clé PBKDF2), import validé.

Pas encore inclus (versions suivantes) : planificateur de repas, épicerie, journal alimentaire, codes-barres, suppléments, bilans automatiques, photos.

## Développement

```bash
npm ci
npm run dev        # serveur local
npm test           # tests du moteur et des sauvegardes (Vitest)
npm run e2e        # parcours complets dans Chrome en format iPhone (Playwright)
npm run check      # vérification des types
npm run check:pii  # aucune donnée personnelle dans le dépôt
```

Les tests automatisés ne remplacent pas la [recette sur un vrai iPhone](docs/RECETTE.md), obligatoire avant chaque version.

## Architecture

```
src/core/   logique pure, testée (calibration, progression, décision, file, récupération, fatigue)
src/data/   catalogue d'exercices et programme
src/db/     base IndexedDB (Dexie), migrations, sauvegarde/restauration
src/ui/     écrans Svelte (aucun calcul métier)
```

Voir [docs/SCIENCE.md](docs/SCIENCE.md) pour les sources du programme.

## Confidentialité

- Le dépôt ne contient aucune donnée personnelle. `scripts/check-pii.mjs` bloque l'intégration continue si un motif interdit apparaît (les motifs sont dans un secret, pas dans le dépôt).
- L'app n'envoie rien sur Internet. Le seul trafic réseau est le téléchargement de l'app elle-même.

Cette app ne remplace pas un avis médical.
