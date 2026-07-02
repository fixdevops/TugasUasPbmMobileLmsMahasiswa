import { useAuth } from "@/context/auth-context";
import { getAppVariant } from "@/constants/app-variant";
import { useRouter, Stack } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function AdminLayout() {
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
        if (appVariant !== "all" && appVariant !== "admin") {
          router.replace("/login");
          return;
        }
        if (!session) {
          router.replace("/login/admin");
        } else if (session.role === "student") {
          router.replace("/mahasiswa");
        } else if (session.role === "lecturer") {
          router.replace("/dosen");
        }
      }, 0);
      return () => clearTimeout(timeoutId);
    }
  }, [appVariant, isHydrated, router, session]);

  if (!isHydrated || !session || session.role !== "admin") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="mahasiswa" />
      <Stack.Screen name="dosen" />
      <Stack.Screen name="materials" />
      <Stack.Screen name="tugas" />
      <Stack.Screen name="absensi" />
      <Stack.Screen name="izin" />
      <Stack.Screen name="reports" />
      <Stack.Screen name="maintenance" />
      <Stack.Screen name="backup" />
      <Stack.Screen name="config" />
    </Stack>
  );
}
