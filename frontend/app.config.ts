import type { ExpoConfig } from "expo/config";

const isDevelopment =
  process.env.CARECONNECT_ALLOW_CLEARTEXT !== "false" &&
  process.env.EAS_BUILD_PROFILE !== "production" &&
  process.env.NODE_ENV !== "production";

const androidConfig = {
  package: "com.careconnect.mobile",
  softwareKeyboardLayoutMode: "resize" as const,
  usesCleartextTraffic: isDevelopment,
  adaptiveIcon: {
    backgroundColor: "#E8F4F2",
    foregroundImage: "./assets/android-icon-foreground.png",
    backgroundImage: "./assets/android-icon-background.png",
    monochromeImage: "./assets/android-icon-monochrome.png",
  },
};

const config: ExpoConfig = {
  name: "CareConnect",
  slug: "careconnect",
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "light",
  assetBundlePatterns: ["**/*"],
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.careconnect.mobile",
  },
  android: androidConfig,
  plugins: [
    "expo-secure-store",
    [
      "expo-image-picker",
      {
        photosPermission: "CareConnect uses your photos for your doctor profile.",
        cameraPermission: "CareConnect uses your camera for your doctor profile.",
      },
    ],
    ["./plugins/with-careconnect-network", { allowCleartext: isDevelopment }],
  ],
};

export default config;
