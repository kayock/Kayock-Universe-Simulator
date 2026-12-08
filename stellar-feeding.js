(function (root) {
  'use strict';
  function evaluate({mass, gas, retained}) {
    if (![mass, gas, retained].every(Number.isFinite) || mass < 0.075 || mass > 0.60 ||
        gas < 0 || gas > 2 || retained < 0 || retained > 100) {
      throw new RangeError('Use a red dwarf of 0.075–0.60 solar masses, 0–2 solar masses of gas, and a retention of 0–100%.');
    }
    const gained = gas * retained / 100;
    const finalMass = mass + gained;
    const [headline, color] = finalMass < 0.60 ? ['Still a red dwarf', '#ff765d']
      : finalMass < 0.90 ? ['Orange dwarf range', '#ffac6a']
      : finalMass <= 1.10 ? ['Sun-like mass', '#ffe994'] : ['Above the Sun’s mass', '#d3e5ff'];
    return {headline, color, outcome:'feed',
      detail: gained > 0
        ? 'Once the star settles, the extra mass increases core pressure and temperature. It generally shines brighter and burns fuel faster. Gas falling in can also shine before the core adjusts. These mass ranges are approximate, not a prediction of its spectrum or lifetime.'
        : 'No gas was retained, so this model leaves the star’s mass unchanged. Gas can still radiate as it falls in; this lab does not model that flash.',
      metrics:[['Starting mass', mass.toFixed(3)+' M☉'], ['Hydrogen retained', gained.toFixed(3)+' M☉'],
        ['Final mass', finalMass.toFixed(3)+' M☉']]};
  }
  const api = {evaluate};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StellarFeeding = api;
})(globalThis);
