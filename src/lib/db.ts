import "server-only";

import { neon } from "@neondatabase/serverless";
import { buildSampleUrl } from "@/lib/storage";
import type {
  CreateVoiceModelInput,
  UpdateVoiceModelInput,
  VoiceModel,
  VoiceModelRow,
} from "@/lib/types";

function getSql() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }
  return neon(databaseUrl);
}

function mapRow(row: VoiceModelRow): VoiceModel {
  const parsedSize =
    row.sample_size === null || row.sample_size === undefined
      ? null
      : Number(row.sample_size);

  return {
    id: row.id,
    name: row.name,
    link: row.link,
    sample_key: row.sample_key,
    sample_name: row.sample_name,
    sample_mime: row.sample_mime,
    sample_size: Number.isFinite(parsedSize) ? parsedSize : null,
    sample_url: buildSampleUrl(row.sample_key),
    note: row.note,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updated_at:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function listVoiceModels(query?: string): Promise<VoiceModel[]> {
  const sql = getSql();
  const trimmed = (query || "").trim();

  if (trimmed.length > 0) {
    const pattern = `%${trimmed}%`;
    const rows = (await sql`
      SELECT
        id,
        name,
        link,
        sample_key,
        sample_name,
        sample_mime,
        sample_size,
        note,
        created_at,
        updated_at
      FROM voice_models
      WHERE
        name ILIKE ${pattern}
        OR COALESCE(note, '') ILIKE ${pattern}
        OR COALESCE(link, '') ILIKE ${pattern}
        OR COALESCE(sample_name, '') ILIKE ${pattern}
      ORDER BY updated_at DESC, created_at DESC
    `) as VoiceModelRow[];
    return rows.map(mapRow);
  }

  const rows = (await sql`
    SELECT
      id,
      name,
      link,
      sample_key,
      sample_name,
      sample_mime,
      sample_size,
      note,
      created_at,
      updated_at
    FROM voice_models
    ORDER BY updated_at DESC, created_at DESC
  `) as VoiceModelRow[];

  return rows.map(mapRow);
}

export async function getVoiceModelById(id: string): Promise<VoiceModel | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT
      id,
      name,
      link,
      sample_key,
      sample_name,
      sample_mime,
      sample_size,
      note,
      created_at,
      updated_at
    FROM voice_models
    WHERE id = ${id}::uuid
    LIMIT 1
  `) as VoiceModelRow[];

  if (rows.length === 0) {
    return null;
  }
  return mapRow(rows[0]);
}

export async function createVoiceModel(
  input: CreateVoiceModelInput
): Promise<VoiceModel> {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO voice_models (
      name,
      link,
      sample_key,
      sample_name,
      sample_mime,
      sample_size,
      note
    )
    VALUES (
      ${input.name},
      ${input.link ?? null},
      ${input.sample_key ?? null},
      ${input.sample_name ?? null},
      ${input.sample_mime ?? null},
      ${input.sample_size ?? null},
      ${input.note ?? null}
    )
    RETURNING
      id,
      name,
      link,
      sample_key,
      sample_name,
      sample_mime,
      sample_size,
      note,
      created_at,
      updated_at
  `) as VoiceModelRow[];

  return mapRow(rows[0]);
}

export async function updateVoiceModel(
  id: string,
  input: UpdateVoiceModelInput
): Promise<{ updated: VoiceModel; previousSampleKey: string | null } | null> {
  const sql = getSql();
  const existing = await getVoiceModelById(id);
  if (!existing) {
    return null;
  }

  const nextName = input.name !== undefined ? input.name : existing.name;
  const nextLink = input.link !== undefined ? input.link : existing.link;
  const nextSampleKey =
    input.sample_key !== undefined ? input.sample_key : existing.sample_key;
  const nextSampleName =
    input.sample_name !== undefined ? input.sample_name : existing.sample_name;
  const nextSampleMime =
    input.sample_mime !== undefined ? input.sample_mime : existing.sample_mime;
  const nextSampleSize =
    input.sample_size !== undefined ? input.sample_size : existing.sample_size;
  const nextNote = input.note !== undefined ? input.note : existing.note;

  const rows = (await sql`
    UPDATE voice_models
    SET
      name = ${nextName},
      link = ${nextLink},
      sample_key = ${nextSampleKey},
      sample_name = ${nextSampleName},
      sample_mime = ${nextSampleMime},
      sample_size = ${nextSampleSize},
      note = ${nextNote},
      updated_at = NOW()
    WHERE id = ${id}::uuid
    RETURNING
      id,
      name,
      link,
      sample_key,
      sample_name,
      sample_mime,
      sample_size,
      note,
      created_at,
      updated_at
  `) as VoiceModelRow[];

  if (rows.length === 0) {
    return null;
  }

  return {
    updated: mapRow(rows[0]),
    previousSampleKey: existing.sample_key,
  };
}

export async function deleteVoiceModel(
  id: string
): Promise<{ deletedSampleKey: string | null } | null> {
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM voice_models
    WHERE id = ${id}::uuid
    RETURNING sample_key
  `) as Array<{ sample_key: string | null }>;

  if (rows.length === 0) {
    return null;
  }

  return {
    deletedSampleKey: rows[0].sample_key,
  };
}
