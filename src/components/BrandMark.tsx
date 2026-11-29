export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="24" height="24" rx="6" fill="#18181B" />
      <rect x="6.5" y="6.5" width="6" height="6" rx="1.2" stroke="#FFFFFF" strokeWidth="1.75" />
      <rect x="15.5" y="6.5" width="6" height="6" rx="1.2" stroke="#FFFFFF" strokeWidth="1.75" />
      <rect x="6.5" y="15.5" width="6" height="6" rx="1.2" stroke="#FFFFFF" strokeWidth="1.75" />
      <rect x="15.5" y="15.5" width="2.5" height="2.5" rx="0.6" fill="#818CF8" />
      <rect x="19" y="15.5" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" />
      <rect x="15.5" y="19" width="2.5" height="2.5" rx="0.6" fill="#FFFFFF" />
      <rect x="19" y="19" width="2.5" height="2.5" rx="0.6" fill="#4F46E5" />
    </svg>
  );
}
