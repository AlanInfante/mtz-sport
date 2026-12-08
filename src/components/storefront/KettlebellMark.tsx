/**
 * The kettlebell from the MTZ Sports logo, redrawn as a flat shape in currentColor so it can be set
 * at any size and in any token colour (watermarks, tiles, labels). Decorative: hidden from AT.
 */
export function KettlebellMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 220"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="currentColor"
    >
      {/* Handle: a thick rounded arch with the grip hole cut out (evenodd). */}
      <path
        fillRule="evenodd"
        d="M44 96C30 70 34 34 62 18 84 6 116 6 138 18c28 16 32 52 18 78l-26-6c8-16 8-38-8-48-14-8-30-8-44 0-16 10-16 32-8 48z"
      />
      {/* Bell. */}
      <circle cx="100" cy="140" r="76" />
    </svg>
  );
}
