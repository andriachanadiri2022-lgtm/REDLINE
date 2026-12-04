# REDLINE wireless phone controller

1. Put `server.js`, `controller.html` and `REDLINE_3_7.html` in one folder.
2. Run `node server.js` (Node 16+, no npm install needed). Allow incoming connections if the OS asks.
3. Open `http://localhost:8787/` in a WebGL-capable browser with hardware acceleration enabled. Press Esc -> **Phone** tab.
4. On the iPhone (same Wi-Fi) open the Camera, scan the QR code, tap the link.
5. Drive. Keyboard keeps working; phone pedals/steering/gears are merged in.

Tap **SETUP** on the phone controller to change driving assists, car and paint, camera, audio, graphics, or track without returning to the laptop. Stop the car before changing vehicles or switching tracks; switching tracks resets the car at the selected location.

NEW CODE in the Phone tab revokes all paired phones. Use `--port N` if 8787 is busy.

The title tour follows the mountain, coast and city roads. Choose Start driving to play, or Settings & setup to change driving assists, graphics, audio and camera options without leaving the tour; use Back to title to return. Use W for throttle, S to brake or reverse, and hold Space while steering to initiate a drift. On the phone, hold Drift / Handbrake. XP is saved in the driving browser for banked drifts, speeding above about 94 km/h, and wrecks. R repairs the player car.

The driving HUD includes an analog speedometer, gear and RPM readouts, plus drift-quality feedback. The minimap and world map show elevation contours, a scale, and nearby road information. Graphics settings include 512/1024 live reflections, Ultra shadows up to 8192, and 32x anisotropic filtering where supported; hardware limits apply.

Natural meadows and coastal grass use softly painted ground detail and 3D blades that sway in the wind; paved roads stay asphalt-colored and clear of grass.

## Third-party asset credits

This work is based on "Generic passenger car pack" (https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5) by Comrade1280 (https://sketchfab.com/comrade1280), licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/).

This work is based on "2023 Audi R8 Coupe V10 GT RWD" (https://sketchfab.com/3d-models/2023-audi-r8-coupe-v10-gt-rwd-0701d14ce550407f900df891316788f0) by Ddiaz Design (https://sketchfab.com/ddiaz-design), licensed under CC-BY-NC-SA-4.0 (http://creativecommons.org/licenses/by-nc-sa/4.0/).
