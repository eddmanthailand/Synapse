type SynapseLogoProps = {
  className?: string;
};

export function SynapseMark({ className }: SynapseLogoProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      viewBox="0 0 64 64"
      fill="none"
    >
      <path
        d="M9 42C15.5 31.5 22 24.5 28.2 28.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="5"
      />
      <path
        d="M35.8 35.5C42.3 42 49.5 37.2 55 23"
        stroke="var(--synapse-accent, #83b947)"
        strokeLinecap="round"
        strokeWidth="5"
      />
      <circle cx="32" cy="32" r="3.8" fill="var(--synapse-accent, #83b947)" />
    </svg>
  );
}

export default function SynapseLogo({ className }: SynapseLogoProps) {
  return (
    <span aria-label="Synapse" className={`synapse-logo ${className ?? ""}`} role="img">
      <SynapseMark className="synapse-logo-symbol" />
      <span aria-hidden="true" className="synapse-logo-wordmark">
        SYNAPSE
      </span>
    </span>
  );
}
