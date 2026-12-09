/**
 * Civilization II Technology Advances Tree
 */

const TECH_TREE = {
  POTTERY: {
    id: 'POTTERY',
    name: 'Poterie',
    cost: 25,
    prerequisites: [],
    unlocks: ['Bâtiment : Grenier (+2 🌾)']
  },
  BRONZE_WORKING: {
    id: 'BRONZE_WORKING',
    name: 'Travail du Bronze',
    cost: 30,
    prerequisites: [],
    unlocks: ['Unité : Phalange (Force 12)', 'Merveille : Colosse (+1 Or / case)']
  },
  ALPHABET: {
    id: 'ALPHABET',
    name: 'Alphabet',
    cost: 30,
    prerequisites: [],
    unlocks: ['Accès à l\'Écriture et aux Mathématiques']
  },
  HORSEBACK_RIDING: {
    id: 'HORSEBACK_RIDING',
    name: 'Équitation',
    cost: 35,
    prerequisites: [],
    unlocks: ['Unité : Cavalier (3 PM)']
  },
  WRITING: {
    id: 'WRITING',
    name: 'Écriture',
    cost: 45,
    prerequisites: ['ALPHABET'],
    unlocks: ['Bâtiment : Bibliothèque (+3 🔬)', 'Merveille : Grande Bibliothèque']
  },
  IRON_WORKING: {
    id: 'IRON_WORKING',
    name: 'Travail du Fer',
    cost: 50,
    prerequisites: ['BRONZE_WORKING'],
    unlocks: ['Unité : Légion Romaine (Force 14)', 'Bâtiment : Forge / Atelier (+3 🔨)']
  },
  CURRENCY: {
    id: 'CURRENCY',
    name: 'Monnaie',
    cost: 55,
    prerequisites: ['BRONZE_WORKING'],
    unlocks: ['Bâtiment : Marché (+4 🪙)']
  },
  MATHEMATICS: {
    id: 'MATHEMATICS',
    name: 'Mathématiques',
    cost: 60,
    prerequisites: ['ALPHABET'],
    unlocks: ['Unité : Catapulte (Siège / Tir 16)']
  },
  CONSTRUCTION: {
    id: 'CONSTRUCTION',
    name: 'Construction',
    cost: 65,
    prerequisites: ['IRON_WORKING', 'CURRENCY'],
    unlocks: ['Bâtiment : Colisée (+3 Bonheur 😊)', 'Aqueduc']
  },
  MONARCHY: {
    id: 'MONARCHY',
    name: 'Monarchie',
    cost: 70,
    prerequisites: ['WRITING', 'POTTERY'],
    unlocks: ['Gouvernement : Monarchie (+20% Prod & Or)', 'Merveille : Jardins Suspendus']
  },
  PHILOSOPHY: {
    id: 'PHILOSOPHY',
    name: 'Philosophie',
    cost: 75,
    prerequisites: ['WRITING'],
    unlocks: ['Bâtiment : Temple (+2 Bonheur 😊)', 'Merveille : Oracle (+2 Bonheur mondial)']
  },
  TRADE: {
    id: 'TRADE',
    name: 'Commerce',
    cost: 80,
    prerequisites: ['CURRENCY'],
    unlocks: ['Unité : Caravane (Routes commerciales et aide Merveilles)']
  },
  FEUDALISM: {
    id: 'FEUDALISM',
    name: 'Féodalité',
    cost: 90,
    prerequisites: ['MONARCHY', 'IRON_WORKING'],
    unlocks: ['Unité : Piquier lourd', 'Bâtiment : Caserne Royale']
  },
  REPUBLIC: {
    id: 'REPUBLIC',
    name: 'République',
    cost: 100,
    prerequisites: ['WRITING', 'CURRENCY'],
    unlocks: ['Gouvernement : République (+40% Commerce & Science)']
  },
  GUNPOWDER: {
    id: 'GUNPOWDER',
    name: 'Poudre à Canon',
    cost: 120,
    prerequisites: ['IRON_WORKING', 'FEUDALISM'],
    unlocks: ['Unité : Mousquetaire (Force 20, Tir 24)']
  }
};

const GOVERNMENTS = {
  DESPOTISM: {
    id: 'DESPOTISM',
    name: 'Despotisme',
    desc: 'Régime autoritaire par défaut. Production et or limités.',
    prodModifier: 1.0,
    goldModifier: 1.0,
    scienceModifier: 1.0,
    unitSupportCost: 1
  },
  MONARCHY: {
    id: 'MONARCHY',
    name: 'Monarchie',
    desc: 'Pouvoir royal stable. +20% en Production et +15% en Or.',
    prodModifier: 1.2,
    goldModifier: 1.15,
    scienceModifier: 1.1,
    unitSupportCost: 0
  },
  REPUBLIC: {
    id: 'REPUBLIC',
    name: 'République',
    desc: 'Sénat et citoyens libres. +40% en Science et +30% en Or.',
    prodModifier: 1.1,
    goldModifier: 1.3,
    scienceModifier: 1.4,
    unitSupportCost: 2
  }
};

const WONDERS = {
  PYRAMIDS: {
    id: 'PYRAMIDS',
    name: 'Les Pyramides',
    cost: 80,
    desc: 'Offre un Grenier gratuit dans toutes les villes.',
    effect: 'free_granary'
  },
  COLOSSUS: {
    id: 'COLOSSUS',
    name: 'Le Colosse de Rhodes',
    cost: 90,
    desc: '+1 Or sur chaque case maritime travaillée.',
    effect: 'sea_gold_boost'
  },
  GREAT_LIBRARY: {
    id: 'GREAT_LIBRARY',
    name: 'La Grande Bibliothèque',
    cost: 110,
    desc: '+6 Science par tour pour votre civilisation.',
    effect: 'science_boost'
  },
  HANGING_GARDENS: {
    id: 'HANGING_GARDENS',
    name: 'Les Jardins Suspendus',
    cost: 120,
    desc: '+2 Nourriture dans toutes vos cités.',
    effect: 'growth_boost'
  }
};

module.exports = {
  TECH_TREE,
  GOVERNMENTS,
  WONDERS
};
