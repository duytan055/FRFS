import React from "react";
import {
  View,
  TouchableOpacity,
  StyleSheet,
  DeviceEventEmitter,
} from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export const HOME_TAB_RELOAD_EVENT = "HOME_TAB_RELOAD_EVENT";

function CustomFRFSTabBar({ state }: any) {
  const router = useRouter();

  const navItems = [
    {
      routeName: "index",
      path: "/(tabs)",
      iconActive: "home",
      iconInactive: "home-outline",
    },
    {
      routeName: "two",
      path: "/(tabs)/two",
      iconActive: "heart",
      iconInactive: "heart-outline",
    },
    {
      routeName: "notifications",
      path: "/(tabs)/notifications",
      iconActive: "notifications",
      iconInactive: "notifications-outline",
    },
    {
      routeName: "profile",
      path: "/(tabs)/profile",
      iconActive: "person",
      iconInactive: "person-outline",
    },
  ] as const;

  const renderTabButton = (item: (typeof navItems)[number]) => {
    const activeRouteName = state?.routes?.[state?.index]?.name;
    const isFocused = activeRouteName === item.routeName;

    const onPress = () => {
      if (item.routeName === "index") {
        DeviceEventEmitter.emit(HOME_TAB_RELOAD_EVENT);
      }
      router.navigate(item.path as any);
    };

    return (
      <TouchableOpacity
        key={item.routeName}
        onPress={onPress}
        activeOpacity={0.8}
        style={[styles.tabItem, isFocused && styles.tabItemActive]}
      >
        <Ionicons
          name={isFocused ? item.iconActive : item.iconInactive}
          size={24}
          color={isFocused ? "#198762" : "#9E9E9E"}
        />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.pillBar}>
        <View style={styles.sideGroup}>
          {renderTabButton(navItems[0])}
          {renderTabButton(navItems[1])}
        </View>

        <View style={{ width: 68 }} />

        <View style={styles.sideGroup}>
          {renderTabButton(navItems[2])}
          {renderTabButton(navItems[3])}
        </View>
      </View>

      <TouchableOpacity
        style={styles.centerPlusButton}
        activeOpacity={0.85}
        onPress={() => router.push("/modal")}
      >
        <Ionicons name="add" size={36} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomFRFSTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="two" />
      <Tabs.Screen name="notifications" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  pillBar: {
    width: "100%",
    height: 64,
    backgroundColor: "#1E1E1E",
    borderRadius: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  sideGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  tabItem: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  tabItemActive: {
    backgroundColor: "#FFFFFF",
  },
  centerPlusButton: {
    position: "absolute",
    top: -18,
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#198762",
    borderWidth: 5,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 12,
  },
});
