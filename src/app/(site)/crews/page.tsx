import type { Metadata } from "next";
import { FileUp, Trophy, UserPlus, Users } from "lucide-react";
import { CreateCrewForm, YourCrews } from "@/components/crews/crew-controls";
import { Panel } from "@/components/lol/states";

export const metadata: Metadata = {
  title: "Crews",
  description: "Rank your custom-game group: who carries, who feeds, which duos win.",
};

const STEPS = [
  {
    icon: Users,
    title: "Create a crew",
    body: "Name it and pick your server. You get a private invite link to share with the group.",
  },
  {
    icon: UserPlus,
    title: "Add your regulars",
    body: "Add everyone from your first replay in one click, or search by name. Up to 12 people, and only those happy to share their custom games with the group.",
  },
  {
    icon: FileUp,
    title: "Upload replays",
    body: "After a session, drop the custom games' replay files in. One person can upload for everyone.",
  },
  {
    icon: Trophy,
    title: "See who carries",
    body: "A leaderboard scored against the same lobby, plus awards, best duos and rivalries.",
  },
];

export default function CrewsPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-14 sm:px-6">
      <section className="flex flex-col gap-4">
        <p className="inline-flex w-max items-center gap-2 rounded-md bg-primary-light px-3 py-1 text-xs font-semibold text-primary-light-foreground ring-1 ring-inset ring-primary-ring">
          <Users className="size-3.5" aria-hidden />
          Crews · for custom games
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
          Rank your custom-game crew
        </h1>
        <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">
          Riot&apos;s API doesn&apos;t show custom games, so Lanewise reads them from the replay files the
          League client saves. Add your 8–10 regulars, drop in replays after each session, and find out
          who carries and who feeds.
        </p>
      </section>

      <div className="grid gap-8 md:grid-cols-[1fr_22rem]">
        <ol className="grid gap-3 sm:grid-cols-2">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="flex flex-col gap-2 rounded-2xl bg-card p-5 ring-1 ring-inset ring-border">
              <span className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-primary-light text-primary-light-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="text-xs font-semibold text-muted-foreground">Step {i + 1}</span>
              </span>
              <h2 className="font-display text-base font-bold text-foreground">{title}</h2>
              <p className="text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
        <Panel id="create" title="Create a crew">
          <CreateCrewForm />
        </Panel>
      </div>

      <YourCrews />
    </div>
  );
}
