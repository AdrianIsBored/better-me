# Better Me

A personal self-improvement iPhone app: water, meals & protein, Bible reading and more.
All data stays on the device. Not for the App Store; installed with Sideloadly (free Apple ID).

- **Install on your phone (Sideloadly):** [docs/INSTALL.md](docs/INSTALL.md)
- **How it's built:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Add a feature:** [docs/ADDING_A_MODULE.md](docs/ADDING_A_MODULE.md)
- **Plan:** [ROADMAP.md](ROADMAP.md)

## Commands (run in this folder)

| Command | What it does |
|---|---|
| `npm start` | Serve the app to **Better Me Dev** on your phone (same Wi-Fi) |
| `npm run go` | Serve to **Expo Go** instead (no widgets) |
| `npm test` | Unit tests |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | Lint |

Builds: GitHub → Actions → **Build iOS (unsigned)**.
