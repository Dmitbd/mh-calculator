import { readSupabaseConfig } from "../supabaseConfig";

describe("readSupabaseConfig", () => {
  it("uses the statically referenced Expo switch before configuring the client", () => {
    const original = process.env;
    process.env = {
      ...original,
      EXPO_PUBLIC_SERVER_ENABLED: "false",
      EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "publishable-key",
    };
    try {
      jest.isolateModules(() => {
        expect(require("../supabaseConfig").readSupabaseConfig()).toBeNull();
        expect(require("../supabaseClient").getSupabaseClient()).toBeNull();
      });
    } finally {
      process.env = original;
    }
  });

  it.each(["false", " OFF ", "0"])("disables all clients with %s even with credentials", (flag) => {
    expect(readSupabaseConfig({
      EXPO_PUBLIC_SERVER_ENABLED: flag,
      EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "publishable-key",
    })).toBeNull();
  });

  it("returns null when Supabase env vars are missing", () => {
    expect(readSupabaseConfig({})).toBeNull();
  });

  it("reads Expo public Supabase env vars", () => {
    expect(
      readSupabaseConfig({
        EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        EXPO_PUBLIC_SUPABASE_ANON_KEY: "publishable-key",
      }),
    ).toEqual({
      anonKey: "publishable-key",
      url: "https://example.supabase.co",
    });
  });
});
