window.SC = window.SC || {};

SC.Textures = (() => {
  const cache = {};

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function toTex(c, rx = 1, ry = 1, isColor = true) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (isColor && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // Soft organic value noise helper for realistic grain/wear
  function drawGrain(ctx, w, h, count, minA, maxA, dark = true, size = 3) {
    for (let i = 0; i < count; i++) {
      const a = minA + Math.random() * (maxA - minA);
      ctx.fillStyle = dark ? `rgba(10,12,16,${a})` : `rgba(255,252,245,${a})`;
      const s = 1 + Math.random() * size;
      ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }

  function road() {
    if (cache.road) return cache.road;
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');

    ctx.fillStyle = '#2d323b';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // Multi-scale asphalt aggregate
    for (let i = 0; i < 14000; i++) {
      const g = 28 + Math.random() * 44;
      const sz = Math.random() < 0.85 ? 2 : 3;
      const px = Math.random() * 512, py = Math.random() * 512;
      ctx.fillStyle = `rgb(${g},${g + 2},${g + 6})`;
      ctx.fillRect(px, py, sz, sz);
      const bg = 90 + Math.random() * 90;
      bctx.fillStyle = `rgb(${bg},${bg},${bg})`;
      bctx.fillRect(px, py, sz, sz);
    }

    // Realistic tire wear & darkened wheel paths
    const wear = ctx.createLinearGradient(0, 0, 512, 0);
    wear.addColorStop(0.0, 'rgba(0,0,0,0.22)');
    wear.addColorStop(0.18, 'rgba(12,14,18,0.34)');
    wear.addColorStop(0.28, 'rgba(255,255,255,0.02)');
    wear.addColorStop(0.36, 'rgba(12,14,18,0.32)');
    wear.addColorStop(0.5, 'rgba(0,0,0,0.06)');
    wear.addColorStop(0.64, 'rgba(12,14,18,0.32)');
    wear.addColorStop(0.76, 'rgba(255,255,255,0.02)');
    wear.addColorStop(0.84, 'rgba(12,14,18,0.34)');
    wear.addColorStop(1.0, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle patched tarmac crack
    ctx.strokeStyle = 'rgba(15,17,22,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(88, 60); ctx.bezierCurveTo(120, 140, 74, 210, 108, 300);
    ctx.stroke();

    // Double yellow center line with realistic slight wear
    ctx.fillStyle = '#e5b83b';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);
    drawGrain(ctx, 512, 512, 600, 0.05, 0.12, true, 2);

    // Edge white lines + subtle rumble groove
    ctx.fillStyle = 'rgba(240,244,248,0.88)';
    ctx.fillRect(22, 0, 8, 512);
    ctx.fillRect(482, 0, 8, 512);

    // Dashed lane dividers
    ctx.fillStyle = 'rgba(235,239,244,0.62)';
    for (let y = 14; y < 512; y += 96) {
      ctx.fillRect(134, y, 5, 44);
      ctx.fillRect(373, y, 5, 44);
    }

    cache.road = toTex(c, 1, 1, true);
    cache.roadBump = toTex(b, 1, 1, false);
    return cache.road;
  }

  function roadBump() {
    if (!cache.roadBump) road();
    return cache.roadBump;
  }

  function intersection() {
    if (cache.intersection) return cache.intersection;
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#30353e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const g = 30 + Math.random() * 40;
      ctx.fillStyle = `rgb(${g},${g + 2},${g + 5})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    // Crosswalk stripes with subtle asphalt fade
    ctx.fillStyle = 'rgba(244,247,250,0.86)';
    for (let i = 58; i < 454; i += 44) {
      ctx.fillRect(i, 12, 24, 52);
      ctx.fillRect(i, 448, 24, 52);
      ctx.fillRect(12, i, 52, 24);
      ctx.fillRect(448, i, 52, 24);
    }
    // Stop bars
    ctx.fillStyle = 'rgba(244,247,250,0.75)';
    ctx.fillRect(72, 74, 170, 7);
    ctx.fillRect(270, 431, 170, 7);
    drawGrain(ctx, 512, 512, 900, 0.04, 0.14, true, 2.5);
    cache.intersection = toTex(c, 1, 1);
    return cache.intersection;
  }

  function sidewalk() {
    if (cache.sidewalk) return cache.sidewalk;
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#cfc9be';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#b0b0b0';
    bctx.fillRect(0, 0, 512, 512);

    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const d = (Math.random() - 0.5) * 16;
        ctx.fillStyle = `rgb(${207 + d},${201 + d},${190 + d})`;
        ctx.fillRect(gx * 128 + 3, gy * 128 + 3, 122, 122);
      }
    }
    drawGrain(ctx, 512, 512, 6000, 0.03, 0.09, true, 2);
    drawGrain(ctx, 512, 512, 2500, 0.03, 0.07, false, 2);

    ctx.strokeStyle = 'rgba(85,80,72,0.52)';
    ctx.lineWidth = 4;
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 5;
    for (let p = 0; p <= 512; p += 128) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, 512); bctx.stroke();
      bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(512, p); bctx.stroke();
    }
    cache.sidewalk = toTex(c, 1, 1);
    cache.sidewalkBump = toTex(b, 1, 1, false);
    return cache.sidewalk;
  }

  function sidewalkBump() {
    if (!cache.sidewalkBump) sidewalk();
    return cache.sidewalkBump;
  }

  function grass() {
    if (cache.grass) return cache.grass;
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#47763d';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#7c7c7c';
    bctx.fillRect(0, 0, 512, 512);

    // Soft organic lawn mottling
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const r = 24 + Math.random() * 68;
      const gr = ctx.createRadialGradient(x, y, 2, x, y, r);
      const lighter = Math.random() > 0.45;
      gr.addColorStop(0, lighter ? 'rgba(98,148,68,0.22)' : 'rgba(42,78,38,0.22)');
      gr.addColorStop(1, 'rgba(71,118,61,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Fine grass blades
    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const g = 98 + Math.random() * 62;
      ctx.fillStyle = `rgb(${54 + Math.random() * 34},${g},${40 + Math.random() * 28})`;
      ctx.fillRect(x, y, 2, 4 + Math.random() * 4);
      const bg = 80 + Math.random() * 120;
      bctx.fillStyle = `rgb(${bg},${bg},${bg})`;
      bctx.fillRect(x, y, 2, 4);
    }
    cache.grass = toTex(c, 16, 16);
    cache.grassBump = toTex(b, 16, 16, false);
    return cache.grass;
  }

  function grassBump() {
    if (!cache.grassBump) grass();
    return cache.grassBump;
  }

  function sand() {
    if (cache.sand) return cache.sand;
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#e5cf9d';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // Wind-rippled sand waves
    for (let y = 0; y < 512; y += 22) {
      const grad = ctx.createLinearGradient(0, y, 0, y + 22);
      grad.addColorStop(0, 'rgba(255,246,220,0.22)');
      grad.addColorStop(0.5, 'rgba(182,150,96,0.16)');
      grad.addColorStop(1, 'rgba(255,246,220,0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 512, 22);
      bctx.fillStyle = 'rgba(210,210,210,0.35)';
      bctx.fillRect(0, y, 512, 10);
      bctx.fillStyle = 'rgba(70,70,70,0.35)';
      bctx.fillRect(0, y + 10, 512, 12);
    }
    for (let i = 0; i < 12000; i++) {
      const d = (Math.random() - 0.5) * 32;
      ctx.fillStyle = `rgb(${228 + d},${206 + d},${156 + d})`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    cache.sand = toTex(c, 10, 20);
    cache.sandBump = toTex(b, 10, 20, false);
    return cache.sand;
  }

  function sandBump() {
    if (!cache.sandBump) sand();
    return cache.sandBump;
  }

  function waterBump() {
    if (cache.waterBump) return cache.waterBump;
    const c = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      const rx = 18 + Math.random() * 52;
      const ry = 5 + Math.random() * 14;
      const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
      const bright = Math.random() > 0.45 ? 235 : 40;
      g.addColorStop(0, `rgba(${bright},${bright},${bright},0.22)`);
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    cache.waterBump = toTex(c, 10, 18, false);
    return cache.waterBump;
  }

  function buildingFacade(baseHex, accentHex, cols, rows, style = 'glass') {
    const key = `fac2_${baseHex}_${accentHex}_${cols}_${rows}_${style}`;
    if (cache[key]) return cache[key];
    const c = makeCanvas(512, 512);
    const e = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const ectx = e.getContext('2d');
    const bctx = b.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, 0, 512, 512);

    // Subtle concrete/stucco vertical AO & weather streaking
    const ao = ctx.createLinearGradient(0, 0, 0, 512);
    ao.addColorStop(0, 'rgba(255,255,255,0.08)');
    ao.addColorStop(0.5, 'rgba(0,0,0,0.02)');
    ao.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = ao;
    ctx.fillRect(0, 0, 512, 512);
    drawGrain(ctx, 512, 512, 2400, 0.02, 0.055, true, 3);

    const cw = 512 / cols;
    const ch = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Spandrel floor slab & cornice shadow
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, r * ch, 512, Math.max(4, ch * 0.14));
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(0, r * ch + Math.max(4, ch * 0.14), 512, 3);
      bctx.fillStyle = '#f0f0f0';
      bctx.fillRect(0, r * ch, 512, Math.max(4, ch * 0.14));

      for (let col = 0; col < cols; col++) {
        const px = col * cw + cw * 0.11;
        const py = r * ch + ch * 0.21;
        const pw = cw * 0.78;
        const ph = ch * 0.65;
        const lit = Math.random();

        // Recessed window bump depth
        bctx.fillStyle = '#383838';
        bctx.fillRect(px, py, pw, ph);

        // Realistic sky reflection gradient inside glass pane
        const grad = ctx.createLinearGradient(px, py, px + pw * 0.3, py + ph);
        if (style === 'glass') {
          grad.addColorStop(0, '#9bd0f0');
          grad.addColorStop(0.32, '#497c9f');
          grad.addColorStop(0.68, '#1e3954');
          grad.addColorStop(1, '#315873');
        } else {
          grad.addColorStop(0, '#4d6f89');
          grad.addColorStop(0.5, '#25384a');
          grad.addColorStop(1, '#1a2634');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(px, py, pw, ph);

        // Subtle diagonal glass glare
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.moveTo(px, py + ph * 0.65);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.lineTo(px + pw * 0.9, py);
        ctx.lineTo(px + pw * 0.2, py + ph);
        ctx.lineTo(px, py + ph);
        ctx.closePath();
        ctx.fill();

        // Interior blinds / curtains hint
        if (Math.random() > 0.52) {
          ctx.fillStyle = 'rgba(235,230,220,0.22)';
          ctx.fillRect(px + 2, py + 2, pw - 4, ph * (0.2 + Math.random() * 0.3));
        }

        // Aluminum mullions & frame
        ctx.strokeStyle = 'rgba(225,234,244,0.38)';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph);
        ctx.beginPath();
        ctx.moveTo(px + pw / 2, py); ctx.lineTo(px + pw / 2, py + ph);
        ctx.stroke();

        // Subtle balcony railing on deco residential buildings
        if (style === 'deco' && r > 0 && rows >= 5) {
          ctx.fillStyle = 'rgba(255,255,255,0.32)';
          ctx.fillRect(px - 2, py + ph - 5, pw + 4, 4);
        }

        // Warm/cool night interior glow map
        if (lit > 0.45) {
          const warm = lit > 0.8 ? '#ffd38a' : (lit > 0.62 ? '#fff0c7' : '#8ce4ff');
          const eg = ectx.createLinearGradient(px, py, px, py + ph);
          eg.addColorStop(0, warm);
          eg.addColorStop(1, 'rgba(30,22,12,0.55)');
          ectx.fillStyle = eg;
          ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
          // dark mullion silhouette
          ectx.fillStyle = '#000000';
          ectx.fillRect(px + pw / 2 - 1, py, 2, ph);
        }
      }
    }

    const res = {
      map: toTex(c, 1, 1, true),
      emissiveMap: toTex(e, 1, 1, true),
      bumpMap: toTex(b, 1, 1, false)
    };
    cache[key] = res;
    return res;
  }

  function stuccoBump() {
    if (cache.stuccoBump) return cache.stuccoBump;
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const g = 90 + Math.random() * 80;
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2.5, 2.5);
    }
    cache.stuccoBump = toTex(c, 2, 2, false);
    return cache.stuccoBump;
  }

  function woodFloor() {
    if (cache.wood) return cache.wood;
    const c = makeCanvas(512, 512);
    const b = makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#8b5e36';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#c0c0c0';
    bctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 64) {
      const shade = (Math.random() - 0.5) * 24;
      ctx.fillStyle = `rgb(${140 + shade},${94 + shade * 0.7},${54 + shade * 0.5})`;
      ctx.fillRect(0, y, 512, 61);
      // Wood grain lines
      for (let l = 0; l < 18; l++) {
        ctx.fillStyle = `rgba(60,34,14,${0.05 + Math.random() * 0.08})`;
        ctx.fillRect(0, y + Math.random() * 60, 512, 1.8);
      }
      ctx.fillStyle = '#472d16';
      ctx.fillRect(0, y + 61, 512, 3);
      bctx.fillStyle = '#303030';
      bctx.fillRect(0, y + 61, 512, 3);
      const join = ((y / 64) * 173) % 512;
      ctx.fillRect(join, y, 3, 64);
      bctx.fillRect(join, y, 3, 64);
    }
    cache.wood = toTex(c, 3, 3);
    cache.woodBump = toTex(b, 3, 3, false);
    return cache.wood;
  }

  function tileFloor(c1 = '#e3ded6', c2 = '#cfc7bb') {
    const key = `tile2_${c1}_${c2}`;
    if (cache[key]) return cache[key];
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#999286';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        // Subtle stone sheen
        const g = ctx.createLinearGradient(x * 64, y * 64, x * 64 + 64, y * 64 + 64);
        g.addColorStop(0, 'rgba(255,255,255,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0.06)');
        ctx.fillStyle = g;
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    }
    cache[key] = toTex(c, 4, 4);
    return cache[key];
  }

  function terracotta() {
    if (cache.terra) return cache.terra;
    const c = makeCanvas(256, 256);
    const b = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#9e462c';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 24) {
      for (let x = 0; x < 256; x += 28) {
        const g = ctx.createLinearGradient(x, y, x + 28, y);
        g.addColorStop(0, '#964026');
        g.addColorStop(0.5, '#cf6744');
        g.addColorStop(1, '#8c3b22');
        ctx.fillStyle = g;
        ctx.fillRect(x + 1, y + 1, 26, 22);
        const bg = bctx.createLinearGradient(x, y, x + 28, y);
        bg.addColorStop(0, '#555');
        bg.addColorStop(0.5, '#fff');
        bg.addColorStop(1, '#555');
        bctx.fillStyle = bg;
        bctx.fillRect(x + 1, y + 1, 26, 22);
      }
    }
    cache.terra = toTex(c, 2, 2);
    cache.terraBump = toTex(b, 2, 2, false);
    return cache.terra;
  }

  function terracottaBump() {
    if (!cache.terraBump) terracotta();
    return cache.terraBump;
  }

  function boardwalk() {
    if (cache.boardwalk) return cache.boardwalk;
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#9e7c58';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 24) {
      const d = (Math.random() - 0.5) * 24;
      ctx.fillStyle = `rgb(${158 + d},${124 + d * 0.8},${88 + d * 0.6})`;
      ctx.fillRect(x, 0, 22, 256);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(65,45,25,0.12)';
        ctx.fillRect(x + Math.random() * 20, 0, 1.5, 256);
      }
      ctx.fillStyle = '#523c26';
      ctx.fillRect(x + 22, 0, 2, 256);
    }
    cache.boardwalk = toTex(c, 2, 16);
    return cache.boardwalk;
  }

  return {
    road, roadBump, intersection, sidewalk, sidewalkBump,
    grass, grassBump, sand, sandBump, waterBump,
    buildingFacade, stuccoBump, woodFloor, tileFloor,
    terracotta, terracottaBump, boardwalk
  };
})();
