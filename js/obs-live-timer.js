(() => {
  const timer = document.querySelector('#countdown');
  const requested = new URLSearchParams(location.search).get('minutos');
  const amount = Number((requested ?? '').replace(',', '.'));
  const duration = amount > 0 && amount <= 120 ? amount : Number(timer.dataset.defaultMinutes);
  const deadline = Date.now() + Math.ceil(duration * 60) * 1000;

  function update() {
    const remaining = Math.max(0, deadline - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    const minutesPart = String(Math.floor(seconds / 60)).padStart(2, '0');
    const secondsPart = String(seconds % 60).padStart(2, '0');
    timer.textContent = minutesPart + ':' + secondsPart;
    timer.dateTime = 'PT' + seconds + 'S';
    if (remaining > 0) setTimeout(update, remaining % 1000 || 1000);
  }

  update();
})();
