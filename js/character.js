window.SC = window.SC || {};

SC.Player = (() => {
  let root = null;
  let bodyGroup = null;
  let head = null, torsoGroup = null;
  let lArm = null, rArm = null, lForearm = null, rForearm = null;
  let lLeg = null, rLeg = null, lCalf = null, rCalf = null;
  let gunMeshes = [];
  let muzzleMesh = null;
  let punchSide = 1;
  let punchAnim = 0;
  let attackCooldown = 0;
  let muzzleTimer = 0;
  let tracerPool = [];
  let sceneRef = null;

  const state = {
    x: -120, y: 0, z: -101,
    vx: 0, vy: 0, vz: 0,
    yaw: 0,
    grounded: true,
    crouching: false,
    sprinting: false,
    animTime: 0,
    landSquat: 0,
    health: 100,
    stamina: 100,
    cash: 2500,
    weaponIdx: 0, // 0: Fists, 1: Pistol, 2: SMG, 3: Shotgun
    inVehicle: null,
    insideBuilding: null,
    camYaw: Math.PI,
    camPitch: 0.24,
    camMode: 0,
    camDist: 7.2,
    stepTimer: 0,
    sensitivity: 1.0,
    invertY: false,
    stats: { vehiclesDriven: 0, npcsMet: 0, kills: 0, arrests: 0 }
  };

  function buildJason(scene) {
    sceneRef = scene;
    root = new THREE.Group();
    bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a27c, roughness: 0.56, metalness: 0.04 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x241810, roughness: 0.78 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x245d6d, roughness: 0.62, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.015 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.76 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a3444, roughness: 0.78 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.42 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf0f2f5, roughness: 0.38 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xd6d9de, roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.85 });

    // --- SCULPTED ANATOMICALLY PROPORTIONED TORSO ---
    torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.15, 0);
    bodyGroup.add(torsoGroup);

    // Tapered athletic chest/waist (rounded cylinder)
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.56, 16), jacketMat);
    chest.scale.set(1.16, 1, 0.74);
    chest.position.y = 0.04;
    chest.castShadow = true;
    torsoGroup.add(chest);

    // Inner crew-neck tee front strip
    const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.54, 12), shirtMat);
    tee.scale.set(1.1, 1, 0.62);
    tee.position.set(0, 0.04, 0.095);
    torsoGroup.add(tee);

    // Rounded shoulders cap / jacket yoke
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 12), jacketMat);
    shoulders.scale.set(1.22, 0.45, 0.72);
    shoulders.position.set(0, 0.27, 0);
    shoulders.castShadow = true;
    torsoGroup.add(shoulders);

    // Jacket collar
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 8, 18), jacketMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.34, 0.0);
    torsoGroup.add(collar);

    // Pelvis / hips & leather belt with metallic buckle
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.18, 0.18, 14), pantsMat);
    pelvis.scale.set(1.12, 1, 0.76);
    pelvis.position.y = -0.27;
    pelvis.castShadow = true;
    torsoGroup.add(pelvis);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.196, 0.055, 14), beltMat);
    belt.scale.set(1.13, 1, 0.78);
    belt.position.y = -0.21;
    torsoGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.025), metalMat);
    buckle.position.set(0, -0.21, 0.155);
    torsoGroup.add(buckle);

    // --- SMOOTH SCULPTED HEAD, FACE, HAIR & AVIATORS ---
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.16, 12), skinMat);
    neck.position.set(0, 1.54, 0);
    neck.castShadow = true;
    bodyGroup.add(neck);

    head = new THREE.Group();
    head.position.set(0, 1.69, 0.01);
    bodyGroup.add(head);

    // Rounded oval cranium
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 18), skinMat);
    cranium.scale.set(0.92, 1.12, 0.98);
    cranium.castShadow = true;
    head.add(cranium);

    // Subtle sculpted jaw / chin
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), skinMat);
    jaw.scale.set(0.88, 0.78, 0.9);
    jaw.position.set(0, -0.08, 0.032);
    head.add(jaw);

    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), skinMat);
      ear.scale.set(0.45, 1.0, 0.72);
      ear.position.set(side * 0.132, -0.01, -0.01);
      head.add(ear);
    }

    // Subtle nose bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 8), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, -0.01, 0.142);
    head.add(nose);

    // Sleek Aviator sunglasses (curved reflective lenses + bridge)
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.06, metalness: 0.92 });
    for (const side of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), lensMat);
      lens.scale.set(1.05, 0.74, 0.25);
      lens.position.set(side * 0.052, 0.022, 0.128);
      head.add(lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.01, 0.014), metalMat);
    bridge.position.set(0, 0.035, 0.135);
    head.add(bridge);

    // Layered smooth sculpted hair (modern short coastal fade)
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14), hairMat);
    hairTop.scale.set(0.95, 0.72, 1.02);
    hairTop.position.set(0, 0.075, -0.015);
    head.add(hairTop);
    const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), hairMat);
    hairWave.scale.set(1.15, 0.48, 0.92);
    hairWave.position.set(0.015, 0.128, 0.055);
    hairWave.rotation.x = -0.22;
    head.add(hairWave);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), hairMat);
    hairBack.scale.set(0.94, 0.78, 0.85);
    hairBack.position.set(0, 0.02, -0.06);
    head.add(hairBack);

    // --- TWO-SEGMENT SMOOTH ARMS ---
    const makeArm = (side) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.285, 1.42, 0);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), jacketMat);
      shoulderPivot.add(deltoid);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.30, 12), jacketMat);
      upper.position.y = -0.15;
      upper.castShadow = true;
      shoulderPivot.add(upper);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.30, 0);
      shoulderPivot.add(elbowPivot);

      const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
      elbowPivot.add(elbowBall);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.044, 0.28, 12), skinMat);
      forearm.position.y = -0.14;
      forearm.castShadow = true;
      elbowPivot.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
      hand.scale.set(0.78, 1.18, 0.92);
      hand.position.set(0, -0.30, 0.01);
      elbowPivot.add(hand);

      bodyGroup.add(shoulderPivot);
      return { shoulderPivot, elbowPivot };
    };
    const leftA = makeArm(-1);
    const rightA = makeArm(1);
    lArm = leftA.shoulderPivot; lForearm = leftA.elbowPivot;
    rArm = rightA.shoulderPivot; rForearm = rightA.elbowPivot;

    // 3D Weapon models mounted in Jason's right hand (index 1..3)
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.28, metalness: 0.82 });
    const woodStock = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.65 });

    const pistol = new THREE.Group();
    const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.24), gunMat);
    pSlide.position.set(0, 0, 0.12);
    const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), gunMat);
    pGrip.position.set(0, -0.06, 0.02);
    pistol.add(pSlide, pGrip);
    pistol.position.set(0, -0.29, 0.04);
    pistol.visible = false;
    rForearm.add(pistol);

    const smg = new THREE.Group();
    const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.42), gunMat);
    sBody.position.set(0, 0, 0.16);
    const sMag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.06), gunMat);
    sMag.position.set(0, -0.1, 0.14);
    smg.add(sBody, sMag);
    smg.position.set(0, -0.29, 0.05);
    smg.visible = false;
    rForearm.add(smg);

    const shotgun = new THREE.Group();
    const shBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 8), gunMat);
    shBarrel.rotation.x = Math.PI / 2;
    shBarrel.position.set(0, 0.02, 0.28);
    const shPump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.24), woodStock);
    shPump.position.set(0, -0.02, 0.18);
    shotgun.add(shBarrel, shPump);
    shotgun.position.set(0, -0.28, 0.06);
    shotgun.visible = false;
    rForearm.add(shotgun);

    gunMeshes = [null, pistol, smg, shotgun];

    muzzleMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe066 })
    );
    muzzleMesh.position.set(0, -0.28, 0.56);
    muzzleMesh.visible = false;
    rForearm.add(muzzleMesh);

    // --- TWO-SEGMENT SMOOTH LEGS + SCULPTED SNEAKERS ---
    const makeLeg = (side) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.115, 0.86, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.42, 14), pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.42, 0);
      hipPivot.add(kneePivot);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), pantsMat);
      kneePivot.add(kneeCap);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.058, 0.39, 14), pantsMat);
      calf.position.y = -0.19;
      calf.castShadow = true;
      kneePivot.add(calf);

      // Sculpted sneaker (rounded upper + rubber sole + heel)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.41, 0.045);
      const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.042, 12), soleMat);
      sole.scale.set(0.95, 1, 1.85);
      shoeGroup.add(sole);
      const upperShoe = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), shoeMat);
      upperShoe.scale.set(0.92, 0.68, 1.72);
      upperShoe.position.set(0, 0.032, 0.005);
      shoeGroup.add(upperShoe);
      kneePivot.add(shoeGroup);

      bodyGroup.add(hipPivot);
      return { hipPivot, kneePivot };
    };
    const leftL = makeLeg(-1);
    const rightL = makeLeg(1);
    lLeg = leftL.hipPivot; lCalf = leftL.kneePivot;
    rLeg = rightL.hipPivot; rCalf = rightL.kneePivot;

    root.position.set(state.x, state.y, state.z);
    scene.add(root);
  }

  function resolveCollisions(nx, nz, radius) {
    let x = SC.Utils.clamp(nx, -295, 206);
    let z = SC.Utils.clamp(nz, -295, 295);

    const resolveBoxList = (list) => {
      for (const c of list) {
        if (c.doorRef && c.doorRef.open) continue;
        if (c.maxY < state.y + 0.35) continue;
        const closestX = SC.Utils.clamp(x, c.minX, c.maxX);
        const closestZ = SC.Utils.clamp(z, c.minZ, c.maxZ);
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < radius * radius) {
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            x += (dx / dist) * (radius - dist);
            z += (dz / dist) * (radius - dist);
          } else {
            x += radius;
          }
        }
      }
    };

    resolveBoxList(SC.World.colliders);
    resolveBoxList(SC.Interiors.wallColliders);

    for (const t of SC.World.trees) {
      const dx = x - t.x;
      const dz = z - t.z;
      const minD = radius + t.r;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        x = t.x + (dx / d) * minD;
        z = t.z + (dz / d) * minD;
      }
    }

    return { x, z };
  }

  function isRayBlocked(ax, az, bx, bz, yLevel) {
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = SC.Utils.lerp(ax, bx, t);
      const pz = SC.Utils.lerp(az, bz, t);
      for (const c of SC.World.colliders) {
        if (c.maxY > yLevel && px > c.minX - 0.35 && px < c.maxX + 0.35 && pz > c.minZ - 0.35 && pz < c.maxZ + 0.35) {
          return true;
        }
      }
      if (!state.insideBuilding) {
        for (const c of SC.Interiors.wallColliders) {
          if (c.kind !== 'wall') continue;
          if (c.maxY > yLevel && px > c.minX - 0.25 && px < c.maxX + 0.25 && pz > c.minZ - 0.25 && pz < c.maxZ + 0.25) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function updateOnFoot(dt, keys) {
    if (!root) return;
    root.visible = true;

    const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const moving = fwd !== 0 || side !== 0;

    state.crouching = !!(keys.ControlLeft || keys.ControlRight);
    const wantSprint = !!(keys.ShiftLeft || keys.ShiftRight) && moving && !state.crouching && state.stamina > 8;
    state.sprinting = wantSprint;

    if (wantSprint) state.stamina = Math.max(0, state.stamina - dt * 22);
    else state.stamina = Math.min(100, state.stamina + dt * 16);

    const speed = state.crouching ? 3.2 : (wantSprint ? 11.4 : 6.2);

    const forwardX = -Math.sin(state.camYaw);
    const forwardZ = -Math.cos(state.camYaw);
    const rightX = Math.cos(state.camYaw);
    const rightZ = -Math.sin(state.camYaw);

    let mx = forwardX * fwd + rightX * side;
    let mz = forwardZ * fwd + rightZ * side;
    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len; mz /= len;
      const targetYaw = Math.atan2(mx, mz);
      state.yaw = SC.Utils.lerpAngle(state.yaw, targetYaw, Math.min(1, dt * 12));
    }

    const targetVx = len > 0.01 ? mx * speed : 0;
    const targetVz = len > 0.01 ? mz * speed : 0;
    state.vx = SC.Utils.lerp(state.vx, targetVx, Math.min(1, dt * 12));
    state.vz = SC.Utils.lerp(state.vz, targetVz, Math.min(1, dt * 12));

    if (keys.Space && state.grounded) {
      state.vy = 9.4;
      state.grounded = false;
    }

    const wasAir = !state.grounded;
    state.vy -= SC.CONFIG.GRAVITY * dt;
    state.y += state.vy * dt;
    if (state.y <= 0) {
      state.y = 0;
      if (wasAir && state.vy < -5) {
        state.landSquat = 0.22;
        SC.Audio.footstep(state.insideBuilding ? 'wood' : 'concrete');
      }
      state.vy = 0;
      state.grounded = true;
    }

    const res = resolveCollisions(state.x + state.vx * dt, state.z + state.vz * dt, SC.CONFIG.PLAYER_RADIUS);
    state.x = res.x;
    state.z = res.z;

    // Articulated organic animation with natural elbow & knee bends!
    const hSpeed = Math.hypot(state.vx, state.vz);
    state.landSquat = Math.max(0, state.landSquat - dt * 1.4);
    const crouchOffset = state.crouching ? -0.32 : 0;

    if (!state.grounded) {
      lLeg.rotation.x = -0.35; rLeg.rotation.x = 0.35;
      lCalf.rotation.x = 0.72; rCalf.rotation.x = 0.38;
      lArm.rotation.x = -0.65; rArm.rotation.x = 0.45;
      lForearm.rotation.x = -0.55; rForearm.rotation.x = -0.45;
      bodyGroup.position.y = crouchOffset;
    } else if (hSpeed > 0.45) {
      state.animTime += dt * (hSpeed * 1.62);
      const s = Math.sin(state.animTime);
      const c = Math.cos(state.animTime);
      const amp = SC.Utils.clamp(hSpeed / 9.2, 0.32, 0.92);

      lLeg.rotation.x = s * 0.78 * amp;
      rLeg.rotation.x = -s * 0.78 * amp;
      lCalf.rotation.x = Math.max(0.06, -c * 0.72 * amp + 0.14);
      rCalf.rotation.x = Math.max(0.06, c * 0.72 * amp + 0.14);

      lArm.rotation.x = -s * 0.65 * amp;
      rArm.rotation.x = s * 0.65 * amp;
      lForearm.rotation.x = -(0.22 + Math.max(0, s * 0.45) * amp);
      rForearm.rotation.x = -(0.22 + Math.max(0, -s * 0.45) * amp);

      torsoGroup.rotation.x = wantSprint ? 0.18 : 0.06;
      torsoGroup.rotation.y = s * 0.065;
      bodyGroup.position.y = crouchOffset + Math.abs(s) * 0.065 - state.landSquat;

      state.stepTimer -= dt * (hSpeed / 5.5);
      if (state.stepTimer <= 0) {
        state.stepTimer = 0.42;
        const surf = state.insideBuilding ? 'wood' : (state.x > SC.CONFIG.BEACH_X_START ? 'sand' : 'concrete');
        SC.Audio.footstep(surf);
      }
    } else {
      state.animTime += dt * 2.0;
      const br = Math.sin(state.animTime);
      lLeg.rotation.x = SC.Utils.lerp(lLeg.rotation.x, 0, dt * 10);
      rLeg.rotation.x = SC.Utils.lerp(rLeg.rotation.x, 0, dt * 10);
      lCalf.rotation.x = SC.Utils.lerp(lCalf.rotation.x, state.crouching ? 0.75 : 0.04, dt * 10);
      rCalf.rotation.x = SC.Utils.lerp(rCalf.rotation.x, state.crouching ? 0.75 : 0.04, dt * 10);
      lArm.rotation.x = SC.Utils.lerp(lArm.rotation.x, 0.03 * br, dt * 10);
      rArm.rotation.x = SC.Utils.lerp(rArm.rotation.x, -0.03 * br, dt * 10);
      lForearm.rotation.x = SC.Utils.lerp(lForearm.rotation.x, -0.14, dt * 10);
      rForearm.rotation.x = SC.Utils.lerp(rForearm.rotation.x, -0.14, dt * 10);
      torsoGroup.rotation.x = SC.Utils.lerp(torsoGroup.rotation.x, state.crouching ? 0.28 : 0, dt * 10);
      torsoGroup.rotation.y = SC.Utils.lerp(torsoGroup.rotation.y, 0, dt * 8);
      bodyGroup.position.y = crouchOffset + br * 0.015 - state.landSquat;
    }

    // Gun aim posture & fist punch combo overlay
    attackCooldown = Math.max(0, attackCooldown - dt);
    if (muzzleTimer > 0) {
      muzzleTimer -= dt;
      if (muzzleMesh) muzzleMesh.visible = muzzleTimer > 0;
    }
    if (punchAnim > 0) {
      punchAnim = Math.max(0, punchAnim - dt * 4.5);
      const ext = Math.sin(punchAnim * Math.PI);
      if (punchSide > 0) {
        rArm.rotation.x = -1.45 * ext;
        rForearm.rotation.x = -0.25 * ext;
        torsoGroup.rotation.y = -0.35 * ext;
      } else {
        lArm.rotation.x = -1.45 * ext;
        lForearm.rotation.x = -0.25 * ext;
        torsoGroup.rotation.y = 0.35 * ext;
      }
    } else if (state.weaponIdx > 0) {
      // Aiming posture while holding a firearm
      rArm.rotation.x = -1.48;
      rForearm.rotation.x = -0.06;
    }

    // Fade bullet tracers
    for (let i = tracerPool.length - 1; i >= 0; i--) {
      tracerPool[i].life -= dt;
      if (tracerPool[i].life <= 0) {
        sceneRef.remove(tracerPool[i].line);
        tracerPool.splice(i, 1);
      }
    }

    root.position.set(state.x, state.y, state.z);
    root.rotation.y = state.yaw;
  }

  function setWeapon(idx) {
    state.weaponIdx = ((idx % SC.CONFIG.WEAPONS.length) + SC.CONFIG.WEAPONS.length) % SC.CONFIG.WEAPONS.length;
    for (let i = 1; i < gunMeshes.length; i++) {
      if (gunMeshes[i]) gunMeshes[i].visible = (i === state.weaponIdx);
    }
    return SC.CONFIG.WEAPONS[state.weaponIdx];
  }

  function spawnTracer(x1, y1, z1, x2, y2, z2) {
    if (!sceneRef) return;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x2, y2, z2)
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9 }));
    sceneRef.add(line);
    tracerPool.push({ line, life: 0.08 });
  }

  function attack() {
    if (state.inVehicle || attackCooldown > 0) return false;
    const w = SC.CONFIG.WEAPONS[state.weaponIdx];
    attackCooldown = w.cooldown;

    // Face camera aim direction while fighting / shooting
    const dirX = -Math.sin(state.camYaw);
    const dirZ = -Math.cos(state.camYaw);
    state.yaw = Math.atan2(dirX, dirZ);

    if (w.id === 'fists') {
      punchSide *= -1;
      punchAnim = 1.0;
      SC.Audio.punch();
      // Hit nearest NPC or prop in front
      const hits = SC.Pedestrians.damageCone(state.x, state.z, dirX, dirZ, w.range, w.damage, w.knock, true);
      if (hits > 0) SC.Audio.crash(0.22);
      return true;
    }

    // Firearms: Pistol, SMG, Shotgun
    SC.Audio.gunshot(w.id);
    muzzleTimer = 0.06;
    if (muzzleMesh) {
      muzzleMesh.position.z = w.id === 'shotgun' ? 0.85 : (w.id === 'smg' ? 0.62 : 0.45);
      muzzleMesh.visible = true;
    }
    // Slight camera recoil kick
    state.camPitch = SC.Utils.clamp(state.camPitch + (w.id === 'shotgun' ? 0.045 : 0.015), -0.25, 1.05);

    const sx = state.x + dirX * 0.6;
    const sy = state.y + 1.38;
    const sz = state.z + dirZ * 0.6;

    // Panic nearby civilians when shooting
    SC.Pedestrians.spookNearby(state.x, state.z, 24);

    for (let p = 0; p < w.pellets; p++) {
      const ang = (Math.random() - 0.5) * w.spread;
      const rx = dirX * Math.cos(ang) - dirZ * Math.sin(ang);
      const rz = dirX * Math.sin(ang) + dirZ * Math.cos(ang);
      const hitDist = SC.Pedestrians.raycastBullet(sx, sz, rx, rz, w.range, w.damage, w.knock);
      // Impulse physics props hit by gunfire!
      for (const pr of SC.World.props) {
        const dx = pr.x - sx, dz = pr.z - sz;
        const proj = dx * rx + dz * rz;
        if (proj > 0 && proj < hitDist) {
          const perp = Math.abs(dx * -rz + dz * rx);
          if (perp < pr.r + 0.45) {
            SC.World.impulseProp(pr, rx * 14, 4.5, rz * 14);
          }
        }
      }
      spawnTracer(sx, sy, sz, sx + rx * hitDist, sy - 0.05, sz + rz * hitDist);
    }
    return true;
  }

  function updateCamera(camera, dt) {
    const inCar = !!state.inVehicle;
    let tx, ty, tz, desiredDist, desiredPitchOff = 0;

    if (inCar) {
      const v = state.inVehicle;
      tx = v.x; ty = v.y + 1.55; tz = v.z;
      if (state.camMode === 3) {
        const hx = v.x + Math.sin(v.yaw) * 1.1;
        const hz = v.z + Math.cos(v.yaw) * 1.1;
        camera.position.set(hx, v.y + 1.48, hz);
        camera.lookAt(v.x + Math.sin(v.yaw) * 16, v.y + 1.25, v.z + Math.cos(v.yaw) * 16);
        camera.fov = SC.Utils.lerp(camera.fov, 68 + Math.abs(v.speed) * 0.35, dt * 5);
        camera.updateProjectionMatrix();
        return;
      }
      const modeDists = [9.4, 6.8, 14.5, 9.4];
      desiredDist = modeDists[state.camMode];
      desiredPitchOff = state.camMode === 2 ? 0.36 : 0.12;
      const speedAbs = Math.abs(v.speed);
      if (speedAbs > 3.5) {
        state.camYaw = SC.Utils.lerpAngle(state.camYaw, v.yaw + Math.PI, dt * 2.2);
      }
      camera.fov = SC.Utils.lerp(camera.fov, 60 + speedAbs * 0.28, dt * 4);
      camera.updateProjectionMatrix();
    } else {
      tx = state.x; ty = state.y + (state.crouching ? 1.15 : 1.58); tz = state.z;
      if (state.camMode === 3) {
        const fx = -Math.sin(state.camYaw), fz = -Math.cos(state.camYaw);
        camera.position.set(tx + fx * 0.22, ty + 0.08, tz + fz * 0.22);
        camera.lookAt(tx + fx * 15, ty - Math.sin(state.camPitch) * 10, tz + fz * 15);
        return;
      }
      const inside = !!state.insideBuilding;
      const modeDists = inside ? [3.6, 2.7, 4.8, 3.6] : [6.2, 3.8, 10.6, 6.2];
      desiredDist = modeDists[state.camMode];
      desiredPitchOff = inside ? 0.42 : (state.camMode === 2 ? 0.45 : 0.04);
      camera.fov = SC.Utils.lerp(camera.fov, state.sprinting ? 64 : 58, dt * 5);
      camera.updateProjectionMatrix();
    }

    const pitch = SC.Utils.clamp(state.camPitch + desiredPitchOff, -0.18, 1.15);
    const ox = Math.sin(state.camYaw) * Math.cos(pitch);
    const oy = Math.sin(pitch);
    const oz = Math.cos(state.camYaw) * Math.cos(pitch);

    let safeDist = desiredDist;
    while (safeDist > 1.8 && isRayBlocked(tx, tz, tx + ox * safeDist, tz + oz * safeDist, ty + oy * safeDist * 0.5)) {
      safeDist -= 0.7;
    }
    state.camDist = SC.Utils.lerp(state.camDist, safeDist, Math.min(1, dt * 10));

    const cx = tx + ox * state.camDist;
    const cy = Math.max(0.65, ty + oy * state.camDist);
    const cz = tz + oz * state.camDist;
    camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 14));
    camera.lookAt(tx, ty + 0.12, tz);
  }

  function lookDelta(dx, dy) {
    const s = 0.0028 * state.sensitivity;
    state.camYaw -= dx * s;
    const sign = state.invertY ? -1 : 1;
    state.camPitch = SC.Utils.clamp(state.camPitch + dy * s * sign, -0.25, 1.05);
  }

  function setPosition(x, y, z, yaw = 0) {
    state.x = x; state.y = y; state.z = z;
    state.vx = 0; state.vy = 0; state.vz = 0;
    state.yaw = yaw;
    if (root) {
      root.position.set(x, y, z);
      root.rotation.y = yaw;
    }
  }

  function hideMesh(hidden) {
    if (root) root.visible = !hidden;
  }

  return {
    init: buildJason,
    updateOnFoot,
    updateCamera,
    lookDelta,
    setPosition,
    hideMesh,
    setWeapon,
    attack,
    state
  };
})();
