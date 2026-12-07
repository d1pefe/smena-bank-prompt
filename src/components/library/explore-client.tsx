"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, Sparkles, Wand2, X } from "lucide-react";
import type { PromptRecord, PromptType, TargetServiceId } from "@/types/prompt";
import {
  AI_SERVICES,
  PEDAGOGICAL_CATEGORIES,
  PROMPT_TYPES,
} from "@/lib/prompt-engine";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PromptCard } from "@/components/library/prompt-card";
import { VariablePreview } from "@/components/prompt/variable-preview";
import { useToast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/utils";

interface ExploreClientProps {
  prompts: PromptRecord[];
  initialServiceFilter?: string;
}

export function ExploreClient({
  prompts,
  initialServiceFilter,
}: ExploreClientProps) {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | PromptType>("all");
  const [serviceFilter, setServiceFilter] = useState<"all" | TargetServiceId>(
    (initialServiceFilter as TargetServiceId) || "all",
  );
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState<PromptRecord | null>(null);

  useEffect(() => {
    if (initialServiceFilter) {
      setServiceFilter(initialServiceFilter as TargetServiceId);
    }
  }, [initialServiceFilter]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of prompts) {
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([name]) => name);
  }, [prompts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prompts.filter((p) => {
      if (
        categoryFilter !== "all" &&
        p.pedagogical_category !== categoryFilter &&
        p.collection_name !== categoryFilter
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
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.pedagogical_category.toLowerCase().includes(q) ||
          p.compiled_prompt.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [
    prompts,
    searchQuery,
    categoryFilter,
    typeFilter,
    serviceFilter,
    tagFilter,
  ]);

  async function handleQuickCopy(prompt: PromptRecord) {
    if (prompt.variables.length > 0) {
      setPreviewPrompt(prompt);
      return;
    }
    try {
      await navigator.clipboard.writeText(prompt.compiled_prompt);
      setCopiedId(prompt.id);
      toast({ title: "Запрос скопирован" });
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast({ title: "Не удалось скопировать", variant: "error" });
    }
  }

  async function handleCopyShareLink(prompt: PromptRecord) {
    const url = `${window.location.origin}/p/${prompt.slug}`;
    await navigator.clipboard.writeText(url);
    toast({ title: "Ссылка для коллег скопирована" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/80">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-500" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Каталог готовых запросов для педагога
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Проверенные шаблоны для уроков, документов, соцсетей, наглядности и
            доступной среды (ОВЗ). Выберите запрос, подставьте предмет и класс
            или сохраните себе в копилку.
          </p>
        </div>

        <Link href="/builder">
          <Button variant="primary">
            <Wand2 className="h-4 w-4" />
            Создать свой запрос
          </Button>
        </Link>
      </div>

      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по каталогу (например: ОВЗ, 2 класс, комикс, родительский чат)..."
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
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="all">Все педагогические разделы</option>
            {PEDAGOGICAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) =>
              setServiceFilter(e.target.value as "all" | TargetServiceId)
            }
            className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="all">Все сервисы ИИ</option>
            {AI_SERVICES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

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

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setTagFilter((prev) => (prev === tag ? null : tag))}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                tagFilter === tag
                  ? "bg-indigo-600 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <Sparkles className="h-7 w-7 text-indigo-500" />
          <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-200">
            Нет запросов по выбранным фильтрам
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setCategoryFilter("all");
              setTypeFilter("all");
              setServiceFilter("all");
              setTagFilter(null);
              setSearchQuery("");
            }}
          >
            Сбросить фильтры
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((prompt) => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              isOwner={false}
              copiedId={copiedId}
              onOpenPreview={(p) => setPreviewPrompt(p)}
              onQuickCopy={handleQuickCopy}
              onCopyShareLink={handleCopyShareLink}
            />
          ))}
        </div>
      )}

      <Modal
        open={Boolean(previewPrompt)}
        onClose={() => setPreviewPrompt(null)}
        title={previewPrompt?.title}
        description={previewPrompt?.description}
        maxWidthClassName="max-w-3xl"
      >
        {previewPrompt && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Link href={`/p/${previewPrompt.slug}`}>
                <Button size="sm" variant="outline">
                  Открыть и сохранить себе в копилку →
                </Button>
              </Link>
            </div>
            <VariablePreview compiledPrompt={previewPrompt.compiled_prompt} />
          </div>
        )}
      </Modal>
    </div>
  );
}
