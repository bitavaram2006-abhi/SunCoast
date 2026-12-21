window.SC = window.SC || {};

SC.Pedestrians = (() => {
  const peds = [];
  const cashDrops = []; // { mesh, x, z, amount, phase }
  const pendingRespawns = []; // { role, timer }
  let sceneRef = null;
  let targetCivs = 76;
  let targetPolice = 12;

  const skinTones = [0xf2c9a6, 0xdba982, 0xc28a63, 0x8d5b3c, 0x5c3824];
  const shirtCols = [0xff5f87, 0x2be4dc, 0xf8f9fa, 0xffb84d, 0x3b6ea5, 0x52b788, 0x252b3b, 0xe76f51, 0x9b5de5, 0xf4a261];
  const pantsCols = [0x2d3748, 0x4a5568, 0x1e293b, 0x8d7b68, 0x2b4570, 0x3d352e];
  const hairCols  = [0x1a1410, 0x4a3121, 0x8b6b3f, 0xc8a363, 0x2f2f35, 0x6b2c1d];

  let shared = null;
  function getShared() {
    if (shared) return shared;
    shared = {
      torso: new THREE.CylinderGeometry(0.21, 0.175, 0.56, 12),
      shoulders: new THREE.SphereGeometry(0.22, 12, 8),
      pelvis: new THREE.CylinderGeometry(0.17, 0.16, 0.16, 10),
      neck: new THREE.CylinderGeometry(0.06, 0.072, 0.12, 8),
      head: new THREE.SphereGeometry(0.135, 14, 12),
      hairCap: new THREE.SphereGeometry(0.142, 12, 10),
      ponytail: new THREE.SphereGeometry(0.068, 8, 8),
      brim: new THREE.CylinderGeometry(0.21, 0.21, 0.025, 12),
      arm: new THREE.CylinderGeometry(0.056, 0.044, 0.54, 10),
      hand: new THREE.SphereGeometry(0.042, 8, 6),
      leg: new THREE.CylinderGeometry(0.074, 0.054, 0.72, 10),
      shoe: new THREE.SphereGeometry(0.062, 10, 8),
      cash: new THREE.BoxGeometry(0.44, 0.14, 0.24)
    };
    return shared;
  }

  function createPersonMesh(role = 'civilian') {
    const geo = getShared();
    const g = new THREE.Group();
    const isCop = role === 'police';
    const skin = new THREE.MeshStandardMaterial({ color: SC.Utils.pick(skinTones), roughness: 0.62 });
    const shirt = new THREE.MeshStandardMaterial({ color: isCop ? 0x162947 : SC.Utils.pick(shirtCols), roughness: isCop ? 0.52 : 0.72 });
    const pants = new THREE.MeshStandardMaterial({ color: isCop ? 0x0f192b : SC.Utils.pick(pantsCols), roughness: 0.8 });
    const hair = new THREE.MeshStandardMaterial({ color: SC.Utils.pick(hairCols), roughness: 0.82 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: isCop ? 0x111418 : (Math.random() > 0.5 ? 0xe5e7eb : 0x222630), roughness: 0.5 });

    const torso = new THREE.Mesh(geo.torso, shirt);
    torso.scale.set(1.1, 1, 0.72);
    torso.position.y = 1.16;
    torso.castShadow = true;
    g.add(torso);

    const sh = new THREE.Mesh(geo.shoulders, shirt);
    sh.scale.set(1.14, 0.45, 0.7);
    sh.position.y = 1.42;
    g.add(sh);

    const pelvis = new THREE.Mesh(geo.pelvis, pants);
    pelvis.scale.set(1.08, 1, 0.74);
    pelvis.position.y = 0.84;
    g.add(pelvis);

    if (isCop) {
      // Gold badge & duty belt
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.03), new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.9, roughness: 0.2 }));
      badge.position.set(0.09, 1.32, 0.14);
      g.add(badge);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.186, 0.055, 12), new THREE.MeshStandardMaterial({ color: 0x111418 }));
      belt.scale.set(1.1, 1, 0.76);
      belt.position.y = 0.92;
      g.add(belt);
    }

    const neck = new THREE.Mesh(geo.neck, skin);
    neck.position.y = 1.5;
    g.add(neck);

    const head = new THREE.Mesh(geo.head, skin);
    head.scale.set(0.92, 1.1, 0.96);
    head.position.y = 1.64;
    g.add(head);

    if (isCop) {
      // Police peaked cap
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.14, 0.11, 12), new THREE.MeshStandardMaterial({ color: 0x12223d }));
      capTop.position.set(0, 1.75, 0);
      g.add(capTop);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.12), new THREE.MeshStandardMaterial({ color: 0x101318 }));
      visor.position.set(0, 1.71, 0.14);
      g.add(visor);
    } else {
      const style = Math.random();
      const cap = new THREE.Mesh(geo.hairCap, hair);
      cap.scale.set(0.95, 0.72, 1.0);
      cap.position.set(0, 1.71, -0.015);
      g.add(cap);
      if (style > 0.65) {
        const pony = new THREE.Mesh(geo.ponytail, hair);
        pony.scale.set(0.8, 1.3, 0.8);
        pony.position.set(0, 1.62, -0.145);
        g.add(pony);
      } else if (style < 0.16) {
        const brim = new THREE.Mesh(geo.brim, new THREE.MeshStandardMaterial({ color: 0xe6d2aa, roughness: 0.85 }));
        brim.position.set(0, 1.74, 0);
        g.add(brim);
      }
    }

    const makeArm = (side) => {
      const p = new THREE.Group();
      p.position.set(side * 0.255, 1.39, 0);
      const a = new THREE.Mesh(geo.arm, shirt);
      a.position.y = -0.26;
      p.add(a);
      const hand = new THREE.Mesh(geo.hand, skin);
      hand.position.y = -0.54;
      p.add(hand);
      g.add(p);
      return p;
    };
    const lArm = makeArm(-1);
    const rArm = makeArm(1);

    const makeLeg = (side) => {
      const p = new THREE.Group();
      p.position.set(side * 0.1, 0.82, 0);
      const l = new THREE.Mesh(geo.leg, pants);
      l.position.y = -0.36;
      l.castShadow = true;
      p.add(l);
      const shoe = new THREE.Mesh(geo.shoe, shoeMat);
      shoe.scale.set(0.92, 0.68, 1.68);
      shoe.position.set(0, -0.76, 0.04);
      p.add(shoe);
      g.add(p);
      return p;
    };
    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);

    return { g, lArm, rArm, lLeg, rLeg };
  }

  function pickRandomSpawn() {
    const zone = Math.random();
    if (zone < 0.45) {
      const rx = SC.Utils.pick(SC.CONFIG.ROAD_CENTERS);
      const side = Math.random() > 0.5 ? 1 : -1;
      return { x: rx + side * (SC.CONFIG.ROAD_WIDTH / 2 + 2.1), z: SC.Utils.rand(-210, 210), axis: 'ns', dir: Math.random() > 0.5 ? 1 : -1 };
    } else if (zone < 0.72) {
      const rz = SC.Utils.pick(SC.CONFIG.ROAD_Z_CENTERS);
      const side = Math.random() > 0.5 ? 1 : -1;
      return { x: SC.Utils.rand(-200, 125), z: rz + side * (SC.CONFIG.ROAD_WIDTH / 2 + 2.1), axis: 'ew', dir: Math.random() > 0.5 ? 1 : -1 };
    } else if (zone < 0.88) {
      return { x: 148 + SC.Utils.rand(-3.5, 3.5), z: SC.Utils.rand(-190, 190), axis: 'ns', dir: Math.random() > 0.5 ? 1 : -1 };
    }
    return { x: SC.Utils.rand(-60, 60), z: Math.random() > 0.5 ? SC.Utils.rand(205, 250) : SC.Utils.rand(-28, 28), axis: 'ew', dir: Math.random() > 0.5 ? 1 : -1 };
  }

  function spawnPerson(role = 'civilian') {
    const visual = createPersonMesh(role);
    const sp = pickRandomSpawn();
    visual.g.position.set(sp.x, 0, sp.z);
    sceneRef.add(visual.g);

    const npcProfile = SC.Utils.pick(SC.CONFIG.NPC_LINES);
    peds.push({
      role,
      x: sp.x, z: sp.z, yaw: 0,
      axis: sp.axis, dir: sp.dir,
      hp: role === 'police' ? 120 : 80,
      maxHp: role === 'police' ? 120 : 80,
      dead: false,
      speed: SC.Utils.rand(1.7, 2.7),
      phase: Math.random() * Math.PI * 2,
      aiMode: 'walk', // walk | fight | flee | dead
      fleeTimer: 0,
      knockTimer: 0,
      hitTimer: 0,
      attackCd: 0,
      name: role === 'police' ? 'SCPD OFFICER' : npcProfile.name,
      line: role === 'police' ? 'Keep it peaceful around Suncoast, Jason.' : npcProfile.line,
      talked: false,
      visual
    });
  }

  function dropCash(x, z, amount) {
    const geo = getShared();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38d86b, emissive: 0x16a34a, emissiveIntensity: 0.6, roughness: 0.35
    });
    const mesh = new THREE.Mesh(geo.cash, mat);
    mesh.position.set(x + SC.Utils.rand(-0.5, 0.5), 0.38, z + SC.Utils.rand(-0.5, 0.5));
    sceneRef.add(mesh);
    cashDrops.push({ mesh, x: mesh.position.x, z: mesh.position.z, amount, phase: Math.random() * Math.PI * 2 });
  }

  function killPerson(p, idx) {
    p.dead = true;
    p.aiMode = 'dead';
    p.visual.g.rotation.x = Math.PI / 2;
    p.visual.g.position.set(p.x, 0.24, p.z);

    // Random cash drop on floor!
    const amt = p.role === 'police' ? Math.round(SC.Utils.rand(55, 135)) : Math.round(SC.Utils.rand(25, 115));
    dropCash(p.x, p.z, amt);
    SC.Player.state.stats.kills = (SC.Player.state.stats.kills || 0) + 1;

    if (p.role === 'police') {
      SC.Main.addWanted(2);
      SC.UI.toast(`Officer down! Dropped $${amt} • Wanted raised!`);
    } else {
      SC.Main.addWanted(1);
      SC.UI.toast(`${p.name} dropped $${amt}!`);
    }

    // Remove body after brief moment & schedule random-place respawn!
    const role = p.role;
    setTimeout(() => {
      const i = peds.indexOf(p);
      if (i !== -1) {
        sceneRef.remove(p.visual.g);
        peds.splice(i, 1);
      }
      pendingRespawns.push({ role, timer: 4.5 });
    }, 3200);
  }

  function applyDamage(p, dmg, knockX, knockZ, knockAmt) {
    if (p.dead) return;
    p.hp -= dmg;
    p.x += knockX * Math.min(1.6, knockAmt * 0.14);
    p.z += knockZ * Math.min(1.6, knockAmt * 0.14);
    p.knockTimer = 0.22;
    if (p.hp <= 0) {
      killPerson(p);
      return;
    }
    // Civilians fight back (~65%) or flee (~35%); Police ALWAYS fight/arrest!
    if (p.role === 'police') {
      p.aiMode = 'fight';
      SC.Main.addWanted(1);
    } else {
      p.aiMode = Math.random() < 0.65 ? 'fight' : 'flee';
      p.fleeTimer = 10;
    }
  }

  function damageCone(px, pz, dirX, dirZ, range, dmg, knock) {
    let hits = 0;
    for (const p of peds) {
      if (p.dead) continue;
      const dx = p.x - px, dz = p.z - pz;
      const d = Math.hypot(dx, dz);
      if (d <= range) {
        const dot = (dx * dirX + dz * dirZ) / (d + 0.01);
        if (dot > 0.35 || d < 1.3) {
          applyDamage(p, dmg, dx / (d + 0.01), dz / (d + 0.01), knock);
          hits++;
        }
      }
    }
    return hits;
  }

  function raycastBullet(sx, sz, rx, rz, range, dmg, knock) {
    let closest = range;
    let target = null;
    for (const p of peds) {
      if (p.dead) continue;
      const dx = p.x - sx, dz = p.z - sz;
      const proj = dx * rx + dz * rz;
      if (proj > 0 && proj < closest) {
        const perp = Math.abs(dx * -rz + dz * rx);
        if (perp < 0.68) {
          closest = proj;
          target = p;
        }
      }
    }
    if (target) applyDamage(target, dmg, rx, rz, knock);
    return closest;
  }

  function init(scene) {
    sceneRef = scene;
    peds.length = 0;
    cashDrops.length = 0;
    pendingRespawns.length = 0;
    for (let i = 0; i < targetCivs; i++) spawnPerson('civilian');
    for (let i = 0; i < targetPolice; i++) spawnPerson('police');
  }

  function setDensity(ratio) {
    targetCivs = Math.max(18, Math.round(115 * ratio));
    targetPolice = Math.max(6, Math.round(16 * ratio));
    while (peds.filter(p => p.role === 'civilian').length > targetCivs) {
      const idx = peds.findIndex(p => p.role === 'civilian');
      if (idx === -1) break;
      sceneRef.remove(peds[idx].visual.g); peds.splice(idx, 1);
    }
    while (peds.filter(p => p.role === 'civilian').length < targetCivs) spawnPerson('civilian');
    while (peds.filter(p => p.role === 'police').length < targetPolice) spawnPerson('police');
  }

  function getNearestPed(px, pz, maxDist = 3.2) {
    let best = null, bestD = maxDist;
    for (const p of peds) {
      if (p.dead || p.aiMode === 'fight') continue;
      const d = Math.hypot(px - p.x, pz - p.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function spookNearby(x, z, radius = 18) {
    for (const p of peds) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < radius) {
        if (p.role === 'police') p.aiMode = 'fight';
        else if (p.aiMode === 'walk') { p.aiMode = 'flee'; p.fleeTimer = 5.5; }
      }
    }
  }

  function update(dt, elapsed, player, vehicles, wanted) {
    // Handle random respawns when civilians or police die!
    for (let i = pendingRespawns.length - 1; i >= 0; i--) {
      pendingRespawns[i].timer -= dt;
      if (pendingRespawns[i].timer <= 0) {
        spawnPerson(pendingRespawns[i].role);
        pendingRespawns.splice(i, 1);
      }
    }

    // Collect dropped cash bundles
    for (let i = cashDrops.length - 1; i >= 0; i--) {
      const c = cashDrops[i];
      c.phase += dt * 3.5;
      c.mesh.rotation.y = c.phase;
      c.mesh.position.y = 0.36 + Math.sin(c.phase) * 0.1;
      if (Math.hypot(player.x - c.x, player.z - c.z) < 2.2) {
        player.cash += c.amount;
        SC.Audio.cashPickup();
        SC.UI.toast(`Picked up $${c.amount}`);
        sceneRef.remove(c.mesh);
        cashDrops.splice(i, 1);
      }
    }

    let copCloseTimer = false;

    for (const p of peds) {
      if (p.dead) continue;

      if (p.knockTimer > 0) {
        p.knockTimer -= dt;
        p.visual.g.position.set(p.x, 0.08, p.z);
        continue;
      }

      p.attackCd = Math.max(0, p.attackCd - dt);
      const dxP = player.x - p.x, dzP = player.z - p.z;
      const distP = Math.hypot(dxP, dzP);

      // Police automatically pursue when wanted > 0!
      if (p.role === 'police' && wanted > 0 && distP < 95) {
        p.aiMode = 'fight';
      } else if (p.role === 'police' && wanted === 0 && p.aiMode === 'fight') {
        p.aiMode = 'walk';
      }

      // Check car hit
      for (const v of vehicles) {
        const d = Math.hypot(p.x - v.x, p.z - v.z);
        if (d < 2.25 && Math.abs(v.speed) > 9 && v.isPlayer) {
          applyDamage(p, Math.abs(v.speed) * 3.6, (p.x - v.x) / (d + 0.1), (p.z - v.z) / (d + 0.1), 16);
          SC.Audio.crash(0.4);
          break;
        }
        if (d < 9.5 && Math.abs(v.speed) > 12 && p.role === 'civilian' && p.aiMode === 'walk') {
          p.aiMode = 'flee'; p.fleeTimer = 3.0;
        }
      }
      if (p.dead) continue;

      let spd = p.speed;
      if (p.aiMode === 'fight') {
        // Arrest check for Police when close!
        if (p.role === 'police' && wanted > 0 && distP < 2.85 && (!player.inVehicle || Math.abs(player.inVehicle.speed) < 3.5)) {
          copCloseTimer = true;
        }
        if (distP > 1.75) {
          spd = p.role === 'police' ? 6.4 : 4.9;
          p.x += (dxP / (distP + 0.01)) * spd * dt;
          p.z += (dzP / (distP + 0.01)) * spd * dt;
          p.yaw = Math.atan2(dxP, dzP);
        } else {
          spd = 0;
          p.yaw = Math.atan2(dxP, dzP);
          if (p.attackCd <= 0 && !player.inVehicle) {
            p.attackCd = p.role === 'police' ? 0.95 : 1.15;
            SC.Main.damagePlayer(p.role === 'police' ? 9 : 6, p.name);
            SC.Audio.punch();
          }
        }
        // Police ranged shot if wanted >= 2 and player runs farther away
        if (p.role === 'police' && wanted >= 2 && distP > 8 && distP < 28 && p.attackCd <= 0) {
          p.attackCd = 1.45;
          SC.Audio.gunshot('pistol');
          if (Math.random() < 0.45 && !player.inVehicle) SC.Main.damagePlayer(7, 'SCPD Officer');
        }
      } else if (p.aiMode === 'flee') {
        p.fleeTimer -= dt;
        spd = 5.4;
        const l = distP + 0.01;
        p.x -= (dxP / l) * spd * dt;
        p.z -= (dzP / l) * spd * dt;
        p.yaw = Math.atan2(-dxP, -dzP);
        if (p.fleeTimer <= 0) p.aiMode = 'walk';
      } else {
        if (distP < 2.3 && !player.inVehicle) {
          spd = 0;
        } else {
          if (p.axis === 'ns') {
            p.z += p.dir * spd * dt;
            p.yaw = p.dir > 0 ? 0 : Math.PI;
            if (p.z > 215 || p.z < -215) p.dir *= -1;
          } else {
            p.x += p.dir * spd * dt;
            p.yaw = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
            if (p.x > 135 || p.x < -215) p.dir *= -1;
          }
        }
      }

      // Distance culling for smooth FPS
      p.visual.g.visible = distP < 180;
      if (p.visual.g.visible) {
        p.phase += dt * Math.max(0.5, spd) * 3.1;
        const sw = spd > 0.2 ? Math.sin(p.phase) * 0.56 : 0;
        p.visual.lLeg.rotation.x = sw;
        p.visual.rLeg.rotation.x = -sw;
        p.visual.lArm.rotation.x = p.aiMode === 'fight' && distP < 2.6 ? -1.35 + Math.sin(elapsed * 12) * 0.45 : -sw * 0.65;
        p.visual.rArm.rotation.x = p.aiMode === 'fight' && distP < 2.6 ? -1.35 - Math.sin(elapsed * 12) * 0.45 : sw * 0.65;
        p.visual.g.position.set(p.x, spd > 0.2 ? Math.abs(sw) * 0.05 : 0, p.z);
        p.visual.g.rotation.y = p.yaw;
      }
    }

    return { arresting: copCloseTimer };
  }

  return {
    init, update, setDensity, getNearestPed, spookNearby,
    damageCone, raycastBullet, peds, cashDrops
  };
})();
