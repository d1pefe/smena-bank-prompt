"use client";

import React, { useMemo, useState } from "react";
import { Braces, Check, Copy, RotateCcw } from "lucide-react";
import {
  extractVariables,
  interpolateVariables,
  splitPromptSegments,
  VARIABLE_QUICK_CHIPS,
} from "@/lib/prompt-engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/utils";

interface VariablePreviewProps {
  compiledPrompt: string;
  className?: string;
  compact?: boolean;
}

function getQuickChipsForVariable(name: string): string[] {
  const normalized = name.toLowerCase();
  if (VARIABLE_QUICK_CHIPS[normalized]) {
    return VARIABLE_QUICK_CHIPS[normalized];
  }
  if (normalized.includes("класс")) {
    return VARIABLE_QUICK_CHIPS["класс"] ?? [];
  }
  if (normalized.includes("возраст")) {
    return VARIABLE_QUICK_CHIPS["возраст"] ?? [];
  }
  if (normalized.includes("предмет")) {
    return VARIABLE_QUICK_CHIPS["предмет"] ?? [];
  }
  return [];
}

export function VariablePreview({
  compiledPrompt,
  className,
  compact = false,
}: VariablePreviewProps) {
  const { toast } = useToast();
  const [values, setValues] = useState<Record<string, string>>({});
  const [copiedMode, setCopiedMode] = useState<"filled" | "template" | null>(
    null,
  );

  const variables = useMemo(
    () => extractVariables(compiledPrompt),
    [compiledPrompt],
  );

  const segments = useMemo(
    () => splitPromptSegments(compiledPrompt),
    [compiledPrompt],
  );

  const filledText = useMemo(
    () => interpolateVariables(compiledPrompt, values, { keepUnfilled: true }),
    [compiledPrompt, values],
  );

  const hasAnyFilled = variables.some(
    (name) => (values[name] ?? "").trim().length > 0,
  );

  async function handleCopy(mode: "filled" | "template") {
    const textToCopy = mode === "filled" ? filledText : compiledPrompt;
    if (!textToCopy.trim()) {
      toast({
        title: "Пока нечего копировать",
        description: "Заполните поля конструктора слева.",
        variant: "info",
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedMode(mode);
      toast({
        title:
          mode === "filled"
            ? "Готовый запрос скопирован"
            : "Шаблон с полями скопирован",
        description: "Вставьте текст в выбранный ИИ-сервис.",
      });
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      toast({
        title: "Не удалось скопировать",
        description: "Проверьте доступ браузера к буферу обмена.",
        variant: "error",
      });
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {variables.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              <Braces className="h-3.5 w-3.5 text-indigo-500" />
              <span>
                Шаг 2. Подставьте ваши данные ({variables.length})
              </span>
            </div>
            {hasAnyFilled && (
              <button
                type="button"
                onClick={() => setValues({})}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                <RotateCcw className="h-3 w-3" />
                Очистить
              </button>
            )}
          </div>

          <div
            className={cn(
              "grid gap-3",
              compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2",
            )}
          >
            {variables.map((name) => {
              const quickChips = getQuickChipsForVariable(name);
              return (
                <div key={name} className="flex flex-col gap-1.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      {name}
                    </span>
                    <Input
                      value={values[name] ?? ""}
                      onChange={(e) =>
                        setValues((prev) => ({
                          ...prev,
                          [name]: e.target.value,
                        }))
                      }
                      placeholder={`Укажите «${name}»...`}
                      className="h-8 text-xs"
                    />
                  </label>
                  {quickChips.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {quickChips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() =>
                            setValues((prev) => ({ ...prev, [name]: chip }))
                          }
                          className={cn(
                            "rounded-md border px-1.5 py-0.5 text-[10px] transition-colors",
                            values[name] === chip
                              ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                              : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
                          )}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Готовый текст запроса для нейросети
        </span>
        <div className="flex items-center gap-2">
          {variables.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleCopy("template")}
            >
              {copiedMode === "template" ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              Шаблон
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleCopy("filled")}
          >
            {copiedMode === "filled" ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {variables.length > 0 && hasAnyFilled
              ? "Скопировать готовый запрос"
              : "Скопировать запрос"}
          </Button>
        </div>
      </div>

      <div className="min-h-[160px] rounded-xl border border-zinc-200 bg-white p-4 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
        {compiledPrompt.trim().length === 0 ? (
          <span className="text-sm text-zinc-400 dark:text-zinc-500">
            Начните заполнять поля слева — здесь сразу соберётся понятный текст
            запроса для нейросети.
          </span>
        ) : (
          segments.map((segment, index) => {
            if (segment.type === "text") {
              return (
                <React.Fragment key={index}>{segment.content}</React.Fragment>
              );
            }

            const varName = segment.name ?? "";
            const userValue = values[varName]?.trim();

            if (userValue) {
              return (
                <mark
                  key={index}
                  title={`Подставлено вместо ${segment.content}`}
                  className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300"
                >
                  {userValue}
                </mark>
              );
            }

            return (
              <span
                key={index}
                className="rounded bg-indigo-500/12 px-1.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-indigo-500/25 dark:bg-indigo-500/20 dark:text-indigo-300"
              >
                {segment.content}
              </span>
            );
          })
        )}
      </div>
    </div>
  );
}
