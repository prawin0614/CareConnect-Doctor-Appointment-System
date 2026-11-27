import { StyleSheet, Text } from "react-native";
import { colors, spacing, typography } from "../constants/theme";

export function FormLabel({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  label: {
    color: colors.ink,
    fontSize: typography.label,
    fontWeight: "600",
    marginBottom: spacing.sm,
  },
});
