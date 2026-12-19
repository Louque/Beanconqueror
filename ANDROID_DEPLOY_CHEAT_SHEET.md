# Beanconqueror Android Deployment Cheat Sheet

This cheat sheet outlines the exact steps to build Beanconqueror and deploy it to your connected Android phone.

## Prerequisites

- Android Studio installed and running.
- Your Android phone connected (via USB with USB debugging enabled, or wireless debugging paired).
- Node.js and `pnpm` installed.

---

## Step 1: Build the Web App & Sync with Android

Open your terminal in the project root directory and run:

```bash
# 1. Build the web application bundle
pnpm run build

# 2. Sync the web bundle and native plugins to the android project
CAPACITOR_PLATFORM_OVERRIDE=android pnpm run -- cap sync android
```

---

## Step 2: Build, Install & Launch via CLI (Recommended — No Android Studio Needed)

Make sure your phone is connected (`adb devices`). Then run:

```bash
# Build debug APK (must use JDK 21 — JDK 25 fails on androidx.camera)
cd android
JAVA_HOME=/home/lukey/.jdks/jbr-21.0.11 ANDROID_HOME=$HOME/Android/Sdk ./gradlew assembleDebug

# Install & launch on connected phone
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell monkey -p com.beanconqueror.app -c android.intent.category.LAUNCHER 1
```

### Wireless ADB (one-time pair per PC)

1. Phone: **Developer options -> Wireless debugging -> Pair device with pairing code**
2. Run: `adb pair <IP>:<PAIR_PORT> <6-DIGIT-CODE>`
3. Connect: `adb connect <IP>:<CONNECT_PORT>` (or discover via `adb mdns services`)

---

## Alternative: Open in Android Studio

Launch Android Studio via the Capacitor CLI:

```bash
CAPACITOR_ANDROID_STUDIO_PATH=/opt/android-studio/bin/studio.sh CAPACITOR_PLATFORM_OVERRIDE=android pnpm run -- cap open android
```

Or launch directly:

```bash
android-studio android &
```

---

## Step 3: Run on Your Phone via Android Studio

In the Android Studio interface:

1. Wait for the Gradle sync to finish (watch the progress bar at the bottom right).
2. Check the device dropdown in the top toolbar (next to the green **Run** button) and make sure your connected Android phone is selected.
3. Click the green **Play (Run)** button ▶️ (or press `Shift + F10`).
4. Android Studio will build the APK, install it, and launch Beanconqueror directly on your phone.
