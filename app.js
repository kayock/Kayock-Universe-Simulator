/* Kayock Universe Simulator v1.0.0 - UI Controller */

(function() {
    'use strict';

    // Constants
    const AU = 1.496e11; // meters in 1 AU
    const EM = 3.844e8;  // meters in 1 Earth-Moon distance
    const G = UniversePhysics.G;
    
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

    // State
    let bodies = [];
    let originalBodies = [];
    let isPlaying = false;
    let currentTime = 0;
    let elapsedTime = 0;
    let lastFrameTime = 0;
    let zoom = 1;
    let panX = 0, panY = 0;
    let isPanning = false;
    let panStartX = 0, panStartY = 0;
    let selectedBody = null;
    let trails = [];
    let maxTrailLength = 100;
    let initialFitDone = false;
    let editBodyId = null;
    let simulationStartBodies = [];

    // Timestep config
    const BASE_DT = 1000; // 1 second base timestep
    const MAX_SUBSTEPS = 20;
    let currentPreset = 'solar';
    let presetTimestep = BASE_DT;

    // DOM-safe text
    function safeText(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div;
    }

    function showError(msg) {
        errorDisplay.classList.remove('hidden');
        errorDisplay.textContent = msg;
        setTimeout(() => errorDisplay.classList.add('hidden'), 5000);
    }

    // Canvas sizing
    function resizeCanvas() {
        const container = canvas.parentElement;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Body management
    function updateBodyList() {
        bodyItems.innerHTML = '';
        bodies.forEach(body => {
            const li = document.createElement('li');
            li.dataset.id = body.id;
            li.className = body.id === selectedBody ? 'active' : '';
            li.innerHTML = `<span class="body-name">${safeText(body.name).textContent}</span>
                           <span class="body-mass">${body.mass.toExponential(2)} kg</span>`;
            li.addEventListener('click', () => selectBody(body.id));
            bodyItems.appendChild(li);
        });
    }

    function selectBody(id) {
        selectedBody = id;
        updateBodyList();
        const body = bodies.find(b => b.id === id);
        if (body) {
            followBody(body);
        }
    }

    function followBody(body) {
        if (!body) return;
        panX = -body.x * zoom;
        panY = -body.y * zoom;
        draw();
    }

    // Fit to view
    function fitToView() {
        if (bodies.length === 0) return;
        
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let maxRadius = 0;
        
        bodies.forEach(b => {
            minX = Math.min(minX, b.x - b.radius);
            maxX = Math.max(maxX, b.x + b.radius);
            minY = Math.min(minY, b.y - b.radius);
            maxY = Math.max(maxY, b.y + b.radius);
            maxRadius = Math.max(maxRadius, b.radius * 1e-3); // visible radius factor
        });
        
        const width = maxX - minX;
        const height = maxY - minY;
        const margin = 0.1;
        
        const scaleX = (canvas.width * (1 - margin)) / width;
        const scaleY = (canvas.height * (1 - margin)) / height;
        zoom = Math.min(scaleX, scaleY) * 0.95;
        
        panX = -((minX + maxX) / 2) * zoom;
        panY = -((minY + maxY) / 2) * zoom;
        
        initialFitDone = true;
        draw();
    }

    // Drawing
    function clear() {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function drawTrails() {
        if (trails.length < 2) return;
        
        ctx.strokeStyle = 'rgba(100, 150, 255, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        
        for (let i = 0; i < trails.length - 1; i++) {
            const x1 = trails[i].x * zoom + panX + canvas.width / 2;
            const y1 = trails[i].y * zoom + panY + canvas.height / 2;
            const x2 = trails[i + 1].x * zoom + panX + canvas.width / 2;
            const y2 = trails[i + 1].y * zoom + panY + canvas.height / 2;
            ctx.moveTo(x1, y2);
            ctx.lineTo(x2, y2);
        }
        ctx.stroke();
    }

    function drawBodies() {
        bodies.forEach(body => {
            const x = body.x * zoom + panX + canvas.width / 2;
            const y = body.y * zoom + panY + canvas.height / 2;
            const radius = Math.max(2, Math.min(20, body.radius * zoom * 1e-6));
            
            // Body
            ctx.fillStyle = body.color || '#4d9de0';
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
        clear();
        drawTrails();
        drawBodies();
    }

    // Simulation
    function getTimestep() {
        // Earth-Moon needs smaller timestep
        if (currentPreset === 'earthMoon') {
            return BASE_DT / 100;
        }
        return BASE_DT;
    }

    function stepSimulation() {
        const dt = getTimestep() * timeScaleInput.valueAsNumber;
        const subSteps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.floor(16 / Math.max(1, dt / 1000))));
        const actualDt = dt / subSteps;
        
        for (let i = 0; i < subSteps; i++) {
            try {
                const opts = {
                    softening: 1e6,
                    collisions: collisionsToggle.checked
                };
                bodies = UniversePhysics.step(bodies, actualDt, opts);
            } catch (e) {
                showError('Simulation error: ' + e.message);
                return false;
            }
        }
        
        currentTime += dt;
        return true;
    }

    function updateDisplay() {
        timeDisplay.textContent = `Time: ${currentTime.toExponential(3)} s | Elapsed: ${elapsedTime.toFixed(2)} s`;
        
        try {
            const energy = UniversePhysics.energy(bodies);
            const momentum = UniversePhysics.momentum(bodies);
            const initialEnergy = UniversePhysics.energy(simulationStartBodies).total;
            const drift = initialEnergy !== 0 ? Math.abs((energy.total - initialEnergy) / initialEnergy) * 100 : 0;
            energyDisplay.textContent = `Energy: ${energy.total.toExponential(3)} | Drift: ${drift.toFixed(4)}% | Momentum: (${momentum.x.toExponential(2)}, ${momentum.y.toExponential(2)})`;
        } catch (e) {
            energyDisplay.textContent = 'Energy: -- | Drift: -- | Momentum: --';
        }
    }

    function loop(timestamp) {
        if (!lastFrameTime) lastFrameTime = timestamp;
        const frameTime = timestamp - lastFrameTime;
        lastFrameTime = timestamp;
        elapsedTime += frameTime;
        
        if (isPlaying) {
            if (!stepSimulation()) {
                isPlaying = false;
                btnPlay.textContent = '▶';
            }
        }
        
        // Update trails
        trails.push({x: bodies[0]?.x || 0, y: bodies[0]?.y || 0});
        if (trails.length > maxTrailLength) trails.shift();
        
        draw();
        updateDisplay();
        
        requestAnimationFrame(loop);
    }

    // Preset handling
    function loadPreset(name) {
        try {
            bodies = UniversePhysics.preset(name);
            simulationStartBodies = JSON.parse(JSON.stringify(bodies));
            currentTime = 0;
            elapsedTime = 0;
            lastFrameTime = 0;
            trails = [];
            selectedBody = null;
            initialFitDone = false;
            updateBodyList();
            fitToView();
        } catch (e) {
            showError('Failed to load preset: ' + e.message);
        }
    }

    // Event handlers
    btnPlay.addEventListener('click', () => {
        isPlaying = !isPlaying;
        btnPlay.textContent = isPlaying ? '⏸' : '▶';
    });

    btnReset.addEventListener('click', () => {
        loadPreset(currentPreset);
    });

    btnFit.addEventListener('click', fitToView);

    presetSelect.addEventListener('change', () => {
        currentPreset = presetSelect.value;
        loadPreset(currentPreset);
    });

    timeScaleInput.addEventListener('input', () => {
        if (timeScaleInput.valueAsNumber < 0.01) timeScaleInput.valueAsNumber = 0.01;
        if (timeScaleInput.valueAsNumber > 100) timeScaleInput.valueAsNumber = 100;
    });

    btnAddBody.addEventListener('click', () => {
        if (!newBodyName.value.trim()) {
            showError('Body name required');
            return;
        }
        
        const newBody = {
            id: 'body_' + Date.now(),
            name: newBodyName.value.trim(),
            mass: newBodyMass.valueAsNumber || 1e24,
            radius: newBodyRadius.valueAsNumber || 1e6,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            color: '#4d9de0'
        };
        
        try {
            bodies = UniversePhysics.validateBodies([...bodies, newBody]);
            simulationStartBodies = JSON.parse(JSON.stringify(bodies));
            updateBodyList();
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
                bodies = UniversePhysics.validateBodies(data);
                simulationStartBodies = JSON.parse(JSON.stringify(bodies));
                currentTime = 0;
                elapsedTime = 0;
                trails = [];
                selectedBody = null;
                updateBodyList();
                fitToView();
            } catch (e) {
                showError('Invalid JSON: ' + e.message);
            }
        };
        reader.readAsText(file);
        jsonLoader.value = '';
    });

    // Edit modal
    function openEditModal(id) {
        const body = bodies.find(b => b.id === id);
        if (!body) return;
        
        editBodyId = id;
        editTitle.textContent = `Edit ${body.name}`;
        editName.value = body.name;
        editMass.value = body.mass;
        editRadius.value = body.radius;
        editX.value = body.x;
        editY.value = body.y;
        editVx.value = body.vx;
        editVy.value = body.vy;
        editColor.value = body.color || '#4d9de0';
        
        editModal.classList.remove('hidden');
    }

    function closeEditModal() {
        editModal.classList.add('hidden');
        editBodyId = null;
    }

    bodyItems.addEventListener('dblclick', (e) => {
        const li = e.target.closest('li');
        if (li) {
            openEditModal(li.dataset.id);
        }
    });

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
            const index = bodies.findIndex(b => b.id === editBodyId);
            bodies[index] = updated;
            bodies = UniversePhysics.validateBodies(bodies);
            updateBodyList();
            closeEditModal();
        } catch (e) {
            showError(e.message);
        }
    });

    btnCancelEdit.addEventListener('click', closeEditModal);

    // Mouse events for pan
    canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        isPanning = true;
        panStartX = e.offsetX;
        panStartY = e.offsetY;
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!isPanning) return;
        const dx = (e.offsetX - panStartX) / zoom;
        const dy = (e.offsetY - panStartY) / zoom;
        panX -= dx * zoom;
        panY -= dy * zoom;
        panStartX = e.offsetX;
        panStartY = e.offsetY;
        draw();
    });

    canvas.addEventListener('mouseup', () => { isPanning = false; });
    canvas.addEventListener('mouseleave', () => { isPanning = false; });

    // Mouse wheel for zoom
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = 1.1;
        const zoomFactor = e.deltaY < 0 ? delta : 1 / delta;
        
        const mouseX = (e.offsetX - canvas.width / 2 - panX) / zoom;
        const mouseY = (e.offsetY - canvas.height / 2 - panY) / zoom;
        
        zoom *= zoomFactor;
        zoom = Math.max(0.001, Math.min(1000, zoom));
        
        panX = -mouseX * zoom;
        panY = -mouseY * zoom;
        
        draw();
    });

    // Initialize
    loadPreset('solar');
    requestAnimationFrame(loop);

})();