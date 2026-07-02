import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export default function ModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string | string[];
    message?: string | string[];
    cta?: string | string[];
    url?: string | string[];
  }>();

  const getParam = (value?: string | string[]) =>
    Array.isArray(value) ? value[0] : value;

  const title = getParam(params.title) ?? "Info";
  const message = getParam(params.message) ?? "Tidak ada detail tambahan.";
  const cta = getParam(params.cta) ?? "Buka";
  const url = getParam(params.url);

  const handleOpenUrl = async () => {
    if (!url) return;
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert("Gagal", "Link tidak valid atau tidak didukung.");
      return;
    }
    await Linking.openURL(url);
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <ThemedText type="title">{title}</ThemedText>
          <ThemedText style={styles.message}>{message}</ThemedText>

          {url ? (
            <TouchableOpacity style={styles.link} onPress={handleOpenUrl}>
              <ThemedText type="link">{cta}</ThemedText>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity style={styles.link} onPress={() => router.back()}>
            <ThemedText type="link">Tutup</ThemedText>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
  },
  message: {
    marginTop: 10,
    textAlign: "center",
    maxWidth: 320,
    lineHeight: 22,
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
});
