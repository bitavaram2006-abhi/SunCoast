window.SC = window.SC || {};

SC.CONFIG = {
  WORLD_HALF: 320,          // City spans -320..320 (640m x 640m)
  OCEAN_X_START: 205,       // East side of city transitions to beach & ocean
  BEACH_X_START: 162,       // Golden sand beach strip
  ROAD_CENTERS: [-180, -60, 60], // 3 North-South roads (X) and 4 East-West roads (Z)
  ROAD_Z_CENTERS: [-180, -60, 60, 180],
  ROAD_WIDTH: 16,
  SIDEWALK_WIDTH: 4.2,
  LANE_OFFSET: 4.0,
  GRAVITY: 26,
  PLAYER_RADIUS: 0.45,
  PLAYER_HEIGHT: 1.78,
  SAVE_KEY: 'suncoast_save_v1',

  DISTRICTS: [
    { name: 'OCEAN PROMENADE', sub: 'Boardwalk & Beachfront', xMin: 110, xMax: 340, zMin: -280, zMax: 280 },
    { name: 'DOWNTOWN CORE', sub: 'Financial Skyscrapers', xMin: -120, xMax: 110, zMin: -240, zMax: 10 },
    { name: 'FOUNDERS PLAZA', sub: 'Civic Monuments & Museum', xMin: -120, xMax: 110, zMin: 10, zMax: 130 },
    { name: 'PALM CREST ESTATES', sub: 'Residential Villas', xMin: -320, xMax: -120, zMin: -260, zMax: 10 },
    { name: 'HARBOR INDUSTRIAL', sub: 'Warehouses & Depot', xMin: -320, xMax: -120, zMin: 10, zMax: 260 },
    { name: 'CENTRAL BAY PARK', sub: 'Gardens & Recreation', xMin: -120, xMax: 110, zMin: 130, zMax: 280 }
  ],

  TELEPORTS: {
    home:     { x: -120, y: 0, z: -101, yaw: 0, label: "Jason's Coastal Villa" },
    beach:    { x: 168,  y: 0, z: -10,  yaw: -Math.PI / 2, label: 'Ocean Beach & Pier' },
    downtown: { x: 0,    y: 0, z: -115, yaw: Math.PI, label: 'Downtown Core' },
    plaza:    { x: 0,    y: 0, z: 45,   yaw: 0, label: 'Founders Plaza' },
    museum:   { x: 0,    y: 0, z: 105,  yaw: Math.PI, label: 'City Museum' },
    gas:      { x: -120, y: 0, z: 115,  yaw: 0, label: 'SunFuel Gas Station' },
    park:     { x: 0,    y: 0, z: 225,  yaw: Math.PI, label: 'Central Bay Park' }
  },

  VEHICLE_SPECS: {
    bus:        { label: 'CITY BUS',  name: 'METROTRANS 90',   w: 2.65, h: 3.05, l: 10.6, maxSpeed: 18, accel: 7.5, brake: 18, turn: 1.45, grip: 5.2, color: 0xe9c46a },
    van:        { label: 'DELIVERY',  name: 'CARGO EXPRESS',   w: 2.22, h: 2.55, l: 5.55, maxSpeed: 23, accel: 10.5, brake: 22, turn: 1.8, grip: 5.6, color: 0xf4f4f2 },
    pickup:     { label: 'PICKUP',    name: 'BISON 4X4',       w: 2.2,  h: 1.85, l: 5.3,  maxSpeed: 27, accel: 13.5, brake: 24, turn: 1.95, grip: 5.8, color: 0xc26d38 },
    suv:        { label: 'SUV',       name: 'TERRANO X',       w: 2.2,  h: 1.92, l: 4.85, maxSpeed: 30, accel: 15.5, brake: 26, turn: 2.08, grip: 6.1, color: 0x2f3c42 },
    sedan:      { label: 'SEDAN',     name: 'VELOCE 4S',       w: 1.95, h: 1.45, l: 4.5,  maxSpeed: 34, accel: 18.5, brake: 29, turn: 2.4,  grip: 6.6, color: 0x3b6ea5 },
    police:     { label: 'POLICE',    name: 'SC-PD INTERCEPT', w: 2.04, h: 1.52, l: 4.7,  maxSpeed: 43, accel: 25.5, brake: 36, turn: 2.7,  grip: 7.8, color: 0x18202c },
    sports:     { label: 'SPORTS',    name: 'CORSA V8',        w: 2.05, h: 1.28, l: 4.55, maxSpeed: 46, accel: 27.5, brake: 35, turn: 2.72, grip: 7.5, color: 0xe63946 },
    motorcycle: { label: 'MOTO',      name: 'VIPER RR',        w: 0.9,  h: 1.22, l: 2.25, maxSpeed: 50, accel: 32.0, brake: 38, turn: 3.15, grip: 8.6, color: 0x2be4dc },
    supercar:   { label: 'SUPERCAR',  name: 'SOLARIS GT',      w: 2.15, h: 1.15, l: 4.65, maxSpeed: 58, accel: 35.0, brake: 42, turn: 2.9,  grip: 8.4, color: 0xff5f87 }
  },

  WEAPONS: [
    { id: 'fists',   name: 'FISTS',   damage: 34, range: 2.6, cooldown: 0.36, pellets: 1, spread: 0.0,  auto: false, knock: 7 },
    { id: 'pistol',  name: 'PISTOL',  damage: 45, range: 65,  cooldown: 0.28, pellets: 1, spread: 0.02, auto: false, knock: 9 },
    { id: 'smg',     name: 'SMG',     damage: 24, range: 52,  cooldown: 0.11, pellets: 1, spread: 0.06, auto: true,  knock: 5 },
    { id: 'shotgun', name: 'SHOTGUN', damage: 22, range: 28,  cooldown: 0.72, pellets: 6, spread: 0.14, auto: false, knock: 16 }
  ],

  POLICE_STATION: { x: -120, z: -18, spawnX: -120, spawnZ: -2, yaw: 0 },
  HOSPITAL: { x: 112, z: 120, spawnX: 98, spawnZ: 120, yaw: -Math.PI / 2 },

  ARREST_FINE: 150,
  HOSPITAL_FINE: 100,

  RADIO_STATIONS: [
    { name: 'OFF', bpm: 0, root: 0 },
    { name: 'NEON WAVE FM', bpm: 104, root: 220 },
    { name: 'COASTAL CHILL', bpm: 88, root: 174.6 },
    { name: 'MIDNIGHT DRIVE', bpm: 122, root: 196 }
  ],

  NPC_LINES: [
    { name: 'MAYA', line: "Can't beat the sunset breeze along the promenade." },
    { name: 'DEVON', line: "Watch those intersections — traffic lights actually change fast around here!" },
    { name: 'ELENA', line: "Solstice Cafe down the avenue has the best espresso in Suncoast." },
    { name: 'MARCUS', line: "Nice wheels you've got around the block, Jason." },
    { name: 'SOFIA', line: "They say the City Museum opened its new sculpture wing today." },
    { name: 'CARLOS', line: "Storm clouds roll in quick off the bay sometimes." },
    { name: 'CHLOE', line: "Hey! Love the weather out by Founders Plaza." },
    { name: 'NOAH', line: "Check out the Ferris wheel on the pier after dark — looks unreal." }
  ],

  QUALITY_PRESETS: {
    low:    { pixelRatio: 0.75, shadows: false, shadowSize: 512,  fogMult: 0.85, maxPeds: 36, maxTraffic: 16 },
    medium: { pixelRatio: 1.0,  shadows: true,  shadowSize: 1024, fogMult: 1.0,  maxPeds: 62, maxTraffic: 24 },
    high:   { pixelRatio: 1.5,  shadows: true,  shadowSize: 2048, fogMult: 1.0,  maxPeds: 90, maxTraffic: 32 },
    ultra:  { pixelRatio: 2.0,  shadows: true,  shadowSize: 2048, fogMult: 1.1,  maxPeds: 115, maxTraffic: 40 }
  }
};

SC.Save = {
  load() {
    try {
      const raw = localStorage.getItem(SC.CONFIG.SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },
  save(data) {
    try {
      localStorage.setItem(SC.CONFIG.SAVE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }
};

SC.Utils = {
  clamp(v, min, max) { return Math.max(min, Math.min(max, v)); },
  lerp(a, b, t) { return a + (b - a) * t; },
  lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  },
  rand(min, max) { return min + Math.random() * (max - min); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  },
  getDistrict(x, z) {
    for (const d of SC.CONFIG.DISTRICTS) {
      if (x >= d.xMin && x <= d.xMax && z >= d.zMin && z <= d.zMax) return d;
    }
    return { name: 'SUNCOAST BAY', sub: 'Open World' };
  }
};
