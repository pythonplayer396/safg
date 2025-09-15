// Points calculation service for CarryServiceBot
const logger = require('../utils/logger');

// Dungeon points mapping
const dungeonPoints = {
  // Normal floors
  'F1': { 'S': 1, 'S+': 2 },
  'F2': { 'S': 2, 'S+': 3 },
  'F3': { 'S': 3, 'S+': 4 },
  'F4': { 'S': 4, 'S+': 5 },
  'F5': { 'S': 5, 'S+': 6 },
  'F6': { 'S': 6, 'S+': 7 },
  'F7': { 'S': 7, 'S+': 8 },
  
  // Master floors
  'M1': { 'S': 8, 'S+': 10 },
  'M2': { 'S': 10, 'S+': 12 },
  'M3': { 'S': 12, 'S+': 15 },
  'M4': { 'S': 15, 'S+': 18 },
  'M5': { 'S': 18, 'S+': 22 },
  'M6': { 'S': 22, 'S+': 26 },
  'M7': { 'S': 26, 'S+': 30 }
};

// Slayer points mapping
const slayerPoints = {
  'Revenant Horror': {
    'T1': 1, 'T2': 2, 'T3': 4, 'T4': 8, 'T5': 15
  },
  'Tarantula Broodfather': {
    'T1': 1, 'T2': 2, 'T3': 4, 'T4': 8, 'T5': 15
  },
  'Sven Packmaster': {
    'T1': 1, 'T2': 2, 'T3': 4, 'T4': 8, 'T5': 15
  },
  'Voidgloom Seraph': {
    'T1': 5, 'T2': 10, 'T3': 20, 'T4': 35, 'T5': 50
  },
  'Inferno Demonlord': {
    'T1': 3, 'T2': 6, 'T3': 12, 'T4': 20, 'T5': 30
  },
  'Riftstalker Bloodfiend': {
    'T1': 4, 'T2': 8, 'T3': 15, 'T4': 25, 'T5': 40
  }
};

/**
 * Get points for a single unit/run
 * @param {Object} details - { type: 'dungeon'|'slayer', floor?, tier?, slayerName? }
 * @returns {number} Points per single run
 */
function getUnitPoints(details) {
  try {
    if (details.type === 'dungeon') {
      const floor = details.floor?.toUpperCase();
      const tier = details.tier?.toUpperCase();
      
      if (!dungeonPoints[floor]) {
        logger.warn(`Unknown dungeon floor: ${floor}`);
        return 0;
      }
      
      if (!dungeonPoints[floor][tier]) {
        logger.warn(`Unknown tier ${tier} for floor ${floor}`);
        return 0;
      }
      
      return dungeonPoints[floor][tier];
    }
    
    if (details.type === 'slayer') {
      const slayerName = details.slayerName;
      const tier = details.tier?.toUpperCase();
      
      if (!slayerPoints[slayerName]) {
        logger.warn(`Unknown slayer: ${slayerName}`);
        return 0;
      }
      
      if (!slayerPoints[slayerName][tier]) {
        logger.warn(`Unknown tier ${tier} for slayer ${slayerName}`);
        return 0;
      }
      
      return slayerPoints[slayerName][tier];
    }
    
    logger.warn(`Unknown carry type: ${details.type}`);
    return 0;
  } catch (error) {
    logger.error('Error calculating unit points:', error);
    return 0;
  }
}

/**
 * Calculate total points for multiple runs
 * @param {Object} details - Carry details
 * @param {number} quantity - Number of runs
 * @returns {number} Total points
 */
function calcTotalPoints(details, quantity) {
  if (!quantity || quantity < 0) {
    return 0;
  }
  
  const unitPoints = getUnitPoints(details);
  return unitPoints * quantity;
}

/**
 * Get available options for dropdowns
 */
function getAvailableOptions() {
  return {
    dungeonFloors: Object.keys(dungeonPoints),
    dungeonTiers: ['S', 'S+'],
    slayerNames: Object.keys(slayerPoints),
    slayerTiers: ['T1', 'T2', 'T3', 'T4', 'T5']
  };
}

module.exports = {
  getUnitPoints,
  calcTotalPoints,
  getAvailableOptions
};