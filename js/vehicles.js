window.SC = window.SC || {};

SC.Vehicles = (() => {
  const vehicles = [];
  const smokePool = [];
  let sceneRef = null;
  let targetTraffic = 24;
  let nextId = 1;

  const paintPalette = [0xff5f87, 0x2be4dc, 0xe63946, 0x3b6ea5, 0xf4f4f2, 0x2f3c42, 0xffb84d, 0x52b788, 0x8338ec, 0xc26d38];

  function createVehicleMesh(type, color) {
    const spec = SC.CONFIG.VEHICLE_SPECS[type];
    const g = new THREE.Group();
    const bodyTilt = new THREE.Group(); // Suspension pitch/roll group
    g.add(bodyTilt);

    const paintMat = new THREE.MeshStandardMaterial({
      color: type === 'police' ? 0x161d29 : color, roughness: 0.16, metalness: 0.72
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.18, metalness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x102030, roughness: 0.05, metalness: 0.92
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.72, metalness: 0.2 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.15, metalness: 0.92 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x131518, roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, roughness: 0.18, metalness: 0.9 });

    const { w, h, l } = spec;

    // Helper: create a smooth beveled side-profile car body extruded along X
    function extrudeProfile(pts, width, mat, bevel = 0.09) {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].length === 4) shape.quadraticCurveTo(pts[i][0], pts[i][1], pts[i][2], pts[i][3]);
        else shape.lineTo(pts[i][0], pts[i][1]);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: width - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3
      });
      // Extrude builds along +Z from XY; rotate so profile lies in YZ (length = +Z forward) and width spans X!
      geo.translate(0, 0, -(width - bevel * 2) / 2);
      geo.rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    if (type === 'motorcycle') {
      const frame = extrudeProfile([
        [-0.95, 0.48], [0.25, 0.46], [0.68, 0.72], [0.58, 1.05],
        [0.12, 0.96], [-0.15, 0.78], [-0.72, 0.88], [-0.95, 0.72]
      ], 0.42, paintMat, 0.06);
      bodyTilt.add(frame);
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.68, 10), darkMat);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.0, 1.0, 0.52);
      seat.position.set(0, 0.86, -0.18);
      bodyTilt.add(seat);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.86, 8), chromeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.06, 0.46);
      bodyTilt.add(bar);
      const shield = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glassMat);
      shield.scale.set(0.95, 0.9, 0.4);
      shield.position.set(0, 1.02, 0.62);
      shield.rotation.x = -0.45;
      bodyTilt.add(shield);
    } else if (type === 'bus') {
      const busBody = extrudeProfile([
        [-l * 0.49, 0.42], [l * 0.49, 0.42], [l * 0.49, 2.75],
        [l * 0.45, 2.95], [-l * 0.45, 2.95], [-l * 0.49, 2.75]
      ], w, paintMat, 0.12);
      bodyTilt.add(busBody);
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 1.08, l - 0.8), glassMat);
      winBand.position.y = 1.98;
      bodyTilt.add(winBand);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.07, 0.24, l - 0.2), new THREE.MeshBasicMaterial({ color: 0xff5f87 }));
      stripe.position.y = 1.15;
      bodyTilt.add(stripe);
    } else if (type === 'van') {
      const vanBody = extrudeProfile([
        [-l * 0.48, 0.42], [l * 0.48, 0.42], [l * 0.48, 1.25],
        [l * 0.36, 1.95], [l * 0.15, 2.38], [-l * 0.46, 2.38], [-l * 0.48, 2.15]
      ], w, paintMat, 0.12);
      bodyTilt.add(vanBody);
      const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.58, 0.22), glassMat);
      win.position.set(0, 1.72, l * 0.34);
      win.rotation.x = -0.32;
      bodyTilt.add(win);
    } else if (type === 'pickup') {
      const pkBody = extrudeProfile([
        [-l * 0.49, 0.48], [l * 0.49, 0.48], [l * 0.49, 1.18],
        [l * 0.22, 1.26], [l * 0.1, 1.78], [-l * 0.14, 1.78],
        [-l * 0.18, 1.2], [-l * 0.48, 1.2]
      ], w, paintMat, 0.1);
      bodyTilt.add(pkBody);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.46, l * 0.24), glassMat);
      glass.position.set(0, 1.48, l * 0.0);
      bodyTilt.add(glass);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.1, l * 0.34), darkMat);
      bed.position.set(0, 1.22, -l * 0.31);
      bodyTilt.add(bed);
    } else if (type === 'suv') {
      const suvBody = extrudeProfile([
        [-l * 0.48, 0.48], [l * 0.48, 0.48], [l * 0.48, 1.12],
        [l * 0.24, 1.22], [l * 0.06, 1.78], [-l * 0.4, 1.78],
        [-l * 0.47, 1.25]
      ], w, paintMat, 0.12);
      bodyTilt.add(suvBody);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.46, l * 0.46), glassMat);
      glass.position.set(0, 1.48, -l * 0.14);
      bodyTilt.add(glass);
      // Roof rails
      for (const sx of [-w * 0.36, w * 0.36]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, l * 0.46, 6), chromeMat);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(sx, 1.88, -l * 0.15);
        bodyTilt.add(rail);
      }
    } else if (type === 'supercar' || type === 'sports') {
      // Sleek curved wedge aerodynamic supercar!
      const isSuper = type === 'supercar';
      const noseH = isSuper ? 0.68 : 0.78;
      const roofH = isSuper ? 1.18 : 1.28;
      const carBody = extrudeProfile([
        [-l * 0.48, 0.32], [l * 0.49, 0.32], [l * 0.49, noseH],
        [l * 0.26, noseH + 0.08, l * 0.16, noseH + 0.14],
        [l * 0.02, roofH], [-l * 0.18, roofH],
        [-l * 0.36, noseH + 0.18, -l * 0.48, noseH + 0.1]
      ], w, paintMat, 0.11);
      bodyTilt.add(carBody);
      // Curved tinted canopy bubble
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(w * 0.43, 18, 12), glassMat);
      canopy.scale.set(1.0, isSuper ? 0.56 : 0.64, isSuper ? 1.85 : 1.95);
      canopy.position.set(0, roofH - 0.18, -0.08);
      bodyTilt.add(canopy);
      // Carbon rear wing spoiler
      const wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.06, 0.32), darkMat);
      wing.position.set(0, noseH + 0.38, -l * 0.42);
      bodyTilt.add(wing);
      for (const sx of [-w * 0.26, w * 0.26]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), darkMat);
        strut.position.set(sx, noseH + 0.22, -l * 0.42);
        bodyTilt.add(strut);
      }
      // Dual chrome exhaust pipes
      for (const sx of [-0.36, 0.36]) {
        const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 10), chromeMat);
        ex.rotation.x = Math.PI / 2;
        ex.position.set(sx, 0.42, -l * 0.49);
        bodyTilt.add(ex);
      }
    } else {
      // Sleek beveled Sedan & Police Interceptor
      const sedBody = extrudeProfile([
        [-l * 0.48, 0.38], [l * 0.48, 0.38], [l * 0.48, 0.88],
        [l * 0.24, 0.95], [l * 0.06, 1.42], [-l * 0.24, 1.42],
        [-l * 0.38, 0.96], [-l * 0.48, 0.9]
      ], w, paintMat, 0.11);
      bodyTilt.add(sedBody);
      if (type === 'police') {
        const roofCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.46, l * 0.34), whiteMat);
        roofCap.position.set(0, 1.22, -l * 0.09);
        bodyTilt.add(roofCap);
      }
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.34, l * 0.34), glassMat);
      glass.position.set(0, 1.18, -l * 0.09);
      bodyTilt.add(glass);
    }

    // Side mirrors (on all 4-wheel vehicles except bus)
    if (type !== 'motorcycle' && type !== 'bus') {
      for (const sx of [-w * 0.54, w * 0.54]) {
        const mir = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), darkMat);
        mir.scale.set(1.2, 0.72, 0.85);
        mir.position.set(sx, 0.98, l * 0.14);
        bodyTilt.add(mir);
      }
    }

    // Police lightbar
    let sirenL = null, sirenR = null;
    if (type === 'police') {
      sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0xff2b4a }));
      sirenL.position.set(-0.32, h + 0.08, 0);
      bodyTilt.add(sirenL);
      sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.26), new THREE.MeshBasicMaterial({ color: 0x2b8cff }));
      sirenR.position.set(0.32, h + 0.08, 0);
      bodyTilt.add(sirenR);
    }

    // Sleek rounded Headlights & Taillights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0x8f1a1a });
    const lightOffX = type === 'motorcycle' ? 0 : w * 0.34;
    const headCount = type === 'motorcycle' ? [0] : [-lightOffX, lightOffX];
    for (const lx of headCount) {
      const hl = new THREE.Mesh(new THREE.SphereGeometry(type === 'motorcycle' ? 0.11 : 0.16, 10, 8), hlMat);
      hl.scale.set(1.25, 0.65, 0.35);
      hl.position.set(lx, type === 'bus' ? 0.95 : 0.72, l / 2 + 0.02);
      bodyTilt.add(hl);
      const tl = new THREE.Mesh(new THREE.SphereGeometry(type === 'motorcycle' ? 0.1 : 0.17, 10, 8), tlMat);
      tl.scale.set(1.35, 0.58, 0.35);
      tl.position.set(lx, type === 'bus' ? 0.95 : 0.76, -l / 2 - 0.02);
      bodyTilt.add(tl);
    }

    // Soft headlight cone glow on ground
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.4, 9),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.18, depthWrite: false })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0, 0.08, l / 2 + 4.6);
    beam.visible = false;
    g.add(beam);

    // Wheels
    const wheels = [];
    const wheelRadius = type === 'bus' ? 0.54 : (type === 'suv' || type === 'pickup' ? 0.44 : (type === 'motorcycle' ? 0.36 : 0.37));
    const wheelWidth = type === 'motorcycle' ? 0.16 : 0.28;
    const wx = type === 'motorcycle' ? 0 : w * 0.5 - 0.04;
    const wzF = l * 0.32;
    const wzB = -l * 0.32;
    const wPositions = type === 'motorcycle' ? [[0, wzF, true], [0, wzB, false]] : [[-wx, wzF, true], [wx, wzF, true], [-wx, wzB, false], [wx, wzB, false]];

    for (const [px, pz, isFront] of wPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(px, wheelRadius, pz);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius, wheelRadius, wheelWidth, 12), tireMat);
      tire.rotation.z = Math.PI / 2;
      pivot.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(wheelRadius * 0.55, wheelRadius * 0.55, wheelWidth + 0.02, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      pivot.add(rim);
      g.add(pivot);
      wheels.push({ pivot, tire, rim, isFront });
    }

    return { g, bodyTilt, wheels, hlMat, tlMat, beam, sirenL, sirenR };
  }

  function spawnVehicle({ type, x, z, yaw = 0, isAI = false, parked = false, color = null, axis = 'ns', dir = 1, roadLine = 0 }) {
    const spec = SC.CONFIG.VEHICLE_SPECS[type] || SC.CONFIG.VEHICLE_SPECS.sedan;
    const col = color || SC.Utils.pick(paintPalette);
    const visual = createVehicleMesh(type, col);
    visual.g.position.set(x, 0, z);
    visual.g.rotation.y = yaw;
    sceneRef.add(visual.g);

    const v = {
      id: nextId++,
      type, spec,
      x, y: 0, z, yaw,
      speed: 0,
      steer: 0,
      isAI, parked,
      isPlayer: false,
      isPoliceChasing: false,
      axis, dir, roadLine,
      aiTurnCooldown: 0,
      lightsOn: SC.World.isNight(),
      braking: false,
      drifting: false,
      visual
    };
    vehicles.push(v);
    return v;
  }

  function spawnSmoke(x, y, z) {
    if (smokePool.length > 55) return;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.48 })
    );
    m.position.set(x, y, z);
    sceneRef.add(m);
    smokePool.push({ m, life: 0.65 });
  }

  function spawnInitialTraffic() {
    const types = ['sedan', 'sedan', 'suv', 'sports', 'supercar', 'pickup', 'motorcycle', 'bus', 'van', 'police'];
    const nsRoads = SC.CONFIG.ROAD_CENTERS;
    const ewRoads = SC.CONFIG.ROAD_Z_CENTERS;
    const lo = SC.CONFIG.LANE_OFFSET;

    for (let i = 0; i < targetTraffic; i++) {
      const axis = i % 2 === 0 ? 'ns' : 'ew';
      const dir = Math.random() > 0.5 ? 1 : -1;
      const type = SC.Utils.pick(types);
      if (axis === 'ns') {
        const roadLine = SC.Utils.pick(nsRoads);
        const x = roadLine + (dir > 0 ? lo : -lo);
        const z = SC.Utils.rand(-210, 210);
        spawnVehicle({ type, x, z, yaw: dir > 0 ? 0 : Math.PI, isAI: true, axis: 'ns', dir, roadLine });
      } else {
        const roadLine = SC.Utils.pick(ewRoads);
        const z = roadLine + (dir > 0 ? -lo : lo);
        const x = SC.Utils.rand(-210, 120);
        spawnVehicle({ type, x, z, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, isAI: true, axis: 'ew', dir, roadLine });
      }
    }
  }

  function init(scene) {
    sceneRef = scene;
    vehicles.length = 0;
    smokePool.length = 0;

    // Spawn parked signature vehicles
    for (const spot of SC.World.parkingSpots) {
      spawnVehicle({ type: spot.type, x: spot.x, z: spot.z, yaw: spot.yaw, parked: true });
    }
    spawnInitialTraffic();
  }

  function setTrafficDensity(ratio) {
    targetTraffic = Math.max(6, Math.round(36 * ratio));
    // Trim excess AI vehicles if lowered
    let aiCount = vehicles.filter(v => v.isAI && !v.isPlayer).length;
    for (let i = vehicles.length - 1; i >= 0 && aiCount > targetTraffic; i--) {
      if (vehicles[i].isAI && !vehicles[i].isPlayer) {
        sceneRef.remove(vehicles[i].visual.g);
        vehicles.splice(i, 1);
        aiCount--;
      }
    }
    while (aiCount < targetTraffic) {
      const types = ['sedan', 'suv', 'sports', 'pickup', 'van', 'motorcycle'];
      const roadLine = SC.Utils.pick(SC.CONFIG.ROAD_CENTERS);
      const dir = Math.random() > 0.5 ? 1 : -1;
      spawnVehicle({
        type: SC.Utils.pick(types),
        x: roadLine + (dir > 0 ? SC.CONFIG.LANE_OFFSET : -SC.CONFIG.LANE_OFFSET),
        z: dir > 0 ? -220 : 220,
        yaw: dir > 0 ? 0 : Math.PI,
        isAI: true, axis: 'ns', dir, roadLine
      });
      aiCount++;
    }
  }

  function getNearestVehicle(px, pz, maxDist = 4.6) {
    let best = null, bestD = maxDist;
    for (const v of vehicles) {
      const d = Math.hypot(px - v.x, pz - v.z);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  function enterVehicle(v, player) {
    v.isPlayer = true;
    v.isAI = false;
    v.parked = false;
    player.inVehicle = v;
    player.stats.vehiclesDriven++;
    SC.Player.hideMesh(true);
    SC.Audio.door(true);
    if (v.type === 'police') {
      SC.Main.addWanted(2);
      SC.UI.toast(`Stole Police Interceptor! Top: ${Math.round(v.spec.maxSpeed * 3.6)} km/h`);
    } else {
      SC.UI.toast(`${v.spec.name} (${v.spec.label}) • Top: ${Math.round(v.spec.maxSpeed * 3.6)} km/h`);
    }
  }

  function exitVehicle(player) {
    const v = player.inVehicle;
    if (!v) return;
    v.isPlayer = false;
    v.speed *= 0.35;
    v.braking = true;
    // Place Jason cleanly beside the vehicle (try left side, fallback right side if blocked)
    const offsetDist = v.spec.w * 0.85 + 1.0;
    let ex = v.x - Math.cos(v.yaw) * offsetDist;
    let ez = v.z + Math.sin(v.yaw) * offsetDist;
    const blocked = (px, pz) => SC.World.colliders.some(c => px > c.minX - 0.5 && px < c.maxX + 0.5 && pz > c.minZ - 0.5 && pz < c.maxZ + 0.5);
    if (blocked(ex, ez)) {
      ex = v.x + Math.cos(v.yaw) * offsetDist;
      ez = v.z - Math.sin(v.yaw) * offsetDist;
    }
    if (blocked(ex, ez)) {
      ex = v.x;
      ez = v.z + v.spec.l * 0.65 + 1.0;
    }
    player.inVehicle = null;
    SC.Player.setPosition(ex, 0, ez, v.yaw);
    SC.Player.hideMesh(false);
    SC.Audio.door(false);
  }

  function resolveWorldHits(v) {
    const r = v.spec.w * 0.62;
    const hitList = (list) => {
      for (const c of list) {
        if (c.doorRef && c.doorRef.open) continue;
        const cx = SC.Utils.clamp(v.x, c.minX, c.maxX);
        const cz = SC.Utils.clamp(v.z, c.minZ, c.maxZ);
        const dx = v.x - cx, dz = v.z - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < r * r && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          v.x += (dx / d) * (r - d);
          v.z += (dz / d) * (r - d);
          if (v.isPlayer && Math.abs(v.speed) > 6) {
            SC.Audio.crash(Math.abs(v.speed) / 35);
          }
          v.speed *= -0.25;
        }
      }
    };
    hitList(SC.World.colliders);
    hitList(SC.Interiors.wallColliders);

    // Keep within map & out of deep ocean
    if (v.x > 205) { v.x = 205; v.speed *= -0.2; }
    if (v.x < -290) { v.x = -290; v.speed *= -0.2; }
    if (v.z > 280) { v.z = 280; v.speed *= -0.2; }
    if (v.z < -280) { v.z = -280; v.speed *= -0.2; }
  }

  function update(dt, elapsed, keys, player, wanted) {
    const isNight = SC.World.isNight();

    for (const v of vehicles) {
      if (v.isPlayer) {
        // Player arcade-sim driving physics
        const throttle = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        const steerIn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
        const handbrake = !!keys.Space;

        if (throttle > 0) {
          v.speed += v.spec.accel * dt;
          v.braking = false;
        } else if (throttle < 0) {
          if (v.speed > 1.5) { v.speed -= v.spec.brake * dt; v.braking = true; }
          else { v.speed -= v.spec.accel * 0.55 * dt; v.braking = false; }
        } else {
          v.speed *= Math.pow(0.28, dt);
          v.braking = false;
        }

        if (handbrake) {
          v.speed *= Math.pow(0.18, dt);
          v.braking = true;
        }

        v.speed = SC.Utils.clamp(v.speed, -v.spec.maxSpeed * 0.35, v.spec.maxSpeed);
        v.steer = SC.Utils.lerp(v.steer, steerIn * 0.45, dt * 10);

        const speedFactor = SC.Utils.clamp(Math.abs(v.speed) / 8, 0, 1);
        const dirSign = v.speed >= -0.2 ? 1 : -1;
        const driftMult = handbrake ? 1.48 : 1.0;
        v.yaw += steerIn * v.spec.turn * speedFactor * dirSign * driftMult * dt;
        v.drifting = handbrake && Math.abs(v.speed) > 9 && Math.abs(steerIn) > 0.1;

        v.x += Math.sin(v.yaw) * v.speed * dt;
        v.z += Math.cos(v.yaw) * v.speed * dt;
        resolveWorldHits(v);

        if (v.drifting && Math.random() < 0.7) {
          spawnSmoke(v.x - Math.sin(v.yaw) * v.spec.l * 0.36, 0.25, v.z - Math.cos(v.yaw) * v.spec.l * 0.36);
        }

        // Sync player coordinates with vehicle
        player.x = v.x;
        player.z = v.z;
        player.yaw = v.yaw;

        // Suspension pitch & roll feel
        v.visual.bodyTilt.rotation.z = SC.Utils.lerp(v.visual.bodyTilt.rotation.z, steerIn * speedFactor * 0.055, dt * 8);
        v.visual.bodyTilt.rotation.x = SC.Utils.lerp(v.visual.bodyTilt.rotation.x, -throttle * 0.025 + (v.braking ? 0.04 : 0), dt * 8);
      } else if (v.isAI) {
        // Police chase mode if wanted > 0
        if (v.type === 'police' && wanted > 0) {
          v.isPoliceChasing = true;
          const dx = player.x - v.x, dz = player.z - v.z;
          const targetYaw = Math.atan2(dx, dz);
          v.yaw = SC.Utils.lerpAngle(v.yaw, targetYaw, dt * 2.4);
          const d = Math.hypot(dx, dz);
          const targetSpd = d > 10 ? 21 : 4;
          v.speed = SC.Utils.lerp(v.speed, targetSpd, dt * 3);
          v.x += Math.sin(v.yaw) * v.speed * dt;
          v.z += Math.cos(v.yaw) * v.speed * dt;
          resolveWorldHits(v);
        } else {
          v.isPoliceChasing = false;
          // Standard lane-following traffic AI obeying traffic lights
          let shouldStop = false;

          // Check traffic lights ahead
          if (v.axis === 'ns') {
            for (const iz of SC.CONFIG.ROAD_Z_CENTERS) {
              const dist = (iz - v.z) * v.dir;
              if (dist > 8 && dist < 19 && SC.World.getTrafficLightState('ns') !== 'green') {
                shouldStop = true;
                break;
              }
            }
          } else {
            for (const ix of SC.CONFIG.ROAD_CENTERS) {
              const dist = (ix - v.x) * v.dir;
              if (dist > 8 && dist < 19 && SC.World.getTrafficLightState('ew') !== 'green') {
                shouldStop = true;
                break;
              }
            }
          }

          // Check obstacles ahead (other vehicles or player)
          const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
          for (const other of vehicles) {
            if (other === v) continue;
            const dx = other.x - v.x, dz = other.z - v.z;
            const d = Math.hypot(dx, dz);
            if (d < 10.5 && (dx * fx + dz * fz) / (d + 0.01) > 0.78) {
              shouldStop = true; break;
            }
          }
          const pdx = player.x - v.x, pdz = player.z - v.z;
          const pd = Math.hypot(pdx, pdz);
          if (!player.inVehicle && pd < 8.5 && (pdx * fx + pdz * fz) / (pd + 0.01) > 0.75) {
            shouldStop = true;
          }

          v.braking = shouldStop;
          const cruise = v.type === 'bus' ? 9.5 : 12.5;
          v.speed = SC.Utils.lerp(v.speed, shouldStop ? 0 : cruise, dt * (shouldStop ? 5.5 : 2.2));
          v.x += fx * v.speed * dt;
          v.z += fz * v.speed * dt;

          // Wrap cleanly around road bounds
          if (v.axis === 'ns') {
            if (v.z > 235) v.z = -235;
            if (v.z < -235) v.z = 235;
          } else {
            if (v.x > 132) v.x = -230;
            if (v.x < -230) v.x = 132;
          }
        }
        v.lightsOn = isNight;
      }

      // Apply transform & spin wheels
      v.visual.g.position.set(v.x, v.y, v.z);
      v.visual.g.rotation.y = v.yaw;
      for (const wObj of v.visual.wheels) {
        wObj.tire.rotation.x += v.speed * dt * 2.4;
        wObj.rim.rotation.x += v.speed * dt * 2.4;
        if (wObj.isFront) wObj.pivot.rotation.y = v.steer;
      }

      // Headlights & brake lights
      v.visual.beam.visible = v.lightsOn;
      v.visual.hlMat.color.setHex(v.lightsOn ? 0xfff8dc : 0x555555);
      v.visual.tlMat.color.setHex(v.braking ? 0xff2222 : (v.lightsOn ? 0xaa2222 : 0x451212));

      // Police siren flashers
      if (v.type === 'police' && v.visual.sirenL) {
        const flash = Math.floor(elapsed * 8) % 2 === 0;
        const active = v.isPoliceChasing || wanted > 0 || v.isPlayer;
        v.visual.sirenL.material.color.setHex(active && flash ? 0xff2b4a : 0x331118);
        v.visual.sirenR.material.color.setHex(active && !flash ? 0x2b8cff : 0x112238);
      }
    }

    // Simple car-to-car bump collision
    for (let i = 0; i < vehicles.length; i++) {
      for (let j = i + 1; j < vehicles.length; j++) {
        const a = vehicles[i], b = vehicles[j];
        if (!a.isPlayer && !b.isPlayer) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const minD = (a.spec.w + b.spec.w) * 0.72;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.001) {
          const d = Math.sqrt(dSq);
          const push = (minD - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
          if (Math.abs(a.speed - b.speed) > 6) {
            SC.Audio.crash(0.5);
            if (a.type === 'police' || b.type === 'police') SC.Main.addWanted(1);
          }
          a.speed *= 0.65; b.speed *= 0.65;
        }
      }
    }

    // Fade smoke puffs
    for (let i = smokePool.length - 1; i >= 0; i--) {
      const s = smokePool[i];
      s.life -= dt;
      s.m.position.y += dt * 1.1;
      s.m.scale.multiplyScalar(1 + dt * 1.8);
      s.m.material.opacity = Math.max(0, s.life * 0.65);
      if (s.life <= 0) {
        sceneRef.remove(s.m);
        smokePool.splice(i, 1);
      }
    }
  }

  return {
    init, update, setTrafficDensity, getNearestVehicle, enterVehicle, exitVehicle,
    vehicles
  };
})();
