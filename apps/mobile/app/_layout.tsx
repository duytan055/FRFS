import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { useRouter } from "expo-router";
import "react-native-reanimated";

import { useColorScheme } from "@/components/useColorScheme";
import { api, isAccountLockedError } from "../src/services/api";

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from "expo-router";

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  anchor: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const checkingSession = useRef(false);
  const offlineHandled = useRef(false);

  useEffect(() => {
    let active = true;

    const handleNetworkState = async (state: Network.NetworkState) => {
      if (!active) return;
      const offline =
        state.isConnected === false || state.isInternetReachable === false;

      if (!offline) {
        offlineHandled.current = false;
        return;
      }
      if (offlineHandled.current) return;
      offlineHandled.current = true;

      let hadSession = false;
      try {
        hadSession = Boolean(await AsyncStorage.getItem("accessToken"));
        if (hadSession) {
          await AsyncStorage.multiRemove(["accessToken", "user"]);
        }
      } catch (error) {
        console.error("Không thể xóa phiên khi mất kết nối mạng:", error);
      }

      if (hadSession) {
        router.replace("/(auth)/login");
      }
      Alert.alert(
        "Mất kết nối mạng",
        hadSession
          ? "Không có kết nối Internet. Bạn đã được đăng xuất; khi mạng hoạt động lại, hãy đăng nhập lại."
          : "Không có kết nối Internet. Vui lòng kết nối mạng để sử dụng đầy đủ ứng dụng.",
      );
    };

    const subscription = Network.addNetworkStateListener((state) => {
      void handleNetworkState(state);
    });
    void Network.getNetworkStateAsync()
      .then(handleNetworkState)
      .catch((error) => {
        console.error("Không thể kiểm tra trạng thái kết nối mạng:", error);
      });

    return () => {
      active = false;
      subscription.remove();
    };
  }, [router]);

  useEffect(() => {
    const checkSession = async () => {
      if (checkingSession.current || AppState.currentState !== "active") return;
      checkingSession.current = true;
      try {
        const token = await AsyncStorage.getItem("accessToken");
        if (!token) return;
        await api.get("/users/me");
      } catch (error) {
        if (!isAccountLockedError(error)) {
          console.error("Không thể kiểm tra trạng thái phiên đăng nhập:", error);
        }
      } finally {
        checkingSession.current = false;
      }
    };

    void checkSession();
    const interval = setInterval(() => void checkSession(), 60_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void checkSession();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", headerShown: false }}
        />
        <Stack.Screen name="search" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/register" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/otp" options={{ headerShown: false }} />
        <Stack.Screen
          name="(auth)/onboarding"
          options={{ headerShown: false }}
        />
      </Stack>
    </ThemeProvider>
  );
}
