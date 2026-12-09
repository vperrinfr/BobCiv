/**
 * Server-side procedural map generator for Civilization II
 */

const GRID_COLS = 16;
const GRID_ROWS = 14;

const BIOMES = {
  OCEAN: {
    id: 'OCEAN',
    name: 'Océan',
    baseColor: '#2d44b5',
    food: 1, prod: 0, gold: 2,
    moveCost: Infinity, passable: false
  },
  COAST: {
    id: 'COAST',
    name: 'Côte',
    baseColor: '#3b5ed0',
    food: 2, prod: 0, gold: 1,
    moveCost: Infinity, passable: false
  },
  PLAINS: {
    id: 'PLAINS',
    name: 'Plaines',
    baseColor: '#ad8534',
    food: 2, prod: 1, gold: 1,
    moveCost: 1, passable: true
  },
  GRASSLAND: {
    id: 'GRASSLAND',
    name: 'Prairie',
    baseColor: '#3d8e28',
    food: 3, prod: 0, gold: 0,
    moveCost: 1, passable: true
  },
  FOREST: {
    id: 'FOREST',
    name: 'Forêt',
    baseColor: '#2a561e',
    food: 1, prod: 2, gold: 0,
    moveCost: 2, passable: true
  },
  HILLS: {
    id: 'HILLS',
    name: 'Collines',
    baseColor: '#8a6e38',
    food: 0, prod: 3, gold: 1,
    moveCost: 2, passable: true
  },
  DESERT: {
    id: 'DESERT',
    name: 'Désert',
    baseColor: '#d4ad5e',
    food: 0, prod: 0, gold: 1,
    moveCost: 1, passable: true
  },
  MOUNTAIN: {
    id: 'MOUNTAIN',
    name: 'Montagnes',
    baseColor: '#58626e',
    food: 0, prod: 0, gold: 0,
    moveCost: Infinity, passable: false
  }
};

const SPECIAL_RESOURCES = {
  WHEAT: { id: 'WHEAT', name: 'Blé Doré', icon: '🌾', bonusFood: 2, bonusProd: 0, bonusGold: 0 },
  BISON: { id: 'BISON', name: 'Gibier & Bisons', icon: '🦬', bonusFood: 1, bonusProd: 1, bonusGold: 0 },
  MINE: { id: 'MINE', name: 'Mine de Fer / Or', icon: '⛏️', bonusFood: 0, bonusProd: 2, bonusGold: 2 },
  FISH: { id: 'FISH', name: 'Banc de Poissons', icon: '🐟', bonusFood: 2, bonusProd: 0, bonusGold: 1 }
};

function pseudoNoise(x, y, seed = 1234) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed) * 43758.5453;
  return n - Math.floor(n);
}

function generateMap(seed = Math.random() * 10000) {
  const grid = [];
  const fogMap = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    grid[r] = [];
    fogMap[r] = [];
    for (let c = 0; c < GRID_COLS; c++) {
      fogMap[r][c] = 0; // Unexplored

      if (r === 0 || r === GRID_ROWS - 1 || c === 0 || c === GRID_COLS - 1) {
        grid[r][c] = createTile(c, r, BIOMES.OCEAN);
        continue;
      }

      const elevation = (pseudoNoise(c * 0.35, r * 0.35, seed) + pseudoNoise(c * 0.7, r * 0.7, seed * 2) * 0.5) / 1.5;
      const moisture = (pseudoNoise(c * 0.45, r * 0.45, seed + 100) + pseudoNoise(c * 0.85, r * 0.85, seed + 200) * 0.5) / 1.5;

      let biome = BIOMES.PLAINS;

      if (elevation < 0.22) {
        biome = BIOMES.OCEAN;
      } else if (elevation < 0.32) {
        biome = BIOMES.COAST;
      } else if (elevation > 0.82) {
        biome = BIOMES.MOUNTAIN;
      } else if (elevation > 0.64) {
        biome = BIOMES.HILLS;
      } else {
        if (moisture > 0.60) {
          biome = BIOMES.FOREST;
        } else if (moisture > 0.38) {
          biome = BIOMES.GRASSLAND;
        } else if (moisture < 0.20) {
          biome = BIOMES.DESERT;
        } else {
          biome = BIOMES.PLAINS;
        }
      }

      let resource = null;
      const resRand = pseudoNoise(c * 2.3, r * 2.3, seed + 500);
      if (biome === BIOMES.PLAINS && resRand > 0.78) {
        resource = SPECIAL_RESOURCES.WHEAT;
      } else if (biome === BIOMES.GRASSLAND && resRand > 0.82) {
        resource = SPECIAL_RESOURCES.BISON;
      } else if (biome === BIOMES.HILLS && resRand > 0.75) {
        resource = SPECIAL_RESOURCES.MINE;
      } else if (biome === BIOMES.COAST && resRand > 0.80) {
        resource = SPECIAL_RESOURCES.FISH;
      }

      const tile = createTile(c, r, biome);
      tile.resource = resource;
      tile.variation = Math.floor(pseudoNoise(c * 5.1, r * 5.1, seed + 900) * 4);

      // Scatter Goody Huts / Tribal Villages on unexplored land
      const hutRand = pseudoNoise(c * 3.7, r * 3.7, seed + 777);
      if (biome.passable && !resource && hutRand > 0.84 && c > 1 && c < GRID_COLS - 2 && r > 1 && r < GRID_ROWS - 2) {
        tile.hasHut = true;
      }

      grid[r][c] = tile;
    }
  }

  return { grid, fogMap, cols: GRID_COLS, rows: GRID_ROWS };
}

function createTile(col, row, biome) {
  return {
    col,
    row,
    biomeKey: biome.id,
    biome: biome,
    resourceKey: null,
    resource: null,
    owner: null,
    cityId: null,
    hasRoad: false,
    hasIrrigation: false,
    hasMine: false,
    hasHut: false,
    variation: 0
  };
}

function getHexNeighbors(grid, col, row) {
  const isOdd = row % 2 !== 0;
  const offsets = isOdd ? [
    [0, -1], [1, -1],
    [-1, 0], [1, 0],
    [0, 1], [1, 1]
  ] : [
    [-1, -1], [0, -1],
    [-1, 0], [1, 0],
    [-1, 1], [0, 1]
  ];

  const neighbors = [];
  for (const [dc, dr] of offsets) {
    const nc = col + dc;
    const nr = row + dr;
    if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS) {
      if (grid[nr] && grid[nr][nc]) {
        neighbors.push(grid[nr][nc]);
      }
    }
  }
  return neighbors;
}

function getDistance(c1, r1, c2, r2) {
  const x1 = c1 - (r1 - (r1 & 1)) / 2;
  const z1 = r1;
  const y1 = -x1 - z1;

  const x2 = c2 - (r2 - (r2 & 1)) / 2;
  const z2 = r2;
  const y2 = -x2 - z2;

  return (Math.abs(x1 - x2) + Math.abs(y1 - y2) + Math.abs(z1 - z2)) / 2;
}

module.exports = {
  GRID_COLS,
  GRID_ROWS,
  BIOMES,
  SPECIAL_RESOURCES,
  generateMap,
  getHexNeighbors,
  getDistance
};
