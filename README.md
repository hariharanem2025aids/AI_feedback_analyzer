# AI Feedback Analyzer (MERN + Google Gemini + Pinecone)

A production-ready full-stack **AI Feedback Analyzer** built with the **MERN stack** (MongoDB Atlas, Express.js, React + Vite, Node.js), **Tailwind CSS**, **Recharts**, **JWT Authentication**, **Google Gemini API** (`gemini-2.5-flash` & `gemini-embedding-001`), and **Pinecone** vector search.

It collects customer feedback across products and categories, automatically classifies sentiment (`Positive`, `Negative`, `Neutral`) with explanations, generates executive summaries of recurring issues and feature requests, and displays real-time visual analytics from MongoDB.

---

## Features

- **JWT Authentication:** Secure sign up, login, password hashing with `bcryptjs`, and protected routes/APIs.
- **Dashboard:** KPI cards, overall positive sentiment score, sentiment donut chart, most reviewed products, common complaints, and recent feedback.
- **Feedback Management:** Full CRUD, live search, filters by product, category, sentiment, and date range, pagination, detail view, and one-click AI re-analysis.
- **AI Sentiment Analysis (Google Gemini):** Automatically classifies new/updated feedback into `Positive`, `Negative`, or `Neutral` with a reasoning summary stored in MongoDB.
- **AI Feedback Summarizer:** Analyzes multiple feedback records (All, by Product, or by Category) to surface recurring issues, requested features, strengths, weaknesses, and recommendations—caching reports in MongoDB to avoid redundant API calls.
- **Visual Analytics (Recharts):** Sentiment distribution pie chart, monthly feedback trends, product-wise comparison, category-wise sentiment breakdown, and positive vs. negative comparison powered by MongoDB aggregations.
- **Product & Category Management:** Create, edit, delete categories and products, and inspect product-specific feedback.
- **Modern SaaS UI:** Responsive sidebar layout, light/dark mode toggle, toast notifications, loading spinners, empty states, and confirmation dialogs.

---

## Folder Structure

```text
INTERN PROJ/
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/aiService.js
│   ├── tests/api.test.js
│   ├── utils/
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── .gitignore
└── README.md
```

---

## Step 1: Set Up MongoDB Atlas (Free Cloud Database)

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and sign up or sign in.
2. Click **Create** -> choose the **M0 Free** shared cluster -> select a nearby region -> click **Create Deployment**.
3. Create a **Database User** (username + strong password). Save these credentials safely—do not commit them to GitHub.
4. Under **Network Access** -> click **Add IP Address** -> select **Allow Access from Anywhere** (`0.0.0.0/0`) for development and Render cloud hosting (or restrict to your IP for local-only testing).
5. Click **Database** -> **Connect** -> **Drivers** -> **Node.js** and copy your connection string:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/ai-feedback-analyzer?retryWrites=true&w=majority
   ```
   Replace `<username>` and `<password>` with your database user credentials and add `/ai-feedback-analyzer` before the `?`.

---

## Step 2: Get Your Free Google Gemini & Pinecone Keys

### Google Gemini API
1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API Key** and copy the key immediately.

### Pinecone Vector Database
1. Sign in at [Pinecone Console](https://app.pinecone.io) (free Starter plan).
2. Click **Create Index** -> give it a name (e.g., `feedback-analyzer`) -> choose **Dimension: 768** (or **3072**) and **Metric: cosine**.
3. Copy your **API Key** (under API Keys) and your **Index Name** into `backend/.env`.
4. Keep all secret keys strictly in `backend/.env`—**never** place them inside `frontend/.env` or React code.

---

## Step 3: Local Environment Setup

### 1. Configure Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your values:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_atlas_connection_string
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001

PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX=your_pinecone_index_name
PINECONE_HOST=
PINECONE_NAMESPACE=feedback
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### 2. Configure Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Step 4: Run Locally

Open two terminals in the project root:

**Terminal 1 — Backend**
```bash
cd backend
npm install
npm run dev
```
The API will start on `http://localhost:5000`.

**Terminal 2 — Frontend**
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser, create your first account on the Login page, add a Category and Product, and submit your first feedback!

> **Windows PowerShell note:** If PowerShell blocks `npm` due to execution policy, use `npm.cmd` (e.g. `npm.cmd run dev`).

---

## API Reference

| Area | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile` |
| Categories | `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` |
| Products | `GET /api/products`, `POST /api/products`, `GET /api/products/:id`, `PUT /api/products/:id`, `DELETE /api/products/:id` |
| Feedback | `GET /api/feedback`, `POST /api/feedback`, `GET /api/feedback/:id`, `PUT /api/feedback/:id`, `DELETE /api/feedback/:id` |
| AI | `POST /api/ai/analyze/:feedbackId`, `POST /api/ai/summarize`, `GET /api/ai/insights` |
| Dashboard | `GET /api/dashboard/stats`, `GET /api/dashboard/sentiment`, `GET /api/dashboard/trends` |

---

## Step 5: Deployment Guide (Render + Vercel + MongoDB Atlas)

### 1. Push Code to GitHub
Make sure `.env` files are **not** tracked (already listed in `.gitignore`), then push the repository to GitHub.

### 2. Deploy Backend on Render
1. Go to [Render](https://render.com) -> **New +** -> **Web Service** -> connect your GitHub repo.
2. Configure settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add **Environment Variables** in Render:
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = *(your MongoDB Atlas URI)*
   - `GEMINI_API_KEY` = *(your Google Gemini API key)*
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `GEMINI_EMBEDDING_MODEL` = `gemini-embedding-001`
   - `PINECONE_API_KEY` = *(your Pinecone API key)*
   - `PINECONE_INDEX` = *(your Pinecone index name)*
   - `PINECONE_NAMESPACE` = `feedback`
   - `JWT_SECRET` = *(strong random production secret)*
   - `JWT_EXPIRES_IN` = `7d`
   - `CLIENT_URL` = *(set after Vercel deploys, e.g. `https://your-app.vercel.app`)*
4. Deploy and copy your Render URL (e.g. `https://ai-feedback-api.onrender.com`).

### 3. Deploy Frontend on Vercel
1. Go to [Vercel](https://vercel.com) -> **Add New Project** -> import your GitHub repo.
2. Configure settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variable** in Vercel:
   - `VITE_API_BASE_URL` = `https://your-render-service.onrender.com/api`
4. Deploy! Copy your live Vercel URL (e.g. `https://ai-feedback-analyzer.vercel.app`).

### 4. Update CORS on Render
Go back to Render -> **Environment** -> set `CLIENT_URL` to your exact Vercel URL (without a trailing slash, e.g., `https://ai-feedback-analyzer.vercel.app`) and save/redeploy.

---

## Deployment Troubleshooting

- **CORS Error in Browser:** Verify `CLIENT_URL` in Render matches your Vercel domain exactly (including `https://`, no trailing `/`).
- **404 on Page Refresh in Vercel:** Ensure `frontend/vercel.json` is present so all routes rewrite to `/index.html`.
- **MongoDB Connection Timeout on Render:** Check MongoDB Atlas **Network Access** includes `0.0.0.0/0` and your username/password have no unencoded special characters.
- **AI Analysis Returns 503:** Confirm `AI_API_KEY` is set in `backend/.env` (local) or Render Environment Variables (production).
- **Render Free Tier Cold Start:** Render free web services sleep after inactivity; the first request after idle may take ~30–50 seconds to wake up.

