/**
 * Kayock Universe Simulator v1.0.0 - Physics Test Suite
 * Node.js test runner (no framework)
 */

'use strict';

const assert = require('assert');
const UniversePhysics = require('./physics.js');

const { G, step, energy, momentum, preset, validateBodies } = UniversePhysics;

// Test helper
let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  try {
    fn();
    console.log('✓ ' + name);
    testsPassed++;
  } catch (e) {
    console.log('✗ ' + name);
    console.log('  Error: ' + e.message);
    testsFailed++;
  }
}

function assertApprox(actual, expected, tolerance, message) {
  // Reject nonfinite values
  if (!Number.isFinite(actual)) {
    throw new Error((message || 'Assertion failed') + ': actual value is not finite, got ' + actual);
  }
  if (!Number.isFinite(expected)) {
    throw new Error((message || 'Assertion failed') + ': expected value is not finite, got ' + expected);
  }
  const diff = Math.abs(actual - expected);
  if (diff > tolerance) {
    throw new Error((message || 'Assertion failed') + ': expected ~' + expected + ', got ' + actual + ' (diff: ' + diff + ')');
  }
}

// ============================================
// Test 1: Force symmetry / momentum conservation
// ============================================
test('Force symmetry and momentum conservation', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 2e10, radius: 2e6, x: 1e9, y: 0, vx: 0, vy: 0, color: '#00ff00' }
  ]);

  const initialMom = momentum(bodies);
  const dt = 100;

  // Step multiple times
  let current = bodies;
  for (let i = 0; i < 100; i++) {
    current = step(current, dt, { softening: 1e6, collisions: false });
  }

  const finalMom = momentum(current);

  // Momentum should be conserved (within numerical precision)
  assertApprox(finalMom.x, initialMom.x, 1e-6, 'Momentum x not conserved');
  assertApprox(finalMom.y, initialMom.y, 1e-6, 'Momentum y not conserved');

  // Verify total momentum is zero (two bodies moving toward each other)
  assertApprox(finalMom.x, 0, 1e-3, 'Total momentum should be zero');
});

// ============================================
// Test 2: Circular orbit stability
// ============================================
test('Circular orbit stability - energy drift', () => {
  const mass = 1e20;
  const r = 1e9;
  const v = Math.sqrt(G * mass / r);

  const bodies = validateBodies([
    { id: 'central', name: 'Central', mass: mass, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#ff0000' },
    { id: 'orbiter', name: 'Orbiter', mass: 1e10, radius: 1e5, x: r, y: 0, vx: 0, vy: v, color: '#0000ff' }
  ]);

  const orbitPeriod = 2 * Math.PI * r / v;
  const dt = orbitPeriod / 1000; // 1000 steps per orbit
  const orbits = 100;

  const initialEnergy = energy(bodies, 1e6);
  let current = bodies;

  for (let i = 0; i < orbits * 1000; i++) {
    current = step(current, dt, { softening: 1e6, collisions: false });
  }

  const finalEnergy = energy(current, 1e6);
  const drift = Math.abs((finalEnergy.total - initialEnergy.total) / initialEnergy.total);

  // Energy drift should be less than 1% over 100 orbits
  assert(drift < 0.01, 'Energy drift too high: ' + (drift * 100) + '%');
});

// ============================================
// Test 3: Energy drift measurement
// ============================================
test('Energy drift over time', () => {
  // Create a stable binary with appropriate timestep
  const starMass = 1e30;
  const separation = 1e11;
  const r = separation / 2;
  const v = Math.sqrt(G * starMass / (2 * separation));
  const orbitPeriod = 2 * Math.PI * r / v;
  const dt = orbitPeriod / 500; // 500 steps per orbit

  const bodies = validateBodies([
    { id: 'star1', name: 'Star 1', mass: starMass, radius: 5e8, x: -r, y: 0, vx: 0, vy: -v, color: '#FFD700' },
    { id: 'star2', name: 'Star 2', mass: starMass, radius: 5e8, x: r, y: 0, vx: 0, vy: v, color: '#87CEEB' }
  ]);

  const initialEnergy = energy(bodies, 1e6);
  let current = bodies;

  // 10 orbits
  const totalSteps = 10 * 500;
  for (let i = 0; i < totalSteps; i++) {
    current = step(current, dt, { softening: 1e6, collisions: false });
  }

  const finalEnergy = energy(current, 1e6);
  const drift = Math.abs((finalEnergy.total - initialEnergy.total) / Math.abs(initialEnergy.total));

  assert(drift < 0.01, 'Energy drift in binary system: ' + (drift * 100) + '%');
});

// ============================================
// Test 4: Collision mass/momentum conservation
// ============================================
test('Collision mass and momentum conservation', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e7, x: 0, y: 0, vx: 100, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 2e10, radius: 2e7, x: 1e6, y: 0, vx: -50, vy: 0, color: '#00ff00' }
  ]);

  const initialMom = momentum(bodies);
  const initialEnergy = energy(bodies, 1e6);

  // Step until collision (they're moving toward each other)
  let current = bodies;
  for (let i = 0; i < 10000; i++) {
    current = step(current, 1, { softening: 1e6, collisions: true });
  }

  // After collision, should have one merged body
  const finalMom = momentum(current);
  const finalEnergy = energy(current, 1e6);

  // Momentum should be conserved
  assertApprox(finalMom.x, initialMom.x, 1e-3, 'Collision momentum x not conserved');
  assertApprox(finalMom.y, initialMom.y, 1e-3, 'Collision momentum y not conserved');

  // Mass should be conserved (sum of original masses)
  const totalInitialMass = bodies.reduce((sum, b) => sum + b.mass, 0);
  const totalFinalMass = current.reduce((sum, b) => sum + b.mass, 0);
  assertApprox(totalFinalMass, totalInitialMass, 1e-6, 'Mass not conserved in collision');
});

// ============================================
// Test 5: Input validation
// ============================================
test('Input validation - NaN mass', () => {
  assert.throws(() => {
    validateBodies([{ id: 'a', name: 'Test', mass: NaN, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }]);
  }, /mass must be a finite positive number/);
});

test('Input validation - negative mass', () => {
  assert.throws(() => {
    validateBodies([{ id: 'a', name: 'Test', mass: -1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }]);
  }, /mass must be a finite positive number/);
});

test('Input validation - duplicate id', () => {
  assert.throws(() => {
    validateBodies([
      { id: 'a', name: 'Test1', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' },
      { id: 'a', name: 'Test2', mass: 1e10, radius: 1e6, x: 1e6, y: 0, vx: 0, vy: 0, color: '#fff' }
    ]);
  }, /Duplicate body id/);
});

test('Input validation - too many bodies', () => {
  const manyBodies = Array(65).fill(null).map((_, i) => ({
    id: 'body' + i,
    name: 'Body ' + i,
    mass: 1e10,
    radius: 1e6,
    x: i * 1e3,
    y: 0,
    vx: 0,
    vy: 0,
    color: '#fff'
  }));
  assert.throws(() => validateBodies(manyBodies), /exceeds maximum/);
});

test('Input validation - Infinity position', () => {
  assert.throws(() => {
    validateBodies([{ id: 'a', name: 'Test', mass: 1e10, radius: 1e6, x: Infinity, y: 0, vx: 0, vy: 0, color: '#fff' }]);
  }, /must be a finite number/);
});

// ============================================
// Test 6: Immutability
// ============================================
test('Step does not mutate input bodies', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 1e10, radius: 1e6, x: 1e9, y: 0, vx: 0, vy: 100, color: '#00ff00' }
  ]);

  const originalX = bodies[0].x;
  const originalVx = bodies[0].vx;

  const newBodies = step(bodies, 100, { softening: 1e6, collisions: false });

  // Original should not be mutated
  assert.strictEqual(bodies[0].x, originalX, 'Original x was mutated');
  assert.strictEqual(bodies[0].vx, originalVx, 'Original vx was mutated');

  // New bodies should be different objects
  assert.notStrictEqual(newBodies, bodies, 'Returned array is same reference');
  assert.notStrictEqual(newBodies[0], bodies[0], 'Returned body is same reference');
});

// ============================================
// Test 7: Presets finite output
// ============================================
test('Preset solar - all values finite', () => {
  const bodies = preset('solar');
  for (const body of bodies) {
    assert(Number.isFinite(body.mass), 'Non-finite mass in solar preset');
    assert(Number.isFinite(body.x), 'Non-finite x in solar preset');
    assert(Number.isFinite(body.y), 'Non-finite y in solar preset');
    assert(Number.isFinite(body.vx), 'Non-finite vx in solar preset');
    assert(Number.isFinite(body.vy), 'Non-finite vy in solar preset');
  }
});

test('Preset binary - all values finite', () => {
  const bodies = preset('binary');
  for (const body of bodies) {
    assert(Number.isFinite(body.mass), 'Non-finite mass in binary preset');
    assert(Number.isFinite(body.x), 'Non-finite x in binary preset');
    assert(Number.isFinite(body.y), 'Non-finite y in binary preset');
    assert(Number.isFinite(body.vx), 'Non-finite vx in binary preset');
    assert(Number.isFinite(body.vy), 'Non-finite vy in binary preset');
  }
});

test('Preset earthMoon - all values finite', () => {
  const bodies = preset('earthMoon');
  for (const body of bodies) {
    assert(Number.isFinite(body.mass), 'Non-finite mass in earthMoon preset');
    assert(Number.isFinite(body.x), 'Non-finite x in earthMoon preset');
    assert(Number.isFinite(body.y), 'Non-finite y in earthMoon preset');
    assert(Number.isFinite(body.vx), 'Non-finite vx in earthMoon preset');
    assert(Number.isFinite(body.vy), 'Non-finite vy in earthMoon preset');
  }
});

// ============================================
// Test 8: Softened potential consistency
// ============================================
test('Energy function uses same softening as step', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 100, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 1e10, radius: 1e6, x: 1e9, y: 0, vx: -100, vy: 0, color: '#00ff00' }
  ]);

  const softening = 1e7;

  // Energy calculated with softening should be consistent
  const e1 = energy(bodies, softening);

  // Step and then check energy matches
  const newBodies = step(bodies, 10, { softening, collisions: false });
  const e2 = energy(newBodies, softening);

  // Energy should be approximately conserved (small drift is OK)
  const drift = Math.abs((e2.total - e1.total) / e1.total);
  assert(drift < 0.01, 'Energy not consistent with softening: drift=' + drift);
});

// ============================================
// Additional tests
// ============================================
test('Unknown preset throws error', () => {
  assert.throws(() => preset('unknown'), /Unknown preset/);
});

test('Step with NaN dt throws', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Test', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }
  ]);
  assert.throws(() => step(bodies, NaN, { softening: 1e6 }), /positive finite number/);
});

test('Step with negative dt throws', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Test', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }
  ]);
  assert.throws(() => step(bodies, -100, { softening: 1e6 }), /positive finite number/);
});

test('Step with infinite dt throws', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Test', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }
  ]);
  assert.throws(() => step(bodies, Infinity, { softening: 1e6 }), /positive finite number/);
});

test('Momentum returns zero for stationary bodies', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Stationary', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 0, vy: 0, color: '#fff' }
  ]);
  const mom = momentum(bodies);
  assert.strictEqual(mom.x, 0);
  assert.strictEqual(mom.y, 0);
});

test('G constant has correct value', () => {
  assert.strictEqual(G, 6.67430e-11);
});

// ============================================
// Regression tests for discovered bugs
// ============================================

test('assertApprox rejects nonfinite actual values', () => {
  // This test verifies that assertApprox properly throws for nonfinite actual
  // We test this indirectly through the test framework's handling
  let threw = false;
  try {
    assertApprox(Infinity, 0, 1e-6, 'Nonfinite actual');
  } catch (e) {
    threw = true;
    assert(e.message.includes('not finite'), 'Should mention nonfinite');
  }
  assert(threw, 'assertApprox should throw for Infinity');
});

test('assertApprox rejects nonfinite expected values', () => {
  let threw = false;
  try {
    assertApprox(0, NaN, 1e-6, 'Nonfinite expected');
  } catch (e) {
    threw = true;
    assert(e.message.includes('not finite'), 'Should mention nonfinite');
  }
  assert(threw, 'assertApprox should throw for NaN expected');
});

test('Binary preset - correct orbital velocity formula', () => {
  const bodies = preset('binary');
  const starMass = 1e30;
  const separation = 1e11;
  
  // Verify the velocity formula: v = sqrt(G * m / (2 * separation))
  const expectedV = Math.sqrt(G * starMass / (2 * separation));
  
  // Check both stars have opposite velocities of correct magnitude
  const v1 = Math.sqrt(bodies[0].vy * bodies[0].vy);
  const v2 = Math.sqrt(bodies[1].vy * bodies[1].vy);
  
  assertApprox(v1, expectedV, 1e-6, 'Binary star 1 velocity');
  assertApprox(v2, expectedV, 1e-6, 'Binary star 2 velocity');
  
  // Check they orbit around the center (positions symmetric)
  assert.strictEqual(bodies[0].x, -bodies[1].x, 'Binary positions should be symmetric');
});

test('Binary preset - total momentum is zero (barycentric frame)', () => {
  const bodies = preset('binary');
  const mom = momentum(bodies);
  
  // Use scaled tolerance for momentum check
  assertApprox(mom.x, 0, 1e-3, 'Binary total momentum x');
  assertApprox(mom.y, 0, 1e-3, 'Binary total momentum y');
});

test('Binary preset - bounded circular orbit', () => {
  const bodies = preset('binary');
  const dt = 100;
  
  // Run for one orbital period
  const starMass = 1e30;
  const separation = 1e11;
  const r = separation / 2;
  const v = Math.sqrt(G * starMass / (2 * separation));
  const orbitPeriod = 2 * Math.PI * r / v;
  const steps = Math.ceil(orbitPeriod / dt);
  
  let current = bodies;
  for (let i = 0; i < steps; i++) {
    current = step(current, dt, { softening: 1e6, collisions: false });
  }
  
  // After one period, bodies should return close to initial positions
  const initialDist = Math.sqrt(
    Math.pow(bodies[0].x - bodies[1].x, 2) + Math.pow(bodies[0].y - bodies[1].y, 2)
  );
  const finalDist = Math.sqrt(
    Math.pow(current[0].x - current[1].x, 2) + Math.pow(current[0].y - current[1].y, 2)
  );
  
  assertApprox(finalDist, initialDist, 1e-6 * initialDist, 'Binary orbital distance restored after one period');
});

test('Solar preset - total momentum is zero (barycentric frame)', () => {
  const bodies = preset('solar');
  const mom = momentum(bodies);
  
  // Use scaled tolerance for momentum check (scaled by total mass)
  const totalMass = bodies.reduce((sum, b) => sum + b.mass, 0);
  const tolerance = 1e-3 * totalMass * 1e3; // Scale by mass and typical velocity
  
  assertApprox(Math.abs(mom.x), 0, tolerance, 'Solar total momentum x');
  assertApprox(Math.abs(mom.y), 0, tolerance, 'Solar total momentum y');
});

test('EarthMoon preset - correct relative velocity formula', () => {
  const bodies = preset('earthMoon');
  
  const earthMass = 5.972e24;
  const moonMass = 7.342e22;
  const totalMass = earthMass + moonMass;
  const separation = 3.844e8;
  
  // Relative speed: v_rel = sqrt(G * totalMass / separation)
  const vRel = Math.sqrt(G * totalMass / separation);
  
  // Moon velocity relative to barycenter
  const vMoon = vRel * earthMass / totalMass;
  // Earth velocity relative to barycenter
  const vEarth = vRel * moonMass / totalMass;
  
  const moonSpeed = Math.sqrt(bodies[1].vy * bodies[1].vy);
  const earthSpeed = Math.sqrt(bodies[0].vy * bodies[0].vy);
  
  assertApprox(moonSpeed, vMoon, 1e-3, 'EarthMoon moon velocity');
  assertApprox(earthSpeed, vEarth, 1e-3, 'EarthMoon earth velocity');
});

test('EarthMoon preset - total momentum is zero (barycentric frame)', () => {
  const bodies = preset('earthMoon');
  const mom = momentum(bodies);
  
  // Scale cancellation tolerance to the sum of individual momentum magnitudes.
  const scale = bodies.reduce((sum, b) => sum + b.mass * Math.hypot(b.vx, b.vy), 0);
  assert(Number.isFinite(scale) && scale > 0, 'Finite positive momentum scale');
  const tolerance = 16 * Number.EPSILON * scale;
  assertApprox(mom.x, 0, tolerance, 'EarthMoon total momentum x');
  assertApprox(mom.y, 0, tolerance, 'EarthMoon total momentum y');
});

test('Collision test asserts actual merge', () => {
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e7, x: 0, y: 0, vx: 100, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 2e10, radius: 2e7, x: 1e6, y: 0, vx: -50, vy: 0, color: '#00ff00' }
  ]);

  let current = bodies;
  for (let i = 0; i < 10000; i++) {
    current = step(current, 1, { softening: 1e6, collisions: true });
  }

  // After collision, should have exactly one merged body
  const totalInitialMass = bodies.reduce((sum, b) => sum + b.mass, 0);
  const totalFinalMass = current.reduce((sum, b) => sum + b.mass, 0);
  const initialCount = bodies.length;
  const finalCount = current.length;
  
  assert(finalCount < initialCount, 'Collision should reduce body count');
  assert.strictEqual(finalCount, 1, 'Collision should result in single merged body');
  assertApprox(totalFinalMass, totalInitialMass, 1e-6, 'Mass conserved in merge');
});

test('Zero separation handling', () => {
  // Bodies at same position should not cause division by zero
  const bodies = validateBodies([
    { id: 'a', name: 'Body A', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: 1, vy: 0, color: '#ff0000' },
    { id: 'b', name: 'Body B', mass: 1e10, radius: 1e6, x: 0, y: 0, vx: -1, vy: 0, color: '#00ff00' }
  ]);
  
  // Should not throw
  const newBodies = step(bodies, 1, { softening: 1e6, collisions: true });
  assert(Array.isArray(newBodies), 'Step should return array even with zero separation');
});

test('Invalid preset throws error', () => {
  assert.throws(() => preset('invalid'), /Unknown preset/);
});

// Summary
console.log('\n--- Test Summary ---');
console.log('Passed: ' + testsPassed);
console.log('Failed: ' + testsFailed);
console.log('Total:  ' + (testsPassed + testsFailed));

process.exit(testsFailed > 0 ? 1 : 0);