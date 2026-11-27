import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "../constants/theme";

export function LoadingIndicator({
  label = "Loading your secure session...",
}: {
  label?: string;
}) {
  return (
    <View style={styles.container} testID="loading-indicator">
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  label: { color: colors.inkSoft, fontSize: typography.body, marginTop: spacing.lg },
});
