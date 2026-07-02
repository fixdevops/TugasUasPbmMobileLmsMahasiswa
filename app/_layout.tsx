import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { ErrorBoundary, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import "react-native-reanimated";

import {
  AppPreferencesProvider,
  useAppPreferences,
} from "@/context/app-preferences-context";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { ProfileImageProvider } from "@/context/profile-image-context";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { resetAcademicNotifications } from "@/lib/notifications";

function AppRuntime() {
  const systemScheme = useColorScheme();
  const { themePreference, notificationsEnabled } = useAppPreferences();
  const { session, tasks, attendanceSessions } = useAuth();

  const activeTheme =
    themePreference === "system" ? systemScheme : themePreference;

  useEffect(() => {
    if (!notificationsEnabled || !session || session.role !== "student") {
      return;
    }

    const studentTasks = tasks.filter((item) => item.isActive);
    const studentAttendanceSessions = attendanceSessions.filter(
      (item) =>
        item.status === "active" &&
        item.className.trim().toUpperCase() ===
          session.className?.trim().toUpperCase(),
    );

    void resetAcademicNotifications({
      tasks: studentTasks.map((item) => ({ title: item.title, dueAt: item.dueAt })),
      attendanceSessions: studentAttendanceSessions.map((item) => ({
        courseName: item.courseName,
        className: item.className,
        startsAt: item.startsAt,
      })),
    });
  }, [attendanceSessions, notificationsEnabled, session, tasks]);

  return (
    <ThemeProvider value={activeTheme === "dark" ? DarkTheme : DefaultTheme}>
      <View style={styles.container}>
        <Stack>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="admin" options={{ headerShown: false }} />
          <Stack.Screen name="dosen" options={{ headerShown: false }} />
          <Stack.Screen name="mahasiswa" options={{ headerShown: false }} />
          <Stack.Screen
            name="modal"
            options={{ presentation: "modal", title: "Modal" }}
          />
        </Stack>
        <StatusBar style={activeTheme === "dark" ? "light" : "dark"} />
      </View>
    </ThemeProvider>
  );
}

// 🔥 FIXED POLYFILL - NO TYPE ERRORS
export default function RootLayout() {
  useEffect(() => {
    // Polyfill untuk expo-router history error (WEB ONLY)
    if (Platform.OS === 'web') {
      const setupHistoryPolyfill = () => {
        if (typeof window !== 'undefined' && (window as any).history) {
          const history = (window as any).history;
          
          // ✅ FIX 1: Type-safe pushState
          const originalPushState = history.pushState;
          history.pushState = function (
            data: any, 
            unused: string, 
            url?: string | URL | null
          ) {
            try {
              return originalPushState.call(this, data, unused, url);
            } catch (error) {
              console.warn('History pushState failed:', error);
            }
          };

          // ✅ FIX 2: Type-safe replaceState  
          const originalReplaceState = history.replaceState;
          history.replaceState = function (
            data: any, 
            unused: string, 
            url?: string | URL | null
          ) {
            try {
              return originalReplaceState.call(this, data, unused, url);
            } catch (error) {
              console.warn('History replaceState failed:', error);
            }
          };
        }
      };

      setupHistoryPolyfill();
      
      // Cleanup
      return () => {
        if (typeof window !== 'undefined' && (window as any).history) {
          // Restore original methods
          (window as any).history.pushState = History.prototype.pushState;
          (window as any).history.replaceState = History.prototype.replaceState;
        }
      };
    }
  }, []);

  return (
    <AuthProvider>
      <AppPreferencesProvider>
        <ProfileImageProvider>
          <AppRuntime />
        </ProfileImageProvider>
      </AppPreferencesProvider>
    </AuthProvider>
  );
}

export { ErrorBoundary };

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});