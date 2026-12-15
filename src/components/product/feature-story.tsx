import type { Dictionary } from "@/i18n/dictionaries/uz";
import type { Product } from "@/data/catalog";
import { Reveal } from "@/components/ui/reveal";
import { CoatingLayers, type Layer } from "./coating-layers";
import { FeatureIcon } from "./feature-icon";

/**
 * The product page's story section: the category's short story, then what this product is made of and can do.
 * Ceramic cookware gets an animated cut-away of its layers; every feature tag gets a tile with a small animated
 * icon and one line on what it means. Products without tags keep just the story.
 */
export function FeatureStory({
  product,
  t,
  catalog,
}: {
  product: Product;
  t: Dictionary["detail"];
  catalog: Dictionary["catalog"];
}) {
  const story = t.story[product.category];
  const features = product.features ?? [];
  const cookware = product.category === "cookware";
  const showLayers = cookware && features.includes("ceramic");
  const layers: Layer[] = [
    { key: "coating", label: t.layers.coating, note: t.layers.coatingNote },
    { key: "body", label: t.layers.body, note: t.layers.bodyNote },
    ...(features.includes("induction")
      ? [{ key: "base" as const, label: t.layers.base, note: t.layers.baseNote }]
      : []),
  ];
  // Beside the layers, up to three tiles stack in one column; more go two by two.
  const tileCols = showLayers
    ? features.length > 3
      ? "sm:grid-cols-2"
      : "sm:grid-cols-2 lg:grid-cols-1"
    : features.length >= 4
      ? "sm:grid-cols-2 lg:grid-cols-4"
      : features.length === 3
        ? "sm:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-1";

  // Without the layers and with one or two tiles, the story and the tiles share a row instead of leaving half of it empty.
  const sideBySide = !showLayers && features.length > 0 && features.length <= 2;

  return (
    <section
      aria-labelledby="story-title"
      className={`mx-auto max-w-6xl py-20 lg:py-24 ${sideBySide ? "lg:grid lg:grid-cols-2 lg:items-center lg:gap-16" : ""}`}
    >
      <Reveal className="max-w-xl">
        <p className="caption-1 text-ink">
          {product.name} · {catalog.categories[product.category]}
        </p>
        <h2 id="story-title" className="heading-5 mt-1 text-ink">
          {story.title}
        </h2>
        <p className="body-6 mt-4 text-ink-soft">{story.body}</p>
      </Reveal>

      {(showLayers || features.length > 0) && (
        <div
          className={`mt-10 grid gap-4 ${showLayers ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""} ${sideBySide ? "lg:mt-0" : ""}`}
        >
          {showLayers && (
            <Reveal>
              <CoatingLayers
                layers={layers}
                title={t.layers.title}
                pfas={cookware ? { word: "PFAS", note: t.layers.pfasNote } : null}
              />
            </Reveal>
          )}
          {features.length > 0 && (
            <ul className={`grid content-start gap-4 ${tileCols}`}>
              {features.map((f, i) => (
                <li key={f}>
                  <Reveal delay={0.08 * i} className="h-full">
                    <div className="flex h-full items-start gap-4 rounded-2xl bg-mist p-5">
                      <span className="shrink-0">
                        <FeatureIcon feature={f} />
                      </span>
                      <span>
                        <span className="title-4 block text-ink">{catalog.features[f]}</span>
                        <span className="body-6 mt-1 block text-ink-soft">{t.featureNotes[f]}</span>
                      </span>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
