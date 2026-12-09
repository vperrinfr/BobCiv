/**
 * Civilization II Authentic Canvas Renderer
 * Faithfully recreating the retro 16-bit Civ II aesthetic:
 * Painterly terrain textures, organic coastlines, dense forests, 3D snowy mountains,
 * Ziggurat & Clay-brick cities with [Pop] green boxes, irrigation canal grids, and dirt roads.
 */

const HEX_RADIUS = 42;
const HEX_WIDTH = Math.sqrt(3) * HEX_RADIUS;
const HEX_HEIGHT = 2 * HEX_RADIUS;

function hexToPixel(col, row) {
  const x = col * HEX_WIDTH + (row % 2 ? HEX_WIDTH / 2 : 0);
  const y = row * (HEX_HEIGHT * 0.75);
  return { x, y };
}

function pixelToHex(px, py, cols = 16, rows = 14) {
  let closestCol = 0, closestRow = 0, minDist = Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const { x, y } = hexToPixel(c, r);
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

function drawHexagon(ctx, x, y, radius, fillColor, strokeColor, strokeWidth = 1) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + (Math.PI / 6);
    const hx = x + radius * Math.cos(angle);
    const hy = y + radius * Math.sin(angle);
    if (i === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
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

/* ==========================================================================
   MAIN WORLD RENDERER
   ========================================================================== */

function renderWorld(ctx, state, camera, selectedTile, selectedUnit, reachableTiles, attackableTargets) {
  const { grid, fogMap, cities, units } = state;
  if (!grid || !grid.length) return;

  const rows = grid.length;
  const cols = grid[0].length;

  ctx.save();
  ctx.translate(camera.x, camera.y);

  // 1. Draw Hexagonal Grid with Civ II Organic Textures
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = grid[r][c];
      const fog = fogMap ? fogMap[r][c] : 2;
      const { x, y } = hexToPixel(c, r);

      // Deep unexplored pitch black
      if (fog === 0) {
        drawHexagon(ctx, x, y, HEX_RADIUS, '#000000', '#000000', 1);
        continue;
      }

      // Base terrain painterly fill
      drawCiv2TileBase(ctx, x, y, tile, c, r, fog, grid, cols, rows);

      // Connected Roads (Winding dirt tracks - reddish-brown with organic junctions)
      if (tile.hasRoad && fog > 0) {
        ctx.save();
        ctx.strokeStyle = '#8a4c28';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const neighborCoords = getHexNeighborsCoords(c, r, cols, rows);
        for (const nc of neighborCoords) {
          const nTile = grid[nc.row][nc.col];
          const nFog = fogMap ? fogMap[nc.row][nc.col] : 2;
          if (nTile && (nTile.hasRoad || nTile.cityId) && nFog > 0) {
            const nPos = hexToPixel(nc.col, nc.row);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo((x + nPos.x) / 2, (y + nPos.y) / 2);
            ctx.stroke();

            // Inner lighter track
            ctx.strokeStyle = '#b06a3e';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo((x + nPos.x) / 2, (y + nPos.y) / 2);
            ctx.stroke();
            ctx.strokeStyle = '#8a4c28';
            ctx.lineWidth = 3.5;
          }
        }

        // Center junction node
        ctx.fillStyle = '#8a4c28';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Irrigation (Authentic Civ II blue canal mesh across the tile)
      if (tile.hasIrrigation && fog > 0) {
        ctx.save();
        ctx.strokeStyle = '#3498db';
        ctx.lineWidth = 1.2;
        // Diagonal criss-cross canals
        ctx.beginPath();
        ctx.moveTo(x - 18, y - 10); ctx.lineTo(x + 18, y + 10);
        ctx.moveTo(x - 18, y + 10); ctx.lineTo(x + 18, y - 10);
        ctx.moveTo(x - 10, y - 18); ctx.lineTo(x + 10, y + 18);
        ctx.moveTo(x - 10, y + 18); ctx.lineTo(x + 10, y - 18);
        ctx.stroke();

        // Lush green crop squares
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x - 8, y - 4, 4, 4);
        ctx.fillRect(x + 4, y + 2, 4, 4);
        ctx.fillRect(x - 3, y + 8, 4, 3);
        ctx.fillRect(x + 5, y - 9, 3, 4);
        ctx.restore();
      }

      // Mine (Scaffolding & mine entrance in hills)
      if (tile.hasMine && fog > 0) {
        drawCiv2MineShaft(ctx, x, y, fog === 1);
      }

      // Territory border (Dotted heraldic boundary)
      if (tile.owner && fog > 0) {
        const factionColor = getFactionColor(tile.owner, state);
        ctx.save();
        ctx.setLineDash([4, 3]);
        drawHexagon(ctx, x, y, HEX_RADIUS - 3, null, factionColor, 2);
        ctx.restore();
      }

      // Goody Huts / Tribal Villages (Civ II ancient ruins & huts)
      if (tile.hasHut && fog > 0) {
        drawCiv2GoodyHut(ctx, x, y, fog === 1);
      }

      // Special Resources (Whale, Bison, Wheat, Fish)
      if (tile.resource && fog > 0) {
        drawCiv2Resource(ctx, x, y, tile.resource, fog === 1);
      }

      // Movement highlights
      if (reachableTiles && reachableTiles.some(t => t.col === c && t.row === r)) {
        drawHexagon(ctx, x, y, HEX_RADIUS - 2, 'rgba(46, 204, 113, 0.35)', '#2ecc71', 2.5);
      }
      if (attackableTargets && attackableTargets.some(t => t.col === c && t.row === r)) {
        drawHexagon(ctx, x, y, HEX_RADIUS - 2, 'rgba(231, 76, 60, 0.45)', '#e74c3c', 2.5);
      }

      // Selection ring
      if (selectedTile && selectedTile.col === c && selectedTile.row === r) {
        drawHexagon(ctx, x, y, HEX_RADIUS - 2, null, '#f1c40f', 3);
      }
    }
  }

  // 2. Draw Cities (Historical Civilization II illustration style)
  for (const city of cities) {
    const fog = fogMap ? fogMap[city.row][city.col] : 2;
    if (fog === 0) continue;

    const { x, y } = hexToPixel(city.col, city.row);
    const factionColor = getFactionColor(city.factionId, state);

    // City Building illustration (Ziggurat / Clay-brick citadel)
    drawCiv2CityBuilding(ctx, x, y, city, factionColor);

    // City Name & Pop Label (Authentic Civ II style)
    drawCiv2CityLabel(ctx, x, y, city, factionColor);
  }

  // 3. Draw Units with Authentic Heraldic Shields
  for (const unit of units) {
    const fog = fogMap ? fogMap[unit.row][unit.col] : 2;
    if (fog !== 2 && unit.factionId !== 'player') continue;

    const { x, y } = hexToPixel(unit.col, unit.row);
    const factionColor = getFactionColor(unit.factionId, state);

    // Selection aura
    if (selectedUnit && selectedUnit.id === unit.id) {
      ctx.beginPath();
      ctx.arc(x, y + 6, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(243, 156, 18, 0.45)';
      ctx.fill();
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Heraldic Shield with Civ II unit icon
    drawHeraldicShield(ctx, x, y + 4, factionColor);

    // Unit icon
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(unit.symbol, x, y + 5);

    // Movement status dot
    if (unit.factionId === 'player') {
      ctx.beginPath();
      ctx.arc(x + 11, y - 6, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = unit.moves > 0 ? '#2ecc71' : '#7f8c8d';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Health bar
    if (unit.hp < unit.maxHp) {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x - 14, y + 21, 28, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x - 14, y + 21, (unit.hp / unit.maxHp) * 28, 4);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(x - 14, y + 21, 28, 4);
    }
  }

  ctx.restore();
}

/* ==========================================================================
   TERRAIN PAINTERLY ENGINE (CIVILIZATION II STYLE)
   ========================================================================== */

function drawCiv2TileBase(ctx, x, y, tile, c, r, fog, grid, cols, rows) {
  const isDimmed = fog === 1;

  // 16-Bit Retro Color Palette with authentic Civilization II hues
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

  // Draw Base Hexagon with crisp border
  drawHexagon(ctx, x, y, HEX_RADIUS, baseColor, isDimmed ? '#0c1218' : '#1a2a1c', 1);

  // =========================================================================
  // 1. DÉGRADÉS DE CÔTES MARITIMES & VAGUES (OCEAN & COAST)
  // =========================================================================
  if (tile.biomeKey === 'OCEAN' || tile.biomeKey === 'COAST') {
    ctx.save();
    
    // Shimmering oceanic depth gradient
    const seaGrad = ctx.createRadialGradient(x, y, 4, x, y, HEX_RADIUS);
    if (tile.biomeKey === 'COAST') {
      seaGrad.addColorStop(0, isDimmed ? '#1a3d6e' : '#327ac9');
      seaGrad.addColorStop(1, isDimmed ? '#122c54' : '#1e549e');
    } else {
      seaGrad.addColorStop(0, isDimmed ? '#0e1f4d' : '#1a3688');
      seaGrad.addColorStop(1, isDimmed ? '#081333' : '#10225e');
    }
    ctx.fillStyle = seaGrad;
    drawHexagon(ctx, x, y, HEX_RADIUS - 1, seaGrad, null);

    // 16-bit rhythmic seafoam waves and turquoise crests
    const waveOff = tileNoise(c, r);
    ctx.strokeStyle = isDimmed ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.4;

    // Wave 1
    ctx.beginPath();
    ctx.arc(x - 12 + waveOff * 8, y - 8, 8, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Wave 2
    ctx.beginPath();
    ctx.arc(x + 4 - waveOff * 6, y + 6, 9, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Secondary turquoise wavelet
    ctx.strokeStyle = isDimmed ? 'rgba(100,200,255,0.06)' : 'rgba(120,225,255,0.25)';
    ctx.beginPath();
    ctx.arc(x - 2 + waveOff * 4, y + 14, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Darker swell shadow under crest
    ctx.strokeStyle = isDimmed ? 'rgba(0,0,0,0.2)' : 'rgba(10, 20, 60, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x - 12 + waveOff * 8, y - 6, 8, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 4 - waveOff * 6, y + 8, 9, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
    return;
  }

  // =========================================================================
  // 2. FRANGES CÔTIÈRES & PLAGES DORÉES (COASTAL BEACHES)
  // =========================================================================
  const neighbors = getHexNeighborsCoords(c, r, cols, rows);
  const touchesWater = neighbors.some(n => {
    const nt = grid[n.row][n.col];
    return nt && (nt.biomeKey === 'OCEAN' || nt.biomeKey === 'COAST');
  });

  if (touchesWater) {
    ctx.save();
    // Soft sand beach contour blending into water
    const beachColor = isDimmed ? '#624f2a' : '#d8bf74';
    ctx.strokeStyle = beachColor;
    ctx.lineWidth = 3.5;
    drawHexagon(ctx, x, y, HEX_RADIUS - 1.5, null, beachColor, 3.5);

    // Inner subtle sand stipple
    ctx.strokeStyle = isDimmed ? '#4c3d1f' : '#edd893';
    ctx.lineWidth = 1.2;
    drawHexagon(ctx, x, y, HEX_RADIUS - 3.5, null, isDimmed ? '#4c3d1f' : '#edd893', 1.2);
    ctx.restore();
  }

  // =========================================================================
  // 3. TEXTURES NATURELLES DE TERRAIN (PLAINS / GRASSLAND)
  // =========================================================================
  if (tile.biomeKey === 'GRASSLAND' || tile.biomeKey === 'PLAINS') {
    ctx.save();
    const stippleColor = tile.biomeKey === 'GRASSLAND'
      ? (isDimmed ? 'rgba(25, 55, 18, 0.5)' : 'rgba(85, 195, 50, 0.4)')
      : (isDimmed ? 'rgba(65, 48, 18, 0.5)' : 'rgba(235, 195, 85, 0.4)');
    ctx.fillStyle = stippleColor;

    for (let i = 0; i < 8; i++) {
      const rx = (tileNoise(c, r, i * 7.1) - 0.5) * (HEX_RADIUS * 1.3);
      const ry = (tileNoise(c, r, i * 13.7) - 0.5) * (HEX_RADIUS * 1.2);
      ctx.fillRect(Math.round(x + rx), Math.round(y + ry), 2, 2);
    }

    // Small grass blades / wildflowers
    if (tile.biomeKey === 'GRASSLAND' && !isDimmed) {
      ctx.fillStyle = '#78db42';
      const gx = x + (tileNoise(c, r, 99) - 0.5) * 20;
      const gy = y + (tileNoise(c, r, 101) - 0.5) * 16;
      ctx.fillRect(gx, gy, 1, 3);
      ctx.fillRect(gx + 2, gy - 1, 1, 4);
    }
    ctx.restore();
  }

  // =========================================================================
  // 4. BIOMES SPÉCIALISÉS (FORÊTS, COLLINES, MONTAGNES, DÉSERTS)
  // =========================================================================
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
   FEATURE DRAWING (FORÊTS ÉTAGÉES, COLLINES OMBRÉES, MONTAGNES 3D, DUNES)
   ========================================================================== */

/**
 * 🌲 FORÊTS ÉTAGÉES 16-BIT (CIVILIZATION II RETRO CANOPIES)
 * Étagées avec profondeur Y, troncs détaillés, ombre portée et 3 couches de canopée.
 */
function drawCiv2Forest(ctx, x, y, isDimmed, c, r) {
  // Ordered from North/back to South/front for proper depth occlusion
  const treePositions = [
    { dx: -3, dy: -10, size: 8.5, type: 'oak' },
    { dx: 9, dy: -7, size: 7.5, type: 'pine' },
    { dx: -11, dy: -4, size: 7.0, type: 'oak' },
    { dx: 11, dy: 3, size: 8.0, type: 'oak' },
    { dx: -12, dy: 6, size: 7.5, type: 'pine' },
    { dx: -1, dy: 6, size: 9.0, type: 'oak' },
    { dx: 4, dy: 12, size: 7.0, type: 'pine' }
  ];

  ctx.save();

  for (const pos of treePositions) {
    const tx = Math.round(x + pos.dx);
    const ty = Math.round(y + pos.dy);
    const sz = pos.size;

    // 1. Drop shadow beneath tree
    ctx.fillStyle = 'rgba(8, 20, 8, 0.48)';
    ctx.beginPath();
    ctx.ellipse(tx + 2, ty + 4, sz * 0.95, sz * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Trunk
    ctx.fillStyle = isDimmed ? '#26170a' : '#452a13';
    ctx.fillRect(tx - 1.5, ty - 2, 3, sz * 0.85);

    if (pos.type === 'pine') {
      // Conifer / Sapin étagé en pointe 16-bit
      const pineLevels = [
        { yOff: -sz * 0.4, w: sz * 0.9, h: sz * 0.5 },
        { yOff: -sz * 0.7, w: sz * 0.7, h: sz * 0.45 },
        { yOff: -sz * 1.0, w: sz * 0.45, h: sz * 0.4 }
      ];
      for (const lvl of pineLevels) {
        // Base dark foliage
        ctx.fillStyle = isDimmed ? '#102812' : '#1a481c';
        ctx.beginPath();
        ctx.moveTo(tx, ty + lvl.yOff - lvl.h);
        ctx.lineTo(tx + lvl.w, ty + lvl.yOff);
        ctx.lineTo(tx - lvl.w, ty + lvl.yOff);
        ctx.closePath();
        ctx.fill();

        // Highlight sunlit side (left flank)
        ctx.fillStyle = isDimmed ? '#1a3d1c' : '#2f7a32';
        ctx.beginPath();
        ctx.moveTo(tx, ty + lvl.yOff - lvl.h);
        ctx.lineTo(tx, ty + lvl.yOff);
        ctx.lineTo(tx - lvl.w, ty + lvl.yOff);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Feuillu / Chêne classique étagé en dôme
      // Layer 1: Dark shadowed underside base
      ctx.fillStyle = isDimmed ? '#112a0d' : '#1c4a16';
      ctx.beginPath();
      ctx.arc(tx, ty - sz * 0.6, sz * 0.9, 0, Math.PI * 2);
      ctx.fill();

      // Layer 2: Midtone body foliage
      ctx.fillStyle = isDimmed ? '#1a3e14' : '#2e7523';
      ctx.beginPath();
      ctx.arc(tx - 1, ty - sz * 0.75, sz * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Layer 3: Sunlit crown highlight
      ctx.fillStyle = isDimmed ? '#26541e' : '#4ba332';
      ctx.beginPath();
      ctx.arc(tx - 1.5, ty - sz * 0.9, sz * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Layer 4: Apex sunbeam pixel glint
      ctx.fillStyle = isDimmed ? '#336e29' : '#72ce48';
      ctx.beginPath();
      ctx.arc(tx - 1, ty - sz * 1.0, sz * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * ⛰️ COLLINES ROCHEUSES OMBRÉES (CIVILIZATION II SHADED RELIEF)
 * Reliefs rocheux étagés avec face ouest ensoleillée et versant est ombré.
 */
function drawCiv2Hills(ctx, x, y, isDimmed, c, r) {
  const hillMounds = [
    { hx: x - 11, hy: y + 3, w: 17, h: 12, rockLayers: 3 },
    { hx: x + 10, hy: y + 7, w: 15, h: 11, rockLayers: 2 },
    { hx: x - 1, hy: y - 8, w: 16, h: 11, rockLayers: 3 }
  ];

  ctx.save();

  for (const m of hillMounds) {
    // 1. Base shadow
    ctx.fillStyle = 'rgba(25, 18, 5, 0.45)';
    ctx.beginPath();
    ctx.ellipse(m.hx + 2, m.hy + 4, m.w * 1.05, m.h * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Shaded East slope (Terre sombre)
    ctx.fillStyle = isDimmed ? '#352512' : '#584020';
    ctx.beginPath();
    ctx.ellipse(m.hx, m.hy, m.w, m.h, 0, 0, Math.PI);
    ctx.fill();

    // 3. Sunlit West/North slope (Ocre ensoleillé)
    ctx.fillStyle = isDimmed ? '#544222' : '#a48444';
    ctx.beginPath();
    ctx.ellipse(m.hx, m.hy, m.w, m.h, 0, Math.PI, 0);
    ctx.fill();

    // 4. Staging rock striations (Stries rocheuses 16-bit)
    ctx.strokeStyle = isDimmed ? '#241a0b' : '#4a3416';
    ctx.lineWidth = 1.3;
    for (let l = 1; l <= m.rockLayers; l++) {
      const ly = m.hy - (m.h * 0.25 * l);
      const lw = m.w * (1 - l * 0.22);
      ctx.beginPath();
      ctx.ellipse(m.hx, ly, lw, m.h * 0.35, 0, Math.PI * 0.9, Math.PI * 0.1);
      ctx.stroke();
    }

    // 5. Verdant grassy crest rim
    ctx.fillStyle = isDimmed ? '#344c18' : '#5a8e2e';
    ctx.beginPath();
    ctx.arc(m.hx - 3, m.hy - m.h * 0.45, 3.5, 0, Math.PI * 2);
    ctx.arc(m.hx + 2, m.hy - m.h * 0.4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 🏔️ MONTAGNES ENNEIGÉES 3D (ALPINE GLACIAL PEAKS)
 * Pics rocheux pyramidaux avec versants ouest ensoleillés, failles et calotte glaciaire blanche.
 */
function drawCiv2Mountains(ctx, x, y, isDimmed, c, r) {
  const peaks = [
    { mx: x - 10, my: y + 11, bw: 19, h: 28, snowRatio: 0.52 },
    { mx: x + 11, my: y + 13, bw: 17, h: 24, snowRatio: 0.48 },
    { mx: x + 1, my: y - 2, bw: 21, h: 32, snowRatio: 0.58 }
  ];

  ctx.save();

  for (const p of peaks) {
    // 1. Shaded East flank (Gris ardoise sombre)
    ctx.fillStyle = isDimmed ? '#242a32' : '#3f4752';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx + p.bw, p.my);
    ctx.lineTo(p.mx, p.my + 3);
    ctx.closePath();
    ctx.fill();

    // 2. Sunlit West flank (Granite illuminé)
    ctx.fillStyle = isDimmed ? '#424c58' : '#768393';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx - p.bw, p.my);
    ctx.lineTo(p.mx, p.my + 3);
    ctx.closePath();
    ctx.fill();

    // 3. Central rock arête / crête centrale
    ctx.strokeStyle = isDimmed ? '#161a20' : '#232932';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx + 0.5, p.my + 3);
    ctx.stroke();

    // 4. Glacial Blue Under-Ice
    const snowH = p.h * p.snowRatio;
    ctx.fillStyle = isDimmed ? '#7a8e9e' : '#9dc0dc';
    ctx.beginPath();
    ctx.moveTo(p.mx, p.my - p.h);
    ctx.lineTo(p.mx + p.bw * 0.48, p.my - p.h + snowH * 1.05);
    ctx.lineTo(p.mx, p.my - p.h + snowH * 0.95);
    ctx.closePath();
    ctx.fill();

    // 5. Pure Alpine White Snow Cap (Calotte glaciaire étincelante)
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

/**
 * 🏜️ DUNES DÉSERTIQUES EN CRÊTES (ROLLING DESERT DUNES)
 * Dunes en croissant avec dégradé d'ocre chaud, ombres de crête et ondulations.
 */
function drawCiv2DesertDunes(ctx, x, y, isDimmed, c, r) {
  ctx.save();

  const dunes = [
    { dx: x - 7, dy: y + 4, w: 15, h: 5.5, rot: -0.15 },
    { dx: x + 8, dy: y - 5, w: 13, h: 4.8, rot: 0.18 },
    { dx: x - 4, dy: y - 10, w: 11, h: 4.2, rot: -0.08 }
  ];

  for (const d of dunes) {
    // Shaded dune trough (Ombre chaude)
    ctx.fillStyle = isDimmed ? '#523a16' : '#9c732b';
    ctx.beginPath();
    ctx.ellipse(d.dx + 1, d.dy + 1.5, d.w, d.h, d.rot, 0, Math.PI);
    ctx.fill();

    // Sunlit dune crest (Sable doré)
    ctx.fillStyle = isDimmed ? '#76592a' : '#edd07a';
    ctx.beginPath();
    ctx.ellipse(d.dx, d.dy, d.w, d.h, d.rot, Math.PI, 0);
    ctx.fill();

    // Sharp windward ridge line
    ctx.strokeStyle = isDimmed ? '#422f12' : '#846022';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(d.dx, d.dy, d.w, d.h, d.rot, Math.PI * 0.95, Math.PI * 0.05);
    ctx.stroke();
  }

  // Desert sand ripple striations
  ctx.strokeStyle = isDimmed ? 'rgba(90, 60, 20, 0.35)' : 'rgba(215, 175, 80, 0.45)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 12); ctx.lineTo(x - 4, y + 10);
  ctx.moveTo(x + 2, y + 14); ctx.lineTo(x + 12, y + 12);
  ctx.stroke();

  ctx.restore();
}

function drawCiv2MineShaft(ctx, x, y, isDimmed) {
  ctx.save();
  // Timber frame
  ctx.fillStyle = isDimmed ? '#332010' : '#5e3816';
  ctx.fillRect(x - 8, y + 2, 16, 12);

  // Dark cavern entrance
  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath();
  ctx.arc(x, y + 6, 6, Math.PI, 0);
  ctx.lineTo(x + 6, y + 14);
  ctx.lineTo(x - 6, y + 14);
  ctx.closePath();
  ctx.fill();

  // Wooden crossbeam
  ctx.fillStyle = '#8a5528';
  ctx.fillRect(x - 8, y + 2, 16, 3);
  ctx.fillRect(x - 8, y + 2, 3, 12);
  ctx.fillRect(x + 5, y + 2, 3, 12);

  // Golden ore cart / rubble
  ctx.fillStyle = '#f1c40f';
  ctx.beginPath();
  ctx.arc(x + 9, y + 12, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 12, y + 13, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCiv2Resource(ctx, x, y, res, isDimmed) {
  ctx.save();
  const icon = res.icon || '🌾';
  const rx = x - 12;
  const ry = y - 10;

  // Render resource with vintage drop shadow
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(icon, rx + 1, ry + 1);
  ctx.fillText(icon, rx, ry);
  ctx.restore();
}

function drawCiv2GoodyHut(ctx, x, y, isDimmed) {
  ctx.save();
  const hx = x;
  const hy = y + 2;

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 10, 5, 0.45)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 8, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mud walls
  ctx.fillStyle = isDimmed ? '#4a3318' : '#82592d';
  ctx.fillRect(hx - 8, hy - 2, 16, 10);

  // Doorway
  ctx.fillStyle = '#140c06';
  ctx.fillRect(hx - 2.5, hy + 1, 5, 7);

  // Conical thatched roof
  ctx.fillStyle = isDimmed ? '#6e5628' : '#d4aa48';
  ctx.beginPath();
  ctx.moveTo(hx, hy - 14);
  ctx.lineTo(hx + 11, hy - 1);
  ctx.lineTo(hx - 11, hy - 1);
  ctx.closePath();
  ctx.fill();

  // Roof thatch lines
  ctx.strokeStyle = isDimmed ? '#403012' : '#8a6a22';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(hx, hy - 14); ctx.lineTo(hx - 6, hy - 1);
  ctx.moveTo(hx, hy - 14); ctx.lineTo(hx, hy - 1);
  ctx.moveTo(hx, hy - 14); ctx.lineTo(hx + 6, hy - 1);
  ctx.stroke();

  // Small tribal smoke puff
  if (!isDimmed) {
    ctx.fillStyle = 'rgba(230, 230, 230, 0.6)';
    ctx.beginPath();
    ctx.arc(hx + 1, hy - 17, 1.8, 0, Math.PI * 2);
    ctx.arc(hx + 3, hy - 21, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/* ==========================================================================
   AUTHENTIC CIV II CITY ILLUSTRATIONS & LABELS
   ========================================================================== */

function drawCiv2CityBuilding(ctx, cx, cy, city, factionColor) {
  ctx.save();
  const isLarge = city.pop >= 4;

  if (isLarge) {
    // Large Metropolis / Babylon Ziggurat Palace
    // Base tier
    ctx.fillStyle = '#c49058';
    ctx.fillRect(cx - 20, cy - 8, 40, 16);
    ctx.strokeStyle = '#6e4518';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 20, cy - 8, 40, 16);

    // Second stepped tier
    ctx.fillStyle = '#deb078';
    ctx.fillRect(cx - 14, cy - 18, 28, 11);
    ctx.strokeRect(cx - 14, cy - 18, 28, 11);

    // Top shrine
    ctx.fillStyle = '#eed098';
    ctx.fillRect(cx - 7, cy - 25, 14, 8);
    ctx.strokeRect(cx - 7, cy - 25, 14, 8);

    // Arched Gate
    ctx.fillStyle = '#1c1208';
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 4, Math.PI, 0);
    ctx.lineTo(cx + 4, cy + 8);
    ctx.lineTo(cx - 4, cy + 8);
    ctx.closePath();
    ctx.fill();

    // Faction Banner on top
    ctx.fillStyle = factionColor;
    ctx.fillRect(cx - 1, cy - 32, 2, 8);
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy - 32);
    ctx.lineTo(cx + 9, cy - 28);
    ctx.lineTo(cx + 1, cy - 24);
    ctx.closePath();
    ctx.fill();

  } else {
    // Clay-brick town houses (Nineveh / Ur style)
    // Left house
    ctx.fillStyle = '#c89c6c';
    ctx.fillRect(cx - 15, cy - 8, 14, 15);
    ctx.strokeStyle = '#5a3b1a';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 15, cy - 8, 14, 15);

    // Right house with crenellated watchtower
    ctx.fillStyle = '#dfb586';
    ctx.fillRect(cx + 1, cy - 14, 15, 21);
    ctx.strokeRect(cx + 1, cy - 14, 15, 21);

    // Tower battlements
    ctx.fillStyle = '#dfb586';
    ctx.fillRect(cx + 1, cy - 17, 4, 4);
    ctx.fillRect(cx + 12, cy - 17, 4, 4);

    // Windows & Door
    ctx.fillStyle = '#1c1208';
    ctx.fillRect(cx - 10, cy, 4, 7);
    ctx.fillRect(cx + 6, cy - 6, 4, 5);

    // Small faction flag
    ctx.fillStyle = factionColor;
    ctx.fillRect(cx + 8, cy - 23, 2, 7);
    ctx.fillRect(cx + 10, cy - 23, 6, 4);
  }

  ctx.restore();
}

function drawCiv2CityLabel(ctx, cx, cy, city, factionColor) {
  ctx.save();
  const labelY = cy - 32;

  // 1. Authentic Civ II Green Population Box [ 7 ]
  const popBoxWidth = 16;
  const popBoxHeight = 16;
  const popBoxX = cx - 38;
  const popBoxY = labelY - 8;

  // Pop box drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillRect(popBoxX + 1, popBoxY + 1, popBoxWidth, popBoxHeight);

  // Pop box color based on city happiness
  let popBoxColor = '#228b22'; // Happy green
  if (city.happiness && city.happiness.isDisorder) {
    popBoxColor = '#dc2626'; // Red revolt
  } else if (city.happiness && city.happiness.isWeLoveKing) {
    popBoxColor = '#3b82f6'; // King blue
  }

  ctx.fillStyle = popBoxColor;
  ctx.fillRect(popBoxX, popBoxY, popBoxWidth, popBoxHeight);

  // Pop box border
  ctx.strokeStyle = city.happiness && city.happiness.isDisorder ? '#fca5a5' : '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(popBoxX, popBoxY, popBoxWidth, popBoxHeight);

  // Pop number
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(city.pop, popBoxX + popBoxWidth / 2, popBoxY + popBoxHeight / 2);

  // 2. City Name in Antique Serif Font with Thick Drop Shadow
  const nameX = cx + 2;
  const nameY = labelY;

  ctx.font = 'bold 14px "Cinzel", "Georgia", "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp black outline & shadow for 100% legibility on any terrain
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 3.5;
  ctx.strokeText(city.name, nameX, nameY);

  // Glowing white/gold text
  ctx.fillStyle = '#ffffff';
  ctx.fillText(city.name, nameX, nameY);

  ctx.restore();
}

function drawHeraldicShield(ctx, sx, sy, fillColor) {
  ctx.save();
  // Shield Drop Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.beginPath();
  ctx.moveTo(sx - 12 + 2, sy - 14 + 2);
  ctx.lineTo(sx + 12 + 2, sy - 14 + 2);
  ctx.lineTo(sx + 12 + 2, sy + 3 + 2);
  ctx.quadraticCurveTo(sx + 12 + 2, sy + 16 + 2, sx + 2, sy + 19 + 2);
  ctx.quadraticCurveTo(sx - 12 + 2, sy + 16 + 2, sx - 12 + 2, sy + 3 + 2);
  ctx.closePath();
  ctx.fill();

  // Shield Body
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy - 14);
  ctx.lineTo(sx + 12, sy - 14);
  ctx.lineTo(sx + 12, sy + 3);
  ctx.quadraticCurveTo(sx + 12, sy + 16, sx, sy + 19);
  ctx.quadraticCurveTo(sx - 12, sy + 16, sx - 12, sy + 3);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();

  // Heraldic top striped banner
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fillRect(sx - 11, sy - 13, 22, 6);

  // Gold Trim Border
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

  // 1. Draw terrain tiles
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

  // 2. Draw cities
  for (const city of state.cities) {
    const fog = state.fogMap ? state.fogMap[city.row][city.col] : 2;
    if (fog === 0) continue;
    mctx.fillStyle = getFactionColor(city.factionId, state);
    mctx.fillRect(city.col * cellW - 1, city.row * cellH - 1, cellW + 2, cellH + 2);
  }

  // 3. Draw units
  for (const unit of state.units) {
    const fog = state.fogMap ? state.fogMap[unit.row][unit.col] : 2;
    if (fog !== 2 && unit.factionId !== 'player') continue;
    mctx.fillStyle = getFactionColor(unit.factionId, state);
    mctx.fillRect(unit.col * cellW, unit.row * cellH, cellW, cellH);
  }

  // 4. Viewport rectangle
  mctx.strokeStyle = '#f1c40f';
  mctx.lineWidth = 1.5;
  const viewX = (-camera.x / (cols * HEX_WIDTH)) * w;
  const viewY = (-camera.y / (rows * HEX_HEIGHT * 0.75)) * h;
  const viewW = (mainCanvasWidth / (cols * HEX_WIDTH)) * w;
  const viewH = (mainCanvasHeight / (rows * HEX_HEIGHT * 0.75)) * h;
  mctx.strokeRect(Math.max(0, viewX), Math.max(0, viewY), Math.min(w, viewW), Math.min(h, viewH));
}
