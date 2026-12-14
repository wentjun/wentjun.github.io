// A day override belongs to one Singapore night (noon to noon). A night
// override belongs to one local day. Do not resurrect yesterday's choice.
export function period(night: boolean) {
  return Math.floor((Date.now() / 60000 + 480 + (night ? 0 : 720)) / 1440);
}

type LightOverride = { night: boolean; period: number };

function currentLight(): LightOverride | null {
  const saved = history.state?.roomLight;
  return typeof saved?.night === 'boolean' && typeof saved.period === 'number'
    ? saved
    : null;
}

export function rememberLight(roomLight: LightOverride | null) {
  history.replaceState({ ...history.state, roomLight }, '');
}

// Pass only the lighting choice on a client-side link. A history traversal
// restores its own entry, and an independent visit starts on Singapore time.
let pending: LightOverride | null = null;

export function carryLight() {
  pending = currentLight();
}

export function savedLight() {
  if (pending) {
    rememberLight(pending);
    pending = null;
  }
  return currentLight();
}

export function activeLight(
  override: LightOverride | null,
  naturalNight: boolean,
  fixed = false
) {
  if (
    override &&
    (override.night === naturalNight ||
      (!fixed && override.period !== period(override.night)))
  ) {
    if (history.state?.roomLight) rememberLight(null);
    return null;
  }
  return override;
}
