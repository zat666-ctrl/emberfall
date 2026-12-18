// The two courts share a D pedal. Fire rises, frost falls.
globalThis.Sound = (() => {
  let context, bus, noise;
  let enabled = true;

  function prepare(name) {
    if (!context) {
      if (name !== 'start' && name !== 'click') return false;
      if (!globalThis.AudioContext || globalThis.navigator?.userActivation?.isActive === false) return false;
      context = new AudioContext();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    if (!bus) {
      bus = context.createGain();
      bus.gain.value = 0.28;
      bus.connect(context.destination);
    }
    return true;
  }

  function strike(source, output, at, length, level) {
    const voice = context.createGain();
    voice.gain.setValueAtTime(0, at);
    voice.gain.linearRampToValueAtTime(level, at + 0.008);
    voice.gain.exponentialRampToValueAtTime(0.0001, at + length);
    output.connect(voice).connect(bus);
    source.start(at);
    source.stop(at + length);
  }

  function flutter(at, pitch, length) {
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const brush = context.createBufferSource();
    brush.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(pitch, at);
    filter.frequency.exponentialRampToValueAtTime(pitch / 4, at + length);
    brush.connect(filter);
    strike(brush, filter, at, length, 0.32);
  }

  function cue(name) {
    const now = context.currentTime;
    function tone(hz, delay, length, level, end = hz, type = 'sine') {
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, now + delay);
      osc.frequency.exponentialRampToValueAtTime(end, now + delay + length * 0.7);
      strike(osc, osc, now + delay, length, level);
    }
    function chime(notes, spacing, length) {
      notes.forEach((hz, i) => tone(hz, i * spacing, length, 0.29, hz, 'triangle'));
    }
    switch (name) {
      case 'click': tone(880, 0, 0.09, 0.18, 587); break;
      case 'start': chime([147, 220, 294, 440], 0.085, 0.85); break;
      case 'deal':
        for (let i = 0; i < 5; i++) flutter(now + i * 0.048, 2600 + i * 280, 0.1);
        break;
      case 'Attack':
        flutter(now, 4400, 0.21);
        tone(196, 0.055, 0.35, 0.82, 42, 'triangle');
        break;
      case 'Guard': chime([147, 587, 880], 0.018, 0.52); break;
      case 'Heal': chime([440, 554, 659, 880], 0.075, 0.68); break;
      case 'Arcane':
        tone(147, 0, 0.55, 0.36, 588);
        tone(220, 0, 0.55, 0.26, 880);
        break;
      case 'cpu':
        chime([1175, 880, 587], 0.045, 0.4);
        tone(147, 0.1, 0.5, 0.61, 49);
        break;
      case 'burst':
        flutter(now, 1900, 0.25);
        tone(110, 0, 0.8, 0.68, 55);
        chime([294, 440, 587, 880, 1175], 0.042, 0.82);
        break;
      case 'victory': chime([147, 220, 294, 370, 440, 587, 880], 0.135, 1.55); break;
      case 'defeat': chime([294, 262, 220, 175, 147, 73.4], 0.19, 1.65); break;
    }
  }

  function play(name) {
    try {
      if (enabled && prepare(name)) cue(name);
    } catch {
      // A browser may deny audio even after a user gesture. Keep the duel playable.
    }
  }

  function toggle() {
    enabled = !enabled;
    if (!enabled && bus) {
      bus.disconnect();
      bus = null;
    }
    return enabled;
  }

  return { play, toggle, get enabled() { return enabled; } };
})();
