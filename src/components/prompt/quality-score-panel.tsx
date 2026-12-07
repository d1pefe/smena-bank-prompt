"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Circle, Sparkles } from "lucide-react";
import type { PromptScoreResult } from "@/types/prompt";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface QualityScorePanelProps {
  result: PromptScoreResult;
}

export function QualityScorePanel({ result }: QualityScorePanelProps) {
  const badgeVariant =
    result.level === "ideal"
      ? "emerald"
      : result.level === "strong"
        ? "indigo"
        : result.level === "basic"
          ? "amber"
          : "default";

  const barColor =
    result.level === "ideal"
      ? "bg-emerald-500"
      : result.level === "strong"
        ? "bg-indigo-500"
        : result.level === "basic"
          ? "bg-amber-500"
          : "bg-zinc-400";

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-500" />
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Проверка качества запроса
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={badgeVariant}>{result.label}</Badge>
          <span className="font-mono text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {result.score}/100
          </span>
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            barColor,
          )}
          style={{ width: `${result.score}%` }}
        />
      </div>

      {result.variableDiagnostic.hasSyntaxIssues && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Проверьте скобки в подстановках: используйте{" "}
            <code>{`{{предмет}}`}</code> или <code>{`[укажи класс]`}</code> без
            лишних незакрытых <code>{`{{`}</code>.
          </span>
        </div>
      )}

      <ul className="mt-3.5 space-y-2">
        {result.checklist.map((item) => (
          <li
            key={item.id}
            className="flex items-start justify-between gap-2 text-xs"
          >
            <div className="flex items-start gap-2">
              {item.passed ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              ) : (
                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-300 dark:text-zinc-700" />
              )}
              <div>
                <p
                  className={cn(
                    "font-medium",
                    item.passed
                      ? "text-zinc-700 dark:text-zinc-200"
                      : "text-zinc-600 dark:text-zinc-300",
                  )}
                >
                  {item.label}
                </p>
                {!item.passed && item.hint && (
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {item.hint}
                  </p>
                )}
              </div>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-zinc-400">
              {item.points}/{item.maxPoints}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
