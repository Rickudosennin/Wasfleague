(() => {
  const W = 1920, H = 1080, LIB = 'js/vendor/html-to-image.js';
  const status = document.getElementById('obs-png-status');
  let busy = false;
  const say = text => { status.textContent = text; status.hidden = !text; };
  const withTimeout = (promise, ms, msg) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);

  function settle(doc) {
    return new Promise(resolve => {
      const start = Date.now();
      let last = start;
      const watcher = new MutationObserver(() => { last = Date.now(); });
      watcher.observe(doc.documentElement, {subtree: true, childList: true, characterData: true});
      const timer = setInterval(() => {
        const now = Date.now();
        if ((now - last > 1500 && now - start > 3000) || now - start > 15000) { clearInterval(timer); watcher.disconnect(); resolve(); }
      }, 200);
    });
  }

  async function waitForRound(doc) {
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      const header = doc.querySelector('#overlay.overlay-round > .overlay-header');
      const games = [...doc.querySelectorAll('#overlay > .fixture')];
      const names = [...doc.querySelectorAll('#overlay .team-name')];
      if (header && games.length && !doc.querySelector('#connection')?.textContent.trim() &&
          games.every(game => game.querySelector('.fixture-score') && game.querySelectorAll('.team-name').length === 2) &&
          names.every(el => el.textContent.trim() && !/^Equipe [A-Z]$/.test(el.textContent.trim()))) {
        await withTimeout(Promise.all([doc.fonts.ready, ...Array.from(doc.images, img => img.decode())]),
          15000, 'round-assets');
        // Uma atualização da liga substitui o cabeçalho e os jogos juntos.
        if (header.isConnected && !doc.querySelector('#connection')?.textContent.trim()) return header;
      }
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw new Error('round-unavailable');
  }

  async function capture(src, name) {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.scrolling = 'no';
    frame.style.cssText = `position:fixed;left:-${W + 200}px;top:0;width:${W}px;height:${H}px;border:0;pointer-events:none`;
    try {
      await withTimeout(new Promise((resolve, reject) => { frame.onload = resolve; frame.onerror = reject; frame.src = src; document.body.append(frame); }), 20000, 'load');
      const win = frame.contentWindow, doc = frame.contentDocument;
      await withTimeout(new Promise((resolve, reject) => { const s = doc.createElement('script'); s.src = LIB; s.onload = resolve; s.onerror = reject; doc.head.append(s); }), 20000, 'lib');
      let roundHeader;
      if (name === 'painel-da-rodada') {
        roundHeader = await waitForRound(doc);
      } else {
        await settle(doc);
        await doc.fonts.ready;
        await Promise.all([...doc.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
      }
      const freeze = doc.createElement('style');
      freeze.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
      doc.head.append(freeze);
      const url = await withTimeout(win.htmlToImage.toPng(doc.documentElement, {width: W, height: H, canvasWidth: W, canvasHeight: H, pixelRatio: 1}), 40000, 'render');
      const check = new Image();
      await new Promise((resolve, reject) => { check.onload = resolve; check.onerror = reject; check.src = url; });
      if (check.naturalWidth !== W || check.naturalHeight !== H) throw new Error('size');
      if (roundHeader && (!roundHeader.isConnected || doc.querySelector('#connection')?.textContent.trim())) {
        throw new Error('round-changed');
      }
      const link = document.createElement('a');
      link.href = url;
      link.download = `wasf-${name}-${W}x${H}.png`;
      document.body.append(link);
      link.click();
      link.remove();
    } finally {
      frame.remove();
    }
  }

  document.querySelectorAll('.obs-png').forEach(button => {
    button.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      document.querySelectorAll('.obs-png').forEach(b => { b.disabled = true; });
      say('Gerando PNG 1920x1080, aguarde alguns segundos...');
      try {
        await capture(button.dataset.src, button.dataset.name);
        say('PNG baixado.');
      } catch (error) {
        console.error('PNG OBS', error);
        say(button.dataset.name === 'painel-da-rodada'
          ? 'Não foi possível confirmar os dados e imagens da rodada. Tente gerar o PNG novamente.'
          : 'Não foi possível gerar o PNG. Tente novamente.');
      } finally {
        busy = false;
        document.querySelectorAll('.obs-png').forEach(b => { b.disabled = false; });
      }
    });
  });
})();
