export type PromptType = "text" | "image" | "video" | "mindmap" | "speech";

export type TargetServiceId =
  | "deepseek"
  | "diffit"
  | "gemini"
  | "gigachat"
  | "magicschool"
  | "monica"
  | "qwen"
  | "supa"
  | "twee"
  | "yandexgpt"
  | "flyvi"
  | "leonardo"
  | "kandinsky"
  | "shedevrum"
  | "soundtype"
  | "freetts"
  | "clipchamp";

export type TargetModel = TargetServiceId;

export type PromptVisibility = "private" | "public";

export type VisualFormatKind =
  | "Иллюстрация"
  | "Обложка"
  | "Логотип"
  | "Комикс"
  | "Учебное видео"
  | "Интеллект-карта"
  | "Доступная среда";

export interface TeacherTextBlocks {
  teacherRole: string;
  subjectAndGrade: string;
  studentFeatures: string;
  hasOvz: boolean;
  goalAndTask: string;
  structureAndElements: string;
  formatAndLength: string;
  tone: string;
  avoid: string;
}

export interface TeacherVisualBlocks {
  visualFormat: VisualFormatKind | string;
  topicOrPlot: string;
  visualStyle: string;
  ageAndDetails: string;
  avoid: string;
}

export type PromptBlocks = TeacherTextBlocks | TeacherVisualBlocks;

export type QualityLevel = "draft" | "basic" | "strong" | "ideal";

export interface ScoreCheckItem {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  hint?: string;
}

export interface VariableSyntaxDiagnostic {
  validVariables: string[];
  unclosedCount: number;
  emptyBracesCount: number;
  hasSyntaxIssues: boolean;
}

export interface PromptScoreResult {
  score: number;
  level: QualityLevel;
  label: string;
  checklist: ScoreCheckItem[];
  suggestions: string[];
  variableDiagnostic: VariableSyntaxDiagnostic;
}

export interface CollectionRecord {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface PromptRecord {
  id: string;
  user_id: string;
  collection_id: string | null;
  slug: string;
  title: string;
  description: string;
  type: PromptType;
  target_model: TargetServiceId;
  recommended_services: TargetServiceId[];
  pedagogical_category: string;
  visibility: PromptVisibility;
  is_favorite: boolean;
  blocks: TeacherTextBlocks | TeacherVisualBlocks;
  compiled_prompt: string;
  variables: string[];
  quality_score: number;
  forked_from_id: string | null;
  forks_count: number;
  created_at: string;
  updated_at: string;
  tags: string[];
  collection_name?: string | null;
}

export interface AIEnhanceRequest {
  type: PromptType;
  targetModel: TargetServiceId;
  blocks: TeacherTextBlocks | TeacherVisualBlocks;
  compiledPrompt: string;
}

export interface AIEnhanceResponse {
  configured: boolean;
  provider?: "openai" | "gemini";
  enhancedPrompt?: string;
  enhancedBlocks?: Partial<TeacherTextBlocks> | Partial<TeacherVisualBlocks>;
  rationale?: string;
  improvements?: string[];
  message?: string;
}
