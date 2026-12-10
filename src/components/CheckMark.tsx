// A check mark on a selected option whose colour alone doesn't set it apart:
// a yellow option on the sand track or beside outlined ones (WCAG 1.4.1,
// 1.4.11; #157). Decorative: `aria-pressed` tells screen readers.
export function CheckMark() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-check-mark=""
    >
      <path d="M5 12.5 L10 17.5 L19 7" />
    </svg>
  )
}
