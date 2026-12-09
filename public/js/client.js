/**
 * Civilization II Client UI Controller & Game Loop
 */

let clientState = null;
let selectedTile = null;
let selectedUnit = null;
let selectedCity = null;
let reachableTiles = [];
let attackableTargets = [];
let selectedCivKey = 'ROME';

const camera = {
  x: 0,
  y: 0,
  zoom: 1,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0
};

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const wrapper = document.getElementById('game-canvas-wrapper');
  canvas.width = wrapper.clientWidth * window.devicePixelRatio;
  canvas.height = wrapper.clientHeight * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  render();
}

function centerCameraOn(col, row) {
  const { x, y } = hexToPixel(col, row);
  const wrapper = document.getElementById('game-canvas-wrapper');
  camera.x = wrapper.clientWidth / 2 - x;
  camera.y = wrapper.clientHeight / 2 - y;
}

function render() {
  if (!clientState) return;
  const wrapper = document.getElementById('game-canvas-wrapper');
  ctx.clearRect(0, 0, wrapper.clientWidth, wrapper.clientHeight);
  renderWorld(ctx, clientState, camera, selectedTile, selectedUnit, reachableTiles, attackableTargets);

  // Render Mini-Map
  const miniCanvas = document.getElementById('minimap-canvas');
  if (miniCanvas) {
    renderMiniMap(miniCanvas, clientState, camera, wrapper.clientWidth, wrapper.clientHeight);
  }
}

function showToast(msg, icon = '💾') {
  const toast = document.getElementById('toast-notification');
  document.getElementById('toast-icon').textContent = icon;
  document.getElementById('toast-message').innerHTML = msg;
  toast.style.display = 'flex';
  setTimeout(() => { toast.style.display = 'none'; }, 3000);
}

/* ==========================================================================
   STATE & SELECTION SYNC
   ========================================================================== */

async function refreshGameState() {
  clientState = await API.getGameState();
  if (selectedCity) {
    selectedCity = clientState.cities.find(c => c.id === selectedCity.id) || null;
  }
  if (selectedUnit) {
    selectedUnit = clientState.units.find(u => u.id === selectedUnit.id) || null;
  }
  if (selectedTile && clientState.grid && clientState.grid[selectedTile.row]) {
    selectedTile = clientState.grid[selectedTile.row][selectedTile.col] || selectedTile;
  }
  updateHUD();
  updateInspector();
  render();
}

function updateHUD() {
  if (!clientState) return;
  const playerCities = clientState.cities.filter(c => c.factionId === 'player');
  const playerUnits = clientState.units.filter(u => u.factionId === 'player');

  // Update Civilization Badge & Leader
  if (clientState.playerCiv) {
    const civ = clientState.playerCiv;
    const flagEl = document.getElementById('player-flag');
    if (flagEl) {
      flagEl.textContent = civ.flag || '🏛️';
      flagEl.style.background = civ.color || '#2980b9';
      flagEl.style.borderColor = 'var(--accent-gold)';
    }
    const nameEl = document.getElementById('player-civ-name');
    if (nameEl) nameEl.textContent = civ.name;
    const leaderEl = document.getElementById('player-leader-name');
    if (leaderEl) leaderEl.textContent = civ.leader;
  }

  let income = clientState.playerCiv ? (clientState.playerCiv.bonusGold || 0) : 0;
  for (const c of playerCities) {
    income += 2; // base
  }

  document.getElementById('res-gold').textContent = `${clientState.playerGold} (+${income})`;
  document.getElementById('res-science').textContent = `${clientState.playerScience}/${clientState.currentResearchCost || 50} 🔬`;
  document.getElementById('res-gov').textContent = clientState.governments[clientState.government] ? clientState.governments[clientState.government].name : clientState.government;
  document.getElementById('res-cities').textContent = playerCities.length;
  document.getElementById('res-units').textContent = playerUnits.length;
  document.getElementById('res-turn').textContent = clientState.turn;

  // Logs
  const logContainer = document.getElementById('log-container');
  logContainer.innerHTML = '';
  for (const log of clientState.logs) {
    const entry = document.createElement('div');
    entry.className = `log-entry log-${log.type}`;
    entry.innerHTML = `<span class="log-turn">[T${log.turn}]</span> ${log.message}`;
    logContainer.appendChild(entry);
  }
}

function updateInspector() {
  const tilePanel = document.getElementById('panel-tile');
  const unitPanel = document.getElementById('panel-unit');
  const cityPanel = document.getElementById('panel-city');

  // Tile Info
  if (selectedTile) {
    tilePanel.style.display = 'block';
    document.getElementById('tile-coord').textContent = `${selectedTile.col}, ${selectedTile.row}`;
    
    // Biome badge & desc
    const biomeBadge = document.getElementById('tile-biome-badge');
    biomeBadge.textContent = selectedTile.biome.name;
    biomeBadge.style.background = selectedTile.biome.baseColor || '#444';
    biomeBadge.style.color = '#fff';

    const moveCostText = selectedTile.biome.passable ? (selectedTile.hasRoad ? '1/3 PM (Route)' : `${selectedTile.biome.moveCost} PM`) : 'Infranchissable ⛔';
    document.getElementById('tile-move-cost').textContent = moveCostText;

    // Biome description
    const descMap = {
      'PLAINS': 'Plaines tempérées idéales pour l\'agriculture et la production',
      'GRASSLAND': 'Prairies fertiles favorisant une expansion démographique rapide',
      'FOREST': 'Forêt dense fournissant du bois d\'œuvre pour vos chantiers',
      'HILLS': 'Collines rocheuses riches en carrières et gisements de minerai',
      'DESERT': 'Étendues arides avec peu de ressources naturelles',
      'MOUNTAIN': 'Chaîne montagneuse escarpée bloquant les mouvements terrestres',
      'COAST': 'Eaux côtières poissonneuses facilitant le commerce maritime',
      'OCEAN': 'Haute mer profonde et poissonneuse'
    };
    document.getElementById('tile-biome-desc').textContent = descMap[selectedTile.biomeKey] || selectedTile.biome.name;

    // Yields calculation
    let baseF = selectedTile.biome.food || 0;
    let baseP = selectedTile.biome.prod || 0;
    let baseG = selectedTile.biome.gold || 0;

    let resBonusF = selectedTile.resource ? (selectedTile.resource.bonusFood || 0) : 0;
    let resBonusP = selectedTile.resource ? (selectedTile.resource.bonusProd || 0) : 0;
    let resBonusG = selectedTile.resource ? (selectedTile.resource.bonusGold || 0) : 0;

    let totalF = baseF + resBonusF;
    let totalP = baseP + resBonusP;
    let totalG = baseG + resBonusG;

    document.getElementById('yield-f').textContent = totalF;
    document.getElementById('yield-p').textContent = totalP;
    document.getElementById('yield-g').textContent = totalG;
    document.getElementById('yield-s').textContent = (selectedTile.biomeKey === 'COAST' || selectedTile.biomeKey === 'OCEAN') ? 1 : 0;

    let breakdownParts = [`Base : ${baseF}🌾 / ${baseP}🔨 / ${baseG}🪙`];
    if (selectedTile.resource) {
      breakdownParts.push(`Bonus ${selectedTile.resource.name} : +${resBonusF}🌾 / +${resBonusP}🔨 / +${resBonusG}🪙`);
    }
    document.getElementById('yield-breakdown').innerHTML = breakdownParts.join('<br>');

    // Special Resource Card
    const resCard = document.getElementById('tile-resource-card');
    if (selectedTile.resource) {
      resCard.style.display = 'block';
      document.getElementById('tile-res-icon').textContent = selectedTile.resource.icon;
      document.getElementById('tile-res-name').textContent = selectedTile.resource.name;
      
      let bonusDesc = [];
      if (resBonusF > 0) bonusDesc.push(`+${resBonusF} Nourriture`);
      if (resBonusP > 0) bonusDesc.push(`+${resBonusP} Production`);
      if (resBonusG > 0) bonusDesc.push(`+${resBonusG} Or / Commerce`);
      document.getElementById('tile-res-bonus').textContent = `Apporte : ${bonusDesc.join(', ')} par tour`;
    } else {
      resCard.style.display = 'none';
    }

    // Territory & Linked City
    let ownerText = 'Terres sauvages (Neutre)';
    if (selectedTile.owner) {
      ownerText = selectedTile.owner === 'player' ? '🏛️ Empire Romain' : (selectedTile.owner === 'egypt' ? '🏺 Égypte Antique' : '⚔️ Tribus Barbares');
    }
    document.getElementById('tile-owner').textContent = ownerText;

    const cityLinkEl = document.getElementById('tile-city-link');
    if (selectedTile.cityId) {
      const linkedCity = clientState.cities.find(c => c.id === selectedTile.cityId);
      if (linkedCity) {
        cityLinkEl.style.display = 'block';
        document.getElementById('tile-city-name').textContent = linkedCity.name;
      } else {
        cityLinkEl.style.display = 'none';
      }
    } else {
      cityLinkEl.style.display = 'none';
    }

    // Road / Infrastructure status
    document.getElementById('tile-road-status').textContent = selectedTile.hasRoad ? 'Pavée / Commerciale (Déplacement accéléré)' : 'Aucune route';
  }

  // Unit Info
  if (selectedUnit) {
    unitPanel.style.display = 'block';
    document.getElementById('unit-name').textContent = `${selectedUnit.symbol} ${selectedUnit.name}`;
    const badge = document.getElementById('unit-owner-badge');

    let ownerName = selectedUnit.factionId;
    let ownerColor = '#c0392b';
    if (selectedUnit.factionId === 'player') {
      ownerName = clientState.playerCiv ? clientState.playerCiv.name : 'Votre Civilisation';
      ownerColor = clientState.playerCiv ? clientState.playerCiv.color : '#2980b9';
    } else if (clientState.civilizations) {
      const civObj = Object.values(clientState.civilizations).find(c => c.id === selectedUnit.factionId);
      if (civObj) {
        ownerName = civObj.name;
        ownerColor = civObj.color;
      } else if (selectedUnit.factionId === 'barbarian') {
        ownerName = 'Tribus Barbares';
        ownerColor = '#c0392b';
      }
    }

    badge.textContent = ownerName;
    badge.style.background = ownerColor;
    badge.style.color = '#fff';

    document.getElementById('unit-pm').textContent = `${selectedUnit.moves} / ${selectedUnit.maxMoves}`;
    document.getElementById('unit-str').textContent = selectedUnit.strength;
    document.getElementById('unit-hp').textContent = `${selectedUnit.hp} / ${selectedUnit.maxHp}`;
    document.getElementById('unit-hp-bar').style.width = `${(selectedUnit.hp / selectedUnit.maxHp) * 100}%`;

    const tileUnderUnit = clientState.grid[selectedUnit.row][selectedUnit.col];
    const isPlayerSettler = selectedUnit.canFound && selectedUnit.factionId === 'player';
    const isPlayerCaravan = (selectedUnit.canTrade || selectedUnit.key === 'CARAVAN') && selectedUnit.factionId === 'player';
    const isWater = tileUnderUnit.biomeKey === 'OCEAN' || tileUnderUnit.biomeKey === 'COAST' || !tileUnderUnit.biome.passable;

    // Check if caravan is near any city
    const nearCity = clientState.cities.some(c => Math.hypot(c.col - selectedUnit.col, c.row - selectedUnit.row) <= 1.8);

    document.getElementById('btn-found-city').style.display = (isPlayerSettler && !isWater) ? 'block' : 'none';
    document.getElementById('btn-trade-route').style.display = (isPlayerCaravan && nearCity) ? 'block' : 'none';
    document.getElementById('btn-help-wonder').style.display = (isPlayerCaravan && nearCity) ? 'block' : 'none';
    document.getElementById('btn-build-road').style.display = (isPlayerSettler && !tileUnderUnit.hasRoad && !isWater) ? 'block' : 'none';
    document.getElementById('btn-build-irrigation').style.display = (isPlayerSettler && !tileUnderUnit.hasIrrigation && !isWater && tileUnderUnit.biomeKey !== 'HILLS' && tileUnderUnit.biomeKey !== 'MOUNTAIN') ? 'block' : 'none';
    document.getElementById('btn-build-mine').style.display = (isPlayerSettler && !tileUnderUnit.hasMine && !isWater && (tileUnderUnit.biomeKey === 'HILLS' || tileUnderUnit.biomeKey === 'DESERT')) ? 'block' : 'none';
    document.getElementById('btn-clear-forest').style.display = (isPlayerSettler && tileUnderUnit.biomeKey === 'FOREST' && !isWater) ? 'block' : 'none';
  } else {
    unitPanel.style.display = 'none';
  }

  // City Info
  if (selectedCity && selectedCity.factionId === 'player') {
    cityPanel.style.display = 'block';
    document.getElementById('city-name').textContent = selectedCity.name;
    document.getElementById('city-pop').textContent = `Pop: ${selectedCity.pop}`;

    // Happiness & Mood Banner
    const statusBadge = document.getElementById('city-status-badge');
    const h = selectedCity.happiness || { happy: 1, content: 0, unhappy: 0, isDisorder: false, isWeLoveKing: false };
    if (h.isDisorder) {
      statusBadge.style.display = 'block';
      statusBadge.style.background = '#7f1d1d';
      statusBadge.style.color = '#fca5a5';
      statusBadge.style.border = '1px solid #ef4444';
      statusBadge.innerHTML = '💥 <b>DÉSORDRE CIVIL !</b> (Production & Or bloqués)';
    } else if (h.isWeLoveKing) {
      statusBadge.style.display = 'block';
      statusBadge.style.background = '#1e3a8a';
      statusBadge.style.color = '#93c5fd';
      statusBadge.style.border = '1px solid #3b82f6';
      statusBadge.innerHTML = '🎉 <b>FÊTE DU ROI !</b> (+1 🌾 / +2 🪙)';
    } else {
      statusBadge.style.display = 'none';
    }

    // Citizens graphic representation
    const citizensRow = document.getElementById('city-citizens-row');
    citizensRow.innerHTML = '';
    const spec = selectedCity.specialists || { scientists: 0, taxmen: 0, entertainers: 0 };

    // Happy, Content, Unhappy workers
    for (let i = 0; i < (h.happy || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Citoyen Heureux';
      span.textContent = '😄';
      citizensRow.appendChild(span);
    }
    for (let i = 0; i < (h.content || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Citoyen Content';
      span.textContent = '😐';
      citizensRow.appendChild(span);
    }
    for (let i = 0; i < (h.unhappy || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Citoyen Mécontent (Risque de révolte !)';
      span.textContent = '😡';
      citizensRow.appendChild(span);
    }
    // Specialists
    for (let i = 0; i < (spec.scientists || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Savant (+3 Science)';
      span.textContent = '🔬';
      citizensRow.appendChild(span);
    }
    for (let i = 0; i < (spec.taxmen || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Percepteur (+3 Or)';
      span.textContent = '🪙';
      citizensRow.appendChild(span);
    }
    for (let i = 0; i < (spec.entertainers || 0); i++) {
      const span = document.createElement('span');
      span.title = 'Artiste (+2 Bonheur)';
      span.textContent = '🎭';
      citizensRow.appendChild(span);
    }

    // Specialists Counters
    document.getElementById('spec-sci-count').textContent = spec.scientists || 0;
    document.getElementById('spec-tax-count').textContent = spec.taxmen || 0;
    document.getElementById('spec-ent-count').textContent = spec.entertainers || 0;

    // Yields
    const yields = selectedCity.yields || { food: 4, prod: 4, gold: 2 };
    const foodSurplus = yields.food - (selectedCity.pop * 2);
    document.getElementById('city-food-growth').textContent = `${foodSurplus >= 0 ? '+' : ''}${foodSurplus} / tour`;
    const growThreshold = 15 + selectedCity.pop * 10;
    document.getElementById('city-food-stock').textContent = `${selectedCity.food}/${growThreshold}`;
    document.getElementById('city-food-bar').style.width = `${Math.min(100, (selectedCity.food / growThreshold) * 100)}%`;

    document.getElementById('city-prod-stat').textContent = `+${yields.prod} / tour`;
    document.getElementById('city-gold-stat').textContent = `+${yields.gold} / tour`;

    // Trade Routes Box
    const routesBox = document.getElementById('city-routes-box');
    if (selectedCity.tradeRoutes && selectedCity.tradeRoutes.length > 0) {
      routesBox.style.display = 'block';
      routesBox.innerHTML = `🐪 <b>Routes Commerciales :</b><br>` + selectedCity.tradeRoutes.map(r => `➔ ${r.destCityName} (+${r.goldBonus}🪙 / +${r.scienceBonus}🔬)`).join('<br>');
    } else {
      routesBox.style.display = 'none';
    }

    if (selectedCity.currentProduction) {
      document.getElementById('city-cur-prod-name').textContent = selectedCity.currentProduction.name;
      const remainingProd = Math.max(0, selectedCity.currentProduction.cost - selectedCity.productionStored);
      const turnsLeft = yields.prod > 0 ? Math.ceil(remainingProd / yields.prod) : '∞';
      document.getElementById('city-cur-prod-turns').textContent = `${turnsLeft} tour${turnsLeft > 1 ? 's' : ''}`;
      document.getElementById('city-prod-bar').style.width = `${Math.min(100, (selectedCity.productionStored / selectedCity.currentProduction.cost) * 100)}%`;
    }

    // Populate production options
    const prodListEl = document.getElementById('city-prod-list');
    prodListEl.innerHTML = '';

    for (const [key, u] of Object.entries(clientState.unitTypes)) {
      if (!u.techReq || clientState.playerTechs.includes(u.techReq)) {
        const item = document.createElement('div');
        const isActive = selectedCity.currentProduction && (selectedCity.currentProduction.key === key || selectedCity.currentProduction.id === key);
        item.className = `prod-item ${isActive ? 'active' : ''}`;
        item.innerHTML = `<span>${u.symbol || '⚔️'} ${u.name}</span> <span style="color:#e67e22;">🔨 ${u.cost}</span>`;
        item.onclick = async () => {
          selectedCity.currentProduction = { type: 'UNIT', key: key, name: u.name, cost: u.cost };
          AudioSys.playClick();
          showToast(`Production lancée à ${selectedCity.name} : ${u.name}`, u.symbol || '⚔️');
          updateInspector();
          await API.setCityProduction(selectedCity.id, { type: 'UNIT', key: key, name: u.name, cost: u.cost });
          await refreshGameState();
        };
        prodListEl.appendChild(item);
      }
    }

    for (const [key, b] of Object.entries(clientState.buildings)) {
      if (!selectedCity.buildings.includes(key) && (!b.techReq || clientState.playerTechs.includes(b.techReq))) {
        const item = document.createElement('div');
        const isActive = selectedCity.currentProduction && (selectedCity.currentProduction.key === key || selectedCity.currentProduction.id === key);
        item.className = `prod-item ${isActive ? 'active' : ''}`;
        item.innerHTML = `<span>🏛️ ${b.name}</span> <span style="color:#e67e22;">🔨 ${b.cost}</span>`;
        item.onclick = async () => {
          selectedCity.currentProduction = { type: 'BUILDING', key: key, name: b.name, cost: b.cost };
          AudioSys.playClick();
          showToast(`Chantier lancé à ${selectedCity.name} : ${b.name}`, '🏛️');
          updateInspector();
          await API.setCityProduction(selectedCity.id, { type: 'BUILDING', key: key, name: b.name, cost: b.cost });
          await refreshGameState();
        };
        prodListEl.appendChild(item);
      }
    }
  } else {
    cityPanel.style.display = 'none';
  }
}

function handleTileClick(col, row) {
  if (!clientState || col < 0 || col >= clientState.grid[0].length || row < 0 || row >= clientState.grid.length) return;
  const tile = clientState.grid[row][col];
  selectedTile = tile;

  const unit = clientState.units.find(u => u.col === col && u.row === row);
  const city = clientState.cities.find(c => c.col === col && c.row === row);

  // If a player unit was selected and user clicks an adjacent passable or enemy tile
  if (selectedUnit && selectedUnit.factionId === 'player') {
    const isAdjacent = Math.hypot(selectedUnit.col - col, selectedUnit.row - row) <= 1.8;
    if (isAdjacent && (selectedUnit.col !== col || selectedUnit.row !== row) && selectedUnit.moves > 0) {
      const targetUnit = clientState.units.find(u => u.col === col && u.row === row);
      API.moveUnit(selectedUnit.id, col, row).then(res => {
        if (res.success) {
          if (res.combat) {
            AudioSys.playSwordClash();
          } else {
            AudioSys.playClick();
          }
          clientState = res.state;
          selectedUnit = clientState.units.find(u => u.id === selectedUnit.id) || null;
          selectedTile = clientState.grid[row][col];
          updateHUD();
          updateInspector();
          render();
        } else {
          selectedUnit = null;
          updateInspector();
          render();
        }
      });
      return;
    }
  }

  if (unit) {
    selectedUnit = unit;
    selectedCity = null;
  } else if (city) {
    selectedCity = city;
    selectedUnit = null;
  } else {
    selectedUnit = null;
    selectedCity = null;
  }

  updateInspector();
  render();
}

/* ==========================================================================
   MODALS (TECH TREE, HIGH COUNCIL, GOVERNMENTS, DOC)
   ========================================================================== */

function openTechTree() {
  const modal = document.getElementById('modal-tech');
  const gridEl = document.getElementById('tech-grid');
  gridEl.innerHTML = '';

  for (const [key, tech] of Object.entries(clientState.techTree)) {
    const card = document.createElement('div');
    const isResearched = clientState.playerTechs.includes(key);
    const isCurrent = clientState.currentResearch === key;
    const canResearch = tech.prerequisites.every(p => clientState.playerTechs.includes(p));

    let statusClass = isResearched ? 'researched' : (isCurrent ? 'active' : (canResearch ? '' : 'locked'));
    card.className = `tech-card ${statusClass}`;
    card.innerHTML = `
      <div style="font-weight: bold; font-size: 14px; color: var(--accent-gold);">${tech.name}</div>
      <div style="font-size: 11px; color: #3498db;">Coût : ${tech.cost} 🔬 ${isResearched ? '✓ Recherché' : ''}</div>
      <div style="font-size: 11px; color: #cbd5e1; margin-top: 4px;">${tech.unlocks.join('<br>')}</div>
    `;

    if (!isResearched && canResearch) {
      card.onclick = async () => {
        await API.setResearch(key, tech.name);
        await refreshGameState();
        modal.style.display = 'none';
        showToast(`Recherche : ${tech.name}`, "🔬");
      };
    }

    gridEl.appendChild(card);
  }

  modal.style.display = 'flex';
}

async function openHighCouncil() {
  const modal = document.getElementById('modal-council');
  const container = document.getElementById('council-container');
  container.innerHTML = '<div style="padding: 20px; text-align: center;">Consultation du Haut Conseil...</div>';
  modal.style.display = 'flex';

  const advice = await API.getAdvisers();
  container.innerHTML = '';

  for (const [key, adv] of Object.entries(advice)) {
    const card = document.createElement('div');
    card.className = 'council-card';
    card.innerHTML = `
      <div class="council-avatar">${adv.avatar}</div>
      <div class="council-details">
        <h4>${adv.title}</h4>
        <div class="council-quote">« ${adv.quote} »</div>
      </div>
    `;
    container.appendChild(card);
  }
}

function openGovernmentModal() {
  const modal = document.getElementById('modal-gov');
  const container = document.getElementById('gov-container');
  container.innerHTML = '';

  for (const [key, gov] of Object.entries(clientState.governments)) {
    const card = document.createElement('div');
    const isActive = clientState.government === key;
    card.className = `tech-card ${isActive ? 'researched' : ''}`;
    card.innerHTML = `
      <div style="font-weight: bold; font-size: 14px; color: var(--accent-gold);">${gov.name} ${isActive ? '👑 Actif' : ''}</div>
      <div style="font-size: 12px; color: #cbd5e1; margin-top: 4px;">${gov.desc}</div>
    `;
    if (!isActive) {
      card.onclick = async () => {
        await API.setGovernment(key, gov.name);
        await refreshGameState();
        modal.style.display = 'none';
        showToast(`Régime adopté : ${gov.name}`, "📜");
      };
    }
    container.appendChild(card);
  }

  modal.style.display = 'flex';
}

/* ==========================================================================
   EVENT LISTENERS
   ========================================================================== */

window.addEventListener('resize', resizeCanvas);

canvas.addEventListener('mousedown', (e) => {
  camera.isDragging = true;
  camera.dragStartX = e.clientX - camera.x;
  camera.dragStartY = e.clientY - camera.y;
});

window.addEventListener('mousemove', (e) => {
  if (camera.isDragging) {
    camera.x = e.clientX - camera.dragStartX;
    camera.y = e.clientY - camera.dragStartY;
    render();
  }
});

window.addEventListener('mouseup', (e) => {
  if (!camera.isDragging) return;
  const movedDist = Math.hypot((e.clientX - camera.dragStartX) - camera.x, (e.clientY - camera.dragStartY) - camera.y);
  camera.isDragging = false;

  if (movedDist < 5) {
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left - camera.x;
    const clickY = e.clientY - rect.top - camera.y;
    const { col, row } = pixelToHex(clickX, clickY, clientState.grid, clientState.grid[0].length, clientState.grid.length);
    handleTileClick(col, row);
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', async (e) => {
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    clientState = await API.endTurn();
    updateHUD();
    updateInspector();
    render();
  } else if (e.key === 'F1') {
    e.preventDefault();
    const modalDoc = document.getElementById('modal-doc');
    modalDoc.style.display = modalDoc.style.display === 'flex' ? 'none' : 'flex';
  } else if (e.key === 't' || e.key === 'T') {
    openTechTree();
  } else if (e.key === 'h' || e.key === 'H') {
    openHighCouncil();
  } else if (e.key === 'n' || e.key === 'N') {
    openStartScreen();
  } else if (e.code === 'Escape') {
    selectedUnit = null;
    selectedCity = null;
    document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
    updateInspector();
    render();
  }
});

// Mini-map click to pan
const miniCanvas = document.getElementById('minimap-canvas');
if (miniCanvas) {
  miniCanvas.addEventListener('click', (e) => {
    if (!clientState) return;
    const rect = miniCanvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const colRatio = clickX / miniCanvas.width;
    const rowRatio = clickY / miniCanvas.height;
    const targetCol = Math.floor(colRatio * clientState.grid[0].length);
    const targetRow = Math.floor(rowRatio * clientState.grid.length);
    centerCameraOn(targetCol, targetRow);
    render();
    AudioSys.playClick();
  });
}

function handleEndTurnResult(res) {
  clientState = res;
  AudioSys.playCoin();
  updateHUD();
  updateInspector();
  render();

  if (res.victoryStatus && res.victoryStatus.gameOver) {
    const v = res.victoryStatus;
    AudioSys.playFanfare();
    document.getElementById('victory-title').textContent = v.title;
    document.getElementById('victory-message').textContent = v.message;
    document.getElementById('victory-rank').textContent = v.score.rankTitle;
    document.getElementById('victory-score').textContent = v.score.totalScore;
    document.getElementById('score-pop').textContent = v.score.popScore;
    document.getElementById('score-wonders').textContent = v.score.wondersScore;
    document.getElementById('score-techs').textContent = v.score.techScore;
    document.getElementById('score-gold').textContent = v.score.goldScore;
    document.getElementById('modal-victory').style.display = 'flex';
  }
}

// UI Buttons
document.getElementById('btn-next-turn').addEventListener('click', async () => {
  const res = await API.endTurn();
  handleEndTurnResult(res);
});

document.getElementById('btn-found-city').addEventListener('click', async () => {
  if (!selectedUnit) return;
  const cityName = prompt("Nom de la nouvelle cité :", "Rome");
  if (!cityName) return;
  const res = await API.foundCity(selectedUnit.id, cityName);
  if (res.success) {
    AudioSys.playFanfare();
    clientState = res.state;
    selectedUnit = null;
    updateHUD();
    updateInspector();
    render();
  } else {
    showToast(res.message || "Impossible de fonder une cité ici", "⚠️");
  }
});

// Tile Improvement Handlers
async function handleImprovement(type) {
  if (!selectedUnit) return;
  const res = await API.improveTile(selectedUnit.id, type);
  if (res.success) {
    AudioSys.playClick();
    clientState = res.state;
    selectedUnit = clientState.units.find(u => u.id === selectedUnit.id) || null;
    updateHUD();
    updateInspector();
    render();
    showToast(res.message, "🌾");
  } else {
    showToast(res.message || "Action impossible", "⚠️");
  }
}

document.getElementById('btn-build-road').addEventListener('click', () => handleImprovement('road'));
document.getElementById('btn-build-irrigation').addEventListener('click', () => handleImprovement('irrigation'));
document.getElementById('btn-build-mine').addEventListener('click', () => handleImprovement('mine'));
document.getElementById('btn-clear-forest').addEventListener('click', () => handleImprovement('clear_forest'));

// Caravan Handlers
document.getElementById('btn-trade-route').addEventListener('click', async () => {
  if (!selectedUnit) return;
  const res = await API.establishTradeRoute(selectedUnit.id);
  if (res.success) {
    AudioSys.playFanfare();
    clientState = res.state;
    selectedUnit = null;
    updateHUD();
    updateInspector();
    render();
    showToast(res.message, "🐪");
  } else {
    showToast(res.message || "Impossible d'établir une route commerciale", "⚠️");
  }
});

document.getElementById('btn-help-wonder').addEventListener('click', async () => {
  if (!selectedUnit) return;
  const res = await API.helpWonder(selectedUnit.id);
  if (res.success) {
    AudioSys.playFanfare();
    clientState = res.state;
    selectedUnit = null;
    updateHUD();
    updateInspector();
    render();
    showToast(res.message, "🔨");
  } else {
    showToast(res.message || "Action impossible", "⚠️");
  }
});

// Specialist Handlers
async function handleSpecialistChange(specType, delta) {
  if (!selectedCity) return;
  const res = await API.changeSpecialist(selectedCity.id, specType, delta);
  if (res.success) {
    AudioSys.playClick();
    clientState = res.state;
    selectedCity = clientState.cities.find(c => c.id === selectedCity.id) || null;
    updateHUD();
    updateInspector();
    render();
  } else {
    showToast(res.message || "Modification impossible", "⚠️");
  }
}

document.getElementById('btn-sci-plus').addEventListener('click', () => handleSpecialistChange('scientists', +1));
document.getElementById('btn-sci-minus').addEventListener('click', () => handleSpecialistChange('scientists', -1));
document.getElementById('btn-tax-plus').addEventListener('click', () => handleSpecialistChange('taxmen', +1));
document.getElementById('btn-tax-minus').addEventListener('click', () => handleSpecialistChange('taxmen', -1));
document.getElementById('btn-ent-plus').addEventListener('click', () => handleSpecialistChange('entertainers', +1));
document.getElementById('btn-ent-minus').addEventListener('click', () => handleSpecialistChange('entertainers', -1));

// Sound Toggle
document.getElementById('btn-toggle-sound').addEventListener('click', () => {
  const isMuted = AudioSys.toggleMute();
  document.getElementById('sound-icon').textContent = isMuted ? '🔇' : '🔊';
  document.getElementById('sound-text').textContent = isMuted ? 'Muet' : 'Son';
  showToast(isMuted ? "Sons coupés" : "Sons activés", isMuted ? "🔇" : "🔊");
});

// Victory buttons
document.getElementById('btn-victory-continue').addEventListener('click', () => {
  document.getElementById('modal-victory').style.display = 'none';
});
document.getElementById('btn-victory-restart').addEventListener('click', async () => {
  document.getElementById('modal-victory').style.display = 'none';
  openStartScreen();
});

document.getElementById('btn-open-start').addEventListener('click', openStartScreen);
const civBadgeBtn = document.getElementById('btn-civ-badge');
if (civBadgeBtn) civBadgeBtn.addEventListener('click', openStartScreen);

document.getElementById('btn-open-tech').addEventListener('click', openTechTree);
document.getElementById('btn-open-council').addEventListener('click', openHighCouncil);
document.getElementById('res-gov').addEventListener('click', openGovernmentModal);
document.getElementById('res-science').addEventListener('click', openTechTree);

// Close modals
document.querySelectorAll('.btn-close-modal').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
  });
});

document.getElementById('btn-open-doc').addEventListener('click', () => {
  document.getElementById('modal-doc').style.display = 'flex';
});

// Doc Tabs
document.querySelectorAll('.doc-nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.doc-nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll('.doc-tab-pane').forEach(p => p.style.display = 'none');
    item.classList.add('active');
    const tabId = item.getAttribute('data-tab');
    const pane = document.getElementById(`tab-${tabId}`);
    if (pane) pane.style.display = 'block';
  });
});

/* ==========================================================================
   START SCREEN & CIVILIZATION PICKER
   ========================================================================== */

function openStartScreen() {
  const modal = document.getElementById('modal-start');
  initCivSelection();
  modal.style.display = 'flex';
}

function initCivSelection() {
  const grid = document.getElementById('civ-select-grid');
  if (!grid || !clientState || !clientState.civilizations) return;

  grid.innerHTML = '';
  const civs = clientState.civilizations;

  for (const [key, civ] of Object.entries(civs)) {
    const card = document.createElement('div');
    const isSelected = key === selectedCivKey;
    card.className = `civ-select-card ${isSelected ? 'selected' : ''}`;
    card.style.borderLeft = `5px solid ${civ.color}`;

    card.innerHTML = `
      <div class="civ-card-badge">
        <div class="civ-card-flag" style="background: ${civ.color};">${civ.flag}</div>
        <div class="civ-card-names">
          <h3>${civ.name}</h3>
          <div class="civ-card-leader">👑 ${civ.leader}</div>
        </div>
      </div>
      <div style="font-size: 11px; color: #a0aec0; font-style: italic;">« ${civ.title} »</div>
      <div class="civ-card-trait" style="border-left-color: ${civ.color};">
        <div class="civ-card-trait-name">🌟 ${civ.trait}</div>
        <div class="civ-card-trait-desc">${civ.description}</div>
      </div>
      <div class="civ-card-footer">
        <span>🏛️ Capitale : <b>${civ.cityName}</b></span>
        <span style="color: ${civ.color}; font-weight: bold;">${isSelected ? '✓ Choisi' : 'Sélectionner'}</span>
      </div>
    `;

    card.onclick = () => {
      selectedCivKey = key;
      AudioSys.playClick();
      document.getElementById('start-selected-civ-name').textContent = civ.name;
      document.querySelectorAll('.civ-select-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      initCivSelection();
    };

    grid.appendChild(card);
  }

  const selectedCiv = civs[selectedCivKey] || Object.values(civs)[0];
  if (selectedCiv) {
    document.getElementById('start-selected-civ-name').textContent = selectedCiv.name;
  }
}

document.getElementById('btn-confirm-start').addEventListener('click', async () => {
  AudioSys.playFanfare();
  const modal = document.getElementById('modal-start');
  modal.style.display = 'none';

  clientState = await API.newGame(selectedCivKey);
  const playerUnits = clientState.units.filter(u => u.factionId === 'player');
  if (playerUnits.length > 0) {
    centerCameraOn(playerUnits[0].col, playerUnits[0].row);
  } else {
    centerCameraOn(4, 4);
  }

  updateHUD();
  updateInspector();
  render();
  showToast(`Vous dirigez l'illustre ${clientState.playerCiv.name} !`, clientState.playerCiv.flag);
});

// Startup
async function init() {
  await refreshGameState();
  initCivSelection();
  centerCameraOn(4, 4);
  resizeCanvas();
}

init();
