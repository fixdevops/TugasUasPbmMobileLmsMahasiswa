import { type Href, useRouter } from "expo-router";
import { Platform } from "react-native";

function hrefToString(href: Href): string | null {
  if (typeof href === "string") {
    return href;
  }

  if ("pathname" in href && typeof href.pathname === "string") {
    return href.pathname;
  }

  return null;
}

export function useSafeRouter() {
  const router = useRouter();

  const safePush = (href: Href) => {
    if (Platform.OS === "web") {
      try {
        router.push(href);
        return;
      } catch (error) {
        console.warn("Safe push failed:", error);

        const fallbackHref = hrefToString(href);
        if (fallbackHref && typeof window !== "undefined") {
          window.location.href = fallbackHref;
          return;
        }
      }
    }

    router.push(href);
  };

  const safeReplace = (href: Href) => {
    if (Platform.OS === "web") {
      try {
        router.replace(href);
        return;
      } catch (error) {
        console.warn("Safe replace failed:", error);

        const fallbackHref = hrefToString(href);
        if (fallbackHref && typeof window !== "undefined") {
          window.location.replace(fallbackHref);
          return;
        }
      }
    }

    router.replace(href);
  };

  return {
    ...router,
    push: safePush,
    replace: safeReplace,
  };
}
