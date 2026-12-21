window.SC = window.SC || {};

SC.World = (() => {
  const colliders = [];     // Static AABB { minX, maxX, minZ, maxZ, maxY, kind }
  const roadMats = [];      // For wet road weather reflections
  const emissiveMats = [];  // Building facades that glow at night
  const lampBulbs = [];     // Street lamp emissive meshes
  const trafficLights = []; // { x, z, nsMats, ewMats }
  const landmarks = [];     // For minimap/world map
  const parkingSpots = [];  // { x, z, yaw, type }
  const trees = [];         // { x, z, r }
  const props = [];         // Dynamic physics objects { mesh, x, y, z, vx, vy, vz, r, h, rotV }

  let sceneRef = null;
  let oceanMesh = null;
  let ferrisWheel = null;
  let spireRing = null;
  let cloudsGroup = null;
  let sunMesh = null;
  let moonMesh = null;
  let starsPoints = null;
  let skyMat = null;
  let rainPoints = null;
  let hemiLight = null;
  let sunLight = null;
  let cityTime = 17.8; // Start at breathtaking golden sunset
  let lightCycleTimer = 0;
  let lightPhase = 0; // 0: NS Green, 1: NS Yellow, 2: EW Green, 3: EW Yellow
  const yachtGroups = [];

  function addCollider(cx, cz, w, d, h, kind = 'building') {
    colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2,
      minZ: cz - d / 2, maxZ: cz + d / 2,
      maxY: h, kind
    });
  }

  function isOnRoad(x, z, pad = 0) {
    const hw = SC.CONFIG.ROAD_WIDTH / 2 + pad;
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      if (Math.abs(x - rx) < hw && z > -245 && z < 245) return true;
    }
    for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
      if (Math.abs(z - rz) < hw && x > -245 && x < 140) return true;
    }
    return false;
  }

  function getTrafficLightState(axis) {
    if (axis === 'ns') {
      if (lightPhase === 0) return 'green';
      if (lightPhase === 1) return 'yellow';
      return 'red';
    }
    if (lightPhase === 2) return 'green';
    if (lightPhase === 3) return 'yellow';
    return 'red';
  }

  function buildSky(scene) {
    const skyGeo = new THREE.SphereGeometry(560, 28, 18);
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x28356b) },
        midColor: { value: new THREE.Color(0xdf6e76) },
        horizonColor: { value: new THREE.Color(0xffbe7b) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.24, h));
          col = mix(col, topColor, smoothstep(0.18, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Sun & Moon
    sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(18, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe6b0 })
    );
    scene.add(sunMesh);

    moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(11, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xdbe8ff })
    );
    scene.add(moonMesh);

    // Stars
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44 + 0.08;
      const r = 490;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsPoints = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, transparent: true, opacity: 0.4 }));
    scene.add(starsPoints);

    // Clouds
    cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffe6df, transparent: true, opacity: 0.72 });
    const rand = SC.Utils.seeded(42);
    for (let i = 0; i < 24; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(10 + rand() * 12, 8, 6), cloudMat);
        m.scale.set(1.8, 0.45, 1.2);
        m.position.set((p - 1.5) * 14, rand() * 3, (rand() - 0.5) * 8);
        cg.add(m);
      }
      cg.position.set((rand() - 0.5) * 680, 125 + rand() * 45, (rand() - 0.5) * 680);
      cloudsGroup.add(cg);
    }
    scene.add(cloudsGroup);

    // Rain particle volume around player
    const rainCount = 1200;
    const rainGeo = new THREE.BufferGeometry();
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 110;
      rPos[i * 3 + 1] = Math.random() * 55;
      rPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({
      color: 0xc8e1ff, size: 0.25, transparent: true, opacity: 0.65
    }));
    rainPoints.visible = false;
    scene.add(rainPoints);
  }

  function buildGroundAndOcean(scene) {
    // Grass mainland base with organic bump relief
    const grassMat = new THREE.MeshStandardMaterial({
      map: SC.Textures.grass(), bumpMap: SC.Textures.grassBump(), bumpScale: 0.14,
      roughness: 0.92, metalness: 0.02
    });
    const land = new THREE.Mesh(new THREE.PlaneGeometry(540, 680), grassMat);
    land.rotation.x = -Math.PI / 2;
    land.position.set(-100, -0.02, 0);
    land.receiveShadow = true;
    scene.add(land);

    // Concrete city pad under urban blocks
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xbcb8ae, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.04, roughness: 0.88
    });
    const cityPad = new THREE.Mesh(new THREE.BoxGeometry(360, 0.08, 490), padMat);
    cityPad.position.set(-55, -0.02, 0);
    cityPad.receiveShadow = true;
    scene.add(cityPad);

    // Golden Sand Beach Strip (east coast) with wind-ripple bump
    const sandMat = new THREE.MeshStandardMaterial({
      map: SC.Textures.sand(), bumpMap: SC.Textures.sandBump(), bumpScale: 0.16, roughness: 0.94
    });
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(66, 680), sandMat);
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(184, 0.01, 0);
    beach.receiveShadow = true;
    scene.add(beach);

    // Wooden Promenade Boardwalk
    const boardMat = new THREE.MeshStandardMaterial({ map: SC.Textures.boardwalk(), roughness: 0.78 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(10, 0.14, 460), boardMat);
    board.position.set(148, 0.06, 0);
    board.receiveShadow = true;
    scene.add(board);

    // Ocean water (animated vertices + scrolling ripple bumpMap!)
    const oceanGeo = new THREE.PlaneGeometry(420, 760, 40, 52);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0d88a0, bumpMap: SC.Textures.waterBump(), bumpScale: 0.35,
      roughness: 0.1, metalness: 0.55, transparent: true, opacity: 0.92
    });
    oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(416, -0.35, 0);
    scene.add(oceanMesh);

    // Shoreline foam strip
    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 680),
      new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.55 })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(213, -0.18, 0);
    scene.add(foam);
  }

  function buildRoadsAndLights(scene) {
    const rw = SC.CONFIG.ROAD_WIDTH;
    const sw = SC.CONFIG.SIDEWALK_WIDTH;

    const roadMatNS = new THREE.MeshStandardMaterial({
      map: SC.Textures.road().clone(), bumpMap: SC.Textures.roadBump(), bumpScale: 0.08,
      roughness: 0.72, metalness: 0.1
    });
    roadMatNS.map.needsUpdate = true;
    roadMatNS.map.repeat.set(1, 20);
    roadMats.push(roadMatNS);

    const roadMatEW = new THREE.MeshStandardMaterial({
      map: SC.Textures.road().clone(), bumpMap: SC.Textures.roadBump(), bumpScale: 0.08,
      roughness: 0.72, metalness: 0.1
    });
    roadMatEW.map.needsUpdate = true;
    roadMatEW.map.repeat.set(1, 16);
    roadMats.push(roadMatEW);

    const interMat = new THREE.MeshStandardMaterial({
      map: SC.Textures.intersection(), bumpMap: SC.Textures.roadBump(), bumpScale: 0.06,
      roughness: 0.72, metalness: 0.1
    });
    roadMats.push(interMat);

    const swMat = new THREE.MeshStandardMaterial({
      map: SC.Textures.sidewalk(), bumpMap: SC.Textures.sidewalkBump(), bumpScale: 0.07,
      roughness: 0.84
    });

    // N-S roads
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(rw, 490), roadMatNS);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(rx, 0.04, 0);
      strip.receiveShadow = true;
      scene.add(strip);

      // Sidewalks flanking both sides
      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.14, 490), swMat);
        curb.position.set(rx + side * (rw / 2 + sw / 2), 0.07, 0);
        curb.receiveShadow = true;
        scene.add(curb);
      }

      // Street lamps along N-S roads
      for (let z = -220; z <= 220; z += 44) {
        if (SC.CONFIG.ROAD_Z_CENTERS.some(rz => Math.abs(z - rz) < 15)) continue;
        addStreetLamp(scene, rx + (rw / 2 + 1.4), z, -Math.PI / 2);
        addStreetLamp(scene, rx - (rw / 2 + 1.4), z, Math.PI / 2);
      }
    }

    // E-W roads
    for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(rw, 388), roadMatEW);
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = Math.PI / 2;
      strip.position.set(-48, 0.045, rz);
      strip.receiveShadow = true;
      scene.add(strip);

      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(388, 0.14, sw), swMat);
        curb.position.set(-48, 0.07, rz + side * (rw / 2 + sw / 2));
        curb.receiveShadow = true;
        scene.add(curb);
      }
    }

    // Intersections & working traffic lights
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
        const inter = new THREE.Mesh(new THREE.PlaneGeometry(rw + 0.4, rw + 0.4), interMat);
        inter.rotation.x = -Math.PI / 2;
        inter.position.set(rx, 0.055, rz);
        inter.receiveShadow = true;
        scene.add(inter);

        addTrafficSignalPair(scene, rx, rz);
      }
    }
  }

  function addStreetLamp(scene, x, z, rotY) {
    const g = new THREE.Group();
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262d36, metalness: 0.7, roughness: 0.35 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.2, 6), poleMat);
    pole.position.y = 3.6;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), poleMat);
    arm.position.set(0.95, 7.1, 0);
    g.add(arm);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c4, emissive: 0xffc873, emissiveIntensity: 0.3, roughness: 0.2
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.35), bulbMat);
    bulb.position.set(1.75, 6.95, 0);
    g.add(bulb);
    lampBulbs.push(bulbMat);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
  }

  function addTrafficSignalPair(scene, ix, iz) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, metalness: 0.75, roughness: 0.35 });
    const nsMats = [
      new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
      new THREE.MeshBasicMaterial({ color: 0x443311 }),
      new THREE.MeshBasicMaterial({ color: 0x114422 })
    ];
    const ewMats = [
      new THREE.MeshBasicMaterial({ color: 0x441111 }),
      new THREE.MeshBasicMaterial({ color: 0x443311 }),
      new THREE.MeshBasicMaterial({ color: 0x32ff7e })
    ];

    const makePost = (px, pz, rotY, mats) => {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.4, 6), poleMat);
      post.position.y = 2.7;
      g.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 0.45), poleMat);
      box.position.y = 5.0;
      g.add(box);
      [0.38, 0, -0.38].forEach((oy, idx) => {
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats[idx]);
        lens.position.set(0, 5.0 + oy, 0.24);
        g.add(lens);
      });
      g.position.set(px, 0, pz);
      g.rotation.y = rotY;
      scene.add(g);
    };

    makePost(ix + 10, iz + 10, Math.PI, nsMats);
    makePost(ix - 10, iz - 10, 0, nsMats);
    makePost(ix + 10, iz - 10, -Math.PI / 2, ewMats);
    makePost(ix - 10, iz + 10, Math.PI / 2, ewMats);

    trafficLights.push({ x: ix, z: iz, nsMats, ewMats });
  }

  function addBoxBuilding(scene, x, z, w, d, h, baseHex, accentHex, cols, rows, style = 'glass', addNeon = false) {
    const tex = SC.Textures.buildingFacade(baseHex, accentHex, cols, rows, style);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: style === 'glass' ? 0.12 : 0.18,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: tex.emissiveMap,
      emissiveIntensity: 0.28,
      roughness: style === 'glass' ? 0.16 : 0.62,
      metalness: style === 'glass' ? 0.68 : 0.1
    });
    emissiveMats.push(mat);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    // Roof cornice / parapet
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.6, 0.9, d + 0.6),
      new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 })
    );
    roof.position.set(x, h + 0.45, z);
    scene.add(roof);

    // Rooftop AC / mechanical box
    if (h > 14) {
      const mech = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.34, 2.2, d * 0.34),
        new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.7 })
      );
      mech.position.set(x + (Math.random() - 0.5) * w * 0.2, h + 1.9, z);
      scene.add(mech);
    }

    // Art Deco neon trim strip
    if (addNeon) {
      const neonCol = Math.random() > 0.5 ? 0xff5f87 : 0x2be4dc;
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.9, 0.45, d + 0.9),
        new THREE.MeshBasicMaterial({ color: neonCol })
      );
      strip.position.set(x, h - 0.5, z);
      scene.add(strip);
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, h * 0.55, 0.9),
        new THREE.MeshBasicMaterial({ color: neonCol })
      );
      fin.position.set(x + w / 2 + 0.25, h * 0.7, z);
      scene.add(fin);
    }

    addCollider(x, z, w, d, h, 'building');
  }

  function addHouse(scene, x, z, rotY = 0, wallColor = 0xf2e7d5) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(13, 5.4, 10.5),
      new THREE.MeshStandardMaterial({
        color: wallColor, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.06, roughness: 0.76
      })
    );
    body.position.y = 2.7;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    const roofMat = new THREE.MeshStandardMaterial({
      map: SC.Textures.terracotta(), bumpMap: SC.Textures.terracottaBump(), bumpScale: 0.18, roughness: 0.66
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 3.8, 4), roofMat);
    roof.position.y = 7.3;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.12, 1, 0.92);
    roof.castShadow = true;
    g.add(roof);

    // Windows & door
    const winMat = new THREE.MeshStandardMaterial({ color: 0x3b6380, emissive: 0xffd28a, emissiveIntensity: 0.25, roughness: 0.15 });
    for (const wx of [-3.6, 3.6]) {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.2), winMat);
      wMesh.position.set(wx, 3.1, 5.3);
      g.add(wMesh);
    }
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.5, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.65 })
    );
    door.position.set(0, 1.25, 5.3);
    g.add(door);

    // Driveway pad + small pool at rear
    const drive = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 7),
      new THREE.MeshStandardMaterial({ color: 0xa6a39a, roughness: 0.9 })
    );
    drive.rotation.x = -Math.PI / 2;
    drive.position.set(4, 0.05, 8.8);
    g.add(drive);

    if (Math.random() > 0.35) {
      const pool = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.15, 3.5),
        new THREE.MeshStandardMaterial({ color: 0x22c8e5, roughness: 0.12, metalness: 0.35 })
      );
      pool.position.set(-2.5, 0.08, -7.8);
      g.add(pool);
    }

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);

    const isRot90 = Math.abs(Math.sin(rotY)) > 0.7;
    addCollider(x, z, isRot90 ? 10.5 : 13, isRot90 ? 13 : 10.5, 8, 'house');
  }

  function addPalmTree(scene, x, z, scale = 1) {
    const g = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x7c5f44, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.12, roughness: 0.88
    });
    const lean = (Math.random() - 0.5) * 0.28;
    const h = (9.5 + Math.random() * 4.5) * scale;
    const segs = 7;
    let cx = 0, cy = 0;
    for (let i = 0; i < segs; i++) {
      const sh = h / segs;
      const rBot = (0.35 - i * 0.032) * scale;
      const rTop = (0.31 - i * 0.032) * scale;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, sh + 0.14, 10), trunkMat);
      seg.position.set(cx, cy + sh / 2, 0);
      seg.rotation.z = -lean * (i + 1) * 0.16;
      seg.castShadow = true;
      g.add(seg);
      cx += Math.sin(lean * (i + 1) * 0.16) * sh;
      cy += sh * 0.96;
    }
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d8a42, roughness: 0.65, side: THREE.DoubleSide });
    for (let f = 0; f < 9; f++) {
      const ang = (f / 9) * Math.PI * 2 + Math.random() * 0.28;
      const fg = new THREE.Group();
      fg.position.set(cx, cy, 0);
      fg.rotation.y = ang;
      const arch1 = new THREE.Mesh(new THREE.SphereGeometry(0.42 * scale, 8, 6), frondMat);
      arch1.scale.set(1.0, 0.22, 4.6);
      arch1.position.set(0, 0.22 * scale, 1.85 * scale);
      arch1.rotation.x = 0.28;
      fg.add(arch1);
      const arch2 = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 8, 6), frondMat);
      arch2.scale.set(0.85, 0.18, 3.6);
      arch2.position.set(0, -0.68 * scale, 4.1 * scale);
      arch2.rotation.x = 0.88;
      fg.add(arch2);
      g.add(fg);
    }
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    scene.add(g);
    trees.push({ x, z, r: 0.55 });
  }

  function addCanopyTree(scene, x, z, scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale, 0.42 * scale, 4.0 * scale, 10),
      new THREE.MeshStandardMaterial({ color: 0x5f4530, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.1, roughness: 0.88 })
    );
    trunk.position.y = 2.0 * scale;
    trunk.castShadow = true;
    g.add(trunk);
    const leafColors = [0x367534, 0x458b3b, 0x2a6632, 0x539644];
    const blobs = [
      [0, 5.4, 0, 2.3],
      [1.35, 4.8, 0.75, 1.65],
      [-1.25, 4.9, 0.65, 1.55],
      [0.35, 5.0, -1.2, 1.6],
      [-0.6, 6.2, -0.2, 1.45]
    ];
    for (const [bx, by, bz, br] of blobs) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(br * scale, 12, 10),
        new THREE.MeshStandardMaterial({ color: SC.Utils.pick(leafColors), roughness: 0.76 })
      );
      m.position.set(bx * scale, by * scale, bz * scale);
      m.scale.set(1.05, 0.86, 1.0);
      m.castShadow = true;
      g.add(m);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    trees.push({ x, z, r: 0.7 });
  }

  function buildLandmarks(scene) {
    // 1. FOUNDERS PLAZA & TRIUMPHAL ARCH + FOUNTAIN (center: x=0, z=0)
    const plazaPad = new THREE.Mesh(
      new THREE.CylinderGeometry(36, 36, 0.16, 32),
      new THREE.MeshStandardMaterial({ map: SC.Textures.tileFloor('#d8d3c8', '#c6bfb2'), roughness: 0.75 })
    );
    plazaPad.position.set(0, 0.08, 0);
    plazaPad.receiveShadow = true;
    scene.add(plazaPad);

    // Public Fountain
    const basinMat = new THREE.MeshStandardMaterial({ color: 0xe2ddd2, roughness: 0.55 });
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 1.3, 24), basinMat);
    basin.position.set(0, 0.65, 0);
    basin.castShadow = true; basin.receiveShadow = true;
    scene.add(basin);
    const fWater = new THREE.Mesh(
      new THREE.CylinderGeometry(7.6, 7.6, 0.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x35d0e8, roughness: 0.1, metalness: 0.4 })
    );
    fWater.position.set(0, 1.25, 0);
    scene.add(fWater);
    const obelisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.5, 18, 4),
      new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35, metalness: 0.15 })
    );
    obelisk.position.set(0, 10, 0);
    obelisk.castShadow = true;
    scene.add(obelisk);
    const spireTip = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1),
      new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xffb84d, emissiveIntensity: 0.65, metalness: 0.85, roughness: 0.2 })
    );
    spireTip.position.set(0, 20.5, 0);
    scene.add(spireTip);
    addCollider(0, 0, 17, 17, 20, 'monument');
    landmarks.push({ name: 'Founders Obelisk & Fountain', x: 0, z: 0 });

    // 2. SUNCOAST SPIRE (Tall iconic observation tower at x=12, z=-125)
    const spireBase = new THREE.Mesh(
      new THREE.CylinderGeometry(5, 8, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a3545, metalness: 0.7, roughness: 0.3 })
    );
    spireBase.position.set(16, 6, -120);
    scene.add(spireBase);
    const spireShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 4.2, 92, 12),
      new THREE.MeshStandardMaterial({ color: 0xdbe6f2, metalness: 0.75, roughness: 0.2 })
    );
    spireShaft.position.set(16, 52, -120);
    spireShaft.castShadow = true;
    scene.add(spireShaft);
    const obsPod = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 7, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x1c2b3c, emissive: 0x2be4dc, emissiveIntensity: 0.35, metalness: 0.8, roughness: 0.18 })
    );
    obsPod.position.set(16, 84, -120);
    scene.add(obsPod);
    spireRing = new THREE.Mesh(
      new THREE.TorusGeometry(14.5, 0.55, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff5f87 })
    );
    spireRing.position.set(16, 84, -120);
    spireRing.rotation.x = Math.PI / 2;
    scene.add(spireRing);
    addCollider(16, -120, 12, 12, 95, 'monument');
    landmarks.push({ name: 'Suncoast Observation Spire', x: 16, z: -120 });

    // 3. CITY MUSEUM (Neoclassical Monument at x=0, z=120)
    const musGroup = new THREE.Group();
    const musMat = new THREE.MeshStandardMaterial({ color: 0xebe6db, roughness: 0.62 });
    const podium = new THREE.Mesh(new THREE.BoxGeometry(44, 2.2, 26), musMat);
    podium.position.y = 1.1;
    musGroup.add(podium);
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(38, 12, 20), musMat);
    mainHall.position.set(0, 8, -2);
    mainHall.castShadow = true; mainHall.receiveShadow = true;
    musGroup.add(mainHall);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(9.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x4ca69a, metalness: 0.45, roughness: 0.38 })
    );
    dome.position.set(0, 14, -2);
    musGroup.add(dome);
    for (let i = -14; i <= 14; i += 4.6) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 10, 10), musMat);
      col.position.set(i, 7, 9.8);
      musGroup.add(col);
    }
    musGroup.position.set(0, 0, 122);
    scene.add(musGroup);
    addCollider(0, 122, 42, 24, 22, 'monument');
    landmarks.push({ name: 'Suncoast City Museum', x: 0, z: 122 });

    // 4. SUNFUEL GAS STATION (x=-120, z=120)
    const gs = new THREE.Group();
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.8, 14),
      new THREE.MeshStandardMaterial({ color: 0xff5f87, roughness: 0.35 })
    );
    canopy.position.set(0, 6.2, 0);
    canopy.castShadow = true;
    gs.add(canopy);
    for (const px of [-8.5, 8.5]) {
      for (const pz of [-4.8, 4.8]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 }));
        p.position.set(px, 3.1, pz);
        gs.add(p);
      }
    }
    for (const bx of [-4, 0, 4]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.8), new THREE.MeshStandardMaterial({ color: 0x264653 }));
      pump.position.set(bx, 1.0, 0);
      gs.add(pump);
    }
    gs.position.set(-120, 0, 128);
    scene.add(gs);
    landmarks.push({ name: 'SunFuel Gas Station', x: -120, z: 128 });

    // 5. OCEAN PIER & ROTATING FERRIS WHEEL (x=212..275, z=-10)
    const pierDeck = new THREE.Mesh(
      new THREE.BoxGeometry(78, 0.7, 16),
      new THREE.MeshStandardMaterial({ map: SC.Textures.boardwalk(), roughness: 0.8 })
    );
    pierDeck.position.set(228, 1.1, -10);
    scene.add(pierDeck);
    for (let px = 196; px <= 264; px += 14) {
      for (const pz of [-16, -4]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 5, 6), new THREE.MeshStandardMaterial({ color: 0x5c4632 }));
        piling.position.set(px, -0.8, pz);
        scene.add(piling);
      }
    }
    const fwStand = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 0.4, roughness: 0.4 });
    for (const side of [-3, 3]) {
      const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 21, 6), legMat);
      l1.position.set(0, 10, side);
      l1.rotation.z = 0.25;
      fwStand.add(l1);
      const l2 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 21, 6), legMat);
      l2.position.set(0, 10, side);
      l2.rotation.z = -0.25;
      fwStand.add(l2);
    }
    ferrisWheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.45, 8, 28), new THREE.MeshBasicMaterial({ color: 0x2be4dc }));
    ferrisWheel.add(rim);
    const gondolaCols = [0xff5f87, 0xffb84d, 0x2be4dc, 0x7dfca5];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 27, 4), legMat);
      spoke.rotation.z = a;
      ferrisWheel.add(spoke);
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 1.5, 1.7),
        new THREE.MeshBasicMaterial({ color: gondolaCols[i % gondolaCols.length] })
      );
      cab.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0);
      ferrisWheel.add(cab);
    }
    ferrisWheel.position.set(0, 17, 0);
    fwStand.add(ferrisWheel);
    fwStand.position.set(250, 1.4, -10);
    scene.add(fwStand);
    landmarks.push({ name: 'Suncoast Pier & Ferris Wheel', x: 250, z: -10 });

    // 6. MARINA YACHTS bobbing on the bay
    for (let i = 0; i < 4; i++) {
      const yacht = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(14, 2.2, 4.6),
        new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.25, metalness: 0.15 })
      );
      hull.position.y = 0.8;
      yacht.add(hull);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 1.8, 3.6),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x1e3d59 : 0x2b6777, roughness: 0.2 })
      );
      cabin.position.set(0, 2.6, 0);
      yacht.add(cabin);
      yacht.position.set(240 + (i % 2) * 26, 0, 55 + i * 28);
      yacht.rotation.y = Math.PI * 0.08 * (i - 1.5);
      scene.add(yacht);
      yachtGroups.push({ g: yacht, phase: i * 1.4 });
    }
  }

  function buildCityBlocks(scene) {
    // DOWNTOWN SKYSCRAPERS (around x: -120..100, z: -240..-20, avoiding roads & interiors & Spire)
    const skyDefs = [
      { x: -12, z: -120, w: 26, d: 24, h: 68, c: '#355070', a: '#1e2c3d', cols: 8, rows: 14, s: 'glass' },
      { x: -120, z: -18, w: 28, d: 26, h: 52, c: '#4a607a', a: '#263445', cols: 7, rows: 12, s: 'glass' },
      { x: 112, z: -120, w: 24, d: 28, h: 42, c: '#f2c1b6', a: '#e5989b', cols: 6, rows: 10, s: 'deco', neon: true },
      { x: 112, z: -216, w: 24, d: 26, h: 34, c: '#b8e1dd', a: '#6ab1a7', cols: 6, rows: 8, s: 'deco', neon: true },
      { x: 112, z: 120, w: 26, d: 30, h: 28, c: '#f7d6a8', a: '#e0a96d', cols: 6, rows: 7, s: 'deco', neon: true },
      { x: 112, z: 222, w: 24, d: 26, h: 32, c: '#ffd1dc', a: '#ff7fa3', cols: 6, rows: 8, s: 'deco', neon: true },
      { x: -18, z: -230, w: 30, d: 26, h: 62, c: '#2f4858', a: '#1a2a36', cols: 9, rows: 14, s: 'glass' },
      { x: 18, z: -230, w: 26, d: 24, h: 46, c: '#546b82', a: '#2c3d4f', cols: 7, rows: 10, s: 'glass' },
      { x: -120, z: -230, w: 28, d: 26, h: 38, c: '#d8d2c5', a: '#9e9585', cols: 7, rows: 9, s: 'deco' },
      // Harbor Industrial Warehouses (west/south-west)
      { x: -235, z: 120, w: 38, d: 22, h: 12, c: '#7a8086', a: '#4f555c', cols: 6, rows: 2, s: 'deco' },
      { x: -235, z: 222, w: 34, d: 24, h: 14, c: '#6f7782', a: '#484f57', cols: 5, rows: 2, s: 'deco' },
      { x: -235, z: 10,  w: 36, d: 24, h: 11, c: '#8b7e74', a: '#5e534c', cols: 5, rows: 2, s: 'deco' },
      { x: -120, z: 228, w: 34, d: 20, h: 15, c: '#c9a690', a: '#8c6e5a', cols: 6, rows: 3, s: 'deco' }
    ];
    for (const b of skyDefs) {
      addBoxBuilding(scene, b.x, b.z, b.w, b.d, b.h, b.c, b.a, b.cols, b.rows, b.s, !!b.neon);
    }

    // RESIDENTIAL HOUSES & VILLAS (Expanded Palm Crest Estates + Coastal Suburbs)
    const houseColors = [0xf2e7d5, 0xe8d5c4, 0xd8e4df, 0xf7e1d7, 0xeee9e1, 0xfbe5c8, 0xdce6f2];
    const houseCoords = [
      { x: -235, z: -120, r: Math.PI / 2 },
      { x: -235, z: -155, r: Math.PI / 2 },
      { x: -235, z: -215, r: Math.PI / 2 },
      { x: -235, z: -250, r: Math.PI / 2 },
      { x: -270, z: -120, r: Math.PI / 2 },
      { x: -270, z: -155, r: Math.PI / 2 },
      { x: -270, z: -215, r: Math.PI / 2 },
      { x: -135, z: -150, r: Math.PI },
      { x: -135, z: -90,  r: 0 },
      { x: -100, z: -152, r: Math.PI },
      { x: -150, z: -218, r: 0 },
      { x: -235, z: -25,  r: Math.PI / 2 },
      { x: -235, z: -90,  r: Math.PI / 2 },
      { x: -270, z: -25,  r: Math.PI / 2 },
      { x: -102, z: -90,  r: 0 },
      { x: -148, z: 222,  r: 0 },
      { x: -20,  z: 256,  r: Math.PI },
      { x: 25,   z: 256,  r: Math.PI }
    ];
    houseCoords.forEach((h, i) => addHouse(scene, h.x, h.z, h.r, houseColors[i % houseColors.length]));

    // SCPD POLICE STATION SIGN & MARKER (at Downtown West building x=-120, z=-18)
    const pdSignCanvas = document.createElement('canvas');
    pdSignCanvas.width = 512; pdSignCanvas.height = 96;
    const pctx = pdSignCanvas.getContext('2d');
    pctx.fillStyle = '#0c1b33'; pctx.fillRect(0, 0, 512, 96);
    pctx.strokeStyle = '#3b82f6'; pctx.lineWidth = 8; pctx.strokeRect(4, 4, 504, 88);
    pctx.fillStyle = '#ffffff'; pctx.font = 'bold 34px Segoe UI, sans-serif';
    pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
    pctx.fillText('SCPD POLICE HQ / JAIL', 256, 50);
    const pdSign = new THREE.Mesh(
      new THREE.BoxGeometry(16, 2.2, 0.4),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(pdSignCanvas) })
    );
    pdSign.position.set(-120, 7.5, -4.6);
    scene.add(pdSign);
    const pdBeacon = new THREE.Mesh(
      new THREE.BoxGeometry(28.8, 0.55, 26.8),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    pdBeacon.position.set(-120, 51.8, -18);
    scene.add(pdBeacon);
    landmarks.push({ name: 'SCPD Police Station & Jail', x: -120, z: -18 });

    // SUNCOAST HOSPITAL SIGN (at x=112, z=120)
    const hSignCanvas = document.createElement('canvas');
    hSignCanvas.width = 512; hSignCanvas.height = 96;
    const hctx = hSignCanvas.getContext('2d');
    hctx.fillStyle = '#f8fafc'; hctx.fillRect(0, 0, 512, 96);
    hctx.strokeStyle = '#ef4444'; hctx.lineWidth = 8; hctx.strokeRect(4, 4, 504, 88);
    hctx.fillStyle = '#dc2626'; hctx.font = 'bold 38px Segoe UI, sans-serif';
    hctx.textAlign = 'center'; hctx.textBaseline = 'middle';
    hctx.fillText('+  SUNCOAST HOSPITAL', 256, 50);
    const hSign = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.0, 0.4),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hSignCanvas) })
    );
    hSign.position.set(112, 7.0, 104.8);
    scene.add(hSign);
    landmarks.push({ name: 'Suncoast Hospital', x: 112, z: 120 });

    // DYNAMIC PHYSICS PROPS (Cones, Crates, Oil Barrels, Trash Bins, Beach Balls!)
    buildPhysicsProps(scene);

    // BEACH UMBRELLAS & LIFEGUARD TOWERS
    const umbCols = [0xff5f87, 0x2be4dc, 0xffb84d, 0xffffff];
    for (let z = -190; z <= 190; z += 32) {
      if (Math.abs(z + 10) < 22) continue;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.8, 5),
        new THREE.MeshStandardMaterial({ color: 0xe6e6e6 })
      );
      pole.position.set(174, 1.4, z);
      scene.add(pole);
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(2.3, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: umbCols[Math.abs(z) % umbCols.length] })
      );
      top.position.set(174, 2.85, z);
      scene.add(top);
    }

    // Lifeguard tower
    const lg = new THREE.Group();
    const lgBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.6, 3.5), new THREE.MeshStandardMaterial({ color: 0x2be4dc }));
    lgBase.position.y = 3.2;
    lg.add(lgBase);
    const lgLegs = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 3.2), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 }));
    lgLegs.position.y = 1.0;
    lg.add(lgLegs);
    lg.position.set(186, 0, -58);
    scene.add(lg);

    // VEGETATION — Palms along promenade & avenues, canopy trees in Central Park & suburbs
    const rand = SC.Utils.seeded(1337);
    for (let z = -220; z <= 220; z += 22) {
      addPalmTree(scene, 158, z, 0.9 + rand() * 0.35);
      if (!isOnRoad(136, z, 4)) addPalmTree(scene, 136, z + 6, 0.85 + rand() * 0.3);
    }
    // Central Bay Park (x: -95..85, z: 202..270)
    const pond = new THREE.Mesh(
      new THREE.CylinderGeometry(14, 14, 0.16, 20),
      new THREE.MeshStandardMaterial({ color: 0x2095b3, roughness: 0.12, metalness: 0.4 })
    );
    pond.position.set(-22, 0.06, 232);
    scene.add(pond);
    landmarks.push({ name: 'Central Bay Park', x: 0, z: 232 });

    for (let i = 0; i < 48; i++) {
      const tx = -95 + rand() * 190;
      const tz = 198 + rand() * 72;
      if (Math.hypot(tx + 22, tz - 232) < 17) continue;
      if (rand() > 0.35) addCanopyTree(scene, tx, tz, 0.85 + rand() * 0.5);
      else addPalmTree(scene, tx, tz, 0.9 + rand() * 0.35);
    }

    // Scattered suburban & avenue trees
    for (let i = 0; i < 44; i++) {
      const tx = -265 + rand() * 410;
      const tz = -255 + rand() * 500;
      if (isOnRoad(tx, tz, 13)) continue;
      if (Math.hypot(tx, tz) < 42) continue;
      if (Math.hypot(tx - 0, tz - 122) < 30) continue;
      if (colliders.some(c => tx > c.minX - 4 && tx < c.maxX + 4 && tz > c.minZ - 4 && tz < c.maxZ + 4)) continue;
      // Avoid enterable building plots
      if (tx > -142 && tx < -98 && tz > -138 && tz < -102) continue; // Villa
      if (tx > 76 && tx < 118 && tz > -26 && tz < 16) continue; // Cafe
      if (tx > -140 && tx < -100 && tz > 10 && tz < 50) continue; // Shop
      if (tx > -22 && tx < 22 && tz > 46 && tz < 86) continue; // Office
      if (rand() > 0.5) addPalmTree(scene, tx, tz, 0.85 + rand() * 0.35);
      else addCanopyTree(scene, tx, tz, 0.8 + rand() * 0.4);
    }

    // Parking spots across the city for player/ambient parked vehicles
    parkingSpots.push(
      { x: -112, z: -102, yaw: 0, type: 'supercar' },
      { x: -128, z: -102, yaw: 0, type: 'suv' },
      { x: 122,  z: 24,   yaw: Math.PI / 2, type: 'sports' },
      { x: 122,  z: -32,  yaw: Math.PI / 2, type: 'motorcycle' },
      { x: -112, z: 140,  yaw: 0, type: 'pickup' },
      { x: -128, z: 140,  yaw: 0, type: 'van' },
      { x: 34,   z: 22,   yaw: Math.PI, type: 'sedan' },
      { x: -34,  z: -22,  yaw: 0, type: 'police' },
      { x: -106, z: -2,   yaw: 0, type: 'police' },
      { x: -134, z: -2,   yaw: 0, type: 'police' },
      { x: 14,   z: -95,  yaw: Math.PI / 2, type: 'supercar' },
      { x: 162,  z: -10,  yaw: 0, type: 'motorcycle' }
    );
  }

  function buildPhysicsProps(scene) {
    props.length = 0;
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6200, roughness: 0.45 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xa47148, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.08, roughness: 0.85 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.35, metalness: 0.55 });
    const binMat = new THREE.MeshStandardMaterial({ color: 0x2f3d4c, roughness: 0.48, metalness: 0.5 });
    const ballMat = new THREE.MeshStandardMaterial({ color: 0x2be4dc, roughness: 0.25 });

    const addProp = (kind, x, z) => {
      let mesh, r = 0.45, h = 0.8;
      if (kind === 'cone') {
        mesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 10), coneMat);
        r = 0.3; h = 0.72;
      } else if (kind === 'crate') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), crateMat);
        r = 0.52; h = 0.92;
      } else if (kind === 'barrel') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.02, 12), barrelMat);
        r = 0.38; h = 1.02;
      } else if (kind === 'bin') {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.28, 0.96, 10), binMat);
        r = 0.36; h = 0.96;
      } else {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), ballMat);
        r = 0.38; h = 0.76;
      }
      mesh.position.set(x, h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      props.push({ kind, mesh, x, y: h / 2, z, vx: 0, vy: 0, vz: 0, r, h, rotV: 0 });
    };

    const rand = SC.Utils.seeded(777);
    // Street cones & trash bins near sidewalks & intersections
    for (const rx of SC.CONFIG.ROAD_CENTERS) {
      for (const rz of SC.CONFIG.ROAD_Z_CENTERS) {
        addProp('cone', rx + 9.8, rz + 13.5);
        addProp('bin', rx - 10.2, rz - 13.5);
      }
    }
    // Crates & barrels near warehouses, gas station, villa driveway
    [[-210, 118], [-210, 120], [-210, 122], [-108, 128], [-132, 128], [-115, -108], [-125, -108]].forEach(([x, z], i) => {
      addProp(i % 2 === 0 ? 'crate' : 'barrel', x, z);
    });
    // Beach balls along the golden beach!
    for (let z = -150; z <= 150; z += 45) {
      addProp('ball', 176 + rand() * 8, z);
    }
  }

  function impulseProp(prop, ix, iy, iz) {
    prop.vx += ix; prop.vy += iy; prop.vz += iz;
    prop.rotV = (Math.random() - 0.5) * 9;
  }

  function updateProps(dt, player, vehicles) {
    for (const pr of props) {
      // Player bump kick
      const pdx = pr.x - player.x, pdz = pr.z - player.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < pr.r + 0.55 && !player.inVehicle && Math.hypot(player.vx, player.vz) > 1.2) {
        const nx = pdx / (pd + 0.01), nz = pdz / (pd + 0.01);
        impulseProp(pr, nx * 4.5, 2.2, nz * 4.5);
      }
      // Vehicle smash launch!
      for (const v of vehicles) {
        const vdx = pr.x - v.x, vdz = pr.z - v.z;
        const vd = Math.hypot(vdx, vdz);
        if (vd < pr.r + v.spec.w * 0.65 && Math.abs(v.speed) > 1.5) {
          const spd = Math.abs(v.speed);
          const nx = vdx / (vd + 0.01), nz = vdz / (vd + 0.01);
          impulseProp(pr, nx * Math.min(26, spd * 1.15), Math.min(11, 2.5 + spd * 0.25), nz * Math.min(26, spd * 1.15));
          if (v.isPlayer && spd > 8) SC.Audio.crash(0.2);
        }
      }

      // Integrate gravity, bounce & ground friction
      const moving = Math.abs(pr.vx) > 0.05 || Math.abs(pr.vz) > 0.05 || pr.y > pr.h / 2 + 0.01 || Math.abs(pr.vy) > 0.05;
      if (moving) {
        pr.vy -= 22 * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.z += pr.vz * dt;
        if (pr.y < pr.h / 2) {
          pr.y = pr.h / 2;
          pr.vy = Math.abs(pr.vy) > 2.0 ? -pr.vy * 0.42 : 0;
          pr.vx *= Math.pow(0.08, dt);
          pr.vz *= Math.pow(0.08, dt);
          pr.rotV *= Math.pow(0.15, dt);
        }
        pr.mesh.position.set(pr.x, pr.y, pr.z);
        pr.mesh.rotation.x += pr.rotV * dt;
        pr.mesh.rotation.z += pr.rotV * 0.7 * dt;
      }
    }
  }

  function init(scene) {
    sceneRef = scene;
    colliders.length = 0;
    roadMats.length = 0;
    emissiveMats.length = 0;
    lampBulbs.length = 0;
    trafficLights.length = 0;
    landmarks.length = 0;
    parkingSpots.length = 0;
    trees.length = 0;
    yachtGroups.length = 0;

    hemiLight = new THREE.HemisphereLight(0xffd2b8, 0x3b4d63, 0.72);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xffcf99, 1.35);
    sunLight.position.set(140, 120, -90);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    const sc = 155;
    sunLight.shadow.camera.left = -sc;
    sunLight.shadow.camera.right = sc;
    sunLight.shadow.camera.top = sc;
    sunLight.shadow.camera.bottom = -sc;
    sunLight.shadow.camera.near = 20;
    sunLight.shadow.camera.far = 420;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);
    scene.add(sunLight.target);

    scene.fog = new THREE.FogExp2(0xe69f8a, 0.0019);

    buildSky(scene);
    buildGroundAndOcean(scene);
    buildRoadsAndLights(scene);
    buildLandmarks(scene);
    buildCityBlocks(scene);
  }

  function updateLighting(weather, playerPos) {
    const t = cityTime % 24;
    const angle = ((t - 6) / 12) * Math.PI; // 6am=0, 12pm=PI/2, 18pm=PI
    const sunElev = Math.sin(angle);
    const sunHoriz = Math.cos(angle);
    const night = SC.Utils.clamp(-sunElev * 2.2, 0, 1);
    const dusk = SC.Utils.clamp(1 - Math.abs(sunElev - 0.14) * 4.5, 0, 1);
    const isRain = weather === 'rain';
    const isFog = weather === 'fog';

    // Sky palette
    const topDay = new THREE.Color(0x2867b5), topDusk = new THREE.Color(0x3a2a6b), topNight = new THREE.Color(0x070d1f);
    const midDay = new THREE.Color(0x6db6ea), midDusk = new THREE.Color(0xe66e7d), midNight = new THREE.Color(0x131d38);
    const horDay = new THREE.Color(0xcde7f7), horDusk = new THREE.Color(0xffbe7b), horNight = new THREE.Color(0x1e2b47);

    const topCol = topDay.clone().lerp(topDusk, dusk).lerp(topNight, night);
    const midCol = midDay.clone().lerp(midDusk, dusk).lerp(midNight, night);
    const horCol = horDay.clone().lerp(horDusk, dusk).lerp(horNight, night);
    if (isRain) {
      topCol.lerp(new THREE.Color(0x2a3342), 0.72);
      midCol.lerp(new THREE.Color(0x475263), 0.7);
      horCol.lerp(new THREE.Color(0x646f7d), 0.7);
    }
    skyMat.uniforms.topColor.value.copy(topCol);
    skyMat.uniforms.midColor.value.copy(midCol);
    skyMat.uniforms.horizonColor.value.copy(horCol);

    // Sun & Moon positions
    sunMesh.position.set(sunHoriz * 340, Math.max(-60, sunElev * 320), -180);
    sunMesh.visible = sunElev > -0.06 && !isRain;
    moonMesh.position.set(-sunHoriz * 340, Math.max(-60, -sunElev * 280), 140);
    moonMesh.visible = sunElev < 0.08;
    starsPoints.material.opacity = SC.Utils.clamp(night * 0.9 + dusk * 0.25, 0, 0.95) * (isRain ? 0.1 : 1);

    // Keep shadow frustum centered near player
    sunLight.target.position.set(playerPos.x, 0, playerPos.z);
    sunLight.position.set(playerPos.x + sunHoriz * 120 + 40, Math.max(35, sunElev * 140 + 30), playerPos.z - 80);
    sunLight.intensity = isRain ? 0.45 : SC.Utils.lerp(0.32, 1.45, Math.max(0, sunElev * 0.8 + 0.25));
    sunLight.color.setHex(night > 0.5 ? 0x8fb2ff : (dusk > 0.35 ? 0xffb77d : 0xfff5e4));
    hemiLight.intensity = isRain ? 0.52 : SC.Utils.lerp(0.38, 0.88, Math.max(0, sunElev * 0.7 + 0.3));
    hemiLight.color.copy(midCol);

    // Fog
    if (sceneRef && sceneRef.fog) {
      sceneRef.fog.color.copy(horCol);
      sceneRef.fog.density = isFog ? 0.0068 : (isRain ? 0.0044 : 0.00175);
    }

    // Building windows & street lamps glow at dusk/night/rain
    const glow = SC.Utils.clamp(night * 1.15 + dusk * 0.55 + (isRain ? 0.35 : 0), 0.14, 1.2);
    for (const m of emissiveMats) m.emissiveIntensity = glow;
    for (const b of lampBulbs) b.emissiveIntensity = night > 0.25 || dusk > 0.4 || isRain ? 1.8 : 0.12;

    // Wet road sheen when raining!
    const roadRough = isRain ? 0.18 : 0.78;
    const roadMetal = isRain ? 0.48 : 0.08;
    for (const rm of roadMats) {
      rm.roughness = roadRough;
      rm.metalness = roadMetal;
    }
  }

  function update(dt, elapsed, timeMode, weather, playerPos) {
    if (timeMode === 'auto') {
      cityTime = (cityTime + dt * 0.085) % 24;
    } else {
      cityTime = parseFloat(timeMode);
    }

    // Traffic light cycle: 10s green, 2.5s yellow
    lightCycleTimer += dt;
    const durations = [10, 2.5, 10, 2.5];
    if (lightCycleTimer >= durations[lightPhase]) {
      lightCycleTimer = 0;
      lightPhase = (lightPhase + 1) % 4;
      const ns = getTrafficLightState('ns');
      const ew = getTrafficLightState('ew');
      for (const tl of trafficLights) {
        tl.nsMats[0].color.setHex(ns === 'red' ? 0xff3b3b : 0x3a1111);
        tl.nsMats[1].color.setHex(ns === 'yellow' ? 0xffd043 : 0x3a2e10);
        tl.nsMats[2].color.setHex(ns === 'green' ? 0x32ff7e : 0x0f3b1f);
        tl.ewMats[0].color.setHex(ew === 'red' ? 0xff3b3b : 0x3a1111);
        tl.ewMats[1].color.setHex(ew === 'yellow' ? 0xffd043 : 0x3a2e10);
        tl.ewMats[2].color.setHex(ew === 'green' ? 0x32ff7e : 0x0f3b1f);
      }
    }

    // Animated ocean waves + scrolling surface ripple bump
    if (oceanMesh) {
      const pos = oceanMesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vz = pos.getZ(i);
        pos.setY(i, Math.sin(vx * 0.055 + elapsed * 1.4) * 0.28 + Math.cos(vz * 0.045 + elapsed * 1.1) * 0.22);
      }
      pos.needsUpdate = true;
      if (oceanMesh.material.bumpMap) {
        oceanMesh.material.bumpMap.offset.x = (elapsed * 0.03) % 1;
        oceanMesh.material.bumpMap.offset.y = (elapsed * 0.022) % 1;
      }
    }

    // Rotate Ferris wheel & Suncoast Spire halo
    if (ferrisWheel) ferrisWheel.rotation.z = elapsed * 0.18;
    if (spireRing) spireRing.rotation.z = elapsed * 0.55;

    // Gentle cloud drift
    if (cloudsGroup) {
      cloudsGroup.position.x = Math.sin(elapsed * 0.015) * 40;
    }

    // Yachts bobbing
    for (const y of yachtGroups) {
      y.g.position.y = Math.sin(elapsed * 1.3 + y.phase) * 0.18 - 0.15;
      y.g.rotation.z = Math.sin(elapsed * 1.1 + y.phase) * 0.03;
    }

    // Rain streaks follow player
    if (rainPoints) {
      rainPoints.visible = (weather === 'rain');
      if (rainPoints.visible) {
        rainPoints.position.set(playerPos.x, 0, playerPos.z);
        const arr = rainPoints.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= dt * 42;
          if (arr[i + 1] < 0) arr[i + 1] = 52;
        }
        rainPoints.geometry.attributes.position.needsUpdate = true;
      }
    }

    updateLighting(weather, playerPos);
  }

  function setTime(hours) {
    cityTime = ((hours % 24) + 24) % 24;
  }

  function setShadowQuality(preset) {
    if (!sunLight) return;
    sunLight.castShadow = preset.shadows;
    if (preset.shadows) {
      sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
    }
  }

  return {
    init, update, setTime, setShadowQuality, updateProps, impulseProp,
    getTime: () => cityTime,
    isNight: () => (cityTime < 6.4 || cityTime > 18.6),
    getTrafficLightState, isOnRoad, addCollider,
    colliders, landmarks, parkingSpots, trees, props
  };
})();
