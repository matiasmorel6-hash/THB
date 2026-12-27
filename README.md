# THB

« Ma semaine d'athlète » : cours, entraînements, poids et devoirs, dans une appli qui s'installe et marche sans internet.

Les données saisies restent sur l'appareil. Elles ne sont jamais envoyées ici.

## Installer
Ouvrir l'adresse GitHub Pages du dépôt, puis :
- iPhone : Safari, Partager, « Sur l'écran d'accueil »
- Android et PC : Chrome ou Edge, « Installer l'application »

## Modifier
Aucune étape de construction. Après une modification, changer `VERSION` dans `sw.js` pour que les appareils installés la reçoivent.

- `app.js` : semaine, ajout d'une séance par étapes, poids, carnet, devoirs, sauvegardes
- `blocks.js` : contenu d'une séance (course, ergo, force, CrossFit)
- `exos.js` : liste des exercices et WOD connus
- `import.js` : lecture des fichiers CSV, FIT, ZIP, TCX, GPX et ICS
- `sw.js` : fonctionnement hors connexion
