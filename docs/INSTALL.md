# Installing Better Me on your iPhone (Windows, free Apple ID)

There are two apps you can install, side by side:

| | **Better Me Dev** | **Better Me** |
|---|---|---|
| Bundle ID | `com.betterme.app.dev` | `com.betterme.app` |
| Code | Loaded live from your PC over Wi-Fi | Built in |
| Use it for | Trying changes while we build | Everyday use |
| Rebuild when | Native things change (new Expo module, widget layout, app.config.ts) | You want the latest version on your phone |

> Free Apple ID limits: **3 sideloaded apps at once** (SideStore counts as one) and **10 new app IDs per 7 days**.
> Each app *and* its widget extension use app IDs. Never change the bundle IDs.

---

## 1. Put the code on GitHub (once)

1. Create a free account at github.com.
2. Create a **new repository** named `better-me`.
   - **Public** = unlimited free build minutes. **Private** = about 10–15 iOS builds per month on the free plan (macOS minutes count 10×).
   - Nothing secret is in the repo. Your data stays on your phone.
3. In this project folder, push the code (GitHub shows these exact commands after you create the repo):

   ```powershell
   git remote add origin https://github.com/<you>/better-me.git
   ```

   ```powershell
   git push -u origin master
   ```

## 2. Build the .ipa

1. On GitHub, open your repo → **Actions** → **Build iOS (unsigned)** → **Run workflow**.
2. Pick **development** (first time) or **release** → **Run workflow**.
3. Wait (~15–25 min the first time, faster later thanks to caching). A green tick means it worked.
4. Open the finished run → **Artifacts** → download `BetterMe-…ipa`. GitHub wraps it in a .zip, so unzip it to get the `.ipa`.
   Send the `.ipa` to your phone (e.g. iCloud Drive / Files, or AirDrop from another device).

If it fails, open the run, download **xcodebuild-log**, and send it to Claude.

## 3. Set up SideStore (once)

SideStore installs and re-signs apps using your free Apple ID, then refreshes them on the phone itself.

1. On the iPhone: **Settings → Privacy & Security → Developer Mode → On** (the phone restarts).
2. Follow the official SideStore install guide for Windows: **https://docs.sidestore.io** (it uses a small PC helper to do the first install and create your *pairing file*).
   - Use a **spare Apple ID** if you like. It only signs apps and needs no payment details.
   - Install the VPN app the guide asks for (it lets SideStore refresh apps without a computer).
3. Open SideStore on the phone and sign in with that Apple ID.

## 4. Install Better Me

1. In SideStore → **My Apps** → **+** → pick the `.ipa`.
2. If SideStore asks whether to **keep app extensions**, choose **Keep**. Otherwise you lose the widget.
3. Open the app and allow notifications.

### Dev build: connect to your PC

1. On the PC, in this project folder:

   ```powershell
   npm start
   ```

2. Phone and PC must be on the **same Wi-Fi**. If Windows Firewall asks, allow Node.js on **private networks**.
3. Open **Better Me Dev**. It lists the running server, or scan the QR code in the terminal with the iPhone camera.

## 5. Add the widget

Long-press the Home Screen → **Edit** → **Add Widget** → **Better Me** → choose a size.
For the Lock Screen: long-press the Lock Screen → **Customise** → tap the widget area → **Better Me**.

## 6. Refreshing (every 7 days)

Free-account apps expire after **7 days**. SideStore refreshes them automatically in the background if:
- the SideStore VPN is set up, and
- you open SideStore now and then (or set up its background refresh / Shortcuts automation from the SideStore docs).

You can always tap **Refresh All** in SideStore manually.

## If the app expires

- **Your data is still there.** An expired app just won't open.
- Open SideStore → **Refresh All**. If SideStore itself expired, redo its install from the PC (step 3), then refresh.
- **Don't delete the app.** Deleting removes its data. Export a backup first (Settings → Backup & restore) if you ever need to reinstall.

## Updating to a new version

Build a new **release** .ipa (step 2) and install it in SideStore over the old one. Your data is kept because the bundle ID is the same.

---

## Things to check on the first install

These depend on how SideStore signs apps on a free account, so they can only be confirmed on your phone:

- [ ] The **widget** appears in the widget gallery.
- [ ] The widget shows your **real progress** after logging water (this proves the App Group works).
- [ ] **Notification buttons** (+250 ml) log water without opening the app.

If the widget appears but always shows "Open the app to get started", the App Group isn't shared. Tell Claude, because there's a known workaround.
