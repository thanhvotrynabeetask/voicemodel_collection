import "server-only";

import { neon } from "@neondatabase/serverless";
import { buildSampleUrl } from "@/lib/storage";
import type {
  CreateSampleNoteInput,
  CreateVoiceModelInput,
  SampleNote,
  SampleNoteRow,
  SampleTimeUnit,
  UpdateSampleNoteInput,
  UpdateVoiceModelInput,
  VoiceModel,
  VoiceModelRow,
  VoiceSample,
  VoiceSampleItem,
} from "@/lib/types";

function getSql() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }
  return neon(databaseUrl);
}

function parseSize(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeRating(value: unknown): number | null {
  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0.5 &&
    value <= 5 &&
    Math.abs(value * 2 - Math.round(value * 2)) < 1e-9
  ) {
    return Math.round(value * 2) / 2;
  }
  return null;
}

function normalizeNoteId(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function parsePositiveNumber(value: unknown, max: number): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0 && value <= max) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= max) {
      return parsed;
    }
  }
  return null;
}

function normalizeGenerationTime(item: Partial<VoiceSampleItem>): {
  generation_time: number | null;
  generation_unit: SampleTimeUnit | null;
} {
  const unit: SampleTimeUnit | null =
    item.generation_unit === "s" ||
    item.generation_unit === "m" ||
    item.generation_unit === "h"
      ? item.generation_unit
      : null;
  const time = parsePositiveNumber(item.generation_time, 999999);

  if (time !== null && unit !== null) {
    return { generation_time: time, generation_unit: unit };
  }

  // Graceful read compatibility for legacy generation_hours-only records
  const legacyHours = parsePositiveNumber(item.generation_hours, 9999);
  if (legacyHours !== null) {
    return { generation_time: legacyHours, generation_unit: "h" };
  }

  return { generation_time: null, generation_unit: null };
}

function normalizeGpu(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed.slice(0, 100) : null;
  }
  return null;
}

function normalizeSamples(row: VoiceModelRow): VoiceSample[] {
  if (Array.isArray(row.samples_json) && row.samples_json.length > 0) {
    return row.samples_json
      .filter((item) => item && typeof item.key === "string" && item.key.length > 0)
      .map((item, idx) => {
        const gen = normalizeGenerationTime(item);
        return {
          id: item.id || `${row.id}-${idx}`,
          key: item.key,
          name: item.name || "sample",
          mime: item.mime ?? null,
          size: parseSize(item.size),
          gender: item.gender === "nam" || item.gender === "nu" ? item.gender : null,
          region:
            item.region === "bac" ||
            item.region === "trung" ||
            item.region === "nam"
              ? item.region
              : null,
          rating: normalizeRating(item.rating),
          note_id: normalizeNoteId(item.note_id),
          generation_time: gen.generation_time,
          generation_unit: gen.generation_unit,
          gpu: normalizeGpu(item.gpu),
          url: buildSampleUrl(item.key),
        };
      });
  }

  // Fallback for legacy columns if DB migration backfill hasn't run yet
  const legacy: VoiceSample[] = [];
  if (row.sample_key) {
    legacy.push({
      id: `${row.id}-legacy-male`,
      key: row.sample_key,
      name: row.sample_name || "sample",
      mime: row.sample_mime ?? null,
      size: parseSize(row.sample_size),
      gender: "nam",
      region: null,
      rating: null,
      note_id: null,
      generation_time: null,
      generation_unit: null,
      gpu: null,
      url: buildSampleUrl(row.sample_key),
    });
  }
  if (row.sample_female_key) {
    legacy.push({
      id: `${row.id}-legacy-female`,
      key: row.sample_female_key,
      name: row.sample_female_name || "sample-female",
      mime: row.sample_female_mime ?? null,
      size: parseSize(row.sample_female_size),
      gender: "nu",
      region: null,
      rating: null,
      note_id: null,
      generation_time: null,
      generation_unit: null,
      gpu: null,
      url: buildSampleUrl(row.sample_female_key),
    });
  }
  return legacy;
}

function mapRow(row: VoiceModelRow): VoiceModel {
  return {
    id: row.id,
    name: row.name,
    link: row.link,
    samples: normalizeSamples(row),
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
  const parsedOrder = Number(row.sort_order ?? 0);
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    sort_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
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

function toLegacyColumns(samples: VoiceSampleItem[]) {
  const first = samples[0] ?? null;
  return {
    sample_key: first ? first.key : null,
    sample_name: first ? first.name : null,
    sample_mime: first ? first.mime : null,
    sample_size: first ? first.size : null,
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
        samples_json,
        note,
        created_at,
        updated_at
      FROM voice_models
      WHERE
        name ILIKE ${pattern}
        OR COALESCE(note, '') ILIKE ${pattern}
        OR COALESCE(link, '') ILIKE ${pattern}
        OR COALESCE(samples_json::text, '') ILIKE ${pattern}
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
      samples_json,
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
      samples_json,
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
  const samples = input.samples ?? [];
  const legacy = toLegacyColumns(samples);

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
      samples_json,
      note
    )
    VALUES (
      ${input.name},
      ${input.link ?? null},
      ${legacy.sample_key},
      ${legacy.sample_name},
      ${legacy.sample_mime},
      ${legacy.sample_size},
      ${null},
      ${null},
      ${null},
      ${null},
      ${JSON.stringify(samples)}::jsonb,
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
      samples_json,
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
  removedSampleKeys: string[];
} | null> {
  const sql = getSql();
  const existing = await getVoiceModelById(id);
  if (!existing) {
    return null;
  }

  const nextName = input.name !== undefined ? input.name : existing.name;
  const nextLink = input.link !== undefined ? input.link : existing.link;
  const nextSamples: VoiceSampleItem[] =
    input.samples !== undefined
      ? input.samples
      : existing.samples.map(({ url: _url, ...rest }) => rest);
  const nextNote = input.note !== undefined ? input.note : existing.note;

  const legacy = toLegacyColumns(nextSamples);

  const rows = (await sql`
    UPDATE voice_models
    SET
      name = ${nextName},
      link = ${nextLink},
      sample_key = ${legacy.sample_key},
      sample_name = ${legacy.sample_name},
      sample_mime = ${legacy.sample_mime},
      sample_size = ${legacy.sample_size},
      sample_female_key = ${null},
      sample_female_name = ${null},
      sample_female_mime = ${null},
      sample_female_size = ${null},
      samples_json = ${JSON.stringify(nextSamples)}::jsonb,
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
      samples_json,
      note,
      created_at,
      updated_at
  `) as VoiceModelRow[];

  if (rows.length === 0) {
    return null;
  }

  const nextKeys = new Set(nextSamples.map((s) => s.key));
  const removedSampleKeys = existing.samples
    .map((s) => s.key)
    .filter((key) => !nextKeys.has(key));

  return {
    updated: mapRow(rows[0]),
    removedSampleKeys,
  };
}

export async function deleteVoiceModel(id: string): Promise<{
  deletedSampleKeys: string[];
} | null> {
  const sql = getSql();
  const existing = await getVoiceModelById(id);
  if (!existing) {
    return null;
  }

  const rows = (await sql`
    DELETE FROM voice_models
    WHERE id = ${id}::uuid
    RETURNING id
  `) as Array<{ id: string }>;

  if (rows.length === 0) {
    return null;
  }

  return {
    deletedSampleKeys: existing.samples.map((s) => s.key),
  };
}

/* ==================== Sample Notes ==================== */

let ensureNotesSortOrderPromise: Promise<void> | null = null;

async function ensureNotesSortOrderColumn(): Promise<void> {
  if (!ensureNotesSortOrderPromise) {
    ensureNotesSortOrderPromise = (async () => {
      const sql = getSql();
      await sql`
        ALTER TABLE sample_notes
        ADD COLUMN IF NOT EXISTS sort_order INT NOT NULL DEFAULT 0
      `;
    })().catch((err) => {
      ensureNotesSortOrderPromise = null;
      throw err;
    });
  }
  await ensureNotesSortOrderPromise;
}

export async function listSampleNotes(): Promise<SampleNote[]> {
  await ensureNotesSortOrderColumn();
  const sql = getSql();
  const rows = (await sql`
    SELECT id, title, content, sort_order, created_at, updated_at
    FROM sample_notes
    ORDER BY sort_order ASC, updated_at DESC, created_at DESC
  `) as SampleNoteRow[];
  return rows.map(mapNoteRow);
}

export async function getSampleNoteById(
  id: string
): Promise<SampleNote | null> {
  await ensureNotesSortOrderColumn();
  const sql = getSql();
  const rows = (await sql`
    SELECT id, title, content, sort_order, created_at, updated_at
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
  await ensureNotesSortOrderColumn();
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO sample_notes (title, content, sort_order)
    VALUES (
      ${input.title},
      ${input.content},
      COALESCE((SELECT MIN(sort_order) FROM sample_notes), 1) - 1
    )
    RETURNING id, title, content, sort_order, created_at, updated_at
  `) as SampleNoteRow[];
  return mapNoteRow(rows[0]);
}

export async function updateSampleNote(
  id: string,
  input: UpdateSampleNoteInput
): Promise<SampleNote | null> {
  await ensureNotesSortOrderColumn();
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
    RETURNING id, title, content, sort_order, created_at, updated_at
  `) as SampleNoteRow[];

  if (rows.length === 0) return null;
  return mapNoteRow(rows[0]);
}

export async function reorderSampleNotes(
  orderedIds: string[]
): Promise<SampleNote[]> {
  await ensureNotesSortOrderColumn();
  const sql = getSql();

  await sql`
    UPDATE sample_notes AS s
    SET sort_order = (t.ord - 1)::int
    FROM unnest(${orderedIds}::uuid[]) WITH ORDINALITY AS t(id, ord)
    WHERE s.id = t.id
  `;

  return listSampleNotes();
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
