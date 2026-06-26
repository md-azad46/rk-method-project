
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const THEME_KEY = 'numerical-runge-kutta-theme';
const METHOD_STATE_PREFIX = 'numerical-runge-kutta-method-state-';
const PYTHON_STATE_KEY = 'numerical-runge-kutta-python-state';

const METHODS = {
  euler: {
    label: 'Euler Method',
    short: 'Euler',
    order: '1st order',
    formulaHtml: 'y<sub>n+1</sub> = y<sub>n</sub> + h f(x<sub>n</sub>, y<sub>n</sub>)',
    description: 'A simple first-order ODE method that moves forward using the slope at the current point.',
    step(f, x, y, h) {
      const k1 = f(x, y);
      return { yNext: y + h * k1, details: { k1 } };
    }
  },
  taylor: {
    label: 'Taylor Series Method',
    short: 'Taylor',
    order: '3rd order',
    formulaHtml: 'y<sub>n+1</sub> = y<sub>n</sub> + h y′<sub>n</sub> + (h<sup>2</sup>/2!) y″<sub>n</sub> + (h<sup>3</sup>/3!) y‴<sub>n</sub>',
    description: 'A higher-accuracy method that expands the solution with derivative terms from the Taylor series.',
    step(f, x, y, h, exactFn) {
      const y1 = f(x, y);
      const y2 = derivativeFromExact(exactFn, x, 2);
      const y3 = derivativeFromExact(exactFn, x, 3);
      const yNext = y + h * y1 + (h * h / 2) * y2 + (h * h * h / 6) * y3;
      return { yNext, details: { y1, y2, y3 } };
    }
  },
  heun: {
    label: 'RK2 Heun Method',
    short: 'Heun',
    order: '2nd order',
    formulaHtml: 'k<sub>1</sub> = f(x<sub>n</sub>, y<sub>n</sub>), &nbsp; k<sub>2</sub> = f(x<sub>n</sub> + h, y<sub>n</sub> + h k<sub>1</sub>)<br>y<sub>n+1</sub> = y<sub>n</sub> + (h/2)(k<sub>1</sub> + k<sub>2</sub>)',
    description: 'A predictor-corrector RK2 method that averages the initial and endpoint slopes.',
    step(f, x, y, h) {
      const k1 = f(x, y);
      const k2 = f(x + h, y + h * k1);
      return { yNext: y + (h / 2) * (k1 + k2), details: { k1, k2 } };
    }
  },
  midpoint: {
    label: 'RK2 Midpoint Method',
    short: 'Midpoint',
    order: '2nd order',
    formulaHtml: 'k<sub>1</sub> = f(x<sub>n</sub>, y<sub>n</sub>), &nbsp; k<sub>2</sub> = f(x<sub>n</sub> + h/2, y<sub>n</sub> + h k<sub>1</sub>/2)<br>y<sub>n+1</sub> = y<sub>n</sub> + h k<sub>2</sub>',
    description: 'An RK2 method that estimates the slope at the middle of each step.',
    step(f, x, y, h) {
      const k1 = f(x, y);
      const k2 = f(x + h / 2, y + (h / 2) * k1);
      return { yNext: y + h * k2, details: { k1, k2 } };
    }
  },
  ralston: {
    label: 'RK2 Ralston Method',
    short: 'Ralston',
    order: '2nd order',
    formulaHtml: 'k<sub>1</sub> = f(x<sub>n</sub>, y<sub>n</sub>), &nbsp; k<sub>2</sub> = f(x<sub>n</sub> + 2h/3, y<sub>n</sub> + 2h k<sub>1</sub>/3)<br>y<sub>n+1</sub> = y<sub>n</sub> + h(k<sub>1</sub>/4 + 3k<sub>2</sub>/4)',
    description: 'An RK2 method that uses optimized weights to reduce local truncation error.',
    step(f, x, y, h) {
      const k1 = f(x, y);
      const k2 = f(x + (2 * h) / 3, y + (2 * h * k1) / 3);
      return { yNext: y + h * (k1 / 4 + (3 * k2) / 4), details: { k1, k2 } };
    }
  },
  rk4: {
    label: 'Classic RK4 Method',
    short: 'RK4',
    order: '4th order',
    formulaHtml: 'y<sub>n+1</sub> = y<sub>n</sub> + (h/6)(k<sub>1</sub> + 2k<sub>2</sub> + 2k<sub>3</sub> + k<sub>4</sub>)',
    description: 'A fourth-order Runge-Kutta method that combines four slope estimates for high accuracy.',
    step(f, x, y, h) {
      const k1 = f(x, y);
      const k2 = f(x + h / 2, y + (h / 2) * k1);
      const k3 = f(x + h / 2, y + (h / 2) * k2);
      const k4 = f(x + h, y + h * k3);
      return { yNext: y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4), details: { k1, k2, k3, k4 } };
    }
  }
};

const EXAMPLES = [
  {
    name: 'Linear growth',
    equation: "y' = x + y",
    f: 'x + y',
    exact: '2*exp(x)-x-1',
    exactReadable: 'y = 2eˣ − x − 1',
    x0: 0,
    y0: 1,
    xEnd: 1,
    h: 0.1
  },
  {
    name: 'Nonlinear textbook model',
    equation: "y' = y − x² + 1",
    f: 'y - x^2 + 1',
    exact: '(x + 1)^2 - 0.5*exp(x)',
    exactReadable: 'y = (x + 1)² − 0.5eˣ',
    x0: 0,
    y0: 0.5,
    xEnd: 2,
    h: 0.2
  },
  {
    name: 'Exponential decay',
    equation: "y' = −2y",
    f: '-2*y',
    exact: '5*exp(-2*x)',
    exactReadable: 'y = 5e⁻²ˣ',
    x0: 0,
    y0: 5,
    xEnd: 2,
    h: 0.2
  },
  {
    name: 'Linear forcing',
    equation: "y' = x − y",
    f: 'x - y',
    exact: 'x - 1 + 2*exp(-x)',
    exactReadable: 'y = x − 1 + 2e⁻ˣ',
    x0: 0,
    y0: 1,
    xEnd: 2,
    h: 0.2
  },
  {
    name: 'Curved exact solution',
    equation: "y' = 2x(1 + y)",
    f: '2*x*(1+y)',
    exact: 'exp(x^2)-1',
    exactReadable: 'y = eˣ² − 1',
    x0: 0,
    y0: 0,
    xEnd: 1.4,
    h: 0.14
  }
];

const state = { methodKey: null, result: null, compareResult: null, compareResults: [], exactSeries: [], errorSeries: [], activeExampleIndex: 0 };

document.addEventListener('DOMContentLoaded', () => {
  initShell();
  initSpaRouter();

  const initialRoute = getRouteFromUrl(window.location);
  const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  if (window.RK_SPA_ROUTES?.[initialRoute] && initialRoute !== currentFile) {
    navigateToRoute(initialRoute, false);
  } else {
    setTransitionDirection(initialRoute);
    const initialMain = document.querySelector('main');
    prepareRouteReveal(initialMain);
    runPageInitializers();
    requestAnimationFrame(() => animateRouteReveal(initialMain));
  }
});

function initShell() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeButton(saved);

  const menuBtn = $('#menuBtn');
  const navLinks = $('#navLinks');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
  }

  $$('.dropdown-toggle').forEach(btn => {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const currentDropdown = btn.closest('.dropdown');
      $$('.dropdown.open').forEach(dropdown => {
        if (dropdown !== currentDropdown) dropdown.classList.remove('open');
      });
      currentDropdown?.classList.toggle('open');
    });
  });

  $$('.dropdown-menu a').forEach(link => {
    link.addEventListener('click', () => {
      $$('.dropdown.open').forEach(dropdown => dropdown.classList.remove('open'));
    });
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.dropdown')) {
      $$('.dropdown.open').forEach(dropdown => dropdown.classList.remove('open'));
    }
  });

  $$('.theme-toggle').forEach(themeBtn => {
    themeBtn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(THEME_KEY, next);
      updateThemeButton(next);
      if ($('#homeMiniChart')) initHomeChart();
      if (state.result) renderCharts();
      if ($('#rk4UseCases')) runActiveRK4UseCase();
    });
  });

  $$('.to-top').forEach(link => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function updateThemeButton(theme) {
  // Keep one clean icon only, but switch it according to current mode.
  const icon = theme === 'dark' ? '☀️' : '🌙';
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  $$('.theme-toggle').forEach(btn => {
    btn.textContent = icon;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  });
}

function initContactForm() {
  const form = $('#contactForm');
  const status = $('#contactStatus');
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const endpoint = form.getAttribute('action');
    const data = new FormData(form);

    if (status) {
      status.textContent = 'Sending your message...';
      status.className = 'form-status is-info';
    }
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      });

      if (!response.ok) throw new Error('Message service returned an error.');

      form.reset();
      if (status) {
        status.textContent = 'Message sent successfully. Please check the support email inbox.';
        status.className = 'form-status is-success';
      }
    } catch (error) {
      // Offline/demo fallback: keep the message in this browser so the project still demonstrates the workflow.
      const savedMessages = JSON.parse(localStorage.getItem('rk-contact-messages') || '[]');
      savedMessages.push({
        name: data.get('name') || '',
        email: data.get('email') || '',
        subject: data.get('subject') || '',
        message: data.get('message') || '',
        date: new Date().toISOString()
      });
      localStorage.setItem('rk-contact-messages', JSON.stringify(savedMessages));

      if (status) {
        status.textContent = 'Network/email service unavailable. Message saved locally for demo. Configure FormSubmit/Formspree endpoint for real email delivery.';
        status.className = 'form-status is-warning';
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
      }
    }
  });
}

function initHomeChart() {
  const host = $('#homeMiniChart');
  if (!host || typeof Plotly === 'undefined') return;
  const x = [0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2];
  const exact = x.map(v => (v + 1) ** 2 - 0.5 * Math.exp(v));
  const rk = [0.5, 0.920, 1.426, 2.022, 2.700, 3.449, 4.257, 5.105, 5.972];
  const dark = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark';
  const text = dark ? '#f4f7f8' : '#132125';
  const grid = dark ? 'rgba(85,198,179,.18)' : 'rgba(45,108,94,.16)';
  Plotly.react(host, [
    { x, y: exact, type: 'scatter', mode: 'lines', name: 'Exact curve', line: { width: 4, color: '#55c6b3' }, hovertemplate: 'Exact<br>x=%{x:.2f}<br>y=%{y:.4f}<extra></extra>' },
    { x, y: rk, type: 'scatter', mode: 'lines+markers', name: 'RK approximation', line: { width: 3, color: '#3f96ad' }, marker: { size: 8, color: '#e24d5d' }, hovertemplate: 'RK point<br>x=%{x:.2f}<br>y=%{y:.4f}<extra></extra>' }
  ], {
    paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    margin: { l: 42, r: 12, t: 30, b: 42 },
    font: { color: text, size: 12 }, hovermode: 'closest',
    legend: { orientation: 'h', x: 0, y: 1.16, font: { size: 12 } },
    xaxis: { title: 'x', gridcolor: grid, zerolinecolor: grid },
    yaxis: { title: 'y', gridcolor: grid, zerolinecolor: grid }
  }, { responsive: true, displaylogo: false });
}

function initMethodPage(methodKey) {
  if (!METHODS[methodKey]) return;
  state.methodKey = methodKey;
  state.result = null;
  state.compareResult = null;
  state.compareResults = [];
  state.exactSeries = [];
  state.errorSeries = [];

  const method = METHODS[methodKey];
  setText('#methodTitle', `${method.label} Calculator`);
  setText('#methodBadge', method.order);
  setText('#methodDescription', `Compute ${method.label} approximations with detailed step-by-step arithmetic and graphs.`);
  setHTML('#methodFormula', method.formulaHtml);
  setText('#methodTableTitle', `${method.short} step table`);
  document.title = `${method.label} Calculator | Numerical RK Learning Platform`;

  renderExamples();
  setupForm();

  const saved = loadMethodFormState(methodKey);
  if (saved && saved.values) {
    applyMethodFormValues(saved.values);
    state.activeExampleIndex = Number.isInteger(saved.activeExampleIndex) ? saved.activeExampleIndex : 0;
    updateExampleButtons(state.activeExampleIndex);
    showInitialState();
  } else {
    loadExample(0);
  }
}

function setText(selector, value) { const el = $(selector); if (el) el.textContent = value; }
function setHTML(selector, value) { const el = $(selector); if (el) el.innerHTML = value; }

function renderExamples() {
  const box = $('#exampleList');
  if (!box) return;
  box.innerHTML = EXAMPLES.map((ex, index) => `
    <button class="example-btn" type="button" data-example="${index}">
      <strong>${index + 1}. ${escapeHtml(ex.name)}</strong>
      <span>${escapeHtml(ex.equation)} • ${escapeHtml(ex.exactReadable)}</span>
    </button>
  `).join('');
  box.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-example]');
    if (!btn) return;
    loadExample(Number(btn.dataset.example), false);
  });
}

function setupForm() {
  const form = $('#methodForm');
  if (!form) return;
  form.addEventListener('submit', (event) => { event.preventDefault(); solveCurrent(); });
  form.addEventListener('input', () => { saveMethodFormState(false); if (state.result) showInitialState(); });
  form.addEventListener('change', () => { saveMethodFormState(false); if (state.result) showInitialState(); });
  $('#resetBtn')?.addEventListener('click', () => { clearMethodFormState(state.methodKey); loadExample(0); });
  $('#copyBtn')?.addEventListener('click', copySummary);
  $('#downloadBtn')?.addEventListener('click', downloadCSV);
}

function loadExample(index, solveAfterLoad = false) {
  const ex = EXAMPLES[index] || EXAMPLES[0];
  state.activeExampleIndex = index;
  $('#fInput').value = ex.f;
  $('#exactInput').value = ex.exact;
  $('#x0Input').value = ex.x0;
  $('#y0Input').value = ex.y0;
  $('#xEndInput').value = ex.xEnd;
  $('#hInput').value = ex.h;
  updateExampleButtons(index);
  showInitialState();
  saveMethodFormState(false);
  if (solveAfterLoad) {
    window.setTimeout(() => solveCurrent(), 0);
  }
}

function showInitialState() {
  state.result = null;
  state.compareResult = null;
  state.compareResults = [];
  state.exactSeries = [];
  state.errorSeries = [];
  const rightSection = $('.solver-layout > section');
  if (!rightSection) return;
  let empty = $('#emptyState');
  if (!empty) {
    empty = document.createElement('div');
    empty.id = 'emptyState';
    empty.className = 'panel empty-state';
    empty.innerHTML = `
      <div class="empty-state-inner">
        <div class="empty-icon">▦</div>
        <h2>Calculate Step-by-Step</h2>
        <p>Choose an example or edit the input values, then click <strong>Calculate</strong> to view the full problem solution, graphs, selected point value, and step table.</p>
        <div class="actions"><button class="btn btn-secondary" id="solveDefaultBtn" type="button">Solve Default Example</button></div>
      </div>`;
    rightSection.prepend(empty);
    $('#solveDefaultBtn')?.addEventListener('click', solveCurrent);
  }
  empty.classList.remove('is-hidden');
  $$('.summary-panel, .chart-card, .selected-card, .table-panel').forEach(panel => panel.classList.add('is-hidden'));
  showError('');
}

function showResultState() {
  $('#emptyState')?.classList.add('is-hidden');
  $$('.summary-panel, .chart-card, .selected-card, .table-panel').forEach(panel => panel.classList.remove('is-hidden'));
}

function solveCurrent() {
  try {
    showError('');
    const f = compileExpression($('#fInput').value, ['x', 'y']);
    const exactFn = compileExpression($('#exactInput').value, ['x']);
    const params = readParams();
    validateParams(params);
    const result = solveMethod(state.methodKey, f, exactFn, params);
    const comparisonKeys = getAccuracyComparisonKeys(state.methodKey);
    const compareResults = comparisonKeys.map(key => solveMethod(key, f, exactFn, params));
    const chartCompareKey = getComparisonMethodKey(state.methodKey);
    const compareResult = chartCompareKey
      ? compareResults.find(item => item.methodKey === chartCompareKey) || solveMethod(chartCompareKey, f, exactFn, params)
      : null;
    state.result = result;
    state.compareResults = compareResults;
    state.compareResult = compareResult;
    state.exactSeries = makeExactSeries(exactFn, params);
    state.errorSeries = result.points.map(p => ({ x: p.x, error: Math.abs(p.exact - p.y) }));
    showResultState();
    renderSummary(result);
    renderCharts();
    renderSelectedPoint(result.points[result.points.length - 1]);
    renderTable(result);
    saveMethodFormState(false);
  } catch (error) {
    showError(error.message || 'Something went wrong. Please check your input.');
  }
}

function readParams() {
  return { x0: Number($('#x0Input').value), y0: Number($('#y0Input').value), xEnd: Number($('#xEndInput').value), h: Number($('#hInput').value) };
}

function validateParams(params) {
  for (const [key, value] of Object.entries(params)) {
    if (!Number.isFinite(value)) throw new Error(`${key} must be a valid number.`);
  }
  if (params.h <= 0) throw new Error('Step size h must be greater than 0.');
  if (Math.abs(params.xEnd - params.x0) < 1e-12) throw new Error('Final x must be different from initial x.');
  const steps = Math.ceil(Math.abs(params.xEnd - params.x0) / params.h);
  if (steps > 1000) throw new Error('Too many steps. Increase h or reduce the interval.');
}

function solveMethod(methodKey, f, exactFn, params) {
  const method = METHODS[methodKey];
  const points = [];
  const direction = params.xEnd >= params.x0 ? 1 : -1;
  let x = params.x0, y = params.y0, i = 0;
  points.push(makePoint(i, x, y, exactFn, {}));
  while (direction * (params.xEnd - x) > 1e-12) {
    const stepH = direction * Math.min(params.h, Math.abs(params.xEnd - x));
    const step = method.step(f, x, y, stepH, exactFn, params);
    if (!Number.isFinite(step.yNext)) throw new Error(`${method.label} produced a non-finite value near x = ${fmt(x)}. Try a smaller h.`);
    x += stepH; y = step.yNext; i += 1;
    points.push(makePoint(i, x, y, exactFn, step.details));
  }
  return { methodKey, method, params, points };
}

function derivativeFromExact(exactFn, x, order) {
  if (typeof exactFn !== 'function') throw new Error('Taylor Series Method needs a valid exact solution y(x).');
  const d = 1e-3;
  let value;
  if (order === 2) {
    value = (exactFn(x + d) - 2 * exactFn(x) + exactFn(x - d)) / (d * d);
  } else if (order === 3) {
    value = (exactFn(x + 2*d) - 2*exactFn(x + d) + 2*exactFn(x - d) - exactFn(x - 2*d)) / (2 * d * d * d);
  } else {
    value = exactFn(x);
  }
  if (!Number.isFinite(value)) throw new Error('Taylor derivative calculation failed. Check the exact solution or use a smaller interval.');
  return value;
}

function getComparisonMethodKey(methodKey) {
  if (methodKey === 'euler') return null;
  return 'euler';
}

function getAccuracyComparisonKeys(methodKey) {
  const rk2Methods = ['heun', 'midpoint', 'ralston'];
  if (methodKey === 'euler') return [];
  if (methodKey === 'taylor') return ['euler'];
  if (rk2Methods.includes(methodKey)) {
    return ['euler', ...rk2Methods.filter(key => key !== methodKey)];
  }
  if (methodKey === 'rk4') return ['euler', 'heun', 'midpoint', 'ralston'];
  return ['euler'];
}

function getMethodErrorStats(result) {
  if (!result) return null;
  const last = result.points[result.points.length - 1];
  const maxError = Math.max(...result.points.map(p => p.error));
  return { finalError: last.error, maxError, finalY: last.y, finalExact: last.exact };
}

function improvementText(currentValue, oldValue) {
  if (!Number.isFinite(oldValue) || oldValue <= 0) return 'N/A';
  const pct = ((oldValue - currentValue) / oldValue) * 100;
  if (Math.abs(pct) < 0.005) return 'Almost same';
  return pct >= 0 ? `${fmt(pct, 2)}% better` : `${fmt(Math.abs(pct), 2)}% worse`;
}

function makePoint(i, x, y, exactFn, details) {
  const exact = exactFn(x);
  if (!Number.isFinite(exact)) throw new Error('Exact solution produced a non-finite value. Check exact expression.');
  const error = Math.abs(exact - y);
  return { i, x, y, exact, error, details: details || {} };
}

function makeExactSeries(exactFn, params) {
  const data = [];
  const n = 240;
  for (let i = 0; i <= n; i += 1) {
    const x = params.x0 + (params.xEnd - params.x0) * (i / n);
    const y = exactFn(x);
    if (Number.isFinite(y)) data.push({ x, y });
  }
  return data;
}

function buildAccuracyCards(result) {
  const currentStats = getMethodErrorStats(result);
  if (!currentStats) return '';

  if (result.methodKey === 'euler') {
    const last = result.points[result.points.length - 1];
    const relativeError = Math.abs(last.exact) > 1e-12 ? (last.error / Math.abs(last.exact)) * 100 : null;
    const accuracyPercent = relativeError === null ? null : Math.max(0, 100 - relativeError);
    return `
      <div class="accuracy-section">
        <h3>Accuracy Test</h3>
        <div class="accuracy-grid single-accuracy">
          <article class="accuracy-card accuracy-orange">
            <span class="accuracy-label">🏆 EULER vs EXACT</span>
            <strong>${accuracyPercent === null ? fmt(last.error) : `${fmt(accuracyPercent, 4)}%`}</strong>
            <small>${accuracyPercent === null
              ? `Euler final error from exact solution is ${fmt(last.error)}.`
              : `Euler is ${fmt(accuracyPercent, 4)}% close to the exact final value. Final error: ${fmt(last.error)}.`}</small>
          </article>
        </div>
      </div>`;
  }

  const comparisons = (state.compareResults || [])
    .map(compareResult => buildComparisonCard(result, compareResult))
    .filter(Boolean);

  if (!comparisons.length) return '';
  const title = result.methodKey === 'rk4'
    ? 'Accuracy Comparison: RK4 vs Euler and RK2 Methods'
    : result.methodKey === 'taylor'
      ? 'Accuracy Comparison: Taylor vs Euler'
      : `Accuracy Comparison: ${result.method.short} vs Other Methods`;

  return `
    <div class="accuracy-section">
      <h3>${escapeHtml(title)}</h3>
      <div class="accuracy-grid">${comparisons.join('')}</div>
    </div>`;
}

function buildComparisonCard(result, compareResult) {
  const currentStats = getMethodErrorStats(result);
  const compareStats = getMethodErrorStats(compareResult);
  if (!currentStats || !compareStats) return '';

  const ratio = accuracyRatio(currentStats.finalError, compareStats.finalError);
  const cardClass = pickAccuracyCardClass(compareResult.methodKey);
  const ratioText = ratio === Infinity ? '∞' : (Number.isFinite(ratio) ? fmt(ratio, 2) : 'N/A');
  const message = buildAccuracyMessage(result.method.short, compareResult.method.short, ratio, currentStats.finalError, compareStats.finalError);

  return `
    <article class="accuracy-card ${cardClass}">
      <span class="accuracy-label">🏆 ${escapeHtml(result.method.short.toUpperCase())} vs ${escapeHtml(compareResult.method.short.toUpperCase())}</span>
      <strong>${ratioText}${ratioText === 'N/A' ? '' : '×'}</strong>
      <small>${escapeHtml(message)}</small>
    </article>`;
}

function accuracyRatio(currentError, compareError) {
  if (!Number.isFinite(currentError) || !Number.isFinite(compareError)) return NaN;
  if (currentError <= 1e-15 && compareError <= 1e-15) return 1;
  if (currentError <= 1e-15) return Infinity;
  return compareError / currentError;
}

function buildAccuracyMessage(currentName, compareName, ratio, currentError, compareError) {
  if (ratio === Infinity) return `${currentName} has almost zero final error and is much more accurate than ${compareName}!`;
  if (!Number.isFinite(ratio)) return `Accuracy comparison is not available for ${currentName} and ${compareName}.`;
  if (ratio >= 1) return `${currentName} is ${fmt(ratio, 2)}× more accurate than ${compareName}!`;
  return `${currentName} is ${fmt(ratio, 2)}× as accurate as ${compareName}.`;
}

function pickAccuracyCardClass(methodKey) {
  const map = {
    euler: 'accuracy-orange',
    taylor: 'accuracy-blue',
    heun: 'accuracy-cyan',
    midpoint: 'accuracy-purple',
    ralston: 'accuracy-green',
    rk4: 'accuracy-pink'
  };
  return map[methodKey] || 'accuracy-blue';
}

function renderSummary(result) {
  const last = result.points[result.points.length - 1];
  const heading = $('.summary-panel h2');
  if (heading) heading.textContent = 'Full Problem Solution';
  const label = $('.summary-panel .formula-line');
  if (label) label.textContent = 'Method formula:';
  const copyBtn = $('#copyBtn');
  if (copyBtn) copyBtn.textContent = 'Copy solution';

  const box = $('#metrics');
  if (!box) return;
  box.className = 'full-solution';
  box.innerHTML = buildFullProblemSolution(result);
}

function buildFullProblemSolution(result) {
  const stats = getMethodErrorStats(result);
  const last = result.points[result.points.length - 1];
  const problem = getCurrentProblemInfo(result.params);
  const accuracyHtml = buildAccuracyCards(result);

  const stepCards = result.points.slice(1).map((point, index) => {
    const previous = result.points[index];
    return renderSolutionStep(result.methodKey, previous, point, index + 1);
  }).join('');

  return `
    <div class="solution-intro">
      <div class="solution-stat"><span>Problem</span><strong>${escapeHtml(problem.title)}</strong><small>${escapeHtml(problem.equationLine)}</small></div>
      <div class="solution-stat"><span>Initial condition</span><strong>x₀ = ${fmt(result.params.x0)}, y₀ = ${fmt(result.params.y0)}</strong><small>Step size h = ${fmt(Math.abs(result.params.h))}</small></div>
      <div class="solution-stat"><span>Target</span><strong>Find y(${fmt(result.params.xEnd)})</strong><small>Using ${escapeHtml(result.method.label)}</small></div>
    </div>

    <div class="solution-block">
      <h3>1. Given problem</h3>
      <p>Solve the initial value problem using <strong>${escapeHtml(result.method.label)}</strong>.</p>
      <div class="solution-formula">dy/dx = f(x,y) = ${escapeHtml(problem.fText)}</div>
      <div class="solution-formula">Exact solution: ${escapeHtml(formatExactDisplay(problem.exactText))}</div>
      <p>Interval: from <strong>x = ${fmt(result.params.x0)}</strong> to <strong>x = ${fmt(result.params.xEnd)}</strong>, with step size <strong>h = ${fmt(Math.abs(result.params.h))}</strong>.</p>
    </div>

    <div class="solution-block">
      <h3>2. Formula used</h3>
      <div class="solution-formula">${result.method.formulaHtml}</div>
    </div>

    <div class="solution-block">
      <h3>3. Step-by-step calculation</h3>
      <div class="solution-steps">${stepCards}</div>
    </div>

    <div class="solution-final">
      <h3>Final answer</h3>
      <p><strong>${escapeHtml(result.method.short)} approximation:</strong> y(${fmt(last.x)}) = <strong>${fmt(last.y)}</strong></p>
      <p><strong>Exact value:</strong> y(${fmt(last.x)}) = <strong>${fmt(last.exact)}</strong></p>
      <p><strong>Absolute error:</strong> |Exact − Method| = <strong>${fmt(last.error)}</strong></p>
      <p><strong>Maximum error in all steps:</strong> ${fmt(stats.maxError)}</p>
    </div>

    ${accuracyHtml}
  `;
}

function formatExactDisplay(value) {
  const text = String(value || '').trim();
  if (!text) return 'Not provided';
  return /^y\s*=|^y\s*\(/i.test(text) ? text : `y(x) = ${text}`;
}

function getCurrentProblemInfo(params) {
  const fText = $('#fInput')?.value || '';
  const exactText = $('#exactInput')?.value || '';
  const active = EXAMPLES[state.activeExampleIndex];
  const matchesActiveExample = active
    && String(active.f) === String(fText)
    && String(active.exact) === String(exactText)
    && Number(active.x0) === Number(params.x0)
    && Number(active.y0) === Number(params.y0)
    && Number(active.xEnd) === Number(params.xEnd)
    && Number(active.h) === Number(params.h);

  const matchedIndex = EXAMPLES.findIndex(ex =>
    String(ex.f) === String(fText)
    && String(ex.exact) === String(exactText)
    && Number(ex.x0) === Number(params.x0)
    && Number(ex.y0) === Number(params.y0)
    && Number(ex.xEnd) === Number(params.xEnd)
    && Number(ex.h) === Number(params.h)
  );
  const example = matchesActiveExample ? active : (matchedIndex >= 0 ? EXAMPLES[matchedIndex] : null);
  return {
    title: example ? `Example ${EXAMPLES.indexOf(example) + 1}: ${example.name}` : 'Custom problem',
    equationLine: example ? example.equation : `y' = ${fText}`,
    fText,
    exactText: example?.exactReadable || exactText
  };
}

function renderSolutionStep(methodKey, prev, point, stepNumber) {
  const h = point.x - prev.x;
  const d = point.details || {};
  const base = `
    <div class="solution-step-head">
      <strong>Step ${stepNumber}</strong>
      <span>x${stepNumber - 1} = ${fmt(prev.x)}, y${stepNumber - 1} = ${fmt(prev.y)}, h = ${fmt(h)}</span>
    </div>`;
  let body = '';

  if (methodKey === 'euler') {
    body = `
      <p>k₁ = f(x${stepNumber - 1}, y${stepNumber - 1}) = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.k1)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + h × k₁ = ${fmt(prev.y)} + (${fmt(h)} × ${fmt(d.k1)}) = <strong>${fmt(point.y)}</strong></p>`;
  } else if (methodKey === 'heun') {
    const predictor = prev.y + h * d.k1;
    body = `
      <p>k₁ = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.k1)}</strong></p>
      <p>Predictor: y* = y${stepNumber - 1} + h × k₁ = ${fmt(prev.y)} + (${fmt(h)} × ${fmt(d.k1)}) = <strong>${fmt(predictor)}</strong></p>
      <p>k₂ = f(x${stepNumber - 1} + h, y*) = f(${fmt(prev.x + h)}, ${fmt(predictor)}) = <strong>${fmt(d.k2)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + (h/2)(k₁ + k₂) = ${fmt(prev.y)} + (${fmt(h)}/2)(${fmt(d.k1)} + ${fmt(d.k2)}) = <strong>${fmt(point.y)}</strong></p>`;
  } else if (methodKey === 'midpoint') {
    const midX = prev.x + h / 2;
    const midY = prev.y + (h / 2) * d.k1;
    body = `
      <p>k₁ = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.k1)}</strong></p>
      <p>Midpoint: x = ${fmt(midX)}, y = ${fmt(prev.y)} + (${fmt(h)}/2 × ${fmt(d.k1)}) = <strong>${fmt(midY)}</strong></p>
      <p>k₂ = f(${fmt(midX)}, ${fmt(midY)}) = <strong>${fmt(d.k2)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + h × k₂ = ${fmt(prev.y)} + (${fmt(h)} × ${fmt(d.k2)}) = <strong>${fmt(point.y)}</strong></p>`;
  } else if (methodKey === 'ralston') {
    const rX = prev.x + (2 * h) / 3;
    const rY = prev.y + (2 * h * d.k1) / 3;
    body = `
      <p>k₁ = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.k1)}</strong></p>
      <p>Ralston point: x = x${stepNumber - 1} + 2h/3 = <strong>${fmt(rX)}</strong>, y = y${stepNumber - 1} + 2hk₁/3 = <strong>${fmt(rY)}</strong></p>
      <p>k₂ = f(${fmt(rX)}, ${fmt(rY)}) = <strong>${fmt(d.k2)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + h(k₁/4 + 3k₂/4) = ${fmt(prev.y)} + ${fmt(h)}(${fmt(d.k1)}/4 + 3×${fmt(d.k2)}/4) = <strong>${fmt(point.y)}</strong></p>`;
  } else if (methodKey === 'rk4') {
    body = `
      <p>k₁ = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.k1)}</strong></p>
      <p>k₂ = f(x + h/2, y + hk₁/2) = f(${fmt(prev.x + h / 2)}, ${fmt(prev.y + h * d.k1 / 2)}) = <strong>${fmt(d.k2)}</strong></p>
      <p>k₃ = f(x + h/2, y + hk₂/2) = f(${fmt(prev.x + h / 2)}, ${fmt(prev.y + h * d.k2 / 2)}) = <strong>${fmt(d.k3)}</strong></p>
      <p>k₄ = f(x + h, y + hk₃) = f(${fmt(prev.x + h)}, ${fmt(prev.y + h * d.k3)}) = <strong>${fmt(d.k4)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + (h/6)(k₁ + 2k₂ + 2k₃ + k₄) = <strong>${fmt(point.y)}</strong></p>`;
  } else if (methodKey === 'taylor') {
    body = `
      <p>y′${stepNumber - 1} = f(${fmt(prev.x)}, ${fmt(prev.y)}) = <strong>${fmt(d.y1)}</strong></p>
      <p>y″${stepNumber - 1} ≈ <strong>${fmt(d.y2)}</strong>, y‴${stepNumber - 1} ≈ <strong>${fmt(d.y3)}</strong></p>
      <p>y${stepNumber} = y${stepNumber - 1} + hy′ + (h²/2)y″ + (h³/6)y‴ = <strong>${fmt(point.y)}</strong></p>`;
  }

  return `
    <article class="solution-step">
      ${base}
      ${body}
      <p class="solution-error">At x${stepNumber} = ${fmt(point.x)}: exact y = ${fmt(point.exact)}, absolute error = ${fmt(point.error)}</p>
    </article>`;
}

function buildPlainTextSolution(result) {
  const problem = getCurrentProblemInfo(result.params);
  const last = result.points[result.points.length - 1];
  const stats = getMethodErrorStats(result);
  const lines = [
    `${result.method.label} Full Problem Solution`,
    `Problem: ${problem.title}`,
    `dy/dx = ${problem.fText}`,
    `Exact solution = ${formatExactDisplay(problem.exactText)}`,
    `x0=${result.params.x0}, y0=${result.params.y0}, xEnd=${result.params.xEnd}, h=${result.params.h}`,
    `Formula: ${stripHtml(result.method.formulaHtml)}`,
    '',
    'Step-by-step calculation:'
  ];
  result.points.slice(1).forEach((point, index) => {
    const prev = result.points[index];
    lines.push(buildStepText(result.methodKey, prev, point, index + 1));
  });
  lines.push('', `Final ${result.method.short} approximation: y(${fmt(last.x)}) = ${fmt(last.y)}`);
  lines.push(`Exact value: ${fmt(last.exact)}`);
  lines.push(`Absolute error: ${fmt(last.error)}`);
  lines.push(`Max error: ${fmt(stats.maxError)}`);
  return lines.join('\n');
}

function buildStepText(methodKey, prev, point, stepNumber) {
  const h = point.x - prev.x;
  const d = point.details || {};
  const prefix = `Step ${stepNumber}: x${stepNumber - 1}=${fmt(prev.x)}, y${stepNumber - 1}=${fmt(prev.y)}, h=${fmt(h)}`;
  let calc = '';
  if (methodKey === 'euler') calc = `k1=${fmt(d.k1)}; y${stepNumber}=${fmt(prev.y)}+${fmt(h)}*${fmt(d.k1)}=${fmt(point.y)}`;
  else if (methodKey === 'heun') calc = `k1=${fmt(d.k1)}, k2=${fmt(d.k2)}; y${stepNumber}=y+(h/2)(k1+k2)=${fmt(point.y)}`;
  else if (methodKey === 'midpoint') calc = `k1=${fmt(d.k1)}, k2=${fmt(d.k2)}; y${stepNumber}=y+h*k2=${fmt(point.y)}`;
  else if (methodKey === 'ralston') calc = `k1=${fmt(d.k1)}, k2=${fmt(d.k2)}; y${stepNumber}=y+h(k1/4+3k2/4)=${fmt(point.y)}`;
  else if (methodKey === 'rk4') calc = `k1=${fmt(d.k1)}, k2=${fmt(d.k2)}, k3=${fmt(d.k3)}, k4=${fmt(d.k4)}; y${stepNumber}=${fmt(point.y)}`;
  else if (methodKey === 'taylor') calc = `y'=${fmt(d.y1)}, y''≈${fmt(d.y2)}, y'''≈${fmt(d.y3)}; y${stepNumber}=${fmt(point.y)}`;
  return `${prefix}\n${calc}\nExact=${fmt(point.exact)}, error=${fmt(point.error)}`;
}

function stripHtml(html) {
  const temp = document.createElement('div');
  temp.innerHTML = html || '';
  return temp.textContent || temp.innerText || '';
}


function renderCharts() {
  const result = state.result;
  if (!result || typeof Plotly === 'undefined') return;
  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const dark = theme === 'dark';
  const textColor = dark ? '#f4f7f8' : '#132125';
  const gridColor = dark ? 'rgba(85,198,179,.18)' : 'rgba(45,108,94,.16)';
  const zeroColor = dark ? 'rgba(85,198,179,.24)' : 'rgba(45,108,94,.22)';
  const compareColor = dark ? '#8ddfd2' : '#2d6c5e';
  const layoutBase = {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { color: textColor, size: 12 },
    margin: { l: 58, r: 18, t: 42, b: 56 },
    hovermode: 'closest',
    legend: { orientation: 'h', x: 0, y: 1.12, yanchor: 'bottom', font: { size: 12, color: textColor } },
    xaxis: { title: 'x', gridcolor: gridColor, zerolinecolor: zeroColor },
    yaxis: { title: 'y', gridcolor: gridColor, zerolinecolor: zeroColor }
  };

  const solutionTraces = [
    {
      x: state.exactSeries.map(p => p.x),
      y: state.exactSeries.map(p => p.y),
      type: 'scatter', mode: 'lines', name: 'Exact solution curve',
      hovertemplate: 'Exact curve<br>x=%{x:.6f}<br>y=%{y:.8f}<extra></extra>',
      line: { width: 4, color: '#55c6b3' }
    },
    {
      x: result.points.map(p => p.x),
      y: result.points.map(p => p.y),
      type: 'scatter', mode: 'lines+markers', name: `${result.method.short} method curve`,
      customdata: result.points.map(p => [p.i, p.exact, p.error, result.method.short]),
      hovertemplate: `%{customdata[3]}<br>step=%{customdata[0]}<br>x=%{x:.6f}<br>y=%{y:.8f}<br>exact=%{customdata[1]:.8f}<br>error=%{customdata[2]:.8e}<extra></extra>`,
      marker: { size: 8, color: '#e24d5d', line: { width: 1, color: dark ? '#ffffff' : '#172528' } },
      line: { width: 3, color: '#3f96ad' }
    }
  ];

  if (state.compareResult) {
    solutionTraces.push({
      x: state.compareResult.points.map(p => p.x),
      y: state.compareResult.points.map(p => p.y),
      type: 'scatter', mode: 'lines+markers', name: `${state.compareResult.method.short} previous method`,
      customdata: state.compareResult.points.map(p => [p.i, p.exact, p.error, state.compareResult.method.short]),
      hovertemplate: `%{customdata[3]} previous<br>step=%{customdata[0]}<br>x=%{x:.6f}<br>y=%{y:.8f}<br>exact=%{customdata[1]:.8f}<br>error=%{customdata[2]:.8e}<extra></extra>`,
      marker: { size: 7, color: compareColor, symbol: 'diamond', line: { width: 1, color: dark ? '#ffffff' : '#172528' } },
      line: { width: 2.5, color: compareColor, dash: 'dot' }
    });
  }

  Plotly.react('solutionChart', solutionTraces, { ...layoutBase }, { responsive: true, displaylogo: false });

  const errorTraces = [{
    x: result.points.map(p => p.x), y: result.points.map(p => p.error),
    type: 'scatter', mode: 'lines+markers', name: `${result.method.short} absolute error`,
    customdata: result.points.map(p => [p.i, p.y, p.exact, result.method.short]),
    hovertemplate: '%{customdata[3]} error<br>step=%{customdata[0]}<br>x=%{x:.6f}<br>error=%{y:.8e}<br>method=%{customdata[1]:.8f}<br>exact=%{customdata[2]:.8f}<extra></extra>',
    marker: { size: 8, color: '#e24d5d', line: { width: 1, color: dark ? '#ffffff' : '#172528' } },
    line: { width: 3, color: '#e24d5d' }
  }];

  if (state.compareResult) {
    errorTraces.push({
      x: state.compareResult.points.map(p => p.x), y: state.compareResult.points.map(p => p.error),
      type: 'scatter', mode: 'lines+markers', name: `${state.compareResult.method.short} previous error`,
      customdata: state.compareResult.points.map(p => [p.i, p.y, p.exact, state.compareResult.method.short]),
      hovertemplate: '%{customdata[3]} previous error<br>step=%{customdata[0]}<br>x=%{x:.6f}<br>error=%{y:.8e}<br>method=%{customdata[1]:.8f}<br>exact=%{customdata[2]:.8f}<extra></extra>',
      marker: { size: 7, color: compareColor, symbol: 'diamond', line: { width: 1, color: dark ? '#ffffff' : '#172528' } },
      line: { width: 2.5, color: compareColor, dash: 'dot' }
    });
  }

  Plotly.react('errorChart', errorTraces, { ...layoutBase, yaxis: { ...layoutBase.yaxis, title: 'Absolute error' } }, { responsive: true, displaylogo: false });
  attachChartClickHandlers();
}


function attachChartClickHandlers() {
  const solution = $('#solutionChart');
  const error = $('#errorChart');
  if (solution) {
    solution.removeAllListeners?.('plotly_click');
    solution.on('plotly_click', (event) => {
      const point = event.points?.[0];
      if (!point) return;
      if (point.curveNumber === 1) renderSelectedPoint(state.result.points[point.pointIndex], state.result.method.short);
      if (point.curveNumber === 2 && state.compareResult) renderSelectedPoint(state.compareResult.points[point.pointIndex], state.compareResult.method.short);
      if (point.curveNumber === 0) renderExactClick(point.x, point.y);
    });
  }
  if (error) {
    error.removeAllListeners?.('plotly_click');
    error.on('plotly_click', (event) => {
      const point = event.points?.[0];
      if (!point) return;
      if (point.curveNumber === 0) renderSelectedPoint(state.result.points[point.pointIndex], state.result.method.short);
      if (point.curveNumber === 1 && state.compareResult) renderSelectedPoint(state.compareResult.points[point.pointIndex], state.compareResult.method.short);
    });
  }
}


function renderExactClick(x, y) {
  const nearest = nearestMethodPoint(x);
  $('#selectedPoint').innerHTML = `
    <h3>Clicked exact-curve point</h3>
    <p>Exact curve values are continuous. The nearest method step is shown for comparison.</p>
    <div class="selected-grid">
      <div class="selected-item"><span>Clicked x</span><strong>${fmt(x)}</strong></div>
      <div class="selected-item"><span>Exact y</span><strong>${fmt(y)}</strong></div>
      <div class="selected-item"><span>Nearest step</span><strong>${nearest ? nearest.i : '-'}</strong></div>
      <div class="selected-item"><span>Nearest error</span><strong>${nearest ? fmt(nearest.error) : '-'}</strong></div>
    </div>`;
}

function nearestMethodPoint(x) {
  if (!state.result) return null;
  return state.result.points.reduce((best, current) => !best || Math.abs(current.x - x) < Math.abs(best.x - x) ? current : best, null);
}

function renderSelectedPoint(p, label = state.result?.method?.short || "Method") {
  if (!p) return;
  const detailKeys = Object.keys(p.details || {});
  const details = detailKeys.length
    ? detailKeys.map(key => `<div class="selected-item"><span>${escapeHtml(key)}</span><strong>${fmt(p.details[key])}</strong></div>`).join('')
    : '<div class="selected-item"><span>Slope details</span><strong>Initial point</strong></div>';
  $('#selectedPoint').innerHTML = `
    <h3>Selected point value</h3>
    <p>Showing details for <strong>${escapeHtml(label)}</strong>. Click another marker on the solution or error graph to update this card.</p>
    <div class="selected-grid">
      <div class="selected-item"><span>Step</span><strong>${p.i}</strong></div>
      <div class="selected-item"><span>x</span><strong>${fmt(p.x)}</strong></div>
      <div class="selected-item"><span>Method y</span><strong>${fmt(p.y)}</strong></div>
      <div class="selected-item"><span>Exact y</span><strong>${fmt(p.exact)}</strong></div>
      <div class="selected-item"><span>Absolute error</span><strong>${fmt(p.error)}</strong></div>
      ${details}
    </div>`;
}

function renderTable(result) {
  const keys = getDetailColumns(result.methodKey);
  const header = ['Step', 'x', 'Method y', 'Exact y', 'Abs. error', ...keys].map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const rows = result.points.map(p => `
    <tr><td>${p.i}</td><td>${fmt(p.x)}</td><td>${fmt(p.y)}</td><td>${fmt(p.exact)}</td><td>${fmt(p.error)}</td>${keys.map(k => `<td>${fmt(p.details?.[k])}</td>`).join('')}</tr>
  `).join('');
  $('#resultTable').innerHTML = `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
}

function getDetailColumns(methodKey) {
  if (methodKey === 'euler') return ['k1'];
  if (methodKey === 'taylor') return ['y1', 'y2', 'y3'];
  if (methodKey === 'rk4') return ['k1', 'k2', 'k3', 'k4'];
  return ['k1', 'k2'];
}

function copySummary() {
  if (!state.result) return;
  navigator.clipboard?.writeText(buildPlainTextSolution(state.result));
}

function downloadCSV() {
  if (!state.result) return;
  const keys = getDetailColumns(state.result.methodKey);
  const hasCompare = !!state.compareResult;
  const header = ['step', 'x', 'method_y', 'exact_y', 'absolute_error', ...(hasCompare ? ['previous_method_y', 'previous_method_error'] : []), ...keys];
  const lines = [header.join(',')];
  state.result.points.forEach((p, idx) => {
    const prev = hasCompare ? state.compareResult.points[idx] : null;
    lines.push([p.i, p.x, p.y, p.exact, p.error, ...(hasCompare ? [prev?.y ?? '', prev?.error ?? ''] : []), ...keys.map(k => p.details?.[k] ?? '')].join(','));
  });
  const blob = new Blob([lines.join('\\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.result.method.short.toLowerCase()}-result.csv`;
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}


function runPageInitializers() {
  initHomeChart();
  initContactForm();
  initTheoryNavigation();
  const methodKey = document.body.dataset.method;
  if (methodKey) {
    initMethodPage(methodKey);
  } else {
    state.methodKey = null;
    state.result = null;
    state.compareResult = null;
    state.compareResults = [];
    state.exactSeries = [];
    state.errorSeries = [];
  }
  initRK4UseCases();
  if ($('#pythonCode')) initPythonPage();
  updateActiveNavigation();
}

function initSpaRouter() {
  if (!window.RK_SPA_ROUTES || window.__rkSpaRouterReady) return;
  window.__rkSpaRouterReady = true;

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target && link.target !== '_self') return;

    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin || !/\.html?$/.test(url.pathname)) return;

    const route = getRouteFromUrl(url);
    if (!window.RK_SPA_ROUTES[route]) return;

    event.preventDefault();
    navigateToRoute(route, true);
  });

  window.addEventListener('popstate', () => {
    const route = getRouteFromUrl(window.location);
    navigateToRoute(route, false);
  });

  window.addEventListener('hashchange', () => {
    if (window.__rkIgnoreHashChange) {
      window.__rkIgnoreHashChange = false;
      return;
    }

    const hash = decodeURIComponent((window.location.hash || '').replace(/^#/, '')).split('?')[0];

    // Hashes that match page routes are used only for the file:// fallback router.
    if (hash && window.RK_SPA_ROUTES?.[hash.toLowerCase()]) {
      navigateToRoute(hash.toLowerCase(), false);
      return;
    }

    // Normal in-page theory anchors like #ivp, #euler-theory, #comparison-theory
    // must scroll inside the current Learn page, not reload/re-render the SPA route.
    if (hash) {
      handleTheoryAnchor(hash, true);
    }
  });
}

function initTheoryNavigation() {
  const theoryLinks = $$('.theory-nav a[href^="#"], .theory-mini-card[href^="#"]');
  if (!theoryLinks.length) return;

  theoryLinks.forEach(link => {
    link.addEventListener('click', (event) => {
      const hash = (link.getAttribute('href') || '').replace(/^#/, '');
      if (!hash) return;
      const target = document.getElementById(hash);
      if (!target) return;

      event.preventDefault();
      handleTheoryAnchor(hash, true);
      try {
        history.replaceState(history.state || {}, '', `${window.location.pathname}#${hash}`);
      } catch (error) {
        window.__rkIgnoreHashChange = true;
        window.location.hash = hash;
      }
    });
  });

  // On direct open/reload with a theory hash, scroll to that section after SPA reveal.
  const initialHash = decodeURIComponent((window.location.hash || '').replace(/^#/, '')).split('?')[0];
  if (initialHash && document.getElementById(initialHash) && !window.RK_SPA_ROUTES?.[initialHash.toLowerCase()]) {
    window.setTimeout(() => handleTheoryAnchor(initialHash, false), 350);
  }
}

function handleTheoryAnchor(hash, smooth = true) {
  const id = String(hash || '').replace(/^#/, '');
  if (!id) return false;
  const target = document.getElementById(id);
  if (!target) return false;

  const headerHeight = $('.site-header')?.offsetHeight || 0;
  const stickyTheoryNav = $('.theory-nav')?.offsetHeight || 0;
  const offset = Math.max(90, headerHeight + stickyTheoryNav + 20);
  const top = target.getBoundingClientRect().top + window.scrollY - offset;

  window.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
  updateTheoryActiveTab(id);
  return true;
}

function updateTheoryActiveTab(id) {
  $$('.theory-nav .tab').forEach(tab => {
    const tabId = (tab.getAttribute('href') || '').replace(/^#/, '');
    tab.classList.toggle('active', tabId === id);
  });
}

function getRouteFromUrl(urlLike) {
  const url = new URL(urlLike.href || String(urlLike), window.location.href);
  const hashRoute = decodeURIComponent((url.hash || '').replace(/^#/, '')).split('?')[0].toLowerCase();
  if (hashRoute && window.RK_SPA_ROUTES?.[hashRoute]) return hashRoute;
  const file = (url.pathname.split('/').pop() || 'index.html').toLowerCase();
  return file === '' ? 'index.html' : file;
}

const ROUTE_TRANSITION_DIRECTIONS = {
  'index.html': 'left',
  'euler.html': 'right',
  'taylor.html': 'top',
  'rk2-heun.html': 'bottom',
  'rk2-midpoint.html': 'left',
  'rk2-ralston.html': 'right',
  'rk4.html': 'top',
  'learn.html': 'bottom',
  'python.html': 'left',
  'about.html': 'right',
  'contact.html': 'top'
};

const TRANSITION_VECTORS = {
  left: { enterX: '-96px', enterY: '0px', leaveX: '70px', leaveY: '0px' },
  right: { enterX: '96px', enterY: '0px', leaveX: '-70px', leaveY: '0px' },
  top: { enterX: '0px', enterY: '-86px', leaveX: '0px', leaveY: '64px' },
  bottom: { enterX: '0px', enterY: '86px', leaveX: '0px', leaveY: '-64px' }
};

function setTransitionDirection(route) {
  const direction = ROUTE_TRANSITION_DIRECTIONS[route] || 'right';
  const vector = TRANSITION_VECTORS[direction] || TRANSITION_VECTORS.right;
  document.documentElement.style.setProperty('--spa-enter-x', vector.enterX);
  document.documentElement.style.setProperty('--spa-enter-y', vector.enterY);
  document.documentElement.style.setProperty('--spa-leave-x', vector.leaveX);
  document.documentElement.style.setProperty('--spa-leave-y', vector.leaveY);
  document.body.dataset.transitionDirection = direction;
}

function getRevealVector(index) {
  const directions = [
    { x: '-54px', y: '0px' },
    { x: '54px', y: '0px' },
    { x: '0px', y: '-48px' },
    { x: '0px', y: '48px' }
  ];
  return directions[index % directions.length];
}

function navigateToRoute(route, pushHistory = true) {
  const page = window.RK_SPA_ROUTES?.[route] || window.RK_SPA_ROUTES?.['index.html'];
  const current = getRouteFromUrl(window.location);
  if (!page) return;

  if (window.__rkRouteAnimating) return;
  if (current === route && pushHistory) {
    animateCurrentPageAgain();
    return;
  }

  preserveCurrentRouteState();
  setTransitionDirection(route);
  window.__rkRouteAnimating = true;
  document.body.classList.add('spa-transitioning');

  if (pushHistory && current !== route) {
    try {
      history.pushState({ route }, '', route);
    } catch (error) {
      // file:// fallback: keep SPA behavior even when the browser blocks pushState path changes.
      window.__rkIgnoreHashChange = true;
      window.location.hash = route;
    }
  }

  const oldMain = document.querySelector('main');
  if (oldMain) oldMain.classList.add('spa-leave');

  window.setTimeout(() => {
    if (page.method) document.body.dataset.method = page.method;
    else delete document.body.dataset.method;

    document.title = page.title || 'Numerical RK Learning Platform';
    const currentMain = document.querySelector('main');
    if (currentMain) currentMain.outerHTML = page.main;
    else document.querySelector('.site-header')?.insertAdjacentHTML('afterend', page.main);

    const nextMain = document.querySelector('main');
    prepareRouteReveal(nextMain);
    if (nextMain) nextMain.classList.add('spa-enter');

    updateFooterForRoute(route);
    runPageInitializers();
    closeMobileNavigation();
    window.scrollTo({ top: 0, behavior: 'auto' });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => animateRouteReveal(nextMain));
    });

    window.setTimeout(() => {
      document.body.classList.remove('spa-transitioning');
      window.__rkRouteAnimating = false;
    }, 980);
  }, 420);
}

function prepareRouteReveal(main) {
  if (!main) return;
  const revealTargets = [
    ...main.querySelectorAll('section'),
    ...main.querySelectorAll('.card, .panel, .method-card, .feature-card, .academic-mini, .method-map-item')
  ];

  revealTargets.forEach((item, index) => {
    const vector = getRevealVector(index);
    item.classList.remove('route-reveal-in');
    item.classList.add('route-reveal');
    item.style.setProperty('--reveal-x', vector.x);
    item.style.setProperty('--reveal-y', vector.y);
    item.style.setProperty('--reveal-delay', `${Math.min(index * 80, 820)}ms`);
  });
}

function animateRouteReveal(main) {
  if (!main) return;
  main.classList.add('spa-enter-active');
  main.querySelectorAll('.route-reveal').forEach(item => item.classList.add('route-reveal-in'));
}

function animateCurrentPageAgain() {
  const main = document.querySelector('main');
  if (!main) return;
  prepareRouteReveal(main);
  main.classList.remove('spa-enter-active');
  main.classList.add('spa-enter');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => animateRouteReveal(main));
  });
}

function preserveCurrentRouteState() {
  if (document.body.dataset.method && $('#methodForm')) {
    saveMethodFormState(false);
  }
  if ($('#pythonCode')) savePythonState();
}

function updateActiveNavigation() {
  const route = getRouteFromUrl(window.location);
  $$('.nav-link').forEach(link => {
    const linkRoute = getRouteFromUrl(new URL(link.getAttribute('href'), window.location.href));
    link.classList.toggle('active', linkRoute === route);
  });
  $$('.dropdown-menu a').forEach(link => {
    const linkRoute = getRouteFromUrl(new URL(link.getAttribute('href'), window.location.href));
    link.classList.toggle('active', linkRoute === route);
  });
  const rk2Active = ['rk2-heun.html', 'rk2-midpoint.html', 'rk2-ralston.html'].includes(route);
  $$('.dropdown-toggle').forEach(btn => btn.classList.toggle('active', rk2Active));
}

function updateFooterForRoute(route) {
  const footerBottom = $('.footer-bottom .footer-dynamic') || $('.footer-bottom span:nth-child(2)') || $('.footer-bottom span:last-child');
  if (!footerBottom) return;
  const page = window.RK_SPA_ROUTES?.[route];
  if (page?.footerText) footerBottom.textContent = page.footerText;
}

function closeMobileNavigation() {
  $('#navLinks')?.classList.remove('open');
  $$('.dropdown.open').forEach(dropdown => dropdown.classList.remove('open'));
}

function methodStateKey(methodKey) {
  return `${METHOD_STATE_PREFIX}${methodKey || 'unknown'}`;
}

function getMethodFormValues() {
  if (!$('#methodForm')) return null;
  return {
    f: $('#fInput')?.value || '',
    exact: $('#exactInput')?.value || '',
    x0: $('#x0Input')?.value || '',
    y0: $('#y0Input')?.value || '',
    xEnd: $('#xEndInput')?.value || '',
    h: $('#hInput')?.value || ''
  };
}

function applyMethodFormValues(values) {
  if (!values) return;
  if ($('#fInput')) $('#fInput').value = values.f ?? '';
  if ($('#exactInput')) $('#exactInput').value = values.exact ?? '';
  if ($('#x0Input')) $('#x0Input').value = values.x0 ?? '';
  if ($('#y0Input')) $('#y0Input').value = values.y0 ?? '';
  if ($('#xEndInput')) $('#xEndInput').value = values.xEnd ?? '';
  if ($('#hInput')) $('#hInput').value = values.h ?? '';
}

function updateExampleButtons(index) {
  $$('.example-btn').forEach((btn, i) => btn.classList.toggle('active', i === index));
}

function saveMethodFormState(solved = false) {
  if (!state.methodKey || !$('#methodForm')) return;
  const payload = {
    values: getMethodFormValues(),
    activeExampleIndex: state.activeExampleIndex,
    solved: Boolean(solved),
    updatedAt: Date.now()
  };
  try { localStorage.setItem(methodStateKey(state.methodKey), JSON.stringify(payload)); } catch (error) {}
}

function loadMethodFormState(methodKey) {
  try {
    const raw = localStorage.getItem(methodStateKey(methodKey));
    if (!raw) return null;
    const saved = JSON.parse(raw);
    saved.solved = false;
    return saved;
  } catch (error) {
    return null;
  }
}

function clearMethodFormState(methodKey) {
  try { localStorage.removeItem(methodStateKey(methodKey)); } catch (error) {}
}

let pythonPyodideInstance = null;
let pythonRuntimeLoading = null;

function initPythonPage() {
  const editor = $('#pythonCode');
  if (!editor) return;

  const defaultPythonCode = editor.dataset.defaultCode || editor.value;
  editor.dataset.defaultCode = defaultPythonCode;

  const saved = loadPythonState();
  if (saved?.code) editor.value = saved.code;

  const selected = getSelectedPythonMethod(editor.value) || saved?.method || 'rk4';
  setPythonMethod(selected, false);

  $$('.method-pill').forEach(btn => {
    btn.addEventListener('click', () => setPythonMethod(btn.dataset.method));
  });

  editor.addEventListener('input', savePythonState);

  $('#resetPythonBtn')?.addEventListener('click', () => {
    editor.value = defaultPythonCode;
    setPythonMethod('rk4');
    setText('#pythonOutput', 'Output will appear here after running the code.');
    $('#runnerResults')?.classList.remove('show');
    setText('#pythonStatus', 'Code reset.');
    savePythonState();
  });

  $('#copyPythonBtn')?.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(editor.value);
    setText('#pythonStatus', 'Python code copied to clipboard.');
  });

  $('#runPythonBtn')?.addEventListener('click', runPythonCode);
}

function getSelectedPythonMethod(code) {
  const match = String(code || '').match(/DEMO_METHOD\s*=\s*["']([a-zA-Z0-9_-]+)["']/);
  return match ? match[1] : null;
}

function setPythonMethod(method, save = true) {
  const editor = $('#pythonCode');
  if (!editor) return;
  editor.value = editor.value.replace(/DEMO_METHOD\s*=\s*["'][a-zA-Z0-9_-]+["']/, `DEMO_METHOD = "${method}"`);
  $$('.method-pill').forEach(btn => btn.classList.toggle('active', btn.dataset.method === method));
  setText('#pythonStatus', `Selected ${method.toUpperCase()}. Click Run Code.`);
  if (save) savePythonState();
}

function savePythonState() {
  const editor = $('#pythonCode');
  if (!editor) return;
  const payload = {
    code: editor.value,
    method: getSelectedPythonMethod(editor.value) || 'rk4',
    updatedAt: Date.now()
  };
  try { localStorage.setItem(PYTHON_STATE_KEY, JSON.stringify(payload)); } catch (error) {}
}

function loadPythonState() {
  try {
    const raw = localStorage.getItem(PYTHON_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function ensurePyodideRuntimeScript() {
  if (window.loadPyodide) return Promise.resolve();
  if (pythonRuntimeLoading) return pythonRuntimeLoading;
  pythonRuntimeLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Pyodide could not load. Check your internet connection or run using Live Server.'));
    document.head.appendChild(script);
  });
  return pythonRuntimeLoading;
}

function pythonPlotLayout(title, yTitle) {
  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const dark = theme === 'dark';
  return {
    title: { text: title, font: { size: 18 } },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: dark ? '#0b1e20' : '#ffffff',
    font: { color: dark ? '#ecfdf5' : '#152126' },
    margin: { l: 54, r: 24, t: 56, b: 54 },
    xaxis: { title: 'x', gridcolor: dark ? '#284246' : '#e5e7eb', zerolinecolor: dark ? '#284246' : '#e5e7eb' },
    yaxis: { title: yTitle, gridcolor: dark ? '#284246' : '#e5e7eb', zerolinecolor: dark ? '#284246' : '#e5e7eb' },
    legend: { orientation: 'h', y: 1.12, x: 0 }
  };
}

function renderPythonSingle(results) {
  const table = results.table;
  const x = table.map(r => r.x);
  const approx = table.map(r => r.y_approx);
  const exact = table.map(r => r.y_exact);
  const error = table.map(r => r.abs_error);

  setText('#graphTitle', `${results.title}: exact curve vs method curve`);
  Plotly.newPlot('pythonGraph', [
    { x, y: exact, type: 'scatter', mode: 'lines', name: 'Exact solution curve', line: { width: 4 } },
    { x, y: approx, type: 'scatter', mode: 'lines+markers', name: results.title, marker: { size: 8 }, line: { width: 3 } }
  ], pythonPlotLayout(`${results.title} approximation`, 'y value'), { responsive: true, displaylogo: false });

  Plotly.newPlot('pythonErrorGraph', [
    { x, y: error, type: 'scatter', mode: 'lines+markers', name: 'Absolute error', marker: { size: 8 }, line: { width: 3 } }
  ], pythonPlotLayout(`${results.title} error curve`, 'absolute error'), { responsive: true, displaylogo: false });

  const rows = table.map(row => `
    <tr>
      <td>${row.n}</td>
      <td>${row.x.toFixed(3)}</td>
      <td>${row.y_approx.toFixed(8)}</td>
      <td>${row.y_exact.toFixed(8)}</td>
      <td>${row.abs_error.toFixed(8)}</td>
    </tr>`).join('');
  $('#resultTableWrap').innerHTML = `
    <table class="result-table">
      <thead><tr><th>n</th><th>x</th><th>Approx y</th><th>Exact y</th><th>Abs error</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderPythonAll(results) {
  const methods = results.methods;
  const first = methods[0].table;
  const x = first.map(r => r.x);
  const exact = first.map(r => r.y_exact);
  const approxTraces = [
    { x, y: exact, type: 'scatter', mode: 'lines', name: 'Exact solution curve', line: { width: 4 } }
  ];
  const errorTraces = [];

  methods.forEach(item => {
    approxTraces.push({
      x: item.table.map(r => r.x),
      y: item.table.map(r => r.y_approx),
      type: 'scatter', mode: 'lines+markers', name: item.title,
      marker: { size: 6 }, line: { width: 2 }
    });
    errorTraces.push({
      x: item.table.map(r => r.x),
      y: item.table.map(r => r.abs_error),
      type: 'scatter', mode: 'lines+markers', name: item.title,
      marker: { size: 6 }, line: { width: 2 }
    });
  });

  setText('#graphTitle', 'All methods: exact curve vs numerical curves');
  Plotly.newPlot('pythonGraph', approxTraces, pythonPlotLayout('All methods comparison', 'y value'), { responsive: true, displaylogo: false });
  Plotly.newPlot('pythonErrorGraph', errorTraces, pythonPlotLayout('All methods error comparison', 'absolute error'), { responsive: true, displaylogo: false });

  const rows = methods.map(item => `
    <tr>
      <td>${item.title}</td>
      <td>${item.summary.final_approx.toFixed(8)}</td>
      <td>${item.summary.final_exact.toFixed(8)}</td>
      <td>${item.summary.final_error.toFixed(10)}</td>
      <td>${item.summary.max_error.toFixed(10)}</td>
    </tr>`).join('');
  $('#resultTableWrap').innerHTML = `
    <table class="result-table">
      <thead><tr><th>Method</th><th>Final approx</th><th>Final exact</th><th>Final error</th><th>Max error</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderPythonGraphs(results) {
  $('#runnerResults')?.classList.add('show');
  if (results.mode === 'all') renderPythonAll(results);
  else renderPythonSingle(results);
}

async function runPythonCode() {
  const status = $('#pythonStatus');
  const output = $('#pythonOutput');
  const btn = $('#runPythonBtn');
  if (!status || !output || !btn) return;

  btn.disabled = true;
  output.textContent = '';
  $('#runnerResults')?.classList.remove('show');

  try {
    await ensurePyodideRuntimeScript();
    if (!window.loadPyodide) throw new Error('Pyodide could not load. Check your internet connection or run using Live Server.');
    if (!pythonPyodideInstance) {
      status.textContent = 'Loading Python runtime. Please wait...';
      pythonPyodideInstance = await loadPyodide();
    }

    let stdout = '';
    let stderr = '';
    pythonPyodideInstance.setStdout({ batched: text => { stdout += text + '\n'; } });
    pythonPyodideInstance.setStderr({ batched: text => { stderr += text + '\n'; } });

    status.textContent = 'Running Python code...';
    await pythonPyodideInstance.runPythonAsync($('#pythonCode').value);

    const proxy = pythonPyodideInstance.globals.get('RESULTS');
    const results = proxy.toJs({ dict_converter: Object.fromEntries });
    proxy.destroy();

    output.textContent = (stdout || 'Code ran successfully.') + (stderr ? '\nErrors:\n' + stderr : '');
    renderPythonGraphs(results);
    status.textContent = 'Run complete. Graph output generated below.';
    savePythonState();
  } catch (error) {
    output.textContent = String(error);
    status.textContent = 'Run failed. Check internet connection and Python syntax.';
  } finally {
    btn.disabled = false;
  }
}

function compileExpression(expression, variables) {
  const raw = (expression || '').trim();
  if (!raw) throw new Error('Function and exact solution fields are required.');
  const prepared = prepareExpression(raw);
  try {
    const fn = new Function(...variables, `"use strict"; return Number(${prepared});`);
    const testArgs = variables.map((v, i) => i === 0 ? 0.25 : 1.1);
    const test = fn(...testArgs);
    if (!Number.isFinite(test)) throw new Error('expression returned a non-finite test value');
    return fn;
  } catch (error) {
    throw new Error(`Invalid expression: ${raw}. ${error.message}`);
  }
}

function prepareExpression(expression) {
  let out = expression.trim();
  out = out.replace(/\^/g, '**');
  out = out.replace(/\b(ln)\s*\(/g, 'Math.log(');
  out = out.replace(/\b(sin|cos|tan|asin|acos|atan|exp|log|sqrt|abs|pow|min|max|floor|ceil|round)\s*\(/g, 'Math.$1(');
  out = out.replace(/\bpi\b/gi, 'Math.PI');
  out = out.replace(/\be\b/g, 'Math.E');
  return out;
}

function showError(message) {
  const box = $('#errorBox');
  if (!box) return;
  if (!message) { box.classList.remove('show'); box.textContent = ''; return; }
  box.textContent = message; box.classList.add('show');
}

function fmt(value, digits = 8) {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) >= 1e5 || (Math.abs(value) > 0 && Math.abs(value) < 1e-5)) return value.toExponential(6);
  return Number(value.toFixed(digits)).toString();
}

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

/* ==================== RK4 PRACTICAL USE CASES ==================== */
function initRK4UseCases() {
  const root = $('#rk4UseCases');
  if (!root) return;
  root.querySelectorAll('[data-rk4-usecase]').forEach(btn => {
    btn.addEventListener('click', () => setRK4UseCase(btn.dataset.rk4Usecase));
  });
  root.querySelectorAll('[data-rk4-run]').forEach(btn => {
    btn.addEventListener('click', () => runRK4UseCase(btn.dataset.rk4Run));
  });
  root.querySelectorAll('[data-rk4-control]').forEach(input => {
    input.addEventListener('input', () => {
      const type = input.dataset.rk4Control;
      if (root.querySelector(`[data-rk4-panel="${type}"]`)?.classList.contains('active')) runRK4UseCase(type);
    });
  });
  const active = root.querySelector('.rk4-usecase-tab.active')?.dataset.rk4Usecase || 'aerospace';
  requestAnimationFrame(() => runRK4UseCase(active));
}

function setRK4UseCase(type) {
  const root = $('#rk4UseCases');
  if (!root || !type) return;
  root.querySelectorAll('[data-rk4-usecase]').forEach(btn => btn.classList.toggle('active', btn.dataset.rk4Usecase === type));
  root.querySelectorAll('[data-rk4-panel]').forEach(panel => panel.classList.toggle('active', panel.dataset.rk4Panel === type));
  requestAnimationFrame(() => runRK4UseCase(type));
}

function runActiveRK4UseCase() {
  const root = $('#rk4UseCases');
  if (!root) return;
  const active = root.querySelector('.rk4-usecase-tab.active')?.dataset.rk4Usecase || 'aerospace';
  runRK4UseCase(active);
}

function runRK4UseCase(type) {
  if (typeof Plotly === 'undefined') return;
  const runners = {
    aerospace: runRK4AerospaceSim,
    physics: runRK4PhysicsSim,
    biology: runRK4BiologySim,
    finance: runRK4FinanceSim,
    chemical: runRK4ChemicalSim,
    climate: runRK4ClimateSim
  };
  runners[type]?.();
}

function getRK4PlotColors() {
  const css = getComputedStyle(document.documentElement);
  const theme = document.documentElement.getAttribute('data-theme') || 'light';
  return {
    theme,
    text: css.getPropertyValue('--text').trim() || '#132125',
    heading: css.getPropertyValue('--heading').trim() || '#0a1518',
    muted: css.getPropertyValue('--muted').trim() || '#5e7375',
    brand: css.getPropertyValue('--brand').trim() || '#55c6b3',
    brand2: css.getPropertyValue('--brand-2').trim() || '#3f96ad',
    blue: css.getPropertyValue('--blue').trim() || '#25a5d2',
    green: css.getPropertyValue('--green').trim() || '#22a06b',
    grid: theme === 'dark' ? 'rgba(85,198,179,.18)' : 'rgba(45,108,94,.16)',
    fill: theme === 'dark' ? 'rgba(85,198,179,.14)' : 'rgba(85,198,179,.18)'
  };
}

function rk4UseCaseLayout(title, xTitle, yTitle, extra = {}) {
  const c = getRK4PlotColors();
  return {
    title: { text: title, font: { color: c.heading, size: 14 } },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { color: c.text, size: 11 },
    margin: { l: 54, r: 22, t: 44, b: 54 },
    hovermode: 'closest',
    legend: { orientation: 'h', x: 0, y: 1.14, yanchor: 'bottom', font: { color: c.text, size: 11 } },
    xaxis: { title: xTitle, gridcolor: c.grid, zerolinecolor: c.grid },
    yaxis: { title: yTitle, gridcolor: c.grid, zerolinecolor: c.grid },
    ...extra
  };
}

function rk4PlotConfig() {
  return { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['lasso2d', 'select2d'] };
}

function rk4UpdateStats(id, items) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = items.map(item => `<span>${item}</span>`).join('');
}

function rk4Number(id, fallback) {
  const value = Number(document.getElementById(id)?.value);
  return Number.isFinite(value) ? value : fallback;
}

function runRK4AerospaceSim() {
  const c = getRK4PlotColors();
  const g = 9.81, drag = 0.05, h = 0.05;
  const angle = Math.PI / 4;
  let vx = 62 * Math.cos(angle), vy = 62 * Math.sin(angle), x = 0, y = 0, t = 0;
  const xs = [], ys = [];
  for (let i = 0; i < 500 && y >= -0.01; i++) {
    xs.push(x); ys.push(Math.max(0, y));
    const f = (state) => ({
      dx: state.vx,
      dy: state.vy,
      dvx: -drag * state.vx,
      dvy: -g - drag * state.vy
    });
    const s1 = f({ x, y, vx, vy });
    const s2 = f({ x: x + h*s1.dx/2, y: y + h*s1.dy/2, vx: vx + h*s1.dvx/2, vy: vy + h*s1.dvy/2 });
    const s3 = f({ x: x + h*s2.dx/2, y: y + h*s2.dy/2, vx: vx + h*s2.dvx/2, vy: vy + h*s2.dvy/2 });
    const s4 = f({ x: x + h*s3.dx, y: y + h*s3.dy, vx: vx + h*s3.dvx, vy: vy + h*s3.dvy });
    x += h * (s1.dx + 2*s2.dx + 2*s3.dx + s4.dx) / 6;
    y += h * (s1.dy + 2*s2.dy + 2*s3.dy + s4.dy) / 6;
    vx += h * (s1.dvx + 2*s2.dvx + 2*s3.dvx + s4.dvx) / 6;
    vy += h * (s1.dvy + 2*s2.dvy + 2*s3.dvy + s4.dvy) / 6;
    t += h;
  }
  rk4UpdateStats('rk4AerospaceStats', [
    `🏁 Range: ${x.toFixed(1)} m`,
    `📈 Max Height: ${Math.max(...ys).toFixed(1)} m`,
    `⏱️ Time: ${t.toFixed(1)} s`
  ]);
  Plotly.react('rk4AerospaceChart', [{
    x: xs, y: ys, type: 'scatter', mode: 'lines', name: 'RK4 trajectory',
    line: { color: c.brand, width: 4 }, fill: 'tozeroy', fillcolor: c.fill,
    hovertemplate: 'Distance=%{x:.1f} m<br>Height=%{y:.1f} m<extra></extra>'
  }], rk4UseCaseLayout('Projectile Trajectory', 'Distance (m)', 'Height (m)'), rk4PlotConfig());
}

function runRK4PhysicsSim() {
  const c = getRK4PlotColors();
  const damping = rk4Number('rk4Damping', 0.2);
  const springK = rk4Number('rk4SpringK', 10);
  const h = 0.02, steps = 500;
  let x = 1, v = 0, t = 0;
  const ts = [], xs = [], energy = [];
  const f = (x, v) => ({ dx: v, dv: -springK * x - damping * v });
  for (let i = 0; i <= steps; i++) {
    ts.push(t); xs.push(x); energy.push(0.5 * springK * x*x + 0.5 * v*v);
    const k1 = f(x, v);
    const k2 = f(x + h*k1.dx/2, v + h*k1.dv/2);
    const k3 = f(x + h*k2.dx/2, v + h*k2.dv/2);
    const k4 = f(x + h*k3.dx, v + h*k3.dv);
    x += h * (k1.dx + 2*k2.dx + 2*k3.dx + k4.dx) / 6;
    v += h * (k1.dv + 2*k2.dv + 2*k3.dv + k4.dv) / 6;
    t += h;
  }
  const period = 2 * Math.PI / Math.sqrt(springK);
  const drift = Math.abs((energy[energy.length - 1] - energy[0]) / energy[0]) * 100;
  rk4UpdateStats('rk4PhysicsStats', [
    `🎯 Period: ${period.toFixed(2)} s`,
    `📉 Energy drift: ${drift.toFixed(1)}%`,
    `🔄 Cycles: ${(t/period).toFixed(1)}`
  ]);
  Plotly.react('rk4PhysicsChart', [{
    x: ts, y: xs, type: 'scatter', mode: 'lines', name: 'Displacement',
    line: { color: c.brand2, width: 4 },
    hovertemplate: 't=%{x:.2f}s<br>x=%{y:.4f}m<extra></extra>'
  }], rk4UseCaseLayout('Damped Harmonic Oscillator', 'Time (s)', 'Displacement (m)'), rk4PlotConfig());
}

function runRK4BiologySim() {
  const c = getRK4PlotColors();
  const beta = rk4Number('rk4Beta', 0.8);
  const gamma = rk4Number('rk4Gamma', 0.3);
  const N = 1000, h = 0.1;
  let S = 990, I = 10, R = 0, t = 0;
  const times = [], Ss = [], Is = [], Rs = [];
  const r0 = beta / gamma;
  const r0El = document.getElementById('rk4R0Value');
  if (r0El) r0El.textContent = r0.toFixed(2);
  const f = (S, I, R) => ({
    dS: -beta * S * I / N,
    dI: beta * S * I / N - gamma * I,
    dR: gamma * I
  });
  for (let step = 0; step <= 260; step++) {
    times.push(t); Ss.push(100*S/N); Is.push(100*I/N); Rs.push(100*R/N);
    const k1 = f(S, I, R);
    const k2 = f(S + h*k1.dS/2, I + h*k1.dI/2, R + h*k1.dR/2);
    const k3 = f(S + h*k2.dS/2, I + h*k2.dI/2, R + h*k2.dR/2);
    const k4 = f(S + h*k3.dS, I + h*k3.dI, R + h*k3.dR);
    S += h * (k1.dS + 2*k2.dS + 2*k3.dS + k4.dS) / 6;
    I += h * (k1.dI + 2*k2.dI + 2*k3.dI + k4.dI) / 6;
    R += h * (k1.dR + 2*k2.dR + 2*k3.dR + k4.dR) / 6;
    t += h;
    if (I < 0.1 && step > 60) break;
  }
  const peak = Math.max(...Is);
  const peakDay = times[Is.indexOf(peak)];
  rk4UpdateStats('rk4BiologyStats', [
    `🏥 Peak infected: ${peak.toFixed(1)}%`,
    `💉 Total infected: ${(100 - Ss[Ss.length - 1]).toFixed(1)}%`,
    `📅 Peak day: ${peakDay.toFixed(1)}`
  ]);
  Plotly.react('rk4BiologyChart', [
    { x: times, y: Ss, type: 'scatter', mode: 'lines', name: 'Susceptible', line: { color: c.brand, width: 3 }, hovertemplate: 'Day=%{x:.1f}<br>S=%{y:.1f}%<extra></extra>' },
    { x: times, y: Is, type: 'scatter', mode: 'lines', name: 'Infected', line: { color: c.brand2, width: 3 }, hovertemplate: 'Day=%{x:.1f}<br>I=%{y:.1f}%<extra></extra>' },
    { x: times, y: Rs, type: 'scatter', mode: 'lines', name: 'Recovered', line: { color: c.blue, width: 3 }, hovertemplate: 'Day=%{x:.1f}<br>R=%{y:.1f}%<extra></extra>' }
  ], rk4UseCaseLayout('SIR Epidemic Model', 'Days', 'Population (%)'), rk4PlotConfig());
}

function runRK4FinanceSim() {
  const c = getRK4PlotColors();
  const sigma = rk4Number('rk4Volatility', 0.3);
  const r = rk4Number('rk4RiskRate', 0.05);
  const S0 = 100, T = 1, h = 0.01;
  const stockEl = document.getElementById('rk4StockPriceVal');
  if (stockEl) stockEl.textContent = S0.toFixed(0);
  let S = S0, t = 0;
  const times = [], prices = [];
  for (let i = 0; i <= T / h; i++) {
    times.push(t); prices.push(S);
    const seasonal = Math.sin(9 * t) * sigma * 0.35;
    const f = (S, time) => S * (r + seasonal + 0.03 * Math.cos(4 * time));
    const k1 = f(S, t);
    const k2 = f(S + h*k1/2, t + h/2);
    const k3 = f(S + h*k2/2, t + h/2);
    const k4 = f(S + h*k3, t + h);
    S += h * (k1 + 2*k2 + 2*k3 + k4) / 6;
    t += h;
  }
  const d1 = (Math.log(S0/S0) + (r + sigma*sigma/2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  const callPrice = S0 * rk4NormCDF(d1) - S0 * Math.exp(-r*T) * rk4NormCDF(d2);
  const putPrice = S0 * Math.exp(-r*T) * rk4NormCDF(-d2) - S0 * rk4NormCDF(-d1);
  rk4UpdateStats('rk4FinanceStats', [
    `💵 Call option: $${callPrice.toFixed(2)}`,
    `📉 Put option: $${putPrice.toFixed(2)}`,
    `📊 Delta: ${rk4NormCDF(d1).toFixed(3)}`
  ]);
  Plotly.react('rk4FinanceChart', [{
    x: times, y: prices, type: 'scatter', mode: 'lines', name: 'Stock path',
    line: { color: c.brand, width: 4 },
    hovertemplate: 'Year=%{x:.2f}<br>Price=$%{y:.2f}<extra></extra>'
  }], rk4UseCaseLayout('Stock Price Path', 'Time (years)', 'Stock price ($)'), rk4PlotConfig());
}

function runRK4ChemicalSim() {
  const c = getRK4PlotColors();
  const rate = rk4Number('rk4ReactionRate', 0.8);
  const temp = rk4Number('rk4ReactorTemp', 350);
  const tempFactor = 1 + (temp - 350) / 420;
  const k = Math.max(0.02, rate * tempFactor);
  let C = 1, t = 0;
  const h = 0.04, times = [], concentrations = [];
  const concEl = document.getElementById('rk4ConcVal');
  if (concEl) concEl.textContent = '1.0 mol/L';
  for (let i = 0; i <= 150; i++) {
    times.push(t); concentrations.push(Math.max(0, C));
    const f = (C) => -k * C;
    const k1 = f(C);
    const k2 = f(C + h*k1/2);
    const k3 = f(C + h*k2/2);
    const k4 = f(C + h*k3);
    C += h * (k1 + 2*k2 + 2*k3 + k4) / 6;
    t += h;
    if (C < 0.001) break;
  }
  rk4UpdateStats('rk4ChemicalStats', [
    `⚡ Half-life: ${(Math.log(2)/k).toFixed(2)} s`,
    `📉 Final conc: ${Math.max(0, C).toFixed(4)}`,
    `🔥 Conversion: ${((1 - Math.max(0, C))*100).toFixed(1)}%`
  ]);
  Plotly.react('rk4ChemicalChart', [{
    x: times, y: concentrations, type: 'scatter', mode: 'lines', name: 'Concentration',
    line: { color: c.brand2, width: 4 }, fill: 'tozeroy', fillcolor: c.fill,
    hovertemplate: 't=%{x:.2f}s<br>C=%{y:.4f} mol/L<extra></extra>'
  }], rk4UseCaseLayout('First-order Reaction Kinetics', 'Time (seconds)', 'Concentration (mol/L)'), rk4PlotConfig());
}

function runRK4ClimateSim() {
  const c = getRK4PlotColors();
  const emission = rk4Number('rk4CO2Emission', 10);
  const beta = rk4Number('rk4Albedo', 0.008);
  const uptake = 0.15, h = 0.5;
  let T = 14, CO2 = 280, year = 0;
  const years = [], tempRise = [], co2s = [];
  const uptakeEl = document.getElementById('rk4UptakeVal');
  if (uptakeEl) uptakeEl.textContent = `${uptake.toFixed(2)} /yr`;
  const f = (T, CO2) => {
    const forcing = 5.35 * Math.log(Math.max(CO2, 1) / 280);
    const dT = 0.08 * forcing - 0.03 * (T - 14) + beta * (T - 14);
    const dC = emission - uptake * (CO2 - 280);
    return { dT, dC };
  };
  for (let i = 0; i <= 200; i++) {
    years.push(year); tempRise.push(T - 14); co2s.push(CO2);
    const k1 = f(T, CO2);
    const k2 = f(T + h*k1.dT/2, CO2 + h*k1.dC/2);
    const k3 = f(T + h*k2.dT/2, CO2 + h*k2.dC/2);
    const k4 = f(T + h*k3.dT, CO2 + h*k3.dC);
    T += h * (k1.dT + 2*k2.dT + 2*k3.dT + k4.dT) / 6;
    CO2 += h * (k1.dC + 2*k2.dC + 2*k3.dC + k4.dC) / 6;
    year += h;
  }
  rk4UpdateStats('rk4ClimateStats', [
    `🌡️ Temp rise: ${(T - 14).toFixed(1)}°C`,
    `💨 CO₂: ${CO2.toFixed(0)} ppm`,
    `❄️ Feedback: ${(beta * (T - 14) * 100).toFixed(2)}%`
  ]);
  Plotly.react('rk4ClimateChart', [
    { x: years, y: tempRise, type: 'scatter', mode: 'lines', name: 'Temperature rise', line: { color: c.brand, width: 4 }, hovertemplate: 'Year=%{x:.0f}<br>Rise=%{y:.2f}°C<extra></extra>' },
    { x: years, y: co2s, type: 'scatter', mode: 'lines', name: 'CO₂ level', line: { color: c.brand2, width: 3, dash: 'dot' }, yaxis: 'y2', hovertemplate: 'Year=%{x:.0f}<br>CO₂=%{y:.0f} ppm<extra></extra>' }
  ], rk4UseCaseLayout('Climate Model Projection', 'Years', 'Temperature rise (°C)', {
    yaxis2: { title: 'CO₂ (ppm)', overlaying: 'y', side: 'right', gridcolor: 'rgba(0,0,0,0)', zerolinecolor: 'rgba(0,0,0,0)', titlefont: { color: c.brand2 }, tickfont: { color: c.text } }
  }), rk4PlotConfig());
}

function rk4NormCDF(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
