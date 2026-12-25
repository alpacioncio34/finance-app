# Deploying Finance

How to build and update the Android APK, the web app and the desktop app.
There is no server to deploy: the app stores everything on the device.

Run every command from `mobile/`.

## 1. Get your APK

You need Node.js 22 or newer and an Expo account with access to the `alpacioncios-team` organisation. The build runs on
Expo's servers, so you don't need Android Studio.

1. Install the packages and check the project:
   ```bash
   npm ci
   npm test
   npx tsc --noEmit
   npx expo-doctor
   ```
2. Check that you are logged in. If you aren't, run `npx eas-cli@latest login`.
   ```bash
   npx eas-cli@latest whoami
   ```
3. Build:
   ```bash
   npx eas-cli@latest build -p android --profile preview
   ```
   The signing key was created with the first build and is stored in your Expo account. If it ever offers to
   generate a new one, answer **no**: see section 2.
4. When it finishes, the terminal shows a link and a QR code. Open it on the phone and download the APK.
   You can find it again at https://expo.dev, under the `finance-app` project, in Builds.
5. Open the file. Android asks you to allow installs from your browser or file manager: allow it, then tap **Install**.

Always type `eas-cli`, not `eas`: `npx eas` can download a different package.

### Check it on the phone

- Add an account and a transaction, close the app completely, and open it again. Both should still be there.
- Open the transaction form and tap **Description**. The keyboard must not cover the field or the save button.
- The tab bar at the bottom must sit above Android's own navigation buttons.
- In Settings, save a backup to the phone's files, add a transaction, and restore the backup. The transaction should be gone.
- Turn on airplane mode. Everything should still work.

## 2. Release an update

1. Raise `version` in `app.json`, for example `1.1.0` to `1.2.0`. The internal build number goes up by itself.
2. Run the build command again and install the new APK **over** the old one. Do not uninstall first: that deletes your data.

Two things must never change, or Android treats it as a different app and your data does not carry over:

- **The package name**, `com.alpacioncio.finance` in `app.json`. If you want another one, change it before your first install.
- **The signing key.** Save a copy with `npx eas-cli@latest credentials -p android`, and keep it private. Never commit it.

## 3. Web app (also the iPhone version)

```bash
npm run build:web
npx eas-cli@latest deploy --prod
```

Always use `npm run build:web`, not plain `expo export`: the script adds offline support and the security policy.

- The address is **https://finance-pine.expo.app**. Always use this one. The longer address shown for each deployment is a
  different site as far as the browser is concerned, so your data won't be there. For the same reason, changing the address loses
  everyone's data unless they make a backup first.
- Anyone with the address can open the app, but they only see their own data: it stays in each visitor's browser.
- The host can keep showing the previous version for up to an hour after you publish.
- An open copy keeps the old version. Close it completely and open it again to get the new one.

## 4. Desktop app

From `desktop/`, after raising `version` in `desktop/package.json`:

```bash
npm install
npm run build
sudo apt install ./out/finance-1.1.0-amd64.deb   # use the new version number
```

The data is kept in `~/.config/finance-app`. Installing a new version over the old one, or uninstalling it, doesn't touch that folder.

Only Linux packages are set up. Windows and macOS packages need to be built and tested on those systems; the web app covers them until then.

## 5. Google Play (optional)

Needs a Google Play developer account. Play takes an `.aab` file instead of an APK:

```bash
npx eas-cli@latest build -p android --profile production
```

Upload the file in the Play Console. The Play version may be signed with a different key from your APK. In that case it can't
be installed over the APK, and you would have to uninstall the APK first, which deletes its data.

To install the app on each kind of device, see [INSTALL.md](INSTALL.md).

## If something goes wrong

| Problem | What to do |
|---|---|
| The build fails | Open the build link and read the first error in the log. Run `npx expo-doctor` and fix what it reports |
| "Not authorized" or "project not found" | `npx eas-cli@latest whoami` must show an account in `alpacioncios-team` |
| `npm ci` says the lockfile is out of sync | Run `npm install`, then build again |
| "App not installed" on the phone | The installed copy was signed with another key. Make a backup in Settings, then uninstall: that **deletes its data** |
| The app closes on opening | Connect the phone by USB with debugging on and run `adb logcat '*:E'` to see the error |
| "Couldn't open your saved data" | Don't uninstall or clear storage. The data is still there; the message shows why it couldn't be read |
