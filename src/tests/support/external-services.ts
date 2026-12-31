import sgMail from "@sendgrid/mail";
import { v2 as cloudinary } from "cloudinary";

const IMAGE_HOST = "https://res.cloudinary.com/test/image/upload/v1";

export const sendMail = sgMail.send as unknown as jest.Mock;
export const uploadImage = cloudinary.uploader
  .upload_stream as unknown as jest.Mock;
export const destroyImage = cloudinary.uploader.destroy as unknown as jest.Mock;

export const imageUrl = (publicId: string) => `${IMAGE_HOST}/${publicId}.webp`;

type UploadCallback = (
  error: Error | undefined,
  result?: { secure_url: string; public_id: string },
) => void;

export const resetExternalServices = (): void => {
  let uploads = 0;

  sendMail.mockReset().mockResolvedValue([{ statusCode: 202 }, {}]);
  destroyImage.mockReset().mockResolvedValue({ result: "ok" });
  uploadImage
    .mockReset()
    .mockImplementation(
      ({ folder }: { folder: string }, callback: UploadCallback) => ({
        end: () => {
          uploads += 1;
          const publicId = `${folder}/image-${uploads}`;
          callback(undefined, {
            secure_url: imageUrl(publicId),
            public_id: publicId,
          });
        },
      }),
    );
};

export const failNextUpload = (): void => {
  uploadImage.mockImplementationOnce(
    (_options: unknown, callback: UploadCallback) => ({
      end: () => callback(new Error("Upload failed")),
    }),
  );
};
