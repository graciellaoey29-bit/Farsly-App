# Farsly

Farsly is a healthy food ordering and restaurant management platform. The repository is organized as a clean full-stack monorepo:

- **`frontend/`** — React 19 + Vite single-page application (customer ordering, cart, checkout, restaurant staff portal, and inventory management).
- **`backend/`** — Express 5 REST API + SQLite (better-sqlite3) with JWT authentication and role-based access control.

---

## Project Structure

```text
farsly-app/
├── backend/
│   ├── database.js          # SQLite database connection, schema & seeding
│   ├── farsly.db            # SQLite database file (WAL mode)
│   ├── index.js             # Express application entry point (port 3000)
│   ├── middleware/
│   │   └── auth.js          # JWT verification & role authorization
│   ├── routes/
│   │   ├── auth.js          # /api/auth routes (register, login, me)
│   │   ├── menu.js          # /api/menu routes (public browsing, staff CRUD)
│   │   └── orders.js        # /api/orders routes (customer ordering, staff updates)
│   ├── .env                 # Backend environment variables (PORT, JWT_SECRET)
│   ├── .env.example         # Backend example configuration
│   └── package.json         # Backend dependencies & scripts
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Shared UI components (Navbar, Button, Card, etc.)
│   │   ├── context/         # React Contexts (Auth, Shop, Orders)
│   │   ├── data/            # Mock dataset fallbacks
│   │   ├── pages/           # Customer and restaurant views
│   │   └── utils/
│   │       ├── api.js       # Centralized API client (VITE_API_URL)
│   │       └── formatters.js# Date & currency formatters
│   ├── public/              # Static assets and icons
│   ├── .env                 # Frontend environment variables (VITE_API_URL)
│   ├── .env.example         # Frontend example configuration
│   ├── index.html           # HTML entry point
│   ├── vite.config.js       # Vite configuration
│   ├── eslint.config.js     # ESLint configuration
│   └── package.json         # Frontend dependencies & scripts
│
├── .github/
│   └── workflows/
│       └── deploy.yml       # GitHub Pages deployment workflow
├── .env.example             # Root environment reference
├── .gitignore               # Root git ignore
├── package.json             # Root monorepo script delegator
└── README.md                # Project documentation
```

---

## Getting Started

### 1. Prerequisites
- Node.js 18+ (tested with Node 20+)
- npm 9+

### 2. Environment Setup

Copy example environment files:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

Default configuration:
- Backend runs on `http://localhost:3000`.
- Frontend expects `VITE_API_URL=http://localhost:3000`.

### 3. Installation

Install dependencies in each application:

```bash
# Backend
cd backend && npm install

# Frontend
cd frontend && npm install
```

### 4. Running Locally

You can run applications from the root using npm scripts:

```bash
# Start backend Express server (port 3000)
npm run server

# Start frontend Vite dev server (port 5173)
npm run dev

# Build frontend for production
npm run build

# Lint frontend code
npm run lint
```

Or run each project directly within its directory:

```bash
# Backend
cd backend && npm start      # or npm run dev for watch mode

# Frontend
cd frontend && npm run dev   # starts Vite dev server
```

---

## Seed Accounts

The SQLite database seeds two default accounts on initial launch:

| Role | Email | Password |
|---|---|---|
| Customer | `customer@farsly.com` | `password123` |
| Restaurant Staff | `restaurant@farsly.com` | `password123` |
