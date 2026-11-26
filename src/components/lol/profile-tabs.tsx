import { FEATURES } from "@/lib/features";
import { SectionTabs, type SectionTab } from "./section-tabs";

const TABS: SectionTab[] = [
  { segment: null, label: "Overview" },
  ...FEATURES.map((f) => ({ segment: f.tab, label: f.nav })),
];

export function ProfileTabs({ basePath }: { basePath: string }) {
  return <SectionTabs label="Profile sections" basePath={basePath} tabs={TABS} />;
}
