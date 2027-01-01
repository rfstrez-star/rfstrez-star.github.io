# Site des addons CoA by Strez

Les textes sont dans `source/contenu.py`, chacun en français puis en anglais. Les cinq autres langues sont dans `source/langues/` (`de`, `es`, `ru`, `it`, `pt`) : chaque ligne associe le texte anglais à sa traduction.

Après une modification, lancez `python3 source/build.py` à la racine du dépôt : les pages, le plan du site et le CSS sont refaits. Si un texte anglais a changé, le script indique les traductions à refaire et affiche l'anglais en attendant.

Le numéro de version affiché vient tout seul du fichier `.toc` de chaque addon sur GitHub.

Le plan du site (`sitemap.xml`) contient les adresses, les langues, les images et la date de chaque page. La date ne change que si la page a changé.

Les titres et descriptions affichés par Google sont dans `source/referencement.py` : ils remplacent ceux de `contenu.py`.
