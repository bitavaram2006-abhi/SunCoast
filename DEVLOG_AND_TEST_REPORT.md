# SUNCOAST — Development Log, Architecture & Honest Test Report

## 1. Environment Inspection & Engine Selection
- **Requested preferred engine:** Unreal Engine 5 (C++ / Blueprints, Chaos Vehicles, Nanite/Lumen, World Partition).
- **Actual environment findings (blockers reported honestly):**
  - Shell command execution (`run_command`) failed with:
    `exec: "C:\\Users\\Administrator\\AppData\\Local\\Programs\\antigravity\\powershell": executable file not found in %PATH%`
  - Because shell execution is unavailable, Unreal Engine 5, Unity, Godot, Node.js, Python, and C++ compilers could **not** be probed or invoked, and a native compiled `.exe` binary could **not** be built here.
  - The built-in `webview_browser` tool blocked `file://` URLs (`ERR_DISALLOWED_URL: Disallowed URL scheme "file:"`) and disallows `page.evaluate`, so live automated browser rendering tests against local files could not be completed in this sandbox either.
- **Selected alternative:** A zero-build, standalone **PC WebGL2 / Three.js (r147 UMD) + HTML5 + CSS3 + Procedural Web Audio** open-world 3D game under `C:\Users\Administrator\.gemini\antigravity\scratch\suncoast\`. Classic global-namespace `<script>` modules (`window.SC`) were used deliberately so the game works both directly via `index.html` (`file://`) and over HTTP (`PLAY_SUNCOAST.bat`).

> **Note:** An active internet connection is required on first load to fetch Three.js (`three@0.147.0/build/three.min.js`) from jsDelivr (with automatic fallback to unpkg). All textures, meshes, animations, sky shaders, ocean waves, rain particles, and audio are 100% original and procedurally generated.

---

## 2. Project Structure
```
suncoast/
├── index.html                  # Game entry point, HUD, menus, world map canvas
├── styles.css                  # Modern glassmorphic UI, responsive overlays
├── PLAY_SUNCOAST.bat           # One-click Windows launcher (Python HTTP or file://)
├── DEVLOG_AND_TEST_REPORT.md   # This report
└── js/
    ├── config.js               # World dimensions, districts, 9 vehicle specs, presets, localStorage save
    ├── textures.js             # Procedural canvas textures (asphalt, crosswalk, windows day/night, wood, tile, terracotta, sand, grass, boardwalk)
    ├── audio.js                # Procedural Web Audio engine (engine RPM, tire screech, footsteps, horn, door, crash, ocean, rain, city, siren, radio)
    ├── world.js                # Open-world city, roads, working traffic lights, ocean/waves, sky shader, clouds, stars, rain, landmarks, monuments, houses, trees
    ├── interiors.js            # 4 seamless enterable buildings with hinged doors, furniture, room/furniture colliders, interior lights, roof fade
    ├── character.js            # Protagonist Jason (articulated 3D mesh, procedural anims, ground/wall collisions, third-person collision-avoiding camera)
    ├── vehicles.js             # 9 vehicle categories (sedan, SUV, sports, supercar, pickup, motorcycle, bus, delivery van, police), physics, drift smoke, traffic AI
    ├── pedestrians.js          # High-density diverse articulated pedestrians, sidewalk strolling, fleeing reactions, E-to-talk NPC dialogue
    ├── ui.js                   # Main menu, HUD, radar minimap, clickable world map with GPS waypoints, speedometer, character menu, settings, controls
    └── main.js                 # Fixed/clamped game loop, input handling, save/load, wanted system, flythrough camera, window.SUNCOAST_DEBUG
```

---

## 3. Implemented Features
- **Protagonist — Jason:** Articulated 3D male character (coastal teal overshirt over white tee, dark jeans, sneakers, styled hair, sunglasses) with procedural Idle, Walk, Run, Sprint, Jump, Fall, Landing squat, and Crouch animations.
- **Controls:** Exact requested bindings — `WASD` move, `SHIFT` sprint, `SPACE` jump / vehicle handbrake, `CTRL` crouch, `E` interact (door / vehicle / NPC), `F` exit vehicle, `C` camera view (4 modes incl. first-person hood), `H` headlights, `G` horn, `R` procedural synthwave radio, `M` world map, `TAB` character profile & quick teleports, `ESC` pause, `T` cycle time of day, `Y` toggle weather (clear / rain / fog).
- **Open-World City (`SUNCOAST`, ~640m × 640m):**
  - 6 named districts: *Ocean Promenade*, *Downtown Core*, *Founders Plaza*, *Palm Crest Estates*, *Harbor Industrial*, *Central Bay Park*.
  - Roads, crosswalk intersections, sidewalks, **working traffic lights** (red / yellow / green cycles).
  - Diverse buildings: glass skyscrapers, Art Deco neon beachfront hotels, residential houses/villas with pools & driveways, warehouses, SunFuel gas station.
  - Original monuments & landmarks: *Founders Obelisk & Fountain Plaza*, *Suncoast Observation Spire* (rotating glowing halo), *City Museum* (dome & neoclassical columns), *Ocean Pier & rotating Ferris Wheel*, *bobbing Marina Yachts*.
  - Rich vegetation: curved palm trees with drooping fronds, tropical canopy trees, beach umbrellas, lifeguard tower, park pond.
- **4 Fully Explorable Enterable Buildings (with swinging interactive doors & furniture):**
  1. *Jason's Villa* (living room, sofa, TV, kitchen, fridge, bed, wall art)
  2. *Solstice Cafe* (espresso bar, dining tables & chairs, pendant lights)
  3. *Apex Market* (shelving aisles, checkout counter, register)
  4. *Harborline Lobby* (reception desk, sculpture pedestals, lounge seating)
- **9 Vehicle Categories & Traffic AI:** Sedan, SUV, Sports Car, Supercar, Pickup Truck, Motorcycle, City Bus, Delivery Van, Police Cruiser (flashing red/blue lightbar & pursuit AI when wanted > 0). Arcade-sim driving with suspension pitch/roll, steering front wheels, spinning tires, headlights/ground beams, brake lights, drift smoke, collision bounce, and traffic AI that obeys intersections/traffic lights and avoids vehicles/player.
- **Population & Pedestrian AI:** Configurable density (15%–100%, up to 85 active articulated pedestrians with varied skin tones, hair, outfits). Sidewalk/boardwalk/park walking, collision avoidance/reaction, fleeing from speeding vehicles or horns, knock-down + wanted alert on hit, and `E` to talk with original dialogue lines.
- **Dynamic Day/Night & Weather:** Sunrise, midday, golden sunset, night sky shader with stars/moon/clouds, automatic glowing windows/streetlamps/headlights at dusk/night/rain, rain particle volume, HUD rain streaks, wet reflective roads (`roughness: 0.18, metalness: 0.48`), coastal fog mode.
- **UI & Save System:** Live 3D city flythrough Main Menu, New Game / Continue (`localStorage`), Settings (Low/Medium/High/Ultra presets, pedestrian/traffic density, mouse sensitivity, volume, time preset, weather, invert Y), Controls guide, Pause menu, Character profile with stats & quick teleports, live rotating radar minimap, clickable full-screen world map with GPS waypoints, speedometer/gear HUD, contextual `[E]` prompts.

---

## 4. Bugs Caught & Fixed During Static Audit
1. **Harborline Lobby overlapped the `Z=60` road:** Moved from `(0, 66)` to `(0, 88)` cleanly between the avenue and the City Museum.
2. **Skyscrapers & houses overlapping `Z=±180` / `Z=-60` roads:** Relocated `(112,-180)→(112,-216)`, `(112,185)→(112,222)`, `(-235,175)→(-235,222)`, and west house `(-235,-65)→(-235,-90)`.
3. **Duplicate `class` attribute on `ind-exit` chip in `index.html`:** Fixed to `id="ind-exit" class="ind-chip"`.
4. **Missing rear door handle in `js/interiors.js`:** Fixed `handle.clone()` not being added to `pivot`.
5. **Initial camera spawn clipping risk at Jason's Villa:** Moved Jason's spawn & `home` teleport from `z=-108` to `z=-101` so the third-person camera starts cleanly outdoors on the driveway, and added exterior-facing `SC.Interiors.wallColliders` checks into `isRayBlocked`.
6. **Vehicle exit safety:** Added fallback right-side / rear-side spawn check in `exitVehicle` so Jason never exits inside a building wall.
7. **`KeyT` toast showed previous frame's clock text:** Now formats the newly shifted hour directly.

---

## 5. Honest Verification & Testing Status
Per strict honesty rules, no runtime test is claimed as passed unless actually executed:

| Area | Static Code Audit | Live Runtime / Browser Playtest |
|---|---|---|
| HTML/CSS IDs & script wiring | PASS (all DOM IDs verified) | PENDING (blocked by shell/`file://` restrictions) |
| Three.js scene, shaders, textures | PASS (r147 UMD compatible APIs) | PENDING |
| Jason controller & camera collision | PASS (road/wall clearance audited) | PENDING |
| Enterable buildings & door hinges | PASS (open-door gap logic audited) | PENDING |
| Vehicles, physics & traffic lights | PASS (lane/signal/exit checks audited) | PENDING |
| Pedestrian AI & dialogue | PASS | PENDING |
| Weather, day/night & wet roads | PASS | PENDING |
| Web Audio synth & radio | PASS | PENDING |
| Native `.exe` build / UE5 | BLOCKED (shell unavailable) | N/A |

---

## 6. How to Run & Playtest Locally
1. **Recommended (best performance & full audio/pointer lock):** Double-click `PLAY_SUNCOAST.bat` (starts a local server at `http://localhost:8080/index.html` if Python is installed).
2. **Direct:** Double-click `index.html` to open in Chrome, Edge, or Firefox (note: first load requires internet for the Three.js CDN script).
3. **Optional desktop `.exe` packaging:** On a machine with Node.js, you can wrap this folder with Electron or Tauri into a standalone Windows executable — no code changes required.
4. **Release / Publishing:** Nothing has been uploaded or published. Run your own smoke test first, capture screenshots, and confirm before publishing anywhere.
