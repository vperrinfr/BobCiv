# 🏛️ Civilization II - Web Edition (Client / Serveur)

Un prototype de jeu de stratégie 4X au tour par tour inspiré des mécaniques et de l'esthétique classique de **Sid Meier's Civilization II (1996)**.

![Aperçu du jeu et de la carte](Map.png)

---

## 🚀 Démarrage Rapide

Le serveur utilise Node.js sans aucune dépendance externe lourde :

```bash
# Lancer le serveur
npm start
# ou
node server.js
```

Le jeu sera immédiatement accessible sur : **http://127.0.0.1:3000**

---

![map](Map.png "Screenshot UI")


## 🗺️ Fonctionnalités & Évolutions Intégrées (Inspirées de Civ II)

1. **Arbre des Technologies (*Civilization Advances*) :**
   - Accumulation de points de Science 🔬 chaque tour.
   - Technologies avec prérequis : *Poterie, Travail du Bronze, Alphabet, Écriture, Travail du Fer, Équitation, Mathématiques, Monarchie, Philosophie, Féodalité, République, Poudre à Canon*.
   - Déblocage de nouvelles unités (*Légions romaines, Cavaliers*), bâtiments (*Bibliothèque, Forge, Marché, Caserne*) et merveilles.

2. **Merveilles du Monde (*Wonders of the World*) :**
   - *Les Pyramides* (Greniers gratuits dans toutes les cités)
   - *Le Colosse de Rhodes* (+1 Or sur les cases maritimes)
   - *La Grande Bibliothèque* (+6 Science / tour)
   - *Les Jardins Suspendus* (+2 Nourriture / cité)

3. **Formes de Gouvernement :**
   - *Despotisme* (Régime initial)
   - *Monarchie* (+20% Production & +15% Or)
   - *République* (+40% Science & +30% Commerce)

4. **Le Haut Conseil (*High Council*) :**
   - 5 conseillers stratégiques et théâtraux : **Militaire**, **Économie**, **Science**, **Diplomatie**, **Peuple**.
   - Accessible avec le bouton HUD ou la touche **`H`**.

5. **Graphismes Rétro & Terrains Riches :**
   - Rendu Canvas 2D isométrique / hexagonal avec textures denses (forêts étagées, collines arrondies, chaînes de montagnes enneigées 3D, dunes désertiques).
   - Ressources spéciales sur la carte (Blé 🌾, Bisons 🦬, Mines ⛏️, Poissons 🐟).
   - Bannières et écussons héraldiques aux couleurs des civilisations.

---

## 🏗️ Architecture du Projet

```
Civilization/
├── server.js              # Point d'entrée serveur Node.js & API REST
├── package.json           # Métadonnées et scripts de démarrage
├── server/
│   ├── gameEngine.js      # Moteur de jeu faisant autorité (state, turns, combat, growth)
│   ├── mapGenerator.js    # Génération procédurale de carte (biomes & ressources)
│   ├── techTree.js        # Arbre des technologies, gouvernements & merveilles
│   ├── highCouncil.js     # Générateur de conseils du Haut Conseil
│   └── aiController.js    # IA des civilisations adverses (Égypte, Barbares)
└── public/
    ├── index.html         # Interface joueur, HUD et fenêtres modales
    ├── style.css          # Thème vintage Civ II & styles UI
    └── js/
        ├── api.js         # Client HTTP pour communiquer avec l'API REST
        ├── renderer.js    # Moteur de rendu Canvas 2D vectoriel
        └── client.js      # Contrôleur d'interface & entrées joueur
```

---

## ⌨️ Raccourcis Clavier

| Touche | Action |
|---|---|
| **Espace** / **Entrée** | Terminer le tour en cours |
| **T** | Ouvrir l'Arbre des Technologies |
| **H** | Consulter le Haut Conseil |
| **F1** | Ouvrir la Civilopédia & Documentation |
| **Échap** | Fermer les fenêtres modales / désélectionner |
