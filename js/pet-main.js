(function () {
  const bubble = document.getElementById('petBubble');
  let timer = null;

  window.PetSay = function (text, ms) {
    bubble.textContent = text;
    bubble.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => bubble.classList.remove('show'), ms || 2200);
  };

  document.getElementById('stage').addEventListener('dblclick', () => {
    window.petAPI && window.petAPI.openPanel();
  });

  const ch = ('BroadcastChannel' in window) ? new BroadcastChannel('pixel-pet-events') : null;
  if (ch) {
    ch.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'pet-alive') return;
      if (d.type === 'action' && window.PetPlayAction) window.PetPlayAction(d.name);
      if (d.type === 'rest' && window.PetSetRest) window.PetSetRest(d.on);
      if (d.type === 'say' && window.PetSay) window.PetSay(d.text, 3000);
      if (d.type === 'eye-reset' && window.EyeCareResetStart) window.EyeCareResetStart();
    };
    setInterval(() => {
      try { ch.postMessage({ type: 'pet-alive' }); } catch (e) {}
    }, 2000);
  }

  window.Store.tick();
  setInterval(() => window.Store.tick(), 60000);

  setInterval(() => {
    const s = window.Store.get();
    if (s.hunger < 25) window.PetSay('肚子咕咕叫了喵…双击我打开面板喂喂我', 3500);
    else if (s.clean < 25) window.PetSay('身上脏脏的喵…', 3000);
    else if (s.mood < 25) window.PetSay('好无聊喵，摸摸我嘛～', 3000);
    else if (s.energy < 20) window.PetSay('眼睛睁不开了喵…', 3000);
  }, 90000);

  setTimeout(() => window.PetSay('喵～我住进你的桌面啦！点我跳跃，双击打开面板', 4000), 800);
})();
