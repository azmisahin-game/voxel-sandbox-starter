# Device testing

## Android phone

1. Open the deployed HTTPS site in current Chrome.
2. Start a solo world; confirm the game requests immersive full-screen mode after the start tap.
3. If the browser blocks full screen, use Chrome's install option and launch Little Realms from the home screen.
4. Rotate to landscape; confirm the world resizes without black bars, stretched rendering or clipped controls.
5. Use the left joystick to walk, drag the open world area to rotate the camera, and use jump, break and place controls.
6. Confirm the hotbar, quest counter and top HUD remain reachable and do not overlap the joystick or action buttons.
7. Background the app and return; confirm movement inputs are released and the game resumes safely.
8. Save, reload, export and re-import a world. After one successful online load, test offline launch.
9. Record phone model, Android version, Chrome version, date, display resolution and issues.

## iPad

1. Open the deployed HTTPS site in Safari.
2. Rotate to landscape and enter the world. Use Share → Add to Home Screen, then launch the installed app for the most immersive experience.
3. Confirm the app fills the display and the 3D world resizes after rotation or app switching.
4. Confirm the left joystick moves and the right-side controls are reachable without covering the hotbar.
5. Drag on the open world area to look around.
6. Break and place blocks, jump, save, export and re-import a world.
7. After one successful online load, enable Airplane Mode and verify the app shell and previously loaded game assets still open.
8. Record the iPad model, iPadOS version, Safari version, date and any issues.

## Windows

1. Open the site in current Chrome and Edge at 1280×720, 1920×1080 and a narrow window size.
2. Confirm WASD, Shift, Space, mouse look, left-click mine and right-click place.
3. Use the in-game Full Screen button; confirm the HUD and canvas resize correctly. Escape should exit browser full screen.
4. Test pointer-lock release with Escape and re-entry by clicking the game view.
5. Test save, reload, export and import.
6. If a controller is available, record whether browser/gamepad input is supported; do not treat it as a release requirement until implemented and tested.

## Acceptance record

Record the exact device model, OS version, browser version, screen orientation, date and result for every step. Separate automated CI results from physical-device acceptance. Do not claim a platform is fully supported until its physical acceptance steps pass.


## Automated viewport and orientation checks

The CI workflow runs Chromium using Pixel 7 touch emulation, WebKit using iPad touch emulation, and desktop Chromium at three Windows-sized viewport dimensions. It checks app startup, 3D canvas sizing, touch-control visibility/clipping and hotbar overlap after changing orientation. Screenshots are uploaded as the `device-layout-screenshots` workflow artifact.

These are browser-engine and viewport-emulation checks, not physical Android/iPad hardware acceptance. Windows is tested in desktop Chromium emulation, not on a physical Windows device. Physical-device checks remain separate.
