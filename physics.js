/**
 * Kayock Universe Simulator v1.0.0 - Physics Module
 * Self-contained 2D Newtonian N-body physics engine
 * All calculations in SI units (meters, kilograms, seconds)
 */

(() => {
  'use strict';

  // Gravitational constant (CODATA 2018)
  const G = 6.67430e-11;

  // Validation bounds
  const MAX_BODIES = 64;
  const MAX_POS = 1e18;
  const MAX_VEL = 1e6;
  const MAX_MASS = 1e35;
  const MAX_RADIUS = 1e12;

  /**
   * Deep clone an object
   */
  function deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => deepClone(item));
    const cloned = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        cloned[key] = deepClone(obj[key]);
      }
    }
    return cloned;
  }

  /**
   * Check if value is a finite number
   */
  function isFiniteNumber(val) {
    return typeof val === 'number' && Number.isFinite(val);
  }

  /**
   * Validate a single body
   * @returns {object} validated body
   */
  function validateBody(body, idSet) {
    if (!body || typeof body !== 'object') {
      throw new Error('Body must be an object');
    }

    const required = ['id', 'name', 'mass', 'radius', 'x', 'y', 'vx', 'vy', 'color'];
    for (const field of required) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) {
        throw new Error('Missing required field: ' + field);
      }
    }

    // Validate id
    if (typeof body.id !== 'string' || body.id.length === 0) {
      throw new Error('Body id must be a non-empty string');
    }
    if (idSet.has(body.id)) {
      throw new Error('Duplicate body id: ' + body.id);
    }

    // Validate name
    if (typeof body.name !== 'string' || body.name.length === 0) {
      throw new Error('Body name must be a non-empty string');
    }

    // Validate mass
    if (!isFiniteNumber(body.mass) || body.mass <= 0) {
      throw new Error('Body mass must be a finite positive number, got: ' + body.mass);
    }
    if (body.mass > MAX_MASS) {
      throw new Error('Body mass exceeds maximum: ' + body.mass);
    }

    // Validate radius
    if (!isFiniteNumber(body.radius) || body.radius <= 0) {
      throw new Error('Body radius must be a finite positive number, got: ' + body.radius);
    }
    if (body.radius > MAX_RADIUS) {
      throw new Error('Body radius exceeds maximum: ' + body.radius);
    }

    // Validate position
    if (!isFiniteNumber(body.x) || Math.abs(body.x) > MAX_POS) {
      throw new Error('Body x must be a finite number within bounds, got: ' + body.x);
    }
    if (!isFiniteNumber(body.y) || Math.abs(body.y) > MAX_POS) {
      throw new Error('Body y must be a finite number within bounds, got: ' + body.y);
    }

    // Validate velocity
    if (!isFiniteNumber(body.vx) || Math.abs(body.vx) > MAX_VEL) {
      throw new Error('Body vx must be a finite number within bounds, got: ' + body.vx);
    }
    if (!isFiniteNumber(body.vy) || Math.abs(body.vy) > MAX_VEL) {
      throw new Error('Body vy must be a finite number within bounds, got: ' + body.vy);
    }

    // Validate color (basic check)
    if (typeof body.color !== 'string' || body.color.length === 0) {
      throw new Error('Body color must be a non-empty string');
    }

    return {
      id: body.id,
      name: body.name,
      mass: body.mass,
      radius: body.radius,
      x: body.x,
      y: body.y,
      vx: body.vx,
      vy: body.vy,
      color: body.color
    };
  }

  /**
   * Validate and sanitize bodies array
   * @param {Array} bodies - Array of body objects
   * @returns {Array} Deep cloned and validated bodies
   */
  function validateBodies(bodies) {
    if (!Array.isArray(bodies)) {
      throw new Error('Bodies must be an array');
    }
    if (bodies.length === 0) {
      throw new Error('Bodies array must have at least 1 body');
    }
    if (bodies.length > MAX_BODIES) {
      throw new Error('Bodies array exceeds maximum of ' + MAX_BODIES);
    }

    const idSet = new Set();
    const validated = [];

    for (let i = 0; i < bodies.length; i++) {
      const body = validateBody(bodies[i], idSet);
      idSet.add(body.id);
      validated.push(body);
    }

    return validated;
  }

  /**
   * Compute accelerations for all bodies using softened gravity
   * @param {Array} bodies - Validated bodies array
   * @param {number} softening - Softening parameter in meters
   * @returns {Array} Array of {ax, ay} acceleration objects
   */
  function computeAccelerations(bodies, softening) {
    const n = bodies.length;
    const accelerations = [];

    for (let i = 0; i < n; i++) {
      let ax = 0;
      let ay = 0;

      for (let j = 0; j < n; j++) {
        if (i === j) continue;

        const dx = bodies[j].x - bodies[i].x;
        const dy = bodies[j].y - bodies[i].y;
        const distSq = dx * dx + dy * dy;
        const softenedDist = Math.sqrt(distSq + softening * softening);
        const factor = G * bodies[j].mass / (softenedDist * softenedDist * softenedDist);

        ax += factor * dx;
        ay += factor * dy;
      }

      accelerations.push({ ax, ay });
    }

    return accelerations;
  }

  /**
   * Check for collisions between bodies
   * @param {Array} bodies - Validated bodies array
   * @returns {Array} Array of [i, j] collision pairs
   */
  function findCollisions(bodies) {
    const collisions = [];
    const n = bodies.length;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = bodies[j].x - bodies[i].x;
        const dy = bodies[j].y - bodies[i].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = bodies[i].radius + bodies[j].radius;

        if (dist < minDist) {
          collisions.push([i, j]);
        }
      }
    }

    return collisions;
  }

  /**
   * Merge two colliding bodies
   * @param {object} body1 - First body (survivor)
   * @param {object} body2 - Second body (to merge)
   * @returns {object} Merged body
   */
  function mergeBodies(body1, body2) {
    const totalMass = body1.mass + body2.mass;

    // Mass-weighted velocity (momentum conservation)
    const newVx = (body1.mass * body1.vx + body2.mass * body2.vx) / totalMass;
    const newVy = (body1.mass * body1.vy + body2.mass * body2.vy) / totalMass;

    // Mass-weighted position
    const newX = (body1.mass * body1.x + body2.mass * body2.x) / totalMass;
    const newY = (body1.mass * body1.y + body2.mass * body2.y) / totalMass;

    // Volume conservation for radius: V = 4/3 * pi * r^3
    // r_new^3 = r1^3 + r2^3
    const newRadius = Math.cbrt(
      body1.radius * body1.radius * body1.radius +
      body2.radius * body2.radius * body2.radius
    );

    return {
      id: body1.id,
      name: body1.name,
      mass: totalMass,
      radius: newRadius,
      x: newX,
      y: newY,
      vx: newVx,
      vy: newVy,
      color: body1.color
    };
  }

  /**
   * Step the simulation forward by dt seconds
   * @param {Array} bodies - Validated bodies array
   * @param {number} dt - Timestep in seconds
   * @param {object} options - Options { softening, collisions }
   * @returns {Array} New bodies array after timestep
   */
  function step(bodies, dt, options) {
    if (!Array.isArray(bodies) || bodies.length === 0) {
      throw new Error('Bodies must be a non-empty array');
    }

    if (options === undefined || options === null) {
      options = {};
    }

    if (!isFiniteNumber(dt) || dt <= 0) {
      throw new Error('Timestep must be a positive finite number, got: ' + dt);
    }

    const softening = options.softening !== undefined ? options.softening : 1e6;
    const collisions = options.collisions !== undefined ? options.collisions : true;

    if (!isFiniteNumber(softening) || softening < 0) {
      throw new Error('Softening must be a non-negative finite number, got: ' + softening);
    }

    // First half-step: v(t + dt/2) = v(t) + a(t) * dt/2
    const accelerations = computeAccelerations(bodies, softening);

    const halfStepBodies = bodies.map((body, i) => ({
      ...body,
      vx: body.vx + accelerations[i].ax * dt / 2,
      vy: body.vy + accelerations[i].ay * dt / 2
    }));

    // Full position step: r(t + dt) = r(t) + v(t + dt/2) * dt
    const newPositionBodies = halfStepBodies.map(body => ({
      ...body,
      x: body.x + body.vx * dt,
      y: body.y + body.vy * dt
    }));

    // Recompute accelerations at new positions
    const newAccelerations = computeAccelerations(newPositionBodies, softening);

    // Second half-step: v(t + dt) = v(t + dt/2) + a(t + dt) * dt/2
    let currentBodies = newPositionBodies.map((body, i) => ({
      ...body,
      vx: body.vx + newAccelerations[i].ax * dt / 2,
      vy: body.vy + newAccelerations[i].ay * dt / 2
    }));

    // Handle collisions
    if (collisions) {
      const collisionPairs = findCollisions(currentBodies);
      const mergedIndices = new Set();

      for (const [i, j] of collisionPairs) {
        if (mergedIndices.has(i) || mergedIndices.has(j)) continue;

        // Merge body j into body i
        const merged = mergeBodies(currentBodies[i], currentBodies[j]);
        currentBodies[i] = merged;
        mergedIndices.add(j);
      }

      // Remove merged bodies (in reverse order to maintain indices)
      const remainingBodies = [];
      for (let i = 0; i < currentBodies.length; i++) {
        if (!mergedIndices.has(i)) {
          remainingBodies.push(currentBodies[i]);
        }
      }
      currentBodies = remainingBodies;
    }

    return currentBodies;
  }

  /**
   * Calculate total energy of the system
   * @param {Array} bodies - Validated bodies array
   * @param {number} softening - Softening parameter in meters
   * @returns {object} { kinetic, potential, total } in joules
   */
  function energy(bodies, softening) {
    if (!Array.isArray(bodies) || bodies.length === 0) {
      throw new Error('Bodies must be a non-empty array');
    }

    if (softening === undefined || softening === null) {
      softening = 1e6;
    }

    if (!isFiniteNumber(softening) || softening < 0) {
      throw new Error('Softening must be a non-negative finite number, got: ' + softening);
    }

    let kinetic = 0;
    let potential = 0;

    // Kinetic energy: sum of 0.5 * m * v^2
    for (const body of bodies) {
      kinetic += 0.5 * body.mass * (body.vx * body.vx + body.vy * body.vy);
    }

    // Potential energy: -sum_{i<j} G * m_i * m_j / sqrt(r_ij^2 + softening^2)
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = bodies[j].x - bodies[i].x;
        const dy = bodies[j].y - bodies[i].y;
        const distSq = dx * dx + dy * dy;
        const softenedDist = Math.sqrt(distSq + softening * softening);
        potential -= G * bodies[i].mass * bodies[j].mass / softenedDist;
      }
    }

    return {
      kinetic,
      potential,
      total: kinetic + potential
    };
  }

  /**
   * Calculate total momentum of the system
   * @param {Array} bodies - Validated bodies array
   * @returns {object} { x, y } in kg*m/s
   */
  function momentum(bodies) {
    if (!Array.isArray(bodies) || bodies.length === 0) {
      throw new Error('Bodies must be a non-empty array');
    }

    let totalX = 0;
    let totalY = 0;

    for (const body of bodies) {
      totalX += body.mass * body.vx;
      totalY += body.mass * body.vy;
    }

    return { x: totalX, y: totalY };
  }

  /**
   * Get preset body configurations
   * @param {string} name - Preset name
   * @returns {Array} Validated bodies array
   */
  function preset(name) {
    const AU = 1.495978707e11; // meters per AU

    if (name === 'solar') {
      // Sun-centered solar with barycentric velocities
      // Simplified circular orbits
      const sunMass = 1.9885e30;

      // Planet data: { mass (relative to sun), semi-major axis (AU), name, color, radius }
      const planets = [
        { mass: 3.3011e23, a: 0.387, name: 'Mercury', color: '#A0522D', radius: 2.4397e6 },
        { mass: 4.867e24, a: 0.723, name: 'Venus', color: '#FFA500', radius: 6.0518e6 },
        { mass: 5.972e24, a: 1.000, name: 'Earth', color: '#4169E1', radius: 6.371e6 },
        { mass: 6.4171e23, a: 1.524, name: 'Mars', color: '#CD853F', radius: 3.3895e6 },
        { mass: 1.898e27, a: 5.204, name: 'Jupiter', color: '#D2691E', radius: 6.9911e7 },
        { mass: 5.683e26, a: 9.583, name: 'Saturn', color: '#F4A460', radius: 5.8232e7 },
        { mass: 8.681e25, a: 19.22, name: 'Uranus', color: '#DDA0DD', radius: 2.5362e7 },
        { mass: 1.024e26, a: 30.05, name: 'Neptune', color: '#4682B4', radius: 2.4622e7 }
      ];

      const bodies = [];
      let totalMass = sunMass;

      for (const p of planets) {
        const r = p.a * AU;
        const v = Math.sqrt(G * sunMass / r);
        bodies.push({
          id: p.name.toLowerCase(),
          name: p.name,
          mass: p.mass,
          radius: p.radius,
          x: r,
          y: 0,
          vx: 0,
          vy: v,
          color: p.color
        });
        totalMass += p.mass;
      }

      // Calculate barycentric velocity for sun
      // COM position and velocity must be subtracted from ALL bodies
      // First compute COM position
      let comX = sunMass * 0; // Sun starts at origin
      let comY = sunMass * 0;
      let comVx = 0;
      let comVy = 0;
      
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        comX += b.mass * b.x;
        comY += b.mass * b.y;
        comVx += b.mass * b.vx;
        comVy += b.mass * b.vy;
      }
      comX /= totalMass;
      comY /= totalMass;
      comVx /= totalMass;
      comVy /= totalMass;

      // Subtract COM from all bodies
      for (let i = 0; i < bodies.length; i++) {
        bodies[i].x -= comX;
        bodies[i].y -= comY;
        bodies[i].vx -= comVx;
        bodies[i].vy -= comVy;
      }

      // Sun at origin with velocity to cancel total momentum
      const sunVx = -comVx;
      const sunVy = -comVy;

      bodies.unshift({
        id: 'sun',
        name: 'Sun',
        mass: sunMass,
        radius: 6.9634e8,
        x: 0,
        y: 0,
        vx: sunVx,
        vy: sunVy,
        color: '#FFD700'
      });

      return validateBodies(bodies);
    }

    if (name === 'binary') {
      const starMass = 1e30;
      const separation = 1e11;
      const r = separation / 2;
      // Equal-mass binary: v = sqrt(G * m / (2 * separation))
      const v = Math.sqrt(G * starMass / (2 * separation));

      return validateBodies([
        {
          id: 'star1',
          name: 'Star 1',
          mass: starMass,
          radius: 5e8,
          x: -r,
          y: 0,
          vx: 0,
          vy: -v,
          color: '#FFD700'
        },
        {
          id: 'star2',
          name: 'Star 2',
          mass: starMass,
          radius: 5e8,
          x: r,
          y: 0,
          vx: 0,
          vy: v,
          color: '#87CEEB'
        }
      ]);
    }

    if (name === 'earthMoon') {
      // Earth-Moon system
      const earthMass = 5.972e24;
      const moonMass = 7.342e22;
      const totalMass = earthMass + moonMass;
      const separation = 3.844e8; // Earth-Moon distance

      // Relative speed for circular orbit: v_rel = sqrt(G * totalMass / separation)
      const vRel = Math.sqrt(G * totalMass / separation);
      
      // Split by mass ratio: moon moves more, earth moves less
      // Moon velocity relative to barycenter
      const vMoon = vRel * earthMass / totalMass;
      // Earth velocity relative to barycenter (opposite direction)
      const vEarth = -vRel * moonMass / totalMass;

      // Barycentric positions
      const moonR = separation * earthMass / totalMass;
      const earthR = separation * moonMass / totalMass;

      return validateBodies([
        {
          id: 'earth',
          name: 'Earth',
          mass: earthMass,
          radius: 6.371e6,
          x: -earthR,
          y: 0,
          vx: 0,
          vy: vEarth,
          color: '#4169E1'
        },
        {
          id: 'moon',
          name: 'Moon',
          mass: moonMass,
          radius: 1.737e6,
          x: moonR,
          y: 0,
          vx: 0,
          vy: vMoon,
          color: '#C0C0C0'
        }
      ]);
    }

    throw new Error('Unknown preset: ' + name);
  }

  // Export for both browser and CommonJS
  const UniversePhysics = { G, step, energy, momentum, preset, validateBodies };

  if (typeof window !== 'undefined') {
    window.UniversePhysics = UniversePhysics;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = UniversePhysics;
  }
})();