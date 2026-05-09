import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-violet-100 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.25),transparent_45%),radial-gradient(circle_at_80%_60%,rgba(167,139,250,0.2),transparent_40%)]" />
      <main className="relative z-10 mx-auto flex max-w-4xl flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        <p className="mb-4 rounded-full border border-border bg-card/80 px-4 py-1 text-xs font-medium uppercase tracking-widest text-muted-foreground shadow-sm backdrop-blur">
          FlowBoard
        </p>
        <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
          Ship projects with clarity
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-lg text-muted-foreground">
          Kanban boards, calendar views, activity feeds, and teamwork — all in
          one calm, fast workspace.
        </p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Button asChild size="lg">
            <Link href="/register">Get started</Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
