import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

const title = "Delete your account | VoltFleet Optimizer";
const description =
  "Delete your VoltFleet Optimizer account and the data held about it, without needing the phone app.";

export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeleteAccountPage,
});

type Account = { email: string; token: string };

function DeleteAccountPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // The session lives in the browser, so this page learns who is signed in only after it loads.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setAccount(session ? { email: session.user.email ?? "", token: session.access_token } : null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const signInWithEmail = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (failure)
      setError("That email and password did not match an account. Check them and try again.");
    else setPassword("");
  };

  const signInWithGoogle = async () => {
    setError("");
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/delete-account`,
    });
    setBusy(false);
    if (result.error) setError("Google sign-in did not finish. Try again.");
  };

  const remove = async () => {
    if (!account) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/public/account", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${account.token}` },
      });
      if (response.status === 401) {
        await supabase.auth.signOut({ scope: "local" });
        setError(
          "Your account was not deleted because your sign-in expired. Sign in again, then delete your account.",
        );
        return;
      }
      if (!response.ok) throw new Error("delete failed");
      setDeleted(true);
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      setError("Your account could not be deleted. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="bg-background text-foreground min-h-screen px-4 py-12">
      <article className="mx-auto max-w-md">
        <h1 className="text-3xl font-bold tracking-tight">Delete your account</h1>
        <p className="text-muted-foreground mt-2 text-sm">VoltFleet Optimizer</p>

        {deleted ? (
          <section className="mt-8" role="status">
            <h2 className="text-xl font-semibold">Your account was deleted</h2>
            <p className="mt-3 leading-7">
              Your email address and any name and picture from Google have been removed. Fleet data
              on your phone is not tied to your account; remove the app to clear it.
            </p>
          </section>
        ) : (
          <>
            <p className="mt-6 leading-7">
              Deleting your account permanently removes everything we hold about it: your email
              address and any name and picture from Google. It cannot be undone.
            </p>
            <p className="text-muted-foreground mt-3 leading-7">
              Your vehicles, orders and plans are stored only on your phone and are never sent to
              us. Remove the app to clear them.
            </p>

            {error ? (
              <p className="text-destructive mt-6 text-sm" role="alert">
                {error}
              </p>
            ) : null}

            {!ready ? (
              <div className="bg-muted mt-8 h-40 animate-pulse rounded-md" aria-hidden />
            ) : account ? (
              <section className="mt-8 space-y-3">
                <p className="leading-7">
                  Signed in as <strong className="break-all">{account.email}</strong>
                </p>
                <Button
                  variant="destructive"
                  className="min-h-11 w-full"
                  disabled={busy}
                  onClick={remove}
                >
                  {busy ? "Deleting" : "Delete my account"}
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-11 w-full"
                  disabled={busy}
                  onClick={() => supabase.auth.signOut({ scope: "local" })}
                >
                  Keep my account and sign out
                </Button>
              </section>
            ) : (
              <section className="mt-8">
                <h2 className="text-xl font-semibold">Sign in to the account you want to delete</h2>
                <Button
                  variant="outline"
                  className="mt-4 min-h-11 w-full"
                  disabled={busy}
                  onClick={signInWithGoogle}
                >
                  Continue with Google
                </Button>
                <form className="mt-6 space-y-4" onSubmit={signInWithEmail}>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      className="min-h-11"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      className="min-h-11"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>
                  <Button type="submit" className="min-h-11 w-full" disabled={busy}>
                    Sign in with email
                  </Button>
                </form>
              </section>
            )}
          </>
        )}

        <p className="mt-10 text-sm">
          <Link to="/privacy" className="text-primary underline">
            Privacy policy
          </Link>
        </p>
      </article>
    </main>
  );
}
