"use client";

import React from "react";
import Link from "next/link";
import {
  Braces,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Folder,
  Globe,
  Link2,
  Lock,
  Star,
  Trash2,
} from "lucide-react";
import type { PromptRecord } from "@/types/prompt";
import {
  PromptTypeBadge,
  QualityMiniBadge,
  ServiceListBadges,
} from "@/components/prompt/model-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatRelativeDate } from "@/lib/utils";

interface PromptCardProps {
  prompt: PromptRecord;
  isOwner: boolean;
  copiedId?: string | null;
  onOpenPreview: (prompt: PromptRecord) => void;
  onQuickCopy: (prompt: PromptRecord) => void;
  onToggleFavorite?: (prompt: PromptRecord) => void;
  onToggleVisibility?: (prompt: PromptRecord) => void;
  onCopyShareLink?: (prompt: PromptRecord) => void;
  onDelete?: (prompt: PromptRecord) => void;
}

export function PromptCard({
  prompt,
  isOwner,
  copiedId,
  onOpenPreview,
  onQuickCopy,
  onToggleFavorite,
  onToggleVisibility,
  onCopyShareLink,
  onDelete,
}: PromptCardProps) {
  const isCopied = copiedId === prompt.id;
  const services =
    prompt.recommended_services?.length > 0
      ? prompt.recommended_services
      : [prompt.target_model];

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 transition-all hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <PromptTypeBadge type={prompt.type} />
            <QualityMiniBadge score={prompt.quality_score} />
          </div>

          <div className="flex items-center gap-1">
            {isOwner && onToggleVisibility && (
              <button
                type="button"
                onClick={() => onToggleVisibility(prompt)}
                title={
                  prompt.visibility === "public"
                    ? "Доступен коллегам по ссылке (нажмите, чтобы скрыть)"
                    : "Личный запрос (нажмите, чтобы открыть для коллег)"
                }
                className={cn(
                  "rounded-lg p-1.5 text-xs transition-colors",
                  prompt.visibility === "public"
                    ? "text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                    : "text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800",
                )}
              >
                {prompt.visibility === "public" ? (
                  <Globe className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {isOwner && onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(prompt)}
                aria-label="Переключить избранное"
                className={cn(
                  "rounded-lg p-1.5 transition-colors",
                  prompt.is_favorite
                    ? "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                    : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800",
                )}
              >
                <Star
                  className={cn(
                    "h-3.5 w-3.5",
                    prompt.is_favorite && "fill-amber-400",
                  )}
                />
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenPreview(prompt)}
          className="mt-3 block w-full text-left"
        >
          <h3 className="line-clamp-2 text-base leading-snug font-semibold text-zinc-900 transition-colors group-hover:text-indigo-600 dark:text-zinc-100 dark:group-hover:text-indigo-400">
            {prompt.title}
          </h3>
          {prompt.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              {prompt.description}
            </p>
          )}
        </button>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-400">Подходит для:</span>
          <ServiceListBadges services={services} max={3} />
        </div>

        <div
          onClick={() => onOpenPreview(prompt)}
          className="mt-3 cursor-pointer rounded-xl border border-zinc-100 bg-zinc-50/80 p-2.5 text-[11px] leading-relaxed text-zinc-600 dark:border-zinc-800/80 dark:bg-zinc-950/60 dark:text-zinc-400"
        >
          <p className="line-clamp-3 whitespace-pre-wrap">
            {prompt.compiled_prompt}
          </p>
        </div>

        {(prompt.variables.length > 0 ||
          prompt.tags.length > 0 ||
          prompt.collection_name ||
          prompt.pedagogical_category) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {(prompt.collection_name || prompt.pedagogical_category) && (
              <Badge variant="default" className="max-w-full truncate text-[11px]">
                <Folder className="h-3 w-3 shrink-0 text-zinc-400" />
                <span className="truncate">
                  {prompt.collection_name || prompt.pedagogical_category}
                </span>
              </Badge>
            )}
            {prompt.variables.length > 0 && (
              <Badge variant="indigo" className="text-[11px]">
                <Braces className="h-3 w-3" />
                {prompt.variables.length} подст.
              </Badge>
            )}
            {prompt.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
        <span className="text-[11px] text-zinc-400">
          {formatRelativeDate(prompt.updated_at)}
        </span>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onQuickCopy(prompt)}
          >
            {isCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {prompt.variables.length > 0 ? "Подставить" : "Скопировать"}
          </Button>

          {prompt.visibility === "public" && onCopyShareLink && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onCopyShareLink(prompt)}
              title="Скопировать ссылку для коллег"
            >
              <Link2 className="h-3.5 w-3.5" />
            </Button>
          )}

          {prompt.visibility === "public" && (
            <Link href={`/p/${prompt.slug}`}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Открыть полную карточку"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}

          {isOwner && (
            <>
              <Link href={`/builder?id=${prompt.id}`}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  title="Изменить в конструкторе"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
              </Link>
              {onDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onDelete(prompt)}
                  title="Удалить"
                  className="text-zinc-400 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
