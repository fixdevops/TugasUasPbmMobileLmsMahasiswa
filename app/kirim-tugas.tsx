import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";

export default function KirimTugasLegacyRedirect() {
  const params = useLocalSearchParams();

  return (
    <Redirect
      href={{
        pathname: "/mahasiswa/tugas/kirim",
        params,
      }}
    />
  );
}
