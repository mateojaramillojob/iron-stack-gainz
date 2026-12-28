/** A weight stack with the pin set: the app's mark, same drawing as the icon. */
const StackMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect x="4" y="4" width="32" height="6" fill="currentColor" />
    <rect x="4" y="12.6" width="32" height="6" fill="currentColor" />
    <rect x="4" y="21.2" width="32" height="6" fill="hsl(var(--signal))" />
    <rect x="4" y="29.8" width="32" height="6" fill="currentColor" opacity="0.3" />
  </svg>
);

export default StackMark;
