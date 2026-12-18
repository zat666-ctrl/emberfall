import test from 'node:test';
import assert from 'node:assert/strict';
import '../game/duel.js';

const { create, play, canPlay, preview, endTurn } = globalThis.Duel;

function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function cast(s, art) {
  const index = s.hand.findIndex(c => c.art === art);
  assert.equal(play(s, index), true);
}

test('The opening hand can charge Crownfire, block, then refresh', () => {
  const s = create('Blaze', seeded(1));
  assert.deepEqual(s.hand.map(c => c.art), [0, 1, 2, 3, 4]);
  assert.equal(s.enemyHand.length, 4);
  assert.ok(s.enemyHand.includes(s.intent));
  const intent = s.intent;
  cast(s, 0);
  cast(s, 1);
  assert.deepEqual(s.chain, ['Attack', 'Guard']);
  const before = JSON.stringify(s);
  assert.match(preview(s, 2), /5 damage.*10 Crownfire/);
  assert.equal(JSON.stringify(s), before);
  cast(s, 4);
  assert.deepEqual(s.chain, []);
  assert.equal(s.energy, 0);
  assert.equal(s.armor, 9);
  assert.equal(s.stats.bursts, 1);
  assert.equal(s.stats.damage, 22);
  assert.equal(s.enemyHp, s.enemyMaxHp - 22);
  assert.equal(endTurn(s), true);
  assert.equal(s.lastIntent, intent);
  assert.equal(s.hp, s.maxHp - intent.damage + 9);
  assert.equal(s.armor, 0);
  assert.equal(s.stats.blocked, 9);
  assert.equal(s.hand.length, 5);
  assert.equal(s.energy, 3);
  assert.equal(s.round, 2);
});

test('Crownfire spans rounds, resets on repetition and pierces armor', () => {
  const s = create('Blaze', seeded(7));
  const opening = s.hand.slice();
  cast(s, 0);
  cast(s, 1);
  endTurn(s);
  assert.deepEqual(s.chain, ['Attack', 'Guard']);
  s.hand = opening;
  assert.match(preview(s, 0), /resets/);
  cast(s, 0);
  assert.deepEqual(s.chain, ['Attack']);
  cast(s, 3);
  s.enemyArmor = 20;
  const before = s.enemyHp;
  cast(s, 1);
  assert.equal(s.enemyHp, before - 10);
  assert.equal(s.enemyArmor, 20);
  assert.equal(s.stats.bursts, 1);
});

test('Armor expires, normal attacks break armor and piercing bypasses it on both sides', () => {
  const s = create('Blaze', seeded(7));
  s.enemyArmor = 8;
  cast(s, 0);
  assert.equal(s.enemyArmor, 1);
  assert.equal(s.enemyHp, s.enemyMaxHp);
  cast(s, 4);
  assert.equal(s.enemyArmor, 1);
  assert.equal(s.enemyHp, s.enemyMaxHp - 5);
  cast(s, 1);
  s.intent = s.enemyHand.find(c => c.pierce);
  endTurn(s);
  assert.equal(s.hp, s.maxHp - s.lastIntent.damage);
  assert.equal(s.stats.blocked, 0);
  assert.equal(s.armor, 0);
  assert.equal(s.enemyArmor, 0);
  s.intent = s.enemyHand.find(c => c.armor);
  endTurn(s);
  assert.equal(s.enemyArmor, s.lastIntent.armor);
  endTurn(s);
  assert.equal(s.enemyArmor, 0);
});

test('Healing, lethal damage and stats are capped at actual HP', () => {
  const s = create('Ember');
  s.hp -= 5;
  cast(s, 3);
  assert.equal(s.hp, s.maxHp);
  assert.equal(s.stats.healed, 5);
  s.enemyHp = 1;
  cast(s, 2);
  assert.equal(s.stats.healed, 5);
  assert.equal(s.stats.damage, 1);
  assert.equal(s.enemyHp, 0);
  assert.equal(s.winner, 'player');
  assert.equal(endTurn(s), false);
  assert.equal(s.round, 1);
});

test('Illegal actions leave the board untouched, even after a loss', () => {
  const s = create('Inferno', seeded(12));
  cast(s, 2);
  cast(s, 0);
  for (const i of [-1, 0, 2.5, 3, '1', null, NaN]) {
    const before = JSON.stringify(s);
    assert.equal(canPlay(s, i), false);
    assert.equal(play(s, i), false);
    assert.equal(JSON.stringify(s), before);
  }
  while (!s.winner && s.round < 50) endTurn(s);
  assert.equal(s.winner, 'cpu');
  assert.equal(s.hp, 0);
  assert.equal(play(s, 0), false);
  assert.equal(endTurn(s), false);
  assert.equal(create().winner, null);
});

test('Free spells and the armored Drakefire combo reward careful sequencing', () => {
  const s = create('Blaze', seeded(96));
  const cards = new Map(s.hand.map(c => [c.art, c]));
  for (let i = 0; i < 40; ++i) {
    s.hp = s.maxHp;
    endTurn(s);
    for (const c of s.hand) cards.set(c.art, c);
    if (cards.size === 12) break;
  }
  assert.equal(cards.size, 12);
  s.enemyArmor = 0;
  s.hand = [cards.get(1), cards.get(8), cards.get(10)];
  assert.match(preview(s, 1), /12 damage/);
  cast(s, 1);
  assert.match(preview(s, 0), /18 damage/);
  cast(s, 8);
  assert.equal(s.energy, 0);
  cast(s, 10);
  assert.equal(s.stats.damage, 18 + 2 + 10);
  assert.equal(s.energy, 0);
});

test('A playable strategy can win on every level and a passive one always loses', () => {
  for (const level of ['Ember', 'Blaze', 'Inferno']) {
    let wins = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = create(level, seeded(seed));
      while (!s.winner && s.round < 50) {
        assert.ok(s.enemyHand.includes(s.intent));
        assert.notEqual(s.intent.art, s.lastIntent?.art);
        assert.equal(new Set(s.hand.map(c => c.art)).size, 5);
        assert.equal(new Set(s.hand.map(c => c.type)).size, 4);
        for (const c of [...s.hand, ...s.enemyHand]) assert.ok(c.text.length <= 35);
        // Play one of each type when possible, favoring efficient defense.
        while (!s.winner) {
          let best = -1;
          let score = -Infinity;
          s.hand.forEach((c, i) => {
            if (!canPlay(s, i)) return;
            const guard = s.intent.pierce ? 0 : Math.min(c.armor, Math.max(0, s.intent.damage - s.armor));
            const heal = Math.min(c.heal, s.maxHp - s.hp);
            const combo = s.chain.includes(c.type) ? -3 : 3;
            const value = (c.damage + combo + 1.2 * (heal + guard)) / Math.max(0.1, c.cost);
            if (value > score) { best = i; score = value; }
          });
          if (best === -1) break;
          play(s, best);
        }
        endTurn(s);
      }
      assert.ok(s.winner);
      assert.equal(s.stats.damage, s.enemyMaxHp - s.enemyHp);
      if (s.winner === 'player') wins++;
      const idle = create(level, seeded(seed));
      while (!idle.winner && idle.round < 50) endTurn(idle);
      assert.equal(idle.winner, 'cpu');
    }
    assert.ok(wins > 0, level);
  }
});
