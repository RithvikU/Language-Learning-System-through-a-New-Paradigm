import "./playground.css";
import { createBundledContentSource } from "@mh/content";
import type { Module } from "@mh/core";
import { StrictMode, useEffect, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { Diagram } from "../src/index.ts";

const source = createBundledContentSource();

function Playground() {
  const [modules, setModules] = useState<Module[]>([]);
  const [playing, setPlaying] = useState(() => !new URLSearchParams(location.search).has("paused"));
  const [dark, setDark] = useState(() => new URLSearchParams(location.search).has("dark"));

  useEffect(() => {
    void source
      .listModules()
      .then((list) => Promise.all(list.map((m) => source.getModule(m.id))))
      .then(setModules);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  return (
    <main className="min-h-svh bg-background p-6 text-foreground">
      <header className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-semibold">Diagram playground</h1>
        <button
          type="button"
          className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? "Pause all" : "Play all"}
        </button>
        <button
          type="button"
          className="rounded-md border px-3 py-1 text-sm"
          onClick={() => setDark((d) => !d)}
        >
          {dark ? "Light" : "Dark"}
        </button>
      </header>
      {modules.map((module) => (
        <section
          key={module.id}
          className="mb-10"
          style={{ "--module-hue": module.appearance.hue } as CSSProperties}
        >
          <h2 className="mb-3 font-medium">{module.title}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
            {module.items.map((item) => (
              <figure key={item.id} className="rounded-xl border bg-card p-3" data-item={item.id}>
                <Diagram spec={item.diagram} playing={playing} label={item.lemma} />
                <figcaption className="mt-2 text-sm font-medium">
                  {item.lemma}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">
                    {item.diagram?.kind ?? "—"}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
