export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 animate-fade-in">
      <div className="w-20 h-20 rounded-2xl bg-linen flex items-center justify-center mb-6">
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-stone"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="m15 9-6 6" />
          <path d="m9 9 6 6" />
        </svg>
      </div>
      <h1 className="font-serif text-2xl text-espresso mb-2">Page not found</h1>
      <p className="text-sm text-clay mb-6 text-center max-w-xs">
        The page you&rsquo;re looking for doesn&rsquo;t exist or has been moved.
      </p>
      <a
        href="/"
        className="inline-flex items-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-terracotta-deep"
      >
        Back to stash
      </a>
    </div>
  );
}
