window.SC = window.SC || {};

SC.Interiors = (() => {
  const buildings = []; // { id, name, kind, x, z, w, d, h, roofMesh, interiorLight, doors, bounds, visited }
  const doors = [];     // { id, buildingId, pivot, x, z, w, open, angle, targetAngle, collider, promptPos }
  const wallColliders = []; // Dynamic list including interior walls & closed doors

  function addWall(cx, cz, w, d, h, kind = 'wall', doorRef = null) {
    const col = {
      minX: cx - w / 2, maxX: cx + w / 2,
      minZ: cz - d / 2, maxZ: cz + d / 2,
      maxY: h, kind, doorRef
    };
    wallColliders.push(col);
    return col;
  }

  function addFurn(parent, w, h, d, lx, ly, lz, color, rough = 0.65) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: rough })
    );
    m.position.set(lx, ly + h / 2, lz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function buildEnterable(scene, spec) {
    const { id, name, kind, x, z, w, d, h, wallColor, trimColor, floorTex, signColor } = spec;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    scene.add(g);

    const t = 0.45; // Wall thickness
    const doorW = 2.6;
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor, bumpMap: SC.Textures.stuccoBump(), bumpScale: 0.05, roughness: 0.7
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.45 });

    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.09;
    floor.receiveShadow = true;
    g.add(floor);

    // Back wall (North, -d/2)
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), wallMat);
    back.position.set(0, h / 2, -d / 2 + t / 2);
    back.castShadow = true; back.receiveShadow = true;
    g.add(back);
    addWall(x, z - d / 2 + t / 2, w, t, h);

    // Left wall (West, -w/2) with window cutout visual
    const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), wallMat);
    left.position.set(-w / 2 + t / 2, h / 2, 0);
    left.castShadow = true; left.receiveShadow = true;
    g.add(left);
    addWall(x - w / 2 + t / 2, z, t, d, h);

    // Right wall (East, +w/2)
    const right = new THREE.Mesh(new THREE.BoxGeometry(t, h, d), wallMat);
    right.position.set(w / 2 - t / 2, h / 2, 0);
    right.castShadow = true; right.receiveShadow = true;
    g.add(right);
    addWall(x + w / 2 - t / 2, z, t, d, h);

    // Front wall split around doorway (South, +d/2)
    const segW = (w - doorW) / 2;
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, h, t), wallMat);
    fLeft.position.set(-doorW / 2 - segW / 2, h / 2, d / 2 - t / 2);
    fLeft.castShadow = true; fLeft.receiveShadow = true;
    g.add(fLeft);
    addWall(x - doorW / 2 - segW / 2, z + d / 2 - t / 2, segW, t, h);

    const fRight = new THREE.Mesh(new THREE.BoxGeometry(segW, h, t), wallMat);
    fRight.position.set(doorW / 2 + segW / 2, h / 2, d / 2 - t / 2);
    fRight.castShadow = true; fRight.receiveShadow = true;
    g.add(fRight);
    addWall(x + doorW / 2 + segW / 2, z + d / 2 - t / 2, segW, t, h);

    // Door header / transom
    const header = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 2.9, t), wallMat);
    header.position.set(0, 2.9 + (h - 2.9) / 2, d / 2 - t / 2);
    g.add(header);

    // Decorative front glass windows
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x7fd4e6, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.5
    });
    const winW = Math.max(1.8, segW - 1.6);
    for (const sx of [-doorW / 2 - segW / 2, doorW / 2 + segW / 2]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(winW, 2.0, t + 0.08), glassMat);
      win.position.set(sx, 2.0, d / 2 - t / 2);
      g.add(win);
    }

    // Illuminated sign board above doorway
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512; signCanvas.height = 96;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = '#111827';
    sctx.fillRect(0, 0, 512, 96);
    sctx.strokeStyle = signColor;
    sctx.lineWidth = 8;
    sctx.strokeRect(4, 4, 504, 88);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 34px Segoe UI, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(name.toUpperCase(), 256, 50);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w * 0.72, 10), 1.35, 0.25),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(0, h + 0.7, d / 2 + 0.1);
    g.add(signMesh);

    // Front welcome mat & subtle green marker ring
    const matMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.8),
      new THREE.MeshBasicMaterial({ color: signColor, transparent: true, opacity: 0.45 })
    );
    matMesh.rotation.x = -Math.PI / 2;
    matMesh.position.set(0, 0.1, d / 2 + 1.3);
    g.add(matMesh);

    // Hinged interactive door
    const pivot = new THREE.Group();
    pivot.position.set(-doorW / 2, 0, d / 2 - t / 2);
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorW - 0.1, 2.85, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.5 })
    );
    leaf.position.set(doorW / 2, 1.43, 0);
    pivot.add(leaf);
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.9, roughness: 0.2 })
    );
    handle.position.set(doorW - 0.35, 1.25, 0.14);
    pivot.add(handle);
    const handleBack = handle.clone();
    handleBack.position.set(doorW - 0.35, 1.25, -0.14);
    pivot.add(handleBack);
    g.add(pivot);

    const doorObj = {
      id: `door_${id}`,
      buildingId: id,
      pivot,
      x,
      z: z + d / 2,
      open: false,
      angle: 0,
      targetAngle: 0,
      collider: null
    };
    doorObj.collider = addWall(x, z + d / 2 - t / 2, doorW, t, 3.0, 'door', doorObj);
    doors.push(doorObj);

    // Roof (fades out softly when Jason walks inside!)
    const roofMat = new THREE.MeshStandardMaterial({
      color: trimColor, roughness: 0.6, transparent: true, opacity: 1
    });
    const roofMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.55, d + 1.2), roofMat);
    roofMesh.position.set(0, h + 0.28, 0);
    roofMesh.castShadow = true;
    g.add(roofMesh);

    // Warm interior ceiling light (single optimized point light per interior)
    const interiorLight = new THREE.PointLight(0xffdfaa, 1.15, Math.max(w, d) * 1.45, 1.6);
    interiorLight.position.set(0, h - 0.6, 0);
    g.add(interiorLight);

    // Populate unique furniture per building!
    populateFurniture(g, kind, w, d, x, z);

    const bObj = {
      id, name, kind, x, z, w, d, h,
      roofMesh, roofMat, interiorLight,
      door: doorObj,
      visited: false,
      doorX: x, doorZ: z + d / 2 + 1.5
    };
    buildings.push(bObj);
    return bObj;
  }

  function populateFurniture(g, kind, w, d, wx, wz) {
    if (kind === 'house') {
      // Jason's Coastal Villa: Living area, bedroom corner, kitchen counter, rug, TV
      addFurn(g, 5.2, 0.08, 3.6, -3.2, 0.08, 0.8, 0x3b6978, 0.95); // Rug
      addFurn(g, 3.8, 0.9, 1.2, -3.2, 0.08, 2.2, 0xe8dfd1, 0.8);   // Sofa
      addFurn(g, 2.0, 0.5, 1.0, -3.2, 0.08, 0.3, 0x6b4423, 0.5);   // Coffee table
      addFurn(g, 3.2, 1.8, 0.22, -3.2, 0.9, -4.6, 0x111827, 0.2);  // Flat TV
      addFurn(g, 3.6, 0.6, 0.8, -3.2, 0.08, -4.2, 0x4e342e, 0.6);  // Media console
      // Kitchen counter + fridge
      addFurn(g, 5.5, 1.05, 1.1, 3.6, 0.08, -4.8, 0x2f3e46, 0.4);
      addFurn(g, 1.1, 2.2, 1.0, 6.2, 0.08, -4.7, 0xd8dee9, 0.3);
      // Bed
      addFurn(g, 2.6, 0.65, 3.2, 4.8, 0.08, 2.4, 0xf2f4f8, 0.85);
      addFurn(g, 2.6, 0.42, 0.8, 4.8, 0.65, 3.4, 0xff5f87, 0.8);
      // Colliders for major furniture
      addWall(wx + 3.6, wz - 4.8, 5.5, 1.1, 1.2, 'furn');
      addWall(wx + 4.8, wz + 2.4, 2.6, 3.2, 1.0, 'furn');
      // Wall art frame
      addFurn(g, 2.2, 1.4, 0.12, 0, 2.3, -d / 2 + 0.55, 0xffb84d, 0.4);
    } else if (kind === 'cafe') {
      // Solstice Cafe & Restaurant
      addFurn(g, 8.2, 1.15, 1.4, 0, 0.08, -4.2, 0x5c3d2e, 0.45); // Espresso bar
      addFurn(g, 1.4, 0.75, 0.8, -2.5, 1.2, -4.2, 0xcbd5e1, 0.25); // Espresso machine
      addWall(wx, wz - 4.2, 8.2, 1.4, 1.2, 'furn');
      // Dining tables & chairs
      for (const tx of [-4.2, 0, 4.2]) {
        for (const tz of [-0.4, 2.8]) {
          addFurn(g, 1.6, 0.82, 1.1, tx, 0.08, tz, 0xd4a373, 0.55);
          addFurn(g, 0.55, 0.52, 0.55, tx - 1.15, 0.08, tz, 0x264653, 0.7);
          addFurn(g, 0.55, 0.52, 0.55, tx + 1.15, 0.08, tz, 0x264653, 0.7);
        }
      }
      // Pendant glow accents
      addFurn(g, 0.5, 0.5, 0.5, -3.2, 3.5, -4.2, 0xffd166, 0.2);
      addFurn(g, 0.5, 0.5, 0.5, 3.2, 3.5, -4.2, 0xffd166, 0.2);
    } else if (kind === 'shop') {
      // Apex Convenience Market
      for (const sx of [-3.6, 0.2, 3.6]) {
        addFurn(g, 1.1, 2.2, 4.2, sx, 0.08, -1.5, 0x334155, 0.5);
        addFurn(g, 1.25, 0.35, 3.8, sx, 0.9, -1.5, 0xff5f87, 0.6);
        addFurn(g, 1.25, 0.35, 3.8, sx, 1.55, -1.5, 0x2be4dc, 0.6);
        addWall(wx + sx, wz - 1.5, 1.1, 4.2, 2.2, 'furn');
      }
      // Checkout counter
      addFurn(g, 3.8, 1.05, 1.0, -3.6, 0.08, 3.2, 0x475569, 0.45);
      addFurn(g, 0.65, 0.45, 0.55, -3.6, 1.12, 3.2, 0x111827, 0.3);
      addWall(wx - 3.6, wz + 3.2, 3.8, 1.0, 1.1, 'furn');
    } else if (kind === 'office') {
      // Harborline Gallery & Office Lobby
      addFurn(g, 4.8, 1.1, 1.2, 0, 0.08, -3.5, 0xe5e7eb, 0.35); // Reception desk
      addWall(wx, wz - 3.5, 4.8, 1.2, 1.2, 'furn');
      // Display pedestals
      for (const px of [-4.6, 4.6]) {
        addFurn(g, 1.2, 1.15, 1.2, px, 0.08, 1.2, 0xf8fafc, 0.4);
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45),
          new THREE.MeshStandardMaterial({ color: px < 0 ? 0xffb84d : 0x2be4dc, metalness: 0.8, roughness: 0.15 })
        );
        orb.position.set(px, 1.85, 1.2);
        g.add(orb);
      }
      // Lounge seating
      addFurn(g, 3.2, 0.65, 1.1, -4.6, 0.08, -3.8, 0x1f2937, 0.8);
      addFurn(g, 3.2, 0.65, 1.1, 4.6, 0.08, -3.8, 0x1f2937, 0.8);
    }
  }

  function init(scene) {
    buildings.length = 0;
    doors.length = 0;
    wallColliders.length = 0;

    buildEnterable(scene, {
      id: 'villa', name: "Jason's Villa", kind: 'house',
      x: -120, z: -120, w: 16, d: 13, h: 4.5,
      wallColor: 0xf4eee2, trimColor: 0xb45537,
      floorTex: SC.Textures.woodFloor(), signColor: '#2be4dc'
    });

    buildEnterable(scene, {
      id: 'cafe', name: 'Solstice Cafe', kind: 'cafe',
      x: 96, z: -8, w: 16, d: 13, h: 4.6,
      wallColor: 0xffe5dc, trimColor: 0xe07a5f,
      floorTex: SC.Textures.tileFloor('#f0e7db', '#d9cbb8'), signColor: '#ff5f87'
    });

    buildEnterable(scene, {
      id: 'shop', name: 'Apex Market', kind: 'shop',
      x: -120, z: 28, w: 15, d: 12, h: 4.4,
      wallColor: 0xdbe7f2, trimColor: 0x264653,
      floorTex: SC.Textures.tileFloor('#e5e9ee', '#cfd6de'), signColor: '#ffb84d'
    });

    buildEnterable(scene, {
      id: 'office', name: 'Harborline Lobby', kind: 'office',
      x: 0, z: 88, w: 16, d: 13, h: 5.0,
      wallColor: 0xe2e8f0, trimColor: 0x1e293b,
      floorTex: SC.Textures.tileFloor('#f1f5f9', '#cbd5e1'), signColor: '#52f09a'
    });
  }

  function toggleDoor(doorObj) {
    doorObj.open = !doorObj.open;
    doorObj.targetAngle = doorObj.open ? Math.PI * 0.52 : 0;
    SC.Audio.door(doorObj.open);
    return doorObj.open;
  }

  function getNearestDoor(px, pz, maxDist = 3.8) {
    let best = null, bestD = maxDist;
    for (const d of doors) {
      const dist = Math.hypot(px - d.x, pz - d.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function getContainingBuilding(px, pz) {
    for (const b of buildings) {
      if (Math.abs(px - b.x) < b.w / 2 - 0.1 && Math.abs(pz - b.z) < b.d / 2 - 0.1) {
        return b;
      }
    }
    return null;
  }

  function update(dt, px, pz) {
    for (const d of doors) {
      d.angle = SC.Utils.lerp(d.angle, d.targetAngle, Math.min(1, dt * 8));
      d.pivot.rotation.y = -d.angle;
    }
    let inside = null;
    for (const b of buildings) {
      const isIn = Math.abs(px - b.x) < b.w / 2 - 0.25 && Math.abs(pz - b.z) < b.d / 2 - 0.25;
      const targetOp = isIn ? 0.08 : 1.0;
      b.roofMat.opacity = SC.Utils.lerp(b.roofMat.opacity, targetOp, Math.min(1, dt * 9));
      b.roofMesh.visible = b.roofMat.opacity > 0.12;
      if (isIn) {
        inside = b;
        if (!b.visited) {
          b.visited = true;
          SC.UI.toast(`Discovered interior: ${b.name}`);
        }
      }
    }
    return inside;
  }

  return {
    init, update, toggleDoor, getNearestDoor, getContainingBuilding,
    buildings, doors, wallColliders
  };
})();
