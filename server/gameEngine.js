/**
 * Civilization II Authoritative Server Game Engine
 */

const { generateMap, getHexNeighbors, getDistance, BIOMES, SPECIAL_RESOURCES } = require('./mapGenerator');
const { TECH_TREE, GOVERNMENTS, WONDERS } = require('./techTree');
const { runAI } = require('./aiController');

const CIVILIZATIONS = {
  ROME: {
    id: 'rome',
    key: 'ROME',
    name: 'Empire Romain',
    leader: 'Jules César',
    title: 'Consul & Imperator',
    flag: '🦅',
    color: '#2980b9',
    shieldColor: '#1f618d',
    textColor: '#ffffff',
    cityName: 'Rome',
    cityNames: ['Rome', 'Capoue', 'Ravenne', 'Mediolanum', 'Pompéi', 'Ostie'],
    trait: 'Discipline de Fer',
    description: '+1 Production 🔨 dans chaque ville et accès aux Légions Romaines.',
    bonusProd: 1,
    bonusFood: 0,
    bonusGold: 0,
    bonusScience: 0
  },
  EGYPT: {
    id: 'egypt',
    key: 'EGYPT',
    name: 'Égypte Antique',
    leader: 'Cléopâtre VII',
    title: 'Pharaonne du Nil',
    flag: '𓂀',
    color: '#f39c12',
    shieldColor: '#d68910',
    textColor: '#000000',
    cityName: 'Thèbes',
    cityNames: ['Thèbes', 'Alexandrie', 'Memphis', 'Héliopolis', 'Gizeh', 'Louxor'],
    trait: 'Bénédiction du Nil',
    description: '+1 Nourriture 🌾 dans chaque ville et construction accélérée des Merveilles.',
    bonusProd: 0,
    bonusFood: 1,
    bonusGold: 0,
    bonusScience: 0
  },
  GREECE: {
    id: 'greece',
    key: 'GREECE',
    name: 'Grèce Antique',
    leader: 'Alexandre le Grand',
    title: 'Stratège & Conquérant',
    flag: '🏛️',
    color: '#16a085',
    shieldColor: '#117a65',
    textColor: '#ffffff',
    cityName: 'Athènes',
    cityNames: ['Athènes', 'Sparte', 'Corinthe', 'Thèbes', 'Delphes', 'Olympie'],
    trait: 'Philosophie & Académies',
    description: '+1 Science 🔬 par tour dès l\'Antiquité et cavalerie rapide.',
    bonusProd: 0,
    bonusFood: 0,
    bonusGold: 0,
    bonusScience: 1
  },
  BABYLON: {
    id: 'babylon',
    key: 'BABYLON',
    name: 'Empire Babylonien',
    leader: 'Hammourabi',
    title: 'Grand Législateur',
    flag: '📜',
    color: '#8e44ad',
    shieldColor: '#6c3483',
    textColor: '#ffffff',
    cityName: 'Babylone',
    cityNames: ['Babylone', 'Ur', 'Ninive', 'Uruk', 'Assur', 'Lagash'],
    trait: 'Code des Lois & Trésor',
    description: '+2 Or 🪙 par tour dès le premier tour et bibliothèques efficaces.',
    bonusProd: 0,
    bonusFood: 0,
    bonusGold: 2,
    bonusScience: 0
  }
};

const UNIT_TYPES = {
  SETTLER: {
    id: 'settler',
    name: 'Colon',
    symbol: '🏕️',
    cost: 45,
    maxHp: 50,
    strength: 2,
    maxMoves: 2,
    canFound: true,
    techReq: null
  },
  WARRIOR: {
    id: 'warrior',
    name: 'Guerrier',
    symbol: '⚔️',
    cost: 30,
    maxHp: 100,
    strength: 10,
    maxMoves: 2,
    canFound: false,
    techReq: null
  },
  ARCHER: {
    id: 'archer',
    name: 'Archer',
    symbol: '🏹',
    cost: 40,
    maxHp: 80,
    strength: 7,
    rangeStrength: 12,
    range: 2,
    maxMoves: 2,
    canFound: false,
    techReq: null
  },
  HORSEMAN: {
    id: 'horseman',
    name: 'Cavalier',
    symbol: '🐎',
    cost: 45,
    maxHp: 90,
    strength: 12,
    maxMoves: 3,
    canFound: false,
    techReq: 'HORSEBACK_RIDING'
  },
  LEGION: {
    id: 'legion',
    name: 'Légion Romaine',
    symbol: '🛡️',
    cost: 50,
    maxHp: 110,
    strength: 14,
    maxMoves: 2,
    canFound: false,
    techReq: 'IRON_WORKING'
  },
  TRIREME: {
    id: 'trireme',
    name: 'Trière Antique',
    symbol: '⛵',
    cost: 40,
    maxHp: 80,
    strength: 8,
    maxMoves: 3,
    isNaval: true,
    canFound: false,
    techReq: 'ALPHABET'
  },
  CARAVAN: {
    id: 'caravan',
    name: 'Caravane Marchande',
    symbol: '🐪',
    cost: 45,
    maxHp: 60,
    strength: 1,
    maxMoves: 2,
    canTrade: true,
    canFound: false,
    techReq: 'TRADE'
  }
};

const BUILDINGS = {
  GRANARY: { id: 'granary', name: 'Grenier', cost: 35, food: 2, prod: 0, gold: 0, science: 0, techReq: 'POTTERY' },
  TEMPLE: { id: 'temple', name: 'Temple Antique', cost: 40, food: 0, prod: 0, gold: 0, science: 0, happiness: 2, techReq: 'PHILOSOPHY' },
  WORKSHOP: { id: 'workshop', name: 'Atelier / Forge', cost: 45, food: 0, prod: 3, gold: 0, science: 0, techReq: 'IRON_WORKING' },
  MARKET: { id: 'market', name: 'Marché', cost: 50, food: 0, prod: 0, gold: 4, science: 0, techReq: 'CURRENCY' },
  LIBRARY: { id: 'library', name: 'Bibliothèque', cost: 45, food: 0, prod: 0, gold: 0, science: 4, techReq: 'WRITING' },
  COLOSSEUM: { id: 'colosseum', name: 'Colisée / Arène', cost: 60, food: 0, prod: 0, gold: 0, science: 0, happiness: 3, techReq: 'CONSTRUCTION' },
  BARRACKS: { id: 'barracks', name: 'Caserne', cost: 40, food: 0, prod: 1, gold: 0, science: 0, techReq: 'FEUDALISM' }
};

class GameEngine {
  constructor(playerCivKey = 'ROME') {
    this.reset(playerCivKey);
  }

  reset(playerCivKey = 'ROME') {
    const civKey = (playerCivKey || 'ROME').toUpperCase();
    this.playerCivKey = CIVILIZATIONS[civKey] ? civKey : 'ROME';
    this.playerCiv = CIVILIZATIONS[this.playerCivKey];

    // Pick 2 AI opponents among the other civilizations
    const otherCivKeys = Object.keys(CIVILIZATIONS).filter(k => k !== this.playerCivKey);
    this.aiCiv1Key = otherCivKeys[0];
    this.aiCiv1 = CIVILIZATIONS[this.aiCiv1Key];
    this.aiCiv2Key = otherCivKeys[1] || otherCivKeys[0];
    this.aiCiv2 = CIVILIZATIONS[this.aiCiv2Key];

    this.turn = 1;
    this.playerGold = 50 + (this.playerCiv.bonusGold * 5);
    this.playerScience = 0;
    this.currentResearch = 'POTTERY';
    this.playerTechs = [];
    this.government = 'DESPOTISM';
    this.wondersBuilt = [];

    this.nextUnitId = 1;
    this.nextCityId = 1;

    const { grid, fogMap, cols, rows } = generateMap();
    this.grid = grid;
    this.fogMap = fogMap;
    this.cols = cols;
    this.rows = rows;

    this.units = [];
    this.cities = [];
    this.logs = [];

    this.initSpawn();
    this.updateFogOfWar();
    this.addLog(`🌍 <b>${this.playerCiv.name}</b> (${this.playerCiv.leader}) s'éveille ! Bienvenue dans l'Antiquité.`, "info");
    this.addLog(`📜 Trait de civilisation : <b>${this.playerCiv.trait}</b> (${this.playerCiv.description})`, "info");
  }

  initSpawn() {
    // Player spawn
    const playerSpawn = this.findSuitableSpawn(3, 4);
    if (playerSpawn) {
      this.spawnUnit('SETTLER', 'player', playerSpawn.col, playerSpawn.row);
      const warriorTile = getHexNeighbors(this.grid, playerSpawn.col, playerSpawn.row).find(n => n.biome.passable) || playerSpawn;
      this.spawnUnit('WARRIOR', 'player', warriorTile.col, warriorTile.row);
    }

    // AI Opponent 1 spawn
    const aiSpawn = this.findSuitableSpawn(this.cols - 4, this.rows - 4);
    if (aiSpawn) {
      this.spawnUnit('SETTLER', this.aiCiv1.id, aiSpawn.col, aiSpawn.row);
      this.spawnUnit('WARRIOR', this.aiCiv1.id, aiSpawn.col, aiSpawn.row);
    }

    // Barbarian spawn
    const barbSpawn = this.findSuitableSpawn(this.cols - 4, 3);
    if (barbSpawn) {
      this.spawnUnit('WARRIOR', 'barbarian', barbSpawn.col, barbSpawn.row);
    }
  }

  findSuitableSpawn(targetCol, targetRow) {
    let bestTile = null;
    let minDiff = Infinity;
    for (let r = 1; r < this.rows - 1; r++) {
      for (let c = 1; c < this.cols - 1; c++) {
        const tile = this.grid[r][c];
        if (tile.biome.passable && tile.biomeKey !== 'DESERT') {
          const dist = Math.hypot(c - targetCol, r - targetRow);
          if (dist < minDiff) {
            minDiff = dist;
            bestTile = tile;
          }
        }
      }
    }
    return bestTile;
  }

  spawnUnit(typeKey, factionId, col, row) {
    const type = UNIT_TYPES[typeKey] || UNIT_TYPES.WARRIOR;
    const unit = {
      id: this.nextUnitId++,
      typeKey: typeKey,
      name: type.name,
      symbol: type.symbol,
      factionId: factionId,
      col: col,
      row: row,
      hp: type.maxHp,
      maxHp: type.maxHp,
      strength: type.strength,
      rangeStrength: type.rangeStrength || null,
      range: type.range || 1,
      moves: type.maxMoves,
      maxMoves: type.maxMoves,
      isNaval: !!type.isNaval,
      canFound: !!type.canFound
    };
    this.units.push(unit);
    return unit;
  }

  foundCity(name, factionId, col, row) {
    const cityTile = this.grid[row][col];
    if (!cityTile.biome.passable || cityTile.cityId) {
      return { success: false, message: "Emplacement de cité invalide !" };
    }

    const city = {
      id: this.nextCityId++,
      name: name,
      factionId: factionId,
      col: col,
      row: row,
      pop: 1,
      food: 0,
      productionStored: 0,
      currentProduction: { type: 'UNIT', key: 'WARRIOR', name: 'Guerrier', cost: 30 },
      buildings: [],
      specialists: { scientists: 0, taxmen: 0, entertainers: 0 },
      tradeRoutes: [],
      territoryCoords: [{ col, row }]
    };

    cityTile.owner = factionId;
    cityTile.cityId = city.id;
    cityTile.hasRoad = true;

    const neighbors = getHexNeighbors(this.grid, col, row);
    for (const n of neighbors) {
      if (!n.owner) {
        n.owner = factionId;
        n.cityId = city.id;
        // Never put roads on water tiles (Ocean / Coast)
        const isWater = n.biomeKey === 'OCEAN' || n.biomeKey === 'COAST' || !n.biome.passable;
        if (!isWater) {
          n.hasRoad = true;
        }
        city.territoryCoords.push({ col: n.col, row: n.row });
      }
    }

    this.cities.push(city);
    return { success: true, city };
  }

  calculateCityHappiness(city) {
    const pop = city.pop || 1;
    const spec = city.specialists || { scientists: 0, taxmen: 0, entertainers: 0 };
    const specCount = (spec.scientists || 0) + (spec.taxmen || 0) + (spec.entertainers || 0);

    let buildingHappy = 0;
    if (city.buildings.includes('temple')) buildingHappy += 2;
    if (city.buildings.includes('colosseum')) buildingHappy += 3;
    if (this.wondersBuilt.includes('HANGING_GARDENS') && city.factionId === 'player') buildingHappy += 2;
    if (this.wondersBuilt.includes('ORACLE') && city.factionId === 'player') buildingHappy += 2;

    const entertainerHappy = (spec.entertainers || 0) * 2;
    const totalHappyBonus = buildingHappy + entertainerHappy;

    let baseUnhappy = Math.max(0, pop - 2);
    let unhappy = Math.max(0, baseUnhappy - totalHappyBonus);
    let surplusHappy = Math.max(0, totalHappyBonus - baseUnhappy);
    let happy = Math.min(pop - specCount, Math.max(0, 1 + Math.floor(surplusHappy / 2)));
    unhappy = Math.min(pop - specCount - happy, unhappy);
    let content = Math.max(0, pop - specCount - happy - unhappy);

    const isDisorder = unhappy > happy && unhappy > 0;
    const isWeLoveKing = happy >= Math.ceil(pop / 2) && unhappy === 0 && pop >= 3;

    return { happy, content, unhappy, isDisorder, isWeLoveKing, specCount };
  }

  getCityYields(city) {
    const happiness = this.calculateCityHappiness(city);

    // If in Civil Disorder, city produces no hammers and collects no gold!
    if (happiness.isDisorder) {
      return { food: Math.max(0, city.pop * 2), prod: 0, gold: 0, science: 0, happiness };
    }

    let food = 2;
    let prod = 2;
    let gold = 1;
    let science = 1;

    // Civilization specific passive bonuses
    if (city.factionId === 'player') {
      food += this.playerCiv.bonusFood || 0;
      prod += this.playerCiv.bonusProd || 0;
    }

    for (const coord of city.territoryCoords) {
      const tile = this.grid[coord.row][coord.col];
      food += tile.biome.food;
      prod += tile.biome.prod;
      gold += tile.biome.gold;

      if (tile.hasRoad) gold += 1;
      if (tile.hasIrrigation) food += 1;
      if (tile.hasMine) prod += 2;

      if (tile.resource) {
        food += tile.resource.bonusFood || 0;
        prod += tile.resource.bonusProd || 0;
        gold += tile.resource.bonusGold || 0;
      }
    }

    // Specialist yields
    if (city.specialists) {
      science += (city.specialists.scientists || 0) * 3;
      gold += (city.specialists.taxmen || 0) * 3;
    }

    // Trade routes yields
    if (city.tradeRoutes) {
      for (const route of city.tradeRoutes) {
        gold += route.goldBonus || 3;
        science += route.scienceBonus || 2;
      }
    }

    for (const bKey of city.buildings) {
      const b = BUILDINGS[bKey.toUpperCase()] || BUILDINGS[bKey];
      if (b) {
        food += b.food || 0;
        prod += b.prod || 0;
        gold += b.gold || 0;
        science += b.science || 0;
      }
    }

    // Wonders effect
    if (this.wondersBuilt.includes('HANGING_GARDENS') && city.factionId === 'player') {
      food += 2;
    }
    if (this.wondersBuilt.includes('GREAT_LIBRARY') && city.factionId === 'player') {
      science += 3;
    }
    if (this.wondersBuilt.includes('COLOSSUS') && city.factionId === 'player') {
      gold += 6;
    }

    // We Love the King Day celebration bonus
    if (happiness.isWeLoveKing) {
      food += 1;
      gold += 2;
    }

    // Government modifiers
    const gov = GOVERNMENTS[this.government] || GOVERNMENTS.DESPOTISM;
    prod = Math.round(prod * gov.prodModifier);
    gold = Math.round(gold * gov.goldModifier);
    science = Math.round(science * gov.scienceModifier);

    return { food, prod, gold, science, happiness };
  }

  improveTile(unitId, type) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit || unit.moves <= 0) return { success: false, message: "Unité introuvable ou sans points de mouvement." };

    const tile = this.grid[unit.row][unit.col];
    if (!tile || !tile.biome.passable) return { success: false, message: "Terrain infranchissable." };
    if (tile.biomeKey === 'OCEAN' || tile.biomeKey === 'COAST') {
      return { success: false, message: "Impossible de construire ou aménager sur l'eau !" };
    }

    if (type === 'road') {
      if (tile.hasRoad) return { success: false, message: "Une route existe déjà sur cette case." };
      tile.hasRoad = true;
      unit.moves = 0;
      this.addLog(`🛣️ <b>Route construite</b> en (${tile.col}, ${tile.row}) ! (+1 Or, déplacement accéléré)`, 'city');
      return { success: true, message: "Route construite", state: this.getClientState() };
    }

    if (type === 'irrigation') {
      if (tile.hasIrrigation) return { success: false, message: "Cette case est déjà irriguée." };
      if (tile.biomeKey === 'HILLS' || tile.biomeKey === 'MOUNTAIN') {
        return { success: false, message: "Impossible d'irriguer les collines ou montagnes." };
      }
      tile.hasIrrigation = true;
      unit.moves = 0;
      this.addLog(`🌾 <b>Canaux d'irrigation creusés</b> en (${tile.col}, ${tile.row}) ! (+1 Nourriture / tour)`, 'city');
      return { success: true, message: "Irrigation complétée", state: this.getClientState() };
    }

    if (type === 'mine') {
      if (tile.hasMine) return { success: false, message: "Une mine existe déjà sur cette case." };
      if (tile.biomeKey !== 'HILLS' && tile.biomeKey !== 'MOUNTAIN' && tile.biomeKey !== 'DESERT') {
        return { success: false, message: "Les mines ne peuvent être creusées que sur les collines ou le désert." };
      }
      tile.hasMine = true;
      unit.moves = 0;
      this.addLog(`⛏️ <b>Mine construite</b> en (${tile.col}, ${tile.row}) ! (+2 Production / tour)`, 'city');
      return { success: true, message: "Mine construite", state: this.getClientState() };
    }

    if (type === 'clear_forest') {
      if (tile.biomeKey !== 'FOREST') return { success: false, message: "Cette case n'est pas une forêt." };
      tile.biomeKey = 'PLAINS';
      tile.biome = BIOMES.PLAINS;
      unit.moves = 0;

      // Grant 15 bonus production to nearest player city
      const playerCities = this.cities.filter(c => c.factionId === unit.factionId);
      if (playerCities.length > 0) {
        playerCities[0].productionStored += 15;
      }
      this.addLog(`🪓 <b>Forêt défrichée</b> en (${tile.col}, ${tile.row}) ! (+15 🔨 de bois d'œuvre pour votre cité)`, 'city');
      return { success: true, message: "Forêt défrichée", state: this.getClientState() };
    }

    return { success: false, message: "Type d'aménagement inconnu." };
  }

  establishTradeRoute(unitId) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit || unit.key !== 'CARAVAN') return { success: false, message: "Cette unité n'est pas une caravane." };

    // Find city on or adjacent to caravan
    const city = this.cities.find(c => getDistance(unit.col, unit.row, c.col, c.row) <= 1);
    if (!city) return { success: false, message: "La caravane doit être sur ou adjacente à une ville pour commercer." };

    // Establish permanent trade route on player's first city or target city
    const playerCities = this.cities.filter(c => c.factionId === 'player');
    const homeCity = playerCities[0] || city;

    homeCity.tradeRoutes = homeCity.tradeRoutes || [];
    if (homeCity.tradeRoutes.length >= 3) {
      return { success: false, message: "Cette ville a déjà atteint le maximum de 3 routes commerciales." };
    }

    homeCity.tradeRoutes.push({
      destCityName: city.name,
      goldBonus: 3,
      scienceBonus: 2
    });

    this.playerGold += 35; // Instant trade revenue bonus
    this.addLog(`🐪 <b>Route Commerciale Établie</b> entre ${homeCity.name} et ${city.name} ! (+3 🪙 / +2 🔬 par tour et prime de +35 Or)`, 'city');

    // Remove caravan
    this.units = this.units.filter(u => u.id !== unit.id);
    return { success: true, message: "Route commerciale établie", state: this.getClientState() };
  }

  helpWonder(unitId) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit || unit.key !== 'CARAVAN') return { success: false, message: "Cette unité n'est pas une caravane." };

    const city = this.cities.find(c => getDistance(unit.col, unit.row, c.col, c.row) <= 1 && c.factionId === unit.factionId);
    if (!city) return { success: false, message: "La caravane doit être dans une de vos villes." };

    city.productionStored += 40;
    this.addLog(`🐪 <b>Cargaison de Marchandises livrée</b> à ${city.name} ! (+40 🔨 de production instantanée pour le chantier)`, 'city');

    if (city.currentProduction && city.productionStored >= city.currentProduction.cost) {
      this.completeCityProduction(city);
    }

    this.units = this.units.filter(u => u.id !== unit.id);
    return { success: true, message: "Aide au chantier acheminée", state: this.getClientState() };
  }

  changeSpecialist(cityId, specType, delta) {
    const city = this.cities.find(c => c.id === cityId);
    if (!city) return { success: false, message: "Cité introuvable." };

    city.specialists = city.specialists || { scientists: 0, taxmen: 0, entertainers: 0 };
    const curTotal = (city.specialists.scientists || 0) + (city.specialists.taxmen || 0) + (city.specialists.entertainers || 0);

    if (delta > 0) {
      if (curTotal >= city.pop - 1 && city.pop > 1) {
        return { success: false, message: "Il faut au moins 1 travailleur dans les champs pour nourrir la ville !" };
      }
      city.specialists[specType] = (city.specialists[specType] || 0) + 1;
    } else if (delta < 0) {
      if ((city.specialists[specType] || 0) <= 0) return { success: false, message: "Aucun spécialiste de ce type." };
      city.specialists[specType] = Math.max(0, (city.specialists[specType] || 0) - 1);
    }

    return { success: true, state: this.getClientState() };
  }

  moveUnit(unitId, destCol, destRow) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit || unit.moves <= 0) return { success: false, message: "Unité introuvable ou sans points de mouvement." };

    const targetTile = this.grid[destRow][destCol];
    if (!targetTile) return { success: false, message: "Case hors limites." };

    // Check passability depending on whether unit is naval or land
    if (unit.isNaval) {
      if (targetTile.biomeKey !== 'COAST' && targetTile.biomeKey !== 'OCEAN') {
        return { success: false, message: "Les navires ne peuvent naviguer que sur l'eau (Côte et Océan)." };
      }
    } else {
      if (!targetTile.biome.passable) {
        return { success: false, message: "Terrain infranchissable pour les troupes terrestres." };
      }
    }

    const unitOnTile = this.units.find(u => u.col === destCol && u.row === destRow);
    if (unitOnTile) {
      if (unitOnTile.factionId !== unit.factionId) {
        return this.resolveCombat(unit, unitOnTile);
      }
      return { success: false, message: "Case déjà occupée par une unité alliée." };
    }

    const dist = getDistance(unit.col, unit.row, destCol, destRow);
    const moveCost = targetTile.hasRoad ? 1 : targetTile.biome.moveCost;

    if (dist <= 1 && unit.moves >= moveCost) {
      unit.col = destCol;
      unit.row = destRow;
      unit.moves -= moveCost;

      // Goody Huts / Tribal Villages Exploration Event
      if (targetTile.hasHut && unit.factionId === 'player') {
        targetTile.hasHut = false;
        const rewards = ['GOLD', 'TECH', 'SETTLER', 'BARBARIANS'];
        const pick = rewards[Math.floor(Math.random() * rewards.length)];

        if (pick === 'GOLD') {
          const goldAmt = 50 + Math.floor(Math.random() * 50);
          this.playerGold += goldAmt;
          this.addLog(`🛖 <b>Hutte Tribale Découverte !</b> Les anciens vous offrent un trésor de <b>${goldAmt} 🪙 Or</b> !`, 'city');
        } else if (pick === 'TECH') {
          const unresearched = Object.keys(TECH_TREE).filter(k => !this.playerTechs.includes(k) && TECH_TREE[k].prerequisites.every(p => this.playerTechs.includes(p)));
          if (unresearched.length > 0) {
            const techKey = unresearched[0];
            this.playerTechs.push(techKey);
            this.addLog(`🛖 <b>Hutte Tribale Découverte !</b> Les sages vous enseignent le savoir secret de : <b>${TECH_TREE[techKey].name}</b> 📜 !`, 'info');
          } else {
            this.playerGold += 75;
            this.addLog(`🛖 <b>Hutte Tribale Découverte !</b> Vous trouvez des reliques valant <b>75 🪙 Or</b> !`, 'city');
          }
        } else if (pick === 'SETTLER') {
          const newSettler = this.spawnUnit('SETTLER', 'player', destCol, destRow);
          newSettler.moves = 0;
          this.addLog(`🛖 <b>Hutte Tribale Découverte !</b> Une tribu nomade enthousiaste vous rejoint en tant que <b>Colon 🏕️</b> !`, 'city');
        } else if (pick === 'BARBARIANS') {
          const neighbors = getHexNeighbors(this.grid, destCol, destRow);
          const freeN = neighbors.filter(n => n.biome.passable && !this.units.some(u => u.col === n.col && u.row === n.row));
          if (freeN.length > 0) {
            const spawnN = freeN[0];
            this.spawnUnit('WARRIOR', 'barbarian', spawnN.col, spawnN.row);
          }
          this.addLog(`🛖 <b>Embuscade Barbare !</b> Des guerriers hostiles surgissent de la hutte abandonnée ⚔️ !`, 'combat');
        }
      }

      this.updateFogOfWar();
      return { success: true, unit };
    }

    return { success: false, message: "Déplacement invalide ou hors de portée." };
  }

  resolveCombat(attacker, defender) {
    const isRanged = attacker.range > 1 && getDistance(attacker.col, attacker.row, defender.col, defender.row) > 1;

    let atkPower = isRanged ? attacker.rangeStrength : attacker.strength;
    let defPower = defender.strength;

    const damageToDef = Math.round((atkPower / defPower) * 32 * (0.85 + Math.random() * 0.3));
    defender.hp -= damageToDef;

    let damageToAtk = 0;
    if (!isRanged) {
      damageToAtk = Math.round((defPower / atkPower) * 20 * (0.85 + Math.random() * 0.3));
      attacker.hp -= damageToAtk;
    }

    attacker.moves = 0;

    this.addLog(`⚔️ <b>${attacker.name}</b> (${attacker.factionId}) attaque <b>${defender.name}</b> ! Dégâts: ${damageToDef}${!isRanged ? `, riposte: ${damageToAtk}` : ''}`, 'combat');

    if (defender.hp <= 0) {
      this.addLog(`💀 L'unité <b>${defender.name}</b> (${defender.factionId}) est anéantie !`, 'combat');
      this.units = this.units.filter(u => u.id !== defender.id);
      if (!isRanged) {
        attacker.col = defender.col;
        attacker.row = defender.row;
      }
    }

    if (attacker.hp <= 0) {
      this.addLog(`💀 L'unité <b>${attacker.name}</b> (${attacker.factionId}) a succombé au combat.`, 'combat');
      this.units = this.units.filter(u => u.id !== attacker.id);
    }

    this.updateFogOfWar();
    return { success: true, combat: true, attackerDead: attacker.hp <= 0, defenderDead: defender.hp <= 0 };
  }

  endTurn() {
    // 1. Process player & AI cities
    let totalIncome = 0;
    let totalScience = 0;

    for (const city of this.cities) {
      const yields = this.getCityYields(city);

      // Check Civil Disorder or We Love The King Day
      if (yields.happiness && yields.happiness.isDisorder && city.factionId === 'player') {
        this.addLog(`💥 <b>Désordre Civil à ${city.name} !</b> Le peuple se révolte. La production et les impôts sont suspendus !`, 'combat');
      } else if (yields.happiness && yields.happiness.isWeLoveKing && city.factionId === 'player') {
        this.addLog(`🎉 <b>Fête du Roi à ${city.name} !</b> Les citoyens célèbrent votre règne bienveillant (+1 🌾 / +2 🪙) !`, 'city');
      }

      // Growth
      const foodSurplus = yields.food - (city.pop * 2);
      city.food += foodSurplus;
      const growThreshold = 15 + city.pop * 10;
      if (city.food >= growThreshold) {
        city.pop += 1;
        city.food = 0;
        this.addLog(`🎉 <b>${city.name}</b> grandit ! Nouvelle population : ${city.pop}`, 'city');
      } else if (city.food < 0) {
        city.food = 0;
      }

      // Production
      if (!yields.happiness || !yields.happiness.isDisorder) {
        if (city.currentProduction) {
          city.productionStored += yields.prod;
          if (city.productionStored >= city.currentProduction.cost) {
            this.completeCityProduction(city);
          }
        }
      }

      if (city.factionId === 'player') {
        totalIncome += yields.gold;
        totalScience += yields.science;
      }
    }

    // Passive faction global bonuses
    totalIncome += this.playerCiv.bonusGold || 0;
    totalScience += this.playerCiv.bonusScience || 0;

    this.playerGold += totalIncome;
    this.playerScience += totalScience;

    // 2. Research progress
    if (this.currentResearch && TECH_TREE[this.currentResearch]) {
      const targetTech = TECH_TREE[this.currentResearch];
      if (this.playerScience >= targetTech.cost) {
        this.playerScience -= targetTech.cost;
        this.playerTechs.push(targetTech.id);
        this.addLog(`💡 Découverte scientifique ! Vous maîtrisez désormais : <b>${targetTech.name}</b> !`, 'info');
        this.currentResearch = null; // Prompt next tech
      }
    }

    // 3. Reset player & AI units
    for (const unit of this.units) {
      unit.moves = unit.maxMoves;
      if (unit.hp < unit.maxHp) {
        unit.hp = Math.min(unit.maxHp, unit.hp + 10);
      }
    }

    // 4. Run AI for opponents
    if (this.aiCiv1) runAI(this, this.aiCiv1.id);
    if (this.aiCiv2) runAI(this, this.aiCiv2.id);
    runAI(this, 'barbarian');

    // 5. Check Victory Conditions
    const victoryStatus = this.checkVictoryConditions();

    // 6. Turn update
    this.turn += 1;
    this.updateFogOfWar();
    this.addLog(`⏳ Début du <b>Tour ${this.turn}</b>.`, 'info');

    return { ...this.getClientState(), victoryStatus };
  }

  checkVictoryConditions() {
    const playerCities = this.cities.filter(c => c.factionId === 'player');
    const rivalCities = this.cities.filter(c => c.factionId !== 'player' && c.factionId !== 'barbarian');

    // 1. Domination Victory: Rivals eliminated
    if (this.turn > 5 && rivalCities.length === 0 && playerCities.length >= 2) {
      return {
        gameOver: true,
        type: 'DOMINATION',
        title: '🏆 VICTOIRE MILITAIRE TOTALE !',
        message: `Vous avez conquis toutes les cités rivales ! L'illustre ${this.playerCiv.name} règne en maître absolu sur le monde connu.`,
        score: this.calculateCivScore()
      };
    }

    // 2. Scientific Victory: Reached Gunpowder + Great Library/Philosophy
    if (this.playerTechs.includes('GUNPOWDER') && this.playerTechs.length >= 7) {
      return {
        gameOver: true,
        type: 'SCIENCE',
        title: '🚀 VICTOIRE SCIENTIFIQUE !',
        message: 'Vos érudits dominent les sciences et les technologies ! Votre civilisation entre dans une ère de prospérité éternelle.',
        score: this.calculateCivScore()
      };
    }

    // 3. Turn limit (Turn 100)
    if (this.turn >= 100) {
      return {
        gameOver: true,
        type: 'TIME_LIMIT',
        title: '⏳ FIN DE PARTIE (An 2020)',
        message: 'Le temps imparti est écoulé. Voici le bilan historique de votre règne :',
        score: this.calculateCivScore()
      };
    }

    return null;
  }

  calculateCivScore() {
    const playerCities = this.cities.filter(c => c.factionId === 'player');
    const popScore = playerCities.reduce((acc, c) => acc + c.pop * 20, 0);
    const wondersScore = this.wondersBuilt.length * 50;
    const techScore = this.playerTechs.length * 15;
    const goldScore = Math.floor(this.playerGold / 10);
    const territoryScore = playerCities.reduce((acc, c) => acc + c.territoryCoords.length * 5, 0);

    const totalScore = popScore + wondersScore + techScore + goldScore + territoryScore;

    let rankTitle = "Le Chef de Tribu";
    if (totalScore >= 500) rankTitle = "César - Le Magnifique 👑";
    else if (totalScore >= 350) rankTitle = "L'Auguste / Le Grand 🌟";
    else if (totalScore >= 200) rankTitle = "Le Conquérant ⚔️";
    else if (totalScore >= 100) rankTitle = "Le Bâtisseur 🏛️";

    return {
      totalScore,
      rankTitle,
      popScore,
      wondersScore,
      techScore,
      goldScore,
      territoryScore
    };
  }

  completeCityProduction(city) {
    city.productionStored = 0;
    const prod = city.currentProduction;
    if (!prod) return;

    if (prod.type === 'BUILDING') {
      city.buildings.push(prod.key);
      this.addLog(`🏛️ <b>${city.name}</b> a achevé le bâtiment : <b>${prod.name}</b> !`, 'city');
      city.currentProduction = { type: 'UNIT', key: 'WARRIOR', name: 'Guerrier', cost: 30 };
    } else if (prod.type === 'WONDER') {
      this.wondersBuilt.push(prod.key);
      this.addLog(`🌟 <b>Merveille du Monde</b> ! ${city.name} a érigé <b>${prod.name}</b> !`, 'city');
      city.currentProduction = { type: 'UNIT', key: 'WARRIOR', name: 'Guerrier', cost: 30 };
    } else {
      // Spawn Unit
      const unit = this.spawnUnit(prod.key, city.factionId, city.col, city.row);
      unit.moves = 0;
      this.addLog(`⚔️ <b>${city.name}</b> a formé une unité : <b>${prod.name}</b> !`, 'city');
    }
  }

  updateFogOfWar() {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.fogMap[r][c] === 2) {
          this.fogMap[r][c] = 1;
        }
      }
    }

    const playerUnits = this.units.filter(u => u.factionId === 'player');
    const playerCities = this.cities.filter(c => c.factionId === 'player');

    const reveal = (c, r, radius) => {
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          if (getDistance(c, r, col, row) <= radius) {
            this.fogMap[row][col] = 2;
          }
        }
      }
    };

    for (const unit of playerUnits) reveal(unit.col, unit.row, 2);
    for (const city of playerCities) reveal(city.col, city.row, 2);
  }

  addLog(message, type = 'info') {
    this.logs.unshift({
      turn: this.turn,
      message,
      type
    });
    if (this.logs.length > 50) this.logs.pop();
  }

  getClientState() {
    return {
      turn: this.turn,
      playerCivKey: this.playerCivKey,
      playerCiv: this.playerCiv,
      aiCiv1: this.aiCiv1,
      aiCiv2: this.aiCiv2,
      civilizations: CIVILIZATIONS,
      playerGold: this.playerGold,
      playerScience: this.playerScience,
      currentResearch: this.currentResearch,
      currentResearchCost: this.currentResearch && TECH_TREE[this.currentResearch] ? TECH_TREE[this.currentResearch].cost : 0,
      playerTechs: this.playerTechs,
      government: this.government,
      wondersBuilt: this.wondersBuilt,
      fogMap: this.fogMap,
      grid: this.grid,
      units: this.units,
      cities: this.cities.map(c => ({
        ...c,
        happiness: this.calculateCityHappiness(c),
        yields: this.getCityYields(c)
      })),
      logs: this.logs,
      techTree: TECH_TREE,
      governments: GOVERNMENTS,
      wonders: WONDERS,
      unitTypes: UNIT_TYPES,
      buildings: BUILDINGS
    };
  }
}

module.exports = {
  GameEngine,
  CIVILIZATIONS,
  UNIT_TYPES,
  BUILDINGS
};
