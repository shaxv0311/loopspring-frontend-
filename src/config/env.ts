const rawCooldown = Number(import.meta.env.VITE_API_COOLDOWN_MS ?? 30_000);
const rawRefreshInterval = Number(import.meta.env.VITE_API_REFRESH_INTERVAL_MS ?? 60_000);

export const env = {
  API_BASE_URL: (
    import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'
  ).replace(/\/+$/, ''),
  APP_NAME: import.meta.env.VITE_APP_NAME ?? 'LoopSpring IMS',
  API_COOLDOWN_MS: Number.isFinite(rawCooldown) && rawCooldown >= 0 ? rawCooldown : 30_000,
  API_AUTO_REFRESH_INTERVAL_MS:
    Number.isFinite(rawRefreshInterval) && rawRefreshInterval >= 0 ? rawRefreshInterval : 60_000,
};
