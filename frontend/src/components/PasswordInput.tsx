import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, spacing } from "../constants/theme";
import { FormTextInput, type FormTextInputProps } from "./FormTextInput";

type Props = Omit<
  FormTextInputProps,
  "rightAccessory" | "secureTextEntry" | "autoCapitalize" | "autoComplete"
>;

export function PasswordInput(props: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <FormTextInput
      {...props}
      autoCapitalize="none"
      autoComplete="password"
      rightAccessory={
        <Pressable
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => setVisible((value) => !value)}
          style={styles.toggle}
          testID={`${props.testID}-visibility-toggle`}
        >
          <Ionicons
            color={colors.primaryDark}
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={20}
          />
        </Pressable>
      }
      secureTextEntry={!visible}
    />
  );
}

const styles = StyleSheet.create({
  toggle: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
    minHeight: 40,
    minWidth: 42,
  },
});
