/* Kayock Universe Simulator v1.1.0 - UI Controller */

(function() {
    'use strict';

    // UI Elements
    const canvas = document.getElementById('universe-canvas');
    const ctx = canvas.getContext('2d');
    const btnPlay = document.getElementById('btn-play');
    const btnReset = document.getElementById('btn-reset');
    const btnFit = document.getElementById('btn-fit');
    const presetSelect = document.getElementById('preset-select');
    const timeScaleInput = document.getElementById('time-scale');
    const collisionsToggle = document.getElementById('collisions-toggle');
    const timeDisplay = document.getElementById('time-display');
    const energyDisplay = document.getElementById('energy-display');
    const bodyItems = document.getElementById('body-items');
    const btnAddBody = document.getElementById('btn-add-body');
    const newBodyName = document.getElementById('new-body-name');
    const newBodyMass = document.getElementById('new-body-mass');
    const newBodyRadius = document.getElementById('new-body-radius');
    const btnSaveJson = document.getElementById('btn-save-json');
    const btnLoadJson = document.getElementById('btn-load-json');
    const jsonLoader = document.getElementById('json-loader');
    const errorDisplay = document.getElementById('error-display');
    const editModal = document.getElementById('edit-modal');
    const editTitle = document.getElementById('edit-title');
    const editName = document.getElementById('edit-name');
    const editMass = document.getElementById('edit-mass');
    const editRadius = document.getElementById('edit-radius');
    const editX = document.getElementById('edit-x');
    const editY = document.getElementById('edit-y');
    const editVx = document.getElementById('edit-vx');
    const editVy = document.getElementById('edit-vy');
    const editColor = document.getElementById('edit-color');
    const btnSaveEdit = document.getElementById('btn-save-edit');
    const btnCancelEdit = document.getElementById('btn-cancel-edit');

    const btnTrack = document.getElementById('btn-track');
    const btnEditBody = document.getElementById('btn-edit-body');
    const btnRemoveBody = document.getElementById('btn-remove-body');
    const trailsToggle = document.getElementById('trails-toggle');
    const SOFTENING = 1e6;
    const MAX_SUBSTEPS = 20;
    const MAX_TRAIL_LENGTH = 100;
    const MIN_ZOOM = 1e-18;
    const MAX_ZOOM = 1e3;
    let bodies = [];
    let isPlaying = false;
    let currentTime = 0;
    let elapsedTime = 0;
    let lastFrameTime = null;
    let lastDisplayTime = 0;
    let frameRequest = null;
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let pointer = null;
    let selectedBody = null;
    let tracking = false;
    const trails = new Map();
    let editBodyId = null;
    let initialEnergy = 0;
    let errorTimer;

    function showError(msg) {
        clearTimeout(errorTimer);
        errorDisplay.classList.remove('hidden');
        errorDisplay.textContent = msg;
        errorTimer = setTimeout(() => errorDisplay.classList.add('hidden'), 5000);
    }

    function resizeCanvas() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        if (!width || !height || (width === canvas.width && height === canvas.height)) return;
        const ratio = Math.min(width / canvas.width, height / canvas.height);
        canvas.width = width;
        canvas.height = height;
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * ratio));
        panX *= ratio;
        panY *= ratio;
        draw();
    }

    function updateBodyList() {
        bodyItems.replaceChildren();
        for (const body of bodies) {
            const li = document.createElement('li');
            li.classList.toggle('active', body.id === selectedBody);
            const button = document.createElement('button');
            button.type = 'button';
            button.setAttribute('aria-pressed', String(body.id === selectedBody));
            const name = document.createElement('span');
            name.className = 'body-name';
            name.textContent = body.name;
            const mass = document.createElement('span');
            mass.className = 'body-mass';
            mass.textContent = body.mass.toExponential(2) + ' kg';
            button.append(name, mass);
            button.addEventListener('click', () => selectBody(body.id));
            button.addEventListener('dblclick', () => openEditModal(body.id));
            li.appendChild(button);
            bodyItems.appendChild(li);
        }
        updateSelection();
    }

    function updateSelection() {
        btnTrack.disabled = btnEditBody.disabled = !selectedBody;
        btnRemoveBody.disabled = !selectedBody || bodies.length <= 1;
        btnTrack.setAttribute('aria-pressed', String(tracking));
    }

    function selectBody(id) {
        selectedBody = id;
        const rows = Array.from(bodyItems.children);
        bodies.forEach((body, index) => {
            const active = body.id === id;
            rows[index].classList.toggle('active', active);
            rows[index].firstElementChild.setAttribute('aria-pressed', String(active));
        });
        updateSelection();
        draw();
    }

    function stopTracking() {
        tracking = false;
        updateSelection();
    }

    function commitBodies(nextBodies) {
        bodies = UniversePhysics.validateBodies(nextBodies);
        initialEnergy = UniversePhysics.energy(bodies, SOFTENING).total;
        trails.clear();
        updateBodyList();
        updateDisplay();
        draw();
    }

    // Fit to view
    function fitToView() {
        if (bodies.length === 0) return;
        
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        
        bodies.forEach(b => {
            minX = Math.min(minX, b.x - b.radius);
            maxX = Math.max(maxX, b.x + b.radius);
            minY = Math.min(minY, b.y - b.radius);
            maxY = Math.max(maxY, b.y + b.radius);
        });
        
        const width = maxX - minX;
        const height = maxY - minY;
        const margin = 0.1;
        
        const scaleX = (canvas.width * (1 - margin)) / width;
        const scaleY = (canvas.height * (1 - margin)) / height;
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scaleX * 0.95, scaleY * 0.95));
        
        panX = -((minX + maxX) / 2) * zoom;
        panY = -((minY + maxY) / 2) * zoom;
        
        stopTracking();
        draw();
    }

    // Drawing
    function clear() {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function drawTrails() {
        if (!trailsToggle.checked) return;
        ctx.strokeStyle = 'rgba(100, 150, 255, 0.55)';
        ctx.lineWidth = 1;
        for (const points of trails.values()) {
            if (points.length < 2) continue;
            ctx.beginPath();
            points.forEach(({ x, y }, index) => {
                const screenX = x * zoom + panX + canvas.width / 2;
                const screenY = y * zoom + panY + canvas.height / 2;
                if (index === 0) ctx.moveTo(screenX, screenY);
                else ctx.lineTo(screenX, screenY);
            });
            ctx.stroke();
        }
    }

    function visibleRadius(body) {
        return Math.max(5, Math.min(24, body.radius * zoom));
    }

    function bodyPosition(body) {
        return {
            x: body.x * zoom + panX + canvas.width / 2,
            y: body.y * zoom + panY + canvas.height / 2
        };
    }

    function drawBodies() {
        bodies.forEach(body => {
            const { x, y } = bodyPosition(body);
            const radius = visibleRadius(body);
            
            // Body
            ctx.fillStyle = CSS.supports('color', body.color) ? body.color : '#4d9de0';
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            
            // Border for selected
            if (body.id === selectedBody) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            
            // Name (only if visible)
            if (radius > 4) {
                ctx.font = '10px sans-serif';
                ctx.fillStyle = '#fff';
                ctx.textAlign = 'center';
                ctx.fillText(body.name, x, y - radius - 8);
            }
        });
    }

    function draw() {
        if (tracking) {
            const body = bodies.find(item => item.id === selectedBody);
            if (body) {
                panX = -body.x * zoom;
                panY = -body.y * zoom;
            }
        }
        clear();
        drawTrails();
        drawBodies();
    }

    function stepSimulation(frameSeconds) {
        const scale = Number.isFinite(timeScaleInput.valueAsNumber)
            ? Math.max(0.01, Math.min(100, timeScaleInput.valueAsNumber)) : 1;
        const maxDt = presetSelect.value === 'earthMoon' ? 120 : 1000;
        const rate = maxDt * 60;
        const dt = Math.min(rate * scale * frameSeconds, maxDt * MAX_SUBSTEPS);
        if (dt <= 0) return;
        const substeps = Math.ceil(dt / maxDt);
        const options = { softening: SOFTENING, collisions: collisionsToggle.checked };
        let nextBodies = bodies;
        let advancedTime = 0;
        for (let i = 0; i < substeps; i++) {
            nextBodies = UniversePhysics.step(nextBodies, dt / substeps, options);
            advancedTime += dt / substeps;
        }
        if (nextBodies.some(({ x, y, vx, vy }) => ![x, y, vx, vy].every(Number.isFinite))) {
            throw new Error('Model exceeded its numeric range');
        }
        const merged = nextBodies.length !== bodies.length;
        bodies = nextBodies;
        currentTime += advancedTime;
        if (merged) {
            const ids = new Set(bodies.map(body => body.id));
            for (const id of trails.keys()) {
                if (!ids.has(id)) trails.delete(id);
            }
            if (!ids.has(selectedBody)) {
                selectedBody = null;
                tracking = false;
            }
            updateBodyList();
        }
        if (trailsToggle.checked) {
            for (const { id, x, y } of bodies) {
                if (!trails.has(id)) trails.set(id, []);
                const points = trails.get(id);
                points.push({ x, y });
                if (points.length > MAX_TRAIL_LENGTH) points.shift();
            }
        }
    }

    function updateDisplay() {
        timeDisplay.textContent = `Simulated: ${currentTime.toExponential(3)} s | Active wall time: ${elapsedTime.toFixed(2)} s`;
        const energy = UniversePhysics.energy(bodies, SOFTENING).total;
        const momentum = UniversePhysics.momentum(bodies);
        const drift = initialEnergy ? Math.abs((energy - initialEnergy) / initialEnergy) * 100 : 0;
        energyDisplay.textContent = `Energy: ${energy.toExponential(3)} | Drift: ${drift.toFixed(4)}% | Momentum: (${momentum.x.toExponential(2)}, ${momentum.y.toExponential(2)})`;
    }

    function loop(timestamp) {
        frameRequest = null;
        if (!isPlaying) return;
        const frameSeconds = lastFrameTime === null ? 0 : (timestamp - lastFrameTime) / 1000;
        lastFrameTime = timestamp;
        try {
            stepSimulation(Math.min(frameSeconds, 0.1));
            elapsedTime += frameSeconds;
            draw();
            if (timestamp - lastDisplayTime >= 150) {
                updateDisplay();
                lastDisplayTime = timestamp;
            }
            frameRequest = requestAnimationFrame(loop);
        } catch (error) {
            setPlaying(false);
            showError('Simulation error: ' + error.message);
        }
    }

    function setPlaying(playing) {
        isPlaying = playing;
        btnPlay.textContent = playing ? '⏸' : '▶';
        btnPlay.title = playing ? 'Pause' : 'Play';
        btnPlay.setAttribute('aria-label', btnPlay.title);
        lastFrameTime = null;
        if (frameRequest !== null) cancelAnimationFrame(frameRequest);
        frameRequest = playing ? requestAnimationFrame(loop) : null;
        if (!playing && bodies.length) updateDisplay();
    }

    function resetScene(nextBodies) {
        const validBodies = UniversePhysics.validateBodies(nextBodies);
        setPlaying(false);
        selectedBody = null;
        tracking = false;
        currentTime = elapsedTime = 0;
        commitBodies(validBodies);
        fitToView();
    }

    function loadPreset() {
        resetScene(UniversePhysics.preset(presetSelect.value));
    }

    btnPlay.addEventListener('click', () => {
        const scale = timeScaleInput.valueAsNumber;
        if (!isPlaying && (!Number.isFinite(scale) || scale < 0.01 || scale > 100)) {
            showError('Enter a time scale from 0.01 to 100.');
            return;
        }
        setPlaying(!isPlaying);
    });
    btnReset.addEventListener('click', loadPreset);
    btnFit.addEventListener('click', fitToView);
    presetSelect.addEventListener('change', loadPreset);
    timeScaleInput.addEventListener('change', () => {
        const value = timeScaleInput.valueAsNumber;
        timeScaleInput.value = Number.isFinite(value) ? Math.max(0.01, Math.min(100, value)) : 1;
    });
    trailsToggle.addEventListener('change', () => {
        if (!trailsToggle.checked) trails.clear();
        draw();
    });
    btnTrack.addEventListener('click', () => {
        tracking = !tracking;
        updateSelection();
        draw();
    });
    btnEditBody.addEventListener('click', () => openEditModal(selectedBody));
    btnRemoveBody.addEventListener('click', () => {
        if (bodies.length <= 1) return;
        const remaining = bodies.filter(body => body.id !== selectedBody);
        selectedBody = null;
        tracking = false;
        commitBodies(remaining);
    });

    btnAddBody.addEventListener('click', () => {
        if (!newBodyName.value.trim()) {
            showError('Body name required');
            return;
        }
        
        const newBody = {
            id: 'body_' + Date.now() + '_' + Math.random().toString(36).slice(2),
            name: newBodyName.value.trim(),
            mass: newBodyMass.value === '' && !newBodyMass.validity.badInput ? 1e24 : newBodyMass.valueAsNumber,
            radius: newBodyRadius.value === '' && !newBodyRadius.validity.badInput ? 1e6 : newBodyRadius.valueAsNumber,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            color: '#4d9de0'
        };
        
        try {
            commitBodies([...bodies, newBody]);
            newBodyName.value = '';
            newBodyMass.value = '';
            newBodyRadius.value = '';
            fitToView();
        } catch (e) {
            showError(e.message);
        }
    });

    // JSON import/export
    btnSaveJson.addEventListener('click', () => {
        const data = JSON.stringify(bodies, null, 2);
        const blob = new Blob([data], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bodies.json';
        a.click();
        URL.revokeObjectURL(url);
    });

    btnLoadJson.addEventListener('click', () => jsonLoader.click());

    jsonLoader.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const data = JSON.parse(evt.target.result);
                resetScene(data);
            } catch (e) {
                showError('Invalid JSON: ' + e.message);
            }
        };
        reader.onerror = () => showError('Unable to read the JSON file.');
        reader.readAsText(file);
        jsonLoader.value = '';
    });

    // Edit modal
    function openEditModal(id) {
        const body = bodies.find(b => b.id === id);
        if (!body) return;
        
        setPlaying(false);
        editBodyId = id;
        editTitle.textContent = `Edit ${body.name}`;
        editName.value = body.name;
        editMass.value = body.mass;
        editRadius.value = body.radius;
        editX.value = body.x;
        editY.value = body.y;
        editVx.value = body.vx;
        editVy.value = body.vy;
        editColor.value = /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : '#4d9de0';
        
        editModal.classList.remove('hidden');
    }

    function closeEditModal() {
        editModal.classList.add('hidden');
        editBodyId = null;
    }

    btnSaveEdit.addEventListener('click', () => {
        if (!editBodyId) return;
        
        const updated = {
            id: editBodyId,
            name: editName.value.trim() || 'Unnamed',
            mass: editMass.valueAsNumber,
            radius: editRadius.valueAsNumber,
            x: editX.valueAsNumber,
            y: editY.valueAsNumber,
            vx: editVx.valueAsNumber,
            vy: editVy.valueAsNumber,
            color: editColor.value
        };
        
        try {
            commitBodies(bodies.map(body => body.id === editBodyId ? updated : body));
            closeEditModal();
        } catch (e) {
            showError(e.message);
        }
    });

    btnCancelEdit.addEventListener('click', closeEditModal);

    canvas.addEventListener('pointerdown', event => {
        if (event.button !== 0 || pointer) return;
        pointer = { id: event.pointerId, x: event.offsetX, y: event.offsetY, moved: false };
        canvas.setPointerCapture(event.pointerId);
    });

    canvas.addEventListener('pointermove', event => {
        if (pointer?.id !== event.pointerId) return;
        const dx = event.offsetX - pointer.x;
        const dy = event.offsetY - pointer.y;
        if (!pointer.moved && Math.hypot(dx, dy) < 4) return;
        if (tracking) stopTracking();
        panX += dx;
        panY += dy;
        pointer.x = event.offsetX;
        pointer.y = event.offsetY;
        pointer.moved = true;
        draw();
    });

    canvas.addEventListener('pointerup', event => {
        if (pointer?.id !== event.pointerId) return;
        if (!pointer.moved) {
            const body = bodies.slice().reverse().find(item => {
                const { x, y } = bodyPosition(item);
                return Math.hypot(event.offsetX - x, event.offsetY - y) <= Math.max(10, visibleRadius(item));
            });
            if (body) selectBody(body.id);
        }
        pointer = null;
    });
    canvas.addEventListener('lostpointercapture', () => { pointer = null; });

    function zoomAt(factor, x = canvas.width / 2, y = canvas.height / 2) {
        const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
        const ratio = next / zoom;
        const dx = x - canvas.width / 2;
        const dy = y - canvas.height / 2;
        panX = dx - (dx - panX) * ratio;
        panY = dy - (dy - panY) * ratio;
        zoom = next;
        draw();
    }

    canvas.addEventListener('wheel', event => {
        event.preventDefault();
        zoomAt(event.deltaY < 0 ? 1.1 : 1 / 1.1, event.offsetX, event.offsetY);
    }, { passive: false });
    document.getElementById('zoom-in').addEventListener('click', () => zoomAt(1.25));
    document.getElementById('zoom-out').addEventListener('click', () => zoomAt(1 / 1.25));

    document.addEventListener('visibilitychange', () => { lastFrameTime = null; });
    resizeCanvas();
    loadPreset();
    new ResizeObserver(resizeCanvas).observe(canvas);
})();
