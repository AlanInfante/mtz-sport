/**
 * GA4 for the public storefront, as the standard two-part snippet:
 *  - `<script async src=…gtag/js>` — React 19 hoists it into <head>; `async` means it downloads in
 *    parallel and never blocks parsing or the first render (nor the LCP image);
 *  - a tiny inline initialiser that only queues commands on `dataLayer`.
 * `measurementId` is validated by src/lib/env.ts (`G-[A-Z0-9]+`), so it is safe to interpolate.
 */
export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  const init = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${measurementId}');`;

  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static snippet; measurementId is validated against /^G-[A-Z0-9]+$/ */}
      <script id="ga4-init" dangerouslySetInnerHTML={{ __html: init }} />
    </>
  );
}
