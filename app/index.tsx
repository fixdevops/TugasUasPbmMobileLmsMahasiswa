import { useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, View } from "react-native";

import { getAppVariant } from "@/constants/app-variant";
import { useAuth } from "@/context/auth-context";

export default function AppIndex() {
  const { isHydrated, isSyncingData, session } = useAuth();
  const router = useRouter();
  const appVariant = getAppVariant();

  React.useEffect(() => {
    if (isHydrated && !isSyncingData) {
      const timeoutId = setTimeout(() => {
        if (!session) {
          if (appVariant === "admin") router.replace("/login/admin");
          else if (appVariant === "dosen") router.replace("/login/dosen");
          else if (appVariant === "mahasiswa") router.replace("/login/mahasiswa");
          else router.replace("/login");
        } else if (session.role === "admin") {
          if (appVariant === "admin" || appVariant === "all") router.replace("/admin");
          else router.replace("/login");
        } else if (session.role === "lecturer") {
          if (appVariant === "dosen" || appVariant === "all") router.replace("/dosen");
          else router.replace("/login");
        } else {
          if (appVariant === "mahasiswa" || appVariant === "all") router.replace("/mahasiswa");
          else router.replace("/login");
        }
      }, 0);
      return () => clearTimeout(timeoutId);
    }
  }, [isHydrated, isSyncingData, session]);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator />
    </View>
  );
}
