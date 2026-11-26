import { CircleAlert, CloudOff, Database, Hourglass, KeyRound, SearchX, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CoachError } from "@/lib/coach/errors";
import type { RiotApiError } from "@/lib/riot/errors";
import { RetryTimer } from "./retry-timer";

/*
  Riot API failures, explained. `page` replaces a section that couldn't load
  at all; `banner` sits above whatever did load. Rate limits and outages
  count down and retry by themselves.
*/

/** Seconds to wait before retrying a Riot outage. */
const OUTAGE_RETRY = 30;

export function ProblemCard({
  icon: Icon,
  title,
  children,
  timer,
  className,
}: {
  icon: typeof Hourglass;
  title: string;
  children: React.ReactNode;
  timer?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      role="status"
      className={cn(
        "relative mx-auto flex w-full max-w-xl flex-col items-center gap-5 overflow-hidden rounded-2xl bg-card px-6 py-10 text-center ring-1 ring-inset ring-border sm:px-10",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.14),transparent_70%)]"
      />
      <span className="relative flex size-12 items-center justify-center rounded-2xl bg-primary-light text-primary-light-foreground">
        <Icon className="size-6" aria-hidden />
      </span>
      <div className="relative flex flex-col gap-2">
        <h2 className="font-display text-2xl font-bold text-foreground">{title}</h2>
        <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
      {timer && <div className="relative">{timer}</div>}
    </section>
  );
}

function Banner({
  icon: Icon,
  children,
  action,
  className,
}: {
  icon: typeof Hourglass;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-warning-light px-4 py-3 text-sm ring-1 ring-inset ring-warning-ring",
        className,
      )}
    >
      <Icon className="size-4 shrink-0 text-warning-light-foreground" aria-hidden />
      <p className="min-w-0 flex-1 text-foreground">{children}</p>
      {action}
    </div>
  );
}

export function RiotErrorNotice({
  error,
  variant = "page",
  context,
  className,
}: {
  error: RiotApiError;
  variant?: "page" | "banner";
  /** What couldn't load: "this player's profile", "12 more games", … */
  context?: string;
  className?: string;
}) {
  const wait = Math.max(3, error.retryAfter ?? 30);

  if (error.kind === "rate-limited") {
    if (variant === "banner") {
      return (
        <Banner icon={Hourglass} className={className} action={<RetryTimer seconds={wait} variant="banner" />}>
          <span className="font-semibold">Riot&apos;s rate limit is full.</span>{" "}
          {context ? `${context} will load` : "The rest will load"} automatically in
        </Banner>
      );
    }
    return (
      <ProblemCard
        icon={Hourglass}
        title="Riot's API needs a short breather"
        className={className}
        timer={<RetryTimer seconds={wait} />}
      >
        <p>
          Loading {context ?? "this page"} needs more requests than Riot allows right now. This site
          uses a development API key: 100 requests every 2 minutes for each region.
        </p>
        <ul className="mt-4 flex flex-col gap-2 text-left">
          <li className="flex gap-2">
            <Database className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
            Players and games you&apos;ve already opened are saved, so they load instantly and don&apos;t
            count again.
          </li>
          <li className="flex gap-2">
            <Zap className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
            A production key from Riot raises the limit many times over.
          </li>
        </ul>
      </ProblemCard>
    );
  }

  if (error.kind === "unauthorized") {
    if (variant === "banner") {
      return (
        <Banner icon={KeyRound} className={className}>
          The Riot API key was rejected — renew it in <code className="font-mono">.env.local</code>.
        </Banner>
      );
    }
    return (
      <ProblemCard icon={KeyRound} title="The Riot API key needs renewing" className={className}>
        <p>Riot rejected the API key. Development keys expire every 24 hours.</p>
        <ol className="mt-4 flex list-decimal flex-col gap-1.5 pl-5 text-left">
          <li>
            Regenerate the key at{" "}
            <a
              href="https://developer.riotgames.com"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary-light-foreground hover:underline"
            >
              developer.riotgames.com
            </a>
            .
          </li>
          <li>
            Paste it into <code className="font-mono text-foreground">RIOT_API_KEY</code> in{" "}
            <code className="font-mono text-foreground">.env.local</code>.
          </li>
          <li>Restart the server, then reload this page.</li>
        </ol>
      </ProblemCard>
    );
  }

  if (error.kind === "unavailable") {
    if (variant === "banner") {
      return (
        <Banner
          icon={CloudOff}
          className={className}
          action={<RetryTimer seconds={OUTAGE_RETRY} variant="banner" />}
        >
          Riot&apos;s servers aren&apos;t answering. Retrying in
        </Banner>
      );
    }
    return (
      <ProblemCard
        icon={CloudOff}
        title="Riot's servers aren't answering"
        className={className}
        timer={<RetryTimer seconds={OUTAGE_RETRY} />}
      >
        <p>
          The Riot API didn&apos;t respond while loading {context ?? "this page"}. Outages are usually
          short.
        </p>
      </ProblemCard>
    );
  }

  const title = error.kind === "not-found" ? "Nothing found" : "Riot rejected the request";
  const Icon = error.kind === "not-found" ? SearchX : CircleAlert;
  return variant === "banner" ? (
    <Banner icon={Icon} className={className}>
      {title}.
    </Banner>
  ) : (
    <ProblemCard icon={Icon} title={title} className={className}>
      <p>
        {error.kind === "not-found"
          ? "Riot has no data for this request."
          : "This looks like a bug on our side — please report it."}
      </p>
    </ProblemCard>
  );
}

/**
 * The coach's own failures. Only the generated plan is ever missing: the
 * champion kits, cooldowns and your own games come from Riot and render
 * either way, so these always say what the page still shows.
 */
export function CoachErrorNotice({
  error,
  variant = "page",
  className,
}: {
  error: CoachError;
  variant?: "page" | "banner";
  className?: string;
}) {
  const wait = Math.max(3, error.retryAfter ?? 30);

  if (error.kind === "unauthorized") {
    if (variant === "banner") {
      return (
        <Banner icon={KeyRound} className={className}>
          No OpenAI key, so there&apos;s no generated plan — everything below comes from Riot.
        </Banner>
      );
    }
    return (
      <ProblemCard icon={KeyRound} title="Add an OpenAI key for the coaching plan" className={className}>
        <p>
          Runes, items, skill order and lane tips are written by a model. Everything else on this page —
          their kit, cooldowns, Riot&apos;s own tips and your record — is already here without it.
        </p>
        <ol className="mt-4 flex list-decimal flex-col gap-1.5 pl-5 text-left">
          <li>
            Create a key at{" "}
            <a
              href="https://platform.openai.com/api-keys"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary-light-foreground hover:underline"
            >
              platform.openai.com
            </a>
            .
          </li>
          <li>
            Add <code className="font-mono text-foreground">OPENAI_API_KEY=sk-…</code> to{" "}
            <code className="font-mono text-foreground">.env.local</code>, next to the Riot key.
          </li>
          <li>Restart the server, then reload this page.</li>
        </ol>
      </ProblemCard>
    );
  }

  if (error.kind === "invalid-output") {
    const body = "The model's answer named items or runes that don't exist this patch, so we dropped it rather than show a made-up build.";
    if (variant === "banner") {
      return (
        <Banner icon={CircleAlert} className={className}>
          {body}
        </Banner>
      );
    }
    return (
      <ProblemCard icon={CircleAlert} title="That plan didn't check out" className={className}>
        <p>{body}</p>
        <p className="mt-3">Reload to try again — the rest of the page is unaffected.</p>
      </ProblemCard>
    );
  }

  if (error.kind === "busy") {
    const body = "The coach has hit its limit for now. Plans already generated still load instantly.";
    if (variant === "banner") {
      return (
        <Banner icon={Sparkles} className={className} action={<RetryTimer seconds={wait} variant="banner" />}>
          {body} Retrying in
        </Banner>
      );
    }
    return (
      <ProblemCard icon={Sparkles} title="The coach is at its limit" className={className} timer={<RetryTimer seconds={wait} />}>
        <p>{body}</p>
      </ProblemCard>
    );
  }

  if (error.kind === "rate-limited") {
    if (variant === "banner") {
      return (
        <Banner icon={Hourglass} className={className} action={<RetryTimer seconds={wait} variant="banner" />}>
          OpenAI is rate-limiting us. The plan will load in
        </Banner>
      );
    }
    return (
      <ProblemCard icon={Hourglass} title="OpenAI needs a moment" className={className} timer={<RetryTimer seconds={wait} />}>
        <p>Too many plans at once. Everything below is Riot data and is already loaded.</p>
      </ProblemCard>
    );
  }

  if (variant === "banner") {
    return (
      <Banner icon={CloudOff} className={className} action={<RetryTimer seconds={wait} variant="banner" />}>
        OpenAI didn&apos;t answer. Retrying in
      </Banner>
    );
  }
  return (
    <ProblemCard icon={CloudOff} title="OpenAI didn't answer" className={className} timer={<RetryTimer seconds={wait} />}>
      <p>The plan couldn&apos;t be generated. Their kit and your games are below either way.</p>
    </ProblemCard>
  );
}

/** The first partial-failure notice for a section (they usually share a cause). */
export function Notices({ notices, context }: { notices: RiotApiError[]; context?: string }) {
  return notices[0] ? <RiotErrorNotice error={notices[0]} variant="banner" context={context} /> : null;
}

export function EmptyNote({
  title,
  children,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl border border-dashed border-border p-6 text-sm",
        className,
      )}
    >
      <p className="font-semibold text-foreground">{title}</p>
      {children && <div className="text-muted-foreground">{children}</div>}
    </div>
  );
}

/** Heading + body wrapper shared by profile sections. */
export function Panel({
  title,
  description,
  action,
  children,
  className,
  id,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    // min-w-0 lets panels shrink inside grids; wide tables then scroll
    // within their own wrapper instead of widening the page.
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("min-w-0 rounded-2xl bg-card p-5 ring-1 ring-inset ring-border", className)}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="font-display text-base font-bold text-foreground">
            {title}
          </h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
