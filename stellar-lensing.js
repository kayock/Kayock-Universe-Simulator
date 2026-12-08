(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StellarLensing = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const WIDTH = 456, HEIGHT = 244, SCALE = 51, SKY_WIDTH = 960, SKY_HEIGHT = 768;
    const X_MAX = 3.5, Y_MAX = 1.9;

    // Thin, point-mass lens in angular coordinates. Reference: Narayan &
    // Bartelmann, Lectures on Gravitational Lensing (arXiv:astro-ph/9606001).
    // With distance factors held fixed, the Einstein angle scales as sqrt(M).
    function mapToSource(x, y, lensX, lensY, mass, out = [0, 0]) {
        if (mass === 0) { out[0] = x; out[1] = y; return out; }
        const dx = x - lensX, dy = y - lensY;
        const r2 = dx * dx + dy * dy;
        if (r2 === 0) { out[0] = Infinity; out[1] = Infinity; return out; }
        const bend = mass / r2;
        out[0] = x - bend * dx;
        out[1] = y - bend * dy;
        return out;
    }

    // Procedural extended source, so the same galaxy can stretch into arcs
    // or a continuous ring without inserting a hand-drawn ring in the image.
    function galaxyAt(x, y) {
        const r = Math.hypot(x, y * 1.15);
        const a = Math.atan2(y * 1.15, x);
        const arm = (0.5 + 0.5 * Math.cos(2 * a - 2.7 * Math.log(r + 0.06))) ** 4;
        const core = Math.exp(-((r / 0.09) ** 2));
        const disk = 0.44 * Math.exp(-((r / 0.27) ** 2));
        const spiral = 0.72 * arm * Math.min(1, r / 0.12) * Math.exp(-((r / 0.35) ** 2));
        return [255 * core + 235 * disk + 128 * spiral,
            218 * core + 122 * disk + 147 * spiral,
            169 * core + 151 * disk + 249 * spiral];
    }

    function estimateAlignment(x, y, mass) {
        const offset = Math.hypot(x, y);
        if (offset === 0) return 'Exact alignment: the galaxy’s bright center forms an Einstein ring.';
        if (offset / Math.sqrt(mass) < 0.3) return 'Near alignment: the galaxy stretches into curved arcs.';
        return 'Off-axis: look for the brighter primary image and a smaller secondary image near the lens.';
    }

    function makeSky(document) {
        const sky = document.createElement('canvas');
        sky.width = SKY_WIDTH; sky.height = SKY_HEIGHT;
        const ctx = sky.getContext('2d', { willReadFrequently: true });
        const pixels = ctx.createImageData(SKY_WIDTH, SKY_HEIGHT);
        for (let j = 0; j < SKY_HEIGHT; j++) for (let i = 0; i < SKY_WIDTH; i++) {
            const x = (i - SKY_WIDTH / 2) / SCALE, y = (j - SKY_HEIGHT / 2) / SCALE;
            const k = 4 * (j * SKY_WIDTH + i);
            const haze = Math.exp(-(0.10 * (x - 0.5 * y) ** 2 + 0.35 * y ** 2));
            pixels.data[k] = 4 + 15 * haze;
            pixels.data[k + 1] = 7 + 7 * haze;
            pixels.data[k + 2] = 19 + 23 * haze;
            pixels.data[k + 3] = 255;
            if (Math.abs(x) < 1.25 && Math.abs(y) < 1.25) {
                const [r, g, b] = galaxyAt(x, y);
                pixels.data[k] += r; pixels.data[k + 1] += g; pixels.data[k + 2] += b;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        let seed = 1731;
        function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
        for (let i = 0; i < 590; i++) {
            const x = random() * SKY_WIDTH, y = random() * SKY_HEIGHT;
            if (Math.hypot(x - SKY_WIDTH / 2, y - SKY_HEIGHT / 2) < 30) continue;
            const bright = random(), radius = bright > 0.95 ? 1.0 + random() * 0.75 : 0.25 + random() * 0.64;
            ctx.fillStyle = `rgba(192, 214, 254, ${0.28 + bright * 0.62})`;
            ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.fill();
            if (bright > 0.98) {
                ctx.fillStyle = '#8cabff55'; ctx.fillRect(x - 3, y - 0.35, 6, 0.7);
                ctx.fillRect(x - 0.35, y - 3, 0.7, 6);
            }
        }
        return ctx.getImageData(0, 0, SKY_WIDTH, SKY_HEIGHT).data;
    }

    function drawFrame(ctx, frame, sky, lensX, lensY, mass) {
        const pixels = frame.data, sample = [0, 0];
        for (let j = 0; j < HEIGHT; j++) for (let i = 0; i < WIDTH; i++) {
            mapToSource((i - WIDTH / 2) / SCALE, (j - HEIGHT / 2) / SCALE, lensX, lensY, mass, sample);
            const x = sample[0] * SCALE + SKY_WIDTH / 2, y = sample[1] * SCALE + SKY_HEIGHT / 2;
            const u = Math.floor(x), v = Math.floor(y), k = 4 * (j * WIDTH + i);
            if (u >= 0 && u < SKY_WIDTH - 1 && v >= 0 && v < SKY_HEIGHT - 1) {
                const base = 4 * (v * SKY_WIDTH + u), a = x - u, b = y - v;
                for (let c = 0; c < 3; c++) {
                    const top = sky[base + c] * (1 - a) + sky[base + c + 4] * a;
                    const bottom = sky[base + 4 * SKY_WIDTH + c] * (1 - a) + sky[base + 4 * SKY_WIDTH + c + 4] * a;
                    pixels[k + c] = top * (1 - b) + bottom * b;
                }
            } else {
                pixels[k] = 4; pixels[k + 1] = 7; pixels[k + 2] = 19;
            }
            pixels[k + 3] = 255;
        }
        ctx.putImageData(frame, 0, 0);
    }

    function mount(host) {
        host.innerHTML = `
            <section class="lensing-lab" aria-label="Gravitational lensing flyby">
                <div class="lens-intro">
                    <h2>Gravitational lensing flyby</h2>
                    <p>Watch a foreground black hole bend light from a more distant galaxy. Drag the lens in either view or use the position sliders. Both views show the same galaxy and star field.</p>
                </div>
                <div class="lens-views">
                    <figure><figcaption>Without light bending</figcaption><canvas width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="Without light bending"></canvas></figure>
                    <figure><figcaption>With light bending</figcaption><canvas width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="With light bending"></canvas></figure>
                </div>
                <div class="lens-controls">
                    <label>Horizontal lens position<input data-pos="x" type="range" min="-3.5" max="3.5" step="0.01" value="-0.75"></label>
                    <label>Vertical lens position<input data-pos="y" type="range" min="-1.9" max="1.9" step="0.01" value="0.30"></label>
                    <label>Relative lens mass<input data-pos="mass" type="range" min="0.25" max="3" step="0.01" value="1"></label>
                </div>
                <div class="lens-buttons"><button type="button" data-lens-align>Align for Einstein ring</button><button type="button" data-lens-play>Play flyby</button></div>
                <p class="lens-readout" data-lens-status role="status" aria-atomic="true"></p>
                <p class="lens-note">Angles are in normalized units. The crosshair marks the lens position, not its shadow. Weak-field, thin point-mass lens with fixed distances: no Kerr spin, photon ring, horizon image or time delays. <a href="https://arxiv.org/abs/astro-ph/9606001">Lensing model reference</a>.</p>
            </section>`;
        const figureCanvases = Array.from(host.querySelectorAll('canvas'));
        const [plain, bent] = figureCanvases;
        const views = figureCanvases.map(canvas => {
            const ctx = canvas.getContext('2d');
            return { ctx, frame: ctx.createImageData(WIDTH, HEIGHT) };
        });
        const inputs = Object.fromEntries(Array.from(host.querySelectorAll('input'), input => [input.dataset.pos, input]));
        const align = host.querySelector('[data-lens-align]'), play = host.querySelector('[data-lens-play]');
        const status = host.querySelector('[data-lens-status]');
        const win = host.ownerDocument.defaultView;
        const sky = makeSky(host.ownerDocument);
        const state = { x: -0.75, y: 0.30, mass: 1, animation: null, redraw: null };
        let lastRendered = -Infinity;
        drawFrame(views[0].ctx, views[0].frame, sky, 0, 0, 0);

        function marker(ctx) {
            const x = state.x * SCALE + WIDTH / 2, y = state.y * SCALE + HEIGHT / 2;
            ctx.beginPath();
            ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y); ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y);
            ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3); ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9);
            ctx.lineWidth = 3; ctx.strokeStyle = '#070914'; ctx.stroke();
            ctx.lineWidth = 1; ctx.strokeStyle = '#a1f9ff'; ctx.stroke();
        }
        function render(report = true) {
            views[0].ctx.putImageData(views[0].frame, 0, 0);
            drawFrame(views[1].ctx, views[1].frame, sky, state.x, state.y, state.mass);
            for (const { ctx } of views) marker(ctx);
            if (report) {
                const message = estimateAlignment(state.x, state.y, state.mass)
                    + ` Einstein radius: ${Math.sqrt(state.mass).toFixed(2)} normalized angle units.`;
                if (status.textContent !== message) status.textContent = message;
            }
        }
        function queueRender() {
            if (state.redraw !== null) return;
            state.redraw = win.requestAnimationFrame(() => { state.redraw = null; render(); });
        }
        function sync() {
            inputs.x.value = state.x.toFixed(2);
            inputs.y.value = state.y.toFixed(2);
        }
        function stop() {
            if (state.animation !== null) win.cancelAnimationFrame(state.animation);
            state.animation = null;
            play.textContent = 'Play flyby';
        }
        for (const key of Object.keys(inputs)) {
            inputs[key].addEventListener('input', () => {
                stop(); state[key] = Number(inputs[key].value); queueRender();
            });
        }
        for (const canvas of [plain, bent]) {
            let pointer = null;
            function drag(event) {
                const box = canvas.getBoundingClientRect();
                state.x = Math.max(-X_MAX, Math.min(X_MAX, ((event.clientX - box.left) * WIDTH / box.width - WIDTH / 2) / SCALE));
                state.y = Math.max(-Y_MAX, Math.min(Y_MAX, ((event.clientY - box.top) * HEIGHT / box.height - HEIGHT / 2) / SCALE));
                sync(); queueRender();
            }
            canvas.addEventListener('pointerdown', event => {
                if (pointer !== null || event.button !== 0) return;
                stop(); pointer = event.pointerId; canvas.setPointerCapture(pointer); drag(event);
            });
            canvas.addEventListener('pointermove', event => { if (event.pointerId === pointer) drag(event); });
            for (const end of ['lostpointercapture', 'pointercancel', 'pointerup']) {
                canvas.addEventListener(end, event => { if (event.pointerId === pointer) pointer = null; });
            }
        }
        align.addEventListener('click', () => { stop(); state.x = state.y = 0; sync(); render(); });
        play.addEventListener('click', () => {
            if (state.animation !== null) { stop(); render(); return; }
            const start = win.performance.now(), duration = 7000;
            play.textContent = 'Pause flyby'; status.textContent = 'Flyby playing. Watch the arcs stretch as the lens crosses the galaxy.';
            lastRendered = -Infinity;
            function tick(now) {
                const fraction = Math.min(1, (now - start) / duration);
                if (now - lastRendered >= 33 || fraction === 1) {
                    state.x = -3.3 + fraction * 6.6;
                    state.y = 0.12 * state.x + 0.03;
                    sync(); render(false); lastRendered = now;
                }
                if (fraction < 1) state.animation = win.requestAnimationFrame(tick);
                else { stop(); render(); }
            }
            state.animation = win.requestAnimationFrame(tick);
        });

        const observer = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(() => {
            // The fixed pixel grid and units stay identical across the two panels.
            // A previously hidden lab may become visible again before a rerender.
            if (state.animation === null) queueRender();
        }) : null;
        if (observer) observer.observe(host);
        render();
        return function cleanup() {
            stop(); if (observer) observer.disconnect();
            if (state.redraw !== null) win.cancelAnimationFrame(state.redraw);
            host.replaceChildren();
        };
    }

    return { mount, mapToSource, galaxyAt, estimateAlignment };
});
