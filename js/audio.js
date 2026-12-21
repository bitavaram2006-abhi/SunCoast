window.SC = window.SC || {};

SC.Audio = (() => {
  let ctx = null;
  let master = null;
  let initialized = false;
  let volume = 0.65;

  let engineOsc = null, engineSub = null, engineGain = null;
  let tireGain = null;
  let rainGain = null, oceanGain = null, cityGain = null;
  let sirenOsc = null, sirenGain = null;
  let radioTimer = null;
  let radioIdx = 0;
  let radioStep = 0;

  function makeNoiseBuffer(seconds = 2) {
    const sr = ctx.sampleRate;
    const len = sr * seconds;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);

    // Engine loop
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineSub = ctx.createOscillator();
    engineSub.type = 'triangle';
    engineSub.frequency.value = 28;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engFilter);
    engineSub.connect(engFilter);
    engFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineSub.start();

    // Shared noise buffer for tires, rain, ocean, city
    const noiseBuf = makeNoiseBuffer(2);

    // Tire screech
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = noiseBuf;
    tireSrc.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1450;
    tireFilter.Q.value = 4.5;
    tireGain = ctx.createGain();
    tireGain.gain.value = 0;
    tireSrc.connect(tireFilter);
    tireFilter.connect(tireGain);
    tireGain.connect(master);
    tireSrc.start();

    // Rain ambience
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1900;
    rainFilter.Q.value = 0.5;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();

    // Ocean surf ambience
    const oceanSrc = ctx.createBufferSource();
    oceanSrc.buffer = noiseBuf;
    oceanSrc.loop = true;
    const oceanFilter = ctx.createBiquadFilter();
    oceanFilter.type = 'lowpass';
    oceanFilter.frequency.value = 380;
    oceanGain = ctx.createGain();
    oceanGain.gain.value = 0.02;
    oceanSrc.connect(oceanFilter);
    oceanFilter.connect(oceanGain);
    oceanGain.connect(master);
    oceanSrc.start();

    // Distant city hum
    const citySrc = ctx.createBufferSource();
    citySrc.buffer = noiseBuf;
    citySrc.loop = true;
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = 'lowpass';
    cityFilter.frequency.value = 180;
    cityGain = ctx.createGain();
    cityGain.gain.value = 0.035;
    citySrc.connect(cityFilter);
    cityFilter.connect(cityGain);
    cityGain.connect(master);
    citySrc.start();

    // Police siren
    sirenOsc = ctx.createOscillator();
    sirenOsc.type = 'triangle';
    sirenOsc.frequency.value = 720;
    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    sirenOsc.connect(sirenGain);
    sirenGain.connect(master);
    sirenOsc.start();

    initialized = true;
  }

  function setVolume(v) {
    volume = SC.Utils.clamp(v, 0, 1);
    if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
  }

  function update({ inVehicle, speedRatio, drifting, isRaining, nearOcean, wanted, inside, time }) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const indoorDamp = inside ? 0.35 : 1.0;

    if (inVehicle) {
      const freq = 52 + speedRatio * 145 + (Math.sin(time * 30) * 1.5);
      engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
      engineSub.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
      engineGain.gain.setTargetAtTime(0.08 + speedRatio * 0.09, now, 0.06);
      tireGain.gain.setTargetAtTime(drifting ? 0.09 : 0, now, 0.04);
    } else {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      tireGain.gain.setTargetAtTime(0, now, 0.06);
    }

    rainGain.gain.setTargetAtTime(isRaining ? 0.14 * indoorDamp : 0, now, 0.35);
    const waveLfo = 0.7 + 0.3 * Math.sin(time * 0.45);
    oceanGain.gain.setTargetAtTime(nearOcean * 0.09 * waveLfo * indoorDamp, now, 0.25);
    cityGain.gain.setTargetAtTime(0.04 * indoorDamp, now, 0.3);

    if (wanted > 0) {
      const wail = 640 + Math.sin(time * 3.8) * 260;
      sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
      sirenGain.gain.setTargetAtTime(0.04 * indoorDamp, now, 0.15);
    } else {
      sirenGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  function playTone(freq, dur, type = 'sine', gainVal = 0.12, endFreq = null) {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(master);
    o.start(now); o.stop(now + dur + 0.02);
  }

  function footstep(surface = 'concrete') {
    const base = surface === 'wood' ? 140 : (surface === 'sand' ? 95 : 190);
    playTone(base + Math.random() * 55, 0.055, 'triangle', 0.045, 55);
  }

  function horn() {
    playTone(392, 0.26, 'sawtooth', 0.075);
    playTone(493.88, 0.26, 'sawtooth', 0.055);
  }

  function door(open = true) {
    playTone(open ? 180 : 120, 0.14, 'triangle', 0.12, open ? 320 : 62);
  }

  function crash(intensity = 0.6) {
    playTone(110, 0.22, 'sawtooth', Math.min(0.22, 0.08 + intensity * 0.12), 34);
  }

  function uiClick() {
    playTone(620, 0.05, 'sine', 0.06, 880);
  }

  function npcGreet() {
    playTone(520, 0.08, 'sine', 0.065, 680);
  }

  function punch() {
    playTone(135, 0.09, 'triangle', 0.16, 48);
    playTone(210, 0.04, 'sawtooth', 0.06, 90);
  }

  function gunshot(kind = 'pistol') {
    if (!initialized || !ctx) return;
    const now = ctx.currentTime;
    const dur = kind === 'shotgun' ? 0.24 : (kind === 'smg' ? 0.075 : 0.13);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.8);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'shotgun' ? 1100 : (kind === 'smg' ? 2400 : 1800);
    const g = ctx.createGain();
    g.gain.value = kind === 'shotgun' ? 0.28 : (kind === 'smg' ? 0.13 : 0.2);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(now);
    playTone(kind === 'shotgun' ? 95 : 170, dur * 0.65, 'sawtooth', 0.1, 38);
  }

  function cashPickup() {
    playTone(660, 0.07, 'sine', 0.09, 880);
    setTimeout(() => playTone(990, 0.12, 'sine', 0.09, 1320), 65);
  }

  function busted() {
    playTone(260, 0.35, 'sawtooth', 0.12, 130);
    setTimeout(() => playTone(185, 0.55, 'sawtooth', 0.13, 92), 200);
  }

  function cycleRadio() {
    init();
    radioIdx = (radioIdx + 1) % SC.CONFIG.RADIO_STATIONS.length;
    if (radioTimer) { clearInterval(radioTimer); radioTimer = null; }
    const st = SC.CONFIG.RADIO_STATIONS[radioIdx];
    if (st.bpm > 0) {
      const interval = (60 / st.bpm / 2) * 1000;
      const scale = [0, 3, 5, 7, 10, 12];
      radioStep = 0;
      radioTimer = setInterval(() => {
        if (!initialized || !ctx) return;
        const note = scale[(radioStep * 2 + (radioStep % 3)) % scale.length];
        const f = st.root * Math.pow(2, note / 12);
        if (radioStep % 2 === 0) playTone(f * 0.5, 0.2, 'sawtooth', 0.022, f * 0.49);
        playTone(f * (radioStep % 4 === 0 ? 2 : 1), 0.14, 'triangle', 0.018);
        if (radioStep % 4 === 0) playTone(95, 0.09, 'sine', 0.065, 36);
        radioStep++;
      }, interval);
    }
    return st.name;
  }

  function stopRadio() {
    if (radioTimer) { clearInterval(radioTimer); radioTimer = null; }
    radioIdx = 0;
  }

  return { init, setVolume, update, footstep, horn, door, crash, uiClick, npcGreet, punch, gunshot, cashPickup, busted, cycleRadio, stopRadio };
})();
