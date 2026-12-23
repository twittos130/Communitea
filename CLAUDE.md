# Akinza

Appli de sorties en petits groupes (6 personnes, idéalement 3 femmes / 3 hommes) qui réunit
des personnes de même religion et, autant que possible, de même région d'origine.
4 activités : dîner, verre/café, célébration religieuse, sport. File LGBT+ séparée.
Lancement à Paris uniquement, puis ville par ville.

Modèle : inscription gratuite, 1re sortie offerte pendant le 1er mois, puis abonnement 4,99 €/mois.
Côté pros : commission par couvert + abonnement à un outil de gestion (plus tard).

Plan complet : https://claude.ai/artifact/D8tU71Q4v7pbbQo56tHFh5

## Structure

- `apps/mobile` : Expo + Expo Router + TypeScript (iOS, Android, web). Lire `apps/mobile/AGENTS.md`
  avant de toucher à une API Expo : la SDK change à chaque version.
- `packages/shared` : référentiels (arbre des religions, régions, pays, langues) et types communs.
  C'est la source de vérité ; `supabase/seed.sql` en est généré.
- `packages/matching` : algorithme de matching v1 + tests.
- `supabase/functions/matching` : fonction Edge lancée chaque heure par pg_cron ; les tables proposées attendent la validation d'un admin (voir son README).
- `supabase/migrations` : schéma Postgres + Row Level Security.
- `apps/pro` (à venir) : Next.js pour l'espace restaurateur et l'admin.

## Commandes

- `pnpm install` : installe tout (pnpm, `node-linker=hoisted` pour Expo)
- `pnpm dev` : lance l'appli Expo (scanner le QR code avec Expo Go)
- `pnpm web` : lance la version web
- `pnpm test` : tests de tous les paquets
- `pnpm typecheck` : vérification TypeScript
- `pnpm seed:generate` : régénère `supabase/seed.sql` après une modification des référentiels
- `pnpm matching:bundle` : régénère la copie de l'algorithme pour la fonction Edge `matching` après une modification de `packages/matching`
- `pnpm supabase <commande>` : CLI Supabase (`supabase/config.jsonc` décrit la base locale ; le projet en ligne est relié avec `link`)
- `pnpm db:push` : applique au projet relié les migrations qu'il n'a pas encore reçues. En temps normal ce n'est pas nécessaire :
  l'action GitHub `.github/workflows/supabase.yml` le fait à chaque fusion sur `main`, et redéploie les fonctions Edge.
  Jamais `supabase config push` sans `config diff` avant.
- Ajouter une dépendance à l'appli : `cd apps/mobile && npx expo install <paquet>`
- Ajouter un écran dans `apps/mobile/src/app` : `cd apps/mobile && npx expo customize tsconfig.json` régénère les routes
  typées (`.expo/types/router.d.ts`, ignoré par git) ; sans cela `pnpm typecheck` ne connaît pas la nouvelle route.

## Règles

- Religion et orientation sont des données sensibles (RGPD art. 9) :
  - elles vivent uniquement dans `sensitive_profiles`, jamais dans `profiles` ;
  - jamais dans les logs, l'analytics, les messages d'erreur ou l'espace restaurateur ;
  - elles ne sont demandées qu'après l'écran de consentement explicite, et chaque consentement est tracé dans `consents`.
- Row Level Security activée sur chaque nouvelle table, avec une politique explicite, et les privilèges du rôle
  `authenticated` accordés au plus juste (`grant`), sinon Postgres refuse tout avant même la RLS.
- Tout changement de la base passe par un fichier `supabase/migrations/<AAAAMMJJHHMMSS>_<nom>.sql`, jamais par
  SQL Editor à la main : l'action GitHub l'applique à la fusion sur `main`. Un fichier déjà fusionné ne se modifie
  plus, on en ajoute un nouveau.
- Matching : religion souhaitée (racine de l'arbre) et file LGBT+ sont des critères stricts, jamais relâchés.
  La région d'origine est indicative. Chaque règle de matching a un test dans `packages/matching`.
- Les référentiels (religions, pays, régions) ne sont jamais codés en dur ailleurs que dans `packages/shared`.
- Textes de l'interface en français, ton chaleureux, tutoiement interdit (vouvoiement).
- Design : palette « Citron et bordeaux » (Bento) et typos Gabarito (titres) + Inter (texte), définies dans
  `apps/mobile/src/constants/theme.ts` (`Palette`, `Typo`, `Radius`). Pas de couleur en dur ailleurs.
  Planche de design : https://claude.ai/artifact/3jeGtSJctMLVfwr3mLniZE
- Mode nuit : deux palettes aux mêmes rôles (`Palette` pour le clair, `PaletteNuit` pour le nuit). Dans un composant,
  les couleurs se lisent via `usePalette()` (props, styles inline) ou `useStyles(makeStyles)` (feuille de style),
  jamais `Palette.` en dur. Le texte posé sur le citron reste `SurCitron` dans les deux modes. Le choix du membre
  (automatique, clair, nuit) vit dans `providers/appearance.tsx`, sur l'appareil, et se règle depuis l'écran Réglages.
- L'appli s'inspire des mécaniques de Timeleft mais ne reprend ni son nom, ni ses visuels, ni ses textes.
