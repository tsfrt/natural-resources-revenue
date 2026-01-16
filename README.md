# Natural Resources Revenue Dashboard

A Next.js Databricks App for visualizing natural resource revenue data with AI-powered insights.

## Features

- **Interactive Visualizations**: Time series, geographic maps, Sankey flow diagrams, and sunburst charts
- **Genie Space Integration**: Natural language queries against your revenue data
- **LLM Commodity Context**: AI-powered explanations and insights about commodities
- **Revenue Forecasting**: Projected revenue with confidence intervals
- **Dark Theme UI**: Modern, glassmorphism design with commodity-specific accent colors

## Prerequisites

- Node.js 18+
- A Databricks workspace with:
  - Access to the `main.tsfrt.natural_resource_revenue` table
  - A configured Genie Space
  - A Model Serving endpoint for LLM queries
  - A SQL Warehouse

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env.local` file with your Databricks credentials.

   **Option A: OAuth Client Credentials (Recommended)**
   ```env
   DATABRICKS_HOST=https://your-workspace.cloud.databricks.com
   DATABRICKS_CLIENT_ID=your-client-id
   DATABRICKS_CLIENT_SECRET=your-client-secret
   SQL_WAREHOUSE_ID=your-warehouse-id
   GENIE_SPACE_ID=your-genie-space-id
   MODEL_ENDPOINT_NAME=your-model-endpoint
   REVENUE_TABLE=main.tsfrt.natural_resource_revenue
   ```

   **Option B: Personal Access Token**
   ```env
   DATABRICKS_HOST=https://your-workspace.cloud.databricks.com
   DATABRICKS_TOKEN=your-personal-access-token
   SQL_WAREHOUSE_ID=your-warehouse-id
   GENIE_SPACE_ID=your-genie-space-id
   MODEL_ENDPOINT_NAME=your-model-endpoint
   REVENUE_TABLE=main.tsfrt.natural_resource_revenue
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Authentication

The app supports two authentication methods:

1. **OAuth Client Credentials (M2M)**: Uses `DATABRICKS_CLIENT_ID` and `DATABRICKS_CLIENT_SECRET` to obtain access tokens automatically. Tokens are cached and refreshed as needed.

2. **Personal Access Token**: Uses `DATABRICKS_TOKEN` directly. This is also the method used when the app is deployed to Databricks Apps (token is injected automatically).

When both are configured, PAT takes precedence.

## Deployment to Databricks Apps

1. Ensure your `databricks.yaml` is configured with the correct resource IDs.

2. Deploy using the Databricks CLI:
   ```bash
   databricks apps deploy
   ```

The app will automatically receive OAuth credentials from the Databricks Apps runtime.

## Project Structure

```
├── app/
│   ├── layout.tsx              # Root layout with theme
│   ├── page.tsx                # Main dashboard
│   ├── globals.css             # Global styles
│   ├── api/
│   │   ├── revenue/            # Revenue data endpoints
│   │   ├── genie/              # Genie conversation API
│   │   ├── commodity/          # LLM context endpoints
│   │   └── forecast/           # Forecasting API
│   └── components/
│       ├── charts/             # Visualization components
│       ├── chat/               # AI chat interfaces
│       └── ui/                 # UI components
├── lib/
│   ├── databricks-auth.ts      # OAuth helpers
│   ├── databricks-sql.ts       # SQL query client
│   ├── genie.ts                # Genie API client
│   └── commodity-llm.ts        # LLM context client
└── databricks.yaml             # Databricks Apps manifest
```

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Charts**: Recharts, D3.js
- **Maps**: react-simple-maps
- **Data**: Databricks SQL, Genie Space API
- **LLM**: Databricks Model Serving

## License

MIT
