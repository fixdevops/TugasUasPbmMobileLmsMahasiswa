import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type ThemePreference = "system" | "light" | "dark";
type LanguagePreference = "id" | "en";

type AppPreferencesContextValue = {
  isHydrated: boolean;
  themePreference: ThemePreference;
  language: LanguagePreference;
  notificationsEnabled: boolean;
  setThemePreference: (value: ThemePreference) => Promise<void>;
  setLanguage: (value: LanguagePreference) => Promise<void>;
  setNotificationsEnabled: (value: boolean) => Promise<void>;
};

const STORAGE_KEYS = {
  theme: "@apppzaki/preferences/theme",
  language: "@apppzaki/preferences/language",
  notifications: "@apppzaki/preferences/notifications",
} as const;

const AppPreferencesContext = createContext<AppPreferencesContextValue | undefined>(
  undefined,
);

export function AppPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>("system");
  const [language, setLanguageState] = useState<LanguagePreference>("id");
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const [storedTheme, storedLanguage, storedNotifications] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_KEYS.theme),
            AsyncStorage.getItem(STORAGE_KEYS.language),
            AsyncStorage.getItem(STORAGE_KEYS.notifications),
          ]);

        if (
          storedTheme === "system" ||
          storedTheme === "light" ||
          storedTheme === "dark"
        ) {
          setThemePreferenceState(storedTheme);
        }
        if (storedLanguage === "id" || storedLanguage === "en") {
          setLanguageState(storedLanguage);
        }
        if (storedNotifications === "true" || storedNotifications === "false") {
          setNotificationsEnabledState(storedNotifications === "true");
        }
      } finally {
        setIsHydrated(true);
      }
    };

    void loadPreferences();
  }, []);

  const setThemePreference = useCallback(async (value: ThemePreference) => {
    setThemePreferenceState(value);
    await AsyncStorage.setItem(STORAGE_KEYS.theme, value);
  }, []);

  const setLanguage = useCallback(async (value: LanguagePreference) => {
    setLanguageState(value);
    await AsyncStorage.setItem(STORAGE_KEYS.language, value);
  }, []);

  const setNotificationsEnabled = useCallback(async (value: boolean) => {
    setNotificationsEnabledState(value);
    await AsyncStorage.setItem(STORAGE_KEYS.notifications, String(value));
  }, []);

  const value = useMemo(
    () => ({
      isHydrated,
      themePreference,
      language,
      notificationsEnabled,
      setThemePreference,
      setLanguage,
      setNotificationsEnabled,
    }),
    [
      isHydrated,
      language,
      notificationsEnabled,
      setLanguage,
      setNotificationsEnabled,
      setThemePreference,
      themePreference,
    ],
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext);
  if (!context) {
    throw new Error(
      "useAppPreferences must be used within AppPreferencesProvider",
    );
  }
  return context;
}
