# LoopSpring Frontend (`loopspring-frontend`)

Standalone unified responsive frontend for the **LoopSpring Enterprise Management System**, built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **React Router**, and **Tauri 2.0** (supporting Web, Windows, Linux, and Android from one codebase).

---

## 1. Environment Configuration

Copy `.env.example` to `.env` and set your backend API URL:

```bash
cp .env.example .env
```

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_APP_NAME=LoopSpring IMS
```

---

## 2. Install Dependencies

```bash
bun install
```

---

## 3. Run in Web Mode

```bash
# Development server (http://localhost:5173)
bun run dev

# Production build
bun run build

# Preview production build
bun run preview
```

---

## 4. Run & Build with Tauri 2.0

### Desktop (Windows / Linux / macOS)
```bash
bun run tauri dev
bun run tauri build
```

### Android (via Tauri 2.0 Mobile)
1. Install Android Studio, Android SDK, NDK, and Rust Android targets (`rustup target add aarch64-linux-android armv7-linux-androideabi`).
2. Initialize & run:
   ```bash
   bun run tauri android init
   bun run tauri android dev
   bun run tauri android build
   ```
   > Set `VITE_API_BASE_URL` (or configure it in **Settings -> Backend API Base URL**) to your backend LAN IP/HTTPS URL when testing on an Android device.

---

## 5. Typecheck & Tests

```bash
bun run typecheck
bun run test
```
