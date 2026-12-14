import type { Page } from '@playwright/test';

export function pressTab(
  page: Page,
  direction: 'forward' | 'backward' = 'forward'
) {
  // macOS WebKit uses Option-Tab to include links and buttons by default.
  const option =
    process.platform === 'darwin' &&
    page.context().browser()?.browserType().name() === 'webkit';
  const key = direction === 'backward' ? 'Shift+Tab' : 'Tab';
  return page.keyboard.press(option ? `Alt+${key}` : key);
}
