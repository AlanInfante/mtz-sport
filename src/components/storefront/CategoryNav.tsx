import Link from "next/link";

type CategoryLink = { slug: string; name: string; isComboCategory: boolean };

export function CategoryNav({
  categories,
  activeSlug,
}: {
  categories: CategoryLink[];
  activeSlug?: string;
}) {
  const links = categories.filter((category) => !category.isComboCategory);
  return (
    <nav aria-label="Categorías" className="flex flex-wrap gap-2">
      <Link
        href="/productos"
        aria-current={activeSlug ? undefined : "page"}
        className={chip(!activeSlug)}
      >
        Todos
      </Link>
      {links.map((category) => (
        <Link
          key={category.slug}
          href={`/productos/${category.slug}`}
          aria-current={category.slug === activeSlug ? "page" : undefined}
          className={chip(category.slug === activeSlug)}
        >
          {category.name}
        </Link>
      ))}
      <Link href="/combos" className={chip(false)}>
        Combos
      </Link>
    </nav>
  );
}

function chip(active: boolean) {
  return [
    "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
    active
      ? "border-primary bg-primary text-primary-fg"
      : "border-border bg-card hover:border-inverse hover:bg-inverse hover:text-on-inverse",
  ].join(" ");
}
