import { Fragment, type PointerEvent } from 'react';
import { type Journey, journeyMemory } from './journeys';
import {
  formatMonth,
  getVisitState,
  currentLocation as home,
  type Place,
} from './places';
import type { useTravelStory } from './use-travel-story';
import styles from './whereabouts.module.css';

const countries = new Intl.ListFormat('en', { style: 'short' });
const cities = new Intl.ListFormat('en');
function Dates({ firstMonth: first, lastMonth: last }: Journey) {
  if (first === last) return <time dateTime={first}>{formatMonth(first)}</time>;
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  return (
    <span className={styles.range}>
      <time dateTime={first}>
        {formatMonth(first).slice(0, 3)}
        {sameYear ? '' : ` ${first.slice(0, 4)}`}
      </time>
      {' – '}
      <time dateTime={last}>
        {formatMonth(last).slice(0, 3)} {last.slice(0, 4)}
      </time>
    </span>
  );
}

type Reader = ReturnType<typeof useTravelStory>;
export default function Journal({
  groups,
  reader,
  currentMonth,
  interactive,
}: {
  groups: readonly Journey[];
  reader: Reader;
  currentMonth: string;
  interactive: boolean;
}) {
  const { selectedId, select, preview, listRef } = reader;
  function point({ id }: Place) {
    return {
      'data-stop': id,
      'aria-pressed': selectedId === id,
      onClick: () => select(id),
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        if (
          reader.pace === 'idle' &&
          selectedId !== id &&
          event.pointerType === 'mouse' &&
          !event.buttons
        )
          preview(id);
      },
      onPointerLeave: () => preview(null),
      onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
        if (
          reader.pace === 'idle' &&
          selectedId !== id &&
          event.currentTarget.matches(':focus-visible')
        )
          preview(id);
      },
      onBlur: () => preview(null),
    };
  }
  function memory(group: Journey) {
    const record = journeyMemory(
      groups,
      group.id,
      currentMonth,
      selectedId,
      reader.remembered.get(group.id)
    );
    if (!record) return null;
    const { destination, prefix, suffix } = record;
    const date = formatMonth(destination.month);
    return (
      <p className={styles.memory}>
        {prefix}
        {cities.format(record.cities)} in{' '}
        <span className={styles.together}>
          {interactive ? (
            <button
              className={styles.remember}
              type="button"
              data-to={destination.id}
              aria-label={`${date}, ${destination.city}, ${destination.country}`}
              onClick={(event) => {
                const from = event.currentTarget
                  .closest('[data-entry]')
                  ?.getBoundingClientRect().top;
                select(destination.id);
                const target =
                  listRef.current?.querySelector<HTMLButtonElement>(
                    `[data-stop="${CSS.escape(destination.id)}"]`
                  );
                target?.focus({ preventScroll: true });
                const row = target?.closest('[data-entry]');
                if (
                  !row ||
                  from === undefined ||
                  matchMedia('(prefers-reduced-motion: reduce)').matches
                )
                  return;
                const delta = Math.min(
                  26,
                  Math.max(-26, from - row.getBoundingClientRect().top)
                );
                row.animate(
                  [
                    { opacity: 0.45, transform: `translateY(${delta}px)` },
                    { opacity: 1, transform: 'none' },
                  ],
                  { duration: 320, easing: 'cubic-bezier(.2,.75,.24,1)' }
                );
              }}
            >
              {date}
            </button>
          ) : (
            <time className={styles.remember} dateTime={destination.month}>
              {date}
            </time>
          )}
          {suffix}
        </span>
      </p>
    );
  }
  return (
    <main
      ref={listRef}
      id="main"
      className={styles.journeys}
      aria-label="Travel journal"
      tabIndex={interactive ? -1 : 0}
    >
      <div data-journal-top="" className={styles.north} aria-hidden="true" />
      <section
        data-entry=""
        className={styles.home}
        data-current={selectedId === home.id}
      >
        <h2>
          {interactive ? (
            <button type="button" {...point(home)}>
              {home.city}
            </button>
          ) : (
            <span>{home.city}</span>
          )}
        </h2>
        <span>Home</span>
      </section>
      {groups.map((group) => {
        const selected = group.items.find((v) => v.id === selectedId);
        const residence = group.items.some((v) => v.isResidence);
        const title = countries.format(group.countries);
        return (
          <section
            key={group.id}
            className={styles.entry}
            data-entry=""
            data-trip={group.id}
            data-current={!!selected}
            data-countries={group.countries.length}
          >
            <div className={styles.entryHead}>
              <h2>
                {interactive ? (
                  <button
                    type="button"
                    onClick={() => reader.selectJourney(group.id)}
                  >
                    {title}
                  </button>
                ) : (
                  <span>{title}</span>
                )}
              </h2>
              <Dates {...group} />
            </div>
            <div className={styles.places}>
              {group.items.map((v, i) => {
                const planned = getVisitState(v, currentMonth) === 'future';
                const date = formatMonth(v.month);
                return (
                  <Fragment key={v.id}>
                    {i > 0 && !residence ? ' ' : null}
                    <span
                      data-visit={v.id}
                      className={
                        residence ? styles.residenceLine : styles.together
                      }
                    >
                      {interactive ? (
                        <button
                          className={styles.stop}
                          type="button"
                          title={date}
                          aria-label={`${v.city}, ${v.country}, ${date}${planned ? ', planned' : ''}`}
                          aria-describedby={
                            v.isResidence ? `residence-${v.id}` : undefined
                          }
                          {...point(v)}
                        >
                          {v.city}
                        </button>
                      ) : (
                        <span className={styles.stop}>
                          {v.city}
                          <span className={styles.details}>
                            {' '}
                            <time dateTime={v.month}>{date}</time>
                            {v.note && ` · ${v.note}`}
                          </span>
                        </span>
                      )}
                      {planned && (
                        <span className={styles.marker}> Planned</span>
                      )}
                      {v.isResidence && (
                        <span
                          className={styles.marker}
                          id={`residence-${v.id}`}
                        >
                          <span aria-hidden="true">· </span>Lived here
                        </span>
                      )}
                      {!residence && i < group.items.length - 1 ? ',' : null}
                    </span>
                  </Fragment>
                );
              })}
            </div>
            {selected?.note && <p className={styles.note}>{selected.note}</p>}
            {memory(group)}
          </section>
        );
      })}
      <div data-journal-bottom="" className={styles.south} aria-hidden="true" />
    </main>
  );
}
