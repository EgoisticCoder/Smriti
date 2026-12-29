export type FamilyRole = "admin" | "contributor" | "listener";

export type StarterLang =
  | "en-IN"
  | "bn-IN"
  | "hi-IN"
  | "gu-IN"
  | "kn-IN"
  | "ml-IN"
  | "mr-IN"
  | "od-IN"
  | "pa-IN"
  | "ta-IN"
  | "te-IN";

export const ALL_LANG_CODES = [
  "en-IN",
  "bn-IN",
  "hi-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
] as const;

export type ProcessingStatus = "pending" | "processing" | "done" | "skipped" | "failed";

export type DuplicateStatus = "none" | "pending_review" | "merged" | "kept_separate";

export type TimestampSource = "exact" | "estimated";

export type NudgeType =
  | "resurface"
  | "birthday"
  | "remembrance"
  | "duplicate_review"
  | "topic_to_call";

export interface FamilyRow {
  id: string;
  display_name: string;
  slug: string;
  is_sandbox: boolean;
  owner_user_id: string | null;
  expires_at: string | null;
  admin_support_phone: string | null;
  admin_support_name: string | null;
  created_at: string;
}

export type NotificationKind =
  | "query_raised"
  | "join_request"
  | "duplicate_found"
  | "birthday"
  | "remembrance"
  | "story_added"
  | "support_info"
  | "gentle_checkin"
  | "reply_received";

export interface NotificationRow {
  id: string;
  family_id: string;
  recipient_user_id: string | null;
  target_role: FamilyRole | null;
  kind: NotificationKind;
  title: string;
  body: string;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

export interface FamilyMemberRow {
  id: string;
  family_id: string;
  user_id: string;
  display_name: string;
  role: FamilyRole;
  phone_number: string | null;
  dob: string | null;
  is_deceased: boolean;
  hide_contact_from_members: boolean;
  preferred_lang: string;
  favorite_notes: string | null;
  created_at: string;
}

export interface MaskedFamilyMember
  extends Omit<FamilyMemberRow, "phone_number" | "dob"> {
  phone_number: string | null;
  dob: string | null;
  contact_hidden: boolean;
  can_call: boolean;
  is_self: boolean;
}

export interface JoinRequestRow {
  id: string;
  family_id: string;
  user_id: string;
  requested_name: string;
  requested_role: FamilyRole;
  status: "pending" | "approved" | "rejected";
  reviewed_by: string | null;
  created_at: string;
}

export interface TripRow {
  id: string;
  family_id: string;
  title: string;
  title_source: "ai_suggested" | "admin_edited";
  start_date: string | null;
  end_date: string | null;
  coarse_location: string | null;
  cover_photo_id: string | null;
  summary: string | null;
  created_at: string;
}

export interface PhotoRow {
  id: string;
  family_id: string;
  trip_id: string | null;
  canonical_uploader_id: string | null;
  storage_path: string;
  width: number | null;
  height: number | null;
  file_size_bytes: number | null;
  phash: string | null;
  taken_at: string | null;
  coarse_location: string | null;
  scene_caption: string | null;
  caption_status: ProcessingStatus;
  caption_error: string | null;
  processing_started_at: string | null;
  people_member_ids: string[];
  occasion: string | null;
  fuzzy_date: string | null;
  duplicate_of_photo_id: string | null;
  duplicate_distance: number | null;
  duplicate_status: DuplicateStatus;
  trashed_at: string | null;
  trash_expires_at: string | null;
  confirmed_at: string | null;
  confirmed_by: string | null;
  created_at: string;
}

export interface PhotoStoryRow {
  id: string;
  family_id: string;
  photo_id: string | null;
  trip_id: string | null;
  speaker_member_id: string | null;
  origin: "contributor" | "guest_reply";
  audio_path: string;
  duration_ms: number | null;
  source_lang: string;
  transcript_raw: string | null;
  transcript_clean: string | null;
  people: string[];
  occasion: string | null;
  fuzzy_date: string | null;
  transcription_status: ProcessingStatus;
  transcription_error: string | null;
  tags_status: ProcessingStatus;
  tags_error: string | null;
  segments_status: ProcessingStatus;
  processing_started_at: string | null;
  confirmed_at: string | null;
  confirmed_by: string | null;
  trashed_at: string | null;
  is_ai_audio?: boolean;
  is_sample?: boolean;
  follow_up_question?: string | null;
  created_at: string;
}

export interface AudioSegmentRow {
  id: string;
  family_id: string;
  story_id: string;
  start_ms: number;
  end_ms: number;
  text_snippet: string;
  summary_tag: string;
  keywords: string[];
  timestamp_source: TimestampSource;
  created_at: string;
}

export interface CombinedStorySummaryRow {
  id: string;
  family_id: string;
  photo_id: string | null;
  trip_id: string | null;
  combined_text: string;
  source_story_ids: string[];
  updated_at: string;
}

export interface FaceClusterRow {
  id: string;
  family_id: string;
  member_id: string | null;
  label_status: "unlabeled" | "suggested" | "confirmed";
  sample_photo_id: string | null;
  embedding_ref: string | null;
  created_at: string;
}

export interface PhotoFaceTagRow {
  id: string;
  family_id: string;
  photo_id: string;
  cluster_id: string | null;
  member_id: string | null;
  bbox_json: Record<string, number> | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
}

export interface QuestionRow {
  id: string;
  family_id: string;
  asker_member_id: string | null;
  target_member_id: string | null;
  question_text: string | null;
  question_audio_path: string | null;
  status: "open" | "answered";
  answer_story_id: string | null;
  prism_score: number | null;
  created_at: string;
}

export interface NudgeRow {
  id: string;
  family_id: string;
  recipient_member_id: string | null;
  nudge_type: NudgeType;
  ref_entity_id: string | null;
  title: string;
  body: string;
  scheduled_for: string;
  dismissed_at: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  family_id: string;
  actor_user_id: string | null;
  action: string;
  target_table: string | null;
  target_id: string | null;
  meta_json: Record<string, unknown> | null;
  created_at: string;
}

/* Hydrated API response shapes */
export interface HydratedStory extends PhotoStoryRow {
  audio_url: string | null;
  speaker_name: string;
  speaker_is_deceased: boolean;
  speaker_can_call: boolean;
  speaker_phone: string | null;
  segments: AudioSegmentRow[];
}

export interface HydratedPhoto extends PhotoRow {
  signed_url: string | null;
  credit_member_ids: string[];
  credit_names: string[];
  stories: HydratedStory[];
  combined_summary: CombinedStorySummaryRow | null;
}

export interface HydratedTrip extends TripRow {
  cover_url: string | null;
  photo_count: number;
  story_count: number;
}

export interface AskMatch {
  story_id: string;
  photo_id: string | null;
  photo_url: string | null;
  original_audio_url: string | null;
  translated_audio_url: string | null;
  transcript: string | null;
  matched_snippet: string | null;
  source_lang: string;
  start_ms: number;
  end_ms: number;
  matched_tag: string | null;
  timestamp_source: TimestampSource;
  speaker_name: string;
  speaker_member_id: string | null;
  is_deceased: boolean;
  is_ai_audio: boolean;
  is_sample: boolean;
  can_call: boolean;
  phone_number_if_allowed: string | null;
  audio_mode: "original" | "translated" | "sample";
  voice_label: "Original voice" | "Sample voice" | "Translated voice";
  caption: string | null;
  photo_story_count?: number;
}

export interface ShareCardPayload {
  story_id: string;
  photo_url: string | null;
  audio_url: string | null;
  quote: string;
  speaker_name: string;
  fuzzy_date: string | null;
  occasion: string | null;
  is_sample: boolean;
  voice_label: "Original voice" | "Sample voice";
  source_lang: string;
  duration_ms: number | null;
  expires_at: string;
}

export interface AskResponse {
  found: boolean;
  query_text: string;
  detected_lang: string;
  reply_lang?: string;
  one_line_answer: string | null;
  one_line_audio_url: string | null;
  topic_to_call: string | null;
  prism_checked: boolean;
  prism_score: number | null;
  matches: AskMatch[];
}

export interface ExportManifest {
  exported_at: string;
  family: {
    id: string;
    display_name: string;
    slug: string;
  };
  members: MaskedFamilyMember[];
  trips: TripRow[];
  photos: Array<PhotoRow & { download_url: string | null; credit_member_ids: string[] }>;
  stories: Array<PhotoStoryRow & { download_url: string | null; segments: AudioSegmentRow[] }>;
  combined_summaries: CombinedStorySummaryRow[];
  questions: QuestionRow[];
}

export interface ActiveFamilyContext {
  family: FamilyRow;
  member: FamilyMemberRow;
  all_memberships: Array<{
    family_id: string;
    family_name: string;
    family_slug: string;
    is_sandbox: boolean;
    role: FamilyRole;
    member_id: string;
    display_name: string;
    preferred_lang: string;
  }>;
}
