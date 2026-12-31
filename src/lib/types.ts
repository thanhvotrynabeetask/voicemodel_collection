export interface VoiceModelRow {
  id: string;
  name: string;
  link: string | null;
  sample_key: string | null;
  sample_name: string | null;
  sample_mime: string | null;
  sample_size: string | number | null;
  sample_female_key: string | null;
  sample_female_name: string | null;
  sample_female_mime: string | null;
  sample_female_size: string | number | null;
  note: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface VoiceModel {
  id: string;
  name: string;
  link: string | null;
  sample_key: string | null;
  sample_name: string | null;
  sample_mime: string | null;
  sample_size: number | null;
  sample_url: string | null;
  sample_female_key: string | null;
  sample_female_name: string | null;
  sample_female_mime: string | null;
  sample_female_size: number | null;
  sample_female_url: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateVoiceModelInput {
  name: string;
  link?: string | null;
  sample_key?: string | null;
  sample_name?: string | null;
  sample_mime?: string | null;
  sample_size?: number | null;
  sample_female_key?: string | null;
  sample_female_name?: string | null;
  sample_female_mime?: string | null;
  sample_female_size?: number | null;
  note?: string | null;
}

export interface UpdateVoiceModelInput {
  name?: string;
  link?: string | null;
  sample_key?: string | null;
  sample_name?: string | null;
  sample_mime?: string | null;
  sample_size?: number | null;
  sample_female_key?: string | null;
  sample_female_name?: string | null;
  sample_female_mime?: string | null;
  sample_female_size?: number | null;
  note?: string | null;
}

export interface SampleNoteRow {
  id: string;
  title: string;
  content: string;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface SampleNote {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface CreateSampleNoteInput {
  title: string;
  content: string;
}

export interface UpdateSampleNoteInput {
  title?: string;
  content?: string;
}

/* ==================== Evals ==================== */

export type EvalScaleMax = 3 | 5 | 10;
export type EvalStatus = "open" | "submitted" | "closed";

export interface EvalModelItem {
  key: string;
  name: string;
  voice_model_id: string | null;
}

export interface EvalModelWithAudio extends EvalModelItem {
  sample_url: string | null;
  sample_name: string | null;
  sample_size: number | null;
  sample_female_url: string | null;
  sample_female_name: string | null;
  sample_female_size: number | null;
  link: string | null;
}

export interface EvalCriterionItem {
  key: string;
  name: string;
  description: string | null;
}

export type EvalScoresMap = Record<string, Record<string, number>>;

export interface EvalSubmission {
  id: string;
  eval_form_id: string;
  reviewer_name: string | null;
  scores_json: EvalScoresMap;
  note: string | null;
  submitted_at: string;
}

export interface EvalFormSummary {
  id: string;
  token: string;
  title: string;
  description: string | null;
  scale_max: EvalScaleMax;
  models: EvalModelItem[];
  criteria: EvalCriterionItem[];
  status: EvalStatus;
  effective_status: "open" | "submitted" | "closed" | "expired";
  expires_at: string;
  closed_at: string | null;
  created_at: string;
  submission: EvalSubmission | null;
}

export interface PublicEvalFormData {
  token: string;
  title: string;
  description: string | null;
  scale_max: EvalScaleMax;
  models: EvalModelWithAudio[];
  criteria: EvalCriterionItem[];
  effective_status: "open" | "submitted" | "closed" | "expired";
  expires_at: string;
  closed_at: string | null;
}
