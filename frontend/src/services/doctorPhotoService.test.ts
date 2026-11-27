import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import { uploadDoctorPhoto } from "./doctorPhotoService";

describe("doctor photo service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("sends the selected image to the authenticated backend upload endpoint", async () => {
    const mockedPost = jest.spyOn(apiClient, "post");
    const appendSpy = jest.spyOn(FormData.prototype, "append");
    mockedPost.mockResolvedValue({
      data: {
        message: "Doctor profile updated successfully.",
        doctor: {
          photoUrl:
            "https://res.cloudinary.com/demo-cloud/image/upload/photo.jpg",
        },
      },
    });

    const asset = {
      uri: "file:///doctor.jpg",
      fileName: "doctor.jpg",
      mimeType: "image/jpeg",
    };
    await expect(uploadDoctorPhoto(asset)).resolves.toBe(
      "https://res.cloudinary.com/demo-cloud/image/upload/photo.jpg",
    );
    const [path, formData, config] = mockedPost.mock.calls[0];
    expect(path).toBe("/doctors/profile/photo");
    expect(formData).toBeInstanceOf(FormData);
    expect(appendSpy.mock.calls[0][0]).toBe("photo");
    expect(
      appendSpy.mock.calls[0][1] as unknown as {
        uri: string;
        name: string;
        type: string;
      },
    ).toEqual({
      uri: asset.uri,
      name: asset.fileName,
      type: asset.mimeType,
    });
    expect(config?.headers).toMatchObject({
      "Content-Type": "multipart/form-data",
    });
  });

  it("rejects malformed backend photo responses", async () => {
    jest.spyOn(apiClient, "post").mockResolvedValue({
      data: { doctor: { photoUrl: "http://bad" } },
    });

    await expect(
      uploadDoctorPhoto({
        uri: "file:///doctor.jpg",
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow(
      "The server returned an invalid doctor photo response.",
    );
  });
});
