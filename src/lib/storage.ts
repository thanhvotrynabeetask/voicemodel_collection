import "server-only";

import crypto from "node:crypto";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_AUDIO_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const PRESIGN_EXPIRES_SECONDS = 300; // 5 minutes

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/flac",
  "audio/webm",
]);

export const EXTENSION_TO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  flac: "audio/flac",
  webm: "audio/webm",
};

const MIME_TO_EXTENSION: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/flac": "flac",
  "audio/webm": "webm",
};

let s3ClientInstance: S3Client | null = null;

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getBucketName(): string {
  return getRequiredEnv("NEON_BUCKET");
}

export function getEndpointUrl(): string {
  return getRequiredEnv("AWS_ENDPOINT_URL_S3").replace(/\/+$/, "");
}

export function getS3Client(): S3Client {
  if (s3ClientInstance) {
    return s3ClientInstance;
  }

  s3ClientInstance = new S3Client({
    endpoint: getEndpointUrl(),
    region: getRequiredEnv("AWS_REGION"),
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: getRequiredEnv("AWS_ACCESS_KEY_ID"),
      secretAccessKey: getRequiredEnv("AWS_SECRET_ACCESS_KEY"),
    },
  });

  return s3ClientInstance;
}

export function buildSampleUrl(sampleKey: string | null): string | null {
  if (!sampleKey) {
    return null;
  }
  const endpoint = process.env.AWS_ENDPOINT_URL_S3?.trim().replace(/\/+$/, "");
  const bucket = process.env.NEON_BUCKET?.trim();
  if (!endpoint || !bucket) {
    return null;
  }
  const normalizedKey = sampleKey.replace(/^\/+/, "");
  return `${endpoint}/${bucket}/${normalizedKey}`;
}

export function extractFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1 || lastDot === fileName.length - 1) {
    return "";
  }
  return fileName
    .slice(lastDot + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function resolveAudioType(
  fileName: string,
  contentType?: string
): { contentType: string; ext: string } | null {
  const normalizedMime = (contentType || "").trim().toLowerCase();
  const extFromName = extractFileExtension(fileName);

  if (normalizedMime && ALLOWED_AUDIO_MIME_TYPES.has(normalizedMime)) {
    const ext =
      extFromName && EXTENSION_TO_MIME[extFromName]
        ? extFromName
        : MIME_TO_EXTENSION[normalizedMime];
    return { contentType: normalizedMime, ext };
  }

  // Fallback by file extension when browser reports empty or generic MIME
  if (extFromName && EXTENSION_TO_MIME[extFromName]) {
    return {
      contentType: EXTENSION_TO_MIME[extFromName],
      ext: extFromName,
    };
  }

  return null;
}

export function createSafeSlug(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  const baseName = lastDot > 0 ? fileName.slice(0, lastDot) : fileName;

  const slug = baseName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return slug || "audio";
}

export function generateSampleKey(fileName: string, ext: string): string {
  const uuid = crypto.randomUUID();
  const safeSlug = createSafeSlug(fileName);
  return `samples/${uuid}-${safeSlug}.${ext}`;
}

export async function createPresignedUploadUrl(params: {
  objectKey: string;
  contentType: string;
}): Promise<string> {
  const client = getS3Client();
  const bucket = getBucketName();

  // NOTE: Do NOT pass ACL here — Neon Object Storage returns 501 NotImplemented for ACLs.
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
    ContentType: params.contentType,
  });

  return getSignedUrl(client, command, {
    expiresIn: PRESIGN_EXPIRES_SECONDS,
  });
}

export async function deleteSampleObject(
  sampleKey: string | null | undefined
): Promise<void> {
  if (!sampleKey) {
    return;
  }
  try {
    const client = getS3Client();
    const bucket = getBucketName();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: sampleKey,
      })
    );
  } catch (error) {
    console.warn(
      `[storage] Failed to delete object "${sampleKey}":`,
      error instanceof Error ? error.message : error
    );
  }
}
