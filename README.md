# Finance App

A personal finance app for phone, web and desktop. Track accounts, transactions and monthly budgets, and see where your money goes.
Everything is saved on the device. There is no server and no account to create.

```
finance-app/
├── mobile/    Expo (SDK 58) + expo-router, TypeScript. Runs on Android, iOS and the web.
├── desktop/   Electron window around the web build. Makes a .deb for Ubuntu and Debian.
└── backend/   The old FastAPI server. The app no longer uses it.
```

## Run it

```bash
cd mobile
npm install
npx expo start          # press w for the web, or scan the QR code with Expo Go
```

For installing on Android, iPhone or a desktop browser, and for a first-run guide, see **[INSTALL.md](INSTALL.md)**.

## Build an APK (Android)

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

EAS builds the app in the cloud and gives you a download link for an `.apk` you can install directly.
The `preview` profile is set in `mobile/eas.json`. For the full steps, updates and other ways to publish, see **[DEPLOY.md](DEPLOY.md)**.

## Web and desktop

The web app is at **https://finance-pine.expo.app**. On an iPhone, open it in Safari and add it to the Home Screen (see [INSTALL.md](INSTALL.md)).

```bash
cd mobile && npm run build:web            # web build with offline support, in mobile/dist
cd desktop && npm install && npm run build  # rebuilds the web app and makes desktop/out/finance-<version>-amd64.deb
```

## Check your changes

```bash
cd mobile
npm test && npx tsc --noEmit && npx expo lint
```

## What's in the app

| Screen | What it does |
|---|---|
| **Overview** | Total balance, month income / spent / net, spending by category, 6-month trend, recent transactions |
| **Activity** | Transactions for a month, grouped by day, filters by kind and account, search across all months |
| **Budgets** | Monthly limit per expense category with progress, and "copy from last month" |
| **Accounts** | Net worth, a list of accounts, and moving money between them |
| **Settings** | Categories, repeating transactions, backup and restore, spreadsheet export, light or dark, erasing all data |

## Things to know

- **Your data stays on the device.** Uninstalling the app deletes it, and Android's Google Drive backup is turned off for it. On the web, clearing the site's data deletes it.
- **Devices don't sync.** To keep a copy or move to another device, use **Settings > Save a backup** and restore the file there.
- **Money is stored as whole cents**, never as decimals, so totals never drift.
- **Balances are calculated**, not stored: starting balance + income − spending, plus or minus transfers.
- **Transfers are not income or spending.** Moving money to savings doesn't change the month's totals.
- Bank connection was removed with the server. It needs a bank-data provider, which would bring back a backend.
