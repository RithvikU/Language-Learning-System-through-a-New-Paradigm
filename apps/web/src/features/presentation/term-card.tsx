import type { LexicalItem } from "@mh/core";
import { Diagram } from "@mh/diagrams";
import { Badge } from "@mh/ui/components/badge";
import { cn } from "@mh/ui/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");

interface TermCardProps {
  item: LexicalItem;
  /** 1-based position, shown as "03 / 20". */
  position?: { number: number; total: number };
  size?: "lg" | "md" | "sm";
  /** `split` puts the diagram beside the text on wide screens (lg only). */
  layout?: "stacked" | "split";
  playing?: boolean;
  className?: string;
}

/** A lexical item with its moving diagram — the unit every mode is built from. */
export function TermCard({
  item,
  position,
  size = "lg",
  layout = "stacked",
  playing = true,
  className,
}: TermCardProps) {
  return (
    <article
      className={cn(
        "flex flex-col",
        size === "lg" ? "gap-6" : "gap-3",
        layout === "split" &&
          "lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center lg:gap-10",
        className,
      )}
      aria-label={item.lemma}
    >
      <div
        className={cn(
          "overflow-hidden border bg-module-soft/50",
          size === "lg" ? "rounded-2xl p-3 sm:p-5" : "rounded-xl p-2",
        )}
      >
        <Diagram spec={item.diagram} playing={playing} label={`Diagram: ${item.lemma}`} />
      </div>

      <div className={cn("flex flex-col", size === "lg" ? "gap-3 px-1" : "gap-1.5 px-0.5")}>
        <div className="flex items-baseline justify-between gap-3">
          <h2
            className={cn(
              "font-semibold tracking-tight text-foreground",
              size === "lg" && "text-5xl sm:text-6xl",
              size === "md" && "text-2xl",
              size === "sm" && "text-lg",
            )}
          >
            {item.lemma}
          </h2>
          {position && (
            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {pad(position.number)} / {pad(position.total)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <Badge variant="outline" className="font-normal">
            {item.partOfSpeech}
          </Badge>
          {item.variants.length > 0 && (
            <span>
              also{" "}
              {item.variants.map((variant, i) => (
                <span key={variant.form}>
                  {i > 0 && ", "}
                  <em className="font-medium text-foreground not-italic">{variant.form}</em>
                  {variant.label && <span> (“{variant.label}”)</span>}
                </span>
              ))}
            </span>
          )}
        </div>

        {item.definition && (
          <p
            className={cn(
              "text-pretty text-foreground/85",
              size === "lg" && "max-w-prose text-lg leading-relaxed sm:text-xl",
              size === "md" && "text-base leading-relaxed",
              size === "sm" && "line-clamp-3 text-sm leading-snug",
            )}
          >
            {item.definition}
          </p>
        )}
      </div>
    </article>
  );
}
