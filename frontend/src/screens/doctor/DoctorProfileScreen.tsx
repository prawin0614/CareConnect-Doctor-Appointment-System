import { useEffect, useState } from "react";
import * as ImagePicker from "expo-image-picker";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { FormLabel } from "../../components/FormLabel";
import { FormTextInput } from "../../components/FormTextInput";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing, typography } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  createDoctorProfile,
  getDoctorProfile,
  listActiveClinics,
  listActiveSpecialties,
  updateDoctorProfile,
} from "../../services/doctorService";
import {
  uploadDoctorPhoto,
} from "../../services/doctorPhotoService";
import type {
  ConsultationType,
  DoctorOption,
  DoctorProfile,
  DoctorProfileInput,
} from "../../types/doctor";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "DoctorProfile">;

interface FormValues {
  specialtyIds: string[];
  qualifications: string;
  registrationNumber: string;
  experience: string;
  consultationFee: string;
  clinicIds: string[];
  languagesSpoken: string;
  consultationTypes: ConsultationType[];
  bio: string;
}

const initialValues: FormValues = {
  specialtyIds: [],
  qualifications: "",
  registrationNumber: "",
  experience: "",
  consultationFee: "",
  clinicIds: [],
  languagesSpoken: "",
  consultationTypes: [],
  bio: "",
};

const consultationOptions: {
  value: ConsultationType;
  label: string;
}[] = [
  { value: "in-person", label: "In person" },
  { value: "telemedicine", label: "Telemedicine" },
];

function formValuesFromProfile(profile: DoctorProfile): FormValues {
  return {
    specialtyIds: profile.specialtyIds,
    qualifications: profile.qualifications,
    registrationNumber: profile.registrationNumber,
    experience: String(profile.experience),
    consultationFee: String(profile.consultationFee),
    clinicIds: profile.clinicIds,
    languagesSpoken: profile.languagesSpoken.join(", "),
    consultationTypes: profile.consultationTypes,
    bio: profile.bio ?? "",
  };
}

function mergeOptions(
  activeOptions: DoctorOption[],
  existingOptions: DoctorOption[] | undefined,
): DoctorOption[] {
  const result = [...activeOptions];
  for (const option of existingOptions ?? []) {
    if (!result.some((activeOption) => activeOption.id === option.id)) {
      result.push(option);
    }
  }
  return result;
}

function arraysEqual<T>(first: T[], second: T[]): boolean {
  return first.length === second.length &&
    first.every((value, index) => value === second[index]);
}

function ChoiceList({
  label,
  options,
  selectedIds,
  onToggle,
  emptyMessage,
  testID,
}: {
  label: string;
  options: DoctorOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  emptyMessage: string;
  testID: string;
}) {
  return (
    <View style={styles.choiceGroup}>
      <FormLabel>{label}</FormLabel>
      {options.length ? (
        <View style={styles.choiceList}>
          {options.map((option) => {
            const selected = selectedIds.includes(option.id);
            const unavailable = option.active === false && !selected;
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected, disabled: unavailable }}
                disabled={unavailable}
                key={option.id}
                onPress={() => onToggle(option.id)}
                style={[
                  styles.choice,
                  selected && styles.choiceSelected,
                  unavailable && styles.choiceDisabled,
                ]}
                testID={`${testID}-${option.id}`}
              >
                {selected ? (
                  <Ionicons
                    color={colors.primaryDark}
                    name="checkmark-circle"
                    size={17}
                  />
                ) : null}
                <Text
                  style={[
                    styles.choiceText,
                    selected && styles.choiceTextSelected,
                  ]}
                >
                  {option.name}
                </Text>
                {option.active === false ? (
                  <Text style={styles.inactiveOption}>Inactive</Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyOptions}>{emptyMessage}</Text>
      )}
    </View>
  );
}

export function DoctorProfileScreen({ navigation }: Props) {
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [specialties, setSpecialties] = useState<DoctorOption[]>([]);
  const [clinics, setClinics] = useState<DoctorOption[]>([]);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [photoPreviewAsset, setPhotoPreviewAsset] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const photoPreviewUri = photoPreviewAsset?.uri ?? null;
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<"error" | "success">("error");

  const loadProfile = async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const [currentProfile, activeSpecialties, activeClinics] =
        await Promise.all([
          getDoctorProfile(),
          listActiveSpecialties(),
          listActiveClinics(),
        ]);
      setProfile(currentProfile);
      setSpecialties(activeSpecialties);
      setClinics(activeClinics);
      setValues(
        currentProfile ? formValuesFromProfile(currentProfile) : initialValues,
      );
    } catch (error) {
      setLoadError(
        getApiErrorMessage(error, "Unable to load your doctor profile."),
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const specialtyOptions = mergeOptions(specialties, profile?.specialties);
  const clinicOptions = mergeOptions(clinics, profile?.clinics);

  const change = <Field extends keyof FormValues>(
    field: Field,
    value: FormValues[Field],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFeedback("");
  };

  const toggleId = (field: "specialtyIds" | "clinicIds", id: string) => {
    const selectedIds = values[field];
    if (selectedIds.includes(id) && selectedIds.length === 1) {
      setFeedback("Select at least one option.");
      setFeedbackTone("error");
      return;
    }
    change(
      field,
      selectedIds.includes(id)
        ? selectedIds.filter((selectedId) => selectedId !== id)
        : [...selectedIds, id],
    );
  };

  const toggleConsultationType = (type: ConsultationType) => {
    const selected = values.consultationTypes;
    if (selected.includes(type) && selected.length === 1) {
      setFeedback("Select at least one consultation type.");
      setFeedbackTone("error");
      return;
    }
    change(
      "consultationTypes",
      selected.includes(type)
        ? selected.filter((selectedType) => selectedType !== type)
        : [...selected, type],
    );
  };

  const choosePhoto = async (source: "camera" | "gallery") => {
    try {
      const permission =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFeedback(
          source === "camera"
            ? "Allow camera access to take a profile photo."
            : "Allow photo library access to choose a profile photo.",
        );
        setFeedbackTone("error");
        return;
      }

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.85,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.85,
            });
      if (!result.canceled && result.assets[0]) {
        setPhotoPreviewAsset(result.assets[0]);
        setFeedback("");
      }
    } catch (error) {
      setFeedback(getApiErrorMessage(error, "Unable to open the photo picker."));
      setFeedbackTone("error");
    }
  };

  const savePhoto = async () => {
    if (!profile || !photoPreviewAsset) return;
    setIsSavingPhoto(true);
    setFeedback("");
    try {
      const uploadedUrl = await uploadDoctorPhoto(photoPreviewAsset);
      setProfile((currentProfile) =>
        currentProfile ? { ...currentProfile, photoUrl: uploadedUrl } : null,
      );
      setPhotoPreviewAsset(null);
      setFeedback("Profile photo saved successfully.");
      setFeedbackTone("success");
    } catch (error) {
      setFeedback(
        getApiErrorMessage(error, "Unable to save your profile photo."),
      );
      setFeedbackTone("error");
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const saveProfile = async () => {
    const qualifications = values.qualifications.trim();
    const registrationNumber = values.registrationNumber.trim();
    const experience = Number(values.experience);
    const consultationFee = Number(values.consultationFee);
    const languagesSpoken = values.languagesSpoken
      .split(",")
      .map((language) => language.trim())
      .filter(Boolean);
    const normalizedLanguages = languagesSpoken.map((language) =>
      language.toLowerCase(),
    );
    const bio = values.bio.trim();
    const activeSpecialtyIds = values.specialtyIds.filter((id) =>
      specialties.some((option) => option.id === id),
    );
    const activeClinicIds = values.clinicIds.filter((id) =>
      clinics.some((option) => option.id === id),
    );
    const specialtiesChanged =
      !profile || !arraysEqual(values.specialtyIds, profile.specialtyIds);
    const clinicsChanged =
      !profile || !arraysEqual(values.clinicIds, profile.clinicIds);
    const languagesChanged =
      !profile || !arraysEqual(languagesSpoken, profile.languagesSpoken);
    const consultationTypesChanged =
      !profile ||
      !arraysEqual(values.consultationTypes, profile.consultationTypes);
    const bioChanged = !profile || bio !== (profile.bio ?? "");

    let validationMessage = "";
    if (specialtiesChanged && !activeSpecialtyIds.length) {
      validationMessage = "Choose at least one active specialty.";
    } else if (qualifications.length < 2 || qualifications.length > 200) {
      validationMessage = "Qualifications must be between 2 and 200 characters.";
    } else if (
      registrationNumber.length < 3 ||
      registrationNumber.length > 100
    ) {
      validationMessage =
        "Registration number must be between 3 and 100 characters.";
    } else if (
      !values.experience.trim() ||
      !Number.isFinite(experience) ||
      experience < 0 ||
      experience > 100
    ) {
      validationMessage = "Experience must be a number from 0 to 100.";
    } else if (
      !values.consultationFee.trim() ||
      !Number.isFinite(consultationFee) ||
      consultationFee < 0 ||
      consultationFee > 1000000
    ) {
      validationMessage = "Consultation fee must be a number from 0 to 1000000.";
    } else if (clinicsChanged && !activeClinicIds.length) {
      validationMessage = "Choose at least one active clinic.";
    } else if (
      languagesChanged &&
      (!languagesSpoken.length ||
        languagesSpoken.length > 10 ||
        languagesSpoken.some((language) => language.length > 50) ||
        new Set(normalizedLanguages).size !== normalizedLanguages.length)
    ) {
      validationMessage =
        "Enter 1 to 10 unique languages, each no longer than 50 characters.";
    } else if (consultationTypesChanged && !values.consultationTypes.length) {
      validationMessage = "Choose at least one consultation type.";
    } else if (bioChanged && bio.length > 2000) {
      validationMessage = "Bio must not exceed 2000 characters.";
    }

    if (validationMessage) {
      setFeedback(validationMessage);
      setFeedbackTone("error");
      return;
    }

    const submitted: DoctorProfileInput = {
      specialtyIds: values.specialtyIds,
      qualifications,
      registrationNumber,
      experience,
      consultationFee,
      clinicIds: values.clinicIds,
      languagesSpoken,
      consultationTypes: values.consultationTypes,
      ...(bio ? { bio } : {}),
    };

    setIsSaving(true);
    setFeedback("");
    try {
      if (!profile) {
        const createdProfile = await createDoctorProfile(submitted);
        setProfile(createdProfile);
        setValues(formValuesFromProfile(createdProfile));
        setFeedback(
          `Profile submitted. Verification status: ${createdProfile.verificationStatus}.`,
        );
        setFeedbackTone("success");
      } else {
        const changes: Partial<DoctorProfileInput> = {};
        if (!arraysEqual(values.specialtyIds, profile.specialtyIds)) {
          changes.specialtyIds = activeSpecialtyIds;
        }
        if (qualifications !== profile.qualifications) {
          changes.qualifications = qualifications;
        }
        if (registrationNumber !== profile.registrationNumber) {
          changes.registrationNumber = registrationNumber;
        }
        if (experience !== profile.experience) {
          changes.experience = experience;
        }
        if (consultationFee !== profile.consultationFee) {
          changes.consultationFee = consultationFee;
        }
        if (!arraysEqual(values.clinicIds, profile.clinicIds)) {
          changes.clinicIds = activeClinicIds;
        }
        if (!arraysEqual(languagesSpoken, profile.languagesSpoken)) {
          changes.languagesSpoken = languagesSpoken;
        }
        if (!arraysEqual(values.consultationTypes, profile.consultationTypes)) {
          changes.consultationTypes = values.consultationTypes;
        }
        if (bio !== (profile.bio ?? "")) {
          changes.bio = bio;
        }
        if (!Object.keys(changes).length) {
          setFeedback("There are no profile changes to save.");
          setFeedbackTone("error");
          return;
        }
        const updatedProfile = await updateDoctorProfile(changes);
        setProfile(updatedProfile);
        setValues(formValuesFromProfile(updatedProfile));
        setFeedback(
          `Profile changes saved. Verification status: ${updatedProfile.verificationStatus}.`,
        );
        setFeedbackTone("success");
      }
    } catch (error) {
      setFeedback(
        getApiErrorMessage(error, "Unable to save your doctor profile."),
      );
      setFeedbackTone("error");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <LoadingIndicator label="Loading your professional profile..." />;
  }

  if (loadError) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <ScreenHeader onBack={() => navigation.goBack()} />
        <View style={styles.loadError}>
          <Text style={styles.sectionTitle}>Profile unavailable</Text>
          <FeedbackMessage message={loadError} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadProfile()}
            testID="retry-doctor-profile"
          />
        </View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <ScreenHeader onBack={() => navigation.goBack()} />
      <Text style={styles.eyebrow}>DOCTOR PROFILE</Text>
      <Text style={styles.title}>
        {profile ? "Professional details" : "Create your profile"}
      </Text>
      <Text style={styles.subtitle}>
        {profile
          ? "Keep your professional information current."
          : "Share your credentials and practice details for verification."}
      </Text>

      {profile ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("DoctorVerification")}
          style={({ pressed }) => [
            styles.statusLink,
            pressed && styles.pressed,
          ]}
          testID="verification-link"
        >
          <View style={styles.statusIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="shield-checkmark-outline"
              size={22}
            />
          </View>
          <View style={styles.statusCopy}>
            <Text style={styles.statusLinkTitle}>Verification status</Text>
            <Text style={styles.statusLinkBody}>
              {profile.verificationStatus[0].toUpperCase() +
                profile.verificationStatus.slice(1)}
            </Text>
          </View>
          <Ionicons color={colors.muted} name="chevron-forward" size={19} />
        </Pressable>
      ) : null}

      {profile ? (
        <View style={styles.photoCard}>
          <Text style={styles.sectionTitle}>Profile photo</Text>
          <Text style={styles.photoSubtitle}>
            Choose a clear, professional photo for your profile.
          </Text>
          {photoPreviewUri ? (
            <Image
              accessibilityLabel="Profile photo preview"
              resizeMode="cover"
              source={{ uri: photoPreviewUri }}
              style={styles.photoPreview}
              testID="doctor-photo-preview"
            />
          ) : (
            <DoctorAvatar
              photoUri={profile.photoUrl}
              size={100}
              testID="doctor-profile-avatar"
            />
          )}
          <View style={styles.photoActions}>
            <PhotoAction
              icon="images-outline"
              label="Choose from gallery"
              onPress={() => void choosePhoto("gallery")}
              testID="choose-doctor-photo-gallery"
            />
            <PhotoAction
              icon="camera-outline"
              label="Take a photo"
              onPress={() => void choosePhoto("camera")}
              testID="choose-doctor-photo-camera"
            />
          </View>
          {photoPreviewUri ? (
            <PrimaryButton
              label={isSavingPhoto ? "Uploading photo..." : "Save photo"}
              loading={isSavingPhoto}
              onPress={() => void savePhoto()}
              testID="save-doctor-photo"
            />
          ) : null}
        </View>
      ) : null}

      <View style={styles.formCard}>
        <Text style={styles.sectionTitle}>Professional information</Text>
        <ChoiceList
          emptyMessage="No active specialties are available right now."
          label="Specialty"
          onToggle={(id) => toggleId("specialtyIds", id)}
          options={specialtyOptions}
          selectedIds={values.specialtyIds}
          testID="specialty-option"
        />
        <FormTextInput
          autoCapitalize="words"
          label="Qualifications"
          onChangeText={(text) => change("qualifications", text)}
          placeholder="e.g. MD, Cardiology"
          testID="doctor-qualifications"
          value={values.qualifications}
        />
        <FormTextInput
          label="Medical registration number"
          onChangeText={(text) => change("registrationNumber", text)}
          placeholder="Enter your registration number"
          testID="doctor-registration"
          value={values.registrationNumber}
        />
        <FormTextInput
          keyboardType="decimal-pad"
          label="Years of experience"
          onChangeText={(text) => change("experience", text)}
          placeholder="e.g. 8"
          testID="doctor-experience"
          value={values.experience}
        />
        <FormTextInput
          keyboardType="decimal-pad"
          label="Consultation fee"
          onChangeText={(text) => change("consultationFee", text)}
          placeholder="Enter your consultation fee"
          testID="doctor-fee"
          value={values.consultationFee}
        />

        <ChoiceList
          emptyMessage="No active clinics are available right now."
          label="Clinic"
          onToggle={(id) => toggleId("clinicIds", id)}
          options={clinicOptions}
          selectedIds={values.clinicIds}
          testID="clinic-option"
        />

        <FormTextInput
          autoCapitalize="words"
          label="Languages spoken"
          onChangeText={(text) => change("languagesSpoken", text)}
          placeholder="Separate languages with commas"
          testID="doctor-languages"
          value={values.languagesSpoken}
        />
        <Text style={styles.fieldHint}>Enter up to 10 unique languages.</Text>

        <View style={styles.choiceGroup}>
          <FormLabel>Consultation types</FormLabel>
          <View style={styles.choiceList}>
            {consultationOptions.map((option) => {
              const selected = values.consultationTypes.includes(option.value);
              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  key={option.value}
                  onPress={() => toggleConsultationType(option.value)}
                  style={[styles.choice, selected && styles.choiceSelected]}
                  testID={`consultation-${option.value}`}
                >
                  {selected ? (
                    <Ionicons
                      color={colors.primaryDark}
                      name="checkmark-circle"
                      size={17}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.choiceText,
                      selected && styles.choiceTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.bioGroup}>
          <FormLabel>Professional bio (optional)</FormLabel>
          <TextInput
            accessibilityLabel="Professional bio"
            multiline
            onChangeText={(text) => change("bio", text)}
            placeholder="Introduce your practice and areas of focus"
            placeholderTextColor={colors.muted}
            selectionColor={colors.primary}
            style={styles.bioInput}
            testID="doctor-bio"
            textAlignVertical="top"
            value={values.bio}
          />
          <Text style={styles.fieldHint}>Maximum 2,000 characters.</Text>
        </View>

        <FeedbackMessage message={feedback} tone={feedbackTone} />
        <PrimaryButton
          label={profile ? "Save profile changes" : "Submit for verification"}
          loading={isSaving}
          onPress={() => void saveProfile()}
          testID="submit-doctor-profile"
        />
      </View>
    </ScreenLayout>
  );
}

function PhotoAction({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: "images-outline" | "camera-outline";
  label: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.photoAction,
        pressed && styles.pressed,
      ]}
      testID={testID}
    >
      <Ionicons color={colors.primaryDark} name={icon} size={19} />
      <Text style={styles.photoActionLabel}>{label}</Text>
    </Pressable>
  );
}

function ScreenHeader({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Back to dashboard"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.brandLockup}>
        <View style={styles.brandMark}>
          <Ionicons color={colors.white} name="medical-outline" size={18} />
        </View>
        <Text style={styles.brand}>CareConnect</Text>
      </View>
      <View style={styles.headerSpacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  headerButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  headerSpacer: { width: 42 },
  brandLockup: { alignItems: "center", flexDirection: "row" },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 10,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  brand: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700",
    marginLeft: spacing.sm,
  },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  title: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  statusLink: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.lg,
    minHeight: 74,
    paddingHorizontal: spacing.lg,
  },
  statusIcon: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  statusCopy: { flex: 1, marginLeft: spacing.md },
  statusLinkTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  statusLinkBody: {
    color: colors.inkSoft,
    fontSize: 12,
    marginTop: spacing.xs,
    textTransform: "capitalize",
  },
  formCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  photoCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  photoSubtitle: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: spacing.lg,
    textAlign: "center",
  },
  photoPreview: {
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 100,
    width: 100,
  },
  photoActions: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  photoAction: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    gap: spacing.xs,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: spacing.sm,
  },
  photoActionLabel: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "600",
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: spacing.lg,
  },
  choiceGroup: { marginBottom: spacing.lg },
  choiceList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 42,
    paddingHorizontal: spacing.md,
  },
  choiceSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  choiceText: { color: colors.inkSoft, fontSize: 12, fontWeight: "500" },
  choiceTextSelected: { color: colors.primaryDark, fontWeight: "700" },
  choiceDisabled: { opacity: 0.55 },
  inactiveOption: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  emptyOptions: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: spacing.sm,
  },
  fieldHint: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: spacing.md,
    marginTop: -spacing.sm,
  },
  bioGroup: { marginBottom: spacing.md },
  bioInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: typography.body,
    minHeight: 110,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  loadError: { marginTop: spacing.xxl },
  pressed: { opacity: 0.84 },
});
