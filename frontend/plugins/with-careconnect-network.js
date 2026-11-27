const { withAndroidManifest } = require("expo/config-plugins");

module.exports = function withCareConnectNetwork(config, { allowCleartext }) {
  return withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) {
      throw new Error("Android manifest is missing its application entry.");
    }

    if (allowCleartext) {
      application.$["android:usesCleartextTraffic"] = "true";
    } else {
      delete application.$["android:usesCleartextTraffic"];
    }
    return modConfig;
  });
};
