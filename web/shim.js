/* 말문 English 웹앱 버전 전용.
 * Claude 아티팩트 밖에서는 window.claude 가 없으므로, 브라우저 기능으로 대신할 수 있는 것만 채운다.
 *   tts        → 브라우저 음성 합성 (speechSynthesis)
 *   dictation  → 브라우저 음성 인식 (SpeechRecognition, 지원하는 브라우저만)
 *   downloads  → 파일 내려받기
 *   mcp        → 계정 서버(UNote와 같은 서버)의 /mcp 를 직접 부른다. 아티팩트는 같은 도구를 claude.ai 커넥터로 부른다
 *   sample     → 계정 서버의 /ai (Cloudflare Workers AI). 로그인한 계정만, 하루 횟수 제한이 있다
 *   user/db    → 없음(null)
 */
(function () {
  if (window.claude) return;
  window.MALMUN_WEB = true;
  const err = code => Object.assign(new Error(code), { code });
  const SERVER = 'https://unote-q7w3m8.yhjang0315.workers.dev';   // 계정 서버 주소. 비어 있으면 로그인해도 이 기기에만 저장한다

  const AI_ON = false;   // 서버에 /ai 가 배포되면 켠다

  const makeMcp = () => SERVER ? {
    async callTool(_server, name, input) {
      let r;
      try {
        const res = await fetch(SERVER + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }) });
        r = await res.json();
      } catch (e) { throw err('network'); }
      if (!r || !r.result) throw err('network');
      return { payload: r.result.content[0].text };
    }
  } : null;

  /* 답은 SSE로 조금씩 온다. 생각 과정(reasoning)은 버리고 본문만 모은다 */
  const makeSample = () => {
    if (!SERVER || !AI_ON) return null;
    const ask = async (input, { signal, onText } = {}) => {
      let acct = ''; try { acct = JSON.parse(localStorage.getItem('malmun-acct')).id; } catch (e) {}
      let text = '', truncated = false, res;
      const stop = code => Object.assign(err(code), { text });
      try {
        res = await fetch(SERVER + '/ai', { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acct, messages: typeof input === 'string' ? [{ role: 'user', content: input }] : input }) });
        if (!res.ok) { const j = await res.json().catch(() => ({})); throw err(j.code || 'network'); }
        const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
        for (;;) {
          const { done, value } = await rd.read();
          buf += done ? '\n' : dec.decode(value, { stream: true });
          const lines = buf.split('\n'); buf = lines.pop();
          for (const l of lines) {
            if (!l.startsWith('data:')) continue;
            let d; try { d = JSON.parse(l.slice(5)); } catch (e) { continue; }   // [DONE]
            const c = d.choices && d.choices[0], add = c ? (c.delta && c.delta.content) || '' : d.response || '';
            if (c && c.finish_reason === 'length') truncated = true;
            if (add) { text += add; if (onText && text.trim()) onText({ text: text.trimStart() }); }
          }
          if (done) break;
        }
      } catch (e) { throw stop(signal && signal.aborted ? 'cancelled' : e.code && typeof e.code === 'string' ? e.code : 'network'); }
      text = text.trim();
      if (!text) throw stop('empty_completion');
      return { text, truncated };
    };
    ask.json = async (input, opt) => {
      const { text } = await ask(input, opt), m = text.match(/[[{][\s\S]*[\]}]/);
      try { return JSON.parse(m[0]); } catch (e) { throw err('invalid_json'); }
    };
    return ask;
  };

  const makeDl = () => ({
    async save({ filename, data }) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  });

  /* 글 하나 또는 [{text, voice}] 여러 줄. 줄마다 목소리를 달리해 대화가 들리게 한다 */
  function makeTts() {
    if (!('speechSynthesis' in window)) return null;
    const syn = speechSynthesis, MALE = /\b(david|mark|guy|ryan|daniel|alex|fred|james|george|christopher|eric|male)\b/i, FEMALE = /zira|aria|jenny|samantha|susan|karen|moira|hazel|sonia|libby|female|google us english/i;
    let cb = null, run = 0;
    const set = state => { if (cb) cb({ state }); };
    const pick = v => {
      const en = syn.getVoices().filter(x => /^en/i.test(x.lang)), us = en.filter(x => /US/i.test(x.lang)), find = re => us.find(x => re.test(x.name)) || en.find(x => re.test(x.name));
      const m = en.find(x => MALE.test(x.name) && !/female/i.test(x.name)), f = find(FEMALE);
      if (v === 'rounded') return { voice: m, pitch: m ? 1 : 0.7 };
      if (v === 'airy') return { voice: f, pitch: f ? 1 : 1.2 };
      return { voice: null, pitch: 1 };
    };
    syn.getVoices();
    return {
      onState(f) { cb = f; },
      async speak(what, opt) {
        const my = ++run, lang = (opt && opt.language) || 'en', lines = typeof what === 'string' ? [{ text: what }] : what;
        syn.cancel();
        try {
          for (const l of lines) for (const text of String(l.text).match(/[^.?!]+[.?!]*\s*/g) || [l.text]) {   // 긴 글은 크롬이 중간에 끊으므로 문장마다 나눈다
            await new Promise((res, rej) => {
              const u = new SpeechSynthesisUtterance(text), p = pick(l.voice);
              u.lang = lang === 'en' ? 'en-US' : lang; u.rate = 0.95; u.pitch = p.pitch; if (p.voice) { u.voice = p.voice; u.lang = p.voice.lang; }
              u.onstart = () => set('speaking'); u.onend = () => res();
              u.onerror = e => rej(err(e.error === 'interrupted' || e.error === 'canceled' ? 'stopped' : 'unavailable'));
              makeTts.u = u;   // 참조가 없으면 크롬이 onend를 안 부르는 일이 있다
              syn.speak(u);
            });
            if (my !== run) throw err('stopped');
          }
        } finally { if (my === run) set('idle'); }
      },
      stop() { run++; try { syn.cancel(); } catch (e) {} set('idle'); return Promise.resolve(); }
    };
  }

  function makeDict() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    let rec = null, on = false, fin = null, part = null, st = null;
    const set = s => { if (st) st({ state: s }); };
    return {
      onFinal(f) { fin = f; }, onPartial(f) { part = f; }, onState(f) { st = f; },
      active() { return on; },
      start(opt) {
        return new Promise((res, rej) => {
          try {
            rec = new SR();
            rec.lang = (opt && opt.language) === 'en' ? 'en-US' : ((opt && opt.language) || 'en-US');
            rec.continuous = true; rec.interimResults = true;
            let started = false;
            rec.onstart = () => { on = true; started = true; set('listening'); res(); };
            rec.onresult = e => {
              let interim = '';
              for (let i = e.resultIndex; i < e.results.length; i++) {
                const r = e.results[i], t = r[0].transcript;
                if (r.isFinal) { if (fin) fin({ text: (t.startsWith(' ') ? '' : ' ') + t }); } else interim += t;
              }
              if (part) part({ text: interim });
            };
            rec.onerror = e => {
              if (!started) rej(err(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'not_granted' : 'unavailable'));
            };
            rec.onend = () => { on = false; set('idle'); };
            rec.start();
          } catch (e) { on = false; rej(err('unavailable')); }
        });
      },
      stop() { try { rec && rec.stop(); } catch (e) {} return Promise.resolve(); }
    };
  }

  const made = {};
  window.claude = {
    use(name) {
      if (!(name in made)) made[name] = name === 'tts' ? makeTts() : name === 'dictation' ? makeDict() : name === 'mcp' ? makeMcp() : name === 'sample' ? makeSample() : name === 'downloads' ? makeDl() : null;
      return Promise.resolve(made[name]);
    }
  };

  /* 오프라인에서도 열리게 */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  /* 설치 안내 막대: 브라우저가 설치할 수 있다고 알려 줄 때만 보인다 */
  let evt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function bar() {
    if (document.getElementById('m-install') || standalone()) return;
    try { if (localStorage.getItem('malmun-install-no') === '1') return; } catch (e) {}
    const b = document.createElement('div');
    b.id = 'm-install';
    b.setAttribute('role', 'region'); b.setAttribute('aria-label', '앱 설치');
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:60;display:flex;gap:10px;align-items:center;max-width:520px;margin:0 auto;padding:10px 12px;border-radius:14px;background:var(--surface,#fff);color:var(--ink,#111);border:1px solid var(--line,#ccc);box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:14px';
    const t = document.createElement('span'); t.style.flex = '1'; t.textContent = '말문 English를 앱으로 설치할 수 있어요.';
    const y = document.createElement('button'); y.type = 'button'; y.textContent = '설치';
    y.style.cssText = 'padding:8px 14px;border-radius:10px;border:0;background:var(--accent,#17616e);color:var(--accent-ink,#fff);font-weight:700;font-size:14px';
    const n = document.createElement('button'); n.type = 'button'; n.textContent = '닫기';
    n.style.cssText = 'padding:8px 10px;border-radius:10px;border:1px solid var(--line,#ccc);background:transparent;color:inherit;font-size:14px';
    y.onclick = async () => { if (!evt) return; evt.prompt(); try { await evt.userChoice; } catch (e) {} evt = null; b.remove(); };
    n.onclick = () => { try { localStorage.setItem('malmun-install-no', '1'); } catch (e) {} b.remove(); };
    b.append(t, y, n); document.body.appendChild(b);
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; document.body ? bar() : addEventListener('DOMContentLoaded', bar); });
  window.addEventListener('appinstalled', () => { const b = document.getElementById('m-install'); if (b) b.remove(); });
})();
