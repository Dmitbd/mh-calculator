const { spawnSync } = require("node:child_process");

it("keeps the Expo Router query parser callable with the patched ESM decoder", () => {
  // Use the real Node loader, including the dependency resolved by Expo Router.
  const result = spawnSync(process.execPath, ["-e", `
    const { createRequire } = require("node:module");
    const routerRequire = createRequire(require.resolve("expo-router"));
    const query = routerRequire("query-string");
    const params = query.parse("heroId=bastet&mode=edit&label=%D0%93%D0%B5%D1%80%D0%BE%D0%B9+%26+1");
    process.stdout.write(JSON.stringify(params));
  `], { encoding: "utf8" });
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({
    heroId: "bastet",
    mode: "edit",
    label: "Герой & 1",
  });
});
