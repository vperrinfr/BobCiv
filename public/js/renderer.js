/**
 * Civilization II Authentic 2.5D Isometric Canvas Renderer
 * Faithfully recreating the retro 16-bit Civ II perspective & aesthetic:
 * 2.5D Isometric hexagonal prisms, extruded rock cliffs with shaded strata,
 * multi-tiered 3D forest canopies, shaded relief hills, 3D alpine snowy peaks,
 * sand dunes, rolling coastlines, clay-brick ziggurat cities, and heraldic unit shields.
 */

const ISO_HEX_RX = 44;
const ISO_HEX_RY = 25;
const HEX_WIDTH = Math.sqrt(3) * ISO_HEX_RX; // ~76.2px
const HEX_HEIGHT = 2 * ISO_HEX_RY;          // 50px

/**
 * Returns the 2.5D vertical relief extrusion in pixels for a given tile.
 */
function getTileElevation(tile) {
  if (!tile) return 0;
  const key = tile.biomeKey || (tile.biome ? tile.biome.id : 'PLAINS');
  if (key === 'OCEAN') return 0;
  if (key === 'COAST') return 3;
  if (key === 'PLAINS' || key === 'GRASSLAND' || key === 'DESERT' || key === 'FOREST') return 10;
  if (key === 'HILLS') return 26;
  if (key === 'MOUNTAIN') return 48;
  return 10;
}

/**
 * Projects a grid coordinate (col, row) into 2.5D isometric screen coordinates.
 */
function hexToPixel(col, row, elevation = 0) {
  const isOdd = row % 2 !== 0;
  const x = col * HEX_WIDTH + (isOdd ? HEX_WIDTH / 2 : 0);
  const y = row * (HEX_HEIGHT * 0.72) - elevation;
  return { x, y, baseX: x, baseY: y + elevation };
}

/**
 * Computes the 6 vertices of a squashed isometric hexagon.
 */
function getIsoHexPoints(cx, cy, rx = ISO_HEX_RX, ry = ISO_HEX_RY) {
  return [
    { x: cx + rx, y: cy },                         // 0: Est (Droite)
    { x: cx + rx * 0.5, y: cy + ry * 0.866 },      // 1: Sud-Est (Bas-Droit)
    { x: cx - rx * 0.5, y: cy + ry * 0.866 },      // 2: Sud-Ouest (Bas-Gauche)
    { x: cx - rx, y: cy },                         // 3: Ouest (Gauche)
    { x: cx - rx * 0.5, y: cy - ry * 0.866 },      // 4: Nord-Ouest (Haut-Gauche)
    { x: cx + rx * 0.5, y: cy - ry * 0.866 }       // 5: Nord-Est (Haut-Droit)
  ];
}

/**
 * Draws a flat squashed isometric hexagon.
 */
function drawIsoHexagon(ctx, cx, cy, rx, ry, fillColor, strokeColor, strokeWidth = 1) {
  const pts = getIsoHexPoints(cx, cy, rx, ry);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 6; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();

  if (fillColor) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
}

/**
 * Tests if a point (px, py) lies inside an isometric hexagon.
 */
function isPointInIsoHex(px, py, cx, cy, rx = ISO_HEX_RX, ry = ISO_HEX_RY) {
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  if (dx > rx || dy > ry) return false;
  return (2 * ry * dx + rx * dy) <= (2 * rx * ry);
}

/**
 * 2.5D Isometric Raycasting / Mouse picking with summit priority (Painter's order inversion).
 */
function pixelToHex(px, py, gridOrCols, maybeCols, maybeRows) {
  let grid = null;
  let cols = 16, rows = 14;

  if (Array.isArray(gridOrCols)) {
    grid = gridOrCols;
    rows = grid.length;
    cols = grid[0] ? grid[0].length : 16;
  } else if (typeof gridOrCols === 'number') {
    cols = gridOrCols;
    rows = typeof maybeCols === 'number' ? maybeCols : 14;
  }

  // Front-to-back testing (from southern foreground to northern background)
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      const tile = grid && grid[r] ? grid[r][c] : null;
      const elev = getTileElevation(tile);
      const { x, y } = hexToPixel(c, r, elev);
      if (isPointInIsoHex(px, py, x, y, ISO_HEX_RX, ISO_HEX_RY)) {
        return { col: c, row: r };
      }
    }
  }

  // Fallback to Euclidean closest distance
  let closestCol = 0, closestRow = 0, minDist = Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = grid && grid[r] ? grid[r][c] : null;
      const elev = getTileElevation(tile);
      const { x, y } = hexToPixel(c, r, elev);
      const dist = Math.hypot(px - x, py - y);
      if (dist < minDist) {
        minDist = dist;
        closestCol = c;
        closestRow = r;
      }
    }
  }
  return { col: closestCol, row: closestRow };
}

function getHexNeighborsCoords(col, row, maxCols, maxRows) {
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
    if (nc >= 0 && nc < maxCols && nr >= 0 && nr < maxRows) {
      neighbors.push({ col: nc, row: nr });
    }
  }
  return neighbors;
}

function getFactionColor(factionId, state) {
  if (!factionId) return '#7f8c8d';
  if (factionId === 'player') {
    return (state && state.playerCiv && state.playerCiv.color) ? state.playerCiv.color : '#2980b9';
  }
  if (state && state.civilizations) {
    const civ = Object.values(state.civilizations).find(c => c.id === factionId);
    if (civ) return civ.color;
  }
  if (factionId === 'egypt') return '#f39c12';
  if (factionId === 'greece') return '#16a085';
  if (factionId === 'babylon') return '#8e44ad';
  if (factionId === 'rome') return '#2980b9';
  if (factionId === 'barbarian') return '#c0392b';
  return '#e67e22';
}

function shadeColor(color, percent) {
  let num = parseInt(color.replace("#",""),16),
  amt = Math.round(2.55 * percent),
  R = (num >> 16) + amt,
  B = (num >> 8 & 0x00FF) + amt,
  G = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R<255?R<1?0:R:255)*0x10000 + (B<255?B<1?0:B:255)*0x100 + (G<255?G<1?0:G:255)).toString(16).slice(1);
}

// Pseudo random generator based on coordinates for stable procedural textures
function tileNoise(c, r, offset = 0) {
  const n = Math.sin(c * 12.9898 + r * 78.233 + offset) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * 🧱 2.5D PRISM EXTRUSION (FALAISES & STRATES GÉOLOGIQUES EN PERSPECTIVE)
 * Dessine les faces verticales sud-ouest, sud et sud-est avec ombrage directionnel et strates rocheuses.
 */
function drawIsoPrismSides(ctx, cx, cy, rx, ry, elevation, isDimmed, biomeKey) {
  if (elevation <= 0) return;
  const topPts = getIsoHexPoints(cx, cy, rx, ry);
  const botPts = topPts.map(p => ({ x: p.x, y: p.y + elevation }));

  // Cliff Palette based on biome
  let leftColor = '#1c140d';    // Ombre profonde ouest / sud-ouest
  let midColor = '#2e2014';     // Teinte médiane sud
  let rightColor = '#422f1e';   // Face sud-est illuminée

  if (biomeKey === 'MOUNTAIN') {
    leftColor = isDimmed ? '#161a22' : '#282f3b';
    midColor = isDimmed ? '#202632' : '#3e4859';
    rightColor = isDimmed ? '#2e3746' : '#57647a';
  } else if (biomeKey === 'HILLS') {
    leftColor = isDimmed ? '#22160b' : '#3d2a14';
    midColor = isDimmed ? '#301f0f' : '#5c3f1e';
    rightColor = isDimmed ? '#3e2914' : '#785328';
  } else if (biomeKey === 'DESERT') {
    leftColor = isDimmed ? '#33240c' : '#6b4c1a';
    midColor = isDimmed ? '#453210' : '#8c6322';
    rightColor = isDimmed ? '#573f14' : '#ad7b2a';
  } else {
    if (isDimmed) {
      leftColor = '#110d08';
      midColor = '#1b140d';
      rightColor = '#281d13';
    }
  }

  // 1. Left cliff face: polygon [topPts[3], topPts[2], botPts[2], botPts[3]]
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(topPts[3].x, topPts[3].y);
  ctx.lineTo(topPts[2].x, topPts[2].y);
  ctx.lineTo(botPts[2].x, botPts[2].y);
  ctx.lineTo(botPts[3].x, botPts[3].y);
  ctx.closePath();
  ctx.fill();

  // 2. Center cliff face: polygon [topPts[2], topPts[1], botPts[1], botPts[2]]
  ctx.fillStyle = midColor;
  ctx.beginPath();
  ctx.moveTo(topPts[2].x, topPts[2].y);
  ctx.lineTo(topPts[1].x, topPts[1].y);
  ctx.lineTo(botPts[1].x, botPts[1].y);
  ctx.lineTo(botPts[2].x, botPts[2].y);
  ctx.closePath();
  ctx.fill();

  // 3. Right cliff face: polygon [topPts[1], topPts[0], botPts[0], botPts[1]]
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(topPts[1].x, topPts[1].y);
  ctx.lineTo(topPts[0].x, topPts[0].y);
  ctx.lineTo(botPts[0].x, botPts[0].y);
  ctx.lineTo(botPts[1].x, botPts[1].y);
  ctx.closePath();
  ctx.fill();

  // 4. Horizontal rock strata lines
  ctx.strokeStyle = isDimmed ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 1;
  const numStrata = Math.max(1, Math.floor(elevation / 7));
  for (let s = 1; s <= numStrata; s++) {
    const yOff = (elevation / (numStrata + 1)) * s;
    ctx.beginPath();
    ctx.moveTo(topPts[3].x, topPts[3].y + yOff);
    ctx.lineTo(topPts[2].x, topPts[2].y + yOff);
    ctx.lineTo(topPts[1].x, topPts[1].y + yOff);
    ctx.lineTo(topPts[0].x, topPts[0].y + yOff);
    ctx.stroke();
  }

  // 5. Crisp bottom outline
  ctx.strokeStyle = isDimmed ? '#060503' : '#140e08';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(botPts[3].x, botPts[3].y);
  ctx.lineTo(botPts[2].x, botPts[2].y);
  ctx.lineTo(botPts[1].x, botPts[1].y);
  ctx.lineTo(botPts[0].x, botPts[0].y);
  ctx.stroke();
}

/* ==========================================================================
   MAIN 2.5D ISOMETRIC WORLD RENDERER (PAINTER'S ALGORITHM DEPTH SORTING)
   ========================================================================== */

function renderWorld(ctx, state, camera, selectedTile, selectedUnit, reachableTiles, attackableTargets) {
  const { grid, fogMap, cities, units } = state;
  if (!grid || !grid.length) return;

  const rows = grid.length;
  const cols = grid[0].length;

  ctx.save();
  ctx.translate(camera.x, camera.y);

  // Traverse in depth-sorted order (Top/North to Bottom/South)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = grid[r][c];
      const fog = fogMap ? fogMap[r][c] : 2;
      const elevation = getTileElevation(tile);
      const { x, y, baseX, baseY } = hexToPixel(c, r, elevation);

      // Deep unexplored pitch black 2.5D prism
      if (fog === 0) {
        drawIsoPrismSides(ctx, x, y, ISO_HEX_RX, ISO_HEX_RY, elevation, true, tile.biomeKey);
        drawIsoHexagon(ctx, x, y, ISO_HEX_RX, ISO_HEX_RY, '#000000', '#0a0a0a', 1);
        continue;
      }

      const isDimmed = fog === 1;

      // 1. Drop shadow beneath elevated terrain prism
      if (elevation > 0) {
        ctx.fillStyle = 'rgba(10, 8, 5, 0.42)';
        ctx.beginPath();
        ctx.ellipse(baseX, baseY + 6, ISO_HEX_RX * 0.95, ISO_HEX_RY * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Extruded vertical cliff faces (Falaises 3D)
      drawIsoPrismSides(ctx, x, y, ISO_HEX_RX, ISO_HEX_RY, elevation, isDimmed, tile.biomeKey);

      // 3. Top isometric surface painterly base
      drawCiv2IsoTileBase(ctx, x, y, tile, c, r, fog, grid, cols, rows);

      // 4. Roads (Connected 2.5D dirt tracks connecting elevated tiles)
      if (tile.hasRoad && fog > 0) {
        ctx.save();
        ctx.strokeStyle = isDimmed ? '#4c2b18' : '#8a4c28';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const neighborCoords = getHexNeighborsCoords(c, r, cols, rows);
        for (const nc of neighborCoords) {
          const nTile = grid[nc.row][nc.col];
          const nFog = fogMap ? fogMap[nc.row][nc.col] : 2;
          if (nTile && (nTile.hasRoad || nTile.cityId) && nFog > 0) {
            const nElev = getTileElevation(nTile);
            const nPos = hexToPixel(nc.col, nc.row, nElev);

            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo((x + nPos.x) / 2, (y + nPos.y) / 2);
            ctx.stroke();

            // Inner light gravel highlight
            ctx.strokeStyle = isDimmed ? '#623d24' : '#b06a3e';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo((x + nPos.x) / 2, (y + nPos.y) / 2);
            ctx.stroke();
            ctx.strokeStyle = isDimmed ? '#4c2b18' : '#8a4c28';
            ctx.lineWidth = 3.2;
          }
        }

        // Center junction hub
        ctx.fillStyle = isDimmed ? '#4c2b18' : '#8a4c28';
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Irrigation (Civ II Blue canal grid)
      if (tile.hasIrrigation && fog > 0) {
        ctx.save();
        ctx.strokeStyle = isDimmed ? '#1e4868' : '#3498db';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x - 16, y - 6); ctx.lineTo(x + 16, y + 6);
        ctx.moveTo(x - 16, y + 6); ctx.lineTo(x + 16, y - 6);
        ctx.stroke();

        ctx.fillStyle = isDimmed ? '#246b38' : '#4ade80';
        ctx.fillRect(x - 7, y - 3, 3.5, 3);
        ctx.fillRect(x + 4, y + 1, 3.5, 3);
        ctx.restore();
      }

      // 6. Mine (2.5D Timber mine shaft in hills)
      if (tile.hasMine && fog > 0) {
        drawCiv2MineShaft(ctx, x, y, isDimmed);
      }

      // 7. Territory heraldic boundary
      if (tile.owner && fog > 0) {
        const factionColor = getFactionColor(tile.owner, state);
        ctx.save();
        ctx.setLineDash([4, 3]);
        drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 3, ISO_HEX_RY - 2, null, factionColor, 2);
        ctx.restore();
      }

      // 8. Goody Huts / Tribal Villages
      if (tile.hasHut && fog > 0) {
        drawCiv2GoodyHut(ctx, x, y, isDimmed);
      }

      // 9. Special Resources
      if (tile.resource && fog > 0) {
        drawCiv2Resource(ctx, x, y, tile.resource, isDimmed);
      }

      // 10. Movement and attack highlights
      if (reachableTiles && reachableTiles.some(t => t.col === c && t.row === r)) {
        drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 2, ISO_HEX_RY - 1.5, 'rgba(46, 204, 113, 0.35)', '#2ecc71', 2.5);
      }
      if (attackableTargets && attackableTargets.some(t => t.col === c && t.row === r)) {
        drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 2, ISO_HEX_RY - 1.5, 'rgba(231, 76, 60, 0.45)', '#e74c3c', 2.5);
      }

      // 11. Selection ring
      if (selectedTile && selectedTile.col === c && selectedTile.row === r) {
        drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 2, ISO_HEX_RY - 1.5, null, '#f1c40f', 3);
      }

      // 12. City on this tile (Draw at elevated 2.5D position)
      const cityOnTile = cities ? cities.find(ct => ct.col === c && ct.row === r) : null;
      if (cityOnTile && fog > 0) {
        const factionColor = getFactionColor(cityOnTile.factionId, state);
        drawCiv2CityBuilding(ctx, x, y, cityOnTile, factionColor);
        drawCiv2CityLabel(ctx, x, y, cityOnTile, factionColor);
      }

      // 13. Unit on this tile (Draw with 2.5D heraldic shield and depth shadow)
      const unitOnTile = units ? units.find(u => u.col === c && u.row === r) : null;
      if (unitOnTile && (fog === 2 || unitOnTile.factionId === 'player')) {
        const factionColor = getFactionColor(unitOnTile.factionId, state);

        // Selection glow
        if (selectedUnit && selectedUnit.id === unitOnTile.id) {
          ctx.beginPath();
          ctx.arc(x, y + 4, 20, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(243, 156, 18, 0.45)';
          ctx.fill();
          ctx.strokeStyle = '#f1c40f';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Faction Heraldic Shield
        drawHeraldicShield(ctx, x, y + 2, factionColor);

        // Unit Symbol
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unitOnTile.symbol, x, y + 3);

        // Movement status pip
        if (unitOnTile.factionId === 'player') {
          ctx.beginPath();
          ctx.arc(x + 10, y - 8, 4, 0, Math.PI * 2);
          ctx.fillStyle = unitOnTile.moves > 0 ? '#2ecc71' : '#7f8c8d';
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Health bar
        if (unitOnTile.hp < unitOnTile.maxHp) {
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(x - 14, y + 18, 28, 4);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(x - 14, y + 18, (unitOnTile.hp / unitOnTile.maxHp) * 28, 4);
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 0.5;
          ctx.strokeRect(x - 14, y + 18, 28, 4);
        }
      }
    }
  }

  ctx.restore();
}

/* ==========================================================================
   2.5D ISOMETRIC TERRAIN PAINTERLY ENGINE
   ========================================================================== */

function drawCiv2IsoTileBase(ctx, x, y, tile, c, r, fog, grid, cols, rows) {
  const isDimmed = fog === 1;

  let baseColor = '#3a8826'; // Grassland
  if (tile.biomeKey === 'OCEAN') baseColor = '#162e78';
  else if (tile.biomeKey === 'COAST') baseColor = '#2562b8';
  else if (tile.biomeKey === 'PLAINS') baseColor = '#b38d38';
  else if (tile.biomeKey === 'GRASSLAND') baseColor = '#3a8826';
  else if (tile.biomeKey === 'FOREST') baseColor = '#24521c';
  else if (tile.biomeKey === 'HILLS') baseColor = '#8e7039';
  else if (tile.biomeKey === 'MOUNTAIN') baseColor = '#525d6b';
  else if (tile.biomeKey === 'DESERT') baseColor = '#d9b25a';

  if (isDimmed) baseColor = shadeColor(baseColor, -45);

  // Top isometric hexagon face with crisp border
  drawIsoHexagon(ctx, x, y, ISO_HEX_RX, ISO_HEX_RY, baseColor, isDimmed ? '#0c1218' : '#1a2a1c', 1);

  // 1. Ocean & Coast wavelets
  if (tile.biomeKey === 'OCEAN' || tile.biomeKey === 'COAST') {
    ctx.save();
    const seaGrad = ctx.createRadialGradient(x, y, 3, x, y, ISO_HEX_RX);
    if (tile.biomeKey === 'COAST') {
      seaGrad.addColorStop(0, isDimmed ? '#1a3d6e' : '#327ac9');
      seaGrad.addColorStop(1, isDimmed ? '#122c54' : '#1e549e');
    } else {
      seaGrad.addColorStop(0, isDimmed ? '#0e1f4d' : '#1a3688');
      seaGrad.addColorStop(1, isDimmed ? '#081333' : '#10225e');
    }
    drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 0.5, ISO_HEX_RY - 0.5, seaGrad, null);

    // Seafoam ripples
    const waveOff = tileNoise(c, r);
    ctx.strokeStyle = isDimmed ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 1.2;

    ctx.beginPath();
    ctx.arc(x - 10 + waveOff * 6, y - 4, 7, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + 3 - waveOff * 5, y + 4, 8, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // 2. Coastal beach fringes
  const neighbors = getHexNeighborsCoords(c, r, cols, rows);
  const touchesWater = neighbors.some(n => {
    const nt = grid[n.row][n.col];
    return nt && (nt.biomeKey === 'OCEAN' || nt.biomeKey === 'COAST');
  });

  if (touchesWater) {
    ctx.save();
    const beachColor = isDimmed ? '#624f2a' : '#d8bf74';
    drawIsoHexagon(ctx, x, y, ISO_HEX_RX - 1.2, ISO_HEX_RY - 1.2, null, beachColor, 2.8);
    ctx.restore();
  }

  // 3. Grassland & Plains stipples
  if (tile.biomeKey === 'GRASSLAND' || tile.biomeKey === 'PLAINS') {
    ctx.save();
    const stippleColor = tile.biomeKey === 'GRASSLAND'
      ? (isDimmed ? 'rgba(25, 55, 18, 0.5)' : 'rgba(85, 195, 50, 0.4)')
      : (isDimmed ? 'rgba(65, 48, 18, 0.5)' : 'rgba(235, 195, 85, 0.4)');
    ctx.fillStyle = stippleColor;

    for (let i = 0; i < 6; i++) {
      const rx = (tileNoise(c, r, i * 7.1) - 0.5) * (ISO_HEX_RX * 1.2);
      const ry = (tileNoise(c, r, i * 13.7) - 0.5) * (ISO_HEX_RY * 1.1);
      ctx.fillRect(Math.round(x + rx), Math.round(y + ry), 2, 1.5);
    }
    ctx.restore();
  }

  // 4. Specific biomes features
  if (tile.biomeKey === 'FOREST') {
    drawCiv2Forest(ctx, x, y, isDimmed, c, r);
  } else if (tile.biomeKey === 'HILLS') {
    drawCiv2Hills(ctx, x, y, isDimmed, c, r);
  } else if (tile.biomeKey === 'MOUNTAIN') {
    drawCiv2Mountains(ctx, x, y, isDimmed, c, r);
  } else if (tile.biomeKey === 'DESERT') {
    drawCiv2DesertDunes(ctx, x, y, isDimmed, c, r);
  }
}

/* ==========================================================================
   2.5D RETRO FEATURES (FORÊTS, COLLINES, MONTAGNES, DUNES, MINES, HUTS)
   ========================================================================== */

function drawCiv2Forest(ctx, x, y, isDimmed, c, r) {
  const treePositions = [
    { dx: -2, dy: -6, size: 7.5, type: 'oak' },
    { dx: 8, dy: -4, size: 6.5, type: 'pine' },
    { dx: -9, dy: -2, size: 6.0, type: 'oak' },
    { dx: 9, dy: 2, size: 7.0, type: 'oak' },
    { dx: -10, dy: 4, size: 6.5, type: 'pine' },
    { dx: -1, dy: 5, size: 8.0, type: 'oak' },
    { dx: 4, dy: 8, size: 6.0, type: 'pine' }
  ];

  ctx.save();
  for (const pos of treePositions) {
    const tx = Math.round(x + pos.dx);
    const ty = Math.round(y + pos.dy);
    const sz = pos.size;

    // Drop shadow
    ctx.fillStyle = 'rgba(8, 20, 8, 0.45)';
    ctx.beginPath();
    ctx.ellipse(tx + 1.5, ty + 3, sz * 0.9, sz * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = isDimmed ? '#26170a' : '#452a13';
    ctx.fillRect(tx - 1, ty - 1, 2, sz * 0.7);

    if (pos.type === 'pine') {
      const pineLevels = [
        { yOff: -sz * 0.3, w: sz * 0.8, h: sz * 0.4 },
        { yOff: -sz * 0.55, w: sz * 0.6, h: sz * 0.35 },
        { yOff: -sz * 0.8, w: sz * 0.4, h: sz * 0.3 }
      ];
      for (const lvl of pineLevels) {
        ctx.fillStyle = isDimmed ? '#102812' : '#1a481c';
        ctx.beginPath();
        ctx.moveTo(tx, ty + lvl.yOff - lvl.h);
        ctx.lineTo(tx + lvl.w, ty + lvl.yOff);
        ctx.lineTo(tx - lvl.w, ty + lvl.yOff);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isDimmed ? '#1a3d1c' : '#2f7a32';
        ctx.beginPath();
        ctx.moveTo(tx, ty + lvl.yOff - lvl.h);
        ctx.lineTo(tx, ty + lvl.yOff);
        ctx.lineTo(tx - lvl.w, ty + lvl.yOff);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = isDimmed ? '#112a0d' : '#1c4a16';
      ctx.beginPath();
      ctx.arc(tx, ty - sz * 0.5, sz * 0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDimmed ? '#1a3e14' : '#2e7523';
      ctx.beginPath();
      ctx.arc(tx - 1, ty - sz * 0.65, sz * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDimmed ? '#26541e' : '#4ba332';
      ctx.beginPath();
      ctx.arc(tx - 1.2, ty - sz * 0.78, sz * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCiv2Hills(ctx, x, y, isDimmed, c, r) {
  const hillMounds = [
    { hx: x - 10, hy: y + 2, w: 15, h: 9, rockLayers: 2 },
    { hx: x + 9, hy: y + 4, w: 13, h: 8, rockLayers: 2 },
    { hx: x - 1, hy: y - 5, w: 14, h: 8, rockLayers: 2 }
  ];

  ctx.save();
  for (const m of hillMounds) {
    ctx.fillStyle = 'rgba(25, 18, 5, 0.40)';
    ctx.beginPath();
    ctx.ellipse(m.hx + 1.5, m.hy + 3, m.w * 1.02, m.h * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isDimmed ? '#352512' : '#584020';
    ctx.beginPath();
    ctx.ellipse(m.hx, m.hy, m.w, m.h, 0, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = isDimmed ? '#544222' : '#a48444';
    ctx.beginPath();
    ctx.ellipse(m.hx, m.hy, m.w, m.h, 0, Math.PI, 0);
    ctx.fill();

    ctx.strokeStyle = isDimmed ? '#241a0b' : '#4a3416';
    ctx.lineWidth = 1.1;
    for (let l = 1; l <= m.rockLayers; l++) {
      const ly = m.hy - (m.h * 0.25 * l);
      const lw = m.w * (1 - l * 0.22);
      ctx.beginPath();
      ctx.ellipse(m.hx, ly, lw, m.h * 0.32, 0, Math.PI * 0.9, Math.PI * 0.1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCiv2Mountains(ctx, x, y, isDimmed, c, r) {
  const peaks = [
    { mx: x - 9, my: y + 7, bw: 16, h: 22, snowRatio: 0.52 },
    { mx: x + 10, my: y + 8, bw: 14, h: 19, snowRatio: 0.48 },
    { mx: x + 1, my: y - 2, bw: 18, h: 26, snowRatio: 0.58 }
  ];

  ctx.save();
  for (const p of peaks) {
    // East dark flank
    ctx.fillStyle = isDimmed ? '#242a32' : '#3f4752';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx + p.bw, p.my);
    ctx.lineTo(p.mx, p.my + 2);
    ctx.closePath();
    ctx.fill();

    // West lit flank
    ctx.fillStyle = isDimmed ? '#424c58' : '#768393';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx - p.bw, p.my);
    ctx.lineTo(p.mx, p.my + 2);
    ctx.closePath();
    ctx.fill();

    // Ridge arête
    ctx.strokeStyle = isDimmed ? '#161a20' : '#232932';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx + 0.5, p.my + 2);
    ctx.stroke();

    // Snow cap
    const snowH = p.h * p.snowRatio;
    ctx.fillStyle = isDimmed ? '#c2d0dc' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx - p.bw * 0.48, p.my - p.h + snowH);
    ctx.lineTo(p.mx - p.bw * 0.15, p.my - p.h + snowH * 0.75);
    ctx.lineTo(p.mx + p.bw * 0.15, p.my - p.h + snowH * 0.85);
    ctx.lineTo(p.mx + p.bw * 0.45, p.my - p.h + snowH * 0.98);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCiv2DesertDunes(ctx, x, y, isDimmed, c, r) {
  ctx.save();
  const dunes = [
    { dx: x - 6, dy: y + 2, w: 13, h: 4.5, rot: -0.12 },
    { dx: x + 7, dy: y - 4, w: 11, h: 4.0, rot: 0.15 }
  ];

  for (const d of dunes) {
    ctx.fillStyle = isDimmed ? '#523a16' : '#9c732b';
    ctx.beginPath();
    ctx.ellipse(d.dx + 1, d.dy + 1, d.w, d.h, d.rot, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = isDimmed ? '#76592a' : '#edd07a';
    ctx.beginPath();
    ctx.ellipse(d.dx, d.dy, d.w, d.h, d.rot, Math.PI, 0);
    ctx.fill();

    ctx.strokeStyle = isDimmed ? '#422f12' : '#846022';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(d.dx, d.dy, d.w, d.h, d.rot, Math.PI * 0.95, Math.PI * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCiv2MineShaft(ctx, x, y, isDimmed) {
  ctx.save();
  ctx.fillStyle = isDimmed ? '#332010' : '#5e3816';
  ctx.fillRect(x - 7, y + 1, 14, 10);

  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath();
  ctx.arc(x, y + 4, 5, Math.PI, 0);
  ctx.lineTo(x + 5, y + 11);
  ctx.lineTo(x - 5, y + 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8a5528';
  ctx.fillRect(x - 7, y + 1, 14, 2.5);
  ctx.fillRect(x - 7, y + 1, 2.5, 10);
  ctx.fillRect(x + 4.5, y + 1, 2.5, 10);
  ctx.restore();
}

function drawCiv2Resource(ctx, x, y, res, isDimmed) {
  ctx.save();
  const icon = res.icon || '🌾';
  const rx = x - 11;
  const ry = y - 7;
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(icon, rx + 1, ry + 1);
  ctx.fillText(icon, rx, ry);
  ctx.restore();
}

function drawCiv2GoodyHut(ctx, x, y, isDimmed) {
  ctx.save();
  const hx = x;
  const hy = y + 1;

  ctx.fillStyle = 'rgba(10, 10, 5, 0.42)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 6, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDimmed ? '#4a3318' : '#82592d';
  ctx.fillRect(hx - 7, hy - 2, 14, 8);

  ctx.fillStyle = '#140c06';
  ctx.fillRect(hx - 2, hy + 1, 4, 5);

  ctx.fillStyle = isDimmed ? '#6e5628' : '#d4aa48';
  ctx.beginPath();
  ctx.moveTo(hx, hy - 11);
  ctx.lineTo(hx + 9, hy - 1);
  ctx.lineTo(hx - 9, hy - 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isDimmed ? '#403012' : '#8a6a22';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx, hy - 11); ctx.lineTo(hx - 5, hy - 1);
  ctx.moveTo(hx, hy - 11); ctx.lineTo(hx, hy - 1);
  ctx.moveTo(hx, hy - 11); ctx.lineTo(hx + 5, hy - 1);
  ctx.stroke();

  if (!isDimmed) {
    ctx.fillStyle = 'rgba(230, 230, 230, 0.6)';
    ctx.beginPath();
    ctx.arc(hx + 1, hy - 14, 1.5, 0, Math.PI * 2);
    ctx.arc(hx + 2.5, hy - 17, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ==========================================================================
   2.5D ISOMETRIC CITY CITADEL ILLUSTRATIONS & LABELS
   ========================================================================== */

function drawCiv2CityBuilding(ctx, cx, cy, city, factionColor) {
  ctx.save();
  const isLarge = city.pop >= 4;

  if (isLarge) {
    ctx.fillStyle = '#c49058';
    ctx.fillRect(cx - 18, cy - 7, 36, 14);
    ctx.strokeStyle = '#6e4518';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 18, cy - 7, 36, 14);

    ctx.fillStyle = '#deb078';
    ctx.fillRect(cx - 12, cy - 16, 24, 10);
    ctx.strokeRect(cx - 12, cy - 16, 24, 10);

    ctx.fillStyle = '#eed098';
    ctx.fillRect(cx - 6, cy - 22, 12, 7);
    ctx.strokeRect(cx - 6, cy - 22, 12, 7);

    ctx.fillStyle = '#1c1208';
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 3.5, Math.PI, 0);
    ctx.lineTo(cx + 3.5, cy + 7);
    ctx.lineTo(cx - 3.5, cy + 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = factionColor;
    ctx.fillRect(cx - 1, cy - 28, 2, 7);
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy - 28);
    ctx.lineTo(cx + 8, cy - 25);
    ctx.lineTo(cx + 1, cy - 22);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#c89c6c';
    ctx.fillRect(cx - 13, cy - 7, 12, 13);
    ctx.strokeStyle = '#5a3b1a';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 13, cy - 7, 12, 13);

    ctx.fillStyle = '#dfb586';
    ctx.fillRect(cx + 1, cy - 12, 13, 18);
    ctx.strokeRect(cx + 1, cy - 12, 13, 18);

    ctx.fillStyle = '#dfb586';
    ctx.fillRect(cx + 1, cy - 15, 3.5, 3.5);
    ctx.fillRect(cx + 10.5, cy - 15, 3.5, 3.5);

    ctx.fillStyle = '#1c1208';
    ctx.fillRect(cx - 9, cy, 3.5, 6);
    ctx.fillRect(cx + 5, cy - 5, 3.5, 4);

    ctx.fillStyle = factionColor;
    ctx.fillRect(cx + 7, cy - 20, 2, 6);
    ctx.fillRect(cx + 9, cy - 20, 5, 3.5);
  }
  ctx.restore();
}

function drawCiv2CityLabel(ctx, cx, cy, city, factionColor) {
  ctx.save();
  const labelY = cy - 28;

  const popBoxWidth = 16;
  const popBoxHeight = 16;
  const popBoxX = cx - 36;
  const popBoxY = labelY - 8;

  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillRect(popBoxX + 1, popBoxY + 1, popBoxWidth, popBoxHeight);

  let popBoxColor = '#228b22';
  if (city.happiness && city.happiness.isDisorder) {
    popBoxColor = '#dc2626';
  } else if (city.happiness && city.happiness.isWeLoveKing) {
    popBoxColor = '#3b82f6';
  }

  ctx.fillStyle = popBoxColor;
  ctx.fillRect(popBoxX, popBoxY, popBoxWidth, popBoxHeight);

  ctx.strokeStyle = city.happiness && city.happiness.isDisorder ? '#fca5a5' : '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(popBoxX, popBoxY, popBoxWidth, popBoxHeight);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(city.pop, popBoxX + popBoxWidth / 2, popBoxY + popBoxHeight / 2);

  const nameX = cx + 2;
  const nameY = labelY;

  ctx.font = 'bold 14px "Cinzel", "Georgia", "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3.5;
  ctx.strokeText(city.name, nameX, nameY);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(city.name, nameX, nameY);

  ctx.restore();
}

function drawHeraldicShield(ctx, sx, sy, fillColor) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.beginPath();
  ctx.moveTo(sx - 11 + 2, sy - 13 + 2);
  ctx.lineTo(sx + 11 + 2, sy - 13 + 2);
  ctx.lineTo(sx + 11 + 2, sy + 3 + 2);
  ctx.quadraticCurveTo(sx + 11 + 2, sy + 15 + 2, sx + 2, sy + 18 + 2);
  ctx.quadraticCurveTo(sx - 11 + 2, sy + 15 + 2, sx - 11 + 2, sy + 3 + 2);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(sx - 11, sy - 13);
  ctx.lineTo(sx + 11, sy - 13);
  ctx.lineTo(sx + 11, sy + 3);
  ctx.quadraticCurveTo(sx + 11, sy + 15, sx, sy + 18);
  ctx.quadraticCurveTo(sx - 11, sy + 15, sx - 11, sy + 3);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fillRect(sx - 10, sy - 12, 20, 5);

  ctx.strokeStyle = '#f1c40f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

/* ==========================================================================
   MINI-MAP RADAR
   ========================================================================== */

function renderMiniMap(miniCanvas, state, camera, mainCanvasWidth, mainCanvasHeight) {
  if (!miniCanvas || !state || !state.grid || !state.grid.length) return;
  const mctx = miniCanvas.getContext('2d');
  const rows = state.grid.length;
  const cols = state.grid[0].length;

  const w = miniCanvas.width;
  const h = miniCanvas.height;
  mctx.clearRect(0, 0, w, h);

  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = state.grid[r][c];
      const fog = state.fogMap ? state.fogMap[r][c] : 2;

      if (fog === 0) {
        mctx.fillStyle = '#060a0f';
      } else {
        let col = '#3d8e28';
        if (tile.biomeKey === 'OCEAN') col = '#2d44b5';
        else if (tile.biomeKey === 'COAST') col = '#3b5ed0';
        else if (tile.biomeKey === 'PLAINS') col = '#ad8534';
        else if (tile.biomeKey === 'FOREST') col = '#1e4e16';
        else if (tile.biomeKey === 'HILLS') col = '#8a6e38';
        else if (tile.biomeKey === 'MOUNTAIN') col = '#ffffff';
        else if (tile.biomeKey === 'DESERT') col = '#d4ad5e';

        if (fog === 1) col = shadeColor(col, -40);
        mctx.fillStyle = col;
      }
      mctx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5);
    }
  }

  for (const city of state.cities) {
    const fog = state.fogMap ? state.fogMap[city.row][city.col] : 2;
    if (fog === 0) continue;
    mctx.fillStyle = getFactionColor(city.factionId, state);
    mctx.fillRect(city.col * cellW - 1, city.row * cellH - 1, cellW + 2, cellH + 2);
  }

  for (const unit of state.units) {
    const fog = state.fogMap ? state.fogMap[unit.row][unit.col] : 2;
    if (fog !== 2 && unit.factionId !== 'player') continue;
    mctx.fillStyle = getFactionColor(unit.factionId, state);
    mctx.beginPath();
    mctx.arc(unit.col * cellW + cellW / 2, unit.row * cellH + cellH / 2, 2.5, 0, Math.PI * 2);
    mctx.fill();
  }
}
