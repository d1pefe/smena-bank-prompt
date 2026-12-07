"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  Bot,
  ExternalLink,
  Network,
  Sparkles,
} from "lucide-react";
import { AI_SERVICES, PROMPT_TYPES } from "@/lib/prompt-engine";
import type { PromptType } from "@/types/prompt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ServicesCatalogClient() {
  const [activeCategory, setActiveCategory] = useState<"all" | PromptType>(
    "all",
  );

  const visibleServices = useMemo(() => {
    if (activeCategory === "all") return AI_SERVICES;
    return AI_SERVICES.filter((s) => s.categories.includes(activeCategory));
  }, [activeCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900/80">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-indigo-500" />
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Справочник ИИ-сервисов для педагога
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Проверенные сервисы для работы с текстом, изображениями, видео,
            интеллект-картами и доступной средой для учеников с ОВЗ. Выберите
            задачу и откройте готовые запросы для каждого сервиса.
          </p>
        </div>

        <Link href="/explore">
          <Button variant="primary">
            К каталогу промптов
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Фильтр по 5 направлениям */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
            activeCategory === "all"
              ? "bg-indigo-600 text-white"
              : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
          )}
        >
          Все направления ({AI_SERVICES.length})
        </button>

        {PROMPT_TYPES.map((type) => {
          const count = AI_SERVICES.filter((s) =>
            s.categories.includes(type.id),
          ).length;
          return (
            <button
              key={type.id}
              type="button"
              onClick={() => setActiveCategory(type.id)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors",
                activeCategory === type.id
                  ? "bg-indigo-600 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300",
              )}
            >
              {type.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Подсветка особых сценариев: ОВЗ и Интеллект-карты */}
      {(activeCategory === "all" || activeCategory === "speech") && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/25">
          <div className="flex items-start gap-3">
            <Accessibility className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
              <p className="font-semibold">
                Доступная среда и работа с ОВЗ (без сложного составления запросов)
              </p>
              <p className="mt-1 opacity-90">
                Для учащихся с ослабленным слухом используйте{" "}
                <strong>Sound Type AI</strong> (перевод устного объяснения в
                текст) и <strong>Clipchamp</strong> (автосубтитры к учебным
                видео). Для учащихся с ослабленным зрением используйте{" "}
                <strong>FreeTTS</strong> (озвучка текста в аудио).
              </p>
            </div>
          </div>
        </div>
      )}

      {(activeCategory === "all" || activeCategory === "mindmap") && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
          <div className="flex items-start gap-3">
            <Network className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="text-xs leading-relaxed text-amber-950 dark:text-amber-100">
              <p className="font-semibold">Интеллект-карты в 1 клик — Monica</p>
              <p className="mt-1 opacity-90">
                Пример задания: «Создать интеллект-карту по теме «Здоровый
                образ жизни»». Готовый шаблон уже есть в каталоге.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleServices.map((service) => (
          <article
            key={service.id}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/90"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {service.name}
                </h2>
                <Badge variant="indigo">{service.badge}</Badge>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {service.description}
              </p>

              <div className="mt-3 rounded-xl border border-zinc-100 bg-zinc-50/80 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                <span className="mb-1 flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  Задачи в школе:
                </span>
                {service.teacherUseCase}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <Link href={`/explore?service=${service.id}`}>
                <Button variant="secondary" size="sm">
                  Готовые запросы →
                </Button>
              </Link>

              <a
                href={service.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Открыть сервис
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
