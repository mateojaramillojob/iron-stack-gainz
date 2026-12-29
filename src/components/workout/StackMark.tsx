/** A loaded barbell: the app's mark, same drawing as the icon. */
const StackMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <g fill="currentColor">
      <rect x="0" y="18.4" width="40" height="3.2" />
      <rect x="6.6" y="10.5" width="4" height="19" rx="1" />
      <rect x="29.4" y="10.5" width="4" height="19" rx="1" />
      <rect x="2.6" y="14" width="3" height="12" rx="0.8" />
      <rect x="34.4" y="14" width="3" height="12" rx="0.8" />
    </g>
    <g fill="hsl(var(--signal))">
      <rect x="11.6" y="5" width="4.8" height="30" rx="1.2" />
      <rect x="23.6" y="5" width="4.8" height="30" rx="1.2" />
    </g>
  </svg>
);

export default StackMark;
