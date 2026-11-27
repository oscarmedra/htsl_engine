# Changelog

Versions de `@noah-medra/htsl-core` et `@noah-medra/htsl-codemirror` (publiées ensemble).

## 0.2.0

### Changements de comportement (à lire avant de mettre à jour depuis 0.1.1)

- **Espaces entre éléments inline conservés.** `{p:{em:un} {em:deux}}` rend désormais
  `<em>un</em> <em>deux</em>` (l'espace était supprimé). Si vous insériez un
  contournement (espace + U+200B), vous pouvez le retirer.
- **Les `<table>` sont enveloppées** dans `<div class="htsl-scroll-x">` (défilement
  horizontal). Un sélecteur CSS du type `parent > table` ne correspond plus.
- **Les options de `{@quiz}` portent une lettre** (`<span class="htsl-quiz-letter">A.</span>`).
- **Types** : `CalloutInfo.number` et `CalloutTarget.number` sont des `string`
  (pour « 18.3 »), plus des `number`.
- **`htsl-codemirror`** exige maintenant `@noah-medra/htsl-core@^0.2.0`.
- Documents écrits dans le playground avant cette version : la page d'un document
  s'écrit `{@document.page:…}` (et non `{@page:…}`). `htsl check` le signale.

### Corrections

- Une apostrophe dans `{@codeblock:…}` ne casse plus l'analyse (« balise jamais fermée »).
- Une accolade fermante dans une formule (`$A}$`) est du LaTeX littéral.
- Les valeurs d'attribut entre guillemets simples sont acceptées (`title='…'`).
- Slider : la transition ne rejoue plus à chaque frappe.
- Sanitisation optionnelle des attributs (XSS via lien partagé).
- L'indentation du source ne crée plus d'espace en tête d'encadré.

### Nouveautés — documents et impression

- `{@document}` / `{@document.page}` : document paginé, formats A/B/C, US, `slide`
  (16:9), `slide43`, taille libre (`format="30x40cm"`) ; en-tête, pied, numéros,
  cadrillage ; mode livre (`mode=book`) ; bouton PDF ; alerte de débordement.
- `{@toc}` : sommaire automatique (liens vers les titres).
- `{@corriges}` : corrigés d'exercices et réponses de quiz regroupés, avec renvois.
- `{@pagebreak}` : saut de page forcé ; un titre n'est plus laissé seul en bas de page.
- `{@pdf[src]}` : visionneuse d'un PDF distant.
- À l'impression, les contenus repliés (`<details>`) sont dépliés ; un quiz devient un
  QCM statique.

### Nouveautés — composants

- `{@panel}`, `{@stepper}` / `{@step}` (dont `guided=true`), `{@columns}` / `{@col}`,
  `{@deflist}`, `{@timeline}` / `{@event}`, `{@mark}`, `{@badge}`.
- `{@exercise}`, `{@checklist}`, `{@numberline}`, `{@truthtable}`, `{@codeblock}`.
- `{@ce}` (chimie), `{@qty}` (grandeurs), tenseurs, délimiteurs de matrices.
- Encadrés : proposition, lemme, corollaire, axiome, conjecture, etc.
- Médias (image, vidéo, audio, iframe), `{ol[type=…]}`.
- Slider : transitions et défilement automatique.
- Un `{!define nom}` masque un objet intégré du même nom.

### Nouveautés — outils

- `diagnose(source, { katex? })` : objets inconnus (avec suggestion), formules KaTeX
  invalides, erreurs de syntaxe ; ligne, colonne, extrait.
- CLI `htsl` : `htsl check`, `htsl render [--standalone] [--chapters]`, `htsl pdf`.
- Option `chapterNumbering` : numérotation par chapitre (« Théorème 18.3 »).
- `objectsSchema()` et `schema/htsl-objects.schema.json` : référence complète des objets.
- KaTeX reste une dépendance fournie par l'utilisateur (non incluse dans le paquet).

## 0.1.1

- Autocomplétion restaurée dans l'éditeur.

## 0.1.0

- Première publication.
