/** Dark title band at the top of every catalog listing (all products, a category, combos). */
export function CatalogHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="bleed -mt-8 bg-inverse py-12 text-on-inverse">
      <div className="flex animate-rise flex-col gap-4">
        <h1 className="text-4xl leading-none font-extrabold tracking-tight sm:text-6xl sm:uppercase">
          {title}
        </h1>
        <p className="max-w-2xl text-lg">{description}</p>
      </div>
    </header>
  );
}
