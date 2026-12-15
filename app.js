/* ==========================================================================
   Bishal Khatri — Flat-Dropped 3D Horizon Road + Live GitHub Photo Tunnel
   ========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Shared state & DOM refs declared upfront (zero TDZ risk)
  let activeChapter = null;
  let toastTimer = null;
  let tunnelPaused = false;
  let tunnelHoveringCard = false;
  let tunnelFilter = 'all';
  let allProjects = [];

  const toastEl = document.getElementById('toast');
  const roadStage = document.getElementById('road-stage');
  const roadCanvas = document.getElementById('road-canvas');
  const roadCtx = roadCanvas.getContext('2d', { alpha: false });
  const roadCardsLayer = document.getElementById('road-cards-layer');
  const roadKmEl = document.getElementById('road-km');
  const mileBtns = Array.from(document.querySelectorAll('#milepost-bar .mile-btn'));
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  /* ------------------------------------------------------------------------
     1. 3D HORIZON ROAD ("THE PAGE DROPS FLAT") + 6 ROADSIDE HERO CARDS
     ------------------------------------------------------------------------ */
  const ROAD_STOPS = [
    {
      id: 'about',
      num: '01',
      side: -1,
      badge: 'IDENTITY',
      title: 'About Bishal',
      desc: 'Software engineer building cross-platform Flutter apps and structured .NET backends.',
      meta: 'Dossier + Live Code',
      cta: 'Enter Stop →'
    },
    {
      id: 'projects',
      num: '02',
      side: 1,
      featured: true,
      badge: '3D PHOTO TUNNEL',
      title: 'Projects',
      desc: 'CEE Prep Nepal, Adhyaan, Newzen & all public GitHub repositories in a 3D Photo Tunnel.',
      meta: 'Live GitHub Sync',
      cta: 'Enter Tunnel →'
    },
    {
      id: 'skills',
      num: '03',
      side: -1,
      badge: 'TECH STACK',
      title: 'Skills',
      desc: 'Official .NET, C#, Flutter, Dart, TypeScript & C++ stack mapped directly to real repos.',
      meta: 'Proof-Mapped Matrix',
      cta: 'Inspect Stack →'
    },
    {
      id: 'architecture',
      num: '04',
      side: 1,
      badge: 'SIMULATOR',
      title: 'Architecture',
      desc: 'Interactive request-flow simulator tracing Flutter clients through ASP.NET Core to SQL.',
      meta: '3 Live Routes',
      cta: 'Run Simulator →'
    },
    {
      id: 'journey',
      num: '05',
      side: -1,
      badge: 'TIMELINE',
      title: 'Journey',
      desc: 'Engineering evolution from C++ & WinForms desktop tools to ASP.NET Core & Flutter PWAs.',
      meta: '4 Milestones',
      cta: 'Read Timeline →'
    },
    {
      id: 'contact',
      num: '06',
      side: 1,
      badge: 'HORIZON FINISH',
      title: 'Contact',
      desc: 'Direct LinkedIn, GitHub, one-click email copy, and a developer dispatch console.',
      meta: 'Open to Roles',
      cta: 'Connect Now →'
    }
  ];

  // True 3D world-space Z units along the infinite looping highway
  const STOP_SPACING = 2.55;
  const FIRST_STOP_Z = 2.75;
  const LOOP_LEN = ROAD_STOPS.length * STOP_SPACING;

  const SKY_STARS = Array.from({ length: 42 }, () => ({
    rx: Math.random(),
    ry: Math.random() * 0.56,
    r: 0.6 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2
  }));

  let roadPos = 0;
  let targetRoadPos = 0;
  let isRoadDragging = false;
  let roadDragMoved = 0;
  let lastRoadY = 0;
  let highCamera = false;
  let camHeight = 1.08;
  let roadMouseX = 0;
  let smoothRoadSteer = 0;
  let dropProgress = prefersReducedMotion ? 1 : 0;

  let rw = 0;
  let rh = 0;
  function resizeRoadCanvas() {
    const rect = roadCanvas.getBoundingClientRect();
    rw = Math.max(320, rect.width || window.innerWidth);
    rh = Math.max(320, rect.height || (window.innerHeight - 60));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    roadCanvas.width = Math.floor(rw * dpr);
    roadCanvas.height = Math.floor(rh * dpr);
    roadCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeRoadCanvas();
  window.addEventListener('resize', resizeRoadCanvas);

  const roadCardEls = [];
  let hoveredStopIdx = -1;
  let roadTime = 0;

  ROAD_STOPS.forEach((stop, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'roadside-card' + (stop.featured ? ' is-featured' : '');
    btn.dataset.open = stop.id;
    btn.dataset.stop = String(idx);
    const topRight = stop.id === 'about'
      ? `<img class="roadside-avatar" src="./assets/bishal.jpg" alt="Bishal Khatri" />`
      : `<span class="roadside-badge">${stop.badge}</span>`;
    btn.innerHTML = `
      <div>
        <div class="roadside-card-top">
          <span class="roadside-num">${stop.num}</span>
          ${topRight}
        </div>
        <h2 class="roadside-title">${stop.title}</h2>
        <p class="roadside-desc">${stop.desc}</p>
      </div>
      <div class="roadside-foot">
        <span>${stop.meta}</span>
        <span class="roadside-cta">${stop.cta}</span>
      </div>
    `;

    btn.addEventListener('mouseenter', () => { hoveredStopIdx = idx; });
    btn.addEventListener('mouseleave', () => { if (hoveredStopIdx === idx) hoveredStopIdx = -1; });
    btn.addEventListener('click', () => {
      if (roadDragMoved > 10) return;
      targetRoadPos = idx * STOP_SPACING;
      openChapter(stop.id);
    });

    roadCardsLayer.appendChild(btn);
    roadCardEls.push(btn);
  });

  roadStage.classList.remove('is-dropping');

  document.getElementById('btn-drop-toggle').addEventListener('click', () => {
    highCamera = !highCamera;
    showToast(highCamera ? 'Camera: HIGH OVERLOOK' : 'Camera: LOW HORIZON DRIVE');
  });

  document.getElementById('brand-home').addEventListener('click', () => {
    closeAllChapters();
    targetRoadPos = 0;
  });

  mileBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const stopIdx = parseInt(btn.dataset.stop, 10);
      const base = Math.round((targetRoadPos - stopIdx * STOP_SPACING) / LOOP_LEN) * LOOP_LEN;
      targetRoadPos = base + stopIdx * STOP_SPACING;
    });
  });

  // Infinite Wheel, Drag & Mouse-Steer Driving on the 3D Horizon Road
  window.addEventListener('wheel', (e) => {
    if (activeChapter) return;
    targetRoadPos += e.deltaY * 0.0042;
  }, { passive: true });

  roadStage.addEventListener('pointerdown', (e) => {
    if (activeChapter || e.target.closest('.road-hud, .site-header')) return;
    isRoadDragging = true;
    roadDragMoved = 0;
    lastRoadY = e.clientY;
  });

  window.addEventListener('pointermove', (e) => {
    if (!activeChapter) {
      roadMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    }
    if (!isRoadDragging || activeChapter) return;
    const dy = e.clientY - lastRoadY;
    roadDragMoved += Math.abs(dy);
    lastRoadY = e.clientY;
    targetRoadPos -= dy * 0.0085;
  }, { passive: true });

  window.addEventListener('pointerup', () => {
    isRoadDragging = false;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activeChapter) closeAllChapters();
      if (!mobileDrawer.hidden) closeMobileDrawer();
      return;
    }
    if (activeChapter) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      targetRoadPos += STOP_SPACING;
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      targetRoadPos -= STOP_SPACING;
    }
  });

  // True 3D Pinhole Projection synchronized between Highway Canvas & Vertical Hovering Cards
  function projectRoad(wx, wy, wz, vpX, horizonY, focal, camH) {
    const scale = focal / wz;
    return {
      x: vpX + wx * scale,
      y: horizonY + (camH - wy) * scale,
      scale
    };
  }

  function drawMountainRidge(ctx, vpX, horizonY, layerCfg) {
    const { parallax, maxH, valleyDip, seed, fillStyle, rimColor } = layerCfg;
    const shiftX = (vpX - rw * 0.5) * parallax;
    const steps = 64;

    ctx.beginPath();
    ctx.moveTo(0, horizonY + 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = t * rw;
      // Distance from valley center: mountains rise proudly on left & right, dipping low in center for the highway pass
      const distFromCenter = Math.abs((x - vpX) / (rw * 0.5));
      const valleyMask = Math.pow(Math.min(1, Math.max(0, (distFromCenter - valleyDip) / (1 - valleyDip))), 1.15);

      const wave =
        Math.sin((t * 7.2 + seed) + shiftX * 0.002) * 0.48 +
        Math.sin((t * 15.8 + seed * 2.1) + shiftX * 0.003) * 0.32 +
        Math.cos((t * 29.0 + seed * 0.7)) * 0.2;
      const ridgeH = (0.38 + (wave + 1) * 0.31) * maxH * valleyMask;
      ctx.lineTo(x, horizonY - ridgeH);
    }
    ctx.lineTo(rw, horizonY + 2);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();

    if (rimColor) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  function drawHorizonRoad(vpX, horizonY, focal, camH) {
    const ctx = roadCtx;

    // 1. Rich multi-stop Sunset Sky (deep twilight zenith -> crimson dusk -> golden amber horizon)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#070811');
    skyGrad.addColorStop(0.36, '#141020');
    skyGrad.addColorStop(0.68, '#4d1e1b');
    skyGrad.addColorStop(0.88, '#b84a22');
    skyGrad.addColorStop(1, '#f09c3b');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, rw, horizonY);

    // Subtle twilight stars in upper sky
    for (let i = 0; i < SKY_STARS.length; i++) {
      const st = SKY_STARS[i];
      const twinkle = 0.35 + 0.55 * Math.sin(roadTime * 1.4 + st.phase);
      ctx.fillStyle = `rgba(243, 239, 230, ${(twinkle * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.rx * rw, st.ry * horizonY, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Atmospheric sunset sun bloom centered on the valley pass
    const sunY = horizonY - Math.min(22, horizonY * 0.08);
    const sunR = Math.max(26, Math.min(48, rw * 0.036));
    const sunHalo = ctx.createRadialGradient(vpX, sunY, sunR * 0.2, vpX, sunY, rw * 0.45);
    sunHalo.addColorStop(0, 'rgba(255, 226, 150, 0.82)');
    sunHalo.addColorStop(0.14, 'rgba(244, 158, 58, 0.48)');
    sunHalo.addColorStop(0.42, 'rgba(214, 84, 38, 0.2)');
    sunHalo.addColorStop(1, 'rgba(9, 10, 13, 0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(0, 0, rw, horizonY);

    // Crisp setting sun disc resting on the horizon valley
    const sunDiscGrad = ctx.createLinearGradient(0, sunY - sunR, 0, horizonY);
    sunDiscGrad.addColorStop(0, '#fff2c2');
    sunDiscGrad.addColorStop(0.55, '#f6a83b');
    sunDiscGrad.addColorStop(1, '#e8662c');
    ctx.fillStyle = sunDiscGrad;
    ctx.beginPath();
    ctx.arc(vpX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm sunset cloud streaks
    ctx.fillStyle = 'rgba(255, 198, 130, 0.09)';
    ctx.fillRect(rw * 0.12, horizonY * 0.58, rw * 0.24, 2);
    ctx.fillRect(rw * 0.64, horizonY * 0.52, rw * 0.22, 2);

    // 1b. Layered Himalayan Mountain Silhouettes flanking the highway valley
    const farGrad = ctx.createLinearGradient(0, horizonY - 120, 0, horizonY);
    farGrad.addColorStop(0, '#4f2726');
    farGrad.addColorStop(1, '#2c171b');
    drawMountainRidge(ctx, vpX, horizonY, {
      parallax: 0.25,
      maxH: Math.min(125, horizonY * 0.56),
      valleyDip: 0.09,
      seed: 1.4,
      fillStyle: farGrad,
      rimColor: 'rgba(246, 168, 59, 0.22)'
    });

    const midGrad = ctx.createLinearGradient(0, horizonY - 90, 0, horizonY);
    midGrad.addColorStop(0, '#2a1618');
    midGrad.addColorStop(1, '#151015');
    drawMountainRidge(ctx, vpX, horizonY, {
      parallax: 0.5,
      maxH: Math.min(92, horizonY * 0.42),
      valleyDip: 0.16,
      seed: 3.7,
      fillStyle: midGrad,
      rimColor: 'rgba(232, 122, 53, 0.26)'
    });

    drawMountainRidge(ctx, vpX, horizonY, {
      parallax: 0.85,
      maxH: Math.min(62, horizonY * 0.28),
      valleyDip: 0.26,
      seed: 6.1,
      fillStyle: '#0c0d12',
      rimColor: 'rgba(232, 168, 56, 0.18)'
    });

    // 2. Ground terrain plane strictly BELOW horizonY
    const groundGrad = ctx.createLinearGradient(0, horizonY, 0, rh);
    groundGrad.addColorStop(0, '#21130e');
    groundGrad.addColorStop(0.18, '#0d0e13');
    groundGrad.addColorStop(1, '#08090c');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, horizonY, rw, rh - horizonY);

    // Crisp vanishing horizon line separating sunset valley and road world
    const hlGrad = ctx.createLinearGradient(0, horizonY, rw, horizonY);
    hlGrad.addColorStop(0, 'rgba(232, 122, 53, 0.12)');
    hlGrad.addColorStop(0.35, 'rgba(246, 168, 59, 0.78)');
    hlGrad.addColorStop(0.5, 'rgba(255, 240, 198, 0.96)');
    hlGrad.addColorStop(0.65, 'rgba(246, 168, 59, 0.78)');
    hlGrad.addColorStop(1, 'rgba(232, 122, 53, 0.12)');
    ctx.fillStyle = hlGrad;
    ctx.fillRect(0, horizonY - 1, rw, 1.5);

    const ROAD_HALF_W = 1.05;
    const CURB_W = 0.1;
    const NEAR_Z = 0.45;
    const FAR_Z = 42;

    // 3. Subtle desert/architectural perspective terrain grid on both sides of road
    ctx.strokeStyle = 'rgba(232, 122, 53, 0.09)';
    ctx.lineWidth = 1;
    for (let gx = -8; gx <= 8; gx++) {
      if (Math.abs(gx) <= 1) continue;
      const pNear = projectRoad(gx * 1.15, 0, NEAR_Z, vpX, horizonY, focal, camH);
      ctx.beginPath();
      ctx.moveTo(vpX, horizonY);
      ctx.lineTo(pNear.x, pNear.y);
      ctx.stroke();
    }

    // Horizontal receding distance ribs across the ground
    const gridSpacing = 1.25;
    const gridOffset = ((roadPos % gridSpacing) + gridSpacing) % gridSpacing;
    for (let gz = 0.9; gz < 26; gz += gridSpacing) {
      const z = gz - gridOffset;
      if (z <= NEAR_Z) continue;
      const p = projectRoad(0, 0, z, vpX, horizonY, focal, camH);
      if (p.y > rh) continue;
      const fade = Math.max(0, Math.min(0.16, (1 - z / 26) * 0.2));
      ctx.strokeStyle = `rgba(243, 239, 230, ${fade.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, p.y);
      ctx.lineTo(rw, p.y);
      ctx.stroke();
    }

    // 4. Main Converging 3D Highway Asphalt Trapezoid (pinpoint at vpX, horizonY -> wide at bottom)
    const nearLeft = projectRoad(-ROAD_HALF_W, 0, NEAR_Z, vpX, horizonY, focal, camH);
    const nearRight = projectRoad(ROAD_HALF_W, 0, NEAR_Z, vpX, horizonY, focal, camH);
    const farLeft = projectRoad(-ROAD_HALF_W, 0, FAR_Z, vpX, horizonY, focal, camH);
    const farRight = projectRoad(ROAD_HALF_W, 0, FAR_Z, vpX, horizonY, focal, camH);

    const asphaltGrad = ctx.createLinearGradient(0, horizonY, 0, rh);
    asphaltGrad.addColorStop(0, '#3a1d12');
    asphaltGrad.addColorStop(0.18, '#171820');
    asphaltGrad.addColorStop(0.65, '#101218');
    asphaltGrad.addColorStop(1, '#0b0c10');

    ctx.beginPath();
    ctx.moveTo(farLeft.x, horizonY);
    ctx.lineTo(farRight.x, horizonY);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fillStyle = asphaltGrad;
    ctx.fill();

    // Warm golden sunset sheen reflecting down the center of the highway
    const sheenGrad = ctx.createLinearGradient(0, horizonY, 0, rh);
    sheenGrad.addColorStop(0, 'rgba(246, 168, 59, 0.24)');
    sheenGrad.addColorStop(0.35, 'rgba(232, 122, 53, 0.08)');
    sheenGrad.addColorStop(1, 'rgba(232, 122, 53, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fill();

    // 5. True 3D Foreshortened Alternating Curb Stripes + Centerline Dashes
    const segLen = 0.85;
    const baseIdx = Math.floor(roadPos / segLen);
    const frac = roadPos - baseIdx * segLen;

    for (let s = 34; s >= 0; s--) {
      const zFar = (s + 1) * segLen - frac;
      const zNear = s * segLen - frac;
      if (zFar <= NEAR_Z) continue;
      const zN = Math.max(NEAR_Z, zNear);
      const isEven = (baseIdx + s) % 2 === 0;
      const depthFade = Math.max(0, Math.min(1, 1 - zFar / 30));

      // Alternating left & right curbs converging to the vanishing point
      [-1, 1].forEach(side => {
        const innerX = side * ROAD_HALF_W;
        const outerX = side * (ROAD_HALF_W + CURB_W);
        const fIn = projectRoad(innerX, 0, zFar, vpX, horizonY, focal, camH);
        const fOut = projectRoad(outerX, 0, zFar, vpX, horizonY, focal, camH);
        const nOut = projectRoad(outerX, 0, zN, vpX, horizonY, focal, camH);
        const nIn = projectRoad(innerX, 0, zN, vpX, horizonY, focal, camH);

        ctx.beginPath();
        ctx.moveTo(fIn.x, fIn.y);
        ctx.lineTo(fOut.x, fOut.y);
        ctx.lineTo(nOut.x, nOut.y);
        ctx.lineTo(nIn.x, nIn.y);
        ctx.closePath();
        ctx.fillStyle = isEven
          ? `rgba(232, 122, 53, ${(depthFade * 0.82).toFixed(3)})`
          : `rgba(243, 239, 230, ${(depthFade * 0.42).toFixed(3)})`;
        ctx.fill();
      });

      // Moving Dashed Amber Centerline
      if (isEven) {
        const dashHalf = 0.032;
        const fL = projectRoad(-dashHalf, 0, zFar, vpX, horizonY, focal, camH);
        const fR = projectRoad(dashHalf, 0, zFar, vpX, horizonY, focal, camH);
        const nR = projectRoad(dashHalf, 0, zN, vpX, horizonY, focal, camH);
        const nL = projectRoad(-dashHalf, 0, zN, vpX, horizonY, focal, camH);

        ctx.beginPath();
        ctx.moveTo(fL.x, fL.y);
        ctx.lineTo(fR.x, fR.y);
        ctx.lineTo(nR.x, nR.y);
        ctx.lineTo(nL.x, nL.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(232, 168, 56, ${(depthFade * 0.92).toFixed(3)})`;
        ctx.fill();
      }
    }

    // 6. Glowing Shoulder Lines converging strictly into the Vanishing Point
    ctx.strokeStyle = 'rgba(232, 168, 56, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(vpX, horizonY);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.moveTo(vpX, horizonY);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.stroke();

    // Subtle vanishing-point glow beacon right on the horizon
    const vpGlow = ctx.createRadialGradient(vpX, horizonY, 1, vpX, horizonY, 54);
    vpGlow.addColorStop(0, 'rgba(243, 239, 230, 0.72)');
    vpGlow.addColorStop(0.35, 'rgba(232, 168, 56, 0.35)');
    vpGlow.addColorStop(1, 'rgba(232, 122, 53, 0)');
    ctx.fillStyle = vpGlow;
    ctx.beginPath();
    ctx.arc(vpX, horizonY, 54, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderRoadLoop() {
    roadPos += (targetRoadPos - roadPos) * 0.1;
    if (!prefersReducedMotion) {
      roadTime += 0.025;
      if (dropProgress < 1) dropProgress = Math.min(1, dropProgress + 0.028);
    }

    // Smooth ease-out "drop flat" intro on camera elevation
    const dropEase = 1 - Math.pow(1 - dropProgress, 3);
    const desiredCamH = highCamera ? 1.48 : 1.06;
    camHeight += (desiredCamH - camHeight) * 0.08;
    const effectiveCamH = 0.45 + (camHeight - 0.45) * dropEase;

    smoothRoadSteer += (roadMouseX - smoothRoadSteer) * 0.06;
    const vpX = rw * 0.5 + smoothRoadSteer * 26;
    const horizonY = rh * (0.28 + 0.08 * dropEase); // Settles cleanly at 36% from top
    const focal = Math.min(rw, rh) * 0.78;

    drawHorizonRoad(vpX, horizonY, focal, effectiveCamH);

    // Project all 6 Vertical Hovering Roadside Hero Cards using the EXACT same 3D camera
    const isNarrow = rw < 900;
    const cardWorldX = isNarrow ? 1.38 : 1.58;
    const baseCardW = isNarrow ? 224 : 278;
    let closestIdx = 0;
    let minDist = Infinity;

    for (let i = 0; i < ROAD_STOPS.length; i++) {
      const stop = ROAD_STOPS[i];
      const el = roadCardEls[i];

      // Infinite seamless modulo wrapping around the highway loop
      const rawDiff = i * STOP_SPACING - roadPos;
      let relStop = ((rawDiff % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
      if (relStop > LOOP_LEN - 1.85) relStop -= LOOP_LEN;
      const wz = FIRST_STOP_Z + relStop;

      const distFromIdeal = Math.abs(wz - FIRST_STOP_Z);
      if (distFromIdeal < minDist) {
        minDist = distFromIdeal;
        closestIdx = i;
      }

      if (wz <= 0.75 || wz > 22) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const floatBob = prefersReducedMotion ? 0 : Math.sin(roadTime + i * 1.15) * 0.045;
      const hoverLift = hoveredStopIdx === i ? 0.1 : 0;
      const wy = 0.12 + floatBob + hoverLift; // Hovering cleanly above roadside asphalt!

      const pt = projectRoad(stop.side * cardWorldX, wy, wz, vpX, horizonY, focal, effectiveCamH);
      // True perspective card scale matching the converging highway
      const cardScale = Math.max(0.16, Math.min(1.06, (FIRST_STOP_Z / wz) * (isNarrow ? 0.86 : 0.95)));
      const yawY = stop.side * -12;

      // Safety clamp so foreground roadside cards are NEVER clipped off left/right edges or bottom HUD
      const halfW = (baseCardW * cardScale) * 0.5;
      const safeX = wz >= 1.85 ? Math.max(halfW + 16, Math.min(rw - halfW - 16, pt.x)) : pt.x;
      const safeY = wz >= 1.85 ? Math.min(rh - 74, pt.y) : pt.y;

      let opacity = 1;
      if (wz < 1.65) {
        opacity = Math.max(0, (wz - 0.95) / 0.7);
      } else if (wz > 14.5) {
        opacity = Math.max(0, 1 - (wz - 14.5) / 6.5);
      }

      el.style.transform = `translate3d(${safeX.toFixed(1)}px, ${safeY.toFixed(1)}px, 0) translate(-50%, -100%) scale(${cardScale.toFixed(3)}) perspective(900px) rotateY(${yawY}deg)`;
      el.style.opacity = opacity.toFixed(3);
      el.style.pointerEvents = opacity > 0.22 ? 'auto' : 'none';
      el.style.zIndex = String(Math.round(5000 - wz * 100));
    }

    roadKmEl.textContent = `∞ • STOP 0${closestIdx + 1} / 0${ROAD_STOPS.length}`;
    for (let i = 0; i < mileBtns.length; i++) {
      mileBtns[i].classList.toggle('active', i === closestIdx);
    }

    requestAnimationFrame(renderRoadLoop);
  }
  renderRoadLoop();

  /* ------------------------------------------------------------------------
     2. CHAPTER OVERLAY ROUTING
     ------------------------------------------------------------------------ */
  function closeMobileDrawer() {
    mobileDrawer.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  menuToggle.addEventListener('click', () => {
    const isHidden = mobileDrawer.hidden;
    mobileDrawer.hidden = !isHidden;
    menuToggle.setAttribute('aria-expanded', String(isHidden));
  });

  function openChapter(id) {
    closeMobileDrawer();
    document.querySelectorAll('.chapter-overlay.open').forEach(el => {
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
    });

    const target = document.getElementById(`chapter-${id}`);
    if (!target) return;
    activeChapter = id;
    target.classList.add('open');
    target.setAttribute('aria-hidden', 'false');

    // Sync road stop behind overlay
    const stopIdx = ROAD_STOPS.findIndex(s => s.id === id);
    if (stopIdx >= 0) targetRoadPos = stopIdx * STOP_SPACING;

    if (id === 'projects') {
      resizeTunnelCanvas();
    }
  }

  function closeAllChapters() {
    activeChapter = null;
    document.querySelectorAll('.chapter-overlay.open').forEach(el => {
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
    });
    tunnelStates.forEach(st => {
      st.el.style.pointerEvents = 'none';
    });
  }

  document.querySelectorAll('[data-open]:not(.roadside-card)').forEach(btn => {
    btn.addEventListener('click', () => openChapter(btn.dataset.open));
  });

  document.querySelectorAll('[data-close-chapter]').forEach(btn => {
    btn.addEventListener('click', closeAllChapters);
  });

  /* ------------------------------------------------------------------------
     3. LIVE GITHUB PUBLIC REPO SYNC + FEATURED PINNING (CEE, ADHYAAN, NEWZEN)
     ------------------------------------------------------------------------ */
  const FALLBACK_PUBLIC_REPOS = [
    {
      name: 'cee-prep-nepal',
      title: 'CEE Prep Nepal',
      description: 'Nepal MEC CEE Prep — Flutter Web PWA with High-Yield Prediction Engine, Exam Simulator & Personal ROI Study Radar.',
      language: 'Flutter / HTML',
      html_url: 'https://github.com/Bishal1991/cee-prep-nepal',
      isPublic: true,
      featured: true
    },
    {
      name: 'AuthorBooksAPI',
      title: 'AuthorBooksAPI',
      description: 'ASP.NET Core REST API managing authors and books with strongly-typed C# models.',
      language: 'C#',
      html_url: 'https://github.com/Bishal1991/AuthorBooksAPI',
      isPublic: true
    },
    {
      name: 'myShop',
      title: 'myShop',
      description: 'Cross-platform Flutter e-commerce mobile application built in Dart.',
      language: 'Dart',
      html_url: 'https://github.com/Bishal1991/myShop',
      isPublic: true
    },
    {
      name: 'SMS',
      title: 'Student Management System (SMS)',
      description: 'C# Student Management System for academic record tracking and administration.',
      language: 'C#',
      html_url: 'https://github.com/Bishal1991/SMS',
      isPublic: true
    },
    {
      name: 'green-square-chess',
      title: 'Green Square Chess',
      description: 'Interactive chess web application engineered with TypeScript.',
      language: 'TypeScript',
      html_url: 'https://github.com/Bishal1991/green-square-chess',
      isPublic: true
    },
    {
      name: 'chat-app',
      title: 'Chat App',
      description: 'Real-time web messaging application prototype.',
      language: 'HTML',
      html_url: 'https://github.com/Bishal1991/chat-app',
      isPublic: true
    },
    {
      name: 'Bishal1991.github.io',
      title: '3D Horizon Road Portfolio',
      description: 'Flat-dropped 3D horizon road and live GitHub Photo Tunnel portfolio.',
      language: 'JavaScript / CSS',
      html_url: 'https://github.com/Bishal1991/Bishal1991.github.io',
      isPublic: true
    },
    {
      name: 'college_demo_project',
      title: 'College Demo Project',
      description: 'Flutter & Dart application architecture showcase.',
      language: 'Dart',
      html_url: 'https://github.com/Bishal1991/college_demo_project',
      isPublic: true
    },
    {
      name: 'DAD_practice',
      title: 'Desktop App Development (DAD)',
      description: 'C# Desktop Application Development patterns and practice builds.',
      language: 'C#',
      html_url: 'https://github.com/Bishal1991/DAD_practice',
      isPublic: true
    },
    {
      name: 'home-page-of-instagram',
      title: 'Instagram Feed UI Clone',
      description: 'Responsive Flutter feed and navigation layout exercise in Dart.',
      language: 'Dart',
      html_url: 'https://github.com/Bishal1991/home-page-of-instagram',
      isPublic: true
    },
    {
      name: 'Winform_college',
      title: 'WinForms College Suite',
      description: 'Windows Forms C# desktop forms and data binding project.',
      language: 'C#',
      html_url: 'https://github.com/Bishal1991/Winform_college',
      isPublic: true
    },
    {
      name: 'lift_testing',
      title: 'Lift Testing Simulator',
      description: 'C# state-machine and elevator control testing simulation.',
      language: 'C#',
      html_url: 'https://github.com/Bishal1991/lift_testing',
      isPublic: true
    },
    {
      name: 'Flutter-Buttons-And-Navigation',
      title: 'Flutter Buttons & Navigation',
      description: 'Dart routing and interactive widget controls reference.',
      language: 'Dart',
      html_url: 'https://github.com/Bishal1991/Flutter-Buttons-And-Navigation',
      isPublic: true
    },
    {
      name: 'exp_tracker',
      title: 'Expense Tracker',
      description: 'C++ console expense ledger and financial tracking tool.',
      language: 'C++',
      html_url: 'https://github.com/Bishal1991/exp_tracker',
      isPublic: true
    },
    {
      name: 'SignIn_SignUp_page',
      title: 'Sign-In / Sign-Up System',
      description: 'C++ credential validation and user registration flow.',
      language: 'C++',
      html_url: 'https://github.com/Bishal1991/SignIn_SignUp_page',
      isPublic: true
    },
    {
      name: 'AuthorBookAPI',
      title: 'AuthorBookAPI',
      description: 'Backend API design exploration for author and book records.',
      language: '.NET / API',
      html_url: 'https://github.com/Bishal1991/AuthorBookAPI',
      isPublic: true
    },
    {
      name: 'just-visit',
      title: 'Just Visit',
      description: 'Web experiment repository on GitHub.',
      language: 'Web',
      html_url: 'https://github.com/Bishal1991/just-visit',
      isPublic: true
    }
  ];

  // Featured private spotlight definitions (automatically replaced by real public link if repo becomes public!)
  const PRIVATE_FEATURED_FALLBACKS = [
    {
      match: /adhyaan/i,
      name: 'adhyaan',
      title: 'Adhyaan',
      description: 'Flagship learning & study platform engineered for structured focus and progress tracking.',
      language: 'Flutter / .NET',
      html_url: null,
      isPublic: false,
      featured: true
    },
    {
      match: /(newzen|project-c)/i,
      name: 'newzen',
      title: 'Newzen (newzen_mitjyu)',
      description: 'Full-stack cross-platform Flutter application paired with a custom backend service.',
      language: 'Flutter / Backend',
      html_url: null,
      isPublic: false,
      featured: true
    }
  ];

  const EXCLUDED_META_REPOS = new Set(['bishal1991', 'skills-github-pages']);

  function prettifyRepoName(name) {
    if (/^cee-prep-nepal$/i.test(name)) return 'CEE Prep Nepal';
    if (/^sms$/i.test(name)) return 'Student Management System (SMS)';
    if (/^bishal1991\.github\.io$/i.test(name)) return '3D Horizon Road Portfolio';
    return name.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  function classifyCategory(repo) {
    const lang = (repo.language || '').toLowerCase();
    const combined = `${repo.name} ${repo.description || ''} ${lang}`.toLowerCase();
    if (lang.includes('c#') || combined.includes('.net') || combined.includes('winform') || combined.includes('api')) {
      return 'dotnet';
    }
    if (lang.includes('dart') || combined.includes('flutter') || combined.includes('cee')) {
      return 'flutter';
    }
    return 'other';
  }

  function normalizeProjects(publicRawList) {
    const cleaned = publicRawList
      .filter(r => r && r.name && !EXCLUDED_META_REPOS.has(r.name.toLowerCase()))
      .map(r => {
        const isFeatured = /(cee|adhyaan|newzen|project-c)/i.test(r.name);
        return {
          name: r.name,
          title: r.title || prettifyRepoName(r.name),
          description: r.description || `Public ${r.language || 'software'} repository by Bishal Khatri.`,
          language: r.language || (/(cee)/i.test(r.name) ? 'Flutter PWA' : 'Code'),
          html_url: r.html_url,
          isPublic: true,
          featured: isFeatured
        };
      });

    // Inject non-clickable private cards for Adhyaan / Newzen ONLY if not yet public on GitHub
    const extras = [];
    PRIVATE_FEATURED_FALLBACKS.forEach(spec => {
      const existsPublic = cleaned.some(r => spec.match.test(r.name));
      if (!existsPublic) {
        extras.push({
          name: spec.name,
          title: spec.title,
          description: spec.description,
          language: spec.language,
          html_url: null,
          isPublic: false,
          featured: true
        });
      }
    });

    // Priority ordering: CEE -> Adhyaan -> Newzen -> other public repos
    const rank = (p) => {
      if (/cee/i.test(p.name)) return 1;
      if (/adhyaan/i.test(p.name)) return 2;
      if (/(newzen|project-c)/i.test(p.name)) return 3;
      return 10;
    };

    const merged = [...cleaned, ...extras].map(p => ({ ...p, category: classifyCategory(p) }));
    merged.sort((a, b) => rank(a) - rank(b));
    return merged;
  }

  async function loadGitHubProjects() {
    const syncEl = document.getElementById('tunnel-sync-status');
    const countEl = document.getElementById('about-repo-count');

    // Immediate initial render using fallback snapshot so tunnel is never empty
    allProjects = normalizeProjects(FALLBACK_PUBLIC_REPOS);
    buildTunnelCards();
    renderSkillProof(activeSkillId);

    try {
      const cached = sessionStorage.getItem('bk_github_repos_v1');
      let data = null;
      if (cached) {
        data = JSON.parse(cached);
      } else {
        const res = await fetch('https://api.github.com/users/Bishal1991/repos?per_page=100&sort=updated');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        data = await res.json();
        sessionStorage.setItem('bk_github_repos_v1', JSON.stringify(data));
      }

      if (Array.isArray(data) && data.length > 0) {
        allProjects = normalizeProjects(data);
        const publicCount = data.length;
        if (countEl) countEl.textContent = String(publicCount);
        syncEl.textContent = `GITHUB LIVE // ${allProjects.length} PROJECTS (${allProjects.filter(p => p.isPublic).length} PUBLIC)`;
        buildTunnelCards();
        renderSkillProof(activeSkillId);
        return;
      }
    } catch {
      syncEl.textContent = `CATALOG READY // ${allProjects.length} PROJECTS`;
    }
  }

  /* ------------------------------------------------------------------------
     4. SINGLE-MODE 3D PHOTO TUNNEL ENGINE (#chapter-projects)
     ------------------------------------------------------------------------ */
  const tunnelViewport = document.getElementById('tunnel-viewport');
  const tunnelWorld = document.getElementById('tunnel-world');
  const tunnelCanvas = document.getElementById('tunnel-canvas');
  const tunnelCtx = tunnelCanvas.getContext('2d', { alpha: true });
  const tunnelCounter = document.getElementById('tunnel-counter');
  const focusNameEl = document.getElementById('focus-name');
  const focusActionEl = document.getElementById('focus-action');

  let tunnelProgress = 0;
  let tunnelVelocity = 0;
  let tunnelMouseX = 0;
  let tunnelMouseY = 0;
  let smoothSteerX = 0;
  let smoothSteerY = 0;
  let isTunnelDragging = false;
  let tunnelDragMoved = 0;
  let lastTunnelX = 0;
  let lastTunnelY = 0;

  let tunnelStates = [];
  let visibleProjects = [];

  function buildProjectArtSVG(proj, idx) {
    const amber = '#e8a838';
    const copper = '#e87a35';
    const ok = '#34d399';
    const ink = '#f3efe6';
    const mode = idx % 4;
    let motif = '';

    if (proj.featured) {
      motif = `
        <rect x="34" y="18" width="232" height="84" rx="4" fill="#0b0c10" stroke="${copper}" stroke-opacity="0.75"/>
        <rect x="48" y="34" width="96" height="8" rx="2" fill="${amber}"/>
        <rect x="48" y="50" width="154" height="6" rx="2" fill="${ink}" opacity="0.45"/>
        <rect x="48" y="66" width="62" height="22" rx="3" fill="${copper}" opacity="0.85"/>
        <rect x="118" y="66" width="84" height="22" rx="3" fill="#171a22" stroke="rgba(243,239,230,0.2)"/>
        <circle cx="242" cy="40" r="5" fill="${proj.isPublic ? ok : '#f87171'}"/>
      `;
    } else if (mode === 0) {
      motif = `
        <g fill="none">
          <rect x="28" y="16" width="244" height="88" rx="4" stroke="rgba(243,239,230,0.2)"/>
          <rect x="64" y="32" width="172" height="56" rx="3" stroke="${copper}" stroke-opacity="0.65"/>
          <rect x="102" y="46" width="96" height="28" rx="2" stroke="${amber}" fill="rgba(232,122,53,0.12)"/>
        </g>
      `;
    } else if (mode === 1) {
      motif = `
        <polyline points="26,88 74,72 118,80 162,42 208,56 272,28" fill="none" stroke="${amber}" stroke-width="2.2"/>
        <circle cx="162" cy="42" r="4" fill="${ink}"/>
        <circle cx="272" cy="28" r="4.5" fill="${copper}"/>
      `;
    } else if (mode === 2) {
      motif = `
        <rect x="36" y="20" width="104" height="80" rx="4" fill="#0b0c10" stroke="rgba(243,239,230,0.2)"/>
        <rect x="160" y="20" width="104" height="80" rx="4" fill="#0b0c10" stroke="${amber}" stroke-opacity="0.65"/>
        <path d="M 140 60 L 160 60" stroke="${copper}" stroke-width="2"/>
        <rect x="48" y="36" width="60" height="6" rx="2" fill="${amber}"/>
        <rect x="172" y="36" width="68" height="6" rx="2" fill="${ok}"/>
      `;
    } else {
      motif = `
        <circle cx="150" cy="60" r="38" fill="none" stroke="rgba(243,239,230,0.18)" stroke-dasharray="5 4"/>
        <circle cx="150" cy="60" r="22" fill="none" stroke="${copper}" stroke-width="1.5"/>
        <circle cx="150" cy="60" r="7" fill="${amber}"/>
      `;
    }

    return `
      <svg viewBox="0 0 300 120" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="300" height="120" fill="#0e1016"/>
        <g stroke="rgba(243,239,230,0.045)" stroke-width="1">
          <line x1="0" y1="40" x2="300" y2="40"/>
          <line x1="0" y1="80" x2="300" y2="80"/>
          <line x1="75" y1="0" x2="75" y2="120"/>
          <line x1="150" y1="0" x2="150" y2="120"/>
          <line x1="225" y1="0" x2="225" y2="120"/>
        </g>
        ${motif}
      </svg>`;
  }

  function buildTunnelCards() {
    visibleProjects = allProjects.filter(p => {
      if (tunnelFilter === 'all') return true;
      if (tunnelFilter === 'featured') return p.featured;
      return p.category === tunnelFilter;
    });

    tunnelWorld.innerHTML = '';
    tunnelStates = [];
    tunnelProgress = 0;

    visibleProjects.forEach((proj, idx) => {
      // Public repos are real clickable <a> links leading directly to GitHub; private repos are non-clickable <div>s!
      const el = document.createElement(proj.isPublic ? 'a' : 'div');
      el.className = `tunnel-card ${proj.isPublic ? 'is-public' : 'is-private'}${proj.featured ? ' is-featured' : ''}`;

      if (proj.isPublic && proj.html_url) {
        el.href = proj.html_url;
        el.target = '_blank';
        el.rel = 'noopener noreferrer';
        el.addEventListener('click', (e) => {
          if (tunnelDragMoved > 10) e.preventDefault();
        });
      } else {
        el.setAttribute('aria-disabled', 'true');
      }
      el.addEventListener('mouseenter', () => { tunnelHoveringCard = true; });
      el.addEventListener('mouseleave', () => { tunnelHoveringCard = false; });

      const numStr = String(idx + 1).padStart(2, '0');
      const leftBadge = proj.featured
        ? `<span class="t-badge featured">${numStr} // BEST PROJECT</span>`
        : `<span class="t-badge">${numStr}</span>`;
      const rightBadge = proj.isPublic
        ? `<span class="t-badge public">PUBLIC</span>`
        : `<span class="t-badge private">PRIVATE</span>`;

      el.innerHTML = `
        <div class="tunnel-card-art">
          ${buildProjectArtSVG(proj, idx)}
          <div class="tunnel-card-badges">
            ${leftBadge}
            ${rightBadge}
          </div>
        </div>
        <div class="tunnel-card-body">
          <div>
            <div class="tunnel-card-title">${escapeHtml(proj.title)}</div>
            <p class="tunnel-card-desc">${escapeHtml(proj.description)}</p>
          </div>
          <div class="tunnel-card-foot">
            <span class="t-lang">${escapeHtml(proj.language)}</span>
            ${proj.isPublic
              ? '<span class="t-open">Open GitHub ↗</span>'
              : '<span class="t-locked">Private Repo</span>'}
          </div>
        </div>
      `;

      tunnelWorld.appendChild(el);
      tunnelStates.push({
        el,
        proj,
        x: 0,
        y: 0,
        z: -1600,
        rotX: 0,
        rotY: 0,
        scale: 0.5,
        opacity: 0
      });
    });
  }

  let tw = 0;
  let th = 0;
  function resizeTunnelCanvas() {
    const rect = tunnelViewport.getBoundingClientRect();
    tw = Math.max(300, rect.width);
    th = Math.max(300, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    tunnelCanvas.width = Math.floor(tw * dpr);
    tunnelCanvas.height = Math.floor(th * dpr);
    tunnelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeTunnelCanvas);

  let tunnelRingPhase = 0;

  function drawTunnelBackdrop() {
    tunnelCtx.clearRect(0, 0, tw, th);
    const cx = tw * 0.5 + smoothSteerX * 56;
    const cy = th * 0.5 + smoothSteerY * 34;

    const ringCount = 16;
    const baseStep = (tunnelPaused || tunnelHoveringCard) ? 0 : 0.0045;
    tunnelRingPhase = (tunnelRingPhase + baseStep + Math.abs(tunnelVelocity) * 0.015) % 1;

    for (let i = 0; i < ringCount; i++) {
      const u = (i + tunnelRingPhase) / ringCount;
      const depth = Math.pow(u, 2.2);
      const rw = depth * tw * 1.18;
      const rh = depth * th * 1.18;
      const alpha = Math.sin(u * Math.PI) * 0.36;

      tunnelCtx.save();
      tunnelCtx.translate(cx, cy);
      tunnelCtx.strokeStyle = i % 3 === 0
        ? `rgba(232, 122, 53, ${(alpha * 1.35).toFixed(3)})`
        : `rgba(243, 239, 230, ${(alpha * 0.6).toFixed(3)})`;
      tunnelCtx.lineWidth = 0.8 + depth * 1.2;
      tunnelCtx.strokeRect(-rw / 2, -rh / 2, rw, rh);
      tunnelCtx.restore();
    }

    tunnelCtx.strokeStyle = 'rgba(232, 122, 53, 0.14)';
    tunnelCtx.lineWidth = 1;
    [[0, 0], [tw, 0], [0, th], [tw, th]].forEach(([x, y]) => {
      tunnelCtx.beginPath();
      tunnelCtx.moveTo(cx, cy);
      tunnelCtx.lineTo(x, y);
      tunnelCtx.stroke();
    });
  }

  function animateTunnel() {
    if (activeChapter === 'projects' && tunnelStates.length > 0) {
      if (!isTunnelDragging && !tunnelPaused && !tunnelHoveringCard && !prefersReducedMotion) {
        tunnelProgress += 0.0022;
      }
      tunnelProgress += tunnelVelocity;
      tunnelVelocity *= 0.88;

      smoothSteerX += (tunnelMouseX - smoothSteerX) * 0.07;
      smoothSteerY += (tunnelMouseY - smoothSteerY) * 0.07;

      drawTunnelBackdrop();

      const n = tunnelStates.length;
      const isNarrow = tw < 720;
      let frontIdx = 0;
      let maxZ = -99999;

      for (let i = 0; i < n; i++) {
        const st = tunnelStates[i];
        // Spread cards smoothly along Z depth; invert index so #01 CEE starts nearest viewer!
        const cycle = (((n - 1 - i) + tunnelProgress) % n + n) % n;
        const u = cycle / n; // 0 (far vanishing point) -> 1 (right in front of viewer)

        const tunnelDepth = 2250;
        const tz = -1920 + u * tunnelDepth;

        // Golden-angle tunnel cylinder distribution
        const wallAngle = i * 2.39996 + u * 0.45;
        const rx = (isNarrow ? tw * 0.28 : Math.min(370, tw * 0.31)) * (0.38 + u * 0.72);
        const ry = (isNarrow ? th * 0.24 : Math.min(185, th * 0.29)) * (0.38 + u * 0.72);

        const tx = Math.cos(wallAngle) * rx - smoothSteerX * (1 - u) * 110;
        const ty = Math.sin(wallAngle) * ry - smoothSteerY * (1 - u) * 75;
        const tRotY = -Math.cos(wallAngle) * 18;
        const tRotX = Math.sin(wallAngle) * 11;
        const tScale = 0.44 + u * 0.62;

        let tOpacity = 1;
        if (u < 0.14) tOpacity = u / 0.14;
        else if (u > 0.89) tOpacity = Math.max(0, (1 - u) / 0.11);

        const lerp = Math.abs(tz - st.z) > 1100 ? 1 : 0.13;
        st.x += (tx - st.x) * lerp;
        st.y += (ty - st.y) * lerp;
        st.z += (tz - st.z) * lerp;
        st.rotX += (tRotX - st.rotX) * lerp;
        st.rotY += (tRotY - st.rotY) * lerp;
        st.scale += (tScale - st.scale) * lerp;
        st.opacity += (tOpacity - st.opacity) * lerp;

        st.el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, ${st.z.toFixed(1)}px) rotateX(${st.rotX.toFixed(2)}deg) rotateY(${st.rotY.toFixed(2)}deg) scale(${st.scale.toFixed(3)})`;
        st.el.style.opacity = st.opacity.toFixed(3);
        st.el.style.zIndex = String(Math.round(st.z + 3000));
        st.el.style.pointerEvents = st.opacity > 0.35 && st.proj.isPublic ? 'auto' : 'none';

        if (st.z > maxZ && st.opacity > 0.45) {
          maxZ = st.z;
          frontIdx = i;
        }
      }

      const front = tunnelStates[frontIdx].proj;
      tunnelCounter.textContent = `${String(frontIdx + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
      focusNameEl.textContent = front.title;
      focusActionEl.textContent = front.isPublic
        ? 'Public repo — click frame to open GitHub ↗'
        : 'Featured private repo — non-clickable preview';
    }

    requestAnimationFrame(animateTunnel);
  }
  animateTunnel();

  // Tunnel interactions (wheel warp, drag warp, steering, filters, transport)
  tunnelViewport.addEventListener('wheel', (e) => {
    if (activeChapter !== 'projects') return;
    e.preventDefault();
    tunnelVelocity += e.deltaY * 0.0009;
  }, { passive: false });

  tunnelViewport.addEventListener('pointerdown', (e) => {
    isTunnelDragging = true;
    tunnelDragMoved = 0;
    lastTunnelX = e.clientX;
    lastTunnelY = e.clientY;
  });

  window.addEventListener('pointermove', (e) => {
    if (activeChapter !== 'projects') return;
    const rect = tunnelViewport.getBoundingClientRect();
    tunnelMouseX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    tunnelMouseY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;

    if (!isTunnelDragging) return;
    const dx = e.clientX - lastTunnelX;
    const dy = e.clientY - lastTunnelY;
    tunnelDragMoved += Math.abs(dx) + Math.abs(dy);
    lastTunnelX = e.clientX;
    lastTunnelY = e.clientY;
    tunnelVelocity += (dy - dx * 0.5) * 0.0022;
  }, { passive: true });

  window.addEventListener('pointerup', () => { isTunnelDragging = false; });

  document.querySelectorAll('#tunnel-filters .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      tunnelFilter = btn.dataset.filter;
      document.querySelectorAll('#tunnel-filters .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
      buildTunnelCards();
    });
  });

  const tunnelPauseBtn = document.getElementById('tunnel-pause');
  tunnelPauseBtn.addEventListener('click', () => {
    tunnelPaused = !tunnelPaused;
    tunnelPauseBtn.setAttribute('aria-pressed', String(tunnelPaused));
    tunnelPauseBtn.textContent = tunnelPaused ? 'Play' : 'Pause';
  });
  document.getElementById('tunnel-prev').addEventListener('click', () => { tunnelVelocity -= 0.24; });
  document.getElementById('tunnel-next').addEventListener('click', () => { tunnelVelocity += 0.24; });

  /* ------------------------------------------------------------------------
     5. CHAPTER 01 (ABOUT) — CODE FRAME TABS
     ------------------------------------------------------------------------ */
  const frameTabs = document.querySelectorAll('.frame-tab');
  const codePanes = document.querySelectorAll('.code-pane');
  frameTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const id = tab.dataset.pane;
      frameTabs.forEach(t => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      codePanes.forEach(p => p.classList.toggle('active', p.dataset.pane === id));
    });
  });

  /* ------------------------------------------------------------------------
     6. CHAPTER 03 (SKILLS) — PROOF-MAPPED DEVICON TECH MATRIX
     ------------------------------------------------------------------------ */
  const SKILLS_DATA = [
    {
      id: 'dotnet',
      name: '.NET & ASP.NET Core',
      cat: 'Backend APIs',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dotnetcore/dotnetcore-original.svg',
      desc: 'Building structured REST APIs, dependency injection, and clean layered server architecture.',
      match: (p) => p.category === 'dotnet'
    },
    {
      id: 'csharp',
      name: 'C#',
      cat: 'Language & Desktop',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/csharp/csharp-original.svg',
      desc: 'Strongly-typed OOP, LINQ, async/await services, WinForms apps, and backend management systems.',
      match: (p) => /c#/i.test(p.language) || p.category === 'dotnet'
    },
    {
      id: 'flutter',
      name: 'Flutter',
      cat: 'Cross-Platform UI',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/flutter/flutter-original.svg',
      desc: 'Shipping Android, iOS, and Flutter Web PWAs like CEE Prep Nepal, Adhyaan, and Newzen.',
      match: (p) => p.category === 'flutter'
    },
    {
      id: 'dart',
      name: 'Dart',
      cat: 'Reactive Client',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dart/dart-original.svg',
      desc: 'Null-safe typed models, async Futures/Streams, and clean widget state architecture.',
      match: (p) => /dart/i.test(p.language) || p.category === 'flutter'
    },
    {
      id: 'web',
      name: 'TypeScript & Web',
      cat: 'Frontend & Spatial',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg',
      desc: 'Interactive web interfaces, 3D CSS/Canvas motion systems, and TypeScript apps.',
      match: (p) => /(typescript|javascript|html|css|web)/i.test(p.language)
    },
    {
      id: 'cpp',
      name: 'C++ & Tooling',
      cat: 'Systems & Git',
      icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/cplusplus/cplusplus-original.svg',
      desc: 'Core computer science fundamentals, CLI utilities, Git branching, and VS Code workflows.',
      match: (p) => /c\+\+/i.test(p.language)
    }
  ];

  let activeSkillId = 'dotnet';
  const skillsMatrixEl = document.getElementById('skills-matrix');

  function renderSkillsMatrix() {
    skillsMatrixEl.innerHTML = '';
    SKILLS_DATA.forEach(skill => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-tile' + (skill.id === activeSkillId ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(skill.id === activeSkillId));
      btn.innerHTML = `
        <img src="${skill.icon}" alt="${skill.name}" width="28" height="28" loading="lazy" />
        <span>
          <span class="skill-tile-name">${skill.name}</span>
          <span class="skill-tile-cat">${skill.cat}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        activeSkillId = skill.id;
        renderSkillsMatrix();
        renderSkillProof(skill.id);
      });
      skillsMatrixEl.appendChild(btn);
    });
  }

  function renderSkillProof(skillId) {
    const skill = SKILLS_DATA.find(s => s.id === skillId) || SKILLS_DATA[0];
    document.getElementById('proof-kicker').textContent = `STACK // ${skill.cat.toUpperCase()}`;
    document.getElementById('proof-title').textContent = skill.name;
    document.getElementById('proof-desc').textContent = skill.desc;

    const listEl = document.getElementById('proof-repos-list');
    const matching = allProjects.filter(p => p.isPublic && skill.match(p)).slice(0, 5);
    listEl.innerHTML = matching.length
      ? matching.map(p => `
          <a href="${p.html_url}" target="_blank" rel="noopener noreferrer" class="proof-repo-item">
            <span>${escapeHtml(p.title)}</span>
            <span class="proof-repo-arrow">${escapeHtml(p.language)} ↗</span>
          </a>`).join('')
      : `<div class="proof-repo-item"><span>Browse full profile on GitHub</span><span class="proof-repo-arrow">↗</span></div>`;
  }

  renderSkillsMatrix();

  /* ------------------------------------------------------------------------
     7. CHAPTER 04 (ARCHITECTURE) — INTERACTIVE REQUEST SIMULATOR
     ------------------------------------------------------------------------ */
  const SIM_ROUTES = {
    cee: {
      label: 'GET /api/cee/predict',
      latency: '200 OK • 18ms',
      lane: 2,
      payload: {
        project: 'cee-prep-nepal',
        engine: 'HighYieldPredictionEngine',
        subject: 'Biology & Physics',
        confidence: 0.94,
        recommendedTopics: ['Human Physiology', 'Electrostatics', 'Organic Mechanisms']
      }
    },
    auth: {
      label: 'POST /api/auth/login',
      latency: '200 OK • 11ms',
      lane: 1,
      payload: {
        service: 'ASP.NET Core Identity + JWT',
        authenticated: true,
        tokenType: 'Bearer',
        expiresIn: '3600s',
        role: 'Engineer'
      }
    },
    books: {
      label: 'GET /api/author-books',
      latency: '200 OK • 14ms',
      lane: 3,
      payload: {
        repository: 'Bishal1991/AuthorBooksAPI',
        orm: 'Entity Framework Core',
        recordsReturned: 12,
        cached: false
      }
    }
  };

  function runArchitectureSim(routeKey) {
    const spec = SIM_ROUTES[routeKey] || SIM_ROUTES.cee;
    document.getElementById('sim-route-label').textContent = spec.label;
    document.getElementById('sim-latency').textContent = spec.latency;
    document.getElementById('sim-json').textContent = JSON.stringify(spec.payload, null, 2);

    [1, 2, 3].forEach(lane => {
      const isHit = lane === spec.lane;
      document.getElementById(`path-lane-${lane}`).classList.toggle('is-active', isHit);
      document.getElementById(`sim-pulse-lane${lane}`).setAttribute('opacity', isHit ? '1' : '0.18');
      document.querySelector(`#node-lane-${lane} rect`).classList.toggle('arch-node-active', isHit);
    });
  }

  document.querySelectorAll('#sim-controls .sim-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#sim-controls .sim-btn').forEach(b => b.classList.toggle('active', b === btn));
      runArchitectureSim(btn.dataset.route);
    });
  });
  runArchitectureSim('cee');

  /* ------------------------------------------------------------------------
     8. CHAPTER 06 (CONTACT) — COPY EMAIL & DISPATCH CLI
     ------------------------------------------------------------------------ */
  const copyEmailBtn = document.getElementById('copy-email-btn');
  async function copyEmail() {
    const email = copyEmailBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      showToast(`Copied ${email}`);
      return true;
    } catch {
      window.location.href = `mailto:${email}`;
      return false;
    }
  }
  copyEmailBtn.addEventListener('click', copyEmail);

  const dispatchLog = document.getElementById('dispatch-log');
  const dispatchForm = document.getElementById('dispatch-form');
  const dispatchInput = document.getElementById('dispatch-input');

  function logDispatch(text) {
    const line = document.createElement('div');
    line.textContent = text;
    dispatchLog.appendChild(line);
    dispatchLog.scrollTop = dispatchLog.scrollHeight;
  }

  dispatchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = dispatchInput.value.trim();
    dispatchInput.value = '';
    if (!raw) return;
    const cmd = raw.toLowerCase();
    logDispatch(`bishal@road:~$ ${raw}`);

    if (cmd === 'road' || cmd === 'back') {
      closeAllChapters();
      return;
    }
    if (cmd === 'copy email' || cmd === 'email') {
      await copyEmail();
      logDispatch('> Copied bk9506346@gmail.com to clipboard.');
      return;
    }
    if (cmd.startsWith('goto ')) {
      const target = cmd.replace('goto ', '').trim();
      if (ROAD_STOPS.some(s => s.id === target)) {
        openChapter(target);
        return;
      }
      logDispatch(`> Unknown stop. Try: ${ROAD_STOPS.map(s => s.id).join(', ')}`);
      return;
    }
    if (cmd === 'clear') {
      dispatchLog.innerHTML = '';
      return;
    }
    logDispatch('> Commands: goto projects | goto skills | goto about | copy email | road | clear');
  });

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  // Kick off live GitHub sync
  loadGitHubProjects();
})();
