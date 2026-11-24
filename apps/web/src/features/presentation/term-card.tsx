import { t } from "@/app/i18n.ts";
import type { LexicalItem } from "@mh/core";
import { Diagram } from "@mh/diagrams";
import { cn } from "@mh/ui/lib/utils";

interface TermCardProps {
  item: LexicalItem;
  size?: "lg" | "md" | "sm";
  /** `split` puts the diagram beside the text on wide screens (lg only). */
  layout?: "stacked" | "split";
  playing?: boolean;
  className?: string;
}

/** A lexical item with its moving diagram — the unit every mode is built from. */
export function TermCard({
  item,
  size = "lg",
  layout = "stacked",
  playing = true,
  className,
}: TermCardProps) {
  return (
    <article
      className={cn(
        "flex flex-col",
        size === "lg" ? "gap-5" : "gap-3",
        layout === "split" &&
          "lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:gap-6",
        className,
      )}
      aria-label={item.lemma}
    >
      <div
        className={cn(
          "overflow-hidden border border-primary/20 bg-module-soft/45",
          size === "lg" ? "rounded-xl p-1" : "rounded-lg p-0.5",
        )}
      >
        <Diagram
          spec={item.diagram}
          playing={playing}
          label={t("Clip: {word}", { word: item.lemma })}
        />
      </div>

      <div className={cn("flex flex-col", size === "lg" ? "gap-2.5" : "gap-1.5")}>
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
        {item.romanization && (
          <p
            className={cn(
              "text-muted-foreground",
              size === "lg" ? "text-2xl" : size === "md" ? "text-base" : "text-sm",
            )}
          >
            {item.romanization}
          </p>
        )}

        {item.variants.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {t("also")}{" "}
            {item.variants.map((variant, i) => (
              <span key={variant.form}>
                {i > 0 && ", "}
                <em className="font-medium text-foreground not-italic">{variant.form}</em>
                {variant.label && <span> (“{variant.label}”)</span>}
              </span>
            ))}
          </p>
        )}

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
