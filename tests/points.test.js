// Mock the logger to avoid winston initialization issues in tests
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

const { getUnitPoints, calcTotalPoints, getAvailableOptions } = require('../src/services/pointsService');

describe('Points Service Tests', () => {
  
  describe('getUnitPoints - Dungeon Tests', () => {
    test('should return correct points for normal dungeon floors', () => {
      expect(getUnitPoints({ type: 'dungeon', floor: 'F1', tier: 'S' })).toBe(1);
      expect(getUnitPoints({ type: 'dungeon', floor: 'F1', tier: 'S+' })).toBe(2);
      expect(getUnitPoints({ type: 'dungeon', floor: 'F7', tier: 'S' })).toBe(7);
      expect(getUnitPoints({ type: 'dungeon', floor: 'F7', tier: 'S+' })).toBe(8);
    });

    test('should return correct points for master dungeon floors', () => {
      expect(getUnitPoints({ type: 'dungeon', floor: 'M1', tier: 'S' })).toBe(8);
      expect(getUnitPoints({ type: 'dungeon', floor: 'M1', tier: 'S+' })).toBe(10);
      expect(getUnitPoints({ type: 'dungeon', floor: 'M7', tier: 'S' })).toBe(26);
      expect(getUnitPoints({ type: 'dungeon', floor: 'M7', tier: 'S+' })).toBe(30);
    });

    test('should handle case insensitive dungeon input', () => {
      expect(getUnitPoints({ type: 'dungeon', floor: 'f3', tier: 's' })).toBe(3);
      expect(getUnitPoints({ type: 'dungeon', floor: 'm5', tier: 's+' })).toBe(22);
    });

    test('should return 0 for unknown dungeon floor', () => {
      expect(getUnitPoints({ type: 'dungeon', floor: 'F8', tier: 'S' })).toBe(0);
      expect(getUnitPoints({ type: 'dungeon', floor: 'M8', tier: 'S+' })).toBe(0);
    });

    test('should return 0 for unknown dungeon tier', () => {
      expect(getUnitPoints({ type: 'dungeon', floor: 'F5', tier: 'A' })).toBe(0);
      expect(getUnitPoints({ type: 'dungeon', floor: 'M3', tier: 'SS' })).toBe(0);
    });
  });

  describe('getUnitPoints - Slayer Tests', () => {
    test('should return correct points for Revenant Horror', () => {
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T1' })).toBe(1);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T5' })).toBe(15);
    });

    test('should return correct points for Voidgloom Seraph (higher tier slayer)', () => {
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Voidgloom Seraph', tier: 'T1' })).toBe(5);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Voidgloom Seraph', tier: 'T5' })).toBe(50);
    });

    test('should return correct points for all slayer types', () => {
      // Test one tier for each slayer type
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Tarantula Broodfather', tier: 'T3' })).toBe(4);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Sven Packmaster', tier: 'T4' })).toBe(8);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Inferno Demonlord', tier: 'T2' })).toBe(6);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Riftstalker Bloodfiend', tier: 'T4' })).toBe(25);
    });

    test('should handle case sensitive slayer names correctly', () => {
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T3' })).toBe(4);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'revenant horror', tier: 'T3' })).toBe(0); // case sensitive
    });

    test('should return 0 for unknown slayer', () => {
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Unknown Slayer', tier: 'T3' })).toBe(0);
    });

    test('should return 0 for unknown slayer tier', () => {
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T6' })).toBe(0);
      expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T0' })).toBe(0);
    });
  });

  describe('calcTotalPoints Tests', () => {
    test('should calculate correct total points for dungeons', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, 3)).toBe(15); // 5 * 3
      expect(calcTotalPoints({ type: 'dungeon', floor: 'M7', tier: 'S+' }, 2)).toBe(60); // 30 * 2
    });

    test('should calculate correct total points for slayers', () => {
      expect(calcTotalPoints({ type: 'slayer', slayerName: 'Voidgloom Seraph', tier: 'T4' }, 2)).toBe(70); // 35 * 2
      expect(calcTotalPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T2' }, 5)).toBe(10); // 2 * 5
    });

    test('should handle quantity of 1', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F3', tier: 'S+' }, 1)).toBe(4);
    });

    test('should handle quantity of 0', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, 0)).toBe(0);
    });

    test('should handle negative quantity', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, -1)).toBe(0);
    });

    test('should handle null/undefined quantity', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, null)).toBe(0);
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, undefined)).toBe(0);
    });

    test('should return 0 for unknown carry details', () => {
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F99', tier: 'S' }, 5)).toBe(0);
      expect(calcTotalPoints({ type: 'slayer', slayerName: 'Unknown', tier: 'T3' }, 3)).toBe(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle unknown carry type', () => {
      expect(getUnitPoints({ type: 'unknown', floor: 'F5', tier: 'S' })).toBe(0);
      expect(calcTotalPoints({ type: 'raids' }, 3)).toBe(0);
    });

    test('should handle missing details', () => {
      expect(getUnitPoints({ type: 'dungeon' })).toBe(0); // missing floor and tier
      expect(getUnitPoints({ type: 'slayer' })).toBe(0); // missing slayerName and tier
    });

    test('should handle malformed input', () => {
      expect(getUnitPoints({})).toBe(0);
      expect(getUnitPoints(null)).toBe(0);
      expect(getUnitPoints(undefined)).toBe(0);
    });
  });

  describe('getAvailableOptions', () => {
    test('should return all available options', () => {
      const options = getAvailableOptions();
      
      expect(options.dungeonFloors).toContain('F1');
      expect(options.dungeonFloors).toContain('M7');
      expect(options.dungeonTiers).toEqual(['S', 'S+']);
      expect(options.slayerNames).toContain('Revenant Horror');
      expect(options.slayerNames).toContain('Voidgloom Seraph');
      expect(options.slayerTiers).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
    });
  });

  describe('Real-world Scenarios', () => {
    test('should calculate points for typical carry requests', () => {
      // Typical M7 S+ carry request
      expect(calcTotalPoints({ type: 'dungeon', floor: 'M7', tier: 'S+' }, 5)).toBe(150);
      
      // Typical Voidgloom T4 carry
      expect(calcTotalPoints({ type: 'slayer', slayerName: 'Voidgloom Seraph', tier: 'T4' }, 1)).toBe(35);
      
      // Budget F5 carry
      expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, 10)).toBe(50);
    });
  });
});