import { SiteFooter, SiteHeader } from "@/components/lol/site-shell";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main id="content" tabIndex={-1} className="flex-1 outline-hidden">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
