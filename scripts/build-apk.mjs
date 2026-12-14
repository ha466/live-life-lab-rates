import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const androidDir = path.join(root, "android");
const distDir = path.join(root, "dist");

function run(cmd, args, cwd = root) {
  const res = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (res.status !== 0) process.exit(res.status || 1);
}

function hasCommand(cmd) {
  try {
    const check = process.platform === "win32" ? "where" : "which";
    execFileSync(check, [cmd], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

console.log("1/3 Preparing web bundle...");
run("node", ["scripts/prepare-web.mjs"]);

console.log("2/3 Syncing Capacitor Android project...");
run("npx", ["cap", "sync", "android"]);

const hasJava = Boolean(process.env.JAVA_HOME) || hasCommand("java");
const hasAndroidSdk = Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT);

if (hasJava && hasAndroidSdk) {
  console.log("3/3 Building Android debug APK with Gradle...");
  const gradlew = process.platform === "win32" ? "gradlew.bat" : "./gradlew";
  run(gradlew, ["assembleDebug"], androidDir);
  const apkSrc = path.join(androidDir, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
  if (!existsSync(apkSrc)) {
    console.error("Gradle finished, but APK was not found at:", apkSrc);
    process.exit(1);
  }
  mkdirSync(distDir, { recursive: true });
  const apkOut = path.join(distDir, "live-life-lab-debug.apk");
  copyFileSync(apkSrc, apkOut);
  console.log("Built APK:", apkOut);
} else {
  console.log("\nLocal Java JDK / Android SDK not detected.");
  console.log("Capacitor sync succeeded! You can build the APK in two ways:");
  console.log("  1) Cloud build (recommended): push to GitHub or run `gh workflow run build-apk.yml`");
  console.log("     then download the artifact via `gh run download`.");
  console.log("  2) Local build: install JDK 21 + Android SDK, set JAVA_HOME & ANDROID_HOME,");
  console.log("     and run `npm run build:apk` again.");
}
