(function () {
  const QUESTIONS = [
    { key: 'steps', text: '今天走够 6000 步了吗？' },
    { key: 'exercise', text: '今天运动满 30 分钟了吗？' },
    { key: 'sleep', text: '昨晚睡够 7 小时了吗？' },
    { key: 'water', text: '今天喝够 1500ml 水了吗？' }
  ];

  let idx = -1;
  let answers = null;

  function broadcast(msg) {
    if ('BroadcastChannel' in window) {
      const c = new BroadcastChannel('pixel-pet-events');
      try { c.postMessage(msg); } catch (e) {}
      c.close();
    }
  }

  function petAction(name) {
    window.PetPlayAction && window.PetPlayAction(name);
    broadcast({ type: 'action', name });
  }

  function petSay(text) {
    window.PetSay && window.PetSay(text, 4000);
    broadcast({ type: 'say', text });
  }

  function qaContainer() {
    let box = document.getElementById('healthQA');
    if (!box) {
      box = document.createElement('div');
      box.id = 'healthQA';
      const stage = document.getElementById('stage');
      if (stage) stage.appendChild(box);
    }
    return box;
  }

  function startCheck() {
    if (idx >= 0) return;
    if (window.Store.hasCheckedToday()) {
      petSay('今天已经打过卡啦，明天再来喵～');
      renderStatus();
      return;
    }
    idx = 0;
    answers = {};
    askCurrent();
  }

  function askCurrent() {
    const q = QUESTIONS[idx];
    petSay(q.text);
    const box = qaContainer();
    box.innerHTML = '';
    const label = document.createElement('div');
    label.className = 'qa-q';
    label.textContent = (idx + 1) + '/4 · ' + q.text;
    const yes = document.createElement('button');
    yes.className = 'btn qa-btn';
    yes.textContent = '达标啦 😄';
    yes.addEventListener('click', () => answer(true));
    const no = document.createElement('button');
    no.className = 'btn btn-ghost qa-btn';
    no.textContent = '没达标 😢';
    no.addEventListener('click', () => answer(false));
    box.append(label, yes, no);
  }

  function answer(yes) {
    answers[QUESTIONS[idx].key] = yes;
    idx += 1;
    if (idx < QUESTIONS.length) {
      askCurrent();
      return;
    }
    finish();
  }

  function finish() {
    const yesCount = QUESTIONS.filter((q) => answers[q.key]).length;
    const ratio = yesCount / QUESTIONS.length;
    window.Store.setHealthAnswers(answers);
    window.Store.applyHealth(ratio);
    const box = qaContainer();
    if (box) box.innerHTML = '';
    idx = -1;
    const snapshot = answers;
    answers = null;
    if (ratio >= 0.5) {
      petAction('happy');
      petSay(`太棒啦！${yesCount}/4 项达标，等级 +${ratio}！继续保持喵！`);
    } else {
      petAction('sad');
      petSay(`只达标 ${yesCount}/4…等级只 +${ratio}。明天要加油喵！`);
    }
    renderStatus();
    return { yesCount, ratio, snapshot };
  }

  function renderStatus() {
    const el = document.getElementById('healthStatus');
    if (!el) return;
    if (window.Store.hasCheckedToday()) {
      const a = (window.Store.get().health.answers) || {};
      const yes = QUESTIONS.filter((q) => a[q.key]).length;
      el.textContent = `今日已打卡（${yes}/4 达标，等级 +${yes / 4}）`;
      const btn = document.getElementById('healthStartBtn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = '今日已完成';
      }
    } else {
      el.textContent = '今日还未打卡，快来告诉猫猫你的健康情况吧！';
      const btn = document.getElementById('healthStartBtn');
      if (btn) {
        btn.disabled = false;
        btn.textContent = '开始打卡';
      }
    }
  }

  const startBtn = document.getElementById('healthStartBtn');
  if (startBtn) startBtn.addEventListener('click', startCheck);
  renderStatus();

  window.HealthDebug = { QUESTIONS, startCheck, _finish: finish, renderStatus };
})();
