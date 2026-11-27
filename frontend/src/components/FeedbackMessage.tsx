import { StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing, typography } from "../constants/theme";

export function FeedbackMessage({
  message,
  tone = "info",
}: {
  message?: string;
  tone?: "error" | "success" | "info";
}) {
  const palette = {
    error: { bg: colors.errorSoft, text: colors.error },
    success: { bg: colors.successSoft, text: colors.success },
    info: { bg: colors.primarySoft, text: colors.primaryDark },
  }[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: message ? palette.bg : "transparent" }]}
    >
      <Text numberOfLines={2} style={[styles.text, { color: palette.text }]}>
        {message || " "}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radii.input,
    justifyContent: "center",
    marginBottom: spacing.md,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  text: {
    fontSize: typography.caption,
    fontWeight: "500",
    lineHeight: 17,
  },
});
