(function(){
  const el = (id)=>document.getElementById(id);
  const promptEl = el('prompt');
  const answerEl = el('answer');
  const controlsEl = el('controls');
  const hiraToggle = el('hiraganaToggle');
  const kataToggle = el('katakanaToggle');

  const Modes = { NONE:'none', FLASH:'flash', WRITE:'write', CHALLENGE:'challenge' };
  let mode = Modes.NONE;
  let pool = [];
  let idx = 0;
  let showAnswer = false;

  let writeDir = 'char2romaji'; // or 'romaji2char'
  let challenge = { timeLeft: 60, score: 0, running: false, timer: null };

  function savePrefs(){
    localStorage.setItem('kana_prefs', JSON.stringify({
      hira: hiraToggle.checked, kata: kataToggle.checked, writeDir
    }));
  }
  function loadPrefs(){
    try{
      const p = JSON.parse(localStorage.getItem('kana_prefs')||'{}');
      if(typeof p.hira==='boolean') hiraToggle.checked = p.hira;
      if(typeof p.kata==='boolean') kataToggle.checked = p.kata;
      if(p.writeDir) writeDir = p.writeDir;
    }catch(e){}
  }

  function buildPool(){
    pool = [];
    if(hiraToggle.checked) pool = pool.concat(HIRAGANA);
    if(kataToggle.checked) pool = pool.concat(KATAKANA);
    if(pool.length===0) pool = HIRAGANA.slice(); // fallback
    shuffle(pool);
    idx = 0;
  }

  function shuffle(a){
    for(let i=a.length-1;i>0;i--){
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
  }

  function setMode(newMode){
    mode = newMode;
    buildPool();
    showAnswer = false;
    answerEl.classList.add('hidden');
    switch(mode){
      case Modes.FLASH: renderFlash(); break;
      case Modes.WRITE: renderWrite(); break;
      case Modes.CHALLENGE: renderChallengeReady(); break;
      default:
        promptEl.textContent = 'Обери режим';
        controlsEl.innerHTML = '';
    }
    savePrefs();
  }

  // FLASHCARDS
  function renderFlash(){
    const item = pool[idx];
    promptEl.textContent = item.char;
    answerEl.textContent = item.romaji;
    answerEl.classList.toggle('hidden', !showAnswer);

    controlsEl.innerHTML = '';
    const toggleBtn = btn(showAnswer?'Сховати відповідь':'Показати відповідь', ()=>{
      showAnswer = !showAnswer;
      renderFlash();
    });
    const prevBtn = btn('◀', ()=>{ idx = (idx-1+pool.length)%pool.length; showAnswer=false; renderFlash(); });
    const nextBtn = btn('▶', ()=>{ idx = (idx+1)%pool.length; showAnswer=false; renderFlash(); });
    const shuffleBtn = btn('Перемішати', ()=>{ shuffle(pool); idx=0; showAnswer=false; renderFlash(); });
    controlsEl.append(toggleBtn, prevBtn, nextBtn, shuffleBtn);
  }

  // WRITE MODE
  function renderWrite(){
    const wrap = document.createElement('div');
    const dirInfo = document.createElement('div');
    dirInfo.className = 'badge';
    dirInfo.textContent = writeDir==='char2romaji' ? 'Введи ромадзі' : 'Введи символ';
    controlsEl.innerHTML = '';
    controlsEl.appendChild(dirInfo);

    const input = document.createElement('input');
    input.type = 'text'; input.placeholder = writeDir==='char2romaji' ? 'Напр. "shi"' : 'Напр. "し"';
    const check = btn('Перевірити');
    const next = btn('Далі');
    const swap = btn('Змінити напрям', ()=>{
      writeDir = writeDir==='char2romaji' ? 'romaji2char' : 'char2romaji';
      savePrefs(); renderWrite();
    });
    const fb = document.createElement('div'); fb.className='feedback';

    const item = pool[idx];
    if(writeDir==='char2romaji'){
      promptEl.textContent = item.char;
      answerEl.textContent = '';
      answerEl.classList.add('hidden');
    }else{
      promptEl.textContent = item.romaji;
      answerEl.textContent = '';
      answerEl.classList.add('hidden');
    }

    check.onclick = ()=>{
      const val = (input.value||'').trim().toLowerCase();
      const correct = writeDir==='char2romaji' ? item.romaji : item.char;
      if(val === correct){
        fb.textContent = '✅ Вірно!';
      }else{
        fb.textContent = '❌ Правильно: ' + correct;
      }
    };
    next.onclick = ()=>{ idx = (idx+1)%pool.length; input.value=''; fb.textContent=''; renderWrite(); };

    controlsEl.append(input, check, next, swap, fb);
    input.focus();
  }

  // CHALLENGE
  function renderChallengeReady(){
    promptEl.textContent = '60 секундний челендж';
    answerEl.textContent = '';
    answerEl.classList.add('hidden');
    controlsEl.innerHTML = '';

    const info = document.createElement('div'); info.className='badge';
    info.textContent = 'Змішані завдання';
    const start = btn('Старт', startChallenge);
    controlsEl.append(info, start);
  }

  function startChallenge(){
    challenge = { timeLeft: 60, score: 0, running: true, timer: null };
    nextChallengeQuestion();
    challenge.timer = setInterval(()=>{
      challenge.timeLeft--;
      updateChallengeFooter();
      if(challenge.timeLeft<=0) endChallenge();
    },1000);
  }

  function nextChallengeQuestion(){
    const item = pool[Math.floor(Math.random()*pool.length)];
    const askChar = Math.random()<0.5;
    promptEl.textContent = askChar ? item.char : item.romaji;
    answerEl.textContent = '';
    answerEl.classList.add('hidden');

    controlsEl.innerHTML='';
    const input = document.createElement('input'); input.type='text';
    const submit = btn('OK');
    const timerBadge = document.createElement('div'); timerBadge.className='badge'; timerBadge.id='timerBadge';
    const scoreBadge = document.createElement('div'); scoreBadge.className='badge'; scoreBadge.id='scoreBadge';
    controlsEl.append(timerBadge, scoreBadge, input, submit);
    input.focus();

    submit.onclick = ()=>{
      const val = (input.value||'').trim().toLowerCase();
      const correct = askChar ? item.romaji : item.char;
      if(val === correct){ challenge.score++; }
      nextChallengeQuestion();
    };
    updateChallengeFooter();
  }

  function updateChallengeFooter(){
    const tb = document.getElementById('timerBadge');
    const sb = document.getElementById('scoreBadge');
    if(tb) tb.textContent = '⏱️ ' + challenge.timeLeft + 's';
    if(sb) sb.textContent = 'Очки: ' + challenge.score;
  }

  function endChallenge(){
    challenge.running = false;
    clearInterval(challenge.timer);
    promptEl.textContent = 'Результат';
    answerEl.textContent = 'Очки: ' + challenge.score;
    answerEl.classList.remove('hidden');
    controlsEl.innerHTML='';
    controlsEl.append(btn('Ще раз', ()=>setMode(Modes.CHALLENGE)));
  }

  function btn(label, onClick){
    const b = document.createElement('button');
    b.textContent = label;
    if(onClick) b.onclick = onClick;
    return b;
  }

  // Event listeners
  document.getElementById('flashcardsBtn').onclick = ()=>setMode(Modes.FLASH);
  document.getElementById('writingBtn').onclick = ()=>setMode(Modes.WRITE);
  document.getElementById('challengeBtn').onclick = ()=>setMode(Modes.CHALLENGE);

  hiraToggle.onchange = ()=>{ savePrefs(); buildPool(); if(mode!==Modes.NONE) setMode(mode); };
  kataToggle.onchange = ()=>{ savePrefs(); buildPool(); if(mode!==Modes.NONE) setMode(mode); };

  // init
  loadPrefs();
  buildPool();
})();