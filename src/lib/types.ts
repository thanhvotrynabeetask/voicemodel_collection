export interface VoiceModelRow {
  id: string;
  name: string;
  link: string | null;
  sample_key: string | null;
  sample_name: string | null;
  sample_mime: string | null;
  sample_size: string | number | null;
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
  note?: string | null;
}

export interface UpdateVoiceModelInput {
  name?: string;
  link?: string | null;
  sample_key?: string | null;
  sample_name?: string | null;
  sample_mime?: string | null;
  sample_size?: number | null;
  note?: string | null;
}
