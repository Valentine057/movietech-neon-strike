# MovieTech: Neon Strike

An original 3D survival-action game by MovieTech Games. Five waves of rogue robots, auto-aim energy blaster, evasion dash, armor and energy pickups, local personal-best scores, and generated sound effects. Both landscape and portrait layouts are supported. No external graphics, API, accounts, advertising, or data collection are used by the game.

## Play instantly (Android, iPhone and desktop)

Open the hosted HTTPS version once while connected. Allow it to finish caching the game files. In Android Chrome choose **Install app** or **Add to Home screen** from the menu. On iPhone open the link in Safari, tap Share, and select **Add to Home Screen** (enable Open as Web App if shown). Launch using the home-screen icon, then play offline. A private hosted site may require signing in with its owner account on the first visit. If the offline cache is unavailable, reload once while online and wait for the offline-ready message.

The web version is a Progressive Web App (PWA), not a native APK or IPA. The native projects below embed the complete game locally, without depending on the site.

## Controls

- Phones: drag the movement joystick. Hold FIRE to target the nearest enemy automatically. Tap DASH to evade; recharge time is 3 seconds.
- Desktop: WASD or arrow keys to move; Space to fire; Shift to dash; Escape to pause.
- Pick up cyan armor cells and gold energy cells. Clear all five waves to restore the grid.
- Best scores and sound preferences are saved locally on each device.

## Source layout

- `dist/`: complete playable web game (HTML, CSS, JavaScript, PWA manifest, offline service worker and original icons).
- `native/android/`: Android Studio Java / Gradle project using the local HTML game in a WebView. No internet permission is requested.
- `native/ios/`: Xcode Swift project using a local WKWebView.
- `tests/game-tests.cjs`: dependency-free checks of game logic, scoring, collisions, movement, victory, pause, and asset references.

## Local web development

The game is buildless: no npm installation is required. From this root directory:

```sh
python3 -m http.server 8000 --directory dist
```

Then visit `http://localhost:8000`. Localhost supports offline service workers in modern browsers. For installation on a phone, serve the folder over HTTPS. Do not open `index.html` directly if testing PWA offline caching.

```sh
node --check dist/game.js
node --check dist/sw.js
node tests/game-tests.cjs
```

After changing offline assets, bump the service-worker cache name and the asset URL version in index.html / sw.js together.

## Build an Android APK

Requirements: Android Studio with Android SDK 35, JDK 17, and Gradle 8.9 compatible with Android Gradle Plugin 8.7.3. Internet is necessary the first time to install the developer tooling and resolve Gradle dependencies; the built game itself does not require internet.

1. Extract the entire ZIP. Keep `dist` and `native` folders in the same parent.
2. Start Android Studio, select Open and open `native/android`.
3. Let Gradle sync and install SDK 35 if prompted.
4. Select Build > Build App Bundle(s) / APK(s) > Build APK(s). The exact menu label can vary by Android Studio version.
5. The debug-signed APK is generated at `native/android/app/build/outputs/apk/debug/app-debug.apk`. Transfer to a compatible Android phone and install it (Android may ask you to allow installation from your chosen source).

Alternatively, with Gradle 8.9 on PATH, run `gradle :app:assembleDebug` from `native/android`. Use Android Studio's Generate Signed Bundle/APK wizard and your own secure keystore for a publishable APK/AAB. Keep your release keystore private and backed up.

## Build for iPhone

Requirements: a Mac with Xcode 16 or a compatible later release, an Apple signing team and a connected iPhone. The project targets iOS 15 or later.

1. Extract the whole ZIP with both the `dist` and `native` folders.
2. Open `native/ios/NeonStrike.xcodeproj` in Xcode.
3. Select the NeonStrike target in Signing & Capabilities. Choose your Apple development team; change the bundle identifier if it is not available to your team.
4. Choose your connected iPhone as run destination, select Product > Run, and follow device trust / Developer Mode instructions if prompted.
5. For TestFlight or App Store distribution, use Product > Archive and follow Apple's distribution and signing process.

## Verification status

Core gameplay logic was tested using the included Node test harness. The browser preview was also used to validate rendered menu, 3D gameplay, shooting and score updates, movement, dash cooldown, and pause/restart controls. The browser preview uses the software 3D fallback; WebGL code is supplied but its hardware execution was not verified here. Offline asset registration was observed in the preview. No actual Android or iPhone handset, Android SDK, macOS/Xcode or signing credentials were available in the build environment; neither an APK nor a signed IPA has been compiled, installed or validated. Native wrappers are supplied as source projects and require the above builds; a device smoke test is recommended before distribution.

## Live game and source

Play at https://movietech-neon-strike.vercel.app/. The web deployment uses Vercel with root directory `dist`. The original archived game files match the production deployment; the Vercel configuration has been recovered from that deployment. No signed native APK or IPA is included.
