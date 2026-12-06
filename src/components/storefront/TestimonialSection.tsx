import Image from "next/image";

type Testimonial = { id: string; customerName: string; quote: string; photoUrl: string | null };

/** Trust section for the homepage. Renders nothing at all when there is nothing to show. */
export function TestimonialSection({ testimonials }: { testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;

  return (
    <section aria-labelledby="testimonios" className="reveal flex flex-col gap-8">
      <h2
        id="testimonios"
        className="text-3xl font-extrabold tracking-tight sm:text-5xl sm:uppercase"
      >
        Lo que dicen nuestros clientes
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {testimonials.map((item) => (
          <li key={item.id} className="flex">
            <figure className="flex w-full flex-col gap-6 rounded-card bg-card p-8">
              <blockquote className="text-xl leading-relaxed font-semibold">
                “{item.quote}”
              </blockquote>
              <figcaption className="mt-auto flex items-center gap-3">
                {item.photoUrl ? (
                  <span className="relative size-10 shrink-0 overflow-hidden rounded-full bg-muted">
                    <Image src={item.photoUrl} alt="" fill sizes="40px" className="object-cover" />
                  </span>
                ) : null}
                <span className="font-semibold">{item.customerName}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
