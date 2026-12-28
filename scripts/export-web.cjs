const { spawnSync } = require("node:child_process");
const { rmSync } = require("node:fs");
const path = require("node:path");

// Keep Expo environment selection identical on Windows and POSIX shells.
function exportWeb(mode) {
  if (!["web", "clean", "e2e"].includes(mode)) {
    throw new Error("Expected web, clean or e2e.");
  }
  const root = path.resolve(__dirname, "..");
  const e2e = mode === "e2e";
  const output = e2e ? "dist-e2e" : "dist";
  if (mode !== "web") {
    rmSync(path.join(root, output), { recursive: true, force: true });
  }
  const env = { ...process.env, EXPO_NO_DOTENV: "1" };
  if (e2e) {
    Object.assign(env, {
      EXPO_PUBLIC_SERVER_ENABLED: "true",
      EXPO_PUBLIC_SUPABASE_URL: "https://e2e.invalid",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "e2e-public-anon-key",
    });
  }
  const result = spawnSync(process.execPath, [
    require.resolve("expo/bin/cli"),
    "export", "--platform", "web", "--clear", "--output-dir", output,
  ], { cwd: root, env, stdio: "inherit" });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (require.main === module) {
  process.exitCode = exportWeb(process.argv[2]);
}

module.exports = { exportWeb };
