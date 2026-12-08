/** Dark title band at the top of every catalog listing (all products, a category, combos). */
export function CatalogHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="bleed -mt-8 bg-inverse py-12 text-on-inverse">
      <div className="flex animate-rise flex-col gap-4">
        <h1 className="text-4xl leading-none font-extrabold tracking-tighter text-balance sm:text-6xl">
          {title}
        </h1>
        <p className="max-w-2xl text-lg text-on-inverse-muted">{description}</p>
      </div>
    </header>
  );
}
