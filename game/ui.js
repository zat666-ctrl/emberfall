(() => {
  const byId = id => document.getElementById(id);
  const all = query => document.querySelectorAll(query);
  const stage = byId('stage');
  let duel, busy = false, level = 'Blaze';
  const delay = ms => new Promise(done => setTimeout(done, FX.reduced() ? 50 : ms));

  function startDuel() {
    Sound.play('start');
    duel = Duel.create(level);
    showView('battle');
    renderBattle(true);
  }

  async function castPlayerCard(index) {
    if (!canAct() || !Duel.canPlay(duel, index)) return;
    lockActions(true);
    const { hp, armor, enemyHp, hand, stats: { bursts } } = duel;
    const source = byId('hand').children[index];
    const card = hand[index];
    byId('hint').textContent = card.rarity + '  •  ' + Duel.preview(duel, index);
    byId('turn').textContent = 'Casting';
    source.classList.add('casting');
    await delay(290);
    Sound.play(card.type);
    FX.flyCard(source, false, card.damage > 0);
    source.classList.add('spent');
    await delay(460);
    Duel.play(duel, index);
    renderBattle(false);
    if (duel.enemyHp < enemyHp) FX.impact('enemy', '−' + (enemyHp - duel.enemyHp), 'hurt');
    else if (card.damage) FX.impact('enemy', 'Blocked', 'block');
    if (duel.hp > hp) FX.impact('player', '+' + (duel.hp - hp), 'heal');
    else if (duel.armor > armor) FX.impact('player', '+' + card.armor + ' Armor', 'block');
    if (duel.stats.bursts > bursts) {
      Sound.play('burst');
      FX.crownfire();
    }
    await delay(185);
    if (duel.winner) await finishDuel();
    lockActions(false);
  }

  async function resolveFrostKingTurn() {
    if (!canAct()) return;
    lockActions(true);
    const hp = duel.hp;
    byId('turn').textContent = "Frost King's Turn";
    byId('hint').textContent = duel.intent.name + '  •  ' + duel.intent.text;
    byId('battle').classList.add('winter');
    Sound.play('cpu');
    FX.flyCard(byId('enemy-hand').querySelector('.revealed'), true);
    await delay(615);
    Duel.endTurn(duel);
    renderHeroes();
    FX.impact('player', hp === duel.hp ? 'Blocked' : '−' + (hp - duel.hp), hp === duel.hp ? 'block' : 'hurt');
    if (duel.enemyArmor) FX.impact('enemy', '+' + duel.enemyArmor + ' Armor', 'block');
    await delay(590);
    byId('battle').classList.remove('winter');
    if (duel.winner) await finishDuel();
    else renderBattle(true);
    lockActions(false);
  }

  async function finishDuel() {
    await delay(650);
    const won = duel.winner === 'player';
    const result = byId('result');
    result.className = won ? 'victory' : 'defeat';
    result.querySelector('h2').textContent = won ? 'Victory' : 'Defeat';
    result.querySelector('.crest').innerHTML = icon(won ? 'phoenix' : 'frost');
    result.querySelector('p').textContent = won ? 'The ice breaks. Your flame lives on.' : 'Winter claims the Ashen Crown.';
    byId('result-mode').textContent = level + '  •  Round ' + duel.round;
    const { damage, blocked, healed, bursts } = duel.stats;
    result.querySelector('.stats').innerHTML = Object.entries({Damage: damage, Blocked: blocked,
      Healed: healed, Crownfires: bursts}).map(([key, value]) => `<div><b>${value}</b>${key}</div>`).join('');
    showView(won ? 'win' : 'loss');
    Sound.play(won ? 'victory' : 'defeat');
    FX.finish(won);
  }

  function canAct() {
    return !busy && stage.dataset.view === 'battle' && !document.querySelector('dialog[open]');
  }

  function lockActions(lock) {
    busy = lock;
    stage.classList.toggle('busy', lock);
    byId('restart').disabled = byId('help').disabled = byId('end').disabled = lock;
  }

  function showView(view) {
    stage.dataset.view = view;
    byId('battle').hidden = view !== 'battle';
    byId('title').hidden = view !== 'title';
    byId('result').hidden = view !== 'win' && view !== 'loss';
    document.activeElement?.blur();
  }

  function renderHeroes() {
    function panel(id, name, role, hp, max, armor) {
      const hero = byId(id);
      if (!hero.firstChild) {
        hero.innerHTML = `<div class="hero-name">${name}<small>${role}</small><span class="armor"></span></div>
          <div class="life"><div class="fill"></div><span class="heart">${icon('heart')}</span><b></b></div>`;
      }
      hero.querySelector('.fill').style.width = hp / max * 100 + '%';
      hero.querySelector('b').textContent = hp + ' / ' + max;
      hero.querySelector('.armor').innerHTML = armor ? icon('Guard') + armor : '';
    }
    panel('player', 'Aurelia', 'You', duel.hp, duel.maxHp, duel.armor);
    panel('enemy', 'Frost King', 'CPU', duel.enemyHp, duel.enemyMaxHp, duel.enemyArmor);
  }

  function renderEnemyHand() {
    const action = duel.intent;
    const backs = duel.enemyHand.filter(c => c !== action).map(c =>
      `<div class="back" aria-label="Hidden card"><i>${icon('frost')}</i></div>`);
    backs.splice(1, 0, `<div class="revealed card" data-type="${action.type}" data-rarity="${action.rarity}">${face(action)}</div>`);
    byId('enemy-hand').innerHTML = backs.join('');
    byId('intent').innerHTML = `<div class="overline">Enemy Intent</div>
      <div>${action.name} <b>${icon(action.pierce ? 'Arcane' : 'Attack')}${action.damage} ${action.pierce ? 'Piercing' : 'DMG'}
      ${action.armor ? icon('Guard') + action.armor : ''}</b></div>`;
  }

  function renderChain() {
    const slots = Array.from({ length: 3 }, (_, i) => {
      const type = duel.chain[i];
      return `<span class="socket" data-type="${type || ''}">${type ? icon(type) : '<i></i>'}</span>`;
    });
    byId('combo').innerHTML = `<div class="ornament">Crownfire</div>
      <div class="chain">${slots.join('<em></em>')}</div>
      <div class="reward">3 distinct types <b>♦</b> 10 piercing</div>`;
  }

  function face(c) {
    const x = (c.art % 4) * 100 / 3, y = Math.floor(c.art / 4) * 100 / 3;
    return `<span class="illustration" style="background-position:${x}% ${y}%"></span>
      <span class="cost">${c.cost}</span>
      <span class="rarity" aria-label="${c.rarity}"></span>
      <span class="card-name">${c.name}</span>
      <span class="type">${icon(c.type)}${c.type}</span>
      <span class="description">${c.text.replace(/(\d+)/g, '<b>$1</b>')}</span>`;
  }

  function renderHand(dealing) {
    const hand = byId('hand');
    hand.replaceChildren();
    duel.hand.forEach((card, i) => {
      const el = document.createElement('button');
      el.className = 'card' + (dealing ? ' dealt' : '');
      el.dataset.type = card.type;
      el.dataset.rarity = card.rarity;
      el.setAttribute('aria-label', `${i + 1}. ${card.name}, ${card.type}, ${card.rarity}, costs ${card.cost}. ${card.text}`);
      el.setAttribute('aria-disabled', String(!Duel.canPlay(duel, i)));
      el.style.setProperty('--i', i);
      el.style.setProperty('--angle', 2.5 * (i - (duel.hand.length - 1) / 2) + 'deg');
      el.style.setProperty('--dip', 4 * (i - (duel.hand.length - 1) / 2) ** 2 + 'px');
      el.innerHTML = face(card) + `<kbd>${i + 1}</kbd>`;
      el.onclick = () => castPlayerCard(i);
      el.onmouseenter = el.onfocus = () => {
        if (canAct()) byId('hint').textContent = card.rarity + '  •  ' + Duel.preview(duel, i);
      };
      el.onmouseleave = el.onblur = () => { if (canAct()) normalHint(); };
      el.onanimationend = () => el.classList.remove('dealt');
      hand.append(el);
    });
  }

  function normalHint() {
    const exhausted = !duel.hand.some((_, i) => Duel.canPlay(duel, i));
    byId('hint').textContent = exhausted ? 'No playable cards  •  End your turn' :
      'Click a card or press 1–5 to play   •   H for help';
    byId('end').classList.toggle('ready', exhausted);
  }

  function renderBattle(dealing) {
    document.querySelector('.round').textContent = 'Round ' + String(duel.round).padStart(2, '0');
    document.querySelector('.mode-tag').textContent = level;
    renderHeroes();
    if (dealing) {
      renderEnemyHand();
      Sound.play('deal');
    }
    byId('turn').textContent = 'Your Turn';
    byId('energy').innerHTML = `<div class="orb">${icon('bolt')}${duel.energy}<small>/${duel.maxEnergy}</small></div>
      <div class="gems">${[1,2,3].map(n => `<i class="${duel.energy >= n ? 'lit' : ''}"></i>`).join('')}</div>Energy`;
    renderChain();
    renderHand(dealing);
    normalHint();
  }

  function chooseMode(button) {
    level = button.dataset.level;
    all('[data-level]').forEach(el => el.setAttribute('aria-pressed', String(el === button)));
    Sound.play('click');
  }

  function setAudio() {
    const on = Sound.toggle();
    byId('audio').setAttribute('aria-pressed', String(on));
    byId('audio').innerHTML = icon(on ? 'sound' : 'mute');
    if (on) Sound.play('click');
  }

  function guide() {
    Sound.play('click');
    byId('guide').showModal();
  }

  function keydown(event) {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    const key = event.key.toLowerCase();
    const open = document.querySelector('dialog[open]');
    if (key === 'm') return setAudio();
    if (open) {
      if (key === 'h' && open.id === 'guide') open.close();
      return;
    }
    if (busy) return;
    if (key === 'h') guide();
    else if (canAct()) {
      if (key === 'escape') {
        event.preventDefault();
        byId('menu').showModal();
      }
      else if (key === ' ') { event.preventDefault(); resolveFrostKingTurn(); }
      else if (/^[1-5]$/.test(key)) castPlayerCard(Number(key) - 1);
    } else if (key === 'enter' && document.activeElement === document.body) startDuel();
    else if (stage.dataset.view === 'title' && /^[1-3]$/.test(key)) chooseMode(all('[data-level]')[Number(key) - 1]);
  }

  function icon(name) {
    const paths = {
      phoenix: 'M50 93 42 65 31 75 36 59 14 69 27 50 7 41 24 41 2 16 34 27 44 44 42 31 48 21 46 12 61 21 51 26 56 45 66 27 98 16 76 41 93 41 73 50 86 69 64 59 69 75 58 65ZM25 30 39 49 31 35ZM75 30 61 49 69 35ZM50 53 46 60 50 74 54 60Z',
      frost: 'M50 0 56 21 68 13 55 34 55 41 70 33 87 14 81 32 99 32 64 50 99 68 81 68 87 86 70 67 55 59 55 66 68 87 56 79 50 100 44 79 32 87 45 66 45 59 30 67 13 86 19 68 1 68 36 50 1 32 19 32 13 14 30 33 45 41 45 34 32 13 44 21Z',
      Guard: 'M12 14 50 3 88 14 85 57 Q82 78 50 97 Q18 78 15 57ZM50 16 26 24 29 56 Q30 67 50 82Z',
      Attack: 'M94 6 86 33 45 68 58 83 52 89 34 76 17 95 5 83 24 66 11 48 17 42 32 55 67 14Z',
      Heal: 'M36 7H64V36H93V64H64V93H36V64H7V36H36Z',
      Arcane: 'M50 0 62 35 97 50 62 65 50 100 38 65 3 50 38 35ZM50 29 43 50 50 71 57 50Z',
      heart: 'M50 92 13 55C-13 22 23-9 50 20 77-9 113 22 87 55Z',
      bolt: 'M57 1 11 56H42L32 99 89 37H56L70 1Z',
      book: 'M5 14Q30 8 50 22 70 8 95 14V85Q70 79 50 92 30 79 5 85ZM15 24V73Q30 71 45 79V31Q30 21 15 24ZM85 24Q70 21 55 31V79Q70 71 85 73Z',
      sound: 'M5 33H24L49 11V89L24 67H5ZM58 34Q75 50 58 66L65 73Q90 50 65 27ZM72 19Q101 50 72 81L79 88Q116 50 79 12Z',
      mute: 'M5 33H24L49 11V89L24 67H5ZM60 40 67 33 78 44 89 33 96 40 85 51 96 62 89 69 78 58 67 69 60 62 71 51Z',
      restart: 'M11 8 24 21A40 40 0 1 1 11 62L22 59A29 29 0 1 0 32 30L44 42H11Z',
      swords: 'M3 1 23 7 70 58 85 48 90 54 79 70 98 87 87 98 70 79 54 90 48 85 58 70 7 23ZM97 1 93 23 64 50 52 38 77 7ZM37 55 46 65 29 81 13 98 2 87 21 70 10 54 15 48 30 58Z'
    };
    return `<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${paths[name]}"/></svg>`;
  }

  function fitBoard() {
    const scale = Math.min(innerWidth / 1280, innerHeight / 800);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }

  all('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
  all('[data-level]').forEach(el => el.onclick = () => chooseMode(el));
  all('[data-guide]').forEach(el => el.onclick = guide);
  all('[data-close]').forEach(el => el.onclick = () => el.closest('dialog').close());
  all('[data-home]').forEach(el => el.onclick = () => {
    byId('menu').close();
    showView('title');
  });
  document.querySelector('.types').innerHTML = ['Attack','Guard','Heal','Arcane'].map(type =>
    `<span data-type="${type}">${icon(type)}${type}</span>`).join('');
  byId('start').onclick = byId('again').onclick = startDuel;
  byId('end').onclick = resolveFrostKingTurn;
  byId('restart').onclick = () => byId('menu').showModal();
  byId('reset').onclick = () => { byId('menu').close(); startDuel(); };
  byId('audio').onclick = setAudio;
  addEventListener('resize', fitBoard);
  addEventListener('keydown', keydown);
  fitBoard();
  showView('title');
})();
