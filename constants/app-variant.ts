import Constants from "expo-constants";

export type AppVariant = "all" | "admin" | "dosen" | "mahasiswa";

function normalizeVariant(value: unknown): AppVariant {
  if (value === "admin" || value === "dosen" || value === "mahasiswa" || value === "all") {
    return value;
  }
  return "all";
}

export function getAppVariant(): AppVariant {
  const fromExtra = (Constants.expoConfig?.extra as any)?.appVariant;
  const fromPublicEnv = (process.env as any)?.EXPO_PUBLIC_APP_VARIANT;
  return normalizeVariant(fromExtra ?? fromPublicEnv);
}

