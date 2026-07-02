import { Redirect, useLocalSearchParams } from "expo-router";
import React from "react";

export default function DosenLegacyRedirect() {
  const { slug } = useLocalSearchParams<{ slug?: string | string[] }>();
  const value = Array.isArray(slug) ? slug[0] : slug;

  if (value === "index") {
    return <Redirect href="/dosen" />;
  }

  return <Redirect href="/dosen" />;
}
