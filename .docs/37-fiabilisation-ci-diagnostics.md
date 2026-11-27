# Fiabilisation : CI, versions, diagnostics dans l'éditeur

Suite à une revue du projet (les ajouts de composants ont pris de l'avance sur les
garde-fous), quatre chantiers courts.

## 1. La CI vérifie avant de déployer ou de publier

Avant : un push sur `main` déployait le playground sans lancer ni tests ni typage.
Maintenant `deploy-playground.yml` a un job `verify` (requis par `build`) :
`npm run typecheck` → build du core (le test de la CLI tourne sur le binaire) →
`npm test`. `release.yml` fait les mêmes vérifications avant `npm publish`. Le
playground a désormais son script `typecheck`.

## 2. Versions et CHANGELOG

- `htsl-codemirror` passe en 0.2.0 et exige `@noah-medra/htsl-core@^0.2.0`. Avant, il
  restait en 0.1.1 (déjà publié → la release aurait échoué) avec une dépendance
  `^0.1.0` qui **exclut** la 0.2.0 du core.
- `CHANGELOG.md` à la racine : changements de comportement depuis la 0.1.1 (espaces
  inline, tables enveloppées, lettres de quiz, types), corrections, nouveautés.
- Précision : `{@page}` n'a jamais été publié sur npm (le composant document est
  postérieur à la 0.1.1). Le renommage en `{@document.page}` ne concerne que les
  documents écrits dans le playground entre-temps.

## 3. `diagnose()` corrigé

Un test sur **tous les exemples du registre** a révélé trois défauts :
- KaTeX recevait la prose des objets non mathématiques (un `&` dans un théorème aurait
  donné une fausse « formule invalide »). La validation est réservée aux chemins
  `math.text.*`, `math.object.*`, `math.constant.*`, une fois par formule (pas ses
  sous-objets), et ignore les formules contenant un `{$variable}`.
- Les erreurs dans le corps d'un `{!define}` ou d'un `{!set}` étaient ignorées.
- `{@ce}` était signalé dans la CLI : elle charge maintenant l'extension mhchem.

Ajouts : message de renommage (`{@page}` → `{@document.page}`), plus de « suggestion »
trompeuse sur une formule invalide, `KatexLike` accepte `strict` (typé pour rester
compatible avec le vrai module `katex` — le typecheck des tests l'a vérifié).

## 4. Diagnostics dans l'éditeur

`htslLinter(parse, { diagnose })` (paquet codemirror) : avec `diagnose`, l'éditeur
souligne objets inconnus, objets renommés et formules invalides, sur tout le nom
`{@objet`, avec une **correction en un clic** quand la suggestion est un objet.
Le playground mémorise le verdict KaTeX par formule (seules les formules modifiées
sont re-validées). La bannière situe l'erreur de formule à sa vraie ligne/colonne
(au lieu de « ligne 1, col 1 »).

Tests : 466 (core 426, codemirror 40).

## Non fait (à planifier)

- Tests d'impression automatisés (Playwright → PDF) : c'est ce qui aurait attrapé la
  page blanche, la duplication et la rotation.
- Découpage de `renderer.ts` / `registry.ts` en un fichier par composant.
