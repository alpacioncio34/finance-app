# Deploying Finance

How to get the app onto an Android phone as an APK, update it, and optionally publish it elsewhere.
There is no server to deploy: the app stores everything on the device.

Run every command from `mobile/`.

## 1. Get your APK

You need Node.js 22 or newer and an Expo account with access to the `alpacioncios-team` organisation. The build runs on
Expo's servers, so you don't need Android Studio.

1. Install the packages and check the project:
   ```bash
   npm ci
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
   The first time, it asks **Generate a new Android Keystore?** Answer **yes**. Expo stores this signing key for you.
4. When it finishes, the terminal shows a link and a QR code. Open it on the phone and download the APK.
   You can find it again at https://expo.dev, under the `finance-app` project, in Builds.
5. Open the file. Android asks you to allow installs from your browser or file manager: allow it, then tap **Install**.

Always type `eas-cli`, not `eas`: `npx eas` can download a different package.

### Check it on the phone

- Add an account and a transaction, close the app completely, and open it again. Both should still be there.
- Open the transaction form and tap **Description**. The keyboard must not cover the field or the save button.
- The tab bar at the bottom must sit above Android's own navigation buttons.
- Turn on airplane mode. Everything should still work.

## 2. Release an update

1. Raise `version` in `app.json`, for example `1.0.0` to `1.1.0`. The internal build number goes up by itself.
2. Run the build command again and install the new APK **over** the old one. Do not uninstall first: that deletes your data.

Two things must never change, or Android treats it as a different app and your data does not carry over:

- **The package name**, `com.alpacioncio.finance` in `app.json`. If you want another one, change it before your first install.
- **The signing key.** Save a copy with `npx eas-cli@latest credentials -p android`, and keep it private. Never commit it.

## 3. Other ways to publish (optional)

**Google Play.** Needs a Google Play developer account. Play takes an `.aab` file instead of an APK:

```bash
npx eas-cli@latest build -p android --profile production
```

Upload the file in the Play Console. The Play version may be signed with a different key from your APK. In that case it can't
be installed over the APK, and you would have to uninstall the APK first, which deletes its data.

**Web.** This puts the app at a public address. Each visitor's data stays in their own browser:

```bash
npx expo export --platform web
npx eas-cli@latest deploy --prod
```

For iPhone and for running it on a computer, see [INSTALL.md](INSTALL.md).

## If something goes wrong

| Problem | What to do |
|---|---|
| The build fails | Open the build link and read the first error in the log. Run `npx expo-doctor` and fix what it reports |
| "Not authorized" or "project not found" | `npx eas-cli@latest whoami` must show an account in `alpacioncios-team` |
| `npm ci` says the lockfile is out of sync | Run `npm install`, then build again |
| "App not installed" on the phone | The installed copy was signed with another key. Uninstalling fixes it but **deletes its data** |
| The app closes on opening | Connect the phone by USB with debugging on and run `adb logcat '*:E'` to see the error |
| "Couldn't open your saved data" | Don't uninstall or clear storage. The data is still there; the message shows why it couldn't be read |
