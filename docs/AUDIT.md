# Audit (phase 9) — version 0.5.0

Date : 2026-12-09. Vérifications automatiques refaites à chaque déploiement (CI) quand c'est possible.

## Résultat

| Domaine | Vérification | Résultat |
|---|---|---|
| Données perso dans le code | `check-pii` sur fichiers suivis + historique Git (motifs privés en secret CI) | OK |
| Dépendances | `npm audit --omit=dev` | 0 vulnérabilité |
| Injection de code | aucun `{@html}`, aucune donnée insérée comme HTML | OK |
| Politique de sécurité (CSP) | `default-src 'self'` ; réseau permis seulement vers Open Food Facts et l'API Gemini ; aucune violation pendant les tests | OK |
| Réseau | test : aucune requête externe pendant la lecture d'étiquette, les suppléments, les photos et les bilans ; Open Food Facts et Gemini seulement après action/consentement | OK |
| Hors ligne | test : rechargement sans réseau, journal utilisable | OK |
| Sauvegardes | SHA-256, chiffrement AES-GCM facultatif, migrations v1→v3 testées, clé API jamais exportée | OK |
| Photos de progrès | locales seulement, hors sauvegarde JSON (export manuel) | Limite assumée, affichée dans l'app |
| Accessibilité | axe-core WCAG 2 A/AA (contraste inclus) sur tous les onglets | 0 problème sérieux |
| Performance | JS principal ≈ 143 Ko gzip ; OCR (≈ 8 Mo) et code-barres chargés seulement à l'usage | OK |
| Conseils | hiérarchie douleur > sommeil > fatigue > progression > optimisation testée (moteur et bilans) | OK |

## Limites connues (honnêtes)

- Valeurs nutritives de la base et prix : **estimations** (FCÉN/USDA arrondis, prix indicatifs). Modifiables.
- Photo de repas (Gemini) : estimation ; les huiles et sauces sont souvent sous-estimées. Palier gratuit : Google peut utiliser les photos envoyées.
- Gemini et Open Food Facts n'ont pas été appelés en vrai pendant les tests (réponses simulées) : à valider sur iPhone.
- Les tests tournent dans Chrome ; Safari iOS a ses particularités (stockage, caméra, partage) : **la recette sur le vrai iPhone reste obligatoire** (docs/RECETTE.md).
- La clé Gemini est stockée en clair dans le stockage de l'app sur le téléphone (comme toute PWA) ; elle n'est jamais incluse dans une sauvegarde.
