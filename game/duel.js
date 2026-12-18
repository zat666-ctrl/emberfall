// The duel has no timers, DOM or animation state. A turn resolves one visible intent.
globalThis.Duel = (() => {
  const difficulties = {
    Ember:   { life: 84,  might: 11, shield: 4 },
    Blaze:   { life: 116, might: 16, shield: 6 },
    Inferno: { life: 128, might: 18, shield: 8 },
  };

  function card(art, name, type, rarity, cost, text, effects) {
    return Object.freeze({ art, name, type, rarity, cost, text,
      damage: 0, armor: 0, heal: 0, pierce: false, ...effects });
  }

  const deck = [
    card(0, 'Cinder Edge', 'Attack', 'Rare', 1, 'Deal 7 damage.', { damage: 7 }),
    card(1, 'Frost Ward', 'Guard', 'Common', 1, 'Gain 9 armor.', { armor: 9 }),
    card(2, 'Ashwing', 'Attack', 'Legendary', 2, 'Deal 14 damage. Heal 3.', { damage: 14, heal: 3 }),
    card(3, 'Life Dew', 'Heal', 'Common', 1, 'Heal 7 HP.', { heal: 7 }),
    card(4, 'Void Spark', 'Arcane', 'Epic', 1, 'Deal 5 piercing damage.', { damage: 5, pierce: true }),
    card(5, 'Starfall', 'Attack', 'Epic', 2, 'Deal 12 piercing damage.', { damage: 12, pierce: true }),
    card(6, 'Ice Titan', 'Guard', 'Epic', 2, 'Gain 12 armor. Deal 5 damage.', { armor: 12, damage: 5 }),
    card(7, 'Heartwood', 'Heal', 'Rare', 2, 'Heal 10 HP. Gain 6 armor.', { heal: 10, armor: 6 }),
    card(8, 'Drakefire', 'Attack', 'Legendary', 2, 'Deal 12 damage. +6 if armored.', { damage: 12, armoredBonus: 6 }),
    card(9, 'Twinsteel', 'Guard', 'Rare', 1, 'Gain 5 armor. Deal 3 damage.', { armor: 5, damage: 3 }),
    card(10, 'Time Slip', 'Arcane', 'Rare', 0, 'Deal 2 piercing damage.', { damage: 2, pierce: true }),
    card(11, 'Dawn Stag', 'Heal', 'Epic', 1, 'Heal 4 HP. Deal 3 damage.', { heal: 4, damage: 3 }),
  ];

  function drawHand(random) {
    // Offer four different paths to Crownfire, and a fifth card for a second cycle.
    const hand = [];
    for (const type of ['Attack', 'Guard', 'Heal', 'Arcane', null]) {
      const pool = deck.filter(c => (!type || type === c.type) && !hand.includes(c));
      hand.push(pool[Math.floor(random() * pool.length)]);
    }
    for (let i = hand.length - 1; i > 0; --i) {
      const j = Math.floor(random() * (i + 1));
      [hand[i], hand[j]] = [hand[j], hand[i]];
    }
    return hand;
  }

  function winterCourt(level, round) {
    const { might, shield } = difficulties[level];
    // Rising cold eventually overcomes any healing loop.
    const power = might + Math.max(0, round - 6);
    return [
      card(12, 'Frostbite', 'Attack', 'Common', 1, `Deal ${power} damage.`, { damage: power }),
      card(13, 'Ice Lance', 'Attack', 'Epic', 3, `Deal ${power + 5} damage.`, { damage: power + 5 }),
      card(14, 'Nightfall', 'Arcane', 'Rare', 2, `Deal ${power - 3} piercing damage.`, { damage: power - 3, pierce: true }),
      card(15, 'Winter Crown', 'Guard', 'Legendary', 2, `Deal ${power - 2} damage. Gain ${shield} armor.`, { damage: power - 2, armor: shield }),
    ];
  }

  function chooseIntent(s) {
    // The king cannot repeat his last spell. He picks before the first player action.
    const choices = s.enemyHand.filter(c => c.art !== s.lastIntent?.art);
    const canPierce = s.hand.some(c => c.pierce && c.damage > 4);
    const bestGuard = Math.max(...s.hand.map(c => c.armor));
    const weights = choices.map(c => {
      if (s.level === 'Ember') return c.cost === 3 ? 1 : 3;
      if (c.armor) return canPierce ? 1 : 4;
      if (c.pierce) return bestGuard >= 9 || s.hp <= c.damage ? 4 : 1;
      if (s.level === 'Inferno' && c.damage >= s.hp) return 8;
      return c.cost === 3 ? 4 : 2;
    });
    let roll = s.random() * weights.reduce((a, b) => a + b, 0);
    return choices.find((_, i) => (roll -= weights[i]) < 0) ?? choices.at(-1);
  }

  function create(level = 'Blaze', random = Math.random) {
    const life = difficulties[level].life;
    const s = {
      level, random, round: 1, winner: null,
      hp: 50, maxHp: 50, armor: 0, enemyHp: life, enemyMaxHp: life, enemyArmor: 0,
      energy: 3, maxEnergy: 3, hand: deck.slice(0, 5), chain: [],
      enemyHand: winterCourt(level, 1), lastIntent: null,
      stats: { damage: 0, blocked: 0, healed: 0, cards: 0, bursts: 0 },
    };
    s.intent = s.enemyHand[0];
    return s;
  }

  function canPlay(s, index) {
    return !s.winner && Number.isInteger(index) && index >= 0 &&
      index < s.hand.length && s.hand[index].cost <= s.energy;
  }

  function resolveCrownfire(chain, type) {
    if (chain.includes(type)) return { chain: [type], burst: 0, reset: true };
    if (chain.length === 2) return { chain: [], burst: 10, reset: false };
    return { chain: [...chain, type], burst: 0, reset: false };
  }

  function resolveCard(s, c) {
    const crown = resolveCrownfire(s.chain, c.type);
    const hit = c.damage + (s.armor ? c.armoredBonus ?? 0 : 0);
    const blocked = c.pierce ? 0 : Math.min(hit, s.enemyArmor);
    const normal = Math.min(s.enemyHp, hit - blocked);
    const damage = Math.min(s.enemyHp, normal + crown.burst);
    return { ...crown, normal, damage, blocked, healed: Math.min(c.heal, s.maxHp - s.hp) };
  }

  function preview(s, index) {
    if (!canPlay(s, index)) return s.winner ? 'Duel finished' : 'Not enough energy';
    const c = s.hand[index];
    const effect = resolveCard(s, c);
    const parts = [];
    if (effect.normal) parts.push(`${effect.normal} damage`);
    if (effect.blocked) parts.push(`${effect.blocked} blocked`);
    if (c.armor) parts.push(`+${c.armor} armor`);
    if (effect.healed) parts.push(`+${effect.healed} HP`);
    else if (c.heal && parts.length === 0) parts.push('Full HP');
    if (effect.burst) parts.push('+10 Crownfire');
    if (effect.reset) parts.push('Chain resets');
    return parts.join(' · ');
  }

  function play(s, index) {
    if (!canPlay(s, index)) return false;
    const [c] = s.hand.splice(index, 1);
    const effect = resolveCard(s, c);
    s.energy -= c.cost;
    s.armor += c.armor;
    s.hp += effect.healed;
    s.enemyArmor -= effect.blocked;
    s.enemyHp -= effect.damage;
    s.chain = effect.chain;
    s.stats.cards++;
    s.stats.damage += effect.damage;
    s.stats.healed += effect.healed;
    if (effect.burst) s.stats.bursts++;
    if (s.enemyHp === 0) s.winner = 'player';
    return true;
  }

  function endTurn(s) {
    if (s.winner) return false;
    const c = s.intent;
    const blocked = c.pierce ? 0 : Math.min(s.armor, c.damage);
    s.lastIntent = c;
    s.hp = Math.max(0, s.hp - c.damage + blocked);
    s.stats.blocked += blocked;
    s.armor = 0;
    s.enemyArmor = c.armor;
    if (s.hp === 0) {
      s.winner = 'cpu';
      return true;
    }
    s.round++;
    s.energy = s.maxEnergy;
    s.hand = drawHand(s.random);
    s.enemyHand = winterCourt(s.level, s.round);
    s.intent = chooseIntent(s);
    return true;
  }

  return Object.freeze({ create, canPlay, play, preview, endTurn });
})();
