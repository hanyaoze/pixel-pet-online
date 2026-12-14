(function () {
  const PALETTE = {
    o: '#5a3a1e',
    b: '#f2a65a',
    l: '#ffe3c2',
    p: '#ff8fa3',
    e: '#2b2b2b',
    w: '#ffffff',
    '-': '#5a3a1e',
    t: '#d98c3f'
  };

  const EYE_OPEN = 'obbewbbbbbwebbo.';
  const EYE_TIRED1 = 'obbe-bbbbbbe-bo.';
  const EYE_TIRED2 = 'obb--bbbbb--bo..';
  const EYE_CLOSED = 'obb--bbbbb--bo..';

  const R = {
    r0a: '..oo........oo..',
    r1a: '.obbo......obbo.',
    r2a: '.obpbo....obpbo.',
    r3a: '.obbboooooobbbo.',
    r4a: '.obbbbbbbbbbbo..',
    r5a: 'obblbbbbbbblbo..',
    r7a: 'obbbbbppbbbbbo..',
    r8a: 'obblbllllbllbo..',
    r12a: '..obbllbo.......',
    r13a: '..obbbbbbo......',
    r14a: '..obboobbo......',
    r15a: '...oo..oo.......',
    r9tA: '.obblllllllbo..t',
    r10tA: '.obbbllllbo..tt.',
    r11tA: '..obbbbbbo..t...',
    r9tB: '.obblllllllbo...',
    r10tB: '.obbbllllbo.....',
    r11tB: '..obbbbbbo.tt...',
    r12tB: '..obbllbo..tt...',
    r13tB: '..obbbbbbo.t....',
    r0sad: '................',
    r1sad: '.oobo......oboo.',
    r7wA: 'obbbbbppbbbbo.o.',
    r8wA: 'obblbllllbbo.o..',
    r7wB: 'obbbbbppbbbbo..o',
    r8wB: 'obblbllllbbo....'
  };

  const SLEEP = [
    '................',
    '................',
    '................',
    '..oo........oo..',
    '.obpbo....obpbo.',
    '.obbboooooobbbo.',
    '.obbbbbbbbbbbo..',
    '.obb---------bo.',
    '.obbbbbbbbbbbo..',
    '.obblllllllbbo..',
    '.obblllllllbbo..',
    '.obblllllllbbo..',
    '.obblllllllbbo..',
    '.obbbbbbbbbbbo..',
    '..obbo..obbo....',
    '..oo....oo......'
  ];

  function validate(rows, label) {
    rows.forEach((r, i) => {
      if (r.length !== 16) throw new Error(label + ' row ' + i + ' width ' + r.length);
    });
  }

  function buildRows(opts) {
    const eye = opts.eye || 'open';
    const tail = opts.tail || 'A';
    const sad = !!opts.sad;
    const eyeRow = eye === 't1' ? EYE_TIRED1 : eye === 't2' ? EYE_TIRED2 : eye === 'closed' ? EYE_CLOSED : EYE_OPEN;
    const rows = [
      sad ? R.r0sad : R.r0a,
      sad ? R.r1sad : R.r1a,
      R.r2a,
      R.r3a,
      R.r4a,
      R.r5a,
      eyeRow,
      R.r7a,
      R.r8a,
      tail === 'A' ? R.r9tA : R.r9tB,
      tail === 'A' ? R.r10tA : R.r10tB,
      tail === 'A' ? R.r11tA : R.r11tB,
      tail === 'A' ? R.r12a : R.r12tB,
      tail === 'A' ? R.r13a : R.r13tB,
      R.r14a,
      R.r15a
    ];
    validate(rows, 'build');
    return rows;
  }

  function makeWash(high) {
    const rows = buildRows({ tail: 'A', eye: 'closed' });
    rows[7] = high ? R.r7wB : R.r7wA;
    rows[8] = high ? R.r8wB : R.r8wA;
    validate(rows, 'wash');
    return rows;
  }

  validate(SLEEP, 'sleep');

  const canvas = document.getElementById('petCanvas');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('stage');
  const SCALE = 10;

  const petState = {
    eyeStage: 0,
    resting: false,
    action: null,
    blinkUntil: 0,
    nextBlink: Date.now() + 2500 + Math.random() * 3000,
    nextIdle: Date.now() + 6000 + Math.random() * 6000,
    nextIdleAction: null,
    jumpT: -1,
    tailFrame: 0,
    tailLastSwap: 0,
    dragging: false,
    x: 50,
    dir: 1,
    walkUntil: 0,
    nextWalk: Date.now() + 4000 + Math.random() * 6000,
    particles: []
  };

  const IDLE_ACTIONS = ['wash', 'stretch', 'roll'];

  function setAction(type, dur) {
    petState.action = { type, start: Date.now(), dur };
  }

  function currentRows(now) {
    if (petState.resting) return SLEEP;
    if (petState.action && petState.action.type === 'sleep') return SLEEP;
    const a = petState.action;
    if (a) {
      const t = now - a.start;
      if (a.type === 'wash') {
        return (Math.floor(t / 500) % 2 === 0) ? makeWash(false) : makeWash(true);
      }
      if (a.type === 'sad') {
        return buildRows({ tail: 'B', eye: 'closed', sad: true });
      }
      if (a.type === 'happy') {
        return buildRows({ tail: 'A', eye: 'open' });
      }
    }
    let eye = 'open';
    if (petState.eyeStage === 1) eye = 't1';
    else if (petState.eyeStage === 2) eye = 't2';
    else if (petState.eyeStage === 3) eye = 'closed';
    if (petState.eyeStage === 0 && now < petState.blinkUntil) eye = 'closed';
    const tail = (Math.floor(now / 600) % 2 === 0) ? 'A' : 'B';
    return buildRows({ tail, eye });
  }

  function drawFrame(rows, opt) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ox = opt.ox || 0;
    const sx = opt.sx || 1;
    const sy = opt.sy || 1;
    const rot = opt.rot || 0;
    const dy = opt.dy || 0;
    ctx.save();
    ctx.translate(canvas.width / 2 + ox, canvas.height / 2);
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    const half = 80;
    ctx.translate(-half, -half);
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < 16; c++) {
        const ch = line[c];
        if (ch === '.') continue;
        ctx.fillStyle = PALETTE[ch] || '#ff00ff';
        ctx.fillRect(c * SCALE, r * SCALE + dy, SCALE, SCALE);
      }
    }
    ctx.restore();
    (opt.particles || []).forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.s, p.s);
    });
  }

  function stageTransform(now) {
    const a = petState.action;
    if (!a) return {};
    const t = (now - a.start) / a.dur;
    if (a.type === 'stretch') {
      const k = Math.sin(t * Math.PI * 3);
      return { sy: 1 + 0.18 * k, sx: 1 - 0.06 * k };
    }
    if (a.type === 'roll') {
      return { rot: t * Math.PI * 2, sx: 0.72, sy: 0.72 };
    }
    if (a.type === 'happy') {
      const jump = Math.abs(Math.sin(t * Math.PI * 6)) * 22;
      return { dy: -jump };
    }
    if (a.type === 'sad') {
      return { dy: 5 };
    }
    return {};
  }

  function spawnParticles(now) {
    if (now - (petState.lastParticle || 0) < 220) return;
    petState.lastParticle = now;
    petState.particles.push({
      x: 30 + Math.random() * 100,
      y: 20 + Math.random() * 30,
      s: 6 + Math.random() * 6,
      color: ['#ff8fa3', '#ffe45e', '#5dd9c1'][Math.floor(Math.random() * 3)],
      born: now
    });
  }

  function frame() {
    const now = Date.now();
    const a = petState.action;

    if (a && now - a.start > a.dur) {
      if (a.type === 'sleep' && !petState.resting) petState.action = null;
      else if (a.type !== 'sleep') petState.action = null;
    }
    petState.particles = petState.particles.filter((p) => now - p.born < 900);

    let opt = {};
    if (petState.action && petState.action.type === 'happy') spawnParticles(now);

    if (!petState.resting && !petState.action) {
      if (now > petState.nextBlink && petState.eyeStage === 0) {
        petState.blinkUntil = now + 120;
        petState.nextBlink = now + 2500 + Math.random() * 3500;
      }
      if (now > petState.nextIdle) {
        const act = IDLE_ACTIONS[Math.floor(Math.random() * IDLE_ACTIONS.length)];
        setAction(act, act === 'roll' ? 1200 : act === 'stretch' ? 2000 : 3000);
        petState.nextIdle = now + 8000 + Math.random() * 9000;
      }
      if (now > petState.nextWalk) {
        petState.walkUntil = now + 1500 + Math.random() * 2000;
        petState.dir = Math.random() < 0.5 ? -1 : 1;
        petState.nextWalk = now + 9000 + Math.random() * 9000;
      }
      if (now < petState.walkUntil) {
        if (petState.x + petState.dir * 0.8 < 5 || petState.x + petState.dir * 0.8 > 90) petState.dir *= -1;
        petState.x += petState.dir * 0.8;
      }
    }

    const rows = currentRows(now);
    const t = stageTransform(now);
    opt = Object.assign({}, t);

    if (!petState.resting && !petState.action) {
      if (now > petState.nextBlink && petState.eyeStage === 0) {
        petState.blinkUntil = now + 120;
        petState.nextBlink = now + 2500 + Math.random() * 3500;
      }
      if (now > petState.nextIdle) {
        const act = IDLE_ACTIONS[Math.floor(Math.random() * IDLE_ACTIONS.length)];
        setAction(act, act === 'roll' ? 1200 : act === 'stretch' ? 2000 : 3000);
        petState.nextIdle = now + 8000 + Math.random() * 9000;
      }
      if (now > petState.nextWalk) {
        petState.walkUntil = now + 1500 + Math.random() * 2000;
        petState.dir = Math.random() < 0.5 ? -1 : 1;
        petState.nextWalk = now + 9000 + Math.random() * 9000;
      }
      if (now < petState.walkUntil) {
        if (petState.x + petState.dir * 0.8 < 5 || petState.x + petState.dir * 0.8 > 95) petState.dir *= -1;
        petState.x += petState.dir * 0.8;
      }
    }

    let jumpY = 0;
    if (petState.jumpT >= 0) {
      const jt = (now - petState.jumpT) / 600;
      if (jt >= 1) petState.jumpT = -1;
      else jumpY = -Math.round(Math.sin(jt * Math.PI) * 24);
    }
    opt.dy = (opt.dy || 0) + jumpY;

    const px = Math.round((petState.x - 50) / 100 * Math.max(0, stage.clientWidth - 180));
    drawFrame(rows, Object.assign({}, opt, { ox: px }));

    requestAnimationFrame(frame);
  }

  function jump() {
    if (petState.jumpT < 0 && !petState.resting) petState.jumpT = Date.now();
  }

  let dragOffset = { x: 0, y: 0 };
  let moved = false;
  let pointerDown = false;

  function stagePos(e) {
    const rect = stage.getBoundingClientRect();
    const cx = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const cy = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    return { x: cx, y: cy };
  }

  function onDown(e) {
    pointerDown = true;
    moved = false;
    const p = stagePos(e);
    dragOffset.x = p.x;
    dragOffset.y = p.y;
  }

  function onMove(e) {
    if (!pointerDown) return;
    const p = stagePos(e);
    if (window.petAPI) {
      const wdx = p.x - dragOffset.x;
      const wdy = p.y - dragOffset.y;
      if (wdx || wdy) {
        window.petAPI.moveWindow(wdx, wdy);
        moved = true;
        dragOffset.x = p.x;
        dragOffset.y = p.y;
      }
      e.preventDefault();
      return;
    }
    const d = Math.abs(p.x - dragOffset.x) + Math.abs(p.y - dragOffset.y);
    if (d > 8) {
      moved = true;
      petState.x = Math.max(0, Math.min(100, p.x / Math.max(1, stage.clientWidth) * 160));
      dragOffset.x = p.x;
      dragOffset.y = p.y;
    }
    e.preventDefault();
  }

  function onUp() {
    if (!pointerDown) return;
    pointerDown = false;
    if (!moved) {
      jump();
      window.PetSay && window.PetSay(['喵呜？', '（跳跃）', '哇！', '嘿嘿～'][Math.floor(Math.random() * 4)], 1500);
      if (window.Store) window.Store.addLove(1);
    }
  }

  stage.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  stage.addEventListener('touchstart', onDown, { passive: true });
  stage.addEventListener('touchmove', onMove, { passive: false });
  stage.addEventListener('touchend', onUp);

  window.PetSetEyeStage = function (n) {
    petState.eyeStage = Math.max(0, Math.min(3, n | 0));
  };

  window.PetPlayAction = function (name) {
    const map = {
      happy: 2200,
      sad: 2500,
      sleep: 4000,
      wash: 3000,
      stretch: 2000,
      roll: 1200
    };
    if (map[name]) setAction(name, map[name]);
  };

  window.PetSetRest = function (on) {
    petState.resting = !!on;
    if (on) setAction('sleep', 999999999);
    else petState.action = null;
  };

  window.PetJump = jump;
  window.PetCatMatrix = () => buildRows({ tail: 'A', eye: 'open' });

  requestAnimationFrame(frame);
})();
