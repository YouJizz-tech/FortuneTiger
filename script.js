/* ==========================================================================
   FORTUNE TIGER (PG SOFT STYLE) - ENGINE, AUDIO & FREE SPIN 9-CELL SEQUENTIAL
   ========================================================================== */

(() => {
  // === KONFIGURASI SIMBOL & PAYTABLE (RASIO DIPERBESAR) ===
  const SYMBOLS = [
    { id: 'wild',       name: 'WILD',         img: 'assets/wild.png',       mult: 250, weight: 10 },
    { id: 'ingot',      name: 'Emas',         img: 'assets/ingot.png',      mult: 100, weight: 14 },
    { id: 'ruyi',       name: 'Giok',         img: 'assets/ruyi.png',       mult: 25,  weight: 18 },
    { id: 'pouch',      name: 'Kantong Emas', img: 'assets/pouch.png',      mult: 10,  weight: 22 },
    { id: 'angpao',     name: 'Ampao',        img: 'assets/angpao.png',     mult: 8,   weight: 25 },
    { id: 'firecraker', name: 'Petasan',      img: 'assets/firecraker.png', mult: 5,   weight: 28 },
    { id: 'orange',     name: 'Jeruk',        img: 'assets/orange.png',     mult: 3,   weight: 32 }
  ];

  // 5 Garis Pembayaran Tetap
  const PAYLINES = [
    { id: 1, rows: [1, 1, 1], color: '#ffeb3b' },
    { id: 2, rows: [0, 0, 0], color: '#ff5252' },
    { id: 3, rows: [2, 2, 2], color: '#69f0ae' },
    { id: 4, rows: [0, 1, 2], color: '#40c4ff' },
    { id: 5, rows: [2, 1, 0], color: '#e040fb' }
  ];

  const BET_TIERS = [
    50000, 100000, 500000, 1000000, 5000000, 10000000, 15000000, 20000000, 50000000, 100000000,500000000
  ];

  // === STATE PERMAINAN ===
  let balance = 100000000;
  let betIndex = 0;
  let spinsSinceFreeSpin = 0;
  let isSpinning = false;
  let isAutoSpin = false;
  let isTurbo = false;
  let soundEnabled = true;

  let grid = [
    ['pouch', 'orange', 'orange'],
    ['pouch', 'wild',   'pouch'],
    ['angpao', 'ingot', 'firecraker']
  ];

  let freeSpinState = {
    active: false,
    targetId: 'orange',
    round: 0,
    locked: [
      [false, false, false],
      [false, false, false],
      [false, false, false]
    ]
  };

  // === INJEKSI STYLE EFEK VIEW GAME MENJAUH & GULUNGAN BERJALAN TURUN ===
  const dynamicGameStyle = document.createElement('style');
  dynamicGameStyle.textContent = `
    html, body {
      background-color: #160201;
      overflow: hidden;
    }
    #app-container {
      transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.85s ease;
      transform-origin: center center;
      will-change: transform;
    }
    #app-container.view-zoom-out {
      transform: scale(0.86);
      box-shadow: 0 0 36px rgba(255, 193, 7, 0.45);
      border-radius: 18px;
    }
    .reel-col {
      position: relative !important;
      overflow: hidden !important;
    }
    .reel-strip {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      display: flex;
      flex-direction: column;
      will-change: transform;
      pointer-events: none;
    }
    .strip-cell {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .strip-cell img {
      width: 104%;
      height: 104%;
      object-fit: contain;
      filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35));
    }
    .strip-cell.blur-motion img {
      transform: scaleY(1.14);
      filter: blur(0.6px) drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
    }
  `;
  document.head.appendChild(dynamicGameStyle);

  // === ATURAN JARAK & PELUANG FREE SPIN BERDASARKAN TARUHAN ===
  function getFreeSpinRules() {
    const currentBet = BET_TIERS[betIndex];
    if (currentBet <= 50000) {
      return { chance: 0.02, minGap: 35 };
    } else if (currentBet <= 1000000) {
      return { chance: 0.005, minGap: 80 };
    } else {
      return { chance: 0.001, minGap: 180 };
    }
  }

  // === ELEMEN DOM ===
  const elLoading = document.getElementById('loading-screen');
  const elLoadingFill = document.getElementById('loading-fill');
  const elBalance = document.getElementById('balance-display');
  const elBet = document.getElementById('bet-display');
  const elWin = document.getElementById('win-display');
  const elStatus = document.getElementById('status-banner');
  const elPaylineSvg = document.getElementById('payline-svg');
  const elTargetBadge = document.getElementById('target-indicator');
  const elTargetImg = document.getElementById('target-img');
  const elMultiplier = document.getElementById('multiplier-badge');
  const elToastContainer = document.getElementById('toast-container');

  const btnTopup = document.getElementById('btn-topup');
  const btnMenu = document.getElementById('btn-menu');
  const btnCloseMenu = document.getElementById('btn-close-menu');
  const btnSoundToggle = document.getElementById('btn-sound-toggle');
  const btnAuto = document.getElementById('btn-auto');
  const btnSpin = document.getElementById('btn-spin');
  const btnBetMinus = document.getElementById('btn-bet-minus');
  const btnBetPlus = document.getElementById('btn-bet-plus');
  const btnSpeed = document.getElementById('btn-speed');
  const elSpeedLabel = document.getElementById('speed-label');

  const modalWin = document.getElementById('modal-win');
  const elWinTierTitle = document.getElementById('win-tier-title');
  const elWinPopupAmount = document.getElementById('win-popup-amount');
  const btnWinCollect = document.getElementById('btn-win-collect');
  const modalMenu = document.getElementById('modal-menu');
  const elMascotWrap = document.querySelector('.character-wrapper');

  const reelCols = [
    document.getElementById('reel-0'),
    document.getElementById('reel-1'),
    document.getElementById('reel-2')
  ];

  // === PEMUTAR AUDIO ASLI (assets/FortuneTiger.mp3) & EFEK SUARA ===
  let audioCtx = null;

  const bgmAudio = new Audio('assets/FortuneTiger.mp3');
  bgmAudio.loop = true;
  bgmAudio.volume = 1.0; // Volume maksimal standar browser (100%)
  let bgmStarted = false;

  function startBGM() {
    if (!soundEnabled || bgmStarted) return;
    bgmAudio.play()
      .then(() => {
        bgmStarted = true;
      })
      .catch(() => {});
  }

  function setScatterAudioMode(isScatter) {
    if (!soundEnabled) return;
    if (isScatter) {
      bgmAudio.playbackRate = 1.18;
      bgmAudio.volume = 1.0;
    } else {
      bgmAudio.playbackRate = 1.0;
      bgmAudio.volume = 1.0;
    }
  }

  function unlockAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    startBGM();
  }

  function playTone(freq, type = 'sine', duration = 0.12, gainVal = 0.18, delay = 0) {
    if (!soundEnabled) return;
    unlockAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playStopSound(colIndex, hasLock = false) {
    if (hasLock) {
      const lockedCount = freeSpinState.locked.flat().filter(Boolean).length;
      const pitchBoost = lockedCount * 55;
      playTone(587.33 + pitchBoost, 'triangle', 0.24, 0.22, 0);
      playTone(880.00 + pitchBoost, 'sine',     0.28, 0.18, 0.06);
    } else {
      playTone(150 + colIndex * 25, 'triangle', 0.09, 0.18);
    }
  }

  function playWinSound(isBig = false) {
    const notes = isBig ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((n, idx) => playTone(n, 'triangle', 0.22, 0.2, idx * 0.08));
  }

  function playFreeSpinStartSound() {
    playTone(130.81, 'sawtooth', 0.85, 0.22, 0);
    playTone(261.63, 'triangle', 0.75, 0.2, 0.05);
    [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((freq, i) => {
      playTone(freq, 'triangle', 0.28, 0.18, 0.12 + i * 0.07);
    });
  }

  // === UTILITAS ===
  function formatRupiah(num) {
    return Math.floor(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function getSymbolObj(id) {
    return SYMBOLS.find(s => s.id === id) || SYMBOLS[6];
  }

  function getWeightedSymbol() {
    const totalWeight = SYMBOLS.reduce((acc, s) => acc + s.weight, 0);
    let r = Math.random() * totalWeight;
    for (const sym of SYMBOLS) {
      if (r < sym.weight) return sym.id;
      r -= sym.weight;
    }
    return 'orange';
  }

  function generateSmartGrid() {
    const newGrid = [
      [getWeightedSymbol(), getWeightedSymbol(), getWeightedSymbol()],
      [getWeightedSymbol(), getWeightedSymbol(), getWeightedSymbol()],
      [getWeightedSymbol(), getWeightedSymbol(), getWeightedSymbol()]
    ];

    if (Math.random() < 0.32) {
      const pickedLine = PAYLINES[Math.floor(Math.random() * PAYLINES.length)];
      const winSym = getWeightedSymbol();

      pickedLine.rows.forEach((rowIdx, colIdx) => {
        newGrid[colIdx][rowIdx] = Math.random() < 0.20 ? 'wild' : winSym;
      });
    }

    return newGrid;
  }

  function showToast(msg, isError = false) {
    const div = document.createElement('div');
    div.className = 'toast-msg' + (isError ? ' error' : '');
    div.textContent = msg;
    elToastContainer.appendChild(div);
    setTimeout(() => div.remove(), 1350);
  }

  function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function updateHUD() {
    elBalance.textContent = formatRupiah(balance);
    elBet.textContent = formatRupiah(BET_TIERS[betIndex]);
  }

  // === ANIMASI VIEW GAME MENJAUH & MENDEKAT KEMBALI ===
  async function enterFreeSpinView() {
    const appEl = document.getElementById('app-container') || document.querySelector('.game-wrapper');
    playTone(260, 'sawtooth', 0.45, 0.14);
    playTone(390, 'triangle', 0.55, 0.14, 0.12);
    if (appEl) appEl.classList.add('view-zoom-out');
    await wait(900);
  }

  async function exitFreeSpinView() {
    const appEl = document.getElementById('app-container') || document.querySelector('.game-wrapper');
    if (appEl) appEl.classList.remove('view-zoom-out');
    await wait(850);
  }

  // === RENDER SATU KOLOM & PAPAN 3x3 ===
  function renderSingleColumn(col) {
    const colEl = reelCols[col];
    if (!colEl) return;
    colEl.innerHTML = '';

    for (let row = 0; row < 3; row++) {
      const symId = grid[col][row];
      const symObj = getSymbolObj(symId);
      const cell = document.createElement('div');
      cell.className = 'symbol-cell';
      cell.dataset.col = col;
      cell.dataset.row = row;

      if (freeSpinState.active) {
        if (freeSpinState.locked[col][row]) {
          cell.classList.add('locked');
        } else {
          cell.classList.add('fs-empty');
        }
      }

      const img = document.createElement('img');
      img.src = symObj.img;
      img.alt = symObj.name;
      cell.appendChild(img);
      colEl.appendChild(cell);
    }
  }

  function renderGrid() {
    for (let col = 0; col < 3; col++) {
      renderSingleColumn(col);
    }
  }

  function clearPaylines() {
    elPaylineSvg.innerHTML = '';
    document.querySelectorAll('.symbol-cell.win-hit').forEach(el => {
      el.classList.remove('win-hit');
    });
  }

  function drawWinningLines(winLines) {
    clearPaylines();
    if (!winLines.length) return;

    const colX = [50, 150, 250];
    const rowY = [50, 150, 250];

    winLines.forEach(line => {
      const points = line.rows.map((r, c) => `${colX[c]},${rowY[r]}`).join(' ');
      const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      polyline.setAttribute('points', points);
      polyline.setAttribute('fill', 'none');
      polyline.setAttribute('stroke', line.color);
      polyline.setAttribute('stroke-width', '7');
      polyline.setAttribute('stroke-linecap', 'round');
      polyline.setAttribute('stroke-linejoin', 'round');
      polyline.setAttribute('opacity', '0.92');
      elPaylineSvg.appendChild(polyline);

      line.rows.forEach((r, c) => {
        const cell = reelCols[c].querySelector(`.symbol-cell[data-row="${r}"]`);
        if (cell) cell.classList.add('win-hit');
      });
    });
  }

  // === EVALUASI PEMBAYARAN 5 GARIS & FULL-SCREEN x10 ===
  function evaluateGrid(targetOnlyId = null) {
    const totalBet = BET_TIERS[betIndex];
    const lineBet = totalBet / 5;
    let totalWin = 0;
    const winningLines = [];

    for (const pl of PAYLINES) {
      const s0 = grid[0][pl.rows[0]];
      const s1 = grid[1][pl.rows[1]];
      const s2 = grid[2][pl.rows[2]];
      const lineSyms = [s0, s1, s2];

      if (targetOnlyId) {
        const allLocked = [0, 1, 2].every(c => freeSpinState.locked[c][pl.rows[c]]);
        if (!allLocked) continue;
      }

      const nonWilds = lineSyms.filter(id => id !== 'wild');
      let matchedId = null;

      if (nonWilds.length === 0) {
        matchedId = 'wild';
      } else if (nonWilds.every(id => id === nonWilds[0])) {
        matchedId = nonWilds[0];
      }

      if (matchedId) {
        const symObj = getSymbolObj(matchedId);
        const lineWin = lineBet * symObj.mult;
        totalWin += lineWin;
        winningLines.push({ ...pl, symbol: symObj, payout: lineWin });
      }
    }

    let isFullScreen = false;
    const allNine = grid.flat();
    const nonWildNine = allNine.filter(id => id !== 'wild');

    if (totalWin > 0) {
      if (targetOnlyId) {
        isFullScreen = freeSpinState.locked.flat().every(Boolean);
      } else if (nonWildNine.length === 0 || nonWildNine.every(id => id === nonWildNine[0])) {
        isFullScreen = true;
      }
    }

    if (isFullScreen) {
      totalWin *= 10;
    }

    return { totalWin, winningLines, isFullScreen };
  }

  // === ANIMASI PUTARAN 3 KOLOM BERJALAN TURUN ===
  async function spinThreeVerticalColumnsSequential(targetGrid, lockCheckFn = null) {
    const durations = isTurbo ? [340, 520, 700] : [800, 1200, 1600];
    const stripCounts = [15, 21, 27];
    const stopPromises = [];

    for (let col = 0; col < 3; col++) {
      const hasUnlocked = !freeSpinState.active || freeSpinState.locked[col].some(v => !v);
      if (!hasUnlocked) continue;

      const colEl = reelCols[col];
      const oldColSymbols = [...grid[col]];
      const durationMs = durations[col];

      if (!freeSpinState.active) {
        const count = stripCounts[col];
        const strip = document.createElement('div');
        strip.className = 'reel-strip';
        strip.style.height = `${(count / 3) * 100}%`;

        for (let i = 0; i < count; i++) {
          let symId;
          let isMiddleBlur = false;

          if (i < 3) {
            symId = targetGrid[col][i];
          } else if (i >= count - 3) {
            symId = oldColSymbols[i - (count - 3)];
          } else {
            symId = getWeightedSymbol();
            isMiddleBlur = true;
          }

          const symObj = getSymbolObj(symId);
          const item = document.createElement('div');
          item.className = 'strip-cell' + (isMiddleBlur ? ' blur-motion' : '');
          item.style.height = `${100 / count}%`;

          const img = document.createElement('img');
          img.src = symObj.img;
          img.alt = symObj.name;
          item.appendChild(img);
          strip.appendChild(item);
        }

        const startOffsetPct = -((count - 3) / count) * 100;
        strip.style.transform = `translate3d(0, ${startOffsetPct}%, 0)`;

        colEl.innerHTML = '';
        colEl.appendChild(strip);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            strip.style.transition = `transform ${durationMs}ms cubic-bezier(0.16, 0.88, 0.3, 1.03)`;
            strip.style.transform = 'translate3d(0, 0%, 0)';
          });
        });
      } else {
        colEl.innerHTML = '';

        for (let row = 0; row < 3; row++) {
          const cell = document.createElement('div');
          cell.className = 'symbol-cell';
          cell.dataset.col = col;
          cell.dataset.row = row;

          if (freeSpinState.locked[col][row]) {
            cell.classList.add('locked');
            const symObj = getSymbolObj(oldColSymbols[row]);
            const img = document.createElement('img');
            img.src = symObj.img;
            img.alt = symObj.name;
            cell.appendChild(img);
          } else {
            const cellCount = 10 + col * 4;
            const cellStrip = document.createElement('div');
            cellStrip.className = 'reel-strip';
            cellStrip.style.height = `${cellCount * 100}%`;

            for (let i = 0; i < cellCount; i++) {
              let symId;
              let isMiddleBlur = false;

              if (i === 0) {
                symId = targetGrid[col][row];
              } else if (i === cellCount - 1) {
                symId = oldColSymbols[row];
              } else {
                symId = getWeightedSymbol();
                isMiddleBlur = true;
              }

              const symObj = getSymbolObj(symId);
              const item = document.createElement('div');
              item.className = 'strip-cell' + (isMiddleBlur ? ' blur-motion' : '');
              item.style.height = `${100 / cellCount}%`;

              const img = document.createElement('img');
              img.src = symObj.img;
              img.alt = symObj.name;
              item.appendChild(img);
              cellStrip.appendChild(item);
            }

            const startCellPct = -((cellCount - 1) / cellCount) * 100;
            cellStrip.style.transform = `translate3d(0, ${startCellPct}%, 0)`;
            cell.appendChild(cellStrip);

            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                cellStrip.style.transition = `transform ${durationMs}ms cubic-bezier(0.16, 0.88, 0.3, 1.03)`;
                cellStrip.style.transform = 'translate3d(0, 0%, 0)';
              });
            });
          }

          colEl.appendChild(cell);
        }
      }

      const p = wait(durationMs + 40).then(() => {
        let lockedInThisCol = false;

        for (let row = 0; row < 3; row++) {
          if (freeSpinState.active && freeSpinState.locked[col][row]) {
            continue;
          }
          grid[col][row] = targetGrid[col][row];

          if (lockCheckFn && lockCheckFn(col, row, grid[col][row])) {
            freeSpinState.locked[col][row] = true;
            lockedInThisCol = true;
          }
        }

        renderSingleColumn(col);
        playStopSound(col, lockedInThisCol);
      });

      stopPromises.push(p);
    }

    await Promise.all(stopPromises);
  }

  // === MODEL FREE SPIN ===
  async function startFreeSpinFeature(forcedTargetId = null) {
    isSpinning = true;
    btnSpin.disabled = true;
    clearPaylines();
    elMultiplier.classList.remove('active-x10');

    const targetPool = SYMBOLS.filter(s => s.id !== 'wild');
    const randomTarget = targetPool[Math.floor(Math.random() * targetPool.length)].id;
    const targetId = forcedTargetId || randomTarget;
    const targetObj = getSymbolObj(targetId);

    freeSpinState = {
      active: true,
      targetId,
      round: 0,
      locked: [
        [false, false, false],
        [false, false, false],
        [false, false, false]
      ]
    };

    elTargetImg.src = targetObj.img;
    elTargetBadge.classList.remove('hidden');
    elStatus.textContent = `FREE SPIN AKTIF! Target Simbol: ${targetObj.name.toUpperCase()}`;
    setScatterAudioMode(true);
    playFreeSpinStartSound();
    showToast(`FREE SPIN: TARGET ${targetObj.name.toUpperCase()}!`);

    await wait(750);

    const isHighBet = BET_TIERS[betIndex] >= 5000000;
    const targetDropRate = isHighBet ? 0.18 : 0.28;
    const wildDropRate = isHighBet ? 0.21 : 0.34;
    let keepRespinning = true;

    while (keepRespinning) {
      freeSpinState.round += 1;
      const lockedBefore = freeSpinState.locked.flat().filter(Boolean).length;
      elStatus.textContent = `Free Spin #${freeSpinState.round} • Target ${targetObj.name} (${lockedBefore}/9)`;

      const candidateGrid = [
        [targetId, targetId, targetId],
        [targetId, targetId, targetId],
        [targetId, targetId, targetId]
      ];

      let guaranteedSpots = freeSpinState.round === 1 ? (isHighBet ? 1 : 2) : 0;

      for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 3; row++) {
          if (freeSpinState.locked[col][row]) {
            candidateGrid[col][row] = grid[col][row];
            continue;
          }

          if (guaranteedSpots > 0 && Math.random() < 0.55) {
            candidateGrid[col][row] = targetId;
            guaranteedSpots--;
          } else {
            const roll = Math.random();
            if (roll < targetDropRate) {
              candidateGrid[col][row] = targetId;
            } else if (roll < wildDropRate) {
              candidateGrid[col][row] = 'wild';
            } else {
              const others = SYMBOLS.filter(s => s.id !== targetId && s.id !== 'wild');
              candidateGrid[col][row] = others[Math.floor(Math.random() * others.length)].id;
            }
          }
        }
      }

      if (freeSpinState.round === 1) {
        const hitsFirst = candidateGrid.flat().filter(id => id === targetId || id === 'wild').length;
        if (hitsFirst < 2) {
          candidateGrid[0][1] = targetId;
          candidateGrid[1][1] = targetId;
        }
      }

      await spinThreeVerticalColumnsSequential(candidateGrid, (col, row, landedId) => {
        return landedId === targetId || landedId === 'wild';
      });

      const lockedAfter = freeSpinState.locked.flat().filter(Boolean).length;
      const newLocks = lockedAfter - lockedBefore;

      if (lockedAfter === 9) {
        elStatus.textContent = `FULL 9 KOLOM ${targetObj.name.toUpperCase()}! PENGGANDA x10!`;
        elMultiplier.classList.add('active-x10');
        playWinSound(true);
        await wait(700);
        keepRespinning = false;
      } else if (newLocks > 0) {
        elStatus.textContent = `+${newLocks} ${targetObj.name} Terkunci (${lockedAfter}/9)! Lanjut Free Spin...`;
        await wait(550);
      } else {
        elStatus.textContent = `Free Spin Selesai (${lockedAfter}/9 ${targetObj.name} Terkunci)`;
        await wait(450);
        keepRespinning = false;
      }
    }

    const result = evaluateGrid(targetId);
    freeSpinState.active = false;
    elTargetBadge.classList.add('hidden');
    renderGrid();

    setScatterAudioMode(false);
    await exitFreeSpinView();

    if (result.totalWin > 0) {
      balance += result.totalWin;
      elWin.textContent = formatRupiah(result.totalWin);
      updateHUD();
      drawWinningLines(result.winningLines);
      playWinSound(result.isFullScreen || result.totalWin >= BET_TIERS[betIndex] * 10);

      elStatus.textContent = result.isFullScreen
        ? `MENANG FULL LAYAR x10: ${formatRupiah(result.totalWin)}!`
        : `Total Menang Free Spin: ${formatRupiah(result.totalWin)}!`;

      showWinCelebration(result.totalWin, result.isFullScreen);
    } else {
      elStatus.textContent = 'Menang Hingga 2.500x dengan Pengganda x10!';
      finishSpinCycle();
    }
  }

  // === PUTARAN NORMAL ===
  async function handleSpin() {
    if (isSpinning) return;
    unlockAudio();

    const currentBet = BET_TIERS[betIndex];
    if (balance < currentBet) {
      showToast('Saldo tidak cukup! Tekan + untuk isi saldo.', true);
      isAutoSpin = false;
      btnAuto.classList.remove('active');
      return;
    }

    balance -= currentBet;
    elWin.textContent = '0';
    elMultiplier.classList.remove('active-x10');
    clearPaylines();
    updateHUD();

    isSpinning = true;
    btnSpin.disabled = true;
    spinsSinceFreeSpin++;

    try {
      const fsRule = getFreeSpinRules();

      if (spinsSinceFreeSpin >= fsRule.minGap && Math.random() < fsRule.chance) {
        spinsSinceFreeSpin = 0;
        elStatus.textContent = 'Macan Keberuntungan Bersiap...';
        await enterFreeSpinView();
        await startFreeSpinFeature();
        return;
      }

      elStatus.textContent = 'Semoga Beruntung!';
      const nextGrid = generateSmartGrid();

      await spinThreeVerticalColumnsSequential(nextGrid);

      const { totalWin, winningLines, isFullScreen } = evaluateGrid(null);

      if (totalWin > 0) {
        balance += totalWin;
        elWin.textContent = formatRupiah(totalWin);
        updateHUD();
        drawWinningLines(winningLines);

        if (isFullScreen) {
          elMultiplier.classList.add('active-x10');
          elStatus.textContent = `PENGGANDA x10! Menang ${formatRupiah(totalWin)}!`;
        } else {
          elStatus.textContent = `Menang ${formatRupiah(totalWin)}!`;
        }

        playWinSound(totalWin >= currentBet * 10);

        if (totalWin >= currentBet * 10 || isFullScreen) {
          showWinCelebration(totalWin, isFullScreen);
          return;
        }
      } else {
        elStatus.textContent = 'Menang Hingga 2.500x dengan Pengganda x10!';
      }

      finishSpinCycle();
    } catch (err) {
      console.error('Spin Error:', err);
      await exitFreeSpinView();
      renderGrid();
      finishSpinCycle();
    }
  }

  function showWinCelebration(amount, isFullScreen) {
    const bet = BET_TIERS[betIndex];
    const ratio = amount / bet;
    let title = 'BIG WIN';

    if (ratio >= 500 || isFullScreen) title = 'MAX / SUPER WIN';
    else if (ratio >= 50) title = 'SUPER WIN';
    else if (ratio >= 20) title = 'MEGA WIN';

    elWinTierTitle.textContent = title;
    elWinPopupAmount.textContent = formatRupiah(amount);
    modalWin.classList.remove('hidden');
  }

  function finishSpinCycle() {
    isSpinning = false;
    btnSpin.disabled = false;

    if (isAutoSpin) {
      setTimeout(() => {
        if (isAutoSpin && !isSpinning) handleSpin();
      }, isTurbo ? 260 : 520);
    }
  }

  // === EVENT LISTENERS ===
  btnSpin.addEventListener('click', handleSpin);

  btnAuto.addEventListener('click', () => {
    unlockAudio();
    isAutoSpin = !isAutoSpin;
    btnAuto.classList.toggle('active', isAutoSpin);
    showToast(isAutoSpin ? 'Auto Spin: AKTIF' : 'Auto Spin: MATI');
    if (isAutoSpin && !isSpinning) handleSpin();
  });

  btnBetMinus.addEventListener('click', () => {
    if (isSpinning) return;
    unlockAudio();
    if (betIndex > 0) {
      betIndex--;
      updateHUD();
      playTone(420, 'sine', 0.06, 0.14);
    }
  });

  btnBetPlus.addEventListener('click', () => {
    if (isSpinning) return;
    unlockAudio();
    if (betIndex < BET_TIERS.length - 1) {
      betIndex++;
      updateHUD();
      playTone(540, 'sine', 0.06, 0.14);
    }
  });

  btnSpeed.addEventListener('click', () => {
    unlockAudio();
    isTurbo = !isTurbo;
    btnSpeed.classList.toggle('turbo-on', isTurbo);
    elSpeedLabel.textContent = isTurbo ? '2x' : '1x';
    showToast(isTurbo ? 'Mode Turbo 2x Aktif' : 'Kecepatan Normal 1x');
  });

  btnTopup.addEventListener('click', () => {
    unlockAudio();
    balance += 50000000;
    updateHUD();
    playTone(880, 'triangle', 0.14, 0.16);
    showToast('+50.000.000 Saldo Ditambahkan!');
  });

  btnMenu.addEventListener('click', () => {
    unlockAudio();
    modalMenu.classList.remove('hidden');
  });

  btnCloseMenu.addEventListener('click', () => {
    modalMenu.classList.add('hidden');
  });

  btnSoundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSoundToggle.textContent = soundEnabled ? 'SUARA: ON' : 'SUARA: OFF';

    if (soundEnabled) {
      bgmStarted = false;
      startBGM();
    } else {
      bgmAudio.pause();
      bgmStarted = false;
    }
  });

  btnWinCollect.addEventListener('click', () => {
    modalWin.classList.add('hidden');
    finishSpinCycle();
  });

  if (elMascotWrap) {
    elMascotWrap.addEventListener('click', async () => {
      if (isSpinning) return;
      unlockAudio();
      isSpinning = true;
      btnSpin.disabled = true;
      try {
        elStatus.textContent = 'Macan Keberuntungan Bersiap...';
        await enterFreeSpinView();
        await startFreeSpinFeature();
      } catch (err) {
        console.error('Free Spin Error:', err);
        setScatterAudioMode(false);
        await exitFreeSpinView();
        renderGrid();
        finishSpinCycle();
      }
    });
  }

  // === PEMICU MUSIK OTOMATIS PADA SENTUHAN PERTAMA DI LAYAR ===
  function handleFirstInteraction() {
    unlockAudio();
    if (bgmStarted) {
      document.removeEventListener('pointerdown', handleFirstInteraction);
      document.removeEventListener('touchstart', handleFirstInteraction);
      document.removeEventListener('click', handleFirstInteraction);
    }
  }

  document.addEventListener('pointerdown', handleFirstInteraction, { passive: true });
  document.addEventListener('touchstart', handleFirstInteraction, { passive: true });
  document.addEventListener('click', handleFirstInteraction, { passive: true });

  // === INISIALISASI AWAL ===
  renderGrid();
  updateHUD();

  setTimeout(() => {
    if (elLoadingFill) elLoadingFill.style.width = '100%';
  }, 80);

  setTimeout(() => {
    if (elLoading) elLoading.classList.add('fade-out');
    startBGM();
  }, 1150);
})();