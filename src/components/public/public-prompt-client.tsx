"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookmarkPlus,
  ExternalLink,
  Folder,
  Globe,
  Link2,
  Users,
  Wand2,
} from "lucide-react";
import type { PromptRecord } from "@/types/prompt";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { forkPublicPrompt } from "@/lib/supabase/queries";
import { AI_SERVICE_MAP, scorePrompt } from "@/lib/prompt-engine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast-provider";
import { VariablePreview } from "@/components/prompt/variable-preview";
import { QualityScorePanel } from "@/components/prompt/quality-score-panel";
import {
  PromptTypeBadge,
  QualityMiniBadge,
  ServiceListBadges,
} from "@/components/prompt/model-badge";
import { formatRelativeDate } from "@/lib/utils";

interface PublicPromptClientProps {
  prompt: PromptRecord;
  userId: string | null;
  supabaseConfigured: boolean;
}

export function PublicPromptClient({
  prompt,
  userId,
  supabaseConfigured,
}: PublicPromptClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [savingCopy, setSavingCopy] = useState(false);

  const services =
    prompt.recommended_services?.length > 0
      ? prompt.recommended_services
      : [prompt.target_model];

  const scoreResult = scorePrompt({
    type: prompt.type,
    targetModel: services[0],
    blocks: prompt.blocks,
    compiledPrompt: prompt.compiled_prompt,
  });

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({ title: "Ссылка для коллег скопирована" });
    } catch {
      toast({ title: "Не удалось скопировать ссылку", variant: "error" });
    }
  }

  async function handleSaveToVault() {
    if (!supabaseConfigured) {
      router.push(`/builder?fork=${prompt.slug}`);
      return;
    }

    if (!userId) {
      toast({
        title: "Войдите, чтобы сохранить шаблон",
        description: "После входа запрос сразу попадёт в вашу личную копилку.",
        variant: "info",
      });
      router.push(`/auth?next=${encodeURIComponent(`/p/${prompt.slug}`)}`);
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setSavingCopy(true);
    try {
      const newId = await forkPublicPrompt(supabase, prompt.id, prompt.title);
      toast({
        title: "Шаблон сохранён себе в копилку",
        description: "Открываем вашу копию в конструкторе.",
      });
      router.push(`/builder?id=${newId}`);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Не удалось сохранить копию";
      toast({
        title: "Ошибка сохранения",
        description: msg,
        variant: "error",
      });
    } finally {
      setSavingCopy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Назад к каталогу
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
          >
            <Link2 className="h-3.5 w-3.5" />
            Поделиться с коллегой
          </Button>
          <Link href={`/builder?fork=${prompt.slug}`}>
            <Button type="button" variant="secondary" size="sm">
              <Wand2 className="h-3.5 w-3.5" />
              Доработать в конструкторе
            </Button>
          </Link>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSaveToVault}
            disabled={savingCopy}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {savingCopy ? "Сохраняем..." : "Сохранить себе в копилку"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/80">
            <div className="flex flex-wrap items-center gap-2">
              <PromptTypeBadge type={prompt.type} />
              <QualityMiniBadge score={prompt.quality_score} />
              {(prompt.collection_name || prompt.pedagogical_category) && (
                <Badge variant="default">
                  <Folder className="h-3 w-3" />
                  {prompt.collection_name || prompt.pedagogical_category}
                </Badge>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Globe className="h-3.5 w-3.5" />
                Открытый шаблон
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {prompt.title}
            </h1>
            {prompt.description && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {prompt.description}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span>Обновлено: {formatRelativeDate(prompt.updated_at)}</span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                Взяли в копилку: {prompt.forks_count}
              </span>
              {prompt.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Куда вставлять */}
            <div className="mt-5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                В какой сервис ИИ лучше вставить этот запрос:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <ServiceListBadges services={services} max={5} />
                {services.map((id) => {
                  const info = AI_SERVICE_MAP[id];
                  if (!info) return null;
                  return (
                    <a
                      key={id}
                      href={info.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {info.name}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 border-t border-zinc-100 pt-5 dark:border-zinc-800">
              <VariablePreview compiledPrompt={prompt.compiled_prompt} />
            </div>
          </div>
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <QualityScorePanel result={scoreResult} />
        </aside>
      </div>
    </div>
  );
}
