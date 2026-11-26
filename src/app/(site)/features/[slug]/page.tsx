import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { SearchForm } from "@/components/lol/search-form";
import { FEATURES, getFeature } from "@/lib/features";

export const dynamicParams = false;

export function generateStaticParams() {
  return FEATURES.map((feature) => ({ slug: feature.slug }));
}

export async function generateMetadata({ params }: PageProps<"/features/[slug]">): Promise<Metadata> {
  const feature = getFeature((await params).slug);
  return { title: feature?.title ?? "Feature", description: feature?.body };
}

/** Explains one feature and sends a search straight to that profile section. */
export default async function FeaturePage({ params }: PageProps<"/features/[slug]">) {
  const feature = getFeature((await params).slug);
  if (!feature) notFound();
  const Icon = feature.icon;
  const others = FEATURES.filter((f) => f.slug !== feature.slug);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-14 sm:px-6">
      <section className="flex flex-col gap-5">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-light text-primary-light-foreground">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold tracking-wide text-primary-light-foreground uppercase">
            {feature.title}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            {feature.lead}
          </h1>
          <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">{feature.body}</p>
        </div>
        <div className="max-w-3xl">
          <SearchForm size="lg" tab={feature.tab} />
          <p className="mt-2 text-xs text-muted-foreground">
            Search a Riot ID to open this section of their profile. {feature.data}
          </p>
        </div>
      </section>

      <section aria-labelledby="points-title" className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl bg-card p-6 ring-1 ring-inset ring-border">
          <h2 id="points-title" className="font-display text-lg font-bold text-foreground">
            What you get
          </h2>
          <ul className="flex flex-col gap-2.5">
            {feature.points.map((point) => (
              <li key={point} className="flex gap-2.5 text-sm text-muted-foreground">
                <Check className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl bg-card p-6 ring-1 ring-inset ring-border">
          <h2 className="font-display text-lg font-bold text-foreground">More features</h2>
          <ul className="flex flex-col gap-1">
            {others.map((other) => {
              const OtherIcon = other.icon;
              return (
                <li key={other.slug}>
                  <Link
                    href={`/features/${other.slug}`}
                    className="flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent"
                  >
                    <OtherIcon className="size-4 shrink-0 text-primary-light-foreground" aria-hidden />
                    <span className="shrink-0 text-sm font-medium text-foreground">{other.title}</span>
                    <span className="min-w-0 truncate text-xs text-muted-foreground">{other.lead}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
