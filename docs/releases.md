# GitHub Releases

This project can publish downloadable mobile build artifacts through GitHub Releases.

## What Gets Published

Release workflows build:

```text
MobileTaskManager-android.apk
MobileTaskManager-ios-simulator.zip
```

These artifacts are intended for local testing on Android emulators/devices and iOS Simulators.

Both ship the JavaScript bundle inside the app, so they start **without Metro** or a checkout of this repository. Each build fails if the bundle is missing.

They are not Play Store or App Store production builds.

## Android APK

The APK is the `release` build type: the JavaScript bundle is embedded and dev support is off, the same build the Appium Android suite runs against. It is signed with the Android debug keystore, so it installs on any emulator or device.

The CI build includes these Android architectures:

```text
arm64-v8a,x86_64
```

That covers common Apple Silicon ARM emulators and x86_64 emulator images.

### Manual APK Build

From the repository root:

```bash
cd app/android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64
```

Output:

```text
app/android/app/build/outputs/apk/release/app-release.apk
```

Install manually:

```bash
adb install -r app/android/app/build/outputs/apk/release/app-release.apk
```

## iOS Simulator App

The iOS release workflow builds a Simulator `.app` bundle and packages it as:

```text
MobileTaskManager-ios-simulator.zip
```

This artifact works only on **iOS Simulator**. It does not install on a physical iPhone.

It is a Debug build with `FORCE_BUNDLING=YES`, as in the Appium iOS suite: the JavaScript bundle is embedded as `main.jsbundle`, which the app loads when no Metro server is running.

### Manual iOS Simulator Build

From the repository root:

```bash
cd app
bundle install
cd ios
bundle exec pod install

xcodebuild \
  -workspace MobileTaskManager.xcworkspace \
  -scheme MobileTaskManager \
  -configuration Debug \
  -sdk iphonesimulator \
  -derivedDataPath build/ios-simulator \
  FORCE_BUNDLING=YES \
  CODE_SIGNING_ALLOWED=NO \
  build
```

Output:

```text
app/ios/build/ios-simulator/Build/Products/Debug-iphonesimulator/MobileTaskManager.app
```

Package manually:

```bash
ditto -c -k --sequesterRsrc --keepParent \
  app/ios/build/ios-simulator/Build/Products/Debug-iphonesimulator/MobileTaskManager.app \
  MobileTaskManager-ios-simulator.zip
```

### Install on iOS Simulator

Unzip the release asset:

```bash
unzip MobileTaskManager-ios-simulator.zip
```

Boot a simulator:

```bash
xcrun simctl boot "iPhone 17 Pro"
open -a Simulator
```

Install the app:

```bash
xcrun simctl install booted MobileTaskManager.app
```

Launch the app:

```bash
xcrun simctl launch booted org.reactjs.native.example.MobileTaskManager
```

If the bundle identifier changes later, check it with:

```bash
/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" \
  MobileTaskManager.app/Info.plist
```

## Create a GitHub Release

Use a version tag that starts with `v`.

Example:

```bash
git tag v0.1.0
git push origin v0.1.0
```

The tag starts the [`Release`](../.github/workflows/release.yml) workflow:

1. The Android APK (Linux) and the iOS Simulator app (macOS) build in parallel, with Node.js from `.nvmrc`.
2. Once **both** builds succeed, a single job creates the GitHub Release for the tag and attaches:
   - `MobileTaskManager-android.apk`
   - `MobileTaskManager-ios-simulator.zip`
   - `SHA256SUMS.txt`
3. The release notes are generated from the merged pull requests, with Dependabot updates listed separately ([`.github/release.yml`](../.github/release.yml)).

If either build fails, nothing is published. Re-running the failed jobs completes the same release; re-running the publish job replaces its assets.

Both apps take their version from the tag: `v3.5.1` builds version `3.5.1`, build `30501` (`major * 10000 + minor * 100 + patch`). A tag that is not `v<major>.<minor>.<patch>`, with minor and patch up to 99, fails both builds, so nothing is published. Each build also fails if the app it made does not carry that version.

After the workflow finishes, open:

```text
GitHub > Releases > v0.1.0 > Assets
```

Verify a download against the published checksums:

```bash
shasum -a 256 -c SHA256SUMS.txt --ignore-missing
```

## Manual Workflow Run

You can build the assets without creating a tag:

- `Release` builds both and writes their checksums to the run summary, but publishes nothing unless it runs on a tag.
- `Android APK build` and `iOS Simulator app build` each build one asset.
- `iOS Simulator app build` runs on `macos-26` (Xcode 26) unless you pick `xcode-27`, which tries the build on Xcode 27 before the other workflows move to it.

Without a tag, these runs build version `0.0.0`, build `1`, so their apps cannot be mistaken for a release. Every other build, local ones included, stays at `1.0`, build `1`.

Manual runs upload artifacts under:

```text
GitHub > Actions > workflow run > Artifacts
```

Use a tag when you want the assets attached to the public Releases page.

## Versioning Convention

Recommended tag format:

```text
v0.1.0
v0.2.0
v1.0.0
```

Use:

- patch version for small fixes: `v0.1.1`
- minor version for new features: `v0.2.0`
- major version for large milestones: `v1.0.0`

## Notes

- The APK is signed with the default Android debug keystore.
- Do not use this APK for Play Store distribution.
- Releases up to v3.2.0 published Debug builds without the bundle — `MobileTaskManager-debug.apk` and a Simulator app — which needed Metro to start.
- Releases up to v3.4.2 all report version `1.0`, build `1`, whatever their tag.
- Android refuses to install a lower build over a higher one, so uninstall a released APK before you install a manual or local build: `adb uninstall com.mobiletaskmanager`.
- iOS Simulator `.app` bundles do not require code signing.
- Physical iPhone builds require Apple signing certificates and provisioning profiles.
- Production Android APK/AAB and iOS IPA workflows should be added later with proper signing secrets in GitHub Actions.
