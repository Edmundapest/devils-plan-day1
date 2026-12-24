import { chromium } from 'file:///C:/Users/Edmund/AppData/Roaming/npm/node_modules/rea-agents/node_modules/playwright-core/index.mjs';
import path from 'node:path';

export const CHROME = process.env.CHROME_PATH || 'C:/Users/Edmund/AppData/Local/ms-playwright/chromium-1134/chrome-win/chrome.exe';
export async function launch() {
  return chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
}
export const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173/';
export const SHOTS = path.resolve('shots');
