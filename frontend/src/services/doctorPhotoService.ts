import { apiClient } from "../api/client";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isSecureImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export interface DoctorPhotoAsset {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

interface NativePhotoFile {
  uri: string;
  name: string;
  type: string;
}

export async function uploadDoctorPhoto(
  asset: DoctorPhotoAsset,
): Promise<string> {
  const formData = new FormData() as FormData & {
    append(name: string, value: NativePhotoFile): void;
  };
  const mimeType = asset.mimeType || "image/jpeg";
  const extension = mimeType.split("/")[1] || "jpg";
  formData.append("photo", {
    uri: asset.uri,
    name: asset.fileName || `doctor-profile.${extension}`,
    type: mimeType,
  });

  const { data } = await apiClient.post<unknown>(
    "/doctors/profile/photo",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  if (
    !isRecord(data) ||
    !isRecord(data.doctor) ||
    !isSecureImageUrl(data.doctor.photoUrl)
  ) {
    throw new Error("The server returned an invalid doctor photo response.");
  }
  return data.doctor.photoUrl;
}
