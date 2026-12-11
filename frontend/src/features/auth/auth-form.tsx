"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { SampleAnswer } from "@/components/sample-answer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorNote } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { ApiError, errorMessage } from "@/lib/api/api-error";
import { login, register } from "@/services/auth.service";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const fields = error instanceof ApiError ? error.fields : {};

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    const credentials = { email: value("email"), password: value("password") };

    setBusy(true);
    setError(undefined);
    try {
      if (isSignup) await register({ ...credentials, name: value("name") });
      else await login(credentials);
      // A full page load, so the typed password does not stay in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dashboard");
    } catch (reason) {
      setError(reason);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-16 px-5 py-10 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 mb-6 text-muted">
          {isSignup ? "Then upload your first document." : "Log in to ask your documents."}
        </p>
        <Card>
          <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate>
            {error !== undefined && Object.keys(fields).length === 0 && (
              <ErrorNote message={errorMessage(error)} />
            )}
            {isSignup && (
              <Field label="Name" name="name" autoComplete="name" error={fields.name} required />
            )}
            <Field
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              error={fields.email}
              required
            />
            <Field
              label="Password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              hint={isSignup ? "At least 8 characters" : undefined}
              error={fields.password}
              required
            />
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Please wait…" : isSignup ? "Sign up" : "Log in"}
            </Button>
          </form>
        </Card>
        <p className="mt-4 text-sm text-muted">
          {isSignup ? "Already have an account? " : "New here? "}
          <Link
            href={isSignup ? "/login" : "/signup"}
            className="font-medium text-accent underline"
          >
            {isSignup ? "Log in" : "Sign up"}
          </Link>
        </p>
      </div>
      <div className="hidden lg:block">
        <SampleAnswer />
      </div>
    </main>
  );
}
