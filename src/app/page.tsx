import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold">Environment ready</h1>
      <p className="text-muted-foreground">Placeholder page. Replace src/app/page.tsx.</p>
      <ThemeToggle />
    </main>
  );
}
