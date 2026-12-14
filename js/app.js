(function () {
  const isDesktopApp = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  const downloadBtn = document.getElementById('downloadBtn');
  if (isDesktopApp && downloadBtn) downloadBtn.style.display = 'none';

  const toastEl = document.getElementById('toast');
  const bubble = document.getElementById('petBubble');
  let toastTimer = null;
  let bubbleTimer = null;

  window.Toast = function (text, ms) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms || 2200);
  };

  window.PetSay = function (text, ms) {
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms || 2200);
  };

  const els = {
    hunger: [document.getElementById('barHunger'), document.getElementById('valHunger')],
    clean: [document.getElementById('barClean'), document.getElementById('valClean')],
    mood: [document.getElementById('barMood'), document.getElementById('valMood')],
    energy: [document.getElementById('barEnergy'), document.getElementById('valEnergy')],
    love: [document.getElementById('barLove'), document.getElementById('valLove')]
  };
  const nameEl = document.getElementById('petNameLabel');
  const barExp = document.getElementById('barExp');
  const valExp = document.getElementById('valExp');
  const todoList = document.getElementById('todoList');
  const todoForm = document.getElementById('todoForm');
  const todoInput = document.getElementById('todoInput');
  const musicToggle = document.getElementById('eyeMusicToggle');

  if (musicToggle) {
    try {
      musicToggle.checked = localStorage.getItem('eye-music-on') !== 'off';
    } catch (e) {
      musicToggle.checked = true;
    }
    musicToggle.addEventListener('change', () => {
      try {
        localStorage.setItem('eye-music-on', musicToggle.checked ? 'on' : 'off');
      } catch (e) {}
      window.Toast && window.Toast(musicToggle.checked ? '🎵 护眼音乐已开启' : '🔇 护眼音乐已关闭');
    });
  }

  const eyeH = document.getElementById('eyeH');
  const eyeM = document.getElementById('eyeM');
  const eyeS = document.getElementById('eyeS');
  const eyeSaveBtn = document.getElementById('eyeSaveBtn');

  function readEyeDuration() {
    try {
      const v = parseInt(localStorage.getItem('eye-duration-ms'), 10);
      if (!isNaN(v) && v >= 10000) return v;
    } catch (e) {}
    return 40 * 60 * 1000;
  }

  if (eyeH && eyeM && eyeS) {
    const total = readEyeDuration();
    const totalSec = Math.round(total / 1000);
    eyeH.value = Math.floor(totalSec / 3600);
    eyeM.value = Math.floor((totalSec % 3600) / 60);
    eyeS.value = totalSec % 60;
  }

  function applyEyeInputs() {
    const h = Math.max(0, Math.min(23, parseInt(eyeH.value, 10) || 0));
    const m = Math.max(0, Math.min(59, parseInt(eyeM.value, 10) || 0));
    const s = Math.max(0, Math.min(59, parseInt(eyeS.value, 10) || 0));
    const ms = (h * 3600 + m * 60 + s) * 1000;
    if (ms < 10000) {
      window.Toast && window.Toast('⚠ 护眼提醒时长至少 10 秒');
      return null;
    }
    try {
      localStorage.setItem('eye-duration-ms', String(ms));
    } catch (e) {}
    window.EyeCareResetStart && window.EyeCareResetStart();
    if ('BroadcastChannel' in window) {
      const c = new BroadcastChannel('pixel-pet-events');
      try { c.postMessage({ type: 'eye-reset' }); } catch (e) {}
      c.close();
    }
    return ms;
  }

  if (eyeSaveBtn) {
    eyeSaveBtn.addEventListener('click', () => {
      const ms = applyEyeInputs();
      if (ms !== null) {
        const h = Math.max(0, Math.min(23, parseInt(eyeH.value, 10) || 0));
        const m = Math.max(0, Math.min(59, parseInt(eyeM.value, 10) || 0));
        const s = Math.max(0, Math.min(59, parseInt(eyeS.value, 10) || 0));
        window.Toast && window.Toast(`⏲ 护眼提醒时长已设为 ${h}时${m}分${s}秒，计时重新开始`);
      }
    });
  }

  function render(s) {
    Object.keys(els).forEach((k) => {
      const v = Math.round(s[k]);
      els[k][0].style.width = v + '%';
      els[k][1].textContent = v;
    });
    const lv = window.Store.levelDisplay();
    const prog = Math.round(window.Store.levelProgress() * 100);
    nameEl.textContent = `${s.name} · Lv.${lv} · ${window.Store.moodLabel()}`;
    barExp.style.width = prog + '%';
    valExp.textContent = prog + '%';

    todoList.textContent = '';
    s.todos.forEach((t) => {
      const li = document.createElement('li');
      if (t.done) li.classList.add('done');
      const check = document.createElement('button');
      check.className = 'mini';
      check.textContent = t.done ? '↩' : '✓';
      check.addEventListener('click', () => {
        const r = window.Store.toggleTodo(t.id);
        if (r && r.done && r.gain > 0) window.Toast(`待办完成，等级 +${r.gain}`);
        else if (r && r.done) window.Toast('待办完成（今日待办加分已达上限或已加过分）');
      });
      const span = document.createElement('span');
      span.textContent = t.text;
      const del = document.createElement('button');
      del.className = 'mini del';
      del.textContent = '✕';
      del.addEventListener('click', () => window.Store.removeTodo(t.id));
      li.append(check, span, del);
      todoList.appendChild(li);
    });
  }

  document.querySelectorAll('.actions .btn[data-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const say = window.Store.act(btn.dataset.act);
      if (say) {
        window.PetSay(say, 2500);
        window.PetJump && window.PetJump();
      }
    });
  });

  todoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = todoInput.value.trim();
    if (t && window.Store.addTodo(t)) {
      todoInput.value = '';
      window.Toast('待办已添加');
    }
  });

  window.Store.on(render);
  render(window.Store.get());

  window.Store.tick();
  setInterval(() => window.Store.tick(), 60 * 1000);

  window.ChatInit && window.ChatInit();

  setTimeout(() => window.PetSay('欢迎回来！记得做每日健康打卡喵～', 3500), 600);
})();
