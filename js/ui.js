window.SC = window.SC || {};

SC.UI = (() => {
  const els = {};
  let waypoint = null;
  let lastDistrict = '';
  let districtTimer = 0;
  let dialogueTimer = 0;

  function q(id) { return document.getElementById(id); }

  function init() {
    [
      'loading-screen', 'loading-bar-fill', 'loading-status',
      'main-menu', 'btn-new-game', 'btn-continue', 'btn-open-settings', 'btn-open-controls',
      'hud', 'district-banner', 'district-name', 'district-sub', 'toast-container',
      'hud-clock', 'hud-weather', 'hud-fps', 'hud-cash', 'wanted-stars',
      'health-fill', 'stamina-fill', 'radio-badge', 'radio-name',
      'minimap-canvas', 'minimap-north', 'interact-prompt', 'prompt-key', 'prompt-text',
      'npc-dialogue', 'npc-name', 'npc-line', 'pointer-lock-hint',
      'vehicle-hud', 'veh-class', 'veh-name', 'veh-top-speed', 'speed-value', 'gear-value',
      'ind-lights', 'ind-brake', 'rain-overlay', 'weapon-meta',
      'status-overlay', 'status-title', 'status-sub',
      'pause-menu', 'btn-resume', 'btn-save-game', 'btn-pause-map', 'btn-pause-settings', 'btn-pause-controls', 'btn-quit-title',
      'char-menu', 'btn-close-char', 'btn-char-resume', 'char-location',
      'stat-health', 'stat-cash', 'stat-wanted', 'stat-vehicles', 'stat-interiors', 'stat-npcs',
      'settings-menu', 'btn-close-settings', 'btn-apply-settings',
      'set-quality', 'set-ped-density', 'val-ped-density', 'set-traffic-density', 'val-traffic-density',
      'set-sensitivity', 'val-sensitivity', 'set-volume', 'val-volume',
      'set-time-preset', 'set-weather', 'set-invert-y',
      'controls-menu', 'btn-close-controls', 'btn-controls-done',
      'map-menu', 'btn-close-map', 'worldmap-canvas', 'map-poi-list', 'btn-clear-waypoint'
    ].forEach(id => { els[id] = q(id); });

    // Range readout live updates
    els['set-ped-density'].addEventListener('input', () => els['val-ped-density'].textContent = els['set-ped-density'].value + '%');
    els['set-traffic-density'].addEventListener('input', () => els['val-traffic-density'].textContent = els['set-traffic-density'].value + '%');
    els['set-sensitivity'].addEventListener('input', () => els['val-sensitivity'].textContent = parseFloat(els['set-sensitivity'].value).toFixed(1) + 'x');
    els['set-volume'].addEventListener('input', () => els['val-volume'].textContent = els['set-volume'].value + '%');

    // Populate enterable POI list in world map
    els['map-poi-list'].innerHTML = '';
    for (const b of SC.Interiors.buildings) {
      const li = document.createElement('li');
      li.textContent = b.name;
      li.onclick = () => {
        waypoint = { x: b.doorX, z: b.doorZ, label: b.name };
        toast(`GPS waypoint set: ${b.name}`);
        renderWorldMap();
      };
      els['map-poi-list'].appendChild(li);
    }

    // Click on world map to place waypoint
    els['worldmap-canvas'].addEventListener('click', (e) => {
      const rect = els['worldmap-canvas'].getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const wx = (nx - 0.5) * 640;
      const wz = (nz - 0.5) * 640;
      waypoint = { x: wx, z: wz, label: 'Custom Pin' };
      SC.Audio.uiClick();
      renderWorldMap();
    });

    els['btn-clear-waypoint'].onclick = () => {
      waypoint = null;
      renderWorldMap();
    };
  }

  function setLoading(pct, msg) {
    if (els['loading-bar-fill']) els['loading-bar-fill'].style.width = pct + '%';
    if (els['loading-status']) els['loading-status'].textContent = msg;
  }

  function hideLoading() {
    els['loading-screen'].classList.add('hidden');
  }

  function showMenu(hasSave) {
    els['main-menu'].classList.remove('hidden');
    els['hud'].classList.add('hidden');
    els['pause-menu'].classList.add('hidden');
    els['char-menu'].classList.add('hidden');
    els['map-menu'].classList.add('hidden');
    els['btn-continue'].classList.toggle('hidden', !hasSave);
  }

  function showHUD() {
    els['main-menu'].classList.add('hidden');
    els['hud'].classList.remove('hidden');
    els['pointer-lock-hint'].classList.remove('hidden');
  }

  function setPointerHint(visible) {
    els['pointer-lock-hint'].classList.toggle('hidden', !visible);
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    els['toast-container'].appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 260);
    }, 3200);
  }

  function showDialogue(name, line) {
    els['npc-name'].textContent = name;
    els['npc-line'].textContent = `"${line}"`;
    els['npc-dialogue'].classList.remove('hidden');
    dialogueTimer = 4.6;
  }

  function setPrompt(prompt) {
    if (!prompt) {
      els['interact-prompt'].classList.add('hidden');
    } else {
      els['prompt-key'].textContent = prompt.key || 'E';
      els['prompt-text'].textContent = prompt.text;
      els['interact-prompt'].classList.remove('hidden');
    }
  }

  function setRadio(stationName) {
    if (stationName === 'OFF') {
      els['radio-badge'].classList.add('hidden');
    } else {
      els['radio-name'].textContent = stationName;
      els['radio-badge'].classList.remove('hidden');
    }
  }

  function updateWeaponHUD(idx) {
    const slots = document.querySelectorAll('#weapon-hud .w-slot');
    slots.forEach((el, i) => el.classList.toggle('active', i === idx));
    const w = SC.CONFIG.WEAPONS[idx];
    if (els['weapon-meta'] && w) {
      els['weapon-meta'].innerHTML = `${w.name} &bull; <b>LMB / Q</b> ${idx === 0 ? 'Punch' : 'Fire'} &bull; <b>Scroll</b> Switch`;
    }
  }

  function showStatus(title, sub, cls = 'busted') {
    if (!els['status-overlay']) return;
    els['status-title'].textContent = title;
    els['status-title'].className = `status-title ${cls}`;
    els['status-sub'].textContent = sub;
    els['status-overlay'].classList.remove('hidden');
  }

  function hideStatus() {
    if (els['status-overlay']) els['status-overlay'].classList.add('hidden');
  }

  function formatClock(hours) {
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours - Math.floor(hours)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function updateHUD(dt, { player, wanted, weather, fps }) {
    els['hud-clock'].textContent = formatClock(SC.World.getTime());
    els['hud-weather'].textContent = weather.toUpperCase();
    els['hud-fps'].textContent = `${Math.round(fps)} FPS`;
    els['hud-cash'].textContent = player.cash.toLocaleString();
    els['health-fill'].style.width = `${SC.Utils.clamp(player.health, 0, 100)}%`;
    els['stamina-fill'].style.width = `${SC.Utils.clamp(player.stamina, 0, 100)}%`;
    els['rain-overlay'].classList.toggle('active', weather === 'rain');

    // Wanted stars
    els['wanted-stars'].classList.toggle('hidden', wanted <= 0);
    const stars = els['wanted-stars'].querySelectorAll('.star');
    stars.forEach((s, i) => s.classList.toggle('active', i < wanted));

    // District popup
    const d = player.insideBuilding
      ? { name: player.insideBuilding.name.toUpperCase(), sub: 'Interior' }
      : SC.Utils.getDistrict(player.x, player.z);
    if (d.name !== lastDistrict) {
      lastDistrict = d.name;
      els['district-name'].textContent = d.name;
      els['district-sub'].textContent = d.sub;
      els['district-banner'].classList.remove('hidden');
      districtTimer = 3.8;
    }
    if (districtTimer > 0) {
      districtTimer -= dt;
      if (districtTimer <= 0) els['district-banner'].classList.add('hidden');
    }

    // Dialogue auto-hide
    if (dialogueTimer > 0) {
      dialogueTimer -= dt;
      if (dialogueTimer <= 0) els['npc-dialogue'].classList.add('hidden');
    }

    // Vehicle HUD
    if (player.inVehicle) {
      const v = player.inVehicle;
      els['vehicle-hud'].classList.remove('hidden');
      els['veh-class'].textContent = v.spec.label;
      els['veh-name'].textContent = v.spec.name;
      if (els['veh-top-speed']) els['veh-top-speed'].textContent = `TOP: ${Math.round(v.spec.maxSpeed * 3.6)} KM/H`;
      const kmh = Math.round(Math.abs(v.speed) * 3.6);
      els['speed-value'].textContent = kmh;
      let gear = 'N';
      if (v.speed < -0.5) gear = 'R';
      else if (kmh > 130) gear = '6';
      else if (kmh > 100) gear = '5';
      else if (kmh > 70) gear = '4';
      else if (kmh > 44) gear = '3';
      else if (kmh > 20) gear = '2';
      else if (kmh > 1) gear = '1';
      els['gear-value'].textContent = gear;
      els['ind-lights'].classList.toggle('on', v.lightsOn);
      els['ind-brake'].classList.toggle('on', v.braking);
    } else {
      els['vehicle-hud'].classList.add('hidden');
    }

    // Clear waypoint if reached
    if (waypoint && Math.hypot(player.x - waypoint.x, player.z - waypoint.z) < 8) {
      toast('Arrived at waypoint!');
      waypoint = null;
    }

    renderMinimap(player, wanted);
  }

  function renderMinimap(player) {
    const canvas = els['minimap-canvas'];
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const scale = 1.0; // px per meter

    // Rotate minimap around Jason's heading so "ahead of Jason" is ALWAYS UP!
    const heading = player.inVehicle ? player.yaw : player.yaw;
    const mapRot = heading - Math.PI; // Math.atan2(sin, cos) -> rotate world so player forward points -Y (up)

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1d3228';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(mapRot);

    const toLocal = (wx, wz) => [(wx - player.x) * scale, (wz - player.z) * scale];

    // Beach & ocean east
    const [bx] = toLocal(SC.CONFIG.BEACH_X_START, 0);
    ctx.fillStyle = '#cbb382';
    ctx.fillRect(bx, -600, 52 * scale, 1200);
    const [ox] = toLocal(SC.CONFIG.OCEAN_X_START + 8, 0);
    ctx.fillStyle = '#0f6a82';
    ctx.fillRect(ox, -600, 500, 1200);

    // Roads
    ctx.fillStyle = '#383e47';
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      const [x] = toLocal(rx, 0);
      ctx.fillRect(x - SC.CONFIG.ROAD_WIDTH * 0.5 * scale, -600, SC.CONFIG.ROAD_WIDTH * scale, 1200);
    }
    for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
      const [, y] = toLocal(0, rz);
      ctx.fillRect(-600, y - SC.CONFIG.ROAD_WIDTH * 0.5 * scale, 1200, SC.CONFIG.ROAD_WIDTH * scale);
    }

    // Buildings footprint
    ctx.fillStyle = '#536073';
    for (const c of SC.World.colliders) {
      const [x1, y1] = toLocal(c.minX, c.minZ);
      ctx.fillRect(x1, y1, (c.maxX - c.minX) * scale, (c.maxZ - c.minZ) * scale);
    }

    // Enterable buildings (green squares)
    for (const b of SC.Interiors.buildings) {
      const [x, y] = toLocal(b.x, b.z);
      ctx.fillStyle = '#52f09a';
      ctx.fillRect(x - 5, y - 5, 10, 10);
    }

    // Landmarks (gold dots)
    for (const lm of SC.World.landmarks) {
      const [x, y] = toLocal(lm.x, lm.z);
      ctx.fillStyle = lm.name.includes('Police') ? '#3b82f6' : (lm.name.includes('Hospital') ? '#ef4444' : '#ffb84d');
      ctx.beginPath(); ctx.arc(x, y, 4.8, 0, Math.PI * 2); ctx.fill();
    }

    // Dropped cash pickups
    for (const c of SC.Pedestrians.cashDrops) {
      const [x, y] = toLocal(c.x, c.z);
      ctx.fillStyle = '#3ef29c';
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Police officers on foot
    for (const p of SC.Pedestrians.peds) {
      if (p.dead || p.role !== 'police') continue;
      const [x, y] = toLocal(p.x, p.z);
      ctx.fillStyle = '#ff5f87';
      ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Vehicles
    for (const v of SC.Vehicles.vehicles) {
      const [x, y] = toLocal(v.x, v.z);
      ctx.fillStyle = v.type === 'police' ? '#3b82f6' : (v.isPlayer ? '#2be4dc' : '#ffffff');
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    // Waypoint
    if (waypoint) {
      const [wx, wy] = toLocal(waypoint.x, waypoint.z);
      ctx.strokeStyle = '#c56bff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(wx, wy, 7, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.restore();

    // Fixed center arrow pointing UP (always matching Jason's forward view!)
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.fillStyle = '#2be4dc';
    ctx.strokeStyle = '#07131a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 6);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-6.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Orbit the North 'N' badge smoothly around the minimap border!
    if (els['minimap-north']) {
      const nAngle = mapRot - Math.PI / 2;
      const r = 90;
      const nx = 105 + Math.cos(nAngle) * r;
      const ny = 105 + Math.sin(nAngle) * r;
      els['minimap-north'].style.left = `${nx}px`;
      els['minimap-north'].style.top = `${ny}px`;
      els['minimap-north'].style.transform = 'translate(-50%, -50%)';
    }
  }

  function renderWorldMap() {
    const canvas = els['worldmap-canvas'];
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const toMap = (wx, wz) => [((wx / 640) + 0.5) * W, ((wz / 640) + 0.5) * H];

    ctx.fillStyle = '#1b3026';
    ctx.fillRect(0, 0, W, H);

    // Beach & Ocean
    const [bx] = toMap(SC.CONFIG.BEACH_X_START, 0);
    ctx.fillStyle = '#d3bc8d';
    ctx.fillRect(bx, 0, W - bx, H);
    const [ox] = toMap(SC.CONFIG.OCEAN_X_START + 8, 0);
    ctx.fillStyle = '#0e6980';
    ctx.fillRect(ox, 0, W - ox, H);

    // Roads
    ctx.fillStyle = '#3a414c';
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      const [x] = toMap(rx, 0);
      ctx.fillRect(x - 8, 0, 16, H);
    }
    for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
      const [, y] = toMap(0, rz);
      ctx.fillRect(0, y - 8, ox, 16);
    }

    // Buildings
    ctx.fillStyle = '#536275';
    for (const c of SC.World.colliders) {
      const [x1, y1] = toMap(c.minX, c.minZ);
      const [x2, y2] = toMap(c.maxX, c.maxZ);
      ctx.fillRect(x1, y1, Math.max(4, x2 - x1), Math.max(4, y2 - y1));
    }

    // District labels
    ctx.fillStyle = 'rgba(255,255,255,0.52)';
    ctx.font = 'bold 12px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    for (const d of SC.CONFIG.DISTRICTS) {
      const [dx, dy] = toMap((d.xMin + d.xMax) / 2, (d.zMin + d.zMax) / 2);
      ctx.fillText(d.name, dx, dy);
    }

    // Enterables
    for (const b of SC.Interiors.buildings) {
      const [x, y] = toMap(b.x, b.z);
      ctx.fillStyle = '#52f09a';
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.fillText(b.name, x, y - 11);
    }

    // Landmarks
    for (const lm of SC.World.landmarks) {
      const [x, y] = toMap(lm.x, lm.z);
      ctx.fillStyle = '#ffb84d';
      ctx.fillRect(x - 5, y - 5, 10, 10);
    }

    // Vehicles
    for (const v of SC.Vehicles.vehicles) {
      const [x, y] = toMap(v.x, v.z);
      ctx.fillStyle = v.type === 'police' ? '#ff5f87' : '#ffffff';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    // Waypoint
    if (waypoint) {
      const [wx, wy] = toMap(waypoint.x, waypoint.z);
      ctx.strokeStyle = '#c56bff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(wx, wy, 10, 0, Math.PI * 2); ctx.stroke();
    }

    // Player
    const [px, py] = toMap(SC.Player.state.x, SC.Player.state.z);
    ctx.fillStyle = '#2be4dc';
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function updateCharMenu(player, wanted) {
    const d = player.insideBuilding ? player.insideBuilding.name : SC.Utils.getDistrict(player.x, player.z).name;
    els['char-location'].textContent = `Location: ${d}`;
    els['stat-health'].textContent = `${Math.round(player.health)}%`;
    els['stat-cash'].textContent = `$${player.cash.toLocaleString()}`;
    els['stat-wanted'].textContent = `${wanted} / 5`;
    els['stat-vehicles'].textContent = player.stats.vehiclesDriven;
    const visCount = SC.Interiors.buildings.filter(b => b.visited).length;
    els['stat-interiors'].textContent = `${visCount} / ${SC.Interiors.buildings.length}`;
    els['stat-npcs'].textContent = player.stats.npcsMet;
  }

  return {
    init, els, setLoading, hideLoading, showMenu, showHUD, setPointerHint,
    toast, showDialogue, setPrompt, setRadio, updateWeaponHUD, showStatus, hideStatus,
    updateHUD, renderWorldMap, updateCharMenu
  };
})();
