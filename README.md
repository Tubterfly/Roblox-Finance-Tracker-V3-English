# My Roblox Tracker v3.0

An Electron-based management dashboard built for Roblox finance tracking and Roblox clothing farming operations.

This project combines two main workflows in a single panel:

- Tracking Roblox group finance data
- Monitoring the live status of agent PCs used for clothing farming

## Showcase

### Dashboard

![Dashboard Overview](docs/screenshots/dashboard-overview.png)

### Product Intelligence

![Products Overview](docs/screenshots/products-overview.png)

![Products List](docs/screenshots/products-list.png)

### Agent Monitoring

![Agent Dashboard](docs/screenshots/agent-dashboard.png)

## Feature Highlights

- Live Roblox finance dashboard
  View group balance, pending balance, selected-period sales, and recent transactions in one place.
- Clothing-focused product intelligence
  Filter by Sweet and Pants categories, detect trending items, identify declining products, and spot dead stock.
- Agent telemetry
  Monitor CPU, GPU, RAM, uptime, macro status, and current game information in real time.
- Premium UI
  Dark theme, glassmorphism, and fluid transitions create a polished dashboard experience.
- Safer data flow
  Sensitive operations run through the main process instead of exposing unnecessary system access to the renderer.

## Quick Start

### Requirements

- Node.js
- npm
- Windows is recommended

### Install

```bash
npm install
```

### Development

```bash
npm run dev
```

### Type Check

```bash
npm run typecheck
```

### Build

```bash
npm run build:win
```

## What This Project Does

### 1. Roblox Finance Tracking

The application focuses on Roblox group finance monitoring.

Main data points:

- Group balance
- Pending Robux
- Sales transactions
- Period-based performance charts
- Recent transaction history

### 2. Clothing Farming Dashboard

This project does more than finance tracking. It is also designed as a dashboard for Roblox clothing farming operations.

On the farming side it helps you:

- Monitor the live state of agent PCs
- See which devices are active or offline
- Analyze clothing products by performance
- Use product intelligence to support farming decisions

### 3. Product Intelligence

The Products section is analysis-driven rather than just a list view.

Included analytics:

- Total sales per product
- Total revenue per product
- Today’s sales and revenue
- Sweet and Pants segmentation
- Weekly top performers
- Trending products
- Declining products
- Dead stock from the last 30 days
- Peak hours and days

## Main Views

### Dashboard

The Dashboard tab is the main finance center.

Contents:

- Current balance
- Pending balance
- Selected-period sales
- Exchange-rate input
- Sales performance chart
- Transaction history

Filters:

- Today
- Week
- Month
- All

### Products

The Products tab is the product analytics screen.

Contents:

- Category filtering
- Grid and list views
- Weekly performance
- Sales distribution
- Peak time insights
- Weekly top products
- Trending products
- Declining products
- Dead stock

### Agent Dashboard

The Agent Dashboard is used to monitor the machines involved in farming operations.

Displayed agent data:

- Machine name
- PC name
- CPU temperature
- GPU temperature
- CPU usage
- RAM usage
- Macro status
- Current game
- Uptime

Watchdog behavior:

- If no data arrives for 15 seconds, the device is marked offline
- Temperatures at or above 80C are marked critical

## First Use

When the application opens, you will see the login screen.

Required inputs:

- `Group ID`
- `.ROBLOSECURITY`

These are entered through the UI. No code changes are required.

After login the app:

1. Fetches the group balance
2. Fetches pending balance
3. Scans transaction history
4. Merges results with local cached data if available
5. Populates the Dashboard and Products views

## Agent Connection Model

Dashboard side:

- Listens on port `3000` by default
- Uses the endpoint `POST /api/farm-update`
- Accepts traffic on all network interfaces

Agent side:

- Dashboard IP
- Port
- Path
- Token

are read from the agent configuration.

In practice:

- On the same network, the agent should point to the dashboard PC’s local IP
- If the dashboard runs on port `3000`, the agent should target that port
- For cross-network setups, public IP or DDNS plus port forwarding is required

## Architecture Overview

The project is split into three core layers.

### Main Process

`src/main/index.ts`

Responsibilities:

- Create the Electron window
- Handle Roblox API calls
- Run the local agent HTTP server
- Manage local storage and secure secret handling
- Bridge data to the renderer through IPC

### Preload

`src/preload/index.ts`

Responsibilities:

- Expose a controlled API to the renderer
- Act as the secure bridge between renderer and main process

### Renderer

`src/renderer/src`

Responsibilities:

- React-based UI
- Dashboard, Products, and AgentDashboard views
- Hook-driven state and data management

## Important Hooks

### `useRobloxData`

Responsibilities:

- Login and logout flow
- Roblox API fetching
- Transaction merging
- Auto-refresh loop
- Notification and sound handling
- Local store integration

### `useProductStats`

Responsibilities:

- Product statistics
- Category classification
- Weekly summaries
- Trending, dying, and dead stock analysis
- Peak time and heatmap logic

### `useAgentData`

Responsibilities:

- Listening for agent events
- Maintaining device state maps
- Offline watchdog behavior
- Calculating total and active device counts

## Data Flow

### Roblox Flow

1. The renderer collects login data
2. Requests are sent to the main process through preload
3. The main process fetches Roblox API data
4. Data is returned to the renderer
5. `useRobloxData` processes, deduplicates, and stores it
6. Dashboard and Products views update

### Agent Flow

1. The agent builds a JSON payload
2. It sends a POST request to the dashboard HTTP endpoint
3. The main process validates the payload
4. It forwards the update to the renderer via IPC
5. `useAgentData` updates device state
6. The Agent Dashboard refreshes in real time

## Security Notes

This repository was prepared for public sharing with a focus on protecting user data:

- `webSecurity: false` was removed
- Thumbnail requests now run through the main process instead of the renderer
- The agent secret is not exposed to the renderer
- Generic store access is restricted
- External link handling is limited to `http/https`
- `.ROBLOSECURITY` is not exposed like a normal generic store key

You should still avoid committing any of the following:

- A real `.env`
- A real `config.ini`
- Log files
- App data or local store files
- Your real `.ROBLOSECURITY`
- Your real group ID, token, or local IP details

Example env:

- `.env.example`

## Project Structure

Main directories:

- `src/main`
  Main process code
- `src/preload`
  Secure IPC bridge
- `src/renderer/src/components`
  UI components
- `src/renderer/src/hooks`
  Data and analytics logic
- `resources`
  App assets and packaging resources
- `docs/screenshots`
  README visuals

Important files:

- `src/main/index.ts`
- `src/preload/index.ts`
- `src/renderer/src/hooks/useRobloxData.ts`
- `src/renderer/src/hooks/useProductStats.ts`
- `src/renderer/src/hooks/useAgentData.ts`

Repository support files:

- `LICENSE`
- `CHANGELOG.md`
- `CONTRIBUTING.md`
- `SECURITY.md`
- `agent.config.example.ini`
- `.env.example`

## Troubleshooting

### If agent data is not arriving

- Make sure the dashboard PC is running
- Confirm that the firewall allows port `3000`
- Check that the agent IP is correct
- Make sure the agent token matches the dashboard token
- Verify the endpoint path is `/api/farm-update`

### If Roblox data is not loading

- Check that the Group ID is correct
- Check that `.ROBLOSECURITY` is valid
- Roblox may be rate-limiting or temporarily unavailable

### If product images are not loading

- Check your internet connection
- The thumbnail service may be temporarily unavailable

## Developer Notes

- Run `npm run typecheck` after logic changes
- Check `git status` before pushing to avoid committing local secrets or generated files
- If the agent is shared separately, provide an example config instead of a real `config.ini`
