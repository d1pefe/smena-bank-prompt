"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Folder,
  FolderPlus,
  Globe,
  HelpCircle,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import type {
  CollectionRecord,
  PromptRecord,
  PromptType,
  PromptVisibility,
  TargetServiceId,
} from "@/types/prompt";
import { AI_SERVICES, PROMPT_TYPES } from "@/lib/prompt-engine";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createCollection,
  deleteCollection,
  deletePrompt,
  renameCollection,
  togglePromptFavorite,
  togglePromptVisibility,
} from "@/lib/supabase/queries";
import { DEMO_COLLECTIONS, DEMO_PROMPTS } from "@/lib/demo-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";
import { PromptCard } from "@/components/library/prompt-card";
import { VariablePreview } from "@/components/prompt/variable-preview";
import {
  QualityMiniBadge,
  ServiceListBadges,
} from "@/components/prompt/model-badge";
import { cn } from "@/lib/utils";

const LOCAL_PROMPTS_KEY = "prompthub_teacher_prompts_v2";
const LOCAL_COLLECTIONS_KEY = "prompthub_teacher_collections_v2";

interface VaultClientProps {
  initialPrompts: PromptRecord[];
  initialCollections: CollectionRecord[];
  userId: string | null;
  supabaseConfigured: boolean;
}

export function VaultClient({
  initialPrompts,
  initialCollections,
  userId,
  supabaseConfigured,
}: VaultClientProps) {
  const { toast } = useToast();
  const isLocalDemo = !supabaseConfigured || !userId;

  const [prompts, setPrompts] = useState<PromptRecord[]>(initialPrompts);
  const [collections, setCollections] =
    useState<CollectionRecord[]>(initialCollections);
  const [hydrated, setHydrated] = useState(!isLocalDemo);

  const [showOnboarding, setShowOnboarding] = useState(true);
  const [selectedCollection, setSelectedCollection] = useState<
    "all" | "favorites" | string
  >("all");
  const [typeFilter, setTypeFilter] = useState<"all" | PromptType>("all");
  const [serviceFilter, setServiceFilter] = useState<"all" | TargetServiceId>(
    "all",
  );
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState<PromptRecord | null>(null);

  const [newColOpen, setNewColOpen] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renamingColName, setRenamingColName] = useState("");

  useEffect(() => {
    if (!isLocalDemo) {
      setPrompts(initialPrompts);
      setCollections(initialCollections);
      setHydrated(true);
      return;
    }

    // Если Supabase уже подключён, приоритет отдаём реальным публичным данным из БД
    if (supabaseConfigured && initialPrompts.length > 0) {
      setPrompts(initialPrompts);
      setCollections(initialCollections);
      setHydrated(true);
      return;
    }

    try {
      const savedPrompts = localStorage.getItem(LOCAL_PROMPTS_KEY);
      const savedCols = localStorage.getItem(LOCAL_COLLECTIONS_KEY);
      if (savedPrompts) {
        setPrompts(JSON.parse(savedPrompts) as PromptRecord[]);
      } else {
        setPrompts(initialPrompts.length > 0 ? initialPrompts : DEMO_PROMPTS);
      }
      if (savedCols) {
        setCollections(JSON.parse(savedCols) as CollectionRecord[]);
      } else {
        setCollections(
          initialCollections.length > 0 ? initialCollections : DEMO_COLLECTIONS,
        );
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }
  }, [isLocalDemo, supabaseConfigured, initialPrompts, initialCollections]);

  function persistLocal(
    nextPrompts: PromptRecord[],
    nextCollections: CollectionRecord[],
  ) {
    if (!isLocalDemo) return;
    try {
      localStorage.setItem(LOCAL_PROMPTS_KEY, JSON.stringify(nextPrompts));
      localStorage.setItem(
        LOCAL_COLLECTIONS_KEY,
        JSON.stringify(nextCollections),
      );
    } catch {
      // ignore
    }
  }

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of prompts) {
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18)
      .map(([name]) => name);
  }, [prompts]);

  const filteredPrompts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prompts.filter((p) => {
      if (selectedCollection === "favorites" && !p.is_favorite) return false;
      if (
        selectedCollection !== "all" &&
        selectedCollection !== "favorites" &&
        p.collection_id !== selectedCollection
      ) {
        return false;
      }
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (serviceFilter !== "all") {
        const services = p.recommended_services ?? [p.target_model];
        if (!services.includes(serviceFilter) && p.target_model !== serviceFilter) {
          return false;
        }
      }
      if (tagFilter && !p.tags.includes(tagFilter)) return false;
      if (q) {
        const matches =
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.pedagogical_category.toLowerCase().includes(q) ||
          p.compiled_prompt.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [
    prompts,
    selectedCollection,
    typeFilter,
    serviceFilter,
    tagFilter,
    searchQuery,
  ]);

  async function handleQuickCopy(prompt: PromptRecord) {
    if (prompt.variables.length > 0) {
      setPreviewPrompt(prompt);
      return;
    }
    try {
      await navigator.clipboard.writeText(prompt.compiled_prompt);
      setCopiedId(prompt.id);
      toast({ title: "Запрос скопирован в буфер обмена" });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast({ title: "Не удалось скопировать", variant: "error" });
    }
  }

  async function handleToggleFavorite(prompt: PromptRecord) {
    const nextFav = !prompt.is_favorite;
    const next = prompts.map((p) =>
      p.id === prompt.id ? { ...p, is_favorite: nextFav } : p,
    );
    setPrompts(next);
    persistLocal(next, collections);

    if (!isLocalDemo) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        try {
          await togglePromptFavorite(supabase, prompt.id, nextFav);
        } catch {
          toast({ title: "Ошибка обновления избранного", variant: "error" });
        }
      }
    }
  }

  async function handleToggleVisibility(prompt: PromptRecord) {
    const nextVis: PromptVisibility =
      prompt.visibility === "public" ? "private" : "public";
    const next = prompts.map((p) =>
      p.id === prompt.id ? { ...p, visibility: nextVis } : p,
    );
    setPrompts(next);
    persistLocal(next, collections);

    if (!isLocalDemo) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        try {
          await togglePromptVisibility(supabase, prompt.id, nextVis);
        } catch {
          toast({ title: "Ошибка смены доступа", variant: "error" });
          return;
        }
      }
    }

    toast({
      title:
        nextVis === "public"
          ? "Запрос открыт коллегам по ссылке"
          : "Запрос скрыт в личную копилку",
    });
  }

  async function handleCopyShareLink(prompt: PromptRecord) {
    const url = `${window.location.origin}/p/${prompt.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "Ссылка для коллег скопирована",
        description: `/p/${prompt.slug}`,
      });
    } catch {
      toast({ title: "Не удалось скопировать ссылку", variant: "error" });
    }
  }

  async function handleDeletePrompt(prompt: PromptRecord) {
    const next = prompts.filter((p) => p.id !== prompt.id);
    setPrompts(next);
    persistLocal(next, collections);

    if (!isLocalDemo) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        try {
          await deletePrompt(supabase, prompt.id);
        } catch {
          toast({ title: "Не удалось удалить запрос", variant: "error" });
          return;
        }
      }
    }
    toast({ title: "Запрос удалён" });
  }

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;

    if (isLocalDemo) {
      const now = new Date().toISOString();
      const created: CollectionRecord = {
        id: `col-${Date.now()}`,
        user_id: "local-demo",
        name: trimmed,
        description: "",
        color: "#4f46e5",
        created_at: now,
        updated_at: now,
      };
      const nextCols = [...collections, created];
      setCollections(nextCols);
      persistLocal(prompts, nextCols);
      setNewColName("");
      setNewColOpen(false);
      toast({ title: `Папка «${trimmed}» создана` });
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase || !userId) return;
    try {
      const created = await createCollection(supabase, userId, {
        name: trimmed,
      });
      setCollections((prev) => [...prev, created]);
      setNewColName("");
      setNewColOpen(false);
      toast({ title: `Папка «${trimmed}» создана` });
    } catch {
      toast({ title: "Ошибка создания папки", variant: "error" });
    }
  }

  async function handleRenameCollection(id: string) {
    const trimmed = renamingColName.trim();
    if (!trimmed) {
      setRenamingColId(null);
      return;
    }

    const nextCols = collections.map((c) =>
      c.id === id ? { ...c, name: trimmed } : c,
    );
    const nextPrompts = prompts.map((p) =>
      p.collection_id === id ? { ...p, collection_name: trimmed } : p,
    );
    setCollections(nextCols);
    setPrompts(nextPrompts);
    persistLocal(nextPrompts, nextCols);
    setRenamingColId(null);

    if (!isLocalDemo) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        try {
          await renameCollection(supabase, id, trimmed);
        } catch {
          toast({ title: "Не удалось переименовать", variant: "error" });
        }
      }
    }
  }

  async function handleDeleteCollection(id: string) {
    const nextCols = collections.filter((c) => c.id !== id);
    const nextPrompts = prompts.map((p) =>
      p.collection_id === id
        ? { ...p, collection_id: null, collection_name: null }
        : p,
    );
    setCollections(nextCols);
    setPrompts(nextPrompts);
    if (selectedCollection === id) setSelectedCollection("all");
    persistLocal(nextPrompts, nextCols);

    if (!isLocalDemo) {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        try {
          await deleteCollection(supabase, id);
        } catch {
          toast({ title: "Не удалось удалить папку", variant: "error" });
        }
      }
    }
    toast({ title: "Папка удалена" });
  }

  return (
    <div className="space-y-5">
      {/* Приветственный заголовок */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/70">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            {userId
              ? "Моя педагогическая копилка"
              : "ПромптХаб для учителя"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Практическая библиотека готовых запросов к ИИ для уроков,
            воспитательной работы, документации и инклюзивной среды.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/services">
            <Button variant="outline" size="md">
              <Bot className="h-4 w-4" />
              Сервисы ИИ
            </Button>
          </Link>
          <Link href="/explore">
            <Button variant="outline" size="md">
              <BookOpen className="h-4 w-4" />
              Каталог промптов
            </Button>
          </Link>
          <Link href="/builder">
            <Button variant="primary" size="md">
              <Wand2 className="h-4 w-4" />
              Собрать запрос
            </Button>
          </Link>
        </div>
      </div>

      {/* Подсказка для новичков: Как пользоваться за 3 шага */}
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/60 p-4 dark:border-indigo-900/50 dark:from-indigo-950/30 dark:via-zinc-900 dark:to-emerald-950/20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <HelpCircle className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Как пользоваться за 3 простых шага (даже без опыта работы с ИИ)</span>
          </div>
          <button
            type="button"
            onClick={() => setShowOnboarding((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-white/70 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            {showOnboarding ? (
              <>
                Свернуть <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Показать <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        {showOnboarding && (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-900/80">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                1
              </span>
              <p className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Выберите готовый шаблон
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Откройте подходящую папку слева или создайте свой запрос в
                конструкторе с подсказками методиста.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-900/80">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                2
              </span>
              <p className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Подставьте предмет и класс
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Нажмите «Подставить» на карточке и введите ваш предмет, тему или
                класс — текст обновится автоматически.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3 dark:border-zinc-800 dark:bg-zinc-900/80">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
                3
              </span>
              <p className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Скопируйте и вставьте в нейросеть
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                На карточке сразу указаны подходящие сервисы (GigaChat,
                YandexGPT, Kandinsky, Monica и др.).
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Левая панель папок */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                Разделы работы
              </span>
              <button
                type="button"
                onClick={() => setNewColOpen(true)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Папка
              </button>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSelectedCollection("all")}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  selectedCollection === "all"
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
                )}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Все запросы
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  {prompts.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedCollection("favorites")}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  selectedCollection === "favorites"
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
                )}
              >
                <span className="flex items-center gap-2">
                  <Star className="h-4 w-4" />
                  Избранное
                </span>
                <span className="font-mono text-xs text-zinc-400">
                  {prompts.filter((p) => p.is_favorite).length}
                </span>
              </button>
            </div>

            <div className="my-3 border-t border-zinc-100 dark:border-zinc-800" />

            <div className="space-y-1">
              {collections.length === 0 ? (
                <p className="px-2 py-2 text-xs text-zinc-400">
                  Папок пока нет. Создайте первую папку для своих уроков.
                </p>
              ) : (
                collections.map((col) => {
                  const count = prompts.filter(
                    (p) => p.collection_id === col.id,
                  ).length;

                  if (renamingColId === col.id) {
                    return (
                      <div key={col.id} className="flex items-center gap-1 p-1">
                        <Input
                          value={renamingColName}
                          onChange={(e) => setRenamingColName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRenameCollection(col.id);
                            if (e.key === "Escape") setRenamingColId(null);
                          }}
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleRenameCollection(col.id)}
                          className="h-7 w-7"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        </Button>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={col.id}
                      className={cn(
                        "group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors",
                        selectedCollection === col.id
                          ? "bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                          : "text-zinc-600 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:bg-zinc-800/60",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCollection(col.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <Folder
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: col.color || "#4f46e5" }}
                        />
                        <span className="line-clamp-2">{col.name}</span>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <span className="mr-1 font-mono text-[11px] text-zinc-400">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingColId(col.id);
                            setRenamingColName(col.name);
                          }}
                          className="hidden rounded p-1 text-zinc-400 group-hover:inline-flex hover:text-zinc-700 dark:hover:text-zinc-200"
                          title="Переименовать"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCollection(col.id)}
                          className="hidden rounded p-1 text-zinc-400 group-hover:inline-flex hover:text-red-500"
                          title="Удалить папку"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {allTags.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Темы и метки
                </span>
                {tagFilter && (
                  <button
                    type="button"
                    onClick={() => setTagFilter(null)}
                    className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Сбросить
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setTagFilter((prev) => (prev === tag ? null : tag))
                    }
                    className={cn(
                      "rounded-md px-2 py-1 text-xs transition-colors",
                      tagFilter === tag
                        ? "bg-indigo-600 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700",
                    )}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Основная область */}
        <section className="space-y-4 lg:col-span-9">
          <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по предмету, классу, задаче или ключевому слову..."
                  className="pl-9"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute top-2.5 right-2.5 text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <select
                value={serviceFilter}
                onChange={(e) =>
                  setServiceFilter(e.target.value as "all" | TargetServiceId)
                }
                aria-label="Фильтр по сервису ИИ"
                className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <option value="all">Все сервисы ИИ</option>
                {AI_SERVICES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Фильтр по 5 педагогическим направлениям */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  typeFilter === "all"
                    ? "bg-indigo-600 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300",
                )}
              >
                Все форматы
              </button>
              {PROMPT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTypeFilter(t.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    typeFilter === t.id
                      ? "bg-indigo-600 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {!hydrated ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ))}
            </div>
          ) : filteredPrompts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
              <Sparkles className="h-8 w-8 text-indigo-500" />
              <h3 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Запросы не найдены
              </h3>
              <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                {prompts.length === 0
                  ? "В вашей личной копилке пока пусто. Откройте «Каталог промптов» и сохраните понравившиеся шаблоны себе, либо соберите новый запрос в конструкторе."
                  : "Попробуйте очистить строку поиска или сбросить выбранные фильтры."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {prompts.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSelectedCollection("all");
                      setTypeFilter("all");
                      setServiceFilter("all");
                      setTagFilter(null);
                      setSearchQuery("");
                    }}
                  >
                    Сбросить фильтры
                  </Button>
                )}
                <Link href="/explore">
                  <Button variant="secondary">Открыть каталог</Button>
                </Link>
                <Link href="/builder">
                  <Button variant="primary">
                    <Plus className="h-4 w-4" />
                    Создать запрос
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredPrompts.map((prompt) => (
                <PromptCard
                  key={prompt.id}
                  prompt={prompt}
                  isOwner={
                    Boolean(userId && prompt.user_id === userId) || isLocalDemo
                  }
                  copiedId={copiedId}
                  onOpenPreview={(p) => setPreviewPrompt(p)}
                  onQuickCopy={handleQuickCopy}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleVisibility={handleToggleVisibility}
                  onCopyShareLink={handleCopyShareLink}
                  onDelete={handleDeletePrompt}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Модалка создания папки */}
      <Modal
        open={newColOpen}
        onClose={() => setNewColOpen(false)}
        title="Новая папка в копилке"
        description="Например: «5 класс Биология» или «Классное руководство»"
        maxWidthClassName="max-w-md"
      >
        <form onSubmit={handleCreateCollection} className="space-y-4">
          <Input
            autoFocus
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Название папки..."
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setNewColOpen(false)}
            >
              Отмена
            </Button>
            <Button type="submit" variant="primary">
              Создать папку
            </Button>
          </div>
        </form>
      </Modal>

      {/* Модалка просмотра и быстрой подстановки */}
      <Modal
        open={Boolean(previewPrompt)}
        onClose={() => setPreviewPrompt(null)}
        title={previewPrompt?.title}
        description={previewPrompt?.description}
        maxWidthClassName="max-w-3xl"
      >
        {previewPrompt && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <ServiceListBadges
                  services={
                    previewPrompt.recommended_services?.length > 0
                      ? previewPrompt.recommended_services
                      : [previewPrompt.target_model]
                  }
                  max={4}
                />
                <QualityMiniBadge score={previewPrompt.quality_score} />
                <span className="inline-flex items-center gap-1 text-xs text-zinc-500">
                  {previewPrompt.visibility === "public" ? (
                    <>
                      <Globe className="h-3.5 w-3.5 text-emerald-500" />
                      Открыт коллегам
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Личный
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {previewPrompt.visibility === "public" && (
                  <Link href={`/p/${previewPrompt.slug}`}>
                    <Button size="sm" variant="outline">
                      Открыть карточку
                    </Button>
                  </Link>
                )}
                {(Boolean(userId && previewPrompt.user_id === userId) ||
                  isLocalDemo) && (
                  <Link href={`/builder?id=${previewPrompt.id}`}>
                    <Button size="sm" variant="secondary">
                      Изменить в конструкторе
                    </Button>
                  </Link>
                )}
              </div>
            </div>

            <VariablePreview compiledPrompt={previewPrompt.compiled_prompt} />
          </div>
        )}
      </Modal>
    </div>
  );
}
