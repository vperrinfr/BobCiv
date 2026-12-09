/**
 * Client API communication layer with Civilization Server
 */

const API = {
  async getGameState() {
    const res = await fetch('/api/game');
    return await res.json();
  },

  async newGame(civKey = 'ROME') {
    const res = await fetch('/api/game/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ civ: civKey })
    });
    return await res.json();
  },

  async endTurn() {
    const res = await fetch('/api/game/end-turn', { method: 'POST' });
    return await res.json();
  },

  async moveUnit(unitId, col, row) {
    const res = await fetch('/api/game/move-unit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId, col, row })
    });
    return await res.json();
  },

  async improveTile(unitId, type) {
    const res = await fetch('/api/game/improve-tile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId, type })
    });
    return await res.json();
  },

  async foundCity(unitId, cityName) {
    const res = await fetch('/api/game/found-city', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId, name: cityName })
    });
    return await res.json();
  },

  async setCityProduction(cityId, production) {
    const res = await fetch('/api/game/city-production', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cityId, production })
    });
    return await res.json();
  },

  async establishTradeRoute(unitId) {
    const res = await fetch('/api/game/establish-trade-route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId })
    });
    return await res.json();
  },

  async helpWonder(unitId) {
    const res = await fetch('/api/game/help-wonder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ unitId })
    });
    return await res.json();
  },

  async changeSpecialist(cityId, specType, delta) {
    const res = await fetch('/api/game/specialist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cityId, specType, delta })
    });
    return await res.json();
  },

  async setResearch(techKey, techName) {
    const res = await fetch('/api/game/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ techKey, techName })
    });
    return await res.json();
  },

  async setGovernment(governmentKey, governmentName) {
    const res = await fetch('/api/game/government', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ governmentKey, governmentName })
    });
    return await res.json();
  },

  async getAdvisers() {
    const res = await fetch('/api/advisers');
    return await res.json();
  }
};
