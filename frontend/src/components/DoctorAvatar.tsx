import { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../constants/theme";

export function DoctorAvatar({
  size = 44,
  photoUri,
  testID,
}: {
  size?: number;
  photoUri?: string | null;
  testID?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [photoUri]);

  return (
    <View
      style={[
        styles.avatar,
        { height: size, width: size, borderRadius: size / 2 },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        imageFailed
          ? "Doctor avatar. Profile photo could not be loaded."
          : "Doctor avatar"
      }
      testID={testID}
    >
      {photoUri && !imageFailed ? (
        <Image
          accessibilityLabel="Doctor profile photo"
          onError={() => setImageFailed(true)}
          resizeMode="cover"
          source={{ uri: photoUri }}
          style={{ height: size, width: size, borderRadius: size / 2 }}
          testID={testID ? `${testID}-image` : undefined}
        />
      ) : (
        <Ionicons
          color={colors.primaryDark}
          name="person-outline"
          size={Math.round(size * 0.48)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    overflow: "hidden",
  },
});
