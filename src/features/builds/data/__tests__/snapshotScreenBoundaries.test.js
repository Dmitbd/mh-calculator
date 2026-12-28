const fs = require("node:fs");
const path = require("node:path");

test("snapshot-backed hero screens use the full atomic resource as their sole read", () => {
  const hook = fs.readFileSync(
    path.join(process.cwd(), "src/features/heroes/hooks/useHeroBuildSource.ts"),
    "utf8",
  );
  expect(hook).toContain("loadAndCacheRemoteHeroBuildSnapshot");
  expect(hook).not.toMatch(/fetchPublishedHeroIds|loadPublishedHeroBuildSet/);
  for (const file of ["HeroSelectScreen.tsx", "HeroBuildScreen.tsx"]) {
    const source = fs.readFileSync(path.join(process.cwd(), "src/features/heroes/screens", file), "utf8");
    expect(source).toContain("useHeroBuildSource");
    expect(source).not.toMatch(/fetchPublishedHeroIds|loadPublishedHeroBuildSet/);
  }
});
