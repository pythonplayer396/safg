// Simple test runner for pointsService without Jest
const { getUnitPoints, calcTotalPoints, getAvailableOptions } = require('./src/services/pointsService');

let testCount = 0;
let passCount = 0;

function test(description, testFn) {
  testCount++;
  try {
    testFn();
    console.log(`✅ PASS: ${description}`);
    passCount++;
  } catch (error) {
    console.log(`❌ FAIL: ${description}`);
    console.log(`   ${error.message}`);
  }
}

function expect(actual) {
  return {
    toBe: (expected) => {
      if (actual !== expected) {
        throw new Error(`Expected ${expected}, got ${actual}`);
      }
    },
    toEqual: (expected) => {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
      }
    },
    toContain: (expected) => {
      if (!actual.includes(expected)) {
        throw new Error(`Expected ${JSON.stringify(actual)} to contain ${expected}`);
      }
    }
  };
}

console.log('🧪 Running Points Service Tests\n');

// Dungeon tests
test('F1 S tier should return 1 point', () => {
  expect(getUnitPoints({ type: 'dungeon', floor: 'F1', tier: 'S' })).toBe(1);
});

test('F1 S+ tier should return 2 points', () => {
  expect(getUnitPoints({ type: 'dungeon', floor: 'F1', tier: 'S+' })).toBe(2);
});

test('M7 S+ tier should return 30 points', () => {
  expect(getUnitPoints({ type: 'dungeon', floor: 'M7', tier: 'S+' })).toBe(30);
});

test('Unknown floor should return 0', () => {
  expect(getUnitPoints({ type: 'dungeon', floor: 'F99', tier: 'S' })).toBe(0);
});

// Slayer tests
test('Revenant Horror T1 should return 1 point', () => {
  expect(getUnitPoints({ type: 'slayer', slayerName: 'Revenant Horror', tier: 'T1' })).toBe(1);
});

test('Voidgloom Seraph T5 should return 50 points', () => {
  expect(getUnitPoints({ type: 'slayer', slayerName: 'Voidgloom Seraph', tier: 'T5' })).toBe(50);
});

test('Unknown slayer should return 0', () => {
  expect(getUnitPoints({ type: 'slayer', slayerName: 'Unknown Slayer', tier: 'T3' })).toBe(0);
});

// Total calculation tests
test('5 F5 S carries should be 25 points', () => {
  expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, 5)).toBe(25);
});

test('2 M7 S+ carries should be 60 points', () => {
  expect(calcTotalPoints({ type: 'dungeon', floor: 'M7', tier: 'S+' }, 2)).toBe(60);
});

test('0 quantity should return 0 points', () => {
  expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, 0)).toBe(0);
});

test('Negative quantity should return 0 points', () => {
  expect(calcTotalPoints({ type: 'dungeon', floor: 'F5', tier: 'S' }, -1)).toBe(0);
});

// Edge cases
test('Unknown carry type should return 0', () => {
  expect(getUnitPoints({ type: 'unknown', floor: 'F5', tier: 'S' })).toBe(0);
});

test('Null input should return 0', () => {
  expect(getUnitPoints(null)).toBe(0);
});

test('getAvailableOptions should return correct structure', () => {
  const options = getAvailableOptions();
  expect(options.dungeonFloors).toContain('F1');
  expect(options.dungeonFloors).toContain('M7');
  expect(options.dungeonTiers).toEqual(['S', 'S+']);
  expect(options.slayerNames).toContain('Revenant Horror');
  expect(options.slayerTiers).toEqual(['T1', 'T2', 'T3', 'T4', 'T5']);
});

// Case sensitivity tests
test('Case insensitive dungeon input should work', () => {
  expect(getUnitPoints({ type: 'dungeon', floor: 'f3', tier: 's' })).toBe(3);
});

console.log(`\n📊 Test Results: ${passCount}/${testCount} tests passed`);

if (passCount === testCount) {
  console.log('🎉 All tests passed!');
  process.exit(0);
} else {
  console.log('💥 Some tests failed!');
  process.exit(1);
}