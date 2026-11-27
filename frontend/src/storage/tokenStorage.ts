import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "careconnect.auth.token";
let webToken: string | null = null;

export const tokenStorage = {
  get: () =>
    Platform.OS === "web"
      ? Promise.resolve(webToken)
      : SecureStore.getItemAsync(TOKEN_KEY),
  set: (token: string) => {
    if (Platform.OS === "web") {
      webToken = token;
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  clear: () => {
    if (Platform.OS === "web") {
      webToken = null;
      return Promise.resolve();
    }
    return SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
