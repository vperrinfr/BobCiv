/**
 * Civilization II - Node.js HTTP Server & REST API
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { GameEngine } = require('./server/gameEngine');
const { generateCouncilAdvice } = require('./server/highCouncil');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Global active game engine instance
const game = new GameEngine();

// MIME Types mapping
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  // -------------------------------------------------------------
  // REST API ENDPOINTS
  // -------------------------------------------------------------
  if (pathname.startsWith('/api/')) {
    try {
      if (pathname === '/api/game' && req.method === 'GET') {
        return sendJson(res, 200, game.getClientState());
      }

      if (pathname === '/api/game/new' && req.method === 'POST') {
        const body = await parseJsonBody(req).catch(() => ({}));
        const civKey = body.civ || 'ROME';
        game.reset(civKey);
        return sendJson(res, 200, game.getClientState());
      }

      if (pathname === '/api/game/end-turn' && req.method === 'POST') {
        const state = game.endTurn();
        return sendJson(res, 200, state);
      }

      if (pathname === '/api/game/move-unit' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const result = game.moveUnit(body.unitId, body.col, body.row);
        return sendJson(res, 200, { ...result, state: game.getClientState() });
      }

      if (pathname === '/api/game/found-city' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const unit = game.units.find(u => u.id === body.unitId);
        if (!unit || !unit.canFound) {
          return sendJson(res, 400, { success: false, message: "Unité invalide ou incapable de fonder une cité." });
        }
        const playerCities = game.cities.filter(c => c.factionId === 'player');
        const defaultName = (game.playerCiv && game.playerCiv.cityNames && game.playerCiv.cityNames[playerCities.length])
          ? game.playerCiv.cityNames[playerCities.length]
          : `${game.playerCiv ? game.playerCiv.cityName : 'Cité'} ${playerCities.length + 1}`;
        const cityName = body.name || defaultName;
        const result = game.foundCity(cityName, unit.factionId, unit.col, unit.row);
        if (result.success) {
          game.units = game.units.filter(u => u.id !== unit.id);
          game.updateFogOfWar();
          game.addLog(`🏛️ Vous avez fondé la magnifique cité de <b>${cityName}</b> !`, 'city');
        }
        return sendJson(res, 200, { ...result, state: game.getClientState() });
      }

      if (pathname === '/api/game/improve-tile' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const result = game.improveTile(body.unitId, body.type);
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/game/city-production' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const city = game.cities.find(c => c.id === body.cityId);
        if (!city) return sendJson(res, 404, { success: false, message: "Cité introuvable." });
        city.currentProduction = body.production;
        return sendJson(res, 200, { success: true, state: game.getClientState() });
      }

      if (pathname === '/api/game/establish-trade-route' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const result = game.establishTradeRoute(body.unitId);
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/game/help-wonder' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const result = game.helpWonder(body.unitId);
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/game/specialist' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        const result = game.changeSpecialist(body.cityId, body.specType, body.delta);
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/game/research' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        game.currentResearch = body.techKey;
        game.addLog(`🔬 Nouveau projet de recherche : <b>${body.techName || body.techKey}</b>`, 'info');
        return sendJson(res, 200, { success: true, state: game.getClientState() });
      }

      if (pathname === '/api/game/government' && req.method === 'POST') {
        const body = await parseJsonBody(req);
        game.government = body.governmentKey;
        game.addLog(`📜 Changement de régime : Vous adoptez la <b>${body.governmentName || body.governmentKey}</b> !`, 'city');
        return sendJson(res, 200, { success: true, state: game.getClientState() });
      }

      if (pathname === '/api/advisers' && req.method === 'GET') {
        const advice = generateCouncilAdvice(game);
        return sendJson(res, 200, advice);
      }

      return sendJson(res, 404, { error: 'Route API introuvable' });
    } catch (err) {
      console.error("API Error:", err);
      return sendJson(res, 500, { error: 'Erreur interne du serveur', details: err.message });
    }
  }

  // -------------------------------------------------------------
  // STATIC FILE SERVING
  // -------------------------------------------------------------
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // Fallback to index.html for SPA if not found
        fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (fallbackErr, fallbackContent) => {
          if (fallbackErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Fichier 404 introuvable');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(fallbackContent);
          }
        });
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Erreur serveur: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`=======================================================`);
  console.log(`🏛️  Civilization II Client/Server Engine`);
  console.log(`🚀  Serveur actif sur : http://127.0.0.1:${PORT}`);
  console.log(`=======================================================`);
});
