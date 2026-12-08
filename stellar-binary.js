(function(root){
  'use strict';
  function evaluate({massA,massB}) {
    if (![massA,massB].every(m=>Number.isFinite(m)&&m>=1&&m<=1e10))
      throw new RangeError('Enter black hole masses from 1 to 10 billion solar masses.');
    const total=massA+massB, eta=massA*massB/total**2, chirp=total*eta**.6;
    const fmt=n=>n.toLocaleString('en-US',{maximumSignificantDigits:5});
    return {
      headline:'A gravitational-wave chirp',
      detail:'As a bound binary spirals inward, its gravitational-wave frequency rises. Chirp mass controls how fast that frequency changes in the early inspiral. The rings are schematic, not a waveform or a prediction of detectability. The combined mass is before any energy is radiated; this lab does not estimate the final mass or spin.',
      metrics:[['Combined initial mass',fmt(total)+' M☉'],['Chirp mass',fmt(chirp)+' M☉'],
        ['Smaller / larger mass',fmt(Math.min(massA,massB)/Math.max(massA,massB))]],
      color:'#bda8ff',outcome:'binary',chirp
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports={evaluate}; else root.StellarBinary={evaluate};
})(globalThis);
