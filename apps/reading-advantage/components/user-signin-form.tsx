"use client";

import * as React from "react";
import { useRouter as usePathRouter } from "next/navigation";
import { Link, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Icons } from "@/components/icons";
import { Label } from "./ui/label";
import { Input } from "./ui/input";
import { useI18n } from "@/locales/client";
import { useAuth } from "@reading-advantage/auth-client";
import { safeReturnPath } from "@/lib/return-path";

interface UserAuthFormProps extends React.HTMLAttributes<HTMLDivElement> {}

export function UserSignInForm({ className, ...props }: UserAuthFormProps) {
  const t = useI18n();
  const router = useRouter();
  const pathRouter = usePathRouter();
  const { login, isLoading } = useAuth();
  const [error, setError] = React.useState<string>("");
  const [username, setUsername] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");

  async function onSubmit(event: React.SyntheticEvent) {
    event.preventDefault();
    setError("");
    try {
      await login(username, password);
      const returnPath = safeReturnPath(
        new URLSearchParams(window.location.search).get("redirect"),
      );
      if (returnPath) pathRouter.push(returnPath);
      else router.push("/");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Login failed";
      setError(message);
    }
  }

  return (
    <div className={cn("grid gap-6", className)} {...props}>
      <form onSubmit={onSubmit}>
        <div className="grid gap-2">
          <div className="grid gap-1">
            <Label className="sr-only" htmlFor="username">
              {t('pages.signInForm.usernameLabel')}
            </Label>
            <Input
              id="username"
              placeholder={t('pages.signInForm.emailPlaceholder')}
              type="text"
              autoCapitalize="none"
              autoComplete="username"
              autoCorrect="off"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>
          <div className="grid gap-1">
            <Label className="sr-only" htmlFor="password">
              {t('pages.signInForm.passwordLabel')}
            </Label>
            <Input
              id="password"
              placeholder={t('pages.signInForm.passwordPlaceholder')}
              type="password"
              autoCapitalize="none"
              autoComplete="current-password"
              autoCorrect="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              required
            />
          </div>
          {error && (
            <div className="text-red-500 text-sm" role="alert">
              {error}
            </div>
          )}
          <Button
            name="signin-button"
            type="submit"
            role="button"
            disabled={isLoading}
          >
            {isLoading && (
              <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('pages.signInForm.signIn')}
          </Button>
          <Link
            href="/auth/forgot-password"
            className="text-sm text-muted-foreground hover:text-blue-500"
          >
            {t('pages.signInForm.forgotPassword')}
          </Link>
        </div>
      </form>
    </div>
  );
}
