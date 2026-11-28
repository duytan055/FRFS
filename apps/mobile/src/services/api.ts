import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const LAN_API_URL = "http://IP_LAN/api/v1";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL || LAN_API_URL;

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 10000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
