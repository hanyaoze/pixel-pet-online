(function () {
  const log = document.getElementById('chatLog');
  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');
  const settingsBtn = document.getElementById('chatSettingsBtn');

  const AI_KEY = 'pixel-pet-ai-config';
  let aiConfig = { apiUrl: '', apiKey: '', model: '' };
  try {
    const raw = localStorage.getItem(AI_KEY);
    if (raw) aiConfig = Object.assign(aiConfig, JSON.parse(raw));
  } catch (e) {}

  function saveAI() {
    try { localStorage.setItem(AI_KEY, JSON.stringify(aiConfig)); } catch (e) {}
  }

  function appendMsg(role, text, src, elapsedSec) {
    const div = document.createElement('div');
    div.className = 'msg ' + (role === 'user' ? 'user' : 'pet');
    if (src || elapsedSec !== undefined) {
      const meta = document.createElement('div');
      meta.className = 'msg-meta';
      const parts = [];
      if (elapsedSec !== undefined) parts.push('⏱ ' + elapsedSec + ' 秒');
      if (src) parts.push(src);
      meta.textContent = parts.join(' · ');
      div.appendChild(meta);
    }
    const body = document.createElement('div');
    body.className = 'msg-body';
    body.textContent = text;
    div.appendChild(body);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function srcLabel(data) {
    if (data.source === 'llm') return 'AI 模型';
    if (data.llmError) return '本地兜底（AI 调用失败: ' + String(data.llmError).slice(0, 60) + '）';
    return '本地陪聊';
  }

  let thinkingEl = null;
  let thinkingTimer = null;

  function removeThinking() {
    if (thinkingTimer) {
      clearInterval(thinkingTimer);
      thinkingTimer = null;
    }
    if (thinkingEl) {
      thinkingEl.remove();
      thinkingEl = null;
    }
  }

  function showThinking() {
    removeThinking();
    const div = document.createElement('div');
    div.className = 'msg pet thinking';
    const body = document.createElement('div');
    body.className = 'thinking-body';
    body.textContent = 'AI 思考中…';
    div.appendChild(body);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    thinkingEl = div;
    const t0 = Date.now();
    let dots = 0;
    thinkingTimer = setInterval(() => {
      dots += 1;
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      const bodyEl = thinkingEl ? thinkingEl.querySelector('.thinking-body') : null;
      if (bodyEl) {
        bodyEl.textContent = 'AI 思考中' + '.'.repeat(dots % 4) + ' ' + sec + ' 秒';
        log.scrollTop = log.scrollHeight;
      }
    }, 100);
  }

  function localChat(message) {
    const s = window.Store ? window.Store.get() : { name: '小橘' };
    const msg = message.toLowerCase();
    if (/你好|hi|hello|嗨|哈喽/.test(msg)) return `你好呀，我是 ${s.name}！今天过得怎么样？`;
    if (/名字|你是谁/.test(msg)) return `我是你的桌宠 ${s.name}，一只像素小猫咪喵～`;
    if (/饿|吃/.test(msg)) return '肚子有点咕咕叫？点「喂食」给我加个小鱼干吧！';
    if (/时间|几点/.test(msg)) return `现在是 ${new Date().toLocaleTimeString('zh-CN')} 喵～`;
    if (/笑话|讲个/.test(msg)) return '为什么程序员喜欢猫？因为猫不戳他的代码，只踩他的键盘。';
    if (/难过|伤心|生气|烦/.test(msg)) return '别难过啦，摸摸我，坏心情会被吸走的喵～';
    if (/爱你|喜欢|亲亲/.test(msg)) { window.Store && window.Store.addLove(2); return '我也最喜欢你了！（蹭蹭）亲密度 +2'; }
    if (/加油|专注|工作|学习/.test(msg)) return '开启番茄钟吧，25 分钟后我们一起休息！';
    if (/待办|任务/.test(msg)) return '把想做的事加进待办清单，完成一个我就经验值上涨喵！';
    if (/天气/.test(msg)) return '看看下面天气小部件吧，本喵不识字但会看云喵～';
    const pool = ['喵？你在说什么呀，再说一遍好不好～', '（歪头）本喵在认真听哦。', '一起加油呀！', '今天也要元气满满哦～', '喵呜～摸摸头最喜欢了。'];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function fetchTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    return fetch(url, Object.assign({}, opts, { signal: ctrl.signal })).finally(() => clearTimeout(t));
  }

  async function send(message) {
    appendMsg('user', message);
    input.value = '';
    const petName = window.Store ? window.Store.get().name : '小橘';
    showThinking();
    const t0 = Date.now();
    let data = null;

    // 在线版没有后端代理；若用户已配置自己的 API Key，则由浏览器直连大模型
    if (aiConfig.apiKey && aiConfig.apiUrl) {
      try {
        const payload = JSON.stringify({
          model: aiConfig.model || 'deepseek-v4.1-flash-1017',
          messages: [
            { role: 'system', content: `你是用户的像素风桌宠猫咪「${petName}」，语气可爱俏皮，回答简短，多用"喵"。` },
            { role: 'user', content: String(message).slice(0, 500) }
          ],
          max_tokens: 300
        });
        const res = await fetchTimeout(aiConfig.apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + aiConfig.apiKey },
          body: payload
        }, 30000);
        const j = await res.json();
        if (!res.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + res.status));
        const m = j.choices && j.choices[0] && j.choices[0].message;
        const text = m && (m.content || m.reasoning_content);
        if (!text) throw new Error('empty response');
        data = { reply: String(text).trim(), source: 'llm' };
      } catch (e) {
        data = { reply: localChat(message), source: 'local', llmError: String(e.message || e) };
      }
    } else {
      // 无 Key：使用免注册、免密钥的公共 AI 服务兜底，开箱即用
      try {
        const payload = JSON.stringify({
          model: 'openai',
          messages: [
            { role: 'system', content: `你是用户的像素风桌宠猫咪「${petName}」，语气可爱俏皮，回答简短，多用"喵"。` },
            { role: 'user', content: String(message).slice(0, 500) }
          ],
          max_tokens: 150
        });
        const res = await fetchTimeout('https://text.pollinations.ai/openai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        }, 30000);
        const j = await res.json();
        const m = j.choices && j.choices[0] && j.choices[0].message;
        const text = m && (m.content || m.reasoning_content);
        if (!text) throw new Error('empty response');
        data = { reply: String(text).trim(), source: 'llm' };
      } catch (e) {
        data = { reply: localChat(message), source: 'local', llmError: String(e.message || e) };
      }
    }

    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    removeThinking();
    if (data && data.reply) {
      appendMsg('pet', data.reply, srcLabel(data), elapsed);
      window.PetSay && window.PetSay(data.reply.slice(0, 24), 2500);
    } else {
      appendMsg('pet', localChat(message), '本地规则引擎', elapsed);
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (t) send(t);
  });

  settingsBtn.addEventListener('click', () => {
    document.getElementById('setApiUrl').value = aiConfig.apiUrl;
    document.getElementById('setApiKey').value = aiConfig.apiKey;
    document.getElementById('setModel').value = aiConfig.model;
    document.getElementById('settingsModal').classList.remove('hidden');
  });

  document.getElementById('presetHuawei').addEventListener('click', () => {
    document.getElementById('setApiUrl').value = 'https://api.modelarts-maas.com/v2/chat/completions';
    document.getElementById('setModel').value = 'deepseek-v4.1-flash-1017';
    document.getElementById('setApiKey').focus();
  });

  document.getElementById('settingsSave').addEventListener('click', () => {
    aiConfig.apiUrl = document.getElementById('setApiUrl').value.trim();
    aiConfig.apiKey = document.getElementById('setApiKey').value.trim();
    aiConfig.model = document.getElementById('setModel').value.trim();
    saveAI();
    document.getElementById('settingsModal').classList.add('hidden');
    window.Toast && window.Toast(aiConfig.apiKey ? '已保存自定义 AI 配置（将优先于内置模型）' : '已保存：继续使用内置华为云 AI（已启用）');
  });
  document.getElementById('settingsCancel').addEventListener('click', () => {
    document.getElementById('settingsModal').classList.add('hidden');
  });

  window.ChatInit = () => {
    appendMsg('pet', `喵～我是 ${window.Store ? window.Store.get().name : '小橘'}，有什么想跟我说的吗？`, 'local');
  };
})();
