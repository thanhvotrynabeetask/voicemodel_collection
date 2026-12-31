import "server-only";

import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { listVoiceModels } from "@/lib/db";
import type {
  EvalCriterionItem,
  EvalFormSummary,
  EvalModelItem,
  EvalModelWithAudio,
  EvalScaleMax,
  EvalScoresMap,
  EvalStatus,
  EvalSubmission,
  PublicEvalFormData,
} from "@/lib/types";

function getSql() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is not configured.");
  }
  return neon(databaseUrl);
}

interface EvalFormRow {
  id: string;
  token: string;
  title: string;
  description: string | null;
  scale_max: number;
  models_json: EvalModelItem[];
  criteria_json: EvalCriterionItem[];
  raw_markdown: string;
  status: EvalStatus;
  expires_at: string | Date;
  closed_at: string | Date | null;
  created_at: string | Date;
}

interface EvalSubmissionRow {
  id: string;
  eval_form_id: string;
  reviewer_name: string | null;
  scores_json: EvalScoresMap;
  note: string | null;
  submitted_at: string | Date;
}

function toIso(value: string | Date | null): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function computeEffectiveStatus(
  status: EvalStatus,
  expiresAtIso: string
): "open" | "submitted" | "closed" | "expired" {
  if (status === "submitted") return "submitted";
  if (status === "closed") return "closed";
  if (new Date(expiresAtIso).getTime() <= Date.now()) return "expired";
  return "open";
}

function mapSubmission(row: EvalSubmissionRow): EvalSubmission {
  return {
    id: row.id,
    eval_form_id: row.eval_form_id,
    reviewer_name: row.reviewer_name,
    scores_json: row.scores_json ?? {},
    note: row.note,
    submitted_at: toIso(row.submitted_at) ?? new Date().toISOString(),
  };
}

function mapFormSummary(
  row: EvalFormRow,
  submission: EvalSubmission | null
): EvalFormSummary {
  const expiresAtIso = toIso(row.expires_at) ?? new Date().toISOString();
  return {
    id: row.id,
    token: row.token,
    title: row.title,
    description: row.description,
    scale_max: row.scale_max as EvalScaleMax,
    models: Array.isArray(row.models_json) ? row.models_json : [],
    criteria: Array.isArray(row.criteria_json) ? row.criteria_json : [],
    status: row.status,
    effective_status: computeEffectiveStatus(row.status, expiresAtIso),
    expires_at: expiresAtIso,
    closed_at: toIso(row.closed_at),
    created_at: toIso(row.created_at) ?? new Date().toISOString(),
    submission,
  };
}

export async function listEvalForms(): Promise<EvalFormSummary[]> {
  const sql = getSql();
  const formRows = (await sql`
    SELECT
      id, token, title, description, scale_max,
      models_json, criteria_json, raw_markdown,
      status, expires_at, closed_at, created_at
    FROM eval_forms
    ORDER BY created_at DESC
  `) as EvalFormRow[];

  if (formRows.length === 0) return [];

  const subRows = (await sql`
    SELECT id, eval_form_id, reviewer_name, scores_json, note, submitted_at
    FROM eval_submissions
    ORDER BY submitted_at DESC
  `) as EvalSubmissionRow[];

  const subMap = new Map<string, EvalSubmission>();
  for (const row of subRows) {
    if (!subMap.has(row.eval_form_id)) {
      subMap.set(row.eval_form_id, mapSubmission(row));
    }
  }

  return formRows.map((row) => mapFormSummary(row, subMap.get(row.id) ?? null));
}

export async function createEvalForm(input: {
  title: string;
  description: string | null;
  scale_max: EvalScaleMax;
  models: EvalModelItem[];
  criteria: EvalCriterionItem[];
  raw_markdown: string;
  durationHours: number;
}): Promise<EvalFormSummary> {
  const sql = getSql();
  const token = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(
    Date.now() + input.durationHours * 60 * 60 * 1000
  ).toISOString();

  const rows = (await sql`
    INSERT INTO eval_forms (
      token, title, description, scale_max,
      models_json, criteria_json, raw_markdown,
      status, expires_at
    )
    VALUES (
      ${token},
      ${input.title},
      ${input.description},
      ${input.scale_max},
      ${JSON.stringify(input.models)}::jsonb,
      ${JSON.stringify(input.criteria)}::jsonb,
      ${input.raw_markdown},
      'open',
      ${expiresAt}::timestamptz
    )
    RETURNING
      id, token, title, description, scale_max,
      models_json, criteria_json, raw_markdown,
      status, expires_at, closed_at, created_at
  `) as EvalFormRow[];

  return mapFormSummary(rows[0], null);
}

export async function closeEvalForm(id: string): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    UPDATE eval_forms
    SET status = 'closed', closed_at = COALESCE(closed_at, NOW())
    WHERE id = ${id}::uuid AND status = 'open'
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}

export async function deleteEvalForm(id: string): Promise<boolean> {
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM eval_forms
    WHERE id = ${id}::uuid
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}

export async function getPublicEvalFormByToken(
  token: string
): Promise<PublicEvalFormData | null> {
  if (!/^[a-f0-9]{16,64}$/i.test(token)) {
    return null;
  }
  const sql = getSql();
  const rows = (await sql`
    SELECT
      id, token, title, description, scale_max,
      models_json, criteria_json, raw_markdown,
      status, expires_at, closed_at, created_at
    FROM eval_forms
    WHERE token = ${token}
    LIMIT 1
  `) as EvalFormRow[];

  if (rows.length === 0) return null;

  const row = rows[0];
  const expiresAtIso = toIso(row.expires_at) ?? new Date().toISOString();
  const effectiveStatus = computeEffectiveStatus(row.status, expiresAtIso);

  const models: EvalModelItem[] = Array.isArray(row.models_json)
    ? row.models_json
    : [];

  let modelsWithAudio: EvalModelWithAudio[] = models.map((m) => ({
    ...m,
    sample_url: null,
    sample_name: null,
    sample_size: null,
    sample_female_url: null,
    sample_female_name: null,
    sample_female_size: null,
    link: null,
  }));

  if (effectiveStatus === "open") {
    const allVoiceModels = await listVoiceModels();
    const byId = new Map(allVoiceModels.map((vm) => [vm.id, vm]));
    const byName = new Map(
      allVoiceModels.map((vm) => [vm.name.trim().toLowerCase(), vm])
    );

    modelsWithAudio = models.map((m) => {
      const matched =
        (m.voice_model_id ? byId.get(m.voice_model_id) : undefined) ??
        byName.get(m.name.trim().toLowerCase());
      return {
        ...m,
        voice_model_id: matched ? matched.id : m.voice_model_id,
        sample_url: matched?.sample_url ?? null,
        sample_name: matched?.sample_name ?? null,
        sample_size: matched?.sample_size ?? null,
        sample_female_url: matched?.sample_female_url ?? null,
        sample_female_name: matched?.sample_female_name ?? null,
        sample_female_size: matched?.sample_female_size ?? null,
        link: matched?.link ?? null,
      };
    });
  }

  return {
    token: row.token,
    title: row.title,
    description: row.description,
    scale_max: row.scale_max as EvalScaleMax,
    models: modelsWithAudio,
    criteria: Array.isArray(row.criteria_json) ? row.criteria_json : [],
    effective_status: effectiveStatus,
    expires_at: expiresAtIso,
    closed_at: toIso(row.closed_at),
  };
}

export async function submitPublicEvalForm(input: {
  token: string;
  reviewer_name: string | null;
  scores: EvalScoresMap;
  note: string | null;
}): Promise<{ ok: true; submission: EvalSubmission } | { ok: false; status: number; error: string }> {
  if (!/^[a-f0-9]{16,64}$/i.test(input.token)) {
    return { ok: false, status: 404, error: "Link đánh giá không hợp lệ." };
  }

  const sql = getSql();
  const rows = (await sql`
    SELECT
      id, token, title, description, scale_max,
      models_json, criteria_json, raw_markdown,
      status, expires_at, closed_at, created_at
    FROM eval_forms
    WHERE token = ${input.token}
    LIMIT 1
  `) as EvalFormRow[];

  if (rows.length === 0) {
    return { ok: false, status: 404, error: "Không tìm thấy form đánh giá." };
  }

  const form = rows[0];
  const expiresAtIso = toIso(form.expires_at) ?? new Date().toISOString();
  const effectiveStatus = computeEffectiveStatus(form.status, expiresAtIso);

  if (effectiveStatus !== "open") {
    return {
      ok: false,
      status: 410,
      error:
        effectiveStatus === "submitted"
          ? "Form này đã được nộp và tự động đóng."
          : "Link đánh giá đã hết hạn hoặc đã đóng.",
    };
  }

  const scaleMax = form.scale_max;
  const models: EvalModelItem[] = Array.isArray(form.models_json)
    ? form.models_json
    : [];
  const criteria: EvalCriterionItem[] = Array.isArray(form.criteria_json)
    ? form.criteria_json
    : [];

  // Validate every model × criterion score is an integer in [1, scaleMax]
  const cleanScores: EvalScoresMap = {};
  for (const model of models) {
    const modelScores = input.scores[model.key];
    if (!modelScores || typeof modelScores !== "object") {
      return {
        ok: false,
        status: 400,
        error: `Thiếu điểm cho model "${model.name}".`,
      };
    }
    cleanScores[model.key] = {};
    for (const crit of criteria) {
      const value = modelScores[crit.key];
      if (
        typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > scaleMax
      ) {
        return {
          ok: false,
          status: 400,
          error: `Điểm của "${model.name}" ở tiêu chí "${crit.name}" phải từ 1 đến ${scaleMax}.`,
        };
      }
      cleanScores[model.key][crit.key] = value;
    }
  }

  // Atomically close the form first to prevent duplicate submissions
  const closedRows = (await sql`
    UPDATE eval_forms
    SET status = 'submitted', closed_at = NOW()
    WHERE id = ${form.id}::uuid AND status = 'open' AND expires_at > NOW()
    RETURNING id
  `) as Array<{ id: string }>;

  if (closedRows.length === 0) {
    return {
      ok: false,
      status: 410,
      error: "Form vừa được nộp hoặc đã hết hạn.",
    };
  }

  const subRows = (await sql`
    INSERT INTO eval_submissions (eval_form_id, reviewer_name, scores_json, note)
    VALUES (
      ${form.id}::uuid,
      ${input.reviewer_name},
      ${JSON.stringify(cleanScores)}::jsonb,
      ${input.note}
    )
    RETURNING id, eval_form_id, reviewer_name, scores_json, note, submitted_at
  `) as EvalSubmissionRow[];

  return { ok: true, submission: mapSubmission(subRows[0]) };
}
