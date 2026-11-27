import type { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";
import { colors, radii, spacing, typography } from "../constants/theme";
import { FormLabel } from "./FormLabel";

export interface FormTextInputProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  error?: string;
  placeholder: string;
  testID: string;
  autoCapitalize?: TextInputProps["autoCapitalize"];
  autoComplete?: TextInputProps["autoComplete"];
  textContentType?: TextInputProps["textContentType"];
  keyboardType?: KeyboardTypeOptions;
  returnKeyType?: TextInputProps["returnKeyType"];
  secureTextEntry?: boolean;
  onSubmitEditing?: TextInputProps["onSubmitEditing"];
  rightAccessory?: ReactNode;
}

export function FormTextInput({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  testID,
  autoCapitalize = "none",
  autoComplete,
  textContentType,
  keyboardType = "default",
  returnKeyType = "next",
  secureTextEntry,
  onSubmitEditing,
  rightAccessory,
}: FormTextInputProps) {
  return (
    <View style={styles.group}>
      <FormLabel>{label}</FormLabel>
      <View style={[styles.shell, error ? styles.invalid : null]}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          autoCorrect={false}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmitEditing}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          returnKeyType={returnKeyType}
          secureTextEntry={secureTextEntry}
          selectionColor={colors.primary}
          style={styles.input}
          testID={testID}
          textContentType={textContentType}
          value={value}
        />
        {rightAccessory}
      </View>
      <Text
        accessibilityLiveRegion="polite"
        numberOfLines={2}
        style={styles.error}
      >
        {error || " "}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.sm },
  shell: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 54,
    paddingHorizontal: spacing.lg,
  },
  invalid: { borderColor: colors.error },
  input: {
    color: colors.ink,
    flex: 1,
    fontSize: typography.body,
    minHeight: 52,
    paddingVertical: spacing.md,
  },
  error: {
    color: colors.error,
    fontSize: 11,
    height: 32,
    lineHeight: 16,
    marginTop: 2,
  },
});
