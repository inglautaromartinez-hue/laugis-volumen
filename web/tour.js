(() => {
  const el = id => document.getElementById(id);
  const video = el('tutorialPlayer'), target = el('touchTarget'), status = el('tourStatus');
  let mode = 'idle', next = 0, waiting = false, timer = 0;
  function release() {
    waiting = false;
    target.hidden = true;
    cancelAnimationFrame(timer);
  }
  async function play() {
    try { await video.play(); }
    catch { status.textContent = 'Tocá Continuar para reproducir.'; }
    sync();
  }
  function sync() {
    el('tourPause').hidden = mode === 'idle' || waiting || video.ended;
    el('tourPause').textContent = video.paused ? 'Continuar' : 'Pausar';
  }
  function tick() {
    if (mode !== 'practice' || waiting || video.paused) return;
    const step = tourSteps[next];
    if (step && video.currentTime >= step.t) {
      video.pause();
      waiting = true;
      video.currentTime = step.t;
      target.style.left = (100 * step.x) + '%';
      target.style.top = (100 * step.y) + '%';
      target.setAttribute('aria-label', step.hint);
      target.hidden = false;
      status.textContent = step.hint;
      sync();
      return;
    }
    timer = requestAnimationFrame(tick);
  }
  function start(newMode) {
    video.pause();
    release();
    mode = newMode;
    next = 0;
    video.currentTime = 0;
    video.controls = newMode === 'auto';
    el('practice').setAttribute('aria-pressed',newMode === 'practice');
    el('watch').setAttribute('aria-pressed',newMode === 'auto');
    status.textContent = newMode === 'auto' ? 'Reproducción automática.' : 'Seguí la animación. Cuando se detenga, tocá el círculo.';
    play();
  }
  video.addEventListener('play', () => { cancelAnimationFrame(timer); tick(); sync(); });
  video.addEventListener('pause', sync);
  video.addEventListener('ended', () => { release(); sync(); status.textContent = 'Práctica completa. Ya podés empezar una medición.'; });
  target.onclick = () => {
    if (!waiting) return;
    next++;
    release();
    status.textContent = next < tourSteps.length ? 'Registrado. Seguí la animación.' : 'Observá cómo se forma la superficie.';
    play();
  };
  el('tourStage').onclick = e => {
    if (waiting && e.target !== target) status.textContent = 'Probá en el círculo resaltado. ' + tourSteps[next].hint;
  };
  el('practice').onclick = () => start('practice');
  el('watch').onclick = () => start('auto');
  el('tourPause').onclick = () => video.paused ? play() : video.pause();
  video.addEventListener('error',()=>{release();status.textContent='Conectate para cargar el video o abrí la descarga MP4.';});
})();
