import "server-only";

import { neon } from "@neondatabase/serverless";
import { buildSampleUrl } from "@/lib/storage";
import type {
  CreateSampleNoteInput,
  CreateVoiceModelInput,
  SampleNote,
  SampleNoteRow,
  UpdateSampleNoteInput,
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

function parseSize(value: string | number | null): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapRow(row: VoiceModelRow): VoiceModel {
  return {
    id: row.id,
    name: row.name,
    link: row.link,
    sample_key: row.sample_key,
    sample_name: row.sample_name,
    sample_mime: row.sample_mime,
    sample_size: parseSize(row.sample_size),
    sample_url: buildSampleUrl(row.sample_key),
    sample_female_key: row.sample_female_key,
    sample_female_name: row.sample_female_name,
    sample_female_mime: row.sample_female_mime,
    sample_female_size: parseSize(row.sample_female_size),
    sample_female_url: buildSampleUrl(row.sample_female_key),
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

function mapNoteRow(row: SampleNoteRow): SampleNote {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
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
        sample_female_key,
        sample_female_name,
        sample_female_mime,
        sample_female_size,
        note,
        created_at,
        updated_at
      FROM voice_models
      WHERE
        name ILIKE ${pattern}
        OR COALESCE(note, '') ILIKE ${pattern}
        OR COALESCE(link, '') ILIKE ${pattern}
        OR COALESCE(sample_name, '') ILIKE ${pattern}
        OR COALESCE(sample_female_name, '') ILIKE ${pattern}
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
      sample_female_key,
      sample_female_name,
      sample_female_mime,
      sample_female_size,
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
      sample_female_key,
      sample_female_name,
      sample_female_mime,
      sample_female_size,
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
      sample_female_key,
      sample_female_name,
      sample_female_mime,
      sample_female_size,
      note
    )
    VALUES (
      ${input.name},
      ${input.link ?? null},
      ${input.sample_key ?? null},
      ${input.sample_name ?? null},
      ${input.sample_mime ?? null},
      ${input.sample_size ?? null},
      ${input.sample_female_key ?? null},
      ${input.sample_female_name ?? null},
      ${input.sample_female_mime ?? null},
      ${input.sample_female_size ?? null},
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
      sample_female_key,
      sample_female_name,
      sample_female_mime,
      sample_female_size,
      note,
      created_at,
      updated_at
  `) as VoiceModelRow[];

  return mapRow(rows[0]);
}

export async function updateVoiceModel(
  id: string,
  input: UpdateVoiceModelInput
): Promise<{
  updated: VoiceModel;
  previousSampleKey: string | null;
  previousFemaleSampleKey: string | null;
} | null> {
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

  const nextFemaleKey =
    input.sample_female_key !== undefined
      ? input.sample_female_key
      : existing.sample_female_key;
  const nextFemaleName =
    input.sample_female_name !== undefined
      ? input.sample_female_name
      : existing.sample_female_name;
  const nextFemaleMime =
    input.sample_female_mime !== undefined
      ? input.sample_female_mime
      : existing.sample_female_mime;
  const nextFemaleSize =
    input.sample_female_size !== undefined
      ? input.sample_female_size
      : existing.sample_female_size;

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
      sample_female_key = ${nextFemaleKey},
      sample_female_name = ${nextFemaleName},
      sample_female_mime = ${nextFemaleMime},
      sample_female_size = ${nextFemaleSize},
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
      sample_female_key,
      sample_female_name,
      sample_female_mime,
      sample_female_size,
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
    previousFemaleSampleKey: existing.sample_female_key,
  };
}

export async function deleteVoiceModel(id: string): Promise<{
  deletedSampleKey: string | null;
  deletedFemaleSampleKey: string | null;
} | null> {
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM voice_models
    WHERE id = ${id}::uuid
    RETURNING sample_key, sample_female_key
  `) as Array<{
    sample_key: string | null;
    sample_female_key: string | null;
  }>;

  if (rows.length === 0) {
    return null;
  }

  return {
    deletedSampleKey: rows[0].sample_key,
    deletedFemaleSampleKey: rows[0].sample_female_key,
  };
}

/* ==================== Sample Notes ==================== */

export async function listSampleNotes(): Promise<SampleNote[]> {
  const sql = getSql();
  const rows = (await sql`
    SELECT id, title, content, created_at, updated_at
    FROM sample_notes
    ORDER BY updated_at DESC, created_at DESC
  `) as SampleNoteRow[];
  return rows.map(mapNoteRow);
}

export async function getSampleNoteById(
  id: string
): Promise<SampleNote | null> {
  const sql = getSql();
  const rows = (await sql`
    SELECT id, title, content, created_at, updated_at
    FROM sample_notes
    WHERE id = ${id}::uuid
    LIMIT 1
  `) as SampleNoteRow[];
  if (rows.length === 0) return null;
  return mapNoteRow(rows[0]);
}

export async function createSampleNote(
  input: CreateSampleNoteInput
): Promise<SampleNote> {
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO sample_notes (title, content)
    VALUES (${input.title}, ${input.content})
    RETURNING id, title, content, created_at, updated_at
  `) as SampleNoteRow[];
  return mapNoteRow(rows[0]);
}

export async function updateSampleNote(
  id: string,
  input: UpdateSampleNoteInput
): Promise<SampleNote | null> {
  const sql = getSql();
  const existing = await getSampleNoteById(id);
  if (!existing) return null;

  const nextTitle = input.title !== undefined ? input.title : existing.title;
  const nextContent =
    input.content !== undefined ? input.content : existing.content;

  const rows = (await sql`
    UPDATE sample_notes
    SET
      title = ${nextTitle},
      content = ${nextContent},
      updated_at = NOW()
    WHERE id = ${id}::uuid
    RETURNING id, title, content, created_at, updated_at
  `) as SampleNoteRow[];

  if (rows.length === 0) return null;
  return mapNoteRow(rows[0]);
}

export async function deleteSampleNote(id: string): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM sample_notes
    WHERE id = ${id}::uuid
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}
