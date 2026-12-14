(function () {
  const STORAGE_KEY = 'pixel-pet-state-v2';
  const DECAY_PER_HOUR = { hunger: 8, clean: 6, mood: 7, energy: 5 };

  const DEFAULT_STATE = {
    name: '小橘',
    hunger: 80,
    clean: 80,
    mood: 80,
    energy: 80,
    love: 0,
    levelFloat: 1,
    health: { lastDate: '', answers: null },
    todoBonus: { date: '', count: 0, givenIds: [] },
    pomoBonus: { date: '', amount: 0 },
    todos: [],
    lastTick: Date.now()
  };

  const LOVE_GAIN = { feed: 1, bath: 1, play: 3, pet: 2 };
  const TODO_BONUS = 0.02;
  const TODO_BONUS_DAILY_MAX = 10;
  const POMO_DAILY_MAX = 0.3;

  function clamp(v) { return Math.max(0, Math.min(100, Math.round(v))); }

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign({}, DEFAULT_STATE, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, DEFAULT_STATE);
  }

  let state = load();
  const listeners = [];

  function persist() {
    state.lastTick = Date.now();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function applyDecay() {
    const now = Date.now();
    const hours = Math.max(0, (now - (state.lastTick || now)) / 3600000);
    state.hunger = clamp(state.hunger - DECAY_PER_HOUR.hunger * hours);
    state.clean = clamp(state.clean - DECAY_PER_HOUR.clean * hours);
    state.mood = clamp(state.mood - DECAY_PER_HOUR.mood * hours);
    state.energy = clamp(state.energy - DECAY_PER_HOUR.energy * hours);
  }

  function round3(v) { return Math.round(v * 1000) / 1000; }

  function levelDisplay() { return Math.floor(state.levelFloat); }
  function levelProgress() { return state.levelFloat - Math.floor(state.levelFloat); }

  function hasCheckedToday() { return state.health.lastDate === today(); }

  function applyHealth(ratio) {
    state.levelFloat = round3(state.levelFloat + ratio);
    persist();
    notify();
    return ratio;
  }

  function setHealthAnswers(answers) {
    state.health = { lastDate: today(), answers: answers };
    persist();
    notify();
  }

  function addPomodoroBonus(minutes) {
    const t = today();
    if (state.pomoBonus.date !== t) state.pomoBonus = { date: t, amount: 0 };
    const bonus = minutes < 15 ? 0.05 : minutes <= 30 ? 0.1 : 0.15;
    const room = round3(POMO_DAILY_MAX - state.pomoBonus.amount);
    if (room <= 0) return 0;
    const gain = Math.min(bonus, room);
    state.pomoBonus.amount = round3(state.pomoBonus.amount + gain);
    state.levelFloat = round3(state.levelFloat + gain);
    persist();
    notify();
    return gain;
  }

  function todoBonusLeft() {
    const used = state.todoBonus.date === today() ? state.todoBonus.count : 0;
    return Math.max(0, TODO_BONUS_DAILY_MAX - used);
  }

  function addTodoBonus(id) {
    const t = today();
    if (state.todoBonus.date !== t) state.todoBonus = { date: t, count: 0, givenIds: [] };
    if (state.todoBonus.givenIds.indexOf(id) !== -1) return 0;
    if (state.todoBonus.count >= TODO_BONUS_DAILY_MAX) return 0;
    state.todoBonus.givenIds.push(id);
    state.todoBonus.count += 1;
    state.levelFloat = round3(state.levelFloat + TODO_BONUS);
    persist();
    notify();
    return TODO_BONUS;
  }

  const ACTIONS = {
    feed: { delta: { hunger: +25, energy: +5, mood: +3 }, love: 1, say: ['谢谢投喂！小鱼干真好吃喵～', '嗯呜～肚子饱饱的！'] },
    bath: { delta: { clean: +30, mood: -3 }, love: 1, say: ['洗得干干净净，香喷喷喵～', '水花溅起来啦，好舒服～'] },
    play: { delta: { mood: +22, energy: -10, hunger: -5 }, love: 3, say: ['再来一次再来一次！', '接住小球啦，我好厉害喵！'] },
    pet: { delta: { mood: +8 }, love: 2, say: ['（咕噜咕噜）好喜欢摸摸～', '蹭蹭你的手心喵～'] }
  };

  function moodLabel() {
    const avg = (state.hunger + state.clean + state.mood + state.energy) / 4;
    if (avg >= 75) return '元气满满';
    if (avg >= 50) return '还算不错';
    if (avg >= 25) return '有点蔫蔫';
    return '急需照顾！';
  }

  function notify() {
    const snapshot = JSON.parse(JSON.stringify(state));
    listeners.forEach((fn) => { try { fn(snapshot); } catch (e) {} });
  }

  const ACTIONS_MAP = ACTIONS;

  window.Store = {
    get: () => JSON.parse(JSON.stringify(state)),
    on(fn) { listeners.push(fn); },
    tick() { applyDecay(); persist(); notify(); },
    act(type) {
      const a = ACTIONS_MAP[type];
      if (!a) return null;
      if (type === 'feed' && state.hunger >= 98) {
        window.PetSay && window.PetSay('吃不下啦，肚子圆滚滚的喵…', 2500);
        return null;
      }
      if (type === 'play' && state.energy <= 5) {
        window.PetSay && window.PetSay('太累了…让我睡一会儿喵…', 2500);
        return null;
      }
      Object.keys(a.delta).forEach((k) => { state[k] = clamp(state[k] + a.delta[k]); });
      state.love = clamp(state.love + a.love);
      persist();
      notify();
      return a.say[Math.floor(Math.random() * a.say.length)];
    },
    levelDisplay,
    levelProgress,
    hasCheckedToday,
    applyHealth,
    setHealthAnswers,
    addPomodoroBonus,
    addTodoBonus,
    todoBonusLeft,
    addLove(n) { state.love = clamp(state.love + n); persist(); notify(); },
    addTodo(text) {
      const t = String(text || '').trim();
      if (!t) return false;
      state.todos.push({ id: Date.now() + Math.random(), text: t.slice(0, 100), done: false, bonusGiven: false });
      persist();
      notify();
      return true;
    },
    toggleTodo(id) {
      const t = state.todos.find((x) => x.id === id);
      if (!t) return null;
      t.done = !t.done;
      let gain = 0;
      if (t.done && !t.bonusGiven) {
        gain = addTodoBonus(id);
        if (gain > 0) t.bonusGiven = true;
      }
      persist();
      notify();
      return { done: t.done, gain };
    },
    removeTodo(id) {
      state.todos = state.todos.filter((x) => x.id !== id);
      persist();
      notify();
    },
    moodLabel,
    save() { persist(); notify(); }
  };

  applyDecay();
  persist();
})();
