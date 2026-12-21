# Installing Better Me on your iPhone (Windows, free Apple ID)

There are two apps you can install side by side:

| | **Better Me Dev** | **Better Me** |
|---|---|---|
| Bundle ID | `com.betterme.app.dev` | `com.betterme.app` |
| Code | Loaded live from your PC over Wi-Fi | Built in |
| Use it for | Trying changes while we build | Everyday use |
| Rebuild when | Native things change (new Expo module, widget layout, app.config.ts) | You want the latest version on your phone |

> Free Apple ID limits: **3 sideloaded apps at once**, apps **expire after 7 days** unless refreshed, and **10 new app IDs per 7 days**.
> Each app *and* its widget extension use app IDs. Never change the bundle IDs.

We install with **Sideloadly** on the PC. (SideStore, which installs and refreshes on the phone itself, is broken
since Apple removed LocalDevVPN from the App Store on 10 Dec 2026. See the end of this page.)

---

## 1. The code on GitHub

The repo is **https://github.com/AdrianIsBored/better-me** (public: unlimited free build minutes).
To push changes from this folder: `git push` (branch `master`).

## 2. Build the .ipa

1. GitHub → **Actions** → **Build iOS (unsigned)** → **Run workflow** → pick **release** or **development** → **Run workflow**.
2. Wait ~15–20 min for a green tick.
3. Open the run → **Artifacts** → download `BetterMe-…ipa`. If it arrives as a `.zip`, unzip it to get the `.ipa`.
   (Or ask Claude to download it into `builds/`.)

If a build fails, download the **xcodebuild-log** artifact from that run and give it to Claude.

## 3. Set up Sideloadly on the PC (once)

1. **Remove the Microsoft Store versions** of iTunes and iCloud if you have them (Settings → Apps). Sideloadly needs the website versions.
2. Install **iTunes** from Apple's website: https://www.apple.com/itunes/download/win64
3. Install **iCloud for Windows** from Apple's website (Sideloadly's homepage links the right installer).
4. Install **Sideloadly**: https://sideloadly.io → Windows download.
5. On the iPhone: **Settings → Privacy & Security → Developer Mode → On** (it restarts).
6. Plug the iPhone into the PC with a cable, unlock it, and tap **Trust** when asked. Open iTunes once so it sees the phone.

## 4. Install Better Me

1. Open **Sideloadly**. Your iPhone should appear at the top.
2. Drag `BetterMe-release-….ipa` onto Sideloadly.
3. Enter your **Apple ID** (a spare one is fine). Sideloadly sends the password only to Apple.
4. Open **Advanced options** and check:
   - **Remove app extensions / PlugIns: OFF.** This one matters: the widget is an extension.
   - **"Use automatic bundle ID": leave it TICKED.** A free Apple ID can't claim `com.betterme.app` itself (error 409 "App ID … is not available"), so Sideloadly adds your team ID to the end. It stays the same as long as you use the same Apple ID, so updates keep your data.
   - **Automatic refresh: ON.**
5. Click **Start**. Enter the code Apple sends to your devices if asked.
6. On the iPhone: **Settings → General → VPN & Device Management** → tap your Apple ID → **Trust**.
7. Open **Better Me** and allow notifications.

Repeat with `BetterMe-development-….ipa` if you want the Dev app too.

### Dev build: connect to your PC

1. In this project folder on the PC, run `npm start`.
2. Phone and PC on the **same Wi-Fi**. If Windows Firewall asks, allow Node.js on **private networks**.
3. Open **Better Me Dev**. It lists the running server, or scan the terminal's QR code with the iPhone camera.

## 5. Add the widget

Long-press the Home Screen → **Edit** → **Add Widget** → **Better Me** → choose a size.
For the Lock Screen: long-press the Lock Screen → **Customise** → tap the widget area → **Better Me**.

## 6. Refreshing (every 7 days)

Sideloadly's background helper re-signs your apps before they expire **when it can reach the phone**:

- **Over Wi-Fi (easiest):** after the first USB install, open iTunes → your iPhone → **Summary** →
  tick **"Sync with this iPhone over Wi-Fi"** → **Apply**. Then the PC and phone just need to be on the same Wi-Fi now and then,
  with the PC on and the phone's screen unlocked.
- **Or over USB:** plug the phone in every few days.
- Make sure the Sideloadly helper starts with Windows (Sideloadly's settings), or refresh won't run.

## If the app expires

- **Your data is still there.** An expired app just won't open.
- Install the same `.ipa` again with Sideloadly using the **same Apple ID**. It replaces the app and keeps the data.
- **Never delete the app**: that deletes its data. If you ever must, first use Settings → **Backup & restore** in the app.

## Updating to a new version

Build a new **release** `.ipa` (step 2) and install it with Sideloadly over the old one (same Apple ID, unchanged bundle ID). Data is kept.

---

## Things to check on the first install

These depend on how a free Apple ID signs apps, so they can only be confirmed on the phone:

- [ ] The **widget** appears in the widget gallery.
- [ ] The widget shows **real progress** after logging water (this proves the App Group works).
- [ ] **Notification buttons** (+250 ml) log water without opening the app.

If the widget appears but always says "Open the app to get started", the App Group isn't shared. Tell Claude.

## Common Sideloadly errors

| Error | Fix |
|---|---|
| Phone not detected / `NP_E_CONN_FAILED` / `AFC_E_MUX_ERROR` | Use the **website** iTunes & iCloud (not Microsoft Store), reboot, open iTunes with the phone plugged in, tap Trust, try another cable/port. |
| "maximum number of installed apps" | A free Apple ID allows 3 sideloaded apps. Remove one you don't need. |
| "maximum App ID limit" | 10 new app IDs per 7 days. Wait, or use another Apple ID. |
| "identity … no longer valid" / "valid provisioning profile … not found" | Check the date and time are correct on both PC and iPhone. |
| "Failed to obtain anisette" | Try again later, or switch anisette to **Local** in Advanced options. |

## Alternative: SideStore (refreshes on the phone, no PC)

SideStore needs a loopback VPN app on the phone. LocalDevVPN was removed from the App Store on 10 Dec 2026;
if you installed it before, you may be able to get it back from **App Store → profile → Purchased**.
Until SideStore ships an official replacement, use Sideloadly. Apps installed either way use the same bundle IDs,
so switching later keeps your data.
