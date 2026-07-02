import type { ExpoConfig, ConfigContext } from "expo/config";

type AppVariant = "all" | "admin" | "dosen" | "mahasiswa";

function normalizeVariant(value: unknown): AppVariant {
  if (value === "admin" || value === "dosen" || value === "mahasiswa" || value === "all") {
    return value;
  }
  return "all";
}

function variantLabel(variant: AppVariant) {
  if (variant === "admin") return "Admin";
  if (variant === "dosen") return "Dosen";
  if (variant === "mahasiswa") return "Mahasiswa";
  return "Kampus";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = normalizeVariant(process.env.APP_VARIANT ?? process.env.EXPO_PUBLIC_APP_VARIANT);

  const baseName = config.name ?? "Aplikasi Kampus";
  const baseSlug = config.slug ?? "LMS-Mahasiswa";
  const baseAndroidPackage = config.android?.package ?? "com.anonymous.apppzaki";

  const nextName = variant === "all" ? baseName : `${baseName} (${variantLabel(variant)})`;
  const nextAndroidPackage =
    variant === "all" ? baseAndroidPackage : `${baseAndroidPackage}.${variant}`;

  return {
    ...config,
    name: nextName,
    slug: baseSlug,
    android: {
      ...config.android,
      package: nextAndroidPackage,
    },
    extra: {
      ...(config.extra ?? {}),
      appVariant: variant,
    },
  };
};
