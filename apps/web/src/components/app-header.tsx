import { ThemeToggle } from "./theme-toggle.tsx";

export function AppHeader() {
  return (
    <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-end px-4 sm:px-6">
      <ThemeToggle />
    </header>
  );
}
