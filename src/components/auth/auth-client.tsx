"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, KeyRound, Mail } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast-provider";
import { cn } from "@/lib/utils";

interface AuthClientProps {
  supabaseConfigured: boolean;
  nextPath: string;
}

export function AuthClient({ supabaseConfigured, nextPath }: AuthClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      toast({
        title: "Облачная база не подключена",
        description: "Заполните NEXT_PUBLIC_SUPABASE_URL и ANON_KEY в .env.local.",
        variant: "error",
      });
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        toast({ title: "Вы вошли в свою копилку" });
        router.push(nextPath || "/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || undefined },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath || "/")}`,
          },
        });
        if (error) throw error;

        if (data.session) {
          toast({ title: "Профиль педагога создан" });
          router.push(nextPath || "/");
          router.refresh();
        } else {
          toast({
            title: "Проверьте электронную почту",
            description:
              "Мы отправили письмо со ссылкой для подтверждения регистрации.",
            variant: "info",
          });
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Ошибка авторизации";
      toast({
        title: "Не удалось выполнить вход",
        description: message,
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "github") {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      toast({
        title: "Supabase не настроен",
        description: "Сначала добавьте ключи Supabase в .env.local.",
        variant: "info",
      });
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath || "/")}`,
      },
    });
    if (error) {
      toast({
        title: `Быстрый вход (${provider}) пока не включён`,
        description:
          "Активируйте провайдера в Supabase Dashboard → Authentication → Providers.",
        variant: "info",
      });
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {mode === "signin"
                ? "Вход в ПромптХаб для учителя"
                : "Регистрация педагога"}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Сохраняйте свои запросы, папки и делитесь ими с коллегами
            </p>
          </div>
        </div>

        {!supabaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            Чтобы сохранять личную копилку в облаке, задайте{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> и{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> в{" "}
            <code className="font-mono">.env.local</code>.
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={cn(
              "rounded-lg py-1.5 text-xs font-semibold transition-colors",
              mode === "signin"
                ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-500",
            )}
          >
            Вход
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={cn(
              "rounded-lg py-1.5 text-xs font-semibold transition-colors",
              mode === "signup"
                ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                : "text-zinc-500",
            )}
          >
            Регистрация
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === "signup" && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Имя и отчество
              </span>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Елена Сергеевна"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Электронная почта
            </span>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@school.ru"
                className="pl-9"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Пароль
            </span>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="pl-9"
              />
            </div>
          </label>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={loading || !supabaseConfigured}
          >
            {loading
              ? "Выполняем..."
              : mode === "signin"
                ? "Войти в копилку"
                : "Создать личный кабинет"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          <span>или быстрый вход</span>
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOAuth("google")}
            disabled={!supabaseConfigured}
          >
            Google
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOAuth("github")}
            disabled={!supabaseConfigured}
          >
            GitHub
          </Button>
        </div>
      </div>
    </div>
  );
}
