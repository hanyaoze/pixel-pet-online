(function () {
  const STORE_MUSIC = 'eye-music-on';
  const STORE_DURATION = 'eye-duration-ms';
  const DEFAULT_DURATION = 40 * 60 * 1000;
  const MIN_DURATION = 10000;
  let start = Date.now();
  let resting = false;
  let stageAnnounced = 0;
  let audioCtx = null;
  let musicTimer = null;
  let waitingUnlock = false;
  let petAlive = false;

  const isPetPage = window.location.pathname.indexOf('pet.html') !== -1;
  const ch = ('BroadcastChannel' in window) ? new BroadcastChannel('pixel-pet-events') : null;

  if (ch) {
    ch.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'pet-alive') petAlive = true;
    };
  }

  function musicEnabled() {
    try { return localStorage.getItem(STORE_MUSIC) !== 'off'; } catch (e) { return true; }
  }

  function totalMs() {
    try {
      const v = parseInt(localStorage.getItem(STORE_DURATION), 10);
      if (!isNaN(v) && v >= MIN_DURATION) return v;
    } catch (e) {}
    return DEFAULT_DURATION;
  }

  function setTotalMs(ms) {
    const v = Math.max(MIN_DURATION, parseInt(ms, 10) || DEFAULT_DURATION);
    try { localStorage.setItem(STORE_DURATION, String(v)); } catch (e) {}
    return v;
  }

  function fmtDuration(ms) {
    const total = Math.round(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const parts = [];
    if (h) parts.push(h + '小时');
    if (m) parts.push(m + '分');
    if (s || parts.length === 0) parts.push(s + '秒');
    return parts.join('');
  }

  function getStage(elapsedMs) {
    const total = totalMs();
    if (total <= 0) return 0;
    const ratio = elapsedMs / total;
    if (ratio >= 0.75) return 3;
    if (ratio >= 0.5) return 2;
    if (ratio >= 0.25) return 1;
    return 0;
  }

  const STAGE_WORDS = [
    '精神满满',
    '看了好一会儿屏幕了，眼睛有点累…',
    '眼睛好酸啊…眨眨眼休息一下嘛',
    '眼睛要罢工啦！快让我休息！'
  ];

  function broadcast(msg) {
    if (ch) {
      try { ch.postMessage(msg); } catch (err) {}
    }
  }

  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  const SCALE_FREQ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

  function playArp() {
    if (!musicEnabled()) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    const base = Math.floor(Math.random() * 4);
    const seq = [0, 2, 4, 3].map((i) => SCALE_FREQ[(base + i) % SCALE_FREQ.length]);
    seq.forEach((f, i) => {
      const t0 = ctx.currentTime + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    });
  }

  function startMusic() {
    if (musicTimer) return;
    if (!musicEnabled()) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      waitUnlock();
      return;
    }
    musicTimer = setInterval(playArp, 1400);
    playArp();
  }

  function waitUnlock() {
    if (waitingUnlock) return;
    waitingUnlock = true;
    const unlock = () => {
      document.removeEventListener('pointerdown', unlock);
      waitingUnlock = false;
      if (resting && musicEnabled()) startMusic();
    };
    document.addEventListener('pointerdown', unlock);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function showRestBtn() {
    if (document.getElementById('restBtn')) return;
    const stage = document.getElementById('stage');
    if (!stage) return;
    const btn = document.createElement('button');
    btn.id = 'restBtn';
    btn.textContent = '😴 我休息好了';
    btn.className = 'btn rest-btn';
    btn.addEventListener('click', confirmRest);
    stage.appendChild(btn);
  }

  function hideRestBtn() {
    const b = document.getElementById('restBtn');
    if (b) b.remove();
  }

  function enterRest() {
    resting = true;
    const dur = fmtDuration(totalMs());
    window.PetSetRest && window.PetSetRest(true);
    window.PetSay && window.PetSay(`连续用眼 ${dur}啦！休息一下眼睛吧～`, 6000);
    broadcast({ type: 'say', text: `连续用眼 ${dur}啦！休息一下眼睛吧～` });
    broadcast({ type: 'rest', on: true });
    showRestBtn();
    startMusic();
  }

  function confirmRest() {
    resting = false;
    start = Date.now();
    stageAnnounced = 0;
    stopMusic();
    hideRestBtn();
    window.PetSetRest && window.PetSetRest(false);
    window.PetSay && window.PetSay('精神满满！继续加油～', 2500);
    broadcast({ type: 'rest', on: false });
  }

  function resetStart() {
    start = Date.now();
    stageAnnounced = 0;
  }

  function initEyeCare() {
    setInterval(() => {
      const elapsed = Date.now() - start;
      if (resting) return;
      const total = totalMs();
      if (elapsed >= total) {
        enterRest();
        return;
      }
      const stage = getStage(elapsed);
      window.PetSetEyeStage && window.PetSetEyeStage(stage);
      if (stage > stageAnnounced) {
        stageAnnounced = stage;
        window.PetSay && window.PetSay(STAGE_WORDS[stage], 3000);
        broadcast({ type: 'say', text: STAGE_WORDS[stage] });
      }
    }, 1000);
  }

  if (isPetPage) {
    initEyeCare();
  } else {
    setTimeout(() => {
      if (!petAlive) initEyeCare();
    }, 2600);
  }

  window.EyeCareResetStart = resetStart;

  window.EyeCareDebug = {
    getStage,
    totalMs,
    elapsedMs: () => Date.now() - start,
    enterRest,
    confirmRest,
    resetStart,
    isResting: () => resting,
    _jump: (ms) => { start = Date.now() - ms; }
  };
})();
