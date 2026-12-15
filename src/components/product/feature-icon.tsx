import type { FeatureKey } from "@/data/catalog";

/**
 * A small line icon per feature tag, with one gentle looping motion (keyframes in globals.css: nf-ripple,
 * nf-rise, nf-slide, nf-draw, nf-seal, nf-drop). Ink lines; the moving part in brand red. With reduced motion the
 * site stops animations and each icon rests on its last frame, which is drawn to read on its own.
 */
export function FeatureIcon({ feature }: { feature: FeatureKey }) {
  const common = {
    viewBox: "0 0 48 48",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "size-12 text-ink",
    "aria-hidden": true,
  };

  switch (feature) {
    case "induction":
      return (
        <svg {...common}>
          <rect x="6" y="30" width="36" height="8" rx="3" />
          {[0, 1, 2].map((i) => (
            <ellipse
              key={i}
              cx="24"
              cy="22"
              rx={7 + i * 5}
              ry={2.5 + i * 1.6}
              className="nf-ripple text-brand"
              stroke="currentColor"
              style={{ animationDelay: `${i * 0.5}s` }}
            />
          ))}
        </svg>
      );
    case "glassLid":
      return (
        <svg {...common}>
          <path d="M8 32 Q24 16 40 32 Z" />
          <path d="M22 21.5 v-3 h4 v3" />
          <path d="M6 34 h36" />
          {[0, 1].map((i) => (
            <path
              key={i}
              d={`M${20 + i * 8} 14 q-2 -3 0 -6 q2 -3 0 -6`}
              className="nf-rise text-brand"
              stroke="currentColor"
              style={{ animationDelay: `${i * 0.9}s` }}
            />
          ))}
        </svg>
      );
    case "ceramic":
      return (
        <svg {...common}>
          {/* A pan seen from the side, with a bead gliding across its non-stick surface. */}
          <path d="M5 22 h30 l-3.2 10.5 a3 3 0 0 1 -2.9 2.1 h-17.8 a3 3 0 0 1 -2.9 -2.1 Z" />
          <path d="M35 24 h8.5" strokeWidth={3} />
          <circle cx="20" cy="18.5" r="2.6" className="nf-slide text-brand" fill="currentColor" stroke="none" />
        </svg>
      );
    case "pfasFree":
      return (
        <svg {...common}>
          <path d="M24 6 L38 11 V23 C38 32 32 38 24 42 C16 38 10 32 10 23 V11 Z" />
          <path d="M17 24 l5 5 l9 -10" className="nf-draw text-brand" stroke="currentColor" pathLength={1} />
        </svg>
      );
    case "woodHandle":
      return (
        <svg {...common}>
          <rect x="6" y="19" width="36" height="10" rx="5" />
          <path d="M12 23 q6 -2 12 0 t12 0" className="nf-draw text-brand" stroke="currentColor" pathLength={1} />
          <path d="M14 26 q5 -1.5 10 0 t9 0" strokeOpacity={0.4} />
        </svg>
      );
    case "airtight":
      return (
        <svg {...common}>
          <rect x="9" y="22" width="30" height="18" rx="3" />
          <g className="nf-seal">
            <rect x="7" y="16" width="34" height="5" rx="2" />
            <path d="M7 18.5 h-1.5 v6 M41 18.5 h1.5 v6" className="text-brand" stroke="currentColor" />
          </g>
        </svg>
      );
    case "ovenSafe":
      return (
        <svg {...common}>
          <rect x="7" y="8" width="34" height="32" rx="3" />
          <rect x="12" y="16" width="24" height="18" rx="2" />
          <path d="M12 12 h4 M20 12 h4" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M${18 + i * 6} 31 q-1.5 -2.5 0 -5 q1.5 -2.5 0 -5`}
              className="nf-rise text-brand"
              stroke="currentColor"
              style={{ animationDelay: `${i * 0.6}s` }}
            />
          ))}
        </svg>
      );
    case "dishwasher":
      return (
        <svg {...common}>
          <rect x="9" y="6" width="30" height="36" rx="3" />
          <path d="M9 13 h30" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M${17 + i * 7} 20 c-2 3 -2 5 0 5 c2 0 2 -2 0 -5 Z`}
              className="nf-drop text-brand"
              stroke="currentColor"
              style={{ animationDelay: `${i * 0.45}s` }}
            />
          ))}
        </svg>
      );
    case "microwave":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="38" height="26" rx="3" />
          <path d="M33 16 v16" />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M${11 + i * 6} 18 q3 6 0 12`}
              className="nf-ripple text-brand"
              stroke="currentColor"
              style={{ animationDelay: `${i * 0.4}s` }}
            />
          ))}
        </svg>
      );
  }
}
