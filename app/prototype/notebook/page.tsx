import { notFound } from "next/navigation";
import NotebookPrototype from "./NotebookPrototype";

export const metadata = {
  title: "Notebook prototype",
  robots: { index: false, follow: false },
};

export default async function NotebookPrototypePage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string; post?: string; month?: string }>;
}) {
  // A design review surface only; it must not become a published product route.
  if (process.env.NODE_ENV !== "development") notFound();
  const { screen, post, month } = await searchParams;
  return (
    <NotebookPrototype
      screen={screen === "read" || screen === "feed" ? screen : "trade"}
      postId={post ?? "before-the-entry"}
      month={month}
    />
  );
}
