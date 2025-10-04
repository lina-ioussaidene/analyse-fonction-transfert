 // --------- I18N ---------
    const i18n = {
      fr: {
        inputs: "Entrée de la fonction de transfert",
        numerator: "Numérateur N(s)",
        denominator: "Dénominateur D(s)",
        example: "<strong>Exemple :</strong> (s+2)/(s^2+3s+2). Pour les nombres négatifs, utilisez le signe « - » et des parenthèses si besoin : (s-2), -(s+2).",
        analyze: "Analyser",
        reset: "Réinitialiser",
        results: "Résultats",
        zeros: "Zéros (racines de N(s))",
        poles: "Pôles (racines de D(s))",
        stability: "Stabilité",
        bodeMag: "Diagramme de Bode — Gain",
        bodePhase: "Diagramme de Bode — Phase",
        nyquist: "Diagramme de Nyquist",
        stableYes: "Système stable : tous les pôles sont à partie réelle négative.",
        stableNo: "Système instable : au moins un pôle a une partie réelle non négative.",
        errorParse: "Erreur de parsing : assurez-vous d’utiliser la variable s, des puissances avec ^, et des signes +/-.",
        langButton: "English"
      },
      en: {
        inputs: "Transfer function input",
        numerator: "Numerator N(s)",
        denominator: "Denominator D(s)",
        example: "<strong>Example:</strong> (s+2)/(s^2+3s+2). For negative numbers, use the “-” sign and parentheses when needed: (s-2), -(s+2).",
        analyze: "Analyze",
        reset: "Reset",
        results: "Results",
        zeros: "Zeros (roots of N(s))",
        poles: "Poles (roots of D(s))",
        stability: "Stability",
        bodeMag: "Bode plot — Magnitude",
        bodePhase: "Bode plot — Phase",
        nyquist: "Nyquist plot",
        stableYes: "Stable system: all poles have negative real parts.",
        stableNo: "Unstable system: at least one pole has a non-negative real part.",
        errorParse: "Parsing error: use variable s, powers with ^, and +/− signs.",
        langButton: "Français"
      }
    };
    let currentLang = 'fr';

    function updateLang() {
      const t = i18n[currentLang];
      document.getElementById('titleInputs').textContent = t.inputs;
      document.getElementById('labelNumerator').textContent = t.numerator;
      document.getElementById('labelDenominator').textContent = t.denominator;
      document.getElementById('exampleNote').innerHTML = t.example;
      document.getElementById('analyzeBtn').textContent = t.analyze;
      document.getElementById('resetBtn').textContent = t.reset;
      document.getElementById('titleResults').textContent = t.results;
      document.getElementById('titleZeros').textContent = t.zeros;
      document.getElementById('titlePoles').textContent = t.poles;
      document.getElementById('titleStability').textContent = t.stability;
      document.getElementById('titleBodeMag').textContent = t.bodeMag;
      document.getElementById('titleBodePhase').textContent = t.bodePhase;
      document.getElementById('titleNyquist').textContent = t.nyquist;
      document.getElementById('langToggle').textContent = t.langButton;
    }

    document.getElementById('langToggle').addEventListener('click', () => {
      currentLang = currentLang === 'fr' ? 'en' : 'fr';
      updateLang();
      // message de la stabilite une fois rempli
      if (lastStabilityComputed !== null) {
        document.getElementById('stabilityMsg').textContent = lastStabilityComputed ? i18n[currentLang].stableYes : i18n[currentLang].stableNo;
      }
    });

    // --------- Parsing & math helpers ---------
    function normalizePolyString(str) {
      return str
        .replace(/\s+/g, '')
        .replace(/^\(+|\)+$/g, ''); // strip outer parentheses
    }

    // Parse polynomial like "s^2+3s+2" or "-(s+2)" into coefficient array [a0, a1, a2, ...] ascending powers
    function parsePolynomial(polyStr) {
      polyStr = normalizePolyString(polyStr);

      // Handle leading unary minus: "-(s+2)" -> "-s-2"
      if (polyStr.startsWith('-(') && polyStr.endsWith(')')) {
        polyStr = '-' + polyStr.slice(2, -1);
      }

      // Expand simple parentheses patterns: (s+2)(s+1) not supported; but "(s+2)" supported.
      // For simplicity, we allow only linear parentheses like "(s+2)" which we can remove safely.
      polyStr = polyStr.replace(/\(([^()]+)\)/g, '$1');

      // Tokenize into terms: ±[number]? s^k OR ±[number]? s OR ±number
      // Insert explicit '+' before minus to split easily
      polyStr = polyStr.replace(/-/g, '+-');
      const rawTerms = polyStr.split('+').filter(t => t.length > 0);

      let coeffs = {}; // map power -> coefficient
      for (const term of rawTerms) {
        let pow = 0;
        let coef = 0;

        if (term.includes('s')) {
          // Forms: "s", "2s", "-3.5s", "s^2", "2s^3", "-s^4"
          const match = term.match(/^(-?\d*\.?\d*)?s(?:\^(\d+))?$/);
          if (!match) throw new Error('Invalid term: ' + term);
          const numPart = match[1];
          const powPart = match[2];
          pow = powPart ? parseInt(powPart, 10) : 1;
          if (numPart === '' || numPart === undefined || numPart === null) {
            coef = 1;
          } else if (numPart === '-') {
            coef = -1;
          } else {
            coef = parseFloat(numPart);
          }
        } else {
          // Constant term: "2", "-3.5"
          const c = parseFloat(term);
          if (Number.isNaN(c)) throw new Error('Invalid constant: ' + term);
          pow = 0;
          coef = c;
        }

        coeffs[pow] = (coeffs[pow] || 0) + coef;
      }

      // Build array from power 0..maxPow
      const maxPow = Math.max(0, ...Object.keys(coeffs).map(k => parseInt(k, 10)));
      const arr = new Array(maxPow + 1).fill(0);
      for (let p = 0; p <= maxPow; p++) {
        arr[p] = coeffs[p] || 0;
      }

      // Remove trailing zeros at the highest powers
      while (arr.length > 1 && Math.abs(arr[arr.length - 1]) < 1e-14) arr.pop();
      return arr;
    }

    // Evaluate polynomial with coefficients a[0..n] at complex s: sum a_k * s^k
    function evalPoly(coeffs, s) {
      let sum = math.complex(0,0);
      let pow = math.complex(1,0);
      for (let k = 0; k < coeffs.length; k++) {
        const c = coeffs[k];
        if (c !== 0) {
          sum = math.add(sum, math.multiply(c, pow));
        }
        pow = math.multiply(pow, s);
      }
      return sum;
    }

    // Durand-Kerner root finder for real-coefficient polynomial with highest-degree coeff != 0
    // coeffs ascending [a0, a1, ..., an] -> P(z) = a0 + a1 z + ... + an z^n
    function durandKerner(coeffs) {
      const n = coeffs.length - 1;
      if (n <= 0) return [];

      // Normalize to monic polynomial by dividing by an
      const an = coeffs[n];
      const c = coeffs.map(v => v / an);

      // Initial guesses on complex circle
      const roots = [];
      const R = 1.0;
      for (let k = 0; k < n; k++) {
        const angle = 2 * Math.PI * k / n;
        roots.push(math.complex(R * Math.cos(angle), R * Math.sin(angle)));
      }

      // Iterations
      const maxIter = 200;
      const tol = 1e-12;
      for (let it = 0; it < maxIter; it++) {
        let maxDelta = 0;
        for (let i = 0; i < n; i++) {
          // Evaluate P at root r_i using monic coeffs c
          let Pi = math.complex(0,0);
          let pow = math.complex(1,0);
          for (let k = 0; k <= n; k++) {
            const ck = c[k]; // c[n] == 1 implicitly
            if (k < n) Pi = math.add(Pi, math.multiply(ck, pow));
            else Pi = math.add(Pi, pow); // + z^n
            pow = math.multiply(pow, roots[i]);
          }

          // Denominator: product (r_i - r_j)
          let denom = math.complex(1,0);
          for (let j = 0; j < n; j++) {
            if (j === i) continue;
            denom = math.multiply(denom, math.subtract(roots[i], roots[j]));
          }

          const delta = math.divide(Pi, denom);
          roots[i] = math.subtract(roots[i], delta);
          const mag = Math.hypot(delta.re, delta.im);
          if (mag > maxDelta) maxDelta = mag;
        }
        if (maxDelta < tol) break;
      }
      return roots;
    }

    // Compute zeros and poles
    function computeZerosPoles(numCoeffs, denCoeffs) {
      const zeros = durandKerner(numCoeffs);
      const poles = durandKerner(denCoeffs);
      return { zeros, poles };
    }

    // Stability: all poles have Re < 0
    function isStable(poles) {
      if (poles.length === 0) return false; // no denominator? treat as unstable
      return poles.every(p => p.re < -1e-12);
    }

    // Format complex number
    function fmtComplex(z) {
      const r = z.re;
      const i = z.im;
      const rStr = Math.abs(r) < 1e-12 ? 0 : r;
      const iStr = Math.abs(i) < 1e-12 ? 0 : i;
      const sign = iStr >= 0 ? '+' : '−';
      const iAbs = Math.abs(iStr);
      return `${rStr.toFixed(6)} ${sign} j${iAbs.toFixed(6)}`;
    }

    // Build frequency vector (logspace)
    function logspace(minExp, maxExp, points) {
      const arr = [];
      for (let k = 0; k < points; k++) {
        const e = minExp + (maxExp - minExp) * (k / (points - 1));
        arr.push(Math.pow(10, e));
      }
      return arr;
    }

    // Plot Bode and Nyquist
    function plotAll(numCoeffs, denCoeffs) {
      const w = logspace(-2, 3, 400); // 1e-2 .. 1e3 rad/s

      const mag = [];
      const phaseDeg = [];
      const nyqRe = [];
      const nyqIm = [];

      for (let k = 0; k < w.length; k++) {
        const s = math.complex(0, w[k]); // s = jω
        const N = evalPoly(numCoeffs, s);
        const D = evalPoly(denCoeffs, s);
        const H = math.divide(N, D);

        const m = Math.hypot(H.re, H.im);
        mag.push(20 * Math.log10(m));

        const ph = Math.atan2(H.im, H.re) * 180 / Math.PI;
        phaseDeg.push(ph);

        nyqRe.push(H.re);
        nyqIm.push(H.im);
      }

      Plotly.newPlot('bodeMag', [{
        x: w, y: mag, mode: 'lines', line: { color: '#4f46e5' }, name: 'Gain'
      }], {
        xaxis: { type: 'log', title: 'ω (rad/s)' },
        yaxis: { title: currentLang === 'fr' ? 'Gain (dB)' : 'Magnitude (dB)' },
        margin: { t: 10, r: 10, l: 50, b: 50 }
      }, { displayModeBar: false });

      Plotly.newPlot('bodePhase', [{
        x: w, y: phaseDeg, mode: 'lines', line: { color: '#0ea5e9' }, name: 'Phase'
      }], {
        xaxis: { type: 'log', title: 'ω (rad/s)' },
        yaxis: { title: currentLang === 'fr' ? 'Phase (°)' : 'Phase (deg)' },
        margin: { t: 10, r: 10, l: 50, b: 50 }
      }, { displayModeBar: false });

      Plotly.newPlot('nyquistPlot', [{
        x: nyqRe, y: nyqIm, mode: 'lines', line: { color: '#16a34a' }, name: 'Nyquist'
      }], {
        xaxis: { title: currentLang === 'fr' ? 'Re{H(jω)}' : 'Re{H(jω)}' },
        yaxis: { title: currentLang === 'fr' ? 'Im{H(jω)}' : 'Im{H(jω)}' },
        margin: { t: 10, r: 10, l: 50, b: 50 }
      }, { displayModeBar: false });
    }

    // UI wiring
    let lastStabilityComputed = null;

    function showError(msgKey) {
      const box = document.getElementById('errorBox');
      box.textContent = i18n[currentLang][msgKey] || msgKey;
      box.classList.remove('hidden');
    }
    function clearError() {
      const box = document.getElementById('errorBox');
      box.classList.add('hidden');
      box.textContent = '';
    }

    function renderRoots(listEl, roots) {
      listEl.innerHTML = '';
      if (roots.length === 0) {
        const li = document.createElement('li');
        li.textContent = currentLang === 'fr' ? 'Aucun' : 'None';
        listEl.appendChild(li);
        return;
      }
      roots.forEach(r => {
        const li = document.createElement('li');
        li.textContent = fmtComplex(r);
        listEl.appendChild(li);
      });
    }

    document.getElementById('analyzeBtn').addEventListener('click', () => {
      clearError();
      try {
        const numStr = document.getElementById('numInput').value;
        const denStr = document.getElementById('denInput').value;

        if (!numStr || !denStr) throw new Error('empty');

        const numCoeffs = parsePolynomial(numStr);
        const denCoeffs = parsePolynomial(denStr);

        // Validate denominator non-zero polynomial
        if (denCoeffs.length === 0 || denCoeffs.every(c => Math.abs(c) < 1e-14)) {
          throw new Error('denzero');
        }

        const { zeros, poles } = computeZerosPoles(numCoeffs, denCoeffs);
        renderRoots(document.getElementById('zerosList'), zeros);
        renderRoots(document.getElementById('polesList'), poles);

        const stable = isStable(poles);
        lastStabilityComputed = stable;
        document.getElementById('stabilityMsg').textContent = stable ? i18n[currentLang].stableYes : i18n[currentLang].stableNo;

        plotAll(numCoeffs, denCoeffs);
      } catch (e) {
        showError('errorParse');
      }
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
      clearError();
      document.getElementById('numInput').value = '';
      document.getElementById('denInput').value = '';
      document.getElementById('zerosList').innerHTML = '';
      document.getElementById('polesList').innerHTML = '';
      document.getElementById('stabilityMsg').textContent = '';
      Plotly.purge('bodeMag');
      Plotly.purge('bodePhase');
      Plotly.purge('nyquistPlot');
      lastStabilityComputed = null;
    });

    // Initialize language
    updateLang();

    // Pre-fill example for convenience
    document.getElementById('numInput').value = 's + 2';
    document.getElementById('denInput').value = 's^2 + 3s + 2';