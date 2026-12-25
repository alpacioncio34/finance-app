# Installing and using Finance

Finance keeps all your data on the device it runs on. **Data does not sync** between your phone, your computer and the web.
To move it, save a backup on one device and restore it on the other (see [Back up your data](#back-up-your-data)).

| Where | How |
|---|---|
| Android | Install the `.apk` file |
| iPhone and iPad | Add the web app to the Home Screen |
| Ubuntu and Debian | Install the `.deb` file |
| Windows, macOS, other Linux | Open the web app in a browser |

[DEPLOY.md](DEPLOY.md) explains how to build each of them.

## Android

1. Open the APK link on the phone (from https://expo.dev, project `finance-app`, Builds) and download the file.
2. Open it. Android asks you to allow installs from your browser or file manager: allow it, then tap **Install**.

## iPhone and iPad

1. Open **https://finance-pine.expo.app** in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open **Finance** from the Home Screen, and only then add your data.

Order matters: the installed app keeps its own data, separate from Safari's, and Safari can delete the data of websites you haven't
opened for a week. Once installed, it works without a connection.

A native iPhone app would need a paid Apple Developer account (about 99 USD a year).

## Ubuntu and Debian

```bash
sudo apt install ./finance-1.1.0-amd64.deb
```

Then open **Finance** from the applications menu. To remove it: `sudo apt remove finance-app`. Your data stays in `~/.config/finance-app`.

## Windows, macOS and other computers

Open **https://finance-pine.expo.app**. In Chrome and Edge, the install icon in the address bar gives it its own window. Your data belongs to that
browser: clearing its site data deletes it.

## Running it from the source code

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
cd finance-app/mobile
npm install
npx expo start        # press w for the web, or scan the QR code with Expo Go
```

---

## Using the app

### First run
1. Open **Accounts** and tap **Add**. Create one account per place you keep money: current account, savings, wallet, credit card. Enter today's balance (a negative number for debt).
2. Open **Overview** and tap **+** to add your first transaction. Choose *Spent*, *Income* or *Transfer*, the amount in euros (for example `12,50`), the category, the account and the date.
3. For rent, a salary or a subscription, choose how often under **Repeat**. The app adds the next ones when their date arrives.
4. Use **Budgets** to set a monthly limit per category. Use **Copy from last month** to repeat last month's limits.

### Daily use
- **Overview:** this month's balance, income, spending by category and a six-month trend.
- **Activity:** every transaction in a month, grouped by day. Use the filters to show one kind or one account, or search all months by description, category, account or amount. Tap a transaction to edit or delete it.
- **Budgets:** how much of each limit you have used. Amber means over 85 %, red means over the limit.
- **Accounts:** your net worth and each account's balance. Tap an account to rename it, change its type or starting balance, or delete it. Deleting an account deletes its transactions too; your other accounts keep their balances. **Move money between accounts** records a transfer, which doesn't count as income or spending.
- **Settings** (the gear icon on Overview): categories, repeating transactions, backups, spreadsheet export, light or dark, and erasing everything.

### Back up your data
Your data lives only on that device or in that browser, so save a copy now and then:

1. **Settings > Save a backup** makes a `.json` file. Keep it somewhere else, such as a cloud drive. Anyone who has the file can read it.
2. To restore it, or to move to another device, open **Settings > Restore a backup** there and pick the file.
   It **replaces** everything on that device; it doesn't merge.

**Export transactions to a spreadsheet** makes a `.csv` file for Excel or LibreOffice. It can't be restored.

---

## Troubleshooting

| Problem | What to do |
|---|---|
| `node: command not found` or version below 22 | Install Node.js 22 or newer from nodejs.org, then open a new terminal |
| `npm install` fails | Check your internet connection and run it again |
| Expo Go shows "Something went wrong" | Make sure the phone and computer are on the same Wi-Fi, then press **r** in the terminal to reload |
| The APK won't install on Android | Allow "Install unknown apps" for the app you opened the file with |
| Data disappeared on the web | The browser's site data was cleared, or you opened a different address or browser |
| "Couldn't open your saved data" on startup | The saved data could not be read. Do not erase it without checking; tell the developer |
