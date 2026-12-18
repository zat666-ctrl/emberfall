// One particle layer shares the board's coordinates, independent of screen size.
globalThis.FX = (() => {
  const stage = document.getElementById('stage');
  const layer = document.getElementById('effects');
  const ctx = document.getElementById('sparks').getContext('2d');
  const limited = matchMedia('(prefers-reduced-motion: reduce)');
  const particles = [];
  const fire = ['#fff8cd', '#ffd066', '#ff6b28', '#ff4817'];
  const ice = ['#c3ffff', '#43cfff', '#4497ff', '#fafaff'];
  const color = palette => palette[Math.floor(Math.random() * palette.length)];
  const motes = new Map([...fire, ...ice].map(tint => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 28;
    const brush = sprite.getContext('2d');
    brush.shadowColor = brush.fillStyle = tint;
    brush.shadowBlur = 6;
    brush.fillRect(13, 12, 2, 3);
    return [tint, sprite];
  }));
  let last = 0;

  function renderEmbers(now) {
    requestAnimationFrame(renderEmbers);
    ctx.clearRect(0, 0, 1280, 800);
    if (limited.matches) return;
    const dt = Math.min(2, (now - last) / 16.67);
    last = now;
    const battle = stage.dataset.view === 'battle';
    if (particles.length < 100 && Math.random() < dt * 0.7) {
      const x = Math.random() * 1280;
      particles.push({ x, y: battle ? 440 : 810, vx: Math.random() - 0.4,
        vy: -0.5 - Math.random() * 1.45, r: Math.random() * 1.7 + 0.5,
        life: 155, tint: color((battle && x > 640) || stage.dataset.view === 'loss' ? ice : fire) });
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; --i) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += (p.vx + 0.3 * Math.sin(p.life * 0.06)) * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity || 0) * dt;
      ctx.globalAlpha = Math.min(1, p.life / 42);
      const size = p.r * 14;
      ctx.drawImage(motes.get(p.tint), p.x - size / 2, p.y - size / 2, size, size);
    }
  }
  requestAnimationFrame(renderEmbers);

  function burst(x, y, palette = fire, count = 42) {
    if (limited.matches) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 9;
      particles.push({ x, y, vx: Math.sin(a) * speed, vy: Math.cos(a) * speed - 2,
        r: 1 + Math.random() * 2.6, life: 25 + Math.random() * 46, tint: color(palette), gravity: 0.13 });
    }
  }

  function animateOnce(element, frames, duration) {
    layer.append(element);
    const animation = element.animate(frames, { duration: limited.matches ? 1 : duration, fill: 'both' });
    animation.onfinish = () => element.remove();
  }

  function flyCard(source, cpu, offensive = true) {
    const card = source.cloneNode(true);
    const pos = source.getBoundingClientRect();
    const base = stage.getBoundingClientRect();
    const scale = base.width / 1280;
    const x = (pos.left + pos.width / 2 - base.left) / scale - 640;
    const y = (pos.top + pos.height / 2 - base.top) / scale - 285;
    card.className = 'card flying';
    card.tabIndex = -1;
    card.inert = true;
    const target = offensive && !cpu ? 345 : -345;
    animateOnce(card, [
      { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + (cpu ? 0.55 : 1.13) + ')' },
      { transform: 'scale(1.1) rotate(-4deg)', offset: 0.36 },
      { transform: 'scale(1.12) rotate(2deg)', opacity: 1, offset: 0.69 },
      { transform: 'translateX(' + target + 'px) scale(.35)', filter: 'brightness(3)', opacity: 0 }
    ], cpu ? 900 : 655);
  }

  function impact(side, amount, tone) {
    const x = side === 'player' ? 245 : 1035;
    const label = document.createElement('strong');
    label.className = 'float ' + tone;
    label.style.left = x + 'px';
    label.textContent = amount;
    const hit = tone === 'hurt';
    burst(x, 285, hit ? fire : ice);
    if (hit && !limited.matches) {
      document.getElementById('arena').animate([
        { transform: 'translateX(-6px)', filter: 'brightness(1.6)' },
        { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }
      ], 260);
    }
    animateOnce(label, [
      { transform: 'translate(-50%,20px) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,0) scale(1.18)', opacity: 1, offset: 0.17 },
      { transform: 'translate(-50%,-25px)', opacity: 1, offset: 0.69 },
      { transform: 'translate(-50%,-60px)', opacity: 0 }
    ], 1030);
  }

  function crownfire() {
    burst(640, 351, fire, 110);
    const banner = document.createElement('div');
    banner.className = 'ignition';
    banner.textContent = 'Crownfire  +10';
    animateOnce(banner, [{ opacity: 0 }, { opacity: 1, offset: 0.15 },
      { opacity: 1, offset: 0.7 }, { opacity: 0 }], 1030);
  }

  function finish(won) {
    particles.length = 0;
    burst(355, 262, won ? fire : ice, 145);
  }

  return { flyCard, impact, crownfire, finish, reduced: () => limited.matches };
})();
