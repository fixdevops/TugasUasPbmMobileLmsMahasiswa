import { useAuth } from "@/context/auth-context";
import { getAppVariant } from "@/constants/app-variant";
import { useRouter, Stack } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function MahasiswaLayout() {
  const { isHydrated, session } = useAuth();
  const appVariant = getAppVariant();
  const router = useRouter();

  if (!isHydrated) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  useEffect(() => {
    if (isHydrated) {
      const timeoutId = setTimeout(() => {
        if (appVariant !== "all" && appVariant !== "mahasiswa") {
          router.replace("/login");
          return;
        }
        if (!session) {
          router.replace("/login/mahasiswa");
        } else if (session.role === "admin") {
          router.replace("/admin");
        } else if (session.role === "lecturer") {
          router.replace("/dosen");
        }
      }, 0);
      return () => clearTimeout(timeoutId);
    }
  }, [appVariant, isHydrated, router, session]);

  if (!isHydrated || !session || session.role !== "student") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="materials/[id]"
        options={{ title: "Detail Materi" }}
      />
      <Stack.Screen
        name="tugas/kirim"
        options={{ title: "Kirim Tugas" }}
      />
      <Stack.Screen
        name="profile/edit"
        options={{ title: "Edit Foto Profil" }}
      />
      <Stack.Screen
        name="privacy-policy"
        options={{ title: "Kebijakan Privasi" }}
      />
      <Stack.Screen
        name="settings"
        options={{ title: "Pengaturan" }}
      />
    </Stack>
  );
}
