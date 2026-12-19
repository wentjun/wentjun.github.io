import styles from './home.module.css';

interface HeadStyles {
  head?: string;
  pupil?: string;
  lid?: string;
}

function Eye({ x, extra }: { x: number; extra: HeadStyles }) {
  return (
    <g className={styles.socket} transform={`translate(${x} 48)`}>
      <g className={styles.eye}>
        <circle r="9" fill="#ffc23c" />
        <ellipse
          fill="#0a090a"
          rx="3"
          ry="5"
          className={`${styles.pupil} ${extra.pupil ?? ''}`}
        />
      </g>
      <path
        d="M-7 1Q0 6 7 1"
        className={`${styles.lid} ${extra.lid ?? ''}`}
        fill="none"
        stroke="#ffbd45"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </g>
  );
}

export function Paw({ x }: { x: number }) {
  return (
    <g className={styles.paw} transform={`translate(${x} 53)`}>
      <path
        d="M0 16C0 -5 28 -5 30 14C31 23 25 26 21 22C19 29 11 29 9 23C3 27 0 22 0 16Z"
        stroke="#39302c"
        strokeWidth="1.1"
      />
      <path
        d="M9 23Q8 20 9 17M21 22Q22 20 21 17"
        stroke="#39302c"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </g>
  );
}

export function Cat() {
  return (
    <svg
      viewBox="0 0 180 100"
      fill="#0a090a"
      aria-hidden="true"
      focusable="false"
    >
      <path
        data-tail=""
        d="M100 90C132 90 174 83 174 54C174 24 125 23 132 52"
        stroke="#0a090a"
        strokeWidth="5.5"
        strokeLinecap="round"
        fill="none"
      />
      <CatHead prefix="cat" />
      <Paw x={4} />
      <Paw x={76} />
    </svg>
  );
}

export function CatHead({
  prefix,
  extra = {},
}: {
  prefix: string;
  extra?: HeadStyles;
}) {
  return (
    <>
      <defs>
        <linearGradient
          id={`${prefix}-shade`}
          gradientUnits="userSpaceOnUse"
          x1="13"
          y1="5"
          x2="96"
          y2="23"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <stop key={i} offset={i / 8} stopColor="#0a090a" />
          ))}
        </linearGradient>
        <filter
          id={`${prefix}-edge`}
          x="-25%"
          y="-35%"
          width="150%"
          height="170%"
          colorInterpolationFilters="sRGB"
        >
          <feOffset in="SourceAlpha" dx="-1.15" dy="1.75" result="offset" />
          <feComposite
            in="SourceAlpha"
            in2="offset"
            operator="out"
            result="rim"
          />
          <feGaussianBlur in="rim" stdDeviation=".56" result="soft" />
          <feFlood floodOpacity="0" />
          <feComposite in2="soft" operator="in" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode />
          </feMerge>
        </filter>
      </defs>
      <g
        data-head=""
        className={`${styles.head} ${extra.head ?? ''}`}
        filter={`url(#${prefix}-edge)`}
        fill={`url(#${prefix}-shade)`}
      >
        <path d="M18 44C18 23 32 13 55 13S92 24 92 44C92 62 77 65 55 65S18 61 18 44Z" />
        <path
          data-ear=""
          className={styles.ear}
          d="M20 34C16 25 14 2 18 1Q25 0 43 18Z"
        />
        <path
          data-ear=""
          className={styles.ear}
          d="M90 34C94 25 96 2 92 1Q84 0 67 18Z"
        />
        <Eye extra={extra} x={40} />
        <Eye extra={extra} x={70} />
      </g>
    </>
  );
}
