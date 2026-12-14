(function () {
  const display = document.getElementById('pomoDisplay');
  const modeLabel = document.getElementById('pomoMode');
  const startBtn = document.getElementById('pomoStart');
  const resetBtn = document.getElementById('pomoReset');
  const minutesSel = document.getElementById('pomoMinutes');

  const BREAK = 5 * 60;

  let focusSeconds = 25 * 60;
  let phase = 'focus';
  let remain = focusSeconds;
  let timer = null;
  let running = false;

  function selectedMinutes() {
    const v = minutesSel ? parseInt(minutesSel.value, 10) : 25;
    return isNaN(v) ? 25 : v;
  }

  function fmt(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function render() {
    display.textContent = fmt(remain);
    modeLabel.textContent = phase === 'focus' ? `专注模式（${selectedMinutes()} 分钟）` : '休息模式（5 分钟）';
    document.title = running ? `${fmt(remain)} ${phase === 'focus' ? '🍅' : '☕'} 像素猫猫` : '像素猫猫桌宠';
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    running = false;
    startBtn.textContent = '▶ 开始';
  }

  function tick() {
    remain -= 1;
    if (remain <= 0) {
      stop();
      if (phase === 'focus') {
        const gain = window.Store ? window.Store.addPomodoroBonus(selectedMinutes()) : 0;
        if (gain > 0) {
          window.PetSay && window.PetSay(`专注完成！等级 +${gain}，休息一下吧喵～`, 4000);
          window.Toast && window.Toast(`🍅 番茄钟完成，等级 +${gain}！进入休息模式`);
        } else {
          window.PetSay && window.PetSay('专注完成！今日番茄钟加分已达上限啦～', 4000);
          window.Toast && window.Toast('🍅 番茄钟完成（今日加分已达上限 +0.3）');
        }
        phase = 'break';
        remain = BREAK;
      } else {
        window.PetSay && window.PetSay('休息结束，开始新的专注吧喵！', 4000);
        window.Toast && window.Toast('休息结束，回到专注模式');
        phase = 'focus';
        remain = focusSeconds;
      }
    }
    render();
  }

  startBtn.addEventListener('click', () => {
    if (running) {
      stop();
      render();
      return;
    }
    if (phase === 'focus' && remain === focusSeconds && minutesSel) {
      focusSeconds = selectedMinutes() * 60;
      remain = focusSeconds;
    }
    running = true;
    startBtn.textContent = '⏸ 暂停';
    timer = setInterval(tick, 1000);
    render();
  });

  resetBtn.addEventListener('click', () => {
    stop();
    phase = 'focus';
    focusSeconds = selectedMinutes() * 60;
    remain = focusSeconds;
    render();
  });

  if (minutesSel) {
    minutesSel.addEventListener('change', () => {
      if (!running && phase === 'focus') {
        focusSeconds = selectedMinutes() * 60;
        remain = focusSeconds;
        render();
      }
    });
  }

  render();
})();
