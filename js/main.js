window.SC = window.SC || {};

SC.Main = (() => {
  let renderer, scene, camera;
  let mode = 'loading'; // loading | menu | playing | paused | map | char | settings | controls
  let prevOverlayReturn = 'menu';
  let elapsed = 0;
  let lastTime = performance.now();
  let fpsSmooth = 60;

  let wanted = 0;
  let wantedTimer = 0;
  let arrestProgress = 0;
  let statusFreezeTimer = 0;
  let fireHeld = false;
  let timeMode = '17.8'; // 'auto' or numeric string
  let weather = 'clear'; // clear | rain | fog
  let activePrompt = null;
  let draggingLook = false;
  let lastMouseX = 0, lastMouseY = 0;

  const keys = {};

  function saveGame() {
    const p = SC.Player.state;
    const ok = SC.Save.save({
      x: p.x, y: p.y, z: p.z, yaw: p.yaw,
      cash: p.cash, health: p.health,
      time: SC.World.getTime(),
      weather,
      stats: p.stats,
      visited: SC.Interiors.buildings.filter(b => b.visited).map(b => b.id)
    });
    if (ok) SC.UI.toast('Game saved to browser storage.');
  }

  function loadGame() {
    const data = SC.Save.load();
    if (!data) return false;
    if (SC.Player.state.inVehicle) SC.Vehicles.exitVehicle(SC.Player.state);
    SC.Player.setPosition(data.x || -120, 0, data.z || -101, data.yaw || 0);
    SC.Player.state.cash = data.cash ?? 2500;
    SC.Player.state.health = data.health ?? 100;
    SC.Player.state.stats = data.stats || { vehiclesDriven: 0, npcsMet: 0 };
    if (typeof data.time === 'number') SC.World.setTime(data.time);
    if (data.weather) weather = data.weather;
    if (Array.isArray(data.visited)) {
      SC.Interiors.buildings.forEach(b => { b.visited = data.visited.includes(b.id); });
    }
    return true;
  }

  function addWanted(delta) {
    wanted = SC.Utils.clamp(wanted + delta, 0, 5);
    wantedTimer = 20;
  }

  function flashDamage() {
    const df = document.getElementById('damage-flash');
    if (!df) return;
    df.style.opacity = '0.85';
    setTimeout(() => { df.style.opacity = '0'; }, 160);
  }

  function triggerArrest() {
    if (statusFreezeTimer > 0) return;
    const p = SC.Player.state;
    const fine = SC.CONFIG.ARREST_FINE;
    p.cash = Math.max(0, p.cash - fine);
    p.stats.arrests = (p.stats.arrests || 0) + 1;
    p.health = 100;
    wanted = 0;
    arrestProgress = 0;
    if (p.inVehicle) SC.Vehicles.exitVehicle(p);
    SC.Audio.busted();
    SC.UI.showStatus('BUSTED', `Arrested by SCPD & sent to Jail • Bail: -$${fine}`, 'busted');
    statusFreezeTimer = 2.6;
    setTimeout(() => {
      const pd = SC.CONFIG.POLICE_STATION;
      SC.Player.setPosition(pd.spawnX, 0, pd.spawnZ, pd.yaw);
      SC.UI.hideStatus();
      SC.UI.toast(`Released from SCPD Jail (-$${fine} bail)`);
    }, 2500);
  }

  function triggerWasted() {
    if (statusFreezeTimer > 0) return;
    const p = SC.Player.state;
    const fine = SC.CONFIG.HOSPITAL_FINE;
    p.cash = Math.max(0, p.cash - fine);
    p.health = 100;
    wanted = 0;
    arrestProgress = 0;
    if (p.inVehicle) SC.Vehicles.exitVehicle(p);
    SC.Audio.busted();
    SC.UI.showStatus('WASTED', `Medical Recovery • Hospital Bill: -$${fine}`, 'wasted');
    statusFreezeTimer = 2.6;
    setTimeout(() => {
      const h = SC.CONFIG.HOSPITAL;
      SC.Player.setPosition(h.spawnX, 0, h.spawnZ, h.yaw);
      SC.UI.hideStatus();
      SC.UI.toast(`Discharged from Suncoast Hospital (-$${fine})`);
    }, 2500);
  }

  function damagePlayer(amount) {
    if (statusFreezeTimer > 0) return;
    SC.Player.state.health = Math.max(0, SC.Player.state.health - amount);
    flashDamage();
    if (SC.Player.state.health <= 0) triggerWasted();
  }

  function toggleOverlay(target) {
    SC.UI.els['pause-menu'].classList.add('hidden');
    SC.UI.els['char-menu'].classList.add('hidden');
    SC.UI.els['map-menu'].classList.add('hidden');
    SC.UI.els['settings-menu'].classList.add('hidden');
    SC.UI.els['controls-menu'].classList.add('hidden');

    if (target === 'playing') {
      mode = 'playing';
      SC.UI.showHUD();
    } else if (target === 'paused') {
      mode = 'paused';
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.els['pause-menu'].classList.remove('hidden');
    } else if (target === 'char') {
      mode = 'char';
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.updateCharMenu(SC.Player.state, wanted);
      SC.UI.els['char-menu'].classList.remove('hidden');
    } else if (target === 'map') {
      mode = 'map';
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.renderWorldMap();
      SC.UI.els['map-menu'].classList.remove('hidden');
    } else if (target === 'settings') {
      prevOverlayReturn = mode === 'menu' ? 'menu' : 'paused';
      mode = 'settings';
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.els['settings-menu'].classList.remove('hidden');
    } else if (target === 'controls') {
      prevOverlayReturn = mode === 'menu' ? 'menu' : 'paused';
      mode = 'controls';
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.els['controls-menu'].classList.remove('hidden');
    } else if (target === 'menu') {
      mode = 'menu';
      SC.Audio.stopRadio();
      if (document.pointerLockElement) document.exitPointerLock();
      SC.UI.showMenu(!!SC.Save.load());
    }
  }

  function applySettings() {
    const els = SC.UI.els;
    const presetKey = els['set-quality'].value;
    const preset = SC.CONFIG.QUALITY_PRESETS[presetKey] || SC.CONFIG.QUALITY_PRESETS.high;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
    SC.World.setShadowQuality(preset);

    const pedRatio = parseInt(els['set-ped-density'].value, 10) / 100;
    const trafRatio = parseInt(els['set-traffic-density'].value, 10) / 100;
    SC.Pedestrians.setDensity(pedRatio);
    SC.Vehicles.setTrafficDensity(trafRatio);

    SC.Player.state.sensitivity = parseFloat(els['set-sensitivity'].value);
    SC.Player.state.invertY = !!els['set-invert-y'].checked;
    SC.Audio.setVolume(parseInt(els['set-volume'].value, 10) / 100);

    timeMode = els['set-time-preset'].value;
    if (timeMode !== 'auto') SC.World.setTime(parseFloat(timeMode));
    weather = els['set-weather'].value;

    SC.UI.toast(`Settings applied (${presetKey.toUpperCase()} preset)`);
  }

  function handleInteract() {
    if (!activePrompt) return;
    if (activePrompt.kind === 'door') {
      const open = SC.Interiors.toggleDoor(activePrompt.target);
      SC.UI.toast(open ? 'Door opened' : 'Door closed');
    } else if (activePrompt.kind === 'vehicle') {
      SC.Vehicles.enterVehicle(activePrompt.target, SC.Player.state);
    } else if (activePrompt.kind === 'npc') {
      const npc = activePrompt.target;
      SC.Audio.npcGreet();
      SC.UI.showDialogue(npc.name, npc.line);
      if (!npc.talked) {
        npc.talked = true;
        SC.Player.state.stats.npcsMet++;
      }
    }
  }

  function bindEvents() {
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (mode !== 'menu' && mode !== 'settings') e.preventDefault();
      }

      if (e.code === 'Escape') {
        if (mode === 'playing') toggleOverlay('paused');
        else if (['paused', 'map', 'char'].includes(mode)) toggleOverlay('playing');
        else if (['settings', 'controls'].includes(mode)) toggleOverlay(prevOverlayReturn);
        return;
      }
      if (mode === 'playing') {
        if (e.code === 'KeyE') handleInteract();
        else if (e.code === 'KeyQ') SC.Player.attack();
        else if (e.code === 'Digit1') { SC.Player.setWeapon(0); SC.UI.updateWeaponHUD(0); SC.Audio.uiClick(); }
        else if (e.code === 'Digit2') { SC.Player.setWeapon(1); SC.UI.updateWeaponHUD(1); SC.Audio.uiClick(); }
        else if (e.code === 'Digit3') { SC.Player.setWeapon(2); SC.UI.updateWeaponHUD(2); SC.Audio.uiClick(); }
        else if (e.code === 'Digit4') { SC.Player.setWeapon(3); SC.UI.updateWeaponHUD(3); SC.Audio.uiClick(); }
        else if (e.code === 'KeyF' && SC.Player.state.inVehicle) SC.Vehicles.exitVehicle(SC.Player.state);
        else if (e.code === 'KeyC') {
          SC.Player.state.camMode = (SC.Player.state.camMode + 1) % 4;
          const names = ['Standard', 'Close', 'Wide Overhead', 'First-Person'];
          SC.UI.toast(`Camera: ${names[SC.Player.state.camMode]}`);
        } else if (e.code === 'KeyH' && SC.Player.state.inVehicle) {
          SC.Player.state.inVehicle.lightsOn = !SC.Player.state.inVehicle.lightsOn;
          SC.Audio.uiClick();
        } else if (e.code === 'KeyG' && SC.Player.state.inVehicle) {
          SC.Audio.horn();
          SC.Pedestrians.spookNearby(SC.Player.state.x, SC.Player.state.z, 16);
        } else if (e.code === 'KeyR' && SC.Player.state.inVehicle) {
          const stName = SC.Audio.cycleRadio();
          SC.UI.setRadio(stName);
          SC.UI.toast(`Radio: ${stName}`);
        } else if (e.code === 'KeyM') {
          toggleOverlay('map');
        } else if (e.code === 'Tab') {
          toggleOverlay('char');
        } else if (e.code === 'KeyT') {
          const next = (SC.World.getTime() + 4) % 24;
          timeMode = String(next.toFixed(1));
          SC.World.setTime(next);
          const hh = String(Math.floor(next) % 24).padStart(2, '0');
          const mm = String(Math.floor((next - Math.floor(next)) * 60)).padStart(2, '0');
          SC.UI.toast(`Time shifted to ${hh}:${mm}`);
        } else if (e.code === 'KeyY') {
          weather = weather === 'clear' ? 'rain' : (weather === 'rain' ? 'fog' : 'clear');
          SC.UI.toast(`Weather: ${weather.toUpperCase()}`);
        }
      } else if (mode === 'map' && e.code === 'KeyM') {
        toggleOverlay('playing');
      } else if (mode === 'char' && e.code === 'Tab') {
        toggleOverlay('playing');
      }
    });

    window.addEventListener('keyup', (e) => { keys[e.code] = false; });

    // Mouse look + Left-click Attack/Fire + Mouse Wheel Weapon Scroll!
    const canvas = document.getElementById('game-canvas');
    canvas.addEventListener('mousedown', (e) => {
      if (mode !== 'playing') return;
      SC.Audio.init();
      if (e.button === 0) {
        if (document.pointerLockElement === canvas) {
          fireHeld = true;
          SC.Player.attack();
        } else {
          draggingLook = true;
          SC.Player.attack();
          if (canvas.requestPointerLock) {
            try { canvas.requestPointerLock(); } catch (_) {}
          }
        }
      }
    });
    window.addEventListener('mouseup', (e) => {
      draggingLook = false;
      if (e.button === 0) fireHeld = false;
    });
    window.addEventListener('wheel', (e) => {
      if (mode !== 'playing' || SC.Player.state.inVehicle) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      const w = SC.Player.setWeapon(SC.Player.state.weaponIdx + dir);
      SC.UI.updateWeaponHUD(SC.Player.state.weaponIdx);
      SC.Audio.uiClick();
      SC.UI.toast(`Equipped: ${w.name}`);
    }, { passive: true });
    window.addEventListener('mousemove', (e) => {
      if (mode !== 'playing') return;
      if (document.pointerLockElement === canvas) {
        SC.Player.lookDelta(e.movementX, e.movementY);
      } else if (draggingLook) {
        SC.Player.lookDelta(e.clientX - lastMouseX, e.clientY - lastMouseY);
      }
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    });
    document.addEventListener('pointerlockchange', () => {
      SC.UI.setPointerHint(document.pointerLockElement !== canvas && mode === 'playing');
    });

    // Buttons
    const els = SC.UI.els;
    els['btn-new-game'].onclick = () => {
      SC.Audio.init(); SC.Audio.uiClick();
      if (SC.Player.state.inVehicle) SC.Vehicles.exitVehicle(SC.Player.state);
      SC.Player.setPosition(-120, 0, -101, 0);
      SC.Player.state.camYaw = Math.PI;
      SC.Player.state.health = 100;
      SC.Player.state.cash = 2500;
      wanted = 0;
      toggleOverlay('playing');
      SC.UI.toast("Welcome to Suncoast, Jason! Explore the villa, beach, monuments & cars.");
    };
    els['btn-continue'].onclick = () => {
      SC.Audio.init(); SC.Audio.uiClick();
      loadGame();
      toggleOverlay('playing');
      SC.UI.toast('Save loaded.');
    };
    els['btn-open-settings'].onclick = () => { SC.Audio.init(); SC.Audio.uiClick(); toggleOverlay('settings'); };
    els['btn-open-controls'].onclick = () => { SC.Audio.init(); SC.Audio.uiClick(); toggleOverlay('controls'); };
    els['btn-resume'].onclick = () => { SC.Audio.uiClick(); toggleOverlay('playing'); };
    els['btn-save-game'].onclick = () => { SC.Audio.uiClick(); saveGame(); };
    els['btn-pause-map'].onclick = () => { SC.Audio.uiClick(); toggleOverlay('map'); };
    els['btn-pause-settings'].onclick = () => { SC.Audio.uiClick(); toggleOverlay('settings'); };
    els['btn-pause-controls'].onclick = () => { SC.Audio.uiClick(); toggleOverlay('controls'); };
    els['btn-quit-title'].onclick = () => { SC.Audio.uiClick(); toggleOverlay('menu'); };
    els['btn-close-char'].onclick = els['btn-char-resume'].onclick = () => toggleOverlay('playing');
    els['btn-close-map'].onclick = () => toggleOverlay('playing');
    els['btn-close-settings'].onclick = () => toggleOverlay(prevOverlayReturn);
    els['btn-apply-settings'].onclick = () => { applySettings(); toggleOverlay(prevOverlayReturn); };
    els['btn-close-controls'].onclick = els['btn-controls-done'].onclick = () => toggleOverlay(prevOverlayReturn);

    // Quick teleport chips in Character Menu
    document.querySelectorAll('[data-tp]').forEach(btn => {
      btn.onclick = () => {
        const tp = SC.CONFIG.TELEPORTS[btn.getAttribute('data-tp')];
        if (!tp) return;
        if (SC.Player.state.inVehicle) SC.Vehicles.exitVehicle(SC.Player.state);
        SC.Player.setPosition(tp.x, tp.y, tp.z, tp.yaw);
        SC.UI.toast(`Teleported to ${tp.label}`);
        toggleOverlay('playing');
      };
    });
  }

  function computePrompt() {
    const p = SC.Player.state;
    if (p.inVehicle) return null;

    // Priority 1: Door
    const door = SC.Interiors.getNearestDoor(p.x, p.z, 3.6);
    if (door) {
      return { kind: 'door', target: door, key: 'E', text: door.open ? 'Close Door' : 'Open Door / Enter' };
    }
    // Priority 2: Vehicle
    const veh = SC.Vehicles.getNearestVehicle(p.x, p.z, 4.4);
    if (veh) {
      return { kind: 'vehicle', target: veh, key: 'E', text: `Drive ${veh.spec.name}` };
    }
    // Priority 3: NPC
    const npc = SC.Pedestrians.getNearestPed(p.x, p.z, 3.2);
    if (npc) {
      return { kind: 'npc', target: npc, key: 'E', text: `Talk to ${npc.name}` };
    }
    return null;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += dt;
    fpsSmooth = SC.Utils.lerp(fpsSmooth, 1 / Math.max(0.001, dt), 0.08);

    const p = SC.Player.state;

    if (mode === 'menu') {
      // Live cinematic flythrough over Suncoast city skyline & coastline
      const ang = elapsed * 0.11;
      camera.position.set(Math.cos(ang) * 195 + 10, 56 + Math.sin(ang * 1.4) * 10, Math.sin(ang) * 185 - 20);
      camera.lookAt(12, 18, -30);
      SC.World.update(dt, elapsed, timeMode, weather, { x: 0, z: 0 });
      SC.Vehicles.update(dt, elapsed, {}, p, 0);
      SC.Pedestrians.update(dt, elapsed, p, SC.Vehicles.vehicles, 0);
    } else if (mode === 'playing') {
      if (statusFreezeTimer > 0) {
        statusFreezeTimer -= dt;
      } else {
        if (!p.inVehicle) SC.Player.updateOnFoot(dt, keys);
        if (fireHeld && !p.inVehicle && SC.CONFIG.WEAPONS[p.weaponIdx].auto) {
          SC.Player.attack();
        }
        SC.Vehicles.update(dt, elapsed, keys, p, wanted);
        SC.World.updateProps(dt, p, SC.Vehicles.vehicles);
        const pedRes = SC.Pedestrians.update(dt, elapsed, p, SC.Vehicles.vehicles, wanted);
        p.insideBuilding = SC.Interiors.update(dt, p.x, p.z);

        // Arrest timer check if police officer traps Jason!
        if (pedRes && pedRes.arresting && wanted > 0) {
          arrestProgress += dt;
          if (arrestProgress >= 1.1) triggerArrest();
        } else {
          arrestProgress = Math.max(0, arrestProgress - dt * 1.5);
        }
      }
      SC.World.update(dt, elapsed, timeMode, weather, p);
      SC.Player.updateCamera(camera, dt);

      // Wanted level gradual decay
      if (wanted > 0) {
        wantedTimer -= dt;
        if (wantedTimer <= 0) {
          wanted = Math.max(0, wanted - 1);
          wantedTimer = 14;
          if (wanted === 0) SC.UI.toast('Lost the police! Wanted level cleared.');
        }
      }

      // Contextual prompts
      activePrompt = computePrompt();
      SC.UI.setPrompt(activePrompt);

      // Audio update
      const nearOcean = SC.Utils.clamp(1 - Math.abs(p.x - SC.CONFIG.OCEAN_X_START) / 140, 0, 1);
      SC.Audio.update({
        inVehicle: !!p.inVehicle,
        speedRatio: p.inVehicle ? Math.abs(p.inVehicle.speed) / p.inVehicle.spec.maxSpeed : 0,
        drifting: p.inVehicle ? p.inVehicle.drifting : false,
        isRaining: weather === 'rain',
        nearOcean,
        wanted,
        inside: !!p.insideBuilding,
        time: elapsed
      });

      SC.UI.updateHUD(dt, { player: p, wanted, weather, fps: fpsSmooth });
    }

    renderer.render(scene, camera);
  }

  function bootstrap() {
    SC.UI.init();
    SC.UI.setLoading(18, 'Checking WebGL2 renderer...');

    if (typeof THREE === 'undefined') {
      SC.UI.setLoading(100, 'Error: Three.js failed to load. Check your internet connection.');
      return;
    }

    const canvas = document.getElementById('game-canvas');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
    }
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 900);

    SC.UI.setLoading(36, 'Generating open-world city & monuments...');
    SC.World.init(scene);

    SC.UI.setLoading(58, 'Furnishing enterable interiors...');
    SC.Interiors.init(scene);

    SC.UI.setLoading(72, 'Initializing protagonist Jason & camera...');
    SC.Player.init(scene);

    SC.UI.setLoading(86, 'Spawning vehicles, traffic & citizens...');
    SC.Vehicles.init(scene);
    SC.Pedestrians.init(scene);

    bindEvents();

    // Expose read-only diagnostics for QA testing
    window.SUNCOAST_DEBUG = {
      getState: () => ({
        mode,
        player: {
          x: +SC.Player.state.x.toFixed(2),
          y: +SC.Player.state.y.toFixed(2),
          z: +SC.Player.state.z.toFixed(2),
          inVehicle: SC.Player.state.inVehicle ? SC.Player.state.inVehicle.spec.name : null,
          inside: SC.Player.state.insideBuilding ? SC.Player.state.insideBuilding.name : null,
          health: SC.Player.state.health,
          camMode: SC.Player.state.camMode
        },
        counts: {
          vehicles: SC.Vehicles.vehicles.length,
          pedestrians: SC.Pedestrians.peds.length,
          interiors: SC.Interiors.buildings.length,
          landmarks: SC.World.landmarks.length,
          colliders: SC.World.colliders.length
        },
        weather,
        wanted,
        time: +SC.World.getTime().toFixed(2),
        fps: Math.round(fpsSmooth)
      })
    };

    SC.UI.setLoading(100, 'Ready!');
    setTimeout(() => {
      SC.UI.hideLoading();
      toggleOverlay('menu');
    }, 350);

    requestAnimationFrame(tick);
  }

  window.addEventListener('DOMContentLoaded', bootstrap);

  return { addWanted, damagePlayer, triggerArrest, toggleOverlay, saveGame, loadGame };
})();
