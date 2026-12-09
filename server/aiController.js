/**
 * AI Controller for rival Civilizations & Barbarians
 */

const { getHexNeighbors } = require('./mapGenerator');

function runAI(gameState, factionId) {
  const aiUnits = gameState.units.filter(u => u.factionId === factionId);
  const aiCities = gameState.cities.filter(c => c.factionId === factionId);

  // 1. AI Cities production check
  for (const city of aiCities) {
    if (!city.currentProduction) {
      city.currentProduction = { id: 'warrior', name: 'Guerrier', cost: 30 };
    }
  }

  // 2. AI Units Actions
  for (const unit of aiUnits) {
    // Settler AI
    if (unit.typeKey === 'SETTLER') {
      const tile = gameState.grid[unit.row][unit.col];
      if (tile.biome.passable && !tile.owner && Math.random() > 0.3) {
        let civObj = null;
        if (gameState.aiCiv1 && gameState.aiCiv1.id === factionId) civObj = gameState.aiCiv1;
        else if (gameState.aiCiv2 && gameState.aiCiv2.id === factionId) civObj = gameState.aiCiv2;

        let cityName = 'Camp Barbare';
        let civName = 'Tribus Barbares';
        if (civObj) {
          civName = civObj.name;
          cityName = civObj.cityNames[aiCities.length] || `${civObj.cityName} ${aiCities.length + 1}`;
        }

        gameState.foundCity(cityName, factionId, unit.col, unit.row);
        gameState.units = gameState.units.filter(u => u.id !== unit.id);
        gameState.addLog(`🏛️ <b>${civName}</b> fonde la cité de <b>${cityName}</b> !`, 'city');
        continue;
      }
    }

    // Combat & Exploration AI
    const neighbors = getHexNeighbors(gameState.grid, unit.col, unit.row);
    let attacked = false;

    // Check adjacent enemies
    for (const n of neighbors) {
      const enemyUnit = gameState.units.find(u => u.col === n.col && u.row === n.row);
      if (enemyUnit && enemyUnit.factionId !== factionId) {
        gameState.resolveCombat(unit, enemyUnit);
        attacked = true;
        break;
      }
    }

    // Wander if no attack
    if (!attacked && unit.moves > 0) {
      const validMoves = neighbors.filter(n => n.biome.passable && !gameState.units.find(u => u.col === n.col && u.row === n.row));
      if (validMoves.length > 0) {
        const dest = validMoves[Math.floor(Math.random() * validMoves.length)];
        unit.col = dest.col;
        unit.row = dest.row;
        unit.moves -= dest.biome.moveCost;
      }
    }
  }
}

module.exports = {
  runAI
};
