import { CSSProperties } from 'react';

// Lightweight inline SVG icon set. Plain frontend only — no icon package.
const paths: Record<string, JSX.Element> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M16.5 16.5 21 21" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  doc: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M9 8.5h6M9 12.5h6M9 16.5h3.5" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20c.3-3.2 2.6-5 5.5-5s5.2 1.8 5.5 5" />
      <circle cx="16.8" cy="9.2" r="2.6" />
      <path d="M16.2 15.3c2.5.4 4.1 2.1 4.3 4.7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.5M12 18v2.5M4.6 7.5l2.2 1.3M17.2 15.2l2.2 1.3M4.6 16.5l2.2-1.3M17.2 8.8l2.2-1.3" />
    </>
  ),
  spark: <path d="M12 3.5l1.7 5.6 5.8 1.7-5.8 1.7-1.7 5.6-1.7-5.6-5.8-1.7 5.8-1.7z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
    </>
  ),
  moon: (
    <path
      d="M20.3 14.8A7.3 7.3 0 019.2 3.7 8.4 8.4 0 1020.3 14.8z"
      fill="currentColor"
      stroke="none"
    />
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.6" />
    </>
  ),
  out: <path d="M9.5 5H5.5v14h4M14 12h7m0 0l-3-3m3 3l-3 3" />,
  shield: <path d="M12 3.5l6.8 2.7v4.9c0 4.4-2.9 7.4-6.8 8.9-3.9-1.5-6.8-4.5-6.8-8.9V6.2z" />,
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="M4.5 7.5l7.5 5.5 7.5-5.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" />
    </>
  ),
  chevR: <path d="M9.5 6l6 6-6 6" />,
  chevL: <path d="M14.5 6l-6 6 6 6" />,
  chevD: <path d="M6.5 9.5l5.5 5.5 5.5-5.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  check: <path d="M5.5 12.5l4.2 4.2L18.8 7.5" />,
  alert: (
    <>
<<<<<<< HEAD
      <path d="M12 4.5 21 19.5H3z" />
      <path d="M12 9v4.8" />
      <circle cx="12" cy="16.8" r="0.7" />
=======
      <path d="M12 8.5v4.5" />
      <path d="M12 16.2v.1" />
      <circle cx="12" cy="12" r="8.5" />
>>>>>>> origin/main
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.5l3 2" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M10 7V5.5A1.5 1.5 0 0111.5 4h1A1.5 1.5 0 0114 5.5V7" />
      <path d="M7.5 7l.9 12.5h7.2L16.5 7" />
    </>
  ),
  pen: <path d="M4.5 19.5l4.2-1L19.2 8a1.6 1.6 0 000-2.3l-.9-.9a1.6 1.6 0 00-2.3 0L5.5 15.3z" />,
  eye: (
    <>
      <path d="M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M5 15.5V6.8A1.8 1.8 0 016.8 5h8.7" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v10m0 0l-4-4m4 4l4-4" />
      <path d="M5 18.5h14" />
    </>
  ),
  archive: (
    <>
      <path d="M4.5 7.5h15" />
      <path d="M6.5 7.5V18a1.5 1.5 0 001.5 1.5h8A1.5 1.5 0 0017.5 18V7.5" />
      <path d="M9 11.5h6" />
    </>
  ),
  refresh: (
    <>
      <path d="M19 8.5V5h-3.5" />
      <path d="M19 5l-3.4 3.4a6.5 6.5 0 10.8 7.5" />
    </>
  ),
  dots: (
    <g fill="currentColor" stroke="none">
      <circle cx="5.5" cy="12" r="1.45" />
      <circle cx="12" cy="12" r="1.45" />
      <circle cx="18.5" cy="12" r="1.45" />
    </g>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5.5 20c.4-3.4 2.9-5.4 6.5-5.4s6.1 2 6.5 5.4" />
    </>
  )
};

type IconProps = {
  name: keyof typeof paths;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
};

export function Icon({ name, size = 18, strokeWidth = 1.8, className, style }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: 'block', flex: 'none', ...style }}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
