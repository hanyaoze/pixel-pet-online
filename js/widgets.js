(function () {
  const clock = document.getElementById('clock');
  const weatherBox = document.getElementById('weatherBox');
  const newsBox = document.getElementById('newsBox');

  function tickClock() {
    const n = new Date();
    clock.textContent = [n.getHours(), n.getMinutes(), n.getSeconds()]
      .map((x) => String(x).padStart(2, '0')).join(':');
  }

  const WMO_MAP = {
    0: ['晴朗', '☀️', '今天阳光正好，记得给本喵晒晒太阳～'],
    1: ['大致晴朗', '🌤', '天气不错，适合带着猫猫出去走走喵～'],
    2: ['局部多云', '⛅', '云朵有点多，但心情不能阴天喵～'],
    3: ['阴天', '☁️', '阴阴的，最适合窝在一起打盹喵～'],
    45: ['有雾', '🌫', '雾蒙蒙的，走路要小心喵～'],
    48: ['雾凇', '🌫', '雾凇挂枝头，冷得想钻被窝喵～'],
    51: ['小毛毛雨', '🌦', '小雨淅沥，记得带伞喵～'],
    53: ['毛毛雨', '🌦', '雨丝飘飘，窗外有点湿润喵～'],
    55: ['大毛毛雨', '🌧', '雨有点大，本喵不想出门喵～'],
    61: ['小雨', '🌧', '下小雨啦，听雨声很治愈喵～'],
    63: ['中雨', '🌧', '雨下得认真，记得添衣喵～'],
    65: ['大雨', '🌧', '大雨倾盆，待在家里最舒服喵～'],
    71: ['小雪', '🌨', '下小雪啦，爪印一定很可爱喵～'],
    73: ['中雪', '🌨', '雪下得正欢，堆个雪人吧喵～'],
    75: ['大雪', '❄️', '大雪纷飞，本喵要和被窝融为一体喵～'],
    80: ['阵雨', '🌦', '阵雨来得快去得快，说变就变喵～'],
    81: ['中阵雨', '🌧', '阵雨哗啦啦，雨具备好喵～'],
    82: ['强阵雨', '⛈', '雨势很猛，注意安全喵～'],
    95: ['雷阵雨', '⛈', '打雷啦，本喵有点怕怕喵～'],
    96: ['雷暴伴冰雹', '⛈', '冰雹噼里啪啦，快躲进屋里喵～'],
    99: ['强雷暴冰雹', '⛈', '天气很暴躁，今天乖乖在家喵～']
  };

  const NEWS_POOL = [
    '研究表明：每天撸猫 10 分钟可显著降低压力水平',
    '像素艺术复兴：复古画风正成为年轻人新宠',
    '番茄工作法 2.0：碎片时代的专注力管理新方案',
    '程序员健康报告：定时起身活动可提升 15% 编码效率',
    'AI 伴侣类应用用户突破千万，情感陪伴需求快速增长',
    '桌宠文化考：从桌面宠物到电子宠物的三十年',
    '睡眠与效率：晚间 11 点前入睡者次日产出更高',
    '猫咪行为学：缓慢眨眼是猫表达信任的方式',
    '养成系游戏心理学：即时反馈让坚持更容易',
    '最新调查：70% 的远程工作者希望有虚拟陪伴'
  ];

  async function loadWeather() {
    weatherBox.textContent = '加载中…';
    try {
      const wUrl = 'https://api.open-meteo.com/v1/forecast?latitude=43.88&longitude=125.32&current_weather=true&timezone=Asia%2FShanghai';
      const aUrl = 'https://api.open-meteo.com/v1/air-quality?latitude=43.88&longitude=125.32&hourly=european_aqi&forecast_days=1&timezone=Asia%2FShanghai';
      const [wr, ar] = await Promise.all([fetch(wUrl), fetch(aUrl)]);
      const w = await wr.json();
      const a = await ar.json();
      if (!w.current_weather) throw new Error('no weather data');
      const cw = w.current_weather;
      const m = WMO_MAP[cw.weathercode] || ['未知', '🌈', '今天天气有点神秘喵～'];
      let aqi = null;
      try {
        const now = new Date();
        const dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const hi = a.hourly.time.indexOf(dateStr + 'T' + hh);
        if (hi >= 0 && a.hourly.european_aqi[hi] != null) aqi = Math.round(a.hourly.european_aqi[hi]);
      } catch (e) {}
      weatherBox.innerHTML = '';
      const l1 = document.createElement('div');
      l1.className = 'big';
      l1.textContent = `${m[1]} ${Math.round(cw.temperature)}°C ${m[0]} · 长春`;
      const l2 = document.createElement('div');
      l2.textContent = aqi != null ? `空气质量 AQI ${aqi}` : '实时天气 · Open-Meteo';
      const l3 = document.createElement('div');
      l3.textContent = m[2];
      weatherBox.append(l1, l2, l3);
    } catch (e) {
      weatherBox.textContent = '天气加载失败（网络受限）';
    }
  }

  async function loadNews() {
    newsBox.textContent = '';
    const day = Math.floor(Date.now() / 86400000);
    const picks = [0, 1, 2].map((i) => NEWS_POOL[(day * 3 + i) % NEWS_POOL.length]);
    picks.forEach((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      newsBox.appendChild(li);
    });
  }

  tickClock();
  setInterval(tickClock, 1000);
  loadWeather();
  loadNews();
  setInterval(loadWeather, 10 * 60 * 1000);
  setInterval(loadNews, 30 * 60 * 1000);
})();
