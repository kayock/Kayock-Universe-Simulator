/* Synthetic black hole inspiral sonification; no network or detector data. */
(function (root, factory) {
    'use strict';
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.StellarChirp = api;
})(globalThis, function () {
    'use strict';

    const G = 6.67430e-11;
    const C = 299792458;
    const MSUN = 1.98847e30;
    const AUDIO_SECONDS = 2.6;
    const FREQ_RATIO = 4;
    const TAU_RATIO = FREQ_RATIO ** (8 / 3);
    const MAX_VOLUME = 0.20;
    const DEFAULT_VOLUME = 0.05;

    function describe({ massA, massB }) {
        if (![massA, massB].every(m => Number.isFinite(m) && m >= 1 && m <= 1e10)) {
            throw new RangeError('Enter black hole masses from 1 to 10 billion solar masses.');
        }
        const total = massA + massB;
        const chirpMass = total * (massA * massB / total ** 2) ** (3 / 5);
        // Dominant GW harmonic at the test-particle Schwarzschild ISCO.
        // This only defines a visual/sonic cutoff, not a comparable-mass merger model.
        const physicalEnd = C ** 3 / (Math.PI * G * MSUN * total * 6 ** 1.5);
        const physicalStart = physicalEnd / FREQ_RATIO;
        // Leading-order circular inspiral time; absolute offsets refer to formal coalescence.
        const tau = frequency => (5 / 256) * (G * MSUN * chirpMass / C ** 3) ** (-5 / 3)
            * (Math.PI * frequency) ** (-8 / 3);
        const physicalSeconds = tau(physicalStart) - tau(physicalEnd);
        // Smooth log compression across the supported masses, rather than playing inaudible
        // sub-Hz tones or flattening the lowest cases into the same pitch. Once a pair is chosen
        // the pitch multiplier is constant throughout that sample.
        const audibleEnd = 440 * (physicalEnd / 100) ** 0.04;
        return Object.freeze({
            chirpMass, physicalStart, physicalEnd, physicalSeconds, audibleEnd,
            audibleStart: audibleEnd / FREQ_RATIO,
            pitchScale: audibleEnd / physicalEnd,
            timeScale: AUDIO_SECONDS / physicalSeconds,
            audioSeconds: AUDIO_SECONDS
        });
    }

    function frequencyAt(profile, fraction) {
        if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
            throw new RangeError('Chirp progress must be between 0 and 1.');
        }
        return profile.audibleEnd * ((1 - fraction) * TAU_RATIO + fraction) ** (-3 / 8);
    }

    function render(profile, sampleRate = 44100) {
        if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) {
            throw new RangeError('Sample rate must be an integer from 8,000 to 192,000 Hz.');
        }
        const samples = new Float32Array(Math.round(sampleRate * AUDIO_SECONDS));
        let phase = 0;
        for (let i = 0; i < samples.length; i++) {
            const fraction = i / (samples.length - 1);
            const frequency = frequencyAt(profile, fraction);
            const amplitude = 0.66 * (frequency / profile.audibleEnd) ** (2 / 3);
            const ramp = Math.max(0, Math.min(1, fraction / 0.035, (1 - fraction) / 0.045));
            samples[i] = amplitude * ramp * ramp * Math.sin(phase);
            phase += 2 * Math.PI * frequency / sampleRate;
        }
        return samples;
    }

    function mount(host, getMasses) {
        const doc = host.ownerDocument;
        const Audio = doc.defaultView?.AudioContext || doc.defaultView?.webkitAudioContext;
        const el = (tag, text, className) => {
            const node = doc.createElement(tag);
            node.textContent = text;
            if (className) node.className = className;
            return node;
        };
        const panel = el('section', '', 'stellar-chirp');
        panel.setAttribute('aria-label', 'Merger chirp audio');
        const title = el('h4', 'Hear the inspiral');
        const note = el('p', 'Synthetic sound, not a detector recording. An approximate inspiral is shifted into the audible range and stretched or compressed to 2.6 seconds. It ends at an estimated cutoff, before any modeled merger or ringdown.');
        const row = el('div', '', 'stellar-chirp-controls');
        const play = el('button', 'Play merger chirp');
        const stop = el('button', 'Stop chirp');
        play.type = stop.type = 'button';
        stop.disabled = true;
        const volumeLabel = el('label', 'Chirp volume');
        const volume = el('input', '');
        volume.type = 'range';
        volume.min = '0';
        volume.max = String(MAX_VOLUME);
        volume.step = '0.005';
        volume.value = String(DEFAULT_VOLUME);
        volumeLabel.append(volume);
        row.append(play, stop, volumeLabel);
        const status = el('p', '', 'stellar-chirp-status');
        status.setAttribute('role', 'status');
        const scaling = el('p', '', 'stellar-chirp-scaling');
        panel.append(title, note, row, status, scaling);
        host.append(panel);

        const fmt = n => n > 0 && (n < 0.01 || n >= 10000)
            ? n.toExponential(2) : n.toLocaleString('en-US', { maximumSignificantDigits: 3 });
        let audio = null;
        let source = null;
        let gain = null;
        let generation = 0;
        let disposed = false;

        function setPlaying(active) {
            play.disabled = active || !Audio;
            stop.disabled = !active;
        }

        function stopPlaying(message) {
            generation++;
            if (source) {
                source.onended = null;
                try { source.stop(); } catch (_) { /* already stopped */ }
                source.disconnect();
                source = null;
            }
            if (gain) {
                gain.disconnect();
                gain = null;
            }
            setPlaying(false);
            if (message) status.textContent = message;
        }

        function volumeValue() {
            const value = Number(volume.value);
            return Number.isFinite(value) ? Math.min(MAX_VOLUME, Math.max(0, value)) : DEFAULT_VOLUME;
        }

        function changeVolume() {
            if (gain) gain.gain.setTargetAtTime(volumeValue(), audio.currentTime, 0.022);
        }

        async function start() {
            if (!Audio || disposed || play.disabled) return;
            setPlaying(true);
            status.textContent = 'Preparing synthetic chirp.';
            const thisRun = ++generation;
            try {
                const profile = describe(getMasses());
                scaling.textContent = 'Model: ' + fmt(profile.physicalStart) + ' → ' + fmt(profile.physicalEnd)
                    + ' Hz over ' + fmt(profile.physicalSeconds) + ' s. Audio: ' + fmt(profile.audibleStart)
                    + ' → ' + fmt(profile.audibleEnd) + ' Hz over 2.6 s (pitch ×' + fmt(profile.pitchScale)
                    + ', duration ×' + fmt(profile.timeScale) + ').';
                if (!audio) audio = new Audio();
                await audio.resume();
                if (disposed || generation !== thisRun) return;
                const samples = render(profile, audio.sampleRate);
                const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
                buffer.copyToChannel(samples, 0);
                source = audio.createBufferSource();
                gain = audio.createGain();
                source.buffer = buffer;
                gain.gain.value = volumeValue();
                source.connect(gain);
                gain.connect(audio.destination);
                source.onended = () => {
                    if (generation === thisRun && !disposed) stopPlaying('Chirp finished.');
                };
                source.start();
                status.textContent = 'Playing synthetic chirp.';
            } catch (error) {
                if (disposed || generation !== thisRun) return;
                stopPlaying(error instanceof RangeError ? error.message : 'Chirp audio could not play in this browser.');
            }
        }

        function stopFromButton() {
            stopPlaying('Chirp stopped.');
            play.focus();
        }
        play.addEventListener('click', start);
        stop.addEventListener('click', stopFromButton);
        volume.addEventListener('input', changeVolume);
        setPlaying(false);
        if (!Audio) status.textContent = 'Web Audio is unavailable in this browser.';

        return () => {
            if (disposed) return;
            disposed = true;
            stopPlaying('');
            play.removeEventListener('click', start);
            stop.removeEventListener('click', stopFromButton);
            volume.removeEventListener('input', changeVolume);
            if (audio) audio.close().catch(() => {});
            panel.remove();
        };
    }
    return Object.freeze({ mount, describe, frequencyAt, render });
});
