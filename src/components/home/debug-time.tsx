import styles from './room-debug.module.css';

const times = { Dawn: 405, Noon: 750, Golden: 1110, Night: 0 };

function clock(value: number) {
  return [Math.floor(value / 60), Math.floor(value % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export default function DebugTime({
  minute,
  live,
  onChange,
}: {
  minute: number;
  live: boolean;
  onChange: (minute: number | null) => void;
}) {
  return (
    <>
      <div className={styles.row}>
        <label htmlFor="sg-minute">
          <span>{clock(minute)}</span> SGT
        </label>
        <button
          type="button"
          onClick={() => onChange(null)}
          title="Follow Singapore time"
          aria-pressed={live}
        >
          {live ? 'Live' : 'Go live'}
        </button>
      </div>
      <input
        id="sg-minute"
        aria-label="Singapore time"
        aria-valuetext={`${clock(minute)} SGT`}
        type="range"
        min="0"
        max="1439"
        value={minute}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
      <div className={styles.grid}>
        {Object.entries(times).map(([name, value]) => (
          <button
            key={name}
            type="button"
            aria-pressed={minute === value && !live}
            onClick={() => onChange(value)}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
