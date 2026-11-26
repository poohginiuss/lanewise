import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "UI Preview",
  description:
    "Every component in the design system with its variants, states and tokens.",
};

export default function UiPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
