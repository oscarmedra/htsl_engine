# Historique des actions — htsl_motor

Journal continu de l'ensemble des actions réalisées sur le projet.
Les entrées les plus récentes sont ajoutées en bas.

---

## 2026-06-10

- Initialisation du dépôt git (`git init`) à la racine du projet.
- Renommage de la branche par défaut `master` → `main`.
- Premier commit (`Initial commit`, `2d66a5f`) incluant `.groupedtimelineinclude` et les specs (`.specs/brd.md`, `.specs/prd.md`, `.specs/requirements.md`).
- Création du dossier `.docs/` avec `README.md` et `00-initialisation.md`.
- Création du dossier `.history/` avec ce fichier `history.md`.
- Mise en place de la convention permanente : tenir à jour `.docs/` et `.history/` tout au long du développement.

### Développement du moteur HTSL v0.1

- Configuration du projet : `package.json` (scripts build/test/demo/typecheck), `tsconfig.json` (mode strict + options strictes), `tsup.config.ts` (ESM, plateforme neutre), `.gitignore`.
- `src/types.ts` : types des tokens et de l'AST (union discriminée `Node` : `ElementNode`, `TextNode`, `CommentNode`, `ErrorNode`) + types d'options.
- `src/errors.ts` : `HTSLError` avec message localisé (ligne/col) et extrait du source avec curseur `^`.
- `src/lexer.ts` : lexer à modes (content/header), suivi ligne/colonne, échappements, gestion stricte/tolérante.
- `src/parser.ts` : parser descendant récursif suivant la grammaire formelle ; modes strict (throw) et tolerant (nœud `error`) ; détection des erreurs du §5 ; suppression des nœuds texte blancs.
- `src/renderer.ts` : rendu AST→HTML avec échappement XSS par défaut, balises void, `prettyPrint`, `allowedTags`.
- `src/index.ts` : API publique `parse()`, `render()`, `compile()` + exports de types.
- Tests Vitest : `tests/lexer.test.ts`, `tests/parser.test.ts`, `tests/renderer.test.ts` (55 tests).
- 6 golden files dans `tests/fixtures/` (`.htsl` → `.html`), générés via `scripts/gen-fixtures.ts`.
- `demo.htsl` + `scripts/demo.ts` (script `npm run demo`).
- `README.md` complet (présentation, syntaxe, grammaire, API, sécurité, erreurs, tests).
- Ajout de `@types/node` en devDependency pour le typecheck des tests/scripts.
- Vérification finale : `npm run typecheck` OK, `npm run build` OK, `npm test` 55/55 verts, `npm run demo` OK.

### Build minifié (test sur projet externe)

- Ajout de `tsup.min.config.ts` et du script `npm run build:min` produisant dans `dist-min/` :
  - `htsl.min.js` — ESM minifié (~9.6 Ko) pour `import` dans un projet avec bundler.
  - `htsl.global.js` — IIFE minifié (~10 Ko) exposant un global `HTSL` pour usage via `<script>`.
- Vérification des deux bundles : ESM (`compile`/`parse` + échappement XSS) et IIFE (global `HTSL` exposant `parse/render/compile/tokenize/HTSLError`).
- Ajout de `examples/browser.html` : page de démonstration navigateur (édition en direct) chargeant le bundle global.
- `dist-min/` ajouté au `.gitignore` (artefact de build, régénérable via `npm run build:min`).

### Objet moteur nommé `htsl_engine`

- Ajout dans `src/index.ts` d'un objet moteur `htsl_engine` (`{ parse, render, compile, tokenize, HTSLError }`), exporté en nommé **et** en défaut, pour un usage `htsl_engine.compile(...)`.
- Bundle global renommé : `globalName: "htsl_engine"` + footer exposant `globalThis.htsl_engine` et l'alias majuscule `globalThis.HTSL_ENGINE` (même objet moteur, sans `default`).
- Vérifié : global navigateur `htsl_engine.compile` / `HTML_ENGINE.compile`, et ESM `import htsl_engine`, `import { htsl_engine }`, fonctions nommées.
- `examples/browser.html` et `README.md` mis à jour pour `htsl_engine`.
- Alias global renommé `HTML_ENGINE` → `HTSL_ENGINE` (majuscule de `htsl_engine`), même objet.

### Conversion inverse HTML → HTSL

- `src/from-html.ts` : mini-parser HTML maison (zéro dépendance) → AST, puis sérialiseur AST → HTSL.
- Nouvelles fonctions exposées (API + objet `htsl_engine`) : `parseHtml`, `toHtsl`, `fromHtml`.
- Gère éléments, attributs (quotés/non quotés/booléens), balises void, commentaires, doctype ignoré, entités HTML ; tolérant (ne lève jamais), auto-fermeture des balises ouvertes.
- `tests/from-html.test.ts` : 19 tests (conversion, AST, options, round-trip HTML→HTSL→HTML). Total : **74 tests** verts.
- Bug corrigé : boucle infinie sur un `<` littéral isolé dans `readText` (détecté par le test de robustesse).
- Bundles régénérés (`npm run build` + `npm run build:min`) : `fromHtml` disponible en ESM et via les globals navigateur.
- README et `.docs/02-conversion-html-vers-htsl.md` ajoutés/mis à jour.

### Collection math.text.* + fondation des objets {@...}

- Fondation : syntaxe objet `{@chemin[attrs]:...}` / `{@.../}`, nouveau nœud AST `ObjectNode`.
- `src/objects/registry.ts` : registre + alias (plats `mti…mof` et de collection `mt`/`mc`/`mo`), modèles de contenu (math/html/void).
- Lexer réécrit avec une pile de contextes (content/header/math) ; le mode math lit du LaTeX brut + objets imbriqués `{@...}` ; raccourcis `$...$`/`$$...$$` unifiés vers les mêmes jetons que `{@mti}`/`{@mtb}` ; échappement `\$`.
- Parser : parsing des objets, contenu math (conserve les espaces) vs html ; erreurs « objet jamais fermé », profondeur, etc.
- `src/objects/math.ts` : génération LaTeX (résolution récursive des objets imbriqués), environnements aligned/cases/system, fraction, constante pi ; contexte document (numérotation séquentielle des équations, table des labels, résolution des refs, label inconnu → HTSLError localisée) ; rendu KaTeX (optionnel) + fallback LaTeX brut ; numéro d'équation en HTML/CSS.
- `src/objects/css.ts` : `mathCss` (style par défaut). `HTSLError` accepte un source optionnel (erreurs au rendu).
- Renderer : prise en charge des nœuds `object` (compact + pretty) ; `compile` transmet le source au render.
- `tests/math.test.ts` : 18 tests (chaque objet, numérotation, refs valides/invalides, imbrication, équivalence AST `$x$`≡`{@mti:x}` et `$$x$$`≡`{@mtb:x}`, KaTeX injecté + fallback). Total : **92 tests** verts, zéro régression.
- Démo : `demo-formulas.htsl` + `npm run demo:formulas` ; `examples/formulas.html` (édition live, KaTeX CDN, mathCss).
- `teste.html` (local, gitignored) enrichi : KaTeX CDN + mathCss + exemple de formules.
- Limite documentée : pas d'accolades LaTeX brutes dans `{line}`/`{case}`.
- Bundles régénérés (`npm run build` + `build:min`) : API math disponible en ESM et globals navigateur.
- README et `.docs/03-collection-math-text.md` ajoutés/mis à jour.

### Amélioration : contenu LaTeX dans {line}/{case}

- Les tags `line`/`case` ont désormais un corps lu en mode math (lexer) : `\text{}`, `\frac{}{}` et objets `{@...}` y sont permis. Corrige le rendu typographique (ex. `\text{si }`).
- `.claude/launch.json` ajouté (serveur statique local pour prévisualiser `teste.html`). Rendu confirmé en navigateur (KaTeX + Tailwind).

### Composants & variables (expansion d'AST)

- Syntaxe : `{!define name[params]: body}`, usage `{@name[...]:...}` avec `{$children}` ; variables `{!set name: val}` + `{$name}` (texte, attributs, corps).
- Tokens `DEFINE_OPEN`/`SET_OPEN`/`VARREF` ; nœuds AST `DefineNode`/`SetNode`/`VarRefNode` + type `Param`.
- Lexer : directives `{!define}`/`{!set}` et `{$...}` (contenu + math), frames `directive`.
- Parser : `parseDefine`/`parseParams`/`parseSet`, `VARREF` dans contenu et math.
- `src/components/expand.ts` : collecte des `!define` (1ʳᵉ passe, usage avant définition), expansion (params + défauts + `{$children}`, interpolation des attributs, portée document des variables), erreurs localisées (param manquant, variable inconnue, récursion infinie, profondeur max 64, collision registre, doublon).
- `render` exécute `expand` en tête (le renderer ne voit que des nœuds normaux) ; `expand` exporté.
- `tests/components.test.ts` : 20 tests. Total : **112 tests** verts, zéro régression.
- `demo-formulas.htsl` réécrit avec un composant `card` réutilisé ; `teste.html` : 9 cartes Tailwind depuis une seule définition `card` + variable `accent` (rendu navigateur confirmé).
- Bundles régénérés ; README et `.docs/04-composants-et-variables.md` ajoutés.

### Géométrie via Plotly (mg2/mg3)

- Alias de collection `mg2`→`math.geometry.2d`, `mg3`→`math.geometry.3d` ; objets enregistrés (scenes html, formes void).
- `src/objects/geometry.ts` : `toPlotly(node, dim)` (une fonction par forme), `sceneSpec` (traces + layout, cadrage 2D depuis les objets finis, aspectmode data en 3D), `latexOfGeometry`, `isGeometryPath`/`isScenePath`.
- Formes : 2D point/segment/circle/polygon/droite ; 3D point/vector(ligne+cone)/segment/line/plane(mesh3d)/sphere(surface).
- `math.ts` : scenes → `renderScene` (`<div data-htsl-scene=JSON>` + repli) ; géométrie hors-scène → `latexOfGeometry` (notation LaTeX, ex. plan → `2x - y + 3z = 5`).
- `src/scene-client.ts` : `hydrateScenes(root?, Plotly?)` (appelle `Plotly.newPlot`, no-op sans DOM/Plotly). Le cœur ne dépend jamais de Plotly.
- Lexer : ajout d'un lexème nombre dans l'en-tête (valeurs décimales non quotées comme `opacity=0.5`).
- `tests/geometry.test.ts` : 16 tests (structure des traces, scène 2D/3D, règle de contexte, repli sans Plotly). Total : **128 tests** verts, zéro régression.
- `demo-geometry.htsl` + `npm run demo:geometry` ; `examples/geometry.html` (Plotly CDN) ; `teste.html` enrichi de 2 scènes. Rendu 2D et 3D confirmé en navigateur (plan, sphère, point, vecteur, cercle, polygone, droite).
- Bundles régénérés ; README, `.docs/05-geometrie-plotly.md` ajoutés.

### Repères de scène (décor / acteur)

- Règle d'architecture : dans une scène, un objet **décor** (frame/space) configure le cadre (au plus un, erreur localisée si doublon, pris en compte où qu'il soit) ; les **acteurs** sont dessinés. `plane` reste l'acteur `mg3.plane`.
- Objets : `math.geometry.2d.frame` (alias `mg2.frame`, `repere`), `math.geometry.3d.space` (`mg3.space`), `math.geometry.2d.cpoint` (affixe complexe).
- `frame` 2D : `xrange`/`yrange`/`grid`/`ticks`/`equal` (défaut true = orthonormé, scaleanchor)/`axes`/`labels` ; variante `type=complex` (axes Re(z)/Im(z), `range`, `unitcircle` en pointillés).
- `space` 3D : `xrange`/`yrange`/`zrange`/`grid`/`ticks`/`equal` (aspectmode)/`labels` (défaut "x,y,z").
- `cpoint` : `parseComplex` (a+bi, a-bi, bi, a, négatifs, décimales).
- `sceneSpec(scene, source?)` : sépare décor/acteurs, erreur localisée si deux repères, `build2dLayout`/`build3dLayout` ; sans décor, comportement inchangé. Hors-scène, `latexOfGeometry` rend une notation de repère.
- Lexer inchangé (les décimales étaient déjà gérées) ; `renderScene` reçoit `source`.
- `tests/frame.test.ts` : 18 tests. Total : **146 tests** verts, zéro régression.
- `demo-geometry.htsl` et `examples/geometry.html` mis à jour (repère gradué, plan complexe + cercle unité + affixes, space 3D) ; rendu confirmé en navigateur (cercle unité pointillé, affixes A/B/i, axes Re(z)/Im(z)).
- Bundles régénérés ; README (règle décor/acteur) et `.docs/06-reperes-scene.md` ajoutés.

### API d'introspection + Playground web

- Registre refondu en `registerObject(meta)` : description, schéma d'attributs (nom/type/requis/défaut/description/enum), exemple ; renseigné pour les 25 objets. Rétrocompatible (resolvePath/isKnownObject/contentModelOf).
- `src/introspect.ts` : `registry.list()`/`describe()` + `documentComponents()`/`documentVariables()` (introspection des {!define}/{!set} après parsing). Exposé via `registry` (named + htsl_engine).
- `tests/introspect.test.ts` : 11 tests. Total : **157 tests** verts, zéro régression.
- Playground `playground/` (Vite + TypeScript, workspace npm, moteur importé via alias `../src`) :
  - 3 panneaux redimensionnables (éditeur CodeMirror 6 · rendu · AST masquable).
  - Rendu à la frappe (debounce 150 ms), parser tolerant ; erreurs en bandeau + soulignées (lint, ligne/col → offset) ; dernière sortie valide conservée → la page ne casse jamais.
  - `htsl-lang.ts` : StreamLanguage CodeMirror écrite à la main (content/header/math) ; coloration complète.
  - `complete.ts` : autocomplétion contextuelle (objets/composants après {@, attributs après [, variables après {$, directives après {!) parsant le document à la volée (suggestions à jour).
  - KaTeX + Plotly chargés et injectés (peerDependency) ; exemples préchargés ; boutons copier/télécharger/partage par hash d'URL ; `npm run playground:build` → dist statique.
- Vérifié en navigateur : coloration, rendu KaTeX, scène 3D Plotly, AST, bandeau + soulignement d'erreur (page vivante), autocomplétion (objets, attributs avec défauts, variables en direct).
- `.gitignore` : `playground/dist/` ; scripts racine `playground` / `playground:build` ; `.docs/07-introspection-et-playground.md`.

### Playground : rendu en iframe isolée (frameworks CSS au choix)

- Panneau de rendu passé en **iframe sandbox** (`frame-doc.ts` + `srcdoc`) : l'utilisateur charge n'importe quel framework depuis son HTSL (`{link[rel="stylesheet", href="…bootstrap"]/}`, `{script[src="…tailwindcss"]/}`), exécuté dans l'iframe et isolé de l'UI du playground.
- KaTeX CSS toujours fourni dans l'iframe ; Plotly chargé seulement si une scène est présente (hydratation inline). Plotly retiré du bundle parent.
- Tailwind n'est plus codé en dur ; exemples mis à jour pour charger leur framework eux-mêmes ; nouvel exemple **Bootstrap**.
- Vérifié en navigateur : Bootstrap (alerte/cartes/boutons) et Tailwind chargés depuis le document, scène 3D Plotly dans l'iframe, UI du playground intacte.

### Restructuration en monorepo + paquet @noah-medra/htsl-codemirror

- **Monorepo npm workspaces** : moteur déménagé (`git mv`) vers `packages/core/` (paquet `htsl`, 157 tests à l'identique) ; nouveau `packages/codemirror/` (`@noah-medra/htsl-codemirror`) ; `playground/` privé. `package.json` racine (workspaces + scripts globaux `npm test`/`build`/`typecheck`/`dev`). README racine = monorepo, README moteur dans core.
- **@noah-medra/htsl-codemirror** : extensions CodeMirror 6 réutilisables extraites du playground — `htslLanguage()` (StreamLanguage maison, thème inline auto-suffisant), `htslCompletion(registry)` (autocomplétion branchée sur l'introspection), `htslLinter(parse)` (+ helper `htslDiagnostics`). Peer deps `@codemirror/*`/`@lezer/highlight`/`htsl`. README d'intégration < 10 lignes. 21 tests (tokenisation, complétion via CompletionContext, diagnostics).
- **Bug réel corrigé (avec test)** : le tokenizer de coloration avalait les `.classes` (le regex du tag incluait `.`) — corrigé (tag sans point hors crochets, valeurs avec point dans `[...]`).
- **Playground** rebranché sur `@noah-medra/htsl-codemirror` (alias Vite/TS vers les sources) : ne réimplémente plus rien de l'éditeur ; supprime `htsl-lang.ts`/`complete.ts` locaux. Build des 3 paquets OK (core tsup, codemirror tsup externalisé, playground vite 666 Ko).
- `teste.html` : chemin du bundle mis à jour (`packages/core/dist-min/`).
- Vérifié en navigateur : coloration, autocomplétion (`{@mg2.`) et soulignement d'erreurs (ligne/col) fournis par le paquet ; rendu Tailwind/KaTeX dans l'iframe.
- Total : **178 tests** verts (core 157 + codemirror 21). `.docs/08-monorepo-et-codemirror.md` ajouté.

### Optimisation de la réactivité du playground

- Audit : `srcdoc` rechargeait toute l'iframe à chaque frappe (re-parse + KaTeX + Plotly). Garde de source ajoutée (`run()` sort si le texte est inchangé).
- **Renderer** : option `hashBlocks` (off par défaut) → estampille `data-htsl-hash` (hash FNV-1a stable du sous-arbre, `src/hash.ts`) sur les nœuds de premier niveau, blocs math et scènes. `htslHash` exporté.
- **Cache KaTeX** : mémoïsation LaTeX→HTML (`Map` limite 500, éviction) dans `math.ts` ; `clearKatexCache()` exporté.
- **Préservation Plotly** : `hydrateScenes` saute les scènes inchangées (hash), utilise `Plotly.react` si seules les données changent.
- `tests/perf.test.ts` (10 tests) : hashBlocks (stable, top-level only, math/scènes), htslHash, cache KaTeX (1 appel pour formule répétée). Total moteur : **167 tests**.
- **Playground** : iframe persistante + `FrameRenderer` (morphdom) — `frame.ts` remplace `frame-doc.ts` ; frameworks réconciliés dans le `<head>`, blocs au hash identique sautés, scènes jamais re-plottées sans changement. Bandeau dev : temps + nœuds touchés. Exemple « Performance (30 cartes + 2 scènes) ».
- Vérifié en navigateur : éditer un mot → **3 nœuds touchés / 2410, ~10 ms**, scènes identiques et non re-plottées (`sameSceneNodes`/`plottedSame` true).
- `.docs/09-optimisation-playground.md` ajouté.

### Édition du texte depuis le rendu

- Cœur (opt-in) : le lexer enregistre `start`/`end` sur les jetons TEXT ; `parse(src, { ranges: true })` attache `range: [start,end]` aux nœuds texte ; `render(ast, { editableText: true })` enveloppe les textes adossés au source dans `<span class="htsl-edit" data-htsl-text="start-end">`. Variables et math non enveloppés. AST inchangé par défaut.
- `tests/editable.test.ts` (7) : plage = sous-chaîne brute exacte, off par défaut, offsets corrects, pas de span pour variable/math. Total core : **174 tests**.
- Playground : parse `ranges` + render `editableText` ; `FrameRenderer` rend les spans `contenteditable=plaintext-only` et, au `focusout`, réécrit le source (ré-échappement de `{ } : $`, remplacement de `source[start:end]`, rendu immédiat). Affordance survol/focus.
- Bug corrigé : `instanceof Element` échouait à travers l'iframe (réalmes) → duck-typing.
- Vérifié en navigateur : édition d'un titre → source réécrit ; saisie `Prix: {remise} $5` → source `Prix\: \{remise\} \$5`, rendu littéral ; formules/références non éditables.
- `.docs/10-edition-texte-depuis-rendu.md` ajouté.

### Couche d'authoring (palette, snippets, slash, aide)

- Cœur : métadonnées du registre étendues avec `snippet` (template à trous) + `category` (structure/formules/géométrie/document) + `kind` (object/element). Balises HTML courantes (h1, p, ul, table, a, img…) enregistrées comme `kind:"element"` — introspectables mais sans effet sur le lexer/parser (filtrés par kind). `registry.list()` renvoie les champs riches. Tests : snippets/catégories présents, éléments HTML kind=element, `isKnownObject` faux pour eux, **chaque exemple compile** (aperçus sûrs). Core : **179 tests**.
- `@noah-medra/htsl-codemirror` : `htslCompletion` insère les snippets (`snippet()` de CodeMirror, trous au Tab) après `{@` ; **commande slash** `/` en début de ligne (objets + HTML + composants), filtre après le `/`, insertion remplaçant le `/`. 25 tests.
- Playground : **palette** drawer (➕), groupée par catégorie, recherche, aperçus rendus compilés (cachés), clic = insertion du snippet ; **aide contextuelle** sous l'éditeur (describe() de l'objet au curseur : description + tableau d'attributs). Déclenchement slash via `startCompletion`.
- Bug corrigé : le `from` du slash incluait le `/` → CM filtrait sur « /x » contre des labels sans `/` (tout exclu) ; corrigé (filtre après le `/`, apply depuis le `/`).
- Test cible vérifié en navigateur : titre + équation numérotée (1) + scène 3D construits **à la souris** (clics palette) → rendu correct.
- Syntaxe du langage inchangée. `.docs/11-couche-authoring.md` ajouté.

### Palette retravaillée (retour utilisateur)

- **Conteneurs regroupés en tête** : composants définis par l'utilisateur (lus à chaque ouverture via `registry.components(parse(doc))`) + scènes 2D/3D, séparés des objets simples. Ordre : Conteneurs, Structure, Formules, Équations, Géométrie (acteurs, scènes exclues).
- **Aperçus en texte** au lieu de formules rendues : `compile(example)` sans KaTeX → texte du rendu (maths en LaTeX source), plus léger/clair ; scènes = « 🧊 Graphique interactif ». KaTeX retiré de la palette.
- **Description lisible en avant**, chemin technique discret (l'éditeur est pour les power users).
- **Contenu tampon à l'insertion** : scènes pré-remplies d'un acteur (cercle/point 2D, sphère 3D) ; composants remplis de `Contenu du conteneur.` et leurs paramètres sans défaut prennent leur nom comme valeur → HTSL valide qui **rend immédiatement** (plus d'attribut vide malformé `name=`). Snippets de scène mis à jour dans le cœur ; `componentSnippet` (palette + @noah-medra/htsl-codemirror) corrigé.
- Vérifié en navigateur : groupe Conteneurs (card + scènes), aperçus texte, card inséré rend `.card` + titre + contenu, scène 3D rend 1 tracé Plotly.

### Classification de la palette + édition d'un élément depuis le rendu (retour utilisateur)

- **Palette reclassée** en 5 groupes nets : `Objets créés` (composants de l'utilisateur, avec libellé d'aide si vide) · `Textes` (structure) · `Formules` (formules + équations) · `Scènes` (conteneurs 2D/3D) · `Géométrie` (acteurs). Les scènes sont désormais séparées des composants.
- **Édition d'un élément entier depuis le rendu** (extension de l'édition de texte) :
  - Cœur : offsets absolus sur *tous* les jetons `{`/`{@`/`}` (lexer) ; le parser attache `range:[début,fin]` aux nœuds `element`/`object` sous `ranges:true` (couvre tout le `{…}`). L'expansion préserve la plage des éléments écrits ; pour un composant, les plages internes (template) sont retirées et la plage de l'**appel** `{@…}` est exposée sur la racine de l'instance. `render(..., {editableText:true})` émet `data-htsl-range`.
  - Playground : survol d'un élément (hors texte) = halo bleu ; clic = textarea inline pré-remplie avec la **source HTSL** du bloc ; `⌘/Ctrl+Entrée`/blur valide (remplacement brut de `source[début:fin]`), `Échap` annule. Clic sur texte = édition de texte (les deux modes cohabitent).
  - Bug trouvé/corrigé : seuls les `}` de `lexDefault` portaient les offsets ; ajoutés aussi aux `}` d'en-tête/math et aux OBJOPEN (sinon objets/scènes sans plage).
- Vérifié en navigateur : `{h1:…}` → édité en `{h1.vedette:Titre modifié}` (classe+texte MAJ) ; instance de composant ouvre `{@carte[titre=Salut]: Corps.}` ; Échap annule ; édition de texte intacte.
- Core **184** tests (10 plages d'éléments), codemirror 25. Syntaxe du langage inchangée.

### Éditeur de bloc = vrai CodeMirror dans le rendu (retour utilisateur)

- Le textarea d'édition de bloc devient un **véritable éditeur CodeMirror HTSL** (`playground/src/block-editor.ts`) : coloration syntaxique, autocomplétion (`{@`, `/`, attributs) et linter — les mêmes extensions que l'éditeur principal via `@noah-medra/htsl-codemirror`. Objectif : tout faire depuis le rendu (l'éditeur principal devient optionnel).
- Architecture : monté dans le **document parent** (où CM fonctionne) puis positionné en superposition sur l'élément via l'offset de l'iframe ; popups rendus dans `<body>` (`tooltips({parent})`) pour échapper à l'`overflow:hidden`. Le frame ne crée plus de textarea : au clic il notifie le parent `onBlockClick(start, end, rect)`.
- Validation `⌘/Ctrl+Entrée` (bindings `Mod-Enter` **et** `Ctrl-Enter` pour Mac+autres) ou perte de focus réelle (`view.hasFocus`) ; `Échap` annule (après le `completionKeymap` pour que Échap ferme d'abord le popup). Un seul éditeur de bloc à la fois.
- Vérifié en navigateur : clic sur `{h1:…}` ouvre un CM coloré ; édité en `{h1.vedette#intro: …}` puis Ctrl+Entrée → source réécrite + rendu MAJ ; Échap annule. (Le popup d'autocomplétion exige le focus réel, non disponible dans le harness de capture, mais l'extension est identique à l'éditeur principal éprouvé.)

### Éditeur de bloc translucide (retour utilisateur)

- L'overlay d'édition devient **semi-transparent + flou** (`rgba(255,251,235,.55)` + `backdrop-filter: blur(4px)`, surfaces CM en `transparent`) : le **rendu reste visible dessous pendant l'édition** — pratique quand une audience suit le rendu pendant que quelqu'un édite. CSS uniquement (`playground/src/style.css`).
- L'éditeur principal (le fichier) n'est jamais couvert par l'overlay (positionné sur le panneau de rendu) : on peut éditer indifféremment depuis le **rendu** ou depuis le **fichier** (cliquer le fichier valide l'overlay et rend la main).
- Vérifié en navigateur : overlay translucide laissant voir le titre rendu + l'équation derrière, texte coloré lisible.
- Affinage : opacité abaissée à ~22 % + halo blanc (`text-shadow`) sur le texte pour rester lisible (le rendu transparaît nettement).

### Indentation (retour utilisateur : « pourquoi l'indentation ne marche pas ? »)

- Cause : le `StreamLanguage` HTSL n'avait pas de méthode `indent`, et aucune touche **Tab** n'était liée → ni auto-indentation à l'Entrée, ni Tab.
- `@noah-medra/htsl-codemirror` : ajout d'`indent` au parser (profondeur = nb de frames d'accolades ouvertes × `unit` ; une ligne commençant par `}` se désindente d'un niveau) + `languageData.indentOnInput = /^\s*\}$/` (réindente en tapant `}`). 4 tests via `getIndentation` (1 bloc → 2, imbriqué → 4, `}` → 0, racine → 0). codemirror **29** tests.
- Playground : `indentWithTab` ajouté au keymap de l'éditeur principal **et** de l'éditeur de bloc (Tab indente, Shift-Tab désindente).
- Vérifié en navigateur : `{ul:` + Entrée → `{ul:\n  ` ; Tab sur une ligne → `  …`.




## Texte brut `{script:…}` / `{style:…}` + exécution des scripts inline (retour utilisateur)

Le moteur cassait sur du JS dans `{script:…}` (les `{`/`}` étaient parsés comme du HTSL) et CodeMirror ne colorait pas le JS.

- **Moteur** : nouvelle frame lexer `raw` pour les balises `script`/`style` (RAW_TEXT_TAGS). Le corps est lu **verbatim** jusqu'au `}` qui équilibre l'ouvrante (comptage d'accolades en ignorant chaînes, gabarits `` `…` `` et commentaires `//` `/* */`). Le renderer émet ce corps **sans échappement** (`rawTextOf`). 7 tests (`tests/raw-text.test.ts`). Core **191**.
- **@noah-medra/htsl-codemirror** : frame `raw` (lang js/css) dans le StreamLanguage → coloration JS (mots-clés, nombres, chaînes, commentaires, gabarits multi-lignes via l'état), CSS minimal ; comptage d'accolades pour reprendre le HTSL après le `}`. Tags `keyword`/`number` ajoutés. 4 tests. codemirror **33**.
- **Playground** : `FrameRenderer` n'hisse plus que `link, script[src]` dans `<head>` ; les scripts **inline sont exécutés après le morphing** (recréés car morphdom les insère inertes), une fois par contenu unique (`ranScripts`) → documents interactifs (diaporamas…).
- Vérifié en navigateur avec l'exemple diaporama de l'utilisateur : aucune erreur de parse, JS coloré, script exécuté, clic « Suivant » qui change de slide.

## Refactor de la couche d'exécution JS : 100 % déclaratif + runtime unique

Trois bugs structurels (Plotly is not defined / Identifier already declared / getElementById null) venaient de `<script>` impératifs dans le HTML. Refactor vers une sortie déclarative + un runtime unique.

- **Renderer déclaratif** (`packages/core/src/renderer.ts`) : `{script: code-inline}` devient **inerte** (`<script type="text/plain">`, `</script>` neutralisé) — le contenu HTSL ne produit plus de JS exécutable ; `{script[src]/}` externe et `{style:…}` restent permis. Les scènes étaient déjà déclaratives (`data-htsl-scene`).
- **Runtime unique** (`packages/core/src/runtime.ts`, nouveau) : `loadDependency(url,win)` (Promise cachée par fenêtre+URL), `hydrate(root,win)` (idempotent : charge la dépendance seulement s'il y a du travail, `Plotly.react` au changement de hash, rien si inchangé, marque `data-htsl-init`), `purge(removed,win)` (`Plotly.purge`), `installHtslRuntime` (global `window.HTSL`, DOMContentLoaded + MutationObserver pour le mode standalone). `scene-client.ts` enrichi (`pendingScenes`, `purgeScenes`, marqueur `data-htsl-init`).
- **Playground** (`frame.ts`) : rustines supprimées (`runInlineScripts`, `ranScripts`, `plotlyLoading`, injection `<script>` Plotly, ancien `hydrate()`). Après morphing : `purge(scènes retirées, iframeWin)` puis `hydrate(root, iframeWin)`.
- **Tests** : `tests/runtime.test.ts` (faux DOM minimal) — cache loadDependency, idempotence hydrate, react au changement de hash, purge au retrait, pas de chargement si rien à faire. `raw-text.test.ts` adapté (inline inerte). Core **197**, codemirror **33**.
- **Vérifié en navigateur** : scène 3D + **10 modifications consécutives** → 0 erreur console, 1 seul plot (react, pas de fuite), 1 seul script Plotly. Retrait → purge appelé ; script inline inerte (non exécuté) ; re-ajout → redessine.
- Décisions de périmètre (confirmées) : formules restent en rendu eager (déjà sans `<script>`, KaTeX dépendance future) ; scripts inline inertes (point 4). `.docs/12-runtime-declaratif.md` ajouté.

## Scènes 3D animées déclaratives (collection s3 / Three.js)

Suite au choix « scènes 3D natives » : pour de l'interactif 3D sans JS inline (interdit par le point 4), nouvelle collection déclarative.

- **Cœur** : `objects/three.ts` (`threeSpec`, `renderThree`, `isThreePath`) ; registre `scene.3d.scene/sphere/box` (alias collection `s3`) avec attrs `x/y/z`, `color`, `radius`/`size`, `spin`, `orbit`+`speed`, `glow`. Le renderer émet `<div class="htsl-three" data-htsl-three='{objects:[…]}'>` — **zéro `<script>`**. `renderer.ts` : `math()` → `object()` qui dispatche three vs math.
- **Runtime** : `three-client.ts` (`pendingThree`, `hydrateThree`, `purgeThree`) construit la scène Three.js + boucle `requestAnimationFrame`, reconstruit au changement de hash, libère le contexte WebGL (`forceContextLoss`) au teardown. `runtime.ts` déclare Three.js comme dépendance et l'orchestre (hydrate/purge). `frame.ts` : morphing généralisé (htsl-scene **et** htsl-three préservés/purgés via une table `DYNAMIC`).
- **Tests** : `tests/three.test.ts` (5) — nœud de données sans `<script>`, spec JSON (positions/animation/glow), défauts, alias s3, présence registre. Core **202**, codemirror 33.
- **Vérifié en navigateur** : système solaire (soleil glow + 2 planètes en orbite) rendu en WebGL, animé (rAF ~373 appels), **10 modifications consécutives → 0 erreur, 1 seul canvas** (teardown correct, pas de fuite de contexte), 1 seul script Three.js. Retrait → teardown (0 canvas).

## Boîte à outils 3D maths/physique (collection s3 étendue)

Objectif : un maximum d'objets déclaratifs utiles aux mathématiciens/physiciens, sur le modèle s3/runtime (zéro `<script>`).

- **Nouvelles primitives** (`objects/three.ts` + registre) : formes `s3.torus`, `s3.cylinder`, `s3.cone`, `s3.plane`, `s3.point` (en plus de sphere/box) ; `s3.vector` (flèche from→to — forces/champs) ; `s3.line` (ligne/trajectoire depuis `points="(x,y,z);…"`) ; helpers `s3.axes` et `s3.grid`. Options de scène : `distance` (caméra), `controls` (OrbitControls souris), `autorotate`. ~12 objets s3.
- **Runtime** (`three-client.ts`) : construit chaque type (géométries, ArrowHelper, Line/BufferGeometry, AxesHelper, GridHelper), applique spin/orbit, auto-rotation du groupe, OrbitControls (addon chargé à la demande via `loadDependency` quand `controls=true`), opacité/transparence. `forceContextLoss` au teardown.
- **Bug lexer corrigé** (pré-existant, exposé par les coords 3D) : un nombre négatif décimal non quoté `x=-2.5` cassait (le `-` routait vers `lexIdent`, qui s'arrête au `.`). `lexNumber` consomme désormais un `-` initial ; `-<chiffre>` → nombre. Bénéficie à tout le langage. Test parser ajouté.
- **Tests** : `three.test.ts` étendu (vecteurs, lignes, axes, grille, options, exemples qui compilent). Core **205**, codemirror 33.
- **Vérifié en navigateur** : scène riche (axes + grille + sphère-soleil + tore + cylindre + cône + boîte + vecteur + trajectoire + point en orbite) rendue en WebGL, animée, OrbitControls + auto-rotation, **0 erreur console**.

## Évaluateur d'expressions + surfaces/courbes 3D + traceur 2D (maths/physique)

Suite « ajoutez vos suggestions » : objets basés sur un évaluateur mathématique sûr.

- **`objects/expr.ts`** : interpréteur d'expressions **sûr** (pas de eval/Function/global) — tokenizer + descente récursive → closure `(scope)=>number`. Opérateurs `+ - * / % ^` (^ droite-assoc, lie plus fort que le moins unaire), fonctions (sin/cos/exp/log/sqrt/abs/min/max/…), constantes (pi/e/tau/phi), variables. `compileExpr`/`safeExpr` exportés. 6 tests.
- **`s3.surface`** : surface `z=f(x,y)` échantillonnée (grille res×res → champ de hauteurs en données) ; le runtime construit une BufferGeometry (normales calculées, double face). **`s3.curve`** : courbe paramétrique `(x(t),y(t),z(t))` échantillonnée → points → Line.
- **`{@plot[fn="…"]}`** (`objects/plot.ts`) : graphe 2D `y=f(x)` échantillonné, rendu via le **chemin Plotly déclaratif** (nœud `htsl-scene`, zéro `<script>`). Alias `plot`.
- **Fix `hasPlot`** (scene-client) : Plotly pose `js-plotly-plot` **sur** l'élément (pas dessous) → l'ancien `querySelector` rendait `hasPlot` toujours faux (redessin à chaque hydrate). Corrigé en `classList.contains(...) || querySelector(...)` → `react`/skip fonctionnent vraiment.
- **Tests** : `expr.test.ts` (6), `three.test.ts` étendu (surface/courbe/plot). Core **214**, codemirror 33.
- **Vérifié en navigateur** : surface `sin(x)cos(y)` + courbe paramétrique 3D + sinc `sin(x)/x` en 2D, rendus ensemble, 5 modifs → 0 erreur.

## Labels 3D + multi-courbes 2D (sans alourdir le moteur)

- **Labels texte 3D** (sans CSS2DRenderer ni addon) : `s3.label[text=…]` et attribut `label` sur les maillages → billboard `Sprite` + texture canvas (texte net, toujours face caméra), dessiné côté runtime via le cœur de Three.js. Disposition des géométries/matériaux/textures au teardown (anti-fuite). Le three-client reçoit `document` pour créer le canvas.
- **Multi-courbes 2D** : `{@plot}` devient un conteneur (contentModel html) ; objet `plot.curve` (fn/label/color). `renderPlot` agrège les courbes en un seul nœud Plotly multi-traces avec légende et palette par défaut. La forme `{@plot[fn=…]}` (une courbe) reste valable. Toujours rendu via le chemin déclaratif Plotly.
- **Tests** : `three.test.ts` étendu (multi-courbes + légende, label autonome + attaché). Core **216**, codemirror 33.
- **Vérifié en navigateur** : scène 3D avec labels (« origine », points A/B) + graphe « Trigonométrie » à 3 courbes (sin/cos/sinc) avec légende, 0 erreur.

## Animations 3D déclaratives par id (s3.animate)

Proposition utilisateur : des blocs d'animation référençant les objets par `id`. Implémenté + improvisations.

- **IDs** : attribut `id` sur les maillages (cible des animations).
- **`s3.animate`** : actions `move` (vers (x,y,z)), `rotate` (axis/angle), `scale` (value ou (sx,sy,sz)), `color`, `fade` (opacité), `transform` (adopte position+couleur d'un autre objet par id). Options `duration`, `delay`, `at` (départ absolu), `easing` (linear/easeIn/easeOut/easeInOut). Scène `loop` (défaut true).
- **Timeline** (`three-client.ts`) : par cible, les animations s'enchaînent (curseur séquentiel, `at`/`delay` pour chevaucher). À la construction on précalcule des segments {start, end, from, to} (état complet pos/quat/scale/color/opacity) ; au runtime, interpolation par image (lerp position/échelle/couleur, slerp rotation, ease). Les objets ciblés sont exclus du spin/orbit (exclusion mutuelle).
- **Tests** : `three.test.ts` (collecte par id, parsing move/rotate/transform, registre). Core **218**, codemirror 33.
- **Vérifié en navigateur** : exemple utilisateur (A move→rotate→scale→transform vers B) joué en boucle, 0 erreur ; capture montre A agrandi, déplacé et passé à la couleur de B.

## Vrai morph de géométrie pour transform (cube → sphère → tore…)

L'action `transform` devient un **vrai morph de forme** (pas seulement position+couleur).

- **Grille canonique commune** (`three-client.ts`, 48×32) : toute forme morphable (sphere/box/torus/cylinder/cone/plane/point) est rééchantillonnée par une fonction de surface (sphère UV ; cube = projection max-norm ; tore/cylindre/cône/plan paramétrés) → même nombre/ordre de sommets pour toutes.
- **Morph targets Three.js** : la cible A est construite avec la géométrie de A en base et la géométrie de B (même grille) en morph attribute (positions + normales). Matériau `morphTargets`/`morphNormals`. L'influence `morphTargetInfluences[0]` est pilotée par la timeline sur le segment `transform` (ease), 0→1, et remise à 0 à la boucle.
- **Sémantique** : `transform` morphe **forme + couleur sur place** (le morph encode la taille de B ; B est un gabarit, sa position n'importe pas — utiliser `move` pour déplacer). A et B doivent être des formes morphables (sinon repli sur couleur seule).
- **Vérifié en navigateur** : cube → tore réel (changement de forme vertex-à-vertex + couleur), gabarit hors champ, 0 erreur. Core 218, codemirror 33.

## Valeur brute (LaTeX) dans {!set} via guillemets

`{!set H: \tfrac{1}{2}…}` échouait : la valeur d'un set est lue comme du HTSL, donc les `{}` LaTeX deviennent des balises (`{1}` → balise invalide).

- **Fix** : une valeur de directive **entre guillemets** est lexée **verbatim** (`lexRawString` : garde `{}`/`\`, seul `\"` → `"`), émise comme un seul nœud texte. `nextNonSpace()` détecte le guillemet après le `:`. L'interpolation non quotée (`{!set who: monde}`, `text-{$c}-600`) reste inchangée.
- Usage : `{!set H: "\tfrac{1}{2}\big(p^2 + \omega^2 q^2\big)"}` puis `{@mte: H = {$H}}` → rendu KaTeX, équation numérotée + référence croisée.
- Test (`components.test.ts`) : valeur quotée verbatim, pas d'erreur, braces non parsées. Core 219.
- Vérifié en navigateur : hamiltonien H = ½(p²+ω²q²) typographié (KaTeX), 0 erreur.

## Pliage de code dans l'éditeur

Les blocs multi-lignes `{…}` / `{@…}` n'étaient pas repliables. HTSL est un
`StreamLanguage` écrit à la main (pas d'arbre Lezer) → pliage via un
`foldService` maison (`packages/codemirror/src/language.ts`) : `htslFold` compte
les accolades à partir de la fin de ligne, ignore celles dans les chaînes `"…"`
et après `\`, et renvoie la plage de la fin de ligne jusqu'au `}` fermant si
celui-ci est sur une ligne ultérieure. Branché via `LanguageSupport([…,
foldService.of(htslFold)])` ; le playground active `codeFolding()` +
`foldGutter()` + `foldKeymap`. Tests (`language.test.ts`) : pliage multi-ligne,
ligne simple non pliable, accolades dans chaînes, blocs imbriqués. Codemirror 37.
Vérifié : le marqueur `⌄` plie un `{div.card:…}` (9→6 lignes, placeholder `…`),
rendu inchangé.

## Édition de bloc réservée aux composants définis, par instance

L'édition depuis le rendu s'ouvrait pour toute balise parente. Restreinte aux
**instances de composants `{!define}`**, et chaque instance montre **son propre
appel** `{@nom[…]: ses children}` — pas la définition partagée. Le lexer porte
des offsets sur `{` `{@` `}` (`DEFINE_OPEN` inclus) ; `DefineNode` reçoit une
`range`. À l'expansion (`expand.ts`), les plages internes du template sont
retirées, et la racine de l'instance est marquée `component = nom` avec la
`range` de **l'appel** (`usage.range`, pas `component.range`). Le renderer émet
`data-htsl-component="nom"` ; le playground (`frame.ts`) cible
`[data-htsl-component]` au survol/double-clic. Vérifié : double-clic sur un `h1`
n'ouvre rien ; sur une instance, l'éditeur s'ouvre pré-rempli avec l'appel propre
à l'instance. Core 220, codemirror 37.

## Persistance & lien partageable (sans serveur)

Les documents disparaissaient au rafraîchissement et n'étaient pas partageables.
Solution 100 % client (`playground/src/persistence.ts`, voir
`.docs/13-persistance-et-partage.md`) : **auto-save** dans `localStorage`
(`htsl:doc`, écrit à chaque frappe → F5 ne perd rien) + **lien compressé** —
**Partager** encode tout le document en gzip (`CompressionStream`) → base64url →
hash `#z=`, copié dans le presse-papier ; l'ouverture décompresse
(`DecompressionStream`) et restaure, puis nettoie le hash. Rétrocompat `#s=`
(non compressé) et repli si la compression manque. Aucune dépendance, aucun
serveur. Vérifié : F5 restaure le document ; ouvrir un lien `#z=` (après vidage
du localStorage et changement de doc) restaure exactement le document partagé.

## Distribution : déploiement du playground (GitHub Pages, sans serveur)

Première étape pour rendre HTSL intégrable par d'autres (l'outil ne vivait qu'en
local). L'architecture s'y prête déjà : `compile()` produit du HTML pur et
`installHtslRuntime()` expose `window.HTSL`, hydrate au DOMContentLoaded et charge
KaTeX/Plotly/Three à la demande. Reste à distribuer. Roadmap convenue : (1)
déployer le playground, (2) publier npm `htsl` + `@noah-medra/htsl-codemirror` + bundle CDN,
(3) CLI `npx htsl build`, (4) plugins de framework. Voir
`.docs/14-distribution-et-deploiement.md`.

Étape 1 livrée : workflow `.github/workflows/deploy-playground.yml` (npm ci →
build playground → upload-pages-artifact → deploy-pages, sur push main +
dispatch, permissions OIDC). Trivial car `vite.config.ts` utilise `base: "./"`
(chemins relatifs → marche à n'importe quelle URL, sous-chemin projet inclus,
sans toucher au code) et le build importe le moteur depuis les sources. Les liens
`#z=` (location.pathname) restent valides quel que soit l'hébergement. Procédure
de création du dépôt + activation Pages documentée dans `playground/README.md`.
Build vérifié (~225 kB gzip, libs lourdes hors bundle). Pré-requis restant côté
utilisateur : créer le remote GitHub et activer Pages (pas de remote pour l'instant).

## Distribution étape 2 : packages npm `@noah-medra/htsl-core` + `@noah-medra/htsl-codemirror` + CDN

Préparation de la publication npm. Le nom `htsl` (sans scope) est pris par un
package abandonné de 2018, et l'org `@htsl` n'est pas créable (collision avec ce
package) → publication sous le **scope personnel de l'auteur** `@noah-medra`
(= son pseudo npm, aucune org requise) : cœur **`@noah-medra/htsl-core`** et
éditeur **`@noah-medra/htsl-codemirror`**. (Itéré depuis `@htsl/core` puis
`htsl-engine` avant d'arrêter ce choix.) Détails :
`.docs/14-distribution-et-deploiement.md`.

- Renommage complet : imports source/tests, alias Vite, `paths` tsconfig,
  peer/devDeps (`@noah-medra/htsl-core: "^0.1.0"`, satisfait par le workspace local et valide
  une fois publié), dep playground.
- Métadonnées de publication sur les deux packages : `repository`/`homepage`/
  `bugs`/`author`, `publishConfig.access:"public"`, `prepublishOnly`, `files` +=
  `LICENSE` (et `dist-min` pour le cœur). Fichier `LICENSE` (MIT) ajouté (racine
  + chaque package).
- Bundle CDN auto-hydratant : `src/cdn.ts` → `dist-min/htsl.auto.global.js` (IIFE)
  qui expose `htsl_engine` ET appelle `installHtslRuntime()` au chargement
  (`window.HTSL` + hydratation des `data-htsl-*`). Variantes `htsl.global.js` /
  `htsl.min.js` conservées.
- Workflow `.github/workflows/release.yml` : `npm publish` des deux packages sur
  Release GitHub (secret `NPM_TOKEN` requis).
- Vérifié : typecheck + tests (220 + 37) verts, `build:all` OK, playground
  re-testé en navigateur (0 erreur), smoke-tests Node (compile + window.HTSL),
  `npm pack --dry-run` tarballs corrects. Reste côté user : créer l'org npm
  `htsl`, `npm login`, publier.

## Publication npm effective (2026-06-16)

`@noah-medra/htsl-core@0.1.0` et `@noah-medra/htsl-codemirror@0.1.0` publiés sur
npm (visibles via `npm view`, install OK, CDN unpkg `htsl.auto.global.js` → 200).
Blocage 2FA contourné en utilisant un **code de récupération** comme `--otp`
(les tokens Publish/granular ne bypassaient pas la 2FA du compte). Pour les
prochaines releases sans code : token Automation/Granular en secret `NPM_TOKEN`
+ workflow `release.yml`. Sécurité : tokens et codes de récup exposés pendant la
session → à révoquer/régénérer côté utilisateur.

## README racine : liens « en ligne » + nom de paquet à jour

Ajout en haut du README d'un bloc **« 🌐 Essayer / utiliser »** : playground en
ligne (https://oscarmedra.github.io/htsl_engine/), documentation, install npm
`@noah-medra/htsl-core`, snippet CDN. Correction des dernières mentions obsolètes
du cœur (`htsl` → `@noah-medra/htsl-core`) dans le tableau des paquets et l'arbre.

## Loader de rendu + éditeur masqué par défaut (playground)

Masquage du « désordre » au rafraîchissement avant hydratation. Overlay
`#render-loader` (spinner) visible par défaut dans le HTML ; `FrameRenderer`
expose `firstRender` (résolue après la 1ʳᵉ hydratation réelle — `hydrate()`
attend le chargement+dessin Plotly/Three) ; `main.ts` ajoute `.is-ready` (fondu)
à ce moment, + filet `setTimeout(8 s)`. Case « Éditeur » non cochée par défaut →
rendu plein écran au boot. Vérifié en navigateur (loader visible puis fondu,
scène dessinée, 0 erreur) ; typecheck playground OK. Détails : `.docs/13`.

## Persistance de la visibilité des panneaux (playground)

Les cases « Éditeur » et « AST » mémorisent leur état dans `localStorage`
(`htsl:ui:editor`/`htsl:ui:ast`, helpers `saveFlag`/`loadFlag`). `restorePanelPrefs()`
restaure au boot avant `relayout()` ; chaque `change` sauvegarde. Défaut premier
accès : les deux masqués. Vérifié en navigateur (cocher → refresh → reste affiché ;
décocher → reste masqué ; 0 erreur ; typecheck OK). Détails : `.docs/13`.

## Disposition responsive : panneaux empilés sur mobile/tablette (playground)

`@media (max-width: 860px)` : `#panels` passe de la grille 3 colonnes à une pile
flex verticale — **rendu en haut, éditeur en bas** (`order`), AST en dernier ;
poignées masquées ; topbar/toolbar en `flex-wrap`. Le `display:flex` neutralise
les `grid-template-columns` (desktop + inline du drag). Vérifié à 375×812 et
820×1100 (rendu au-dessus, éditeur masqué → rendu plein écran) ; desktop non
régressé ; 0 erreur. Détails : `.docs/13`.

## Toggles « Éditeur » / « AST » en switches stylés (playground)

Les cases à cocher deviennent de vrais **interrupteurs** (CSS pur) : la
`<input type=checkbox>` garde id + événements (aucune logique JS touchée), seul
son `appearance` est remplacé par une piste arrondie + knob coulissant. OFF =
gris, ON = couleur accent (knob translaté), focus-visible accessible, respect de
`prefers-reduced-motion`. Vérifié en navigateur : ON bleu / OFF gris, le clic
bascule bien le panneau correspondant ; 0 erreur console.

## Prompt IA remplacé (style « générateur de documents ») + complété

Le prompt de la page Documentation est remplacé par une version fournie par
l'utilisateur, plus pédagogique et directive (« Tu es un générateur de documents
HTSL… »). Vérification du registre : les objets `mo*`/`mc.*` du prompt existent
bien (ils ne sont juste pas listés séparément par `registry.list()`). Ajout, dans
le même style, des sections **manquantes** : graphes de fonctions `{@plot}` /
`{@plot.curve}` et **scènes 3D animées `{@s3.*}`** (Three.js, avec actions
move/rotate/scale/color/fade/transform), plus `mg2.droite` / `mg3.line` /
`mg3.segment`. Tous les exemples du prompt compilent (testé). Le prompt vit
désormais dans `playground/src/ai-prompt.txt` importé en `?raw` (évite tout
échappement des backslashes LaTeX / backticks ; `vite-env.d.ts` ajouté pour les
types). `buildPrompt()`/`objectReference()` retirés de `documentation.ts`.
Vérifié en navigateur : textarea remplie, backslashes intacts, 0 erreur.

## Fix autocomplétion : ouverture sur amorces + filtrage du {@

Régression signalée : l'autocomplétion ne s'ouvrait plus en tapant dans le
playground (seul le slash marchait). Deux causes :

1. **Ouverture auto** : les versions récentes de `@codemirror/autocomplete`
   n'auto-activent plus sur des amorces à caractères non-mot (`{@`). Fix
   (`playground/src/main.ts`) : l'`updateListener` appelle explicitement
   `startCompletion` sur une vraie saisie quand le texte avant le curseur matche
   `{@…`, `{$…`, `{!…`, `[…` ou `/…` (comme le faisait déjà le slash). Gardé sur
   `isUserEvent("input")` → jamais sur une édition programmatique.
2. **Filtrage de `{@`** (bug isolé dans `packages/codemirror/src/completion.ts`) :
   la branche `{@` renvoyait `from = position du {`, donc CodeMirror filtrait les
   labels (`mti`…) contre `{@m` → 0 résultat. Corrigé en renvoyant `from = après
   {@` (filtre sur le nom seul) avec un `apply` qui remplace depuis le `{@` — même
   schéma que le slash. L'`apply` avale aussi le `}` auto-inséré par `closeBrackets`
   pour éviter un `}` en trop (`{@mti: formule}` propre).

Vérifié en navigateur : `{@`→96 objets, `{@mt`→21 filtrés, accepter `{@mti`→
`{@mti: formule}` (sans double brace), `[`→attributs filtrés. Tests codemirror
37/37 (test du `from` mis à jour : 0 → 2), typecheck OK, 0 erreur console.

## Éditeur flottant repassé en opaque (fin de la translucidité)

La translucidité de l'éditeur de bloc (fond `rgba(...,.22)` + `backdrop-filter:
blur` + ombre de texte pour la lisibilité) gênait la lecture. Repassé en
**opaque/normal** : `background: var(--panel)`, bordure 1px accent, ombre portée,
plus de flou ni d'ombre de texte ; surfaces CodeMirror sur fond blanc, barre
d'aide en gris clair neutre. Vérifié en navigateur (double-clic composant) :
fond `rgb(255,255,255)`, `backdrop-filter: none`, texte net ; 0 erreur console.

## Objets mathématiques manquants implémentés (vecteur, matrice, complexe, ensemble, intervalle, constantes)

La doc/prompt annonçait des objets `mo*`/`mc.*` qui **ne rendaient rien de
correct** (seuls `mof` et `mc.pi` existaient ; les autres fuyaient leur texte ou
rendaient vide). Implémentés dans le cœur (registre + `latexOfObject`) :

- **mov** (vecteur colonne) → `\begin{pmatrix} … \end{pmatrix}` (enfants `{c:…}`).
- **mom** (matrice) → `pmatrix`, cellules de `{row:a,b}` séparées par `,` → `&`.
- **moc** (complexe) → `a + bi` avec gestion du signe et de l'unité (im=±1, re=0…).
- **mos** (ensemble) → `\left\{ … \right\}`.
- **moi** (intervalle) → bornes `[ ]`/`] [` selon `open` (none|left|right|both).
- **mc.e / mc.inf / mc.phi / mc.i** → `e`, `\infty`, `\varphi`, `i`.

Les alias plats (`mov`…`moi`) + alias de collection (`mc.e`…) résolvent comme
prévu. Le catalogue de la doc et le prompt IA se génèrent depuis le registre →
désormais **exacts**. Tests : core **226** (6 nouveaux). KaTeX rend tout sans
erreur (vérifié en navigateur : vecteur colonne, matrice 2×2, 3−2i, {1,2,3},
[0,1[, ½·π, e/∞/φ/i). 0 erreur console.

## Objet @slide : présentations navigables (runtime, zéro JS depuis le contenu)

Nouveau tag `{@slide: {section:…} {section:…}}` : un diaporama dont chaque
`{section:…}` est un slide, avec boutons ⟵/⟶, flèches clavier, plein écran,
compteur et barre de progression. La navigation est gérée par le **runtime du
moteur** (objet de première classe, comme Plotly/Three) → le contenu n'émet
jamais de `<script>`, le modèle « zéro JS depuis le contenu » est préservé.
Détails : `.docs/15-presentations-slide.md`.

- Registre `slide.deck` (alias `slide`, cat. structure) → visible au catalogue +
  prompt IA. `objects/slides.ts` (isSlidePath). Renderer : méthode `slides()`
  (nœud `data-htsl-slides`, ne garde que les `section`). `slides-client.ts` :
  `hydrateSlides` (listeners globaux installés une fois, état dans
  `data-htsl-index` → morph-safe, pur DOM). CSS dans `mathCss` (carte, fondu,
  dégradation gracieuse sans runtime, `@media print` = 1 slide/page).
- Tests cœur 231 (+5). Vérifié en navigateur : nav boutons + clavier, compteur,
  barre, boutons désactivés aux bornes ; 0 erreur console ; typecheck OK.

## Renommage @slide → @slider (+ slides internes en @slider.slide)

Sur demande, le tag de présentation est renommé : conteneur `{@slide}` → **`{@slider}`**
et chaque slide `{section:…}` → **`{@slider.slide:…}`** (collection `slider`,
cohérent avec mg2/s3). Registre : `slider.deck` (alias `slider`) + `slider.slide`.
`objects/slides.ts` : `SLIDER_DECK_PATH`/`SLIDER_SLIDE_PATH`. Renderer : la
méthode `slides()` collecte désormais les enfants objets `slider.slide` (et rend
un `{@slider.slide:}` isolé comme `<section>`). CSS + runtime **inchangés** (ils
ciblent `.htsl-deck` / `<section>`). Tests, prompt IA et `.docs/15` mis à jour.
Core 231 verts, typecheck OK, navigation revérifiée en navigateur (1/3 → 2/3).

## Doc playground : section dédiée « Présentations »

Ajout d'une section `#slides` (+ entrée de nav sous « Visualiser ») dans
`documentation.html` expliquant `{@slider:}` / `{@slider.slide:}` (boutons,
clavier, plein écran, PDF 1 slide/page, dégradation gracieuse). Le catalogue
auto liste déjà `slider.deck`/`slider.slide`. Vérifié en navigateur (nav,
section, bouton Copier, catalogue) ; 0 erreur.

## Lot 1 « pédagogie » : encadrés sémantiques (@theorem, @definition, @proof…)

Premier lot de la feuille de route pédagogique : des encadrés stylés et
auto-numérotés (équivalent amsthm). 7 types (théorème/définition/propriété/
exemple numérotés ; démonstration/remarque/attention non), alias FR, attributs
title + label, renvoi cliquable `{@ref[to=…]/}`. Détails : `.docs/16`.

- `objects/callout.ts` : `CALLOUT_TYPES`, `buildCalloutContext` (numérotation
  par type + labels, renvois en avant). Registre : 7 encadrés (cat. document) +
  `callout.ref` enregistrés par boucle. Renderer : `callout()`/`calloutRef()`
  (pur HTML, aucun JS), encadré labellisé = ancre `id`. CSS par type dans
  `mathCss` (bordure + en-tête teinté, ∎ pour proof, break-inside print).
- Prompt IA + doc playground (section #callouts) + catalogue (auto) à jour.
- Tests cœur 239 (+8). Vérifié en navigateur (5 encadrés, KaTeX dedans, renvoi
  cliquable) ; typecheck OK ; 0 erreur console.

## Lot 2 « pédagogie » : @reveal (correction cachée) + @tabs (onglets)

Workflow exercice corrigé. `{@reveal[title=…, open=]}` = `<details>` natif (zéro
JS). `{@tabs:}` + `{@tabs.tab[title=…]:}` = onglets hydratés par le runtime
(`tabs-client.ts`, listener unique/fenêtre, index dans `data-htsl-tab`,
morph-safe). Détails : `.docs/17`.

- Registre : reveal (alias solution/spoiler), tabs, tabs.tab (cat. structure).
  Renderer : reveal()/tabsBlock()/tabsTab() + helper childrenHtml(). Runtime :
  hydrateTabs branché dans hydrate()+purge(). CSS (mathCss) : `<summary>` ▸/▾,
  barre d'onglets (actif souligné), dégradation gracieuse + print.
- Prompt IA + doc (#interactive) + catalogue (auto) à jour.
- Tests cœur 243 (+4). Vérifié en navigateur : bascule d'onglets au clic + KaTeX
  dans les panneaux, `<details>` ouvrable ; typecheck OK ; 0 erreur console.

## Lot 3 « pédagogie » : @quiz (QCM) + @flashcard

Auto-évaluation. `{@quiz:}` ({q}/{opt}/{opt[correct=true]}/{explain}) gradé par le
runtime (✓/✗ + révélation + explication, verrouillé). `{@flashcard:}`
({front}/{back}) = retournement 100% CSS (checkbox+label+rotateY 3D, id unique
par compteur renderer). Détails : `.docs/18`.

- Registre : quiz (alias qcm) + flashcard (alias carte). Renderer : quiz()/
  flashcard() + helpers els()/elementBody(). Runtime : quiz-client.ts (hydrateQuiz,
  listener unique/fenêtre, état data-htsl-answered) ; flashcard sans runtime. CSS
  (mathCss) : options ✓/✗, explication, carte 3D + print.
- Booléen sans valeur non supporté → `[correct=true]`. Prompt IA + doc (#quiz) +
  catalogue (auto) à jour.
- Tests cœur 247 (+4). Vérifié en navigateur (graduation quiz, flip flashcard
  verso au-dessus) ; typecheck OK ; 0 erreur console.

## Lot 4 « pédagogie » : @chart (graphiques de données, Plotly)

`{@chart[type="bar|pie|line|histogram", title…]: {pt[x=…, y=…]/} …}` (histogramme
via `values="a,b,c"`). Réutilise la voie Plotly déclarative (`objects/chart.ts` :
`renderChart` → figure `{data,layout}` → nœud `data-htsl-scene` dessiné par
`hydrateScenes`). Aucun nouveau runtime. Détails : `.docs/19`.
- Registre : objet `chart` (alias graphique, cat. géométrie) ; `pt` = élément.
  Renderer : dispatch après `@plot`. Bar = couleur/catégorie, pie = labels+%,
  line = scatter, histogram = nbinsx.
- Tests cœur 253 (+6 ; bug de test `spec(src)`→`spec(compile(src))` corrigé).
  Vérifié en navigateur (barres + camembert avec % + histogramme dessinés) ;
  typecheck OK ; 0 erreur console. Prompt IA + doc (#charts) + catalogue (auto).

## Lot 5 « pédagogie » : @variations + @signs (tableaux français)

Le tableau de variations et le tableau de signes (différenciateur unique au
lycée/prépa). `{@variations[var, fn]: {pt[x, y]/} {up|down/} …}` (positions
haut/bas déduites des flèches) ; `{@signs: {pt[x]/} {pt[x, zero=true]/} {s:+|-} …}`.
Rendu = grille CSS pure, valeurs en KaTeX (`inlineMath` exporté de math.ts).
Détails : `.docs/20`.

- `objects/variations.ts` (isVariationsPath, renderVariations/renderSigns,
  collect()). Renderer : dispatch avec this.options.katex. Registre : variations
  + signs (cat. formules) ; pt/up/down/s = éléments. CSS (mathCss) : grille,
  alignement top/bottom, flèches ↗↘.
- Booléen sans valeur → `zero=true`. Prompt IA + doc (#tables) + catalogue (auto).
- Tests cœur 257 (+4). Vérifié en navigateur (variations de x²-2x, signes de
  2x-2, 13 KaTeX) ; typecheck OK ; 0 erreur console.

## Lot 6 « pédagogie » : @param — paramètre interactif (« moment Desmos »)

Un curseur `{@param[name, min, max, step, value]/}` pilote en direct un `{@plot}`
dont la fn l'utilise. Reste « zéro JS depuis le contenu » : le runtime écoute le
curseur, ré-évalue la fonction avec l'interpréteur sûr (compileExpr) et fait un
Plotly.restyle. Détails : `.docs/21`.

- `objects/param.ts` (isParamPath, buildParamContext, paramValues, renderParam).
  plot.ts : renderPlot(node, hashAttr, params) échantillonne avec les défauts +
  émet data-htsl-fn/xrange/samples/params si une courbe unique utilise un param.
  renderer : paramCtx + dispatch. runtime : param-client.ts (hydrateParams,
  listener input 1×/fenêtre, window.__htslParams, restyle). PlotlyLike + restyle.
  registry : param (alias curseur, cat. géométrie). css : .htsl-param.
- Tests cœur 262 (+5). Vérifié en navigateur : y=a·sin(b·x), bouger a (1→3)
  multiplie le graphe par ~3 en direct, curseurs indépendants ; typecheck OK ;
  0 erreur. Prompt IA + doc (#param) + catalogue (auto).
- Limite v1 : une ré-édition réinitialise les curseurs (morphdom).
- Feuille de route pédagogique BOUCLÉE (lots 1–6).

## Contenu par défaut du playground : « grand tour » complet (showcase)

Le document par défaut (examples[0], affiché aux nouveaux visiteurs via
`initialDoc()` = `loadLocal() ?? examples[0]`) devient une démonstration
exhaustive utilisant TOUS les objets pédagogiques (encadrés, formules/objets
imbriqués, géométrie 2D/3D + plan complexe, graphes + paramètre interactif,
tableaux variations/signes, charts, scène 3D animée, quiz/flashcard/tabs/reveal,
slider). Stocké dans `playground/src/grand-tour.txt` importé en `?raw` (évite la
corruption des backslashes LaTeX), branché via `import grandTour` dans
`examples.ts` (remplace l'ancien String.raw inline).

Vérifié : compile sans erreur (0 marqueur), et en navigateur (nouvel utilisateur,
localStorage vidé) tout rend — 52 KaTeX, 11 Plotly, scène 3D (3 canvas), 5
encadrés, quiz, 2 flashcards, onglets, slider, 2 curseurs, 2 tableaux ; éditeur
masqué par défaut (rendu plein écran) ; 0 erreur console ; typecheck OK.

## Publication npm 0.1.1 (2026-06-24)

`@noah-medra/htsl-core@0.1.1` et `@noah-medra/htsl-codemirror@0.1.1` publiés
(visibles via `npm view`, CDN unpkg `htsl.auto.global.js@0.1.1` → 200). Inclut
tout l'accumulé depuis 0.1.0 : objets math complets, @slider, fix autocomplétion,
et les 6 lots pédagogie. Publication débloquée par un token d'accès qui contourne
la 2FA (les tokens « Publish » ne passent pas). Sécurité : tokens exposés en
session → à révoquer côté utilisateur.

## Éditeur de bloc flottant : boutons Annuler/Valider (fin de la validation auto)

L'éditeur de bloc (double-clic sur une instance de composant dans le rendu)
ne valide plus automatiquement à la perte de focus. Ajout d'une barre
« Annuler » / « Valider » (block-editor.ts) ; suppression du handler `blur`
auto-commit (et de l'import `completionStatus` devenu inutile). « Valider » (ou
⌘/Ctrl+Entrée) applique, « Annuler » (ou Échap) abandonne ; cliquer ailleurs
laisse l'éditeur ouvert. CSS `.block-editor-foot`/`.be-btn` (Valider = accent).
Vérifié en navigateur : ouverture avec le bon contenu, blur n'applique rien
(éditeur reste ouvert, doc inchangé), Valider applique et ferme. typecheck OK.
(NB repéré au passage : `carte` est désormais réservé — alias de @flashcard —
donc inutilisable comme nom de composant.)

## Composants : un `{!define}` masque un objet intégré (fin des collisions de noms)

Avant, nommer un composant comme un objet/alias intégré levait « collision avec
un objet enregistré » — donc `carte` (alias de @flashcard), `ref`, `graphique`…
étaient de fait réservés. Nouveau modèle « l'intention de l'auteur gagne » :
la table des composants (`expand.ts`) est indexée par le **nom exact écrit** et
l'usage est résolu via `rawPath`. Un `{!define carte}` masque alors uniquement
`{@carte}` ; le nom canonique `{@flashcard}` atteint toujours l'objet intégré.
Plus de mot réservé ; seul le doublon de define reste une erreur. `isKnownObject`/
`resolvePath` retirés de expand.ts (import inutile). Tests components.test.ts :
+2 (ombrage + nom canonique encore joignable) → 22 ; suite core 263 verte.
Vérifié en navigateur : `{@carte}` rend le composant utilisateur (`p.mine`),
`{@flashcard}` rend bien la flashcard intégrée, aucune bannière d'erreur.

## Médias de première classe : images, vidéos, audio, embeds + attributs booléens nus

Images étaient déjà gérées (`{img}` enregistré). Désormais `figure`, `figcaption`,
`video`, `audio`, `source`, `iframe` sont **enregistrés** (autocomplétion, snippets,
doc, validation d'attributs) — avant ils « marchaient » seulement faute de liste
blanche de balises. Ajout des **attributs booléens nus** : `{video[controls]:}`
(parser accepte `[attr]` sans `=` → stocké "true" ; renderer émet l'attribut **nu**
`<video controls>` pour un jeu de booléens HTML, l'omet si `=false`). Rétro-compatible
(`[controls=true]` donne `<video controls>` au lieu de `controls="true"`).

- parser.ts : attribut nu = booléen "true".
- renderer.ts : `BOOLEAN_ATTRS` → émission nue / omission.
- registry.ts : figure/figcaption/video/audio/source/iframe + attrs (poster, controls,
  autoplay, loop, muted, playsinline, allowfullscreen…) ; img gagne width/height.
- tests : media.test.ts (13) ; parser.test.ts mis à jour (bare attr = boolean) ;
  suite core 275 verte ; codemirror 37 verte.
- AI prompt (playground) : section « Médias » + règle attributs booléens.
- doc : .docs/22-medias-images-video.md.

Vérifié en navigateur : image data-URI décodée (naturalWidth>0), figure/figcaption,
`<video controls>` (attribut **nu**) + `<source>`, `<audio>`, `<iframe allowfullscreen>` ;
0 erreur console.

## Délimiteurs de matrices + objet tenseur @mot

Deux ajouts à la couche math. (1) Attribut `delim` sur `@mov`/`@mom`/`@mot` :
paren ( ) [défaut], bracket [ ], brace { }, bar |·| (déterminant), norm ‖·‖,
none — via `matrixEnv()` (synonymes FR tolérés : crochet/accolade/norme/aucun).
(2) Nouvel objet unifié `@mot` (math.object.tensor) : vecteur ({c:…}), vecteur
ligne (une {row:…}), transposé (orient=col), matrice (plusieurs {row:…}) et
**tenseur** rang 3 ({slice:{row…}…} → tranches 2D côte à côte, étiquetées via
\underset, sinon numérotées). HTSL affiche, ne calcule pas.

- math.ts : matrixEnv/matrixRow/linesOf/tensorLatex ; cases vector/matrix (delim)
  + tensor.
- registry.ts : DELIM (enum) ajouté à mov/mom ; math.object.tensor (mot) enregistré.
- tests : tensor.test.ts (13) ; core 287, codemirror OK.
- ai-prompt.txt : délimiteurs + @mot ; .docs/23 : page dédiée.

Vérifié en navigateur : [ ], |·|, ‖·‖ et tenseur (2 tranches k=1/k=2) rendus par
KaTeX sans erreur ; autocomplétion de @mot ; 0 erreur console.

## Marqueurs de listes ordonnées {ol[type=…]}

Attribut présentationnel `type` sur {ol} : num 1. (défaut, inchangé), alpha (a),
Alpha (A), roman (i), Roman (I), paren 1). Le type est consommé par le renderer
(openTag, OL_MARKER_CLASS) et mappé vers une classe .htsl-ol-* ; num/inconnu →
défaut sans erreur ; fusion avec les classes de l'auteur. CSS par défaut (mathCss) :
compteurs personnalisés (counter-reset/increment + li::before) pour les formats
parenthésés que list-style-type seul ne fait pas. {ol} sans type = HTML identique
(test). Registre : type (enum) documenté. Tests : ol-marker.test.ts (11) ;
monorepo vert (typecheck 0, build 0, core 308 + codemirror 37). README + .docs/24.
Branche feat/ol-marker-types (non poussée).

## Encadrés sémantiques : jeu complet (12 nouveaux)

Complète le jeu initial (théorème/définition/propriété/exemple/preuve/remarque/
attention) pour couvrir les environnements math usuels. Architecture centralisée
(CALLOUT_TYPES) → 1 ligne par type + 1 ton CSS. Ajoutés numérotés : proposition,
lemme (lemma), corollaire (corollary), assertion (Claim→Assertion), conjecture,
axiome, construction, algorithme (en-tête monospace). Non numérotés : notation,
observation. Assumption & Hypothesis → un seul « Hypothèse » (compteur partagé,
alias hypothesis/assumption/hypothese/hyp). Chaque type a sa couleur.
Tests callout.test.ts → 13 ; core 313 + codemirror 37. Prompt IA + .docs/16 MAJ.
Vérifié en navigateur (10 encadrés, couleurs distinctes, KaTeX, 0 erreur).

## Encadrés : l'indentation du source ne crée plus d'espacement

Écrire un encadré multiligne ({@proposition: ⏎ texte indenté ⏎ }) recopiait le
\n + indentation dans le HTML → espace disgracieux avant le premier mot. Le corps
des encadrés est désormais trimmé (renderer.callout, .trim()) : aller à la ligne
après les deux-points rend pareil qu'écrire directement. Test dédié (callout.test
→ 14) ; core 314. Vérifié en navigateur (avant/après capturés).

## Playground : disposition « Empilé » (rendu en haut, éditeur en bas)

Nouvelle bascule « Empilé » (topbar) : #panels passe en flex-column, rendu pleine
largeur en haut, éditeur en dessous (poignée data-gutter=1 → row-resize pilotant
--stack-render 15-85 %). Pour projeter à un public sans la division gauche/droite ;
Empilé + Éditeur masqué = mode présentation (rendu plein écran). État persisté
(htsl:ui:stacked). index.html + style.css + main.ts. Vérifié en navigateur (0 erreur).

## Playground : aide contextuelle en infobulle au survol (fin du panneau du bas)

Le panneau d'aide fixe en bas de l'éditeur (documentation de l'objet sous le
curseur) prenait de la place. Remplacé par une **infobulle CodeMirror au survol**
du nom de composant (comme un vrai éditeur) : help.ts exporte htslHoverDoc
(hoverTooltip) qui décrit l'objet/élément via registry.describe et l'affiche
au-dessus du token. Retrait du div #help, de helpEl et des appels updateHelp.
CSS .help repensé pour la popup (+ ombre/rayon via .cm-htsl-hover). Vérifié en
navigateur (survol de {@plot → {@math.plot.fn} + table d'attributs ; panneau bas
absent ; 0 erreur).

## Playground : clic sur un composant → sélection du code dans l'éditeur (fin de la modale)

Suppression de la modale flottante (block-editor.ts). Désormais un clic sur une
instance de composant dans le rendu sélectionne et fait défiler son code
{@nom[…]:…} dans l'éditeur principal (affiche l'éditeur s'il était masqué),
l'édition se fait sur place. frame.ts : dblclick→click (sans rect). main.ts :
onBlockClick = view.dispatch({selection, scrollIntoView}) + focus. Retrait de
openBlockEditor/closeBlockEditor/onElementEdit + CSS .block-editor/.be-*.
block-editor.ts supprimé. Vérifié en navigateur (sélection exacte, 0 modale, 0 erreur).

## Playground : suppression du flash de contenu non stylé (FOUC) au chargement

Au chargement/rafraîchissement, le HTML brut (police Times, cases au lieu des
switches…) apparaissait une fraction de seconde avant l'application du CSS (importé
par main.ts, script module différé). Correctif : CSS critique inline dans <head>
(#app { visibility: hidden }, html { background:#fff }) ; main.ts révèle l'app
(#app visibility:visible) juste après restorePanelPrefs()+relayout() (styles+layout
prêts). Filet de sécurité : petit script inline qui révèle après 3 s si le module
tarde. Vérifié en navigateur (app stylée d'emblée, 0 erreur).

## Playground : mode lecture — éditeur du bas replié au défilement (empilé)

En disposition empilée, faire défiler le rendu replie auto l'éditeur du bas
(classe editor-collapsed, rendu plein écran) ; il revient au clic sur un composant
ou via la case Éditeur. frame.ts : callback onScroll (scroll de la contentWindow).
main.ts : onRenderScroll (garde stacked + editor visible), retrait dans onBlockClick
et relayout. CSS #panels.stacked.editor-collapsed. Vérifié (scroll→masqué,
clic→revient+sélection, côte à côte inchangé, 0 erreur).

## Slider : transitions (fade/slide/zoom) + défilement automatique

Attribut transition (none/fade/slide/zoom → animation d'entrée keyframe, respecte
reduced-motion) et autoplay ("8s"/"2m"/"500ms" via parseDurationMs → data-htsl-autoplay)
+ loop. Runtime slides-client.ts : setInterval d'avance, bouton ▶/⏸, barre de
progression = compte à rebours, pause sur nav manuelle, auto-start (sauf reduced-motion).
renderer émet data-htsl-transition/autoplay/loop + bouton play conditionnel. CSS mathCss.
Registre + prompt IA + .docs/15. Core 319, codemirror 37, monorepo vert. Vérifié navigateur.
Aussi : annulation du repli auto de l'éditeur au scroll (retour au choix via la case Éditeur).

## Playground : galerie de modèles à la place de la palette d'insertion

La palette d'insertion d'objets (peu utile) est remplacée par une galerie de
modèles cliquables groupés par catégorie (bouton « 📄 Modèles »). Un clic charge
le modèle dans l'éditeur (annulable). examples.ts : +category/description +
TEMPLATE_CATEGORIES + 4 nouveaux modèles (présentation animée, cours/théorèmes,
quiz/cartes, graphes). templates.ts (nouveau), palette.ts supprimé. L'insertion
inline reste via « / ». Vérifié navigateur (12 modèles/7 catégories, chargement,
recherche ; 0 erreur). Build OK.

## Éditeur : coloration des balises HTML de base (div, p, h1…)

Bug : les balises simples n'étaient pas colorées (les @objets si). Cause : le nom
de jeton "tag" (et string/comment/keyword) est legacy CodeMirror → mappé vers les
tags lezer standards, pas nos Tag.define() custom → HighlightStyle ne s'appliquait
pas. Fix : styliser aussi t.tagName/t.string/t.comment/t.keyword (language.ts).
Vérifié navigateur (div/p/h1/a bleus & gras, href violet, chaînes, commentaires).
codemirror 37 vert. (Paquet codemirror → nécessitera republish npm pour les consommateurs.)

## Playground : rendu en temps réel (débounce 150 ms → coalescé par frame)

Le rendu attendait 150 ms après la frappe (délai perceptible). Remplacé par un
rendu coalescé via requestAnimationFrame (au plus un rendu par frame) → le texte
suit la frappe en temps réel. compile+render du grand tour mesuré à ~3,5 ms (<<
16 ms/frame). La sauvegarde localStorage est désormais throttlée séparément
(400 ms) au lieu d'écrire à chaque frame. rAF se met en pause quand l'onglet est
caché (efficace) et rattrape l'état courant au retour. main.ts uniquement.

## Playground : garder le dernier rendu valide en cas d'erreur de syntaxe

Une erreur en cours d'édition (un `\` final, un bloc non fermé, un tag à moitié
tapé) vidait/dégradait le rendu : le parseur tolérant « récupère » et render() ne
lève pas, donc l'ancien code appliquait un rendu cassé. Fix (main.ts run()) : ne
(ré)appliquer le rendu que si errors.length === 0 ; sinon on garde le dernier bon
rendu et on affiche l'erreur dans le bandeau (+ « le rendu affiche la dernière
version valide »). Le rendu se met à jour dès que la source redevient valide.
Vérif moteur : le cas `\` final produit bien 1 nœud d'erreur → application sautée.
(Vérif navigateur en direct empêchée par la mise en veille : panneau caché → rAF gelé.)

## Playground : une formule LaTeX incomplète garde le dernier bon rendu

Cas signalé : un LaTeX incomplet (ex. `w^`) est syntaxiquement valide en HTSL (0
erreur de parsing) mais KaTeX échoue — avec throwOnError:false (défaut du cœur),
render() réussissait et affichait le brut/rouge, remplaçant le bon rendu. Fix
playground-only : main.ts enveloppe katex pour forcer throwOnError:true (strictKatex)
→ une formule invalide/incomplète fait throw render(), que run() attrape déjà →
dernier bon rendu conservé + bandeau (« Formule LaTeX invalide ou incomplète — … »).
Le cœur garde throwOnError:false pour les documents publiés (dégradation gracieuse).
Vérifié moteur : @mta avec `w^` → throw en strict, OK en gracieux, `w^2` OK en strict.

## Nouveaux objets : encadré neutre {@panel} & étapes numérotées {@stepper}

{@panel} (alias overview/box/panneau) : encadré sans étiquette ni numéro, attribut
color (slate défaut + 7 couleurs) et title optionnel. {@stepper} + {@step} (alias
etapes/etape) : conteneur parent qui numérote auto ses steps (badge + timeline
verticale), title optionnel par step. renderer (panel/stepper/step + panelColor),
registry (3 objets), css (.htsl-panel*/.htsl-stepper/.htsl-step*). Rendu pur, 0 JS.
Tests panel-stepper.test.ts (9) ; core 328, codemirror 37. Prompt IA + .docs/25.

## Retouche panel/stepper (retour utilisateur)

- {@panel} : suppression de la bordure gauche accentuée → bordure fine uniforme + fond teinté (le titre garde la couleur d'accent).
- {@step} : le titre n'est plus un gros titre. Chaque étape est une boîte encadrée avec une petite étiquette « Étape N » (+ « — Titre » si fourni) posée sur la bordure haute (style légende de fieldset), au lieu de la timeline badge+titre. Tests panel-stepper.test.ts mis à jour (htsl-step-label). Core 328.

## Lot 1 des composants suggérés : mise en page & touches

5 objets purs (0 JS) : {@columns}+{@col} (grille responsive), {@deflist} (glossaire
dt/dd), {@timeline}+{@event} (frise datée), {@mark} (surligneur), {@badge}/{@pill}
(pastille inline, palette partagée avec {@panel}). renderer + registry (7 objets) +
css. Tests layout-lot1.test.ts (8) ; core 336, codemirror 37. Prompt IA + .docs/26.
Reste : lot 2 (exercise/checklist/stepper guidé/numberline), lot 3 (chimie/code/qty/vérité).

## Lot 2 des composants suggérés : pédagogie

4 objets (0 JS de contenu) : {@exercise}+{solution} (numéroté par doc + correction
repliable via <details>), {@checklist} (cases natives), {@stepper[guided=true]}
(étapes repliées en <details>), {@numberline} (droite graduée SVG : point + segment
avec bornes ouvertes/fermées). renderer (exercise/checklist/numberline + step guided
+ helpers numAttr/endpoint), registry (3 objets + attr guided), css. Tests
pedagogy-lot2.test.ts (8) ; core 343, codemirror 37. Prompt IA + .docs/27.
Reste : lot 3 (chimie/code/qty/table de vérité).

## Lot 3 des composants suggérés : scientifique

4 objets : chimie {@ce} (\ce{…} mhchem ; playground charge katex/contrib/mhchem),
{@qty} (valeur + unité \mathrm), {@truthtable} (table V/F colorée), {@codeblock}
(bloc de code VERBATIM via nouveau content model "raw" dans le lexer ; classe
language-… compatible highlight.js). ContentModel += "raw". renderer (truthtable/
codeblock + cases ce/qty dans math.ts), registry (4 objets), css, lexer (raw obj).
Tests science-lot3.test.ts (7) ; core 349, codemirror 37. Prompt IA + .docs/28.
Série des 3 lots (mise en page / pédagogie / scientifique) terminée.

## Playground : éditer un dossier local (File System Access) — Voie B

Ouvrir un clone local d'un repo .htsl et éditer/créer/enregistrer sur le disque,
sans serveur ni jeton, repos privés inclus (git reste à l'utilisateur). Bouton
📂 Dossier → showDirectoryPicker ; tiroir listant les .htsl (récursif) ; clic =
charger ; Ctrl/Cmd+S = écrire ; ＋ Nouveau = créer ; réouverture du dernier dossier
(IndexedDB) ; indicateur « ● non enregistré » ; repli Firefox/Safari. Nouveau
module files.ts + câblage main.ts + UI (index.html) + CSS. Playground only, 0 core.
Câblage vérifié (UI + fsSupported + 0 erreur) ; le flux réel (picker) se teste
côté utilisateur (geste requis). .docs/29.

## Pivot : « Ouvrir un fichier » (au lieu d'un dossier) — compatible Brave

Brave désactive l'API File System Access (showDirectoryPicker) ; et le besoin réel
était juste d'ouvrir le contenu d'UN fichier. Pivot : bouton 📂 Ouvrir →
openFilePicker() qui tente showOpenFilePicker (Chrome/Edge → handle + réécriture en
place) puis retombe sur <input type=file> (Brave/Firefox/Safari, universel). Ctrl/Cmd+S
= réécriture (handle) ou téléchargement (sinon). Suppression du tiroir dossier + des
helpers folder (listHtsl/pickFolder/IndexedDB…). files.ts réécrit, main.ts adapté,
index.html (bouton + drawer retiré), css nettoyé. Playground only. .docs/29 réécrit.

## Slider : la transition ne rejoue plus à chaque frappe (« fait du bruit »)

Bug : l'animation d'entrée était sur .is-active → éditer dans un deck re-rendait le
bloc, le morph retirait/remettait is-active → l'animation rejouait à chaque frappe
(clignotement). Fix : animation liée à une classe transitoire .htsl-slide-enter
ajoutée par le runtime (slides-client) uniquement sur un vrai changement de slide
(go() si l'index change, tickAuto) — jamais dans applyState/hydratation. CSS :
règles d'animation sur .htsl-slide-enter (+ reduced-motion). Vérifié navigateur
(0 replay en frappe, navigation anime + se stabilise). Core 349, codemirror 37.

## Document paginé `{@document}` / `{@page}` — livre & PDF propre

Nouveau couple parent/enfant (comme slider/slide) pour rédiger des documents longs /
livres et imprimer proprement. `{@document}` (alias livre/pages ; attrs format
a4|letter|a5, numbers, mode flow|book) contient des `{@page}` (alias page/feuille,
numérotées). Écran : feuilles blanches en min-height qui grandissent (rien coupé).
Impression : chaque page démarre sur une feuille neuve (break-before:page) et son
débordement continue tout seul sur la suivante (pagination native = la « duplication
en deux » demandée, zéro JS). Correctif du vrai bug « composants cachés en PDF » :
runtime.ts wirePrint écoute beforeprint → ouvre tous les <details> repliés (guided
steps, solutions, reveal) puis les restaure sur afterprint (CSS seul insuffisant :
shadow DOM). Mode livre (book-client.ts, calqué slides-client) : feuilletage page à
page, flèches/←→, compteur, tourne-page 3D via classe transitoire posée seulement sur
vrai changement (pas de bruit à la frappe), reduced-motion respecté ; impression
montre toutes les pages. Bouton « ⬇ PDF » dans le composant (data-htsl-pdf) câblé par
wirePrint : fixe le titre (nom du PDF) et print() du document seul. Rappel navigateur :
pas d'écriture silencieuse de PDF possible → vrai PDF via « Enregistrer au format PDF »
de la boîte d'impression (le rasterisation image écartée : texte flou). Vérifié
navigateur (bouton→print, titre=titre, <details> ouvert pendant l'impression puis
restauré, 0 erreur). registry/renderer/css/runtime/index + tests/paged-document.test.ts
(10). Core 356, codemirror 37. .docs/30.

## {@document}/{@page} : en-tête, pied de page & cadrillage

Options ajoutées, effectives uniquement dans le contexte document (héritées de
{@document}, surchargeables par {@page}) : grid (none|lines|squares|dots, alias
grille/lignes), header, footer. docPage rend header? + .htsl-doc-content + footer? ;
le numéro (numbers) migre dans le pied ; feuille en flex column → pied collé en bas.
Cadrillage = fond CSS (n'imprime qu'avec « Graphiques d'arrière-plan »). En-tête/pied
= une fois par page logique (pas de répétition sur une page qui déborde sur 2 feuilles
— limite @page). @page{margin:16mm} en impression. Type PageOptions + helper docGrid.
exactOptionalPropertyTypes → header?/footer?: string|undefined. Vérifié navigateur
(page 1 défauts squares/en-tête/pied/n°1 ; page 2 surcharge lines/en-tête/n°2 ; pied
en bas ; 0 erreur). Tests 10→14. Core 360, codemirror 37 (400). .docs/30 complété.

## Impression : la grille remplit toute la feuille du PDF

Bug : à l'export PDF le cadrillage s'arrêtait après le texte (min-height:0 en print
réduisait la feuille au contenu). Fix : @page{margin:0} (padding 20mm de la page =
marge), .htsl-doc-page width:100% + min-height par format ~1mm sous la feuille (296/
278/209mm) → contenu flex + grille jusqu'en bas, sans feuille blanche parasite. Mode
livre en print : page courante display:flex !important (au lieu de block). Vérifié
écran (A4 1123px, contenu flex 879px). Core 360, codemirror 37 (400). .docs/30.

## Doc 1 page → 1 feuille PDF (conflit @page corrigé) + alerte de débordement

Bug : un {@document} d'une page sortait sur 2 feuilles. Cause : frame.ts imposait
@page{margin:1.8cm 2cm} (imprimable ~261mm) vs page réglée ~296mm → débordement. Fix :
frame.ts @page{margin:0} + body{padding:1.8cm 2cm} (marges des docs ordinaires), et le
moteur neutralise pour les documents via body:has(.htsl-doc){margin:0;padding:0} → page
296mm sur feuille 297mm = 1 page, grille remplit toujours. Nouvelle feature : alerte de
débordement — runtime markPageOverflow() compare offsetHeight au min-height (1 feuille)
et pose .htsl-doc-page--overflow → badge rouge « ⚠ Le contenu déborde de la page »
(::before, non bloquant, masqué en print). Vérifié (courte pas d'alerte / longue alerte).
Piège octal : "\26A0" dans un template literal → utiliser le caractère ⚠ direct. Core
360, codemirror 37 (400). .docs/30.

## Correctif duplication PDF : page qui déborde en block (pas flex)

Bug (vu dans un PDF réel) : une {@page} qui s'étale sur plusieurs feuilles dupliquait
des lignes (flex + fragmentation = bug d'impression Chrome). Fix minimal : la classe
.htsl-doc-page--overflow (déjà posée par le runtime quand la page dépasse une feuille)
bascule la page en display:block → pagination propre, plus de duplication. Les pages
qui tiennent (une feuille, jamais fragmentées) gardent le flex (pied en bas, grille
remplie). Vérifié écran : page courte flex/1 feuille, page longue block. Core 360,
codemirror 37 (400).

## Formats de page étendus (A/B/C, US, tailles libres)

{@document[format=…]} accepte a0–a10, b0–b10, c0–c10, letter/legal/tabloid/ledger/
executive/statement, dl, card, + taille libre quotée "300x400"/"30x40cm"/"8.5x11in".
Renderer : PAGE_FORMATS + parseCustomFormat → variables CSS --htsl-doc-w/-h (mm
arrondies) + --htsl-doc-pad (20/15/10/6/4mm selon petit côté) posées sur .htsl-doc ;
.htsl-doc-page lit les variables (écran flow/livre + print min-height calc(h-1mm)).
format=string dans le registre. Custom doit être quoté (lexer). Tests 14→16 (402).

## Formats présentation 16:9/4:3 + aperçu à l'échelle (aspect-ratio)

Noms slide/slide169/diapo (16:9, 338.67×190.5mm) et slide43 (4:3, 254×190.5mm).
Aperçu : la page utilise aspect-ratio: var(--htsl-doc-ar) (posé par le renderer) →
proportions respectées même quand la largeur est bornée au panneau (une diapo 16:9 ne
paraît plus carrée) ; print = aspect-ratio auto + min-height mm. Détection de
débordement basée sur offsetWidth×(h/w) au lieu d'un min-height fixe (marche à toute
échelle). Tests 16→17 (403).

## PDF au bon format (règle @page size émise par le document)

Le PDF sortait toujours en A4 (le CSS dimensionne l'élément page, pas la feuille @page,
non pilotable par style inline). Fix : le renderer émet <style>@media print{@page{size:
<w>mm <h>mm;margin:0}}</style> selon le format → PDF en A3/diapo paysage/etc. (après le
@page{size:A4} du playground → l'emporte). Tests 17→18 (405).

## Édition mode livre : reste sur la page courante (morph préserve l'index)

En mode=book, éditer une page > 1 ramenait l'aperçu page 1 (le renderer émet toujours
data-htsl-book-index=0, écrasé par le morph). Fix playground frame.ts : onBeforeElUpdated
reporte STATE_ATTRS (data-htsl-book-index, data-htsl-index) de l'élément vivant vers le
nouveau nœud → position livre/slide préservée à travers les re-rendus. Vérifié (édition
page 2 reste page 2).

## Clic sur une page → sélection source (comme les composants)

rangeAttr généralisé aux ObjectNode ; {@document} et chaque {@page} portent
data-htsl-range. frame.ts : selectableBlock() = [data-htsl-component],
.htsl-doc-page[data-htsl-range], .htsl-doc[data-htsl-range] au clic → onBlockClick ;
garde sur les contrôles (data-htsl-pdf, htsl-book-btn, htsl-deck-btn). Vérifié (clic
page 2 sélectionne sa source en flow et en livre ; flèches ne sélectionnent pas).
Tests 18→19.

## Aperçu doc à taille réelle + zoom (corrige fausses alertes / h-full / PDF cassé)

Deck format=slide Tailwind (h-full) : presque toutes les pages signalées déborde + PDF
cassé (pied qui monte, contenu en haut). Causes : largeur bornée + aspect-ratio →
contenu plus haut que la boîte réduite → faux débordement ; Tailwind async ; page
faussement en débordement → display:block → h-full cassé. Fix : pages à taille réelle
(width var, min-height var, plus d'aspect-ratio) + zoom du doc (--htsl-zoom, reset en
print) pour tenir dans le panneau (pas de reflow) → détection juste, h-full intact. La
bascule block n'a plus lieu qu'en print. markDocZoom() + scheduleDeferredRecalc()
(relance après chargement CSS externe). Vérifié (32 diapos toutes flex, 1 signalée,
1280×720, zoom 0.584). 405 tests.

## PDF paysage tourné corrigé + mode livre fit-hauteur

Deck format=slide : PDF sortait tourné (latéral) car frame.ts imposait @page{size:A4}
en conflit avec le @page{size:<w> <h>} paysage du document → Chrome gardait portrait +
tournait le contenu. Fix : frame.ts @page sans size (juste margin:0) → seul le document
fixe la taille → paysage propre. Mode livre : markDocZoom mesure la page .is-current et
ajuste le zoom largeur+hauteur (viewportH/scrollHeight) → feuille entière visible.

## {@page} → {@document.page} (chemin complet, comme {@slider.slide})

Anti-collision : un {!define page} utilisateur entrait en conflit avec la page intégrée.
document.page passe en aliases:[] (comme slider.slide) → on écrit {@document.page} ; le
nom court page/feuille est libre pour les composants utilisateur. Alias parent livre/
pages conservés. Registre + snippets + tests (perl {@page→{@document.page ; corrigé
{@pages parent). Vérifié ({@document.page} rend, {@page} ne rend plus). Cassant : migrer
{@page → {@document.page. 406 tests.

## Visionneuse PDF {@pdf[src]/}

Objet void {@pdf} (alias visionneuse) : embed natif d'un PDF depuis un lien (écran).
Attrs src (http/https, validé via isAttrSafe → rejette javascript:/data:), page
(#page=N), height (validée regex → style, sinon 600px). renderer.pdfView() → figure >
iframe + lien de repli « Ouvrir le PDF » (si framing bloqué / download forcé). Masqué
à l'impression (visionneuse écran, ne s'imprime pas). Choisi après évaluation vs la
version PDF.js lourde (CORS/raster/dépendance/couplage écartés). Tests +4 (410).
Vérifié navigateur. .docs/31.

## {@pdf} : lecteur minimal par défaut (barre masquée)

Attribut toolbar (défaut false) : le fragment reçoit toolbar=0&navpanes=0&scrollbar=0
(masque barre/volets du lecteur PDF — Chrome/Brave/Edge). toolbar=true réaffiche les
contrôles. & échappés en &amp; (redécodés par le navigateur). Tests 411.

## {@pdf} : exige un lien absolu http(s) (anti-récursion)

Un src relatif/placeholder (…/doc.rien) se résolvait vers la page hôte → l'iframe
embarquait le playground lui-même (récursion). pdfView exige maintenant ^https?:// →
sinon encadré d'erreur, pas d'iframe. Tests 412.

## Skill IA d'authoring HTSL (skills/htsl-authoring/)

Couche de doc orientée génération pour les modèles IA (Claude Code et autres), versionnée
dans le dépôt. SKILL.md (déclencheurs + méthode 5 étapes + livraison source HTSL / page
autonome + sécurité) ; reference/objects.md = catalogue EXHAUSTIF des 125 entrées GÉNÉRÉ
depuis registry.list()/describe() (aligné sur le code, zéro invention, à régénérer si le
registre change) ; reference/syntax.md (maths, géométrie décor/acteurs + s3/timeline,
composants/variables, HTML→HTSL, 7 pièges) ; reference/recipes.md (9 recettes) ;
templates/standalone.html. Règles clés de la page autonome : compiler après window.load
avec {katex}, injecter htsl_engine.mathCss (le runtime ne le fait pas), Plotly pour
mg2/mg3/plot/chart (Three.js chargé seul pour s3). Vérifié : 18 blocs htsl du skill
compilent (2 bugs d'exemple corrigés : {@mtr} vs {@ref} ; {$children} hors corps) +
standalone.html rendu navigateur (KaTeX + encadrés numérotés stylés). .docs/32.

## Skill HTSL v2 : architecture par type + vérification scriptée

Refonte du skill après retour d'usage. SKILL.md : table d'intentions (choisir le format
avant d'écrire), vérification OBLIGATOIRE (lint+verify+visuel), pièges VÉRIFIÉS contre le
moteur. Fiches par type chargées à la demande : book (romans), long-document (cours/
manuels/rapports), slides, interactive, components. scripts/ : lint.mjs (compile strict),
verify.mjs (formules via KaTeX en Node, objets inexistants via isKnownObject, balisage
visible resté dans le rendu, accolades, scène dynamique dans un slider), _engine.mjs
(résolveur portable $HTSL_CORE→npm→packages/core/dist). examples/ : un .htsl par type qui
passe lint+verify. Pièges confirmés : ' dans attribut = erreur ; espace inline seul
supprimé (fix ​ ) ; {@table} inexistant (c'est {table}) ; {@mtr}≠{@ref} ; numérotation
globale → renvoi par label. Découverte de test (diaporama Koopman) : {@plot}/scène Plotly
DANS un {@slider} fait boucler le runtime auto (page figée) ; plot seul ou slider seul OK
→ documenté (slides.md) et détecté par verify.mjs. .docs/32 maj.

## Fiabilisation : CI, versions 0.2.0, diagnostics dans l'éditeur

Revue du projet → 4 chantiers. (1) CI : job verify (typecheck + build core + tests)
requis avant le déploiement Pages et avant npm publish ; script typecheck du playground.
(2) htsl-codemirror 0.2.0 + peer core ^0.2.0 (0.1.1 déjà publié et ^0.1.0 excluait la
0.2.0) ; CHANGELOG.md. (3) diagnose : test sur tous les exemples du registre → KaTeX ne
valide plus que les vraies formules (une fois, hors {$var}), parcours des {!define}/
{!set}, mhchem dans la CLI, message de renommage {@page}. (4) htslLinter(parse,
{diagnose}) : soulignement du nom d'objet + correction en un clic ; cache des verdicts
KaTeX ; bannière à la bonne ligne. 466 tests. .docs/37. Reste : tests d'impression
Playwright, découpage renderer/registry.
