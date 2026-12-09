/**
 * Civilization II High Council (Haut Conseil des Conseillers)
 * Generates dynamic, comical & strategic advice based on game state.
 */

function generateCouncilAdvice(gameState) {
  const playerCities = gameState.cities.filter(c => c.factionId === 'player');
  const playerUnits = gameState.units.filter(u => u.factionId === 'player');
  const militaryCount = playerUnits.filter(u => u.typeKey !== 'SETTLER').length;
  const settlerCount = playerUnits.filter(u => u.typeKey === 'SETTLER').length;

  const totalPop = playerCities.reduce((acc, c) => acc + c.pop, 0);
  const totalGold = gameState.playerGold;
  const researchedTechs = gameState.playerTechs || [];

  return {
    military: {
      title: "Conseiller Militaire (Général Marcus)",
      avatar: "⚔️",
      mood: militaryCount < 2 ? "angry" : "proud",
      quote: militaryCount < 2
        ? "Sire ! Notre armée est une plaisanterie ! Nos frontières sont à la merci des Barbares et des Égyptiens ! Entraînez des Légions et des Archers immédiatement !"
        : `Nos troupes comptent ${militaryCount} régiments d'élite. En avant vers la gloire et la conquête du monde !`
    },
    economy: {
      title: "Conseiller Économique (Trésorier Crassus)",
      avatar: "🪙",
      mood: totalGold < 20 ? "worried" : "happy",
      quote: totalGold < 20
        ? "Majesté, les caisses de l'État sont presque vides ! Bâtissez des Marchés et établissez des routes commerciales pour éviter la faillite !"
        : `Notre trésor s'élève à ${totalGold} deniers d'or. La prospérité romaine rayonne sur nos provinces.`
    },
    science: {
      title: "Conseiller Scientifique (Archimède)",
      avatar: "🔬",
      mood: !gameState.currentResearch ? "panicked" : "inspired",
      quote: !gameState.currentResearch
        ? "Eurêka ? Non, catastrophe ! Aucun projet de recherche n'est sélectionné ! Ouvrez l'Arbre des Technologies sur-le-champ !"
        : `Nos érudits étudient assidûment les avancées de la civilisation (${gameState.playerScience}/${gameState.currentResearchCost || 50} 🔬). La connaissance est pouvoir !`
    },
    diplomacy: {
      title: "Conseillère Diplomatique (Princesse Sophia)",
      avatar: "👑",
      mood: "neutral",
      quote: playerCities.length < 2
        ? "Les nations voisines nous observent. Fondez de nouvelles colonies avec des Colons pour marquer notre souveraineté sur ces terres."
        : `L'Égypte nous respecte mais reste méfiante. Maintenons une garnison solide le long de nos frontières.`
    },
    happiness: {
      title: "Conseiller du Peuple (Maître des Fêtes)",
      avatar: "🎭",
      mood: totalPop > 3 ? "joyful" : "calm",
      quote: totalPop < 3
        ? "Le peuple demande plus de blé et de greniers pour croître et prospérer !"
        : `Gloire à Rome ! Les citoyens chantent vos louanges dans les rues de nos ${playerCities.length} cités !`
    }
  };
}

module.exports = {
  generateCouncilAdvice
};
