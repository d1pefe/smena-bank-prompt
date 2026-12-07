"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Braces,
  Check,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Lock,
  Pencil,
  RefreshCw,
  Save,
  Sparkles,
  Wand2,
} from "lucide-react";
import type {
  AIEnhanceResponse,
  CollectionRecord,
  PromptRecord,
  PromptType,
  PromptVisibility,
  TargetServiceId,
  TeacherTextBlocks,
  TeacherVisualBlocks,
  VisualFormatKind,
} from "@/types/prompt";
import {
  assemblePrompt,
  EMPTY_TEXT_BLOCKS,
  EMPTY_VISUAL_BLOCKS,
  extractVariablesFromPrompt,
  FORMAT_PRESETS,
  generatePromptSlug,
  getDefaultServiceForType,
  getServicesForType,
  GRADE_AUDIENCE_CHIPS,
  isTextBlocks,
  PEDAGOGICAL_CATEGORIES,
  scorePrompt,
  TEACHER_ROLE_PRESETS,
  TONE_PRESETS,
  VISUAL_FORMAT_PRESETS,
  VISUAL_STYLE_PRESETS,
} from "@/lib/prompt-engine";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { savePrompt } from "@/lib/supabase/queries";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";
import { VariablePreview } from "@/components/prompt/variable-preview";
import { QualityScorePanel } from "@/components/prompt/quality-score-panel";
import { cn } from "@/lib/utils";

const LOCAL_PROMPTS_KEY = "prompthub_teacher_prompts_v2";

interface PromptBuilderClientProps {
  initialPrompt: PromptRecord | null;
  isFork?: boolean;
  collections: CollectionRecord[];
  userId: string | null;
  supabaseConfigured: boolean;
}

function mapFormatToPromptType(format: VisualFormatKind | string): PromptType {
  if (format === "Учебное видео") return "video";
  if (format === "Интеллект-карта") return "mindmap";
  if (format === "Доступная среда") return "speech";
  return "image";
}

export function PromptBuilderClient({
  initialPrompt,
  isFork = false,
  collections,
  userId,
  supabaseConfigured,
}: PromptBuilderClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const editingId = !isFork && initialPrompt ? initialPrompt.id : undefined;
  const [resolvedEditId, setResolvedEditId] = useState<string | undefined>(
    editingId,
  );

  const [title, setTitle] = useState(
    initialPrompt
      ? isFork
        ? `${initialPrompt.title} (моя копия)`
        : initialPrompt.title
      : "",
  );
  const [description, setDescription] = useState(
    initialPrompt?.description ?? "",
  );
  const [promptType, setPromptType] = useState<PromptType>(
    initialPrompt?.type ?? "text",
  );
  const [selectedServices, setSelectedServices] = useState<TargetServiceId[]>(
    initialPrompt?.recommended_services?.length
      ? initialPrompt.recommended_services
      : [initialPrompt?.target_model ?? "gigachat"],
  );
  const [pedagogicalCategory, setPedagogicalCategory] = useState<string>(
    initialPrompt?.pedagogical_category || PEDAGOGICAL_CATEGORIES[0],
  );
  const [visibility, setVisibility] = useState<PromptVisibility>(
    isFork ? "private" : (initialPrompt?.visibility ?? "private"),
  );
  const [collectionId, setCollectionId] = useState<string>(
    initialPrompt?.collection_id ?? "",
  );
  const [tagsInput, setTagsInput] = useState(
    initialPrompt?.tags.join(", ") ?? "",
  );

  const [textBlocks, setTextBlocks] = useState<TeacherTextBlocks>(
    initialPrompt && initialPrompt.type === "text" && isTextBlocks(initialPrompt.blocks)
      ? { ...EMPTY_TEXT_BLOCKS, ...initialPrompt.blocks }
      : { ...EMPTY_TEXT_BLOCKS },
  );

  const [visualBlocks, setVisualBlocks] = useState<TeacherVisualBlocks>(
    initialPrompt && initialPrompt.type !== "text" && !isTextBlocks(initialPrompt.blocks)
      ? { ...EMPTY_VISUAL_BLOCKS, ...initialPrompt.blocks }
      : { ...EMPTY_VISUAL_BLOCKS },
  );

  const [manualMode, setManualMode] = useState(false);
  const [manualPrompt, setManualPrompt] = useState(
    initialPrompt?.compiled_prompt ?? "",
  );
  const [rightTab, setRightTab] = useState<"preview" | "raw">("preview");

  const [saving, setSaving] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [aiResult, setAiResult] = useState<AIEnhanceResponse | null>(null);

  useEffect(() => {
    if (initialPrompt || isFork) return;
    if (supabaseConfigured && userId) return;
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id");
    if (!idParam) return;
    try {
      const raw = localStorage.getItem(LOCAL_PROMPTS_KEY);
      if (!raw) return;
      const list = JSON.parse(raw) as PromptRecord[];
      const found = list.find((p) => p.id === idParam);
      if (!found) return;
      setResolvedEditId(found.id);
      setTitle(found.title);
      setDescription(found.description);
      setPromptType(found.type);
      setSelectedServices(
        found.recommended_services?.length
          ? found.recommended_services
          : [found.target_model],
      );
      setPedagogicalCategory(
        found.pedagogical_category || PEDAGOGICAL_CATEGORIES[0],
      );
      setVisibility(found.visibility);
      setCollectionId(found.collection_id ?? "");
      setTagsInput(found.tags.join(", "));
      if (found.type === "text" && isTextBlocks(found.blocks)) {
        setTextBlocks({ ...EMPTY_TEXT_BLOCKS, ...found.blocks });
      } else if (!isTextBlocks(found.blocks)) {
        setVisualBlocks({ ...EMPTY_VISUAL_BLOCKS, ...found.blocks });
      }
      setManualPrompt(found.compiled_prompt);
    } catch {
      // ignore
    }
  }, [initialPrompt, isFork, supabaseConfigured, userId]);

  const activeBlocks = promptType === "text" ? textBlocks : visualBlocks;

  const autoCompiled = useMemo(
    () => assemblePrompt(promptType, activeBlocks),
    [promptType, activeBlocks],
  );

  const compiledPrompt = manualMode ? manualPrompt : autoCompiled;

  useEffect(() => {
    if (!manualMode) {
      setManualPrompt(autoCompiled);
    }
  }, [autoCompiled, manualMode]);

  const extractedVars = useMemo(
    () =>
      extractVariablesFromPrompt(
        activeBlocks as unknown as Record<string, string | boolean | undefined>,
        compiledPrompt,
      ),
    [activeBlocks, compiledPrompt],
  );

  const primaryService: TargetServiceId =
    selectedServices[0] ?? getDefaultServiceForType(promptType);

  const scoreResult = useMemo(
    () =>
      scorePrompt({
        type: promptType,
        targetModel: primaryService,
        blocks: activeBlocks,
        compiledPrompt,
      }),
    [promptType, primaryService, activeBlocks, compiledPrompt],
  );

  const availableServices = useMemo(
    () => getServicesForType(promptType),
    [promptType],
  );

  function switchPromptType(nextType: PromptType) {
    if (nextType === promptType) return;
    setPromptType(nextType);
    const valid = getServicesForType(nextType).map((s) => s.id);
    const kept = selectedServices.filter((id) => valid.includes(id));
    setSelectedServices(
      kept.length > 0 ? kept : [getDefaultServiceForType(nextType)],
    );
    setManualMode(false);
  }

  function handleVisualFormatSelect(format: VisualFormatKind) {
    const nextType = mapFormatToPromptType(format);
    setVisualBlocks((prev) => ({ ...prev, visualFormat: format }));
    switchPromptType(nextType);
  }

  function toggleServiceSelection(id: TargetServiceId) {
    setSelectedServices((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  }

  function handleResetFromBlocks() {
    setManualMode(false);
    setManualPrompt(autoCompiled);
    toast({ title: "Текст запроса пересобран из полей", variant: "info" });
  }

  function appendPlaceholder(
    mode: "text" | "visual",
    key: string,
    token: string,
  ) {
    if (mode === "text") {
      setTextBlocks((prev) => {
        const cur = prev[key as keyof TeacherTextBlocks];
        const str = typeof cur === "string" ? cur : "";
        return {
          ...prev,
          [key]: str ? `${str} ${token}` : token,
        };
      });
    } else {
      setVisualBlocks((prev) => {
        const str = prev[key as keyof TeacherVisualBlocks] ?? "";
        return {
          ...prev,
          [key]: str ? `${str} ${token}` : token,
        };
      });
    }
  }

  function appendAudienceChip(chip: string) {
    setTextBlocks((prev) => {
      const current = prev.subjectAndGrade.trim();
      if (current.includes(chip)) return prev;
      return {
        ...prev,
        subjectAndGrade: current ? `${current}, ${chip}` : chip,
      };
    });
  }

  async function handleEnhanceWithAI() {
    if (!compiledPrompt.trim()) {
      toast({
        title: "Заполните хотя бы черновик",
        description: "Укажите цель или тему урока, чтобы методист-ИИ помог доработать запрос.",
        variant: "info",
      });
      return;
    }

    setEnhancing(true);
    try {
      const res = await fetch("/api/ai/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: promptType,
          targetModel: primaryService,
          blocks: activeBlocks,
          compiledPrompt,
        }),
      });

      const data = (await res.json()) as AIEnhanceResponse;

      if (!data.configured) {
        toast({
          title: "ИИ-помощник методиста не подключён",
          description:
            data.message ??
            "Добавьте OPENAI_API_KEY или GEMINI_API_KEY в .env.local.",
          variant: "info",
        });
        setAiResult(data);
        setAiDialogOpen(true);
        return;
      }

      if (!res.ok || !data.enhancedPrompt) {
        toast({
          title: "Не удалось улучшить запрос",
          description: data.message ?? "Проверьте настройки API-ключа.",
          variant: "error",
        });
        return;
      }

      setAiResult(data);
      setAiDialogOpen(true);
    } catch {
      toast({
        title: "Ошибка сети при обращении к /api/ai/enhance",
        variant: "error",
      });
    } finally {
      setEnhancing(false);
    }
  }

  function handleApplyAI() {
    if (!aiResult?.enhancedPrompt) return;

    if (aiResult.enhancedBlocks) {
      if (promptType === "text") {
        setTextBlocks((prev) => ({
          ...prev,
          ...(aiResult.enhancedBlocks as Partial<TeacherTextBlocks>),
        }));
        setManualMode(false);
      } else {
        setVisualBlocks((prev) => ({
          ...prev,
          ...(aiResult.enhancedBlocks as Partial<TeacherVisualBlocks>),
        }));
        setManualMode(false);
      }
    } else {
      setManualMode(true);
      setManualPrompt(aiResult.enhancedPrompt);
    }

    setAiDialogOpen(false);
    toast({ title: "Методическое улучшение применено" });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast({
        title: "Укажите название запроса",
        description: "Например: «План урока по окружающему миру, 2 класс».",
        variant: "error",
      });
      return;
    }

    if (!compiledPrompt.trim()) {
      toast({
        title: "Запрос не может быть пустым",
        description: "Заполните хотя бы одно поле конструктора.",
        variant: "error",
      });
      return;
    }

    const parsedTags = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    if (!supabaseConfigured || !userId) {
      if (supabaseConfigured && !userId) {
        toast({
          title: "Сохранено локально на этом устройстве",
          description: "Войдите в аккаунт, чтобы синхронизировать копилку в облаке.",
          variant: "info",
        });
      }

      try {
        const raw = localStorage.getItem(LOCAL_PROMPTS_KEY);
        const existing: PromptRecord[] = raw
          ? (JSON.parse(raw) as PromptRecord[])
          : [];
        const now = new Date().toISOString();

        if (resolvedEditId) {
          const updated = existing.map((item) =>
            item.id === resolvedEditId
              ? {
                  ...item,
                  title: title.trim(),
                  description: description.trim(),
                  type: promptType,
                  target_model: primaryService,
                  recommended_services: selectedServices,
                  pedagogical_category: pedagogicalCategory,
                  visibility,
                  collection_id: collectionId || null,
                  blocks: activeBlocks,
                  compiled_prompt: compiledPrompt,
                  variables: extractedVars,
                  quality_score: scoreResult.score,
                  tags: parsedTags,
                  updated_at: now,
                }
              : item,
          );
          localStorage.setItem(LOCAL_PROMPTS_KEY, JSON.stringify(updated));
        } else {
          const newPrompt: PromptRecord = {
            id: `local-${Date.now()}`,
            user_id: "local-demo",
            collection_id: collectionId || null,
            collection_name:
              collections.find((c) => c.id === collectionId)?.name ?? null,
            slug: generatePromptSlug(title),
            title: title.trim(),
            description: description.trim(),
            type: promptType,
            target_model: primaryService,
            recommended_services: selectedServices,
            pedagogical_category: pedagogicalCategory,
            visibility,
            is_favorite: false,
            blocks: activeBlocks,
            compiled_prompt: compiledPrompt,
            variables: extractedVars,
            quality_score: scoreResult.score,
            forked_from_id: isFork && initialPrompt ? initialPrompt.id : null,
            forks_count: 0,
            created_at: now,
            updated_at: now,
            tags: parsedTags,
          };
          localStorage.setItem(
            LOCAL_PROMPTS_KEY,
            JSON.stringify([newPrompt, ...existing]),
          );
        }

        if (!supabaseConfigured) {
          toast({ title: "Запрос сохранён в вашу копилку" });
        }
        router.push("/");
        router.refresh();
      } catch {
        toast({ title: "Ошибка локального сохранения", variant: "error" });
      }
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const saved = await savePrompt(supabase, userId, {
        id: resolvedEditId,
        title,
        description,
        type: promptType,
        targetModel: primaryService,
        recommendedServices: selectedServices,
        pedagogicalCategory,
        visibility,
        collectionId: collectionId || null,
        blocks: activeBlocks,
        compiledPrompt,
        variables: extractedVars,
        qualityScore: scoreResult.score,
        tags: parsedTags,
      });

      toast({
        title: resolvedEditId
          ? "Изменения сохранены"
          : "Запрос сохранён в вашу копилку",
        description:
          saved.visibility === "public"
            ? `Доступен коллегам по ссылке /p/${saved.slug}`
            : undefined,
      });
      router.push("/");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Проверьте подключение к Supabase";
      toast({
        title: "Не удалось сохранить запрос",
        description: msg,
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Верхняя панель конструктора */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/80">
        <div>
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-indigo-500" />
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {resolvedEditId
                ? "Редактирование педагогического запроса"
                : isFork
                  ? "Сохранение шаблона в свою копилку"
                  : "Конструктор запроса для учителя"}
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Для подстановки предмета или класса пишите{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-indigo-600 dark:bg-zinc-800 dark:text-indigo-400">
              {`{{предмет}}`}
            </code>{" "}
            или{" "}
            <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-indigo-600 dark:bg-zinc-800 dark:text-indigo-400">
              [укажи класс]
            </code>{" "}
            — форма заполнения появится справа автоматически.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleEnhanceWithAI}
            disabled={enhancing}
          >
            <Sparkles className="h-4 w-4 text-indigo-500" />
            {enhancing ? "Методист-ИИ проверяет..." : "Улучшить с методистом-ИИ"}
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Сохраняем..." : "Сохранить в копилку"}
          </Button>
        </div>
      </div>

      {/* Split-view */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Левая колонка */}
        <div className="space-y-5 lg:col-span-7">
          {/* Переключатель режима и метаданные */}
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => switchPromptType("text")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    promptType === "text"
                      ? "bg-white text-indigo-600 shadow-xs dark:bg-zinc-800 dark:text-indigo-400"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400",
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Педагогический текстовый запрос
                </button>
                <button
                  type="button"
                  onClick={() =>
                    switchPromptType(
                      promptType === "text" ? "image" : promptType,
                    )
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    promptType !== "text"
                      ? "bg-white text-violet-600 shadow-xs dark:bg-zinc-800 dark:text-violet-400"
                      : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400",
                  )}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Наглядность, видео, карты и ОВЗ
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setVisibility((prev) =>
                    prev === "private" ? "public" : "private",
                  )
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  visibility === "public"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                )}
              >
                {visibility === "public" ? (
                  <>
                    <Globe className="h-3.5 w-3.5" />
                    Доступен коллегам
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Только для себя
                  </>
                )}
              </button>
            </div>

            {/* Выбор рекомендованных сервисов ИИ */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Рекомендованные ИИ-сервисы (можно отметить несколько)
              </span>
              <div className="flex flex-wrap gap-2">
                {availableServices.map((service) => {
                  const active = selectedServices.includes(service.id);
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => toggleServiceSelection(service.id)}
                      className={cn(
                        "rounded-xl border px-3 py-1.5 text-left transition-all",
                        active
                          ? "border-indigo-500 bg-indigo-50 text-indigo-800 ring-1 ring-indigo-500/30 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-200"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300",
                      )}
                    >
                      <span className="text-xs font-semibold">{service.name}</span>
                      <span className="ml-1.5 text-[10px] opacity-70">
                        {service.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Название запроса *
                </span>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: План урока по биологии для 6 класса"
                  required
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Педагогический раздел
                </span>
                <select
                  value={pedagogicalCategory}
                  onChange={(e) => setPedagogicalCategory(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {PEDAGOGICAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Краткое описание (для чего пригодится)
                </span>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Например: 3 этапа урока, 2 активности и итоговое задание"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Папка в копилке
                </span>
                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="">Без папки</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Метки (через запятую)
              </span>
              <Input
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="план урока, 5 класс, овз, родительский чат"
              />
            </label>
          </div>

          {/* Блоки конструктора */}
          <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {promptType === "text"
                  ? "Шаг за шагом: параметры педагогического запроса"
                  : "Параметры наглядности, видео, интеллект-карты или ОВЗ"}
              </h2>
            </div>

            {promptType === "text" ? (
              <div className="space-y-5">
                {/* 1. Роль педагога */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    1. Роль педагога (от чьего лица работает нейросеть)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {TEACHER_ROLE_PRESETS.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() =>
                          setTextBlocks((prev) => ({
                            ...prev,
                            teacherRole: role,
                          }))
                        }
                        className={cn(
                          "rounded-lg border px-2 py-1 text-[11px] transition-colors",
                          textBlocks.teacherRole === role
                            ? "border-indigo-500 bg-indigo-50 font-medium text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                        )}
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={textBlocks.teacherRole}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        teacherRole: e.target.value,
                      }))
                    }
                    placeholder="Или впишите свою роль, например: Учитель биологии со стажем"
                  />
                </div>

                {/* 2. Предмет и класс + ОВЗ */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      2. Предмет / направление и класс / аудитория
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        appendPlaceholder("text", "subjectAndGrade", "{{предмет}}, {{класс}}")
                      }
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                    >
                      <Braces className="h-3 w-3" />
                      +{`{{предмет}}, {{класс}}`}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {GRADE_AUDIENCE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => appendAudienceChip(chip)}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={textBlocks.subjectAndGrade}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        subjectAndGrade: e.target.value,
                      }))
                    }
                    placeholder="Например: Окружающий мир, 2 класс или Родительский чат 7А"
                  />

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={textBlocks.hasOvz}
                      onChange={(e) =>
                        setTextBlocks((prev) => ({
                          ...prev,
                          hasOvz: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-zinc-300 text-indigo-600"
                    />
                    <span>Учитывать особенности учеников с ОВЗ / РАС</span>
                  </label>

                  <Input
                    value={textBlocks.studentFeatures}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        studentFeatures: e.target.value,
                      }))
                    }
                    placeholder="Особенности учеников (по желанию): разный темп, дети с РАС, подготовка к ОГЭ..."
                  />
                </div>

                {/* 3. Цель и задача */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      3. Цель и учебная / рабочая задача *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        appendPlaceholder("text", "goalAndTask", "{{тема}}")
                      }
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400"
                    >
                      <Braces className="h-3 w-3" />
                      +{`{{тема}}`}
                    </button>
                  </div>
                  <Textarea
                    rows={3}
                    value={textBlocks.goalAndTask}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        goalAndTask: e.target.value,
                      }))
                    }
                    placeholder="Что именно нужно создать? Например: Разработай план урока по теме «{{тема}}» с игровыми заданиями."
                  />
                </div>

                {/* 4. Обязательные элементы и структура */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    4. Обязательные элементы и структура
                  </label>
                  <Textarea
                    rows={2}
                    value={textBlocks.structureAndElements}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        structureAndElements: e.target.value,
                      }))
                    }
                    placeholder="Например: 3 этапа урока, 2 формы групповой активности, 1 итоговое задание и критерии оценки"
                  />
                </div>

                {/* 5. Формат результата и объём */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    5. Формат результата и объём
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {FORMAT_PRESETS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() =>
                          setTextBlocks((prev) => ({
                            ...prev,
                            formatAndLength: fmt,
                          }))
                        }
                        className={cn(
                          "rounded-lg border px-2 py-1 text-[11px] transition-colors",
                          textBlocks.formatAndLength === fmt
                            ? "border-indigo-500 bg-indigo-50 font-medium text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                        )}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={textBlocks.formatAndLength}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        formatAndLength: e.target.value,
                      }))
                    }
                    placeholder="Таблица, план из 8 пунктов, пост до 180 слов, сценарий на 40 минут..."
                  />
                </div>

                {/* 6. Тон общения */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    6. Тон общения
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {TONE_PRESETS.map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() =>
                          setTextBlocks((prev) => ({ ...prev, tone }))
                        }
                        className={cn(
                          "rounded-lg border px-2 py-1 text-[11px] transition-colors",
                          textBlocks.tone === tone
                            ? "border-indigo-500 bg-indigo-50 font-medium text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                        )}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>
                  <Input
                    value={textBlocks.tone}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        tone: e.target.value,
                      }))
                    }
                    placeholder="Методический, увлекательный для детей, искренний для родителей..."
                  />
                </div>

                {/* 7. Чего избегать */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    7. Чего избегать (ограничения)
                  </label>
                  <Textarea
                    rows={2}
                    value={textBlocks.avoid}
                    onChange={(e) =>
                      setTextBlocks((prev) => ({
                        ...prev,
                        avoid: e.target.value,
                      }))
                    }
                    placeholder="Например: без канцеляризмов, сложных терминов и нотаций"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* 1. Формат наглядности */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    1. Формат материала
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {VISUAL_FORMAT_PRESETS.map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleVisualFormatSelect(fmt)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                          visualBlocks.visualFormat === fmt
                            ? "border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-500 dark:bg-violet-950/50 dark:text-violet-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                        )}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Учебная тема или сюжет */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      2. Учебная тема или сюжет *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        appendPlaceholder("visual", "topicOrPlot", "{{тема}}")
                      }
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-violet-600 hover:bg-violet-50 dark:text-violet-400"
                    >
                      <Braces className="h-3 w-3" />
                      +{`{{тема}}`}
                    </button>
                  </div>
                  <Textarea
                    rows={3}
                    value={visualBlocks.topicOrPlot}
                    onChange={(e) =>
                      setVisualBlocks((prev) => ({
                        ...prev,
                        topicOrPlot: e.target.value,
                      }))
                    }
                    placeholder="Например: Герои рассказа «Каштанка», закон Ома, Здоровый образ жизни или озвучка текста для ОВЗ"
                  />
                </div>

                {/* 3. Визуальный стиль */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    3. Стиль и формат подачи
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {VISUAL_STYLE_PRESETS.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setVisualBlocks((prev) => ({
                            ...prev,
                            visualStyle: st,
                          }))
                        }
                        className={cn(
                          "rounded-lg border px-2 py-1 text-[11px] transition-colors",
                          visualBlocks.visualStyle === st
                            ? "border-violet-500 bg-violet-50 font-medium text-violet-700 dark:border-violet-500 dark:bg-violet-950/60 dark:text-violet-300"
                            : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400",
                        )}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    value={visualBlocks.visualStyle}
                    onChange={(e) =>
                      setVisualBlocks((prev) => ({
                        ...prev,
                        visualStyle: e.target.value,
                      }))
                    }
                    placeholder="Например: Живопись в стиле Репина, образовательный комикс, 3D-персонаж, ветки интеллект-карты..."
                  />
                </div>

                {/* 4. Возрастная уместность и детали */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    4. Возрастная уместность, школьный контекст и детали
                  </label>
                  <Textarea
                    rows={2}
                    value={visualBlocks.ageAndDetails}
                    onChange={(e) =>
                      setVisualBlocks((prev) => ({
                        ...prev,
                        ageAndDetails: e.target.value,
                      }))
                    }
                    placeholder="Например: Для 5 класса, светлая палитра, крупные понятные образы или 5 веток карты"
                  />
                </div>

                {/* 5. Чего избегать */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                    5. Чего избегать
                  </label>
                  <Textarea
                    rows={2}
                    value={visualBlocks.avoid}
                    onChange={(e) =>
                      setVisualBlocks((prev) => ({
                        ...prev,
                        avoid: e.target.value,
                      }))
                    }
                    placeholder="Например: без искажённого текста на картинке, без лишних мелких деталей"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Правая колонка: Sticky превью и скоринг */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-5 lg:sticky lg:top-20">
            <QualityScorePanel result={scoreResult} />

            <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
                  <button
                    type="button"
                    onClick={() => setRightTab("preview")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium",
                      rightTab === "preview"
                        ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-500",
                    )}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Готовый запрос
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRightTab("raw");
                      setManualMode(true);
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium",
                      rightTab === "raw"
                        ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-500",
                    )}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Свой текст
                  </button>
                </div>

                {manualMode && (
                  <button
                    type="button"
                    onClick={handleResetFromBlocks}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Собрать заново из полей
                  </button>
                )}
              </div>

              {rightTab === "preview" ? (
                <VariablePreview compiledPrompt={compiledPrompt} compact />
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Можно вручную подправить итоговый текст. Подстановки{" "}
                    <code>{`{{предмет}}`}</code> и <code>{`[класс]`}</code>{" "}
                    продолжат работать во вкладке «Готовый запрос».
                  </p>
                  <Textarea
                    rows={14}
                    value={manualPrompt}
                    onChange={(e) => {
                      setManualMode(true);
                      setManualPrompt(e.target.value);
                    }}
                    className="text-xs leading-relaxed"
                    placeholder="Текст вашего запроса..."
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Модалка «Было / Стало» от методиста-ИИ */}
      <Modal
        open={aiDialogOpen}
        onClose={() => setAiDialogOpen(false)}
        title={
          aiResult?.configured
            ? "Рекомендация методиста-ИИ: Было / Стало"
            : "Требуется настройка ключа для ИИ-помощника"
        }
        description={
          aiResult?.configured
            ? "Проверьте предложенный вариант и решите, применять ли изменения"
            : "Весь конструктор, шаблоны, подстановки и проверка качества работают автономно."
        }
        maxWidthClassName="max-w-4xl"
      >
        {aiResult && !aiResult.configured ? (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-medium">{aiResult.message}</p>
              <p className="mt-2 text-xs leading-relaxed opacity-90">
                Добавьте в файл <code className="font-mono">.env.local</code>{" "}
                ключ <code className="font-mono">OPENAI_API_KEY</code> или{" "}
                <code className="font-mono">GEMINI_API_KEY</code> и перезапустите
                сервер.
              </p>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setAiDialogOpen(false)}>
                Понятно
              </Button>
            </div>
          </div>
        ) : (
          aiResult?.enhancedPrompt && (
            <div className="space-y-4">
              {aiResult.rationale && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                  <p className="font-semibold">Комментарий методиста:</p>
                  <p className="mt-1">{aiResult.rationale}</p>
                  {aiResult.improvements && aiResult.improvements.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {aiResult.improvements.map((imp, idx) => (
                        <Badge key={idx} variant="indigo">
                          {imp}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-zinc-500 uppercase">
                    Было
                  </span>
                  <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs whitespace-pre-wrap text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                    {compiledPrompt}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 uppercase dark:text-emerald-400">
                    <ArrowRight className="h-3.5 w-3.5" />
                    Стало
                  </span>
                  <div className="max-h-72 overflow-y-auto rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 text-xs whitespace-pre-wrap text-zinc-800 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-zinc-200">
                    {aiResult.enhancedPrompt}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setAiDialogOpen(false)}
                >
                  Оставить мой вариант
                </Button>
                <Button type="button" variant="primary" onClick={handleApplyAI}>
                  <Check className="h-4 w-4" />
                  Применить улучшение
                </Button>
              </div>
            </div>
          )
        )}
      </Modal>
    </form>
  );
}
