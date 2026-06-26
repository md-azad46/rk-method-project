// ==================== GLOBAL VARIABLES ====================
let comparisonChart = null;
let errorChart = null;
let currentData = { xs: [], rk2: [], rk4: [], exact: [] };

// ==================== NUMERICAL METHODS ====================
function rk2Solve(f, x0, y0, xend, h) {
    let xs = [x0], ys = [y0];
    let x = x0, y = y0;
    while(x < xend - 1e-12) {
        let step = Math.min(h, xend - x);
        let k1 = f(x, y);
        let k2 = f(x + step/2, y + step/2 * k1);
        y = y + step * k2;
        x = x + step;
        xs.push(x); ys.push(y);
    }
    return {xs, ys};
}

function rk4Solve(f, x0, y0, xend, h) {
    let xs = [x0], ys = [y0];
    let x = x0, y = y0;
    while(x < xend - 1e-12) {
        let step = Math.min(h, xend - x);
        let k1 = f(x, y);
        let k2 = f(x + step/2, y + step/2 * k1);
        let k3 = f(x + step/2, y + step/2 * k2);
        let k4 = f(x + step, y + step * k3);
        y = y + step/6 * (k1 + 2*k2 + 2*k3 + k4);
        x = x + step;
        xs.push(x); ys.push(y);
    }
    return {xs, ys};
}

function rk4Ref(f, x0, y0, xend, steps) {
    let h = (xend - x0) / steps;
    let xs = [x0], ys = [y0];
    let x = x0, y = y0;
    for(let i = 0; i < steps; i++) {
        let k1 = f(x, y);
        let k2 = f(x + h/2, y + h/2 * k1);
        let k3 = f(x + h/2, y + h/2 * k2);
        let k4 = f(x + h, y + h * k3);
        y = y + h/6 * (k1 + 2*k2 + 2*k3 + k4);
        x = x + h;
        xs.push(x); ys.push(y);
    }
    return {xs, ys};
}

function interpolateRef(ref, xs_target) {
    return xs_target.map(x => {
        let idx = ref.xs.findIndex(xr => xr >= x);
        if(idx === -1) return ref.ys[ref.ys.length-1];
        if(idx === 0) return ref.ys[0];
        let x1 = ref.xs[idx-1], x2 = ref.xs[idx];
        let y1 = ref.ys[idx-1], y2 = ref.ys[idx];
        let t = (x - x1) / (x2 - x1);
        return y1 + t * (y2 - y1);
    });
}

// ==================== EXAMPLES ====================
const examples = [
    {
        name: "📐 Linear ODE",
        eq: "dy/dx = x + y",
        f: (x,y) => x + y,
        x0: 0, y0: 1, xEnd: 2,
        fStr: "x+y",
        exact: "2*Math.exp(x)-x-1",
        gain: "RK4 ~100× better"
    },
    {
        name: "📉 Exponential Decay",
        eq: "dy/dx = -2y",
        f: (x,y) => -2*y,
        x0: 0, y0: 1, xEnd: 2,
        fStr: "-2*y",
        exact: "Math.exp(-2*x)",
        gain: "RK4 ~50× better"
    },
    {
        name: "🌀 Oscillatory",
        eq: "dy/dx = -y + sin(x)",
        f: (x,y) => -y + Math.sin(x),
        x0: 0, y0: 0, xEnd: 4,
        fStr: "-y + Math.sin(x)",
        exact: "0.5*(Math.sin(x)-Math.cos(x)) + 0.5*Math.exp(-x)",
        gain: "RK4 ~30× better"
    },
    {
        name: "📈 Logistic Growth",
        eq: "dy/dx = y(1-y/10)",
        f: (x,y) => y*(1-y/10),
        x0: 0, y0: 1, xEnd: 5,
        fStr: "y*(1-y/10)",
        exact: "10/(1+9*Math.exp(-x))",
        gain: "RK4 ~40× better"
    },
    {
        name: "🔥 Rapid Growth",
        eq: "dy/dx = 2xy",
        f: (x,y) => 2*x*y,
        x0: 0, y0: 1, xEnd: 2,
        fStr: "2*x*y",
        exact: "Math.exp(x*x)",
        gain: "RK4 ~60× better"
    },
    {
        name: "🌊 Nonlinear Resonance",
        eq: "dy/dx = -5y + 0.5y² + 20·sin(8x)",
        f: (x,y) => -5*y + 0.5*y*y + 20*Math.sin(8*x),
        x0: 0, y0: 0.2, xEnd: 2.5,
        fStr: "-5*y + 0.5*y*y + 20*Math.sin(8*x)",
        exact: null,
        gain: "⭐ RK4 ~35% better"
    }
];

let currentEx = examples[0];

// ==================== BUILD EXAMPLE BUTTONS ====================
function buildExampleButtons() {
    let container = document.getElementById('exampleList');
    if (!container) {
        console.error('exampleList container not found!');
        return;
    }
    container.innerHTML = '';
    
    examples.forEach((ex, idx) => {
        let btn = document.createElement('button');
        btn.className = 'example-btn' + (idx === 0 ? ' active' : '');
        btn.innerHTML = `
            <div class="ex-name">${ex.name}</div>
            <div class="ex-eq">${ex.eq}</div>
            <div class="ex-gain">${ex.gain}</div>
        `;
        btn.onclick = function() {
            loadExample(idx);
        };
        container.appendChild(btn);
    });
    
    console.log('Example buttons built successfully!');
}

// ==================== LOAD EXAMPLE ====================
function loadExample(idx) {
    currentEx = examples[idx];
    document.querySelectorAll('.example-btn').forEach((btn,i) => {
        if(i === idx) btn.classList.add('active');
        else btn.classList.remove('active');
    });

    document.getElementById('customF').value = currentEx.fStr;
    document.getElementById('customExact').value = currentEx.exact || '';
    document.getElementById('cx0').value = currentEx.x0;
    document.getElementById('cy0').value = currentEx.y0;
    document.getElementById('cxEnd').value = currentEx.xEnd;
    document.getElementById('csteps').value = 20;

    let h = (currentEx.xEnd - currentEx.x0) / 20;
    setTimeout(() => computeAndRender(currentEx, h, currentEx.exact), 100);
}

// ==================== RUN CUSTOM ====================
function runCustom() {
    let fStr = document.getElementById('customF').value;
    let exactStr = document.getElementById('customExact').value;
    let x0 = parseFloat(document.getElementById('cx0').value);
    let y0 = parseFloat(document.getElementById('cy0').value);
    let xend = parseFloat(document.getElementById('cxEnd').value);
    let steps = parseInt(document.getElementById('csteps').value);
    let h = (xend - x0) / steps;

    let f;
    try { 
        f = new Function('x', 'y', 'return (' + fStr + ')'); 
    } catch(e) { 
        alert('Invalid function: ' + e.message); 
        return; 
    }

    let customEx = {
        name: "Custom ODE",
        eq: fStr,
        f: f,
        x0: x0, y0: y0, xEnd: xend,
        fStr: fStr,
        exact: exactStr,
        gain: "Custom"
    };
    currentEx = customEx;
    computeAndRender(currentEx, h, exactStr);
    document.querySelectorAll('.example-btn').forEach(btn => btn.classList.remove('active'));
}

// ==================== COMPUTE & RENDER ====================
function computeAndRender(ex, h, exactStr) {
    console.log("Computing...", ex.name);
    
    let rk2 = rk2Solve(ex.f, ex.x0, ex.y0, ex.xEnd, h);
    let rk4 = rk4Solve(ex.f, ex.x0, ex.y0, ex.xEnd, h);
    
    let xs = rk2.xs;
    let rk2Ys = rk2.ys;
    let rk4Ys = rk4.ys;
    
    let exactYs = null;
    if (exactStr && exactStr.trim() !== "") {
        try {
            const exactFn = new Function('x', 'return (' + exactStr + ')');
            exactYs = xs.map(x => exactFn(x));
        } catch(e) { exactYs = null; }
    }
    
    let reference;
    if (exactYs) {
        reference = exactYs;
    } else {
        let refFine = rk4Ref(ex.f, ex.x0, ex.y0, ex.xEnd, 5000);
        reference = interpolateRef(refFine, xs);
    }

    if (!reference || reference.length === 0) {
        let refFine = rk4Ref(ex.f, ex.x0, ex.y0, ex.xEnd, 5000);
        reference = interpolateRef(refFine, xs);
    }

    currentData = { 
        xs: xs.slice(), 
        rk2: rk2Ys.slice(), 
        rk4: rk4Ys.slice(), 
        exact: reference.slice() 
    };

    let rk2Err = Math.abs(rk2Ys[rk2Ys.length-1] - reference[reference.length-1]);
    let rk4Err = Math.abs(rk4Ys[rk4Ys.length-1] - reference[reference.length-1]);
    let finalX = xs[xs.length-1];
    
    document.getElementById('rk2Result').innerHTML = `y(${finalX.toFixed(3)}) = ${rk2Ys[rk2Ys.length-1].toFixed(6)}`;
    document.getElementById('rk4Result').innerHTML = `y(${finalX.toFixed(3)}) = ${rk4Ys[rk4Ys.length-1].toFixed(6)}`;
    document.getElementById('exactResult').innerHTML = reference ? `y(${finalX.toFixed(3)}) = ${reference[reference.length-1].toFixed(6)}` : '—';
    
    document.getElementById('rk2Error').innerHTML = `Error: ${rk2Err.toExponential(4)}`;
    document.getElementById('rk4Error').innerHTML = `Error: ${rk4Err.toExponential(4)}`;

    document.getElementById('comparisonText').innerHTML = `
        📊 RK4 is <strong style="color:#4ecdc4;font-size:1.2rem;">${(rk2Err/rk4Err).toFixed(1)}×</strong> more accurate than RK2!
    `;
    
    document.getElementById('statsGrid').innerHTML = `
        <div class="stat-item"><div class="label">RK2 Error</div><div class="value rk2-worse">${rk2Err.toExponential(4)}</div></div>
        <div class="stat-item"><div class="label">RK4 Error</div><div class="value rk4-best">${rk4Err.toExponential(4)}</div></div>
        <div class="stat-item"><div class="label">RK4 vs RK2</div><div class="value rk4-best">${(rk2Err/rk4Err).toFixed(1)}× better</div></div>
        <div class="stat-item"><div class="label">Step Size (h)</div><div class="value">${h}</div></div>
    `;

    document.getElementById('winnerBanner').innerHTML = `
        🏆 <span style="color:#4ecdc4;">RK4</span> is <strong>${(rk2Err/rk4Err).toFixed(1)}×</strong> more accurate than <span style="color:#ff6b6b;">RK2</span>!
    `;

    drawComparisonGraph();
    drawErrorGraph();
    updateDataTable();
}

// ==================== GRAPH FUNCTIONS ====================
function drawComparisonGraph() {
    const ctx = document.getElementById('mainChart');
    if (!ctx) {
        console.error('mainChart canvas not found!');
        return;
    }
    const context = ctx.getContext('2d');
    if (comparisonChart) { comparisonChart.destroy(); comparisonChart = null; }

    if (!currentData.xs || currentData.xs.length === 0) {
        console.warn('No data to draw comparison graph');
        return;
    }

    let datasets = [
        {
            label: 'RK2 (2nd Order)',
            data: currentData.rk2 || [],
            borderColor: '#ff6b6b',
            borderWidth: 2,
            pointRadius: 4,
            pointBackgroundColor: '#ff6b6b',
            pointHoverRadius: 8,
            tension: 0.1,
            fill: false
        },
        {
            label: '⭐ RK4 (4th Order) — BEST',
            data: currentData.rk4 || [],
            borderColor: '#4ecdc4',
            borderWidth: 4,
            pointRadius: 5,
            pointBackgroundColor: '#4ecdc4',
            pointHoverRadius: 10,
            tension: 0.1,
            fill: false
        }
    ];

    if (currentData.exact && currentData.exact.length > 0) {
        datasets.push({
            label: 'Exact Solution',
            data: currentData.exact,
            borderColor: '#ffe66d',
            borderWidth: 2,
            borderDash: [8, 4],
            pointRadius: 3,
            pointBackgroundColor: '#ffe66d',
            pointHoverRadius: 8,
            tension: 0.1,
            fill: false
        });
    }

    comparisonChart = new Chart(context, {
        type: 'line',
        data: { 
            labels: currentData.xs.map(x => x.toFixed(4)), 
            datasets: datasets 
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            interaction: {
                mode: 'nearest',
                intersect: true,
                axis: 'x'
            },
            plugins: {
                legend: { 
                    position: 'top', 
                    labels: { 
                        color: '#e0e0e0', 
                        font: { size: 12, weight: 'bold' },
                        usePointStyle: true,
                        pointStyle: 'line'
                    } 
                },
                title: {
                    display: true,
                    text: 'RK2 vs RK4 vs Exact — Hover points to see values!',
                    color: '#4ecdc4',
                    font: { size: 16, weight: 'bold' }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + context.parsed.y.toFixed(6);
                        },
                        afterBody: function(tooltipItems) {
                            if (!tooltipItems || tooltipItems.length === 0) return '';
                            let xVal = tooltipItems[0].parsed.x;
                            let index = tooltipItems[0].dataIndex;
                            if (index >= currentData.rk2.length) return '';
                            
                            let rk2Val = currentData.rk2[index] || 0;
                            let rk4Val = currentData.rk4[index] || 0;
                            let exactVal = currentData.exact[index] || 0;
                            let err = Math.abs(rk4Val - exactVal);
                            
                            document.getElementById('ttX').textContent = xVal.toFixed(4);
                            document.getElementById('ttRK2').textContent = rk2Val.toFixed(6);
                            document.getElementById('ttRK4').textContent = rk4Val.toFixed(6);
                            document.getElementById('ttExact').textContent = exactVal.toFixed(6);
                            document.getElementById('ttError').textContent = err.toExponential(4);
                            document.getElementById('tooltipBox').classList.add('show');
                            
                            return '';
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'x →', color: '#b8c6db' },
                    ticks: { color: '#b8c6db' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                y: {
                    title: { display: true, text: 'y ↑', color: '#b8c6db' },
                    ticks: { color: '#b8c6db' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                }
            }
        }
    });
}

function drawErrorGraph() {
    const ctx = document.getElementById('errorChart');
    if (!ctx) {
        console.error('errorChart canvas not found!');
        return;
    }
    const context = ctx.getContext('2d');
    if (errorChart) { errorChart.destroy(); errorChart = null; }

    if (!currentData.exact || currentData.exact.length === 0 || !currentData.xs || currentData.xs.length === 0) {
        context.fillStyle = '#e0e0e0';
        context.font = '16px Arial';
        context.textAlign = 'center';
        context.fillText('Enter exact solution to view error analysis', context.canvas.width/2, 200);
        return;
    }

    let rk2Errors = currentData.rk2.map((y,i) => Math.max(Math.abs(y - currentData.exact[i]), 1e-15));
    let rk4Errors = currentData.rk4.map((y,i) => Math.max(Math.abs(y - currentData.exact[i]), 1e-15));

    errorChart = new Chart(context, {
        type: 'line',
        data: {
            labels: currentData.xs.map(x => x.toFixed(4)),
            datasets: [
                {
                    label: 'RK2 Error',
                    data: rk2Errors,
                    borderColor: '#ff6b6b',
                    borderWidth: 2,
                    fill: true,
                    backgroundColor: 'rgba(255, 107, 107, 0.1)',
                    pointRadius: 0,
                    tension: 0.1
                },
                {
                    label: 'RK4 Error (MUCH LOWER!)',
                    data: rk4Errors,
                    borderColor: '#4ecdc4',
                    borderWidth: 3,
                    fill: true,
                    backgroundColor: 'rgba(78, 205, 196, 0.2)',
                    pointRadius: 0,
                    tension: 0.1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { 
                    position: 'top', 
                    labels: { 
                        color: '#e0e0e0', 
                        font: { size: 11 },
                        usePointStyle: true,
                        pointStyle: 'line'
                    } 
                },
                title: {
                    display: true,
                    text: 'RK4 Error is MUCH LOWER than RK2!',
                    color: '#4ecdc4',
                    font: { size: 14, weight: 'bold' }
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'x →', color: '#b8c6db' },
                    ticks: { color: '#b8c6db' },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                },
                y: {
                    type: 'logarithmic',
                    title: { display: true, text: 'Absolute Error (log scale) ↓', color: '#b8c6db' },
                    ticks: { color: '#b8c6db', callback: (v) => v.toExponential(1) },
                    grid: { color: 'rgba(255,255,255,0.05)' }
                }
            }
        }
    });
}

function updateDataTable() {
    let tbody = document.getElementById('tableBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    if (!currentData.xs || currentData.xs.length === 0) return;
    
    let step = Math.max(1, Math.floor(currentData.xs.length / 12));
    for(let i = 0; i < currentData.xs.length; i += step) {
        let err2 = Math.abs(currentData.rk2[i] - currentData.exact[i]);
        let err4 = Math.abs(currentData.rk4[i] - currentData.exact[i]);
        let best = (err4 < err2) ? '<span class="good">⭐ RK4</span>' : '<span class="good">RK2</span>';
        let row = tbody.insertRow();
        row.insertCell(0).textContent = currentData.xs[i].toFixed(4);
        row.insertCell(1).textContent = currentData.rk2[i].toFixed(6);
        row.insertCell(2).textContent = currentData.rk4[i].toFixed(6);
        row.insertCell(3).textContent = currentData.exact[i].toFixed(6);
        row.insertCell(4).textContent = err2.toExponential(4);
        row.insertCell(5).textContent = err4.toExponential(4);
        row.insertCell(6).innerHTML = best;
    }
}

// ==================== CLEAR GRAPHS ====================
function clearGraphs() {
    if (comparisonChart) { comparisonChart.destroy(); comparisonChart = null; }
    if (errorChart) { errorChart.destroy(); errorChart = null; }
    
    document.getElementById('rk2Result').innerHTML = 'Waiting...';
    document.getElementById('rk4Result').innerHTML = 'Waiting...';
    document.getElementById('exactResult').innerHTML = 'Waiting...';
    document.getElementById('rk2Error').innerHTML = '—';
    document.getElementById('rk4Error').innerHTML = '—';
    document.getElementById('comparisonText').innerHTML = 'Run simulation to see comparison';
    document.getElementById('winnerBanner').innerHTML = '🏆 Run simulation to see results';
    document.getElementById('statsGrid').innerHTML = '';
    document.getElementById('tableBody').innerHTML = '';
    document.getElementById('tooltipBox').classList.remove('show');
    currentData = { xs: [], rk2: [], rk4: [], exact: [] };
}

// ==================== PAGE FUNCTIONS ====================
function showPage(pageName) {
    document.querySelectorAll('.page-content').forEach(page => page.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(pageName + 'Page').classList.add('active');
    
    const buttons = document.querySelectorAll('.nav-btn');
    const pageMap = { 'interactive': 0, 'advantages': 1, 'usecases': 2, 'limitations': 3, 'why': 4 };
    if (buttons[pageMap[pageName]]) buttons[pageMap[pageName]].classList.add('active');
    
    if (pageName === 'interactive' && currentData.xs && currentData.xs.length > 0) {
        setTimeout(() => { drawComparisonGraph(); drawErrorGraph(); updateDataTable(); }, 100);
    }
}

// ==================== USE CASE FUNCTIONS ====================
let aerospaceChart, physicsChart, biologyChart, economicsChart, chemicalChart, climateChart;

function showUsecase(type) {
    document.querySelectorAll('.usecase-content').forEach(content => content.classList.remove('active'));
    document.querySelectorAll('.usecase-tab').forEach(tab => tab.classList.remove('active'));
    document.getElementById(type + 'Usecase').classList.add('active');
    event.target.classList.add('active');
    
    const simMap = {
        'aerospace': runAerospaceSim,
        'physics': runPhysicsSim,
        'biology': runBioSim,
        'economics': runEconomicsSim,
        'chemical': runChemicalSim,
        'climate': runClimateSim
    };
    if (simMap[type]) simMap[type]();
}

function runAerospaceSim() {
    const g = 9.81, k = 0.05, v0 = 50, angle = 45 * Math.PI / 180;
    let x = 0, y = 0, vx = v0 * Math.cos(angle), vy = v0 * Math.sin(angle), h = 0.01, t = 0;
    let xs = [], ys = [];
    while (y >= 0 && t < 20) {
        xs.push(x); ys.push(y);
        let k1_vx = h * (-k * vx), k1_vy = h * (-g - k * vy), k1_x = h * vx, k1_y = h * vy;
        let k2_vx = h * (-k * (vx + k1_vx/2)), k2_vy = h * (-g - k * (vy + k1_vy/2));
        let k2_x = h * (vx + k1_vx/2), k2_y = h * (vy + k1_vy/2);
        let k3_vx = h * (-k * (vx + k2_vx/2)), k3_vy = h * (-g - k * (vy + k2_vy/2));
        let k3_x = h * (vx + k2_vx/2), k3_y = h * (vy + k2_vy/2);
        let k4_vx = h * (-k * (vx + k3_vx)), k4_vy = h * (-g - k * (vy + k3_vy));
        let k4_x = h * (vx + k3_vx), k4_y = h * (vy + k3_vy);
        vx += (k1_vx + 2*k2_vx + 2*k3_vx + k4_vx)/6;
        vy += (k1_vy + 2*k2_vy + 2*k3_vy + k4_vy)/6;
        x += (k1_x + 2*k2_x + 2*k3_x + k4_x)/6;
        y += (k1_y + 2*k2_y + 2*k3_y + k4_y)/6;
        t += h;
    }
    document.getElementById('aerospaceStats').innerHTML = `
        <span>🏁 Range: ${x.toFixed(1)} m</span>
        <span>📈 Max Height: ${Math.max(...ys).toFixed(1)} m</span>
        <span>⏱️ Time: ${t.toFixed(1)} s</span>
    `;
    if (aerospaceChart) aerospaceChart.destroy();
    aerospaceChart = new Chart(document.getElementById('aerospaceChart'), {
        type: 'line', data: { labels: xs, datasets: [{ label: 'Trajectory', data: ys, borderColor: '#4ecdc4', borderWidth: 2, fill: true, pointRadius: 0 }] },
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'Projectile Trajectory', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Distance (m)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Height (m)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } } } }
    });
}

function runPhysicsSim() {
    const damping = parseFloat(document.getElementById('damping').value);
    const k = parseFloat(document.getElementById('springK').value);
    const omega = Math.sqrt(k);
    let x = 1, v = 0, h = 0.01, t = 0, ts = [], xs = [];
    for (let i = 0; i < 500; i++) {
        ts.push(t); xs.push(x);
        let k1_x = h * v, k1_v = h * (-omega*omega*x - damping*v);
        let k2_x = h * (v + k1_v/2), k2_v = h * (-omega*omega*(x + k1_x/2) - damping*(v + k1_v/2));
        let k3_x = h * (v + k2_v/2), k3_v = h * (-omega*omega*(x + k2_x/2) - damping*(v + k2_v/2));
        let k4_x = h * (v + k3_v), k4_v = h * (-omega*omega*(x + k3_x) - damping*(v + k3_v));
        x += (k1_x + 2*k2_x + 2*k3_x + k4_x)/6;
        v += (k1_v + 2*k2_v + 2*k3_v + k4_v)/6;
        t += h;
    }
    const period = 2 * Math.PI / omega;
    document.getElementById('physicsStats').innerHTML = `
        <span>🎯 Period: ${period.toFixed(2)} s</span>
        <span>📉 Energy Loss: ${(1 - Math.abs(xs[xs.length-1]))*100}%</span>
        <span>🔄 Cycles: ${(t/period).toFixed(1)}</span>
    `;
    if (physicsChart) physicsChart.destroy();
    physicsChart = new Chart(document.getElementById('physicsChart'), {
        type: 'line', data: { labels: ts, datasets: [{ label: 'Displacement', data: xs, borderColor: '#ff6b6b', borderWidth: 2, fill: false, pointRadius: 0 }] },
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'Damped Harmonic Oscillator', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Time (s)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Position (m)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } } } }
    });
}

function runBioSim() {
    const beta = parseFloat(document.getElementById('beta').value);
    const gamma = parseFloat(document.getElementById('gamma').value);
    const N = 1000;
    let S = 990, I = 10, R = 0, h = 0.1, days = 0, times = [], Ss = [], Is = [], Rs = [];
    document.getElementById('r0Value').innerHTML = (beta/gamma).toFixed(2);
    for (let i = 0; i < 200; i++) {
        times.push(days); Ss.push(S/N*100); Is.push(I/N*100); Rs.push(R/N*100);
        let k1_S = h * (-beta * S * I / N), k1_I = h * (beta * S * I / N - gamma * I), k1_R = h * (gamma * I);
        let k2_S = h * (-beta * (S + k1_S/2) * (I + k1_I/2) / N);
        let k2_I = h * (beta * (S + k1_S/2) * (I + k1_I/2) / N - gamma * (I + k1_I/2));
        let k2_R = h * (gamma * (I + k1_I/2));
        let k3_S = h * (-beta * (S + k2_S/2) * (I + k2_I/2) / N);
        let k3_I = h * (beta * (S + k2_S/2) * (I + k2_I/2) / N - gamma * (I + k2_I/2));
        let k3_R = h * (gamma * (I + k2_I/2));
        let k4_S = h * (-beta * (S + k3_S) * (I + k3_I) / N);
        let k4_I = h * (beta * (S + k3_S) * (I + k3_I) / N - gamma * (I + k3_I));
        let k4_R = h * (gamma * (I + k3_I));
        S += (k1_S + 2*k2_S + 2*k3_S + k4_S)/6;
        I += (k1_I + 2*k2_I + 2*k3_I + k4_I)/6;
        R += (k1_R + 2*k2_R + 2*k3_R + k4_R)/6;
        days += h;
        if (I < 0.1 && i > 50) break;
    }
    document.getElementById('bioStats').innerHTML = `
        <span>🏥 Peak Infected: ${Math.max(...Is).toFixed(1)}%</span>
        <span>💉 Total Infected: ${(100 - Ss[Ss.length-1]).toFixed(1)}%</span>
        <span>📅 Peak Day: ${times[Is.indexOf(Math.max(...Is))].toFixed(1)}</span>
    `;
    if (biologyChart) biologyChart.destroy();
    biologyChart = new Chart(document.getElementById('biologyChart'), {
        type: 'line', data: { labels: times, datasets: [
            { label: 'Susceptible (S)', data: Ss, borderColor: '#4ecdc4', borderWidth: 2, fill: false, pointRadius: 0 },
            { label: 'Infected (I)', data: Is, borderColor: '#ff6b6b', borderWidth: 2, fill: false, pointRadius: 0 },
            { label: 'Recovered (R)', data: Rs, borderColor: '#ffe66d', borderWidth: 2, fill: false, pointRadius: 0 }
        ]},
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'SIR Epidemic Model', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Days', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Population (%)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } } } }
    });
}

function runEconomicsSim() {
    const sigma = parseFloat(document.getElementById('volatility').value);
    const r = parseFloat(document.getElementById('riskRate').value);
    const S0 = 100, T = 1, dt = 0.01;
    let S = S0, t = 0, times = [], prices = [];
    document.getElementById('stockPriceVal').innerHTML = S0;
    for (let i = 0; i <= T/dt; i++) {
        times.push(t); prices.push(S);
        const dW = (Math.random() - 0.5) * Math.sqrt(dt) * 2;
        let k1 = dt * (r * S + sigma * S * dW);
        let k2 = dt * (r * (S + k1/2) + sigma * (S + k1/2) * dW);
        let k3 = dt * (r * (S + k2/2) + sigma * (S + k2/2) * dW);
        let k4 = dt * (r * (S + k3) + sigma * (S + k3) * dW);
        S = S + (k1 + 2*k2 + 2*k3 + k4)/6;
        t += dt;
    }
    const K = S0, d1 = (Math.log(S0/K) + (r + sigma*sigma/2) * T) / (sigma * Math.sqrt(T));
    const d2 = d1 - sigma * Math.sqrt(T);
    const callPrice = S0 * normCDF(d1) - K * Math.exp(-r * T) * normCDF(d2);
    const putPrice = K * Math.exp(-r * T) * normCDF(-d2) - S0 * normCDF(-d1);
    document.getElementById('economicsStats').innerHTML = `
        <span>💵 Call Option: $${callPrice.toFixed(2)}</span>
        <span>📉 Put Option: $${putPrice.toFixed(2)}</span>
        <span>📊 Delta: ${normCDF(d1).toFixed(3)}</span>
    `;
    if (economicsChart) economicsChart.destroy();
    economicsChart = new Chart(document.getElementById('economicsChart'), {
        type: 'line', data: { labels: times, datasets: [{ label: 'Stock Price Path', data: prices, borderColor: '#4ecdc4', borderWidth: 2, fill: false, pointRadius: 0 }] },
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'Geometric Brownian Motion', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Time (years)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Stock Price ($)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } } } }
    });
}

function runChemicalSim() {
    const k = parseFloat(document.getElementById('reactionRate').value);
    const T = parseFloat(document.getElementById('reactorTemp').value);
    const A = 1e10, Ea = 50000, R = 8.314;
    const k_actual = A * Math.exp(-Ea/(R*T));
    let C = 1.0, t = 0, dt = 0.05, times = [], concentrations = [];
    document.getElementById('concVal').innerHTML = '1.0 mol/L';
    for (let i = 0; i <= 100; i++) {
        times.push(t); concentrations.push(C);
        let k1 = dt * (-k_actual * C);
        let k2 = dt * (-k_actual * (C + k1/2));
        let k3 = dt * (-k_actual * (C + k2/2));
        let k4 = dt * (-k_actual * (C + k3));
        C = C + (k1 + 2*k2 + 2*k3 + k4)/6;
        t += dt;
        if (C < 0.001) break;
    }
    document.getElementById('chemicalStats').innerHTML = `
        <span>⚡ Half-life: ${(Math.log(2)/k_actual).toFixed(2)} s</span>
        <span>📉 Final Conc: ${C.toFixed(4)} mol/L</span>
        <span>🔥 Conversion: ${((1 - C)*100).toFixed(1)}%</span>
    `;
    if (chemicalChart) chemicalChart.destroy();
    chemicalChart = new Chart(document.getElementById('chemicalChart'), {
        type: 'line', data: { labels: times, datasets: [{ label: 'Concentration (mol/L)', data: concentrations, borderColor: '#ff6b6b', backgroundColor: 'rgba(255,107,107,0.1)', borderWidth: 2, fill: true, pointRadius: 0 }] },
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'First-Order Reaction Kinetics', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Time (seconds)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Concentration (mol/L)', color: '#b8c6db' }, ticks: { color: '#b8c6db' } } } }
    });
}

function runClimateSim() {
    const emissionRate = parseFloat(document.getElementById('co2Emission').value);
    const beta = parseFloat(document.getElementById('albedo').value);
    const CO2_0 = 280, T_0 = 14;
    let CO2 = CO2_0, T = T_0, t = 0, dt = 0.5, times = [], temps = [], co2s = [];
    const S0 = 1361, alpha0 = 0.3, epsilon = 0.95, sigma = 5.67e-8, C = 2.3e8, k_ocean = 0.15;
    document.getElementById('uptakeVal').innerHTML = '0.15 /yr';
    for (let i = 0; i <= 200; i++) {
        times.push(t); temps.push(T); co2s.push(CO2);
        const alpha = alpha0 + beta * (T - T_0);
        const forcing = 5.35 * Math.log(CO2 / CO2_0);
        const tempChange = (S0 * (1 - alpha) / 4 - epsilon * sigma * Math.pow(T + 273, 4) + forcing) / C;
        const co2Change = emissionRate - k_ocean * (CO2 - CO2_0);
        let k1_T = dt * tempChange, k1_C = dt * co2Change;
        let alpha2 = alpha0 + beta * ((T + k1_T/2) - T_0);
        let forcing2 = 5.35 * Math.log((CO2 + k1_C/2) / CO2_0);
        let tempChange2 = (S0 * (1 - alpha2) / 4 - epsilon * sigma * Math.pow((T + k1_T/2) + 273, 4) + forcing2) / C;
        let co2Change2 = emissionRate - k_ocean * ((CO2 + k1_C/2) - CO2_0);
        let k2_T = dt * tempChange2, k2_C = dt * co2Change2;
        let alpha3 = alpha0 + beta * ((T + k2_T/2) - T_0);
        let forcing3 = 5.35 * Math.log((CO2 + k2_C/2) / CO2_0);
        let tempChange3 = (S0 * (1 - alpha3) / 4 - epsilon * sigma * Math.pow((T + k2_T/2) + 273, 4) + forcing3) / C;
        let co2Change3 = emissionRate - k_ocean * ((CO2 + k2_C/2) - CO2_0);
        let k3_T = dt * tempChange3, k3_C = dt * co2Change3;
        let alpha4 = alpha0 + beta * ((T + k3_T) - T_0);
        let forcing4 = 5.35 * Math.log((CO2 + k3_C) / CO2_0);
        let tempChange4 = (S0 * (1 - alpha4) / 4 - epsilon * sigma * Math.pow((T + k3_T) + 273, 4) + forcing4) / C;
        let co2Change4 = emissionRate - k_ocean * ((CO2 + k3_C) - CO2_0);
        let k4_T = dt * tempChange4, k4_C = dt * co2Change4;
        T = T + (k1_T + 2*k2_T + 2*k3_T + k4_T)/6;
        CO2 = CO2 + (k1_C + 2*k2_C + 2*k3_C + k4_C)/6;
        t += dt;
    }
    document.getElementById('climateStats').innerHTML = `
        <span>🌡️ Temp Rise: ${(T - T_0).toFixed(1)}°C</span>
        <span>💨 CO₂ Level: ${CO2.toFixed(0)} ppm</span>
        <span>❄️ Albedo Change: ${((alpha0 + beta * (T - T_0) - alpha0)*100).toFixed(2)}%</span>
    `;
    if (climateChart) climateChart.destroy();
    climateChart = new Chart(document.getElementById('climateChart'), {
        type: 'line', data: { labels: times, datasets: [
            { label: 'Temperature Anomaly (°C)', data: temps.map(temp => temp - T_0), borderColor: '#ff6b6b', borderWidth: 2, fill: false, yAxisID: 'y', pointRadius: 0 },
            { label: 'CO₂ Concentration (ppm)', data: co2s, borderColor: '#ffe66d', borderWidth: 2, fill: false, yAxisID: 'y1', pointRadius: 0 }
        ]},
        options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#e0e0e0' } }, title: { display: true, text: 'Climate Model Projections', color: '#e0e0e0' } }, scales: { x: { title: { display: true, text: 'Years', color: '#b8c6db' }, ticks: { color: '#b8c6db' } }, y: { title: { display: true, text: 'Temperature Anomaly (°C)', color: '#ff6b6b' }, ticks: { color: '#b8c6db' } }, y1: { title: { display: true, text: 'CO₂ (ppm)', color: '#ffe66d' }, ticks: { color: '#b8c6db' }, position: 'right', grid: { drawOnChartArea: false } } } }
    });
}

function normCDF(x) {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
}

// ==================== LOAD DEFAULT ====================
window.addEventListener('load', function() {
    setTimeout(function() {
        buildExampleButtons();
        loadExample(0);
        if (document.getElementById('aerospaceChart')) {
            runAerospaceSim();
            runPhysicsSim();
            runBioSim();
        }
    }, 300);
});

// ==================== BUILD EXAMPLE BUTTONS ====================
function buildExampleButtons() {
    let container = document.getElementById('exampleList');
    if (!container) {
        console.error('exampleList container not found!');
        return;
    }
    container.innerHTML = '';
    
    examples.forEach((ex, idx) => {
        let btn = document.createElement('button');
        btn.className = 'example-btn' + (idx === 0 ? ' active' : '');
        btn.innerHTML = `
            <div class="ex-name">${ex.name}</div>
            <div class="ex-eq">${ex.eq}</div>
            <div class="ex-gain">${ex.gain}</div>
        `;
        btn.onclick = function() {
            loadExample(idx);
        };
        container.appendChild(btn);
    });
    
    console.log('Example buttons built successfully!');
}