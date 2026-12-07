"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BookOpen,
  Bot,
  FolderKanban,
  GraduationCap,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Wand2,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DEMO_PROMPTS } from "@/lib/demo-data";
import type { PromptRecord } from "@/types/prompt";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { ServiceBadge } from "@/components/prompt/model-badge";
import { cn } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  userEmail?: string | null;
  searchablePrompts?: PromptRecord[];
  dbError?: string | null;
}

export function AppShell({
  children,
  userEmail,
  searchablePrompts,
  dbError,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const supabaseConfigured = isSupabaseConfigured();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const searchPool = useMemo(() => {
    return searchablePrompts && searchablePrompts.length > 0
      ? searchablePrompts
      : DEMO_PROMPTS;
  }, [searchablePrompts]);

  const cmdResults = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return searchPool.slice(0, 7);
    return searchPool
      .filter((p) => {
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.pedagogical_category.toLowerCase().includes(q) ||
          p.compiled_prompt.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 8);
  }, [cmdQuery, searchPool]);

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/auth");
    router.refresh();
  }

  const navItems = [
    { href: "/", label: "Моя копилка", icon: FolderKanban },
    { href: "/builder", label: "Конструктор", icon: Wand2 },
    { href: "/explore", label: "Каталог", icon: BookOpen },
    { href: "/services", label: "Сервисы ИИ", icon: Bot },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <Link href="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <GraduationCap className="h-4.5 w-4.5" />
              </span>
              <span className="leading-tight tracking-tight text-zinc-900 dark:text-zinc-100">
                ПромптХаб{" "}
                <span className="hidden font-normal text-indigo-600 sm:inline dark:text-indigo-400">
                  для учителя
                </span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden h-8 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-700 sm:inline-flex dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Быстрый поиск...</span>
              <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800">
                ⌘K
              </kbd>
            </button>

            <Link href="/builder" className="hidden sm:inline-flex">
              <Button size="sm" variant="primary">
                <Plus className="h-3.5 w-3.5" />
                Создать запрос
              </Button>
            </Link>

            {mounted && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() =>
                  setTheme(resolvedTheme === "dark" ? "light" : "dark")
                }
                aria-label="Переключить тему"
              >
                {resolvedTheme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            )}

            {userEmail ? (
              <div className="hidden items-center gap-2 lg:flex">
                <span className="max-w-[130px] truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {userEmail}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSignOut}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Выйти
                </Button>
              </div>
            ) : (
              <Link href="/auth" className="hidden lg:inline-flex">
                <Button variant="outline" size="sm">
                  <LogIn className="h-3.5 w-3.5" />
                  Войти
                </Button>
              </Link>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Меню"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {!supabaseConfigured && (
          <div className="border-t border-indigo-200/70 bg-indigo-50/80 px-4 py-1.5 text-center text-xs text-indigo-900 dark:border-indigo-900/40 dark:bg-indigo-950/40 dark:text-indigo-200">
            Демо-каталог активен: все 47 готовых методических запросов, конструктор и
            справочник ИИ-сервисов работают прямо сейчас. Для облачного хранения
            подключите Supabase в <code className="font-mono">.env.local</code>.
          </div>
        )}

        {dbError && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-center text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-200">
            {dbError}
          </div>
        )}

        {mobileMenuOpen && (
          <div className="border-t border-zinc-200 bg-white px-4 py-3 lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCmdOpen(true);
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Search className="h-4 w-4" />
                Быстрый поиск
              </button>
              <div className="mt-2 border-t border-zinc-200 pt-2 dark:border-zinc-800">
                {userEmail ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={handleSignOut}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Выйти ({userEmail})
                  </Button>
                ) : (
                  <Link
                    href="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block"
                  >
                    <Button variant="primary" size="sm" className="w-full">
                      <LogIn className="h-3.5 w-3.5" />
                      Войти / Регистрация
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>

      <Modal
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        title="Быстрый поиск по копилке"
        description="Введите предмет, класс, тему урока, тег или название задачи"
        maxWidthClassName="max-w-xl"
      >
        <div className="space-y-3">
          <Input
            autoFocus
            value={cmdQuery}
            onChange={(e) => setCmdQuery(e.target.value)}
            placeholder="Например: план урока, ОВЗ, родительский чат, комикс..."
          />
          <div className="max-h-80 space-y-1.5 overflow-y-auto">
            {cmdResults.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500">
                Ничего не найдено по запросу «{cmdQuery}»
              </p>
            ) : (
              cmdResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    setCmdQuery("");
                    if (item.visibility === "public") {
                      router.push(`/p/${item.slug}`);
                    } else {
                      router.push(`/builder?id=${item.id}`);
                    }
                  }}
                  className="flex w-full items-start justify-between gap-3 rounded-xl border border-transparent p-2.5 text-left transition-colors hover:border-zinc-200 hover:bg-zinc-50 dark:hover:border-zinc-800 dark:hover:bg-zinc-800/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {item.description || item.compiled_prompt}
                    </p>
                  </div>
                  <ServiceBadge serviceId={item.recommended_services[0] ?? item.target_model} />
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
