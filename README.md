# Swifty Shield AI

Mobile-first MVP for a Telegram Mini App-style crypto safety assistant.

## Screens

1. Splash / welcome
2. Home dashboard
3. Scam detector
4. Analysis result
5. Wallet checker
6. Smart alerts
7. Activity & insights

## Stack

- React + Vite
- Tailwind CSS
- Node.js + Express
- Firebase Firestore for alerts and history
- SwiftyEx API proxy endpoints
- Gemini for scam and wallet risk analysis

## Run Locally

```bash
npm install
npm run start
```

Frontend: `http://127.0.0.1:5173`

Backend: `http://localhost:5050`

## Environment

Copy `.env.example` to `.env` and update values as needed.

```bash
PORT=5050
SWIFTYEX_BASE_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

## Firebase

The app uses Firebase on the frontend with Firestore. It stores:

- `users/{userKey}/alerts`
- `users/{userKey}/scanHistory`
- `users/{userKey}/walletCheckHistory`

If Firebase environment variables are empty, the app still runs with local demo data.

## Gemini

Add your Gemini key to `.env`:

```bash
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

The backend uses Gemini in:

- `POST /api/analyze-message`
- `POST /api/analyze-wallet`

If the key is missing or Gemini returns an error, the app falls back to the local risk rules.

## SwiftyEx Integration

The backend proxies these SwiftyEx endpoints:

- `POST /api/swiftyex/me` -> `/miniapp/me`
- `POST /api/swiftyex/wallets` -> `/miniapp/wallets`
- `POST /api/swiftyex/transactions` -> `/miniapp/transactions`
- `GET /api/swiftyex/rates` -> `/miniapp/rates`

For local SwiftyEx debug mode, the frontend sends an empty `initData` string.

## Telegram Mini App Setup

Swifty Shield AI includes the Telegram WebApp SDK script and reads:

- `window.Telegram.WebApp.initData`
- `window.Telegram.WebApp.initDataUnsafe.user`
- Telegram platform/theme context
- Telegram native back button
- Telegram haptic feedback and alert popups

When opened inside Telegram, SwiftyEx requests use the real Telegram `initData`.
When opened in a normal browser, the app stays in web preview mode and uses an empty `initData` string.

### BotFather Steps

1. Open `@BotFather` in Telegram.
2. Create a bot with `/newbot`, or select your existing bot with `/mybots`.
3. Deploy the frontend first so you have an HTTPS URL, for example:

```text
https://swifty-shield-ai.vercel.app
```

4. In BotFather, go to:

```text
Bot Settings > Configure Mini App > Enable Mini App
```

5. Set the Mini App URL to your deployed frontend URL.
6. Optional but recommended: set the menu button:

```text
/setmenubutton
```

Use button text:

```text
Open Swifty Shield AI
```

Use URL:

```text
https://swifty-shield-ai.vercel.app
```

After setup, your Mini App can be opened from the bot profile launch button or with:

```text
https://t.me/your_bot_username?startapp
```
