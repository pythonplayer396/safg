const logger = require('./logger');

/**
 * Validate and clamp dungeon quantity
 */
function validateDungeonQuantity(quantity) {
  const num = parseInt(quantity);
  if (isNaN(num) || num < 0) return 0;
  if (num > 10) return 10;
  return num;
}

/**
 * Validate and clamp slayer quantity  
 */
function validateSlayerQuantity(quantity) {
  const num = parseInt(quantity);
  if (isNaN(num) || num < 0) return 0;
  if (num > 20) return 20;
  return num;
}

/**
 * Validate dungeon floor format
 */
function validateDungeonFloor(floor) {
  const upperFloor = floor?.toUpperCase();
  const validFloors = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'];
  return validFloors.includes(upperFloor) ? upperFloor : null;
}

/**
 * Validate dungeon tier
 */
function validateDungeonTier(tier) {
  const upperTier = tier?.toUpperCase();
  return ['S', 'S+'].includes(upperTier) ? upperTier : null;
}

/**
 * Validate slayer name
 */
function validateSlayerName(slayerName) {
  const validSlayers = [
    'Revenant Horror', 'Tarantula Broodfather', 'Sven Packmaster',
    'Voidgloom Seraph', 'Inferno Demonlord', 'Riftstalker Bloodfiend'
  ];
  return validSlayers.includes(slayerName) ? slayerName : null;
}

/**
 * Validate slayer tier
 */
function validateSlayerTier(tier) {
  const upperTier = tier?.toUpperCase();
  return ['T1', 'T2', 'T3', 'T4', 'T5'].includes(upperTier) ? upperTier : null;
}

/**
 * Validate proof URLs
 */
function validateProofUrls(urlString) {
  if (!urlString?.trim()) return [];
  
  const urls = urlString.split('\n').map(url => url.trim()).filter(url => url);
  const validUrls = [];
  
  for (const url of urls) {
    try {
      new URL(url);
      validUrls.push(url);
    } catch {
      logger.warn(`Invalid URL provided: ${url}`);
    }
  }
  
  return validUrls;
}

/**
 * Generate short ID for tickets
 */
function generateShortId() {
  return Math.random().toString(36).substring(2, 8);
}

module.exports = {
  validateDungeonQuantity,
  validateSlayerQuantity,
  validateDungeonFloor,
  validateDungeonTier,
  validateSlayerName,
  validateSlayerTier,
  validateProofUrls,
  generateShortId
};