import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";

export default function MaterialLegacyRedirect() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const value = Array.isArray(id) ? id[0] : id;

  return (
    <Redirect
      href={{
        pathname: "/mahasiswa/materials/[id]",
        params: { id: value ?? "" },
      }}
    />
  );
}
