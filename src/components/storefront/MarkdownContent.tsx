import Markdown from "react-markdown";

/**
 * Renders operator-written Markdown safely. react-markdown builds React elements (it never injects
 * raw HTML: embedded tags are shown as text) and its default URL policy drops javascript: links.
 * The page already has an <h1> (the post title), so Markdown "#" headings are demoted to <h2>.
 */
export function MarkdownContent({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-4 text-base leading-7 [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h3]:mt-4 [&_h3]:text-xl [&_h3]:font-semibold [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:underline">
      <Markdown
        components={{
          h1: ({ children: content }) => <h2>{content}</h2>,
          a: ({ href, children: content }) => {
            const external = typeof href === "string" && /^https?:\/\//.test(href);
            return (
              <a
                href={href}
                {...(external ? { rel: "noopener noreferrer nofollow", target: "_blank" } : {})}
              >
                {content}
              </a>
            );
          },
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
