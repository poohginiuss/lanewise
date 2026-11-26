import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { SearchForm } from "@/components/lol/search-form";
import { RecentPlayers } from "@/components/lol/recent-players";
import { FEATURES } from "@/lib/features";
import { SITE } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <section className="relative border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 h-[28rem] overflow-hidden bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.18),transparent_65%)]"
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 pt-16 pb-14 text-center sm:px-6 sm:pt-24">
          <p className="inline-flex items-center gap-2 rounded-md bg-primary-light px-3 py-1 text-xs font-semibold text-primary-light-foreground ring-1 ring-inset ring-primary-ring">
            <Sparkles className="size-3.5" aria-hidden />
            {SITE.tagline}
          </p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-6xl">
            Stop guessing why you lose.
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
            {SITE.name} measures every game against your lane opponent and turns your last 30
            games into three things to fix, a tilt stop-rule, and a map of where you die.
          </p>

          <div className="w-full">
            <SearchForm size="lg" />
            <p className="mt-2 text-left text-xs text-muted-foreground">
              Type a name — you don&apos;t need the <span className="font-mono">#tag</span>. Pick
              the right account from the list, or search to see everyone with that name.
            </p>
          </div>

          <div className="flex w-full flex-col items-start gap-4 text-left">
            <RecentPlayers />
            <Link
              href="/try"
              className="text-sm font-medium text-primary-light-foreground underline-offset-4 hover:underline"
            >
              No Riot ID handy? Try it on a Challenger player →
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="features-title" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 id="features-title" className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          What a match history can&apos;t tell you
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Stat pages show what happened. These show why, using only your public match data.
        </p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ slug, icon: Icon, title, lead, body }) => (
            <li key={slug}>
              <Link
                href={`/features/${slug}`}
                className="group flex h-full flex-col gap-3 rounded-2xl bg-card p-6 ring-1 ring-inset ring-border transition-colors hover:bg-accent/40 hover:ring-field-ring-hover"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-light text-primary-light-foreground">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {title}
                  </span>
                  <span className="mt-1 block font-display text-lg font-bold text-foreground">{lead}</span>
                </span>
                <span className="text-sm leading-relaxed text-muted-foreground">{body}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary-light-foreground">
                  How it works
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="mt-6 rounded-2xl border border-dashed border-border p-6">
          <h3 className="font-display text-lg font-bold text-foreground">Why your lane opponent?</h3>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Matchmaking pairs you with players of similar hidden MMR, so the enemy in your role is a
            fair benchmark for your exact skill level — no averages from other ranks.
          </p>
        </div>
      </section>
    </>
  );
}
