import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Image,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const FILTER_TABS = ["Tất cả", "Món khô", "Món nước", "Ăn vặt"];

const INITIAL_SAVED = [
  {
    id: "1",
    name: "Bánh xèo tôm nhảy",
    category: "Món khô",
    likes: "1.2k lượt yêu thích",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300",
  },
  {
    id: "2",
    name: "Bún chả cá",
    category: "Món nước",
    likes: "750 lượt thích",
    image: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?w=300",
  },
  {
    id: "3",
    name: "Bún đậu mắm tôm",
    category: "Món khô",
    likes: "1k lượt yêu thích",
    image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=300",
  },
  {
    id: "4",
    name: "Bánh tráng trộn",
    category: "Ăn vặt",
    likes: "10 Likes",
    image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=300",
  },
];

export default function FavoritesScreen() {
  const [selectedTab, setSelectedTab] = useState("Tất cả");
  const [search, setSearch] = useState("");
  const [savedList, setSavedList] = useState(INITIAL_SAVED);

  const filtered = savedList.filter((item) => {
    const matchTab = selectedTab === "Tất cả" || item.category === selectedTab;
    const matchText = item.name.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchText;
  });

  const toggleRemove = (id: string) => {
    setSavedList((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Yêu thích</Text>
          <Text style={styles.subtitle}>Những món ngon bạn muốn thử lại</Text>
        </View>
        <Ionicons name="heart" size={28} color="#198762" />
      </View>

      {/* Ô tìm kiếm đen */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color="#FFFFFF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm trong món đã lưu..."
          placeholderTextColor="#B0B0B0"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Bộ lọc chip */}
      <View style={styles.chipRow}>
        {FILTER_TABS.map((tab) => {
          const active = selectedTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setSelectedTab(tab)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {tab}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countText}>{filtered.length} món đã lưu</Text>
        <Text style={styles.sortText}>Mới lưu gần đây ⌄</Text>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image source={{ uri: item.image }} style={styles.cardImg} />
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.cardCat}>{item.category}</Text>
              <Text style={styles.cardLikes}>{item.likes}</Text>
            </View>
            <TouchableOpacity
              style={styles.heartCircle}
              onPress={() => toggleRemove(item.id)}
            >
              <Ionicons name="heart" size={20} color="#198762" />
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF", paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 14,
  },
  title: { fontSize: 26, fontWeight: "800", color: "#1A1A1A" },
  subtitle: { fontSize: 13, color: "#777", marginTop: 2 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 46,
    gap: 10,
  },
  searchInput: { flex: 1, color: "#FFFFFF", fontSize: 14 },
  chipRow: { flexDirection: "row", gap: 8, marginVertical: 14 },
  chip: {
    backgroundColor: "#E8F5F0",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  chipActive: { backgroundColor: "#198762" },
  chipText: { fontSize: 13, fontWeight: "600", color: "#444" },
  chipTextActive: { color: "#FFFFFF" },
  countRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  countText: { fontSize: 14, fontWeight: "700", color: "#1A1A1A" },
  sortText: { fontSize: 12, color: "#666" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEEEEE",
    borderRadius: 16,
    padding: 10,
    marginBottom: 12,
    backgroundColor: "#FFFFFF",
  },
  cardImg: { width: 76, height: 68, borderRadius: 12, backgroundColor: "#EEE" },
  cardInfo: { flex: 1, marginLeft: 12 },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#1A1A1A" },
  cardCat: { fontSize: 12, color: "#777", marginVertical: 3 },
  cardLikes: { fontSize: 12, fontWeight: "600", color: "#198762" },
  heartCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E8F5F0",
    justifyContent: "center",
    alignItems: "center",
  },
});
