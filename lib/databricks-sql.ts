/**
 * Databricks SQL Client
 * 
 * Provides methods to execute SQL queries against the Databricks SQL warehouse
 * using the Statement Execution API.
 */

import { getDatabricksConfig, databricksFetch } from './databricks-auth';

const REVENUE_TABLE = process.env.REVENUE_TABLE || 'main.tsfrt.natural_resource_revenue';

interface StatementResponse {
  statement_id: string;
  status: {
    state: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'CLOSED';
    error?: {
      message: string;
      error_code: string;
    };
  };
  manifest?: {
    format: string;
    schema: {
      columns: Array<{
        name: string;
        type_name: string;
        position: number;
      }>;
    };
    total_row_count: number;
  };
  result?: {
    data_array: unknown[][];
  };
}

interface QueryResult<T = Record<string, unknown>> {
  columns: string[];
  data: T[];
  rowCount: number;
}

/**
 * Execute a SQL query and return results
 */
export async function executeQuery<T = Record<string, unknown>>(
  sql: string
): Promise<QueryResult<T>> {
  const config = getDatabricksConfig();
  
  if (!config.warehouseId) {
    throw new Error('SQL_WAREHOUSE_ID is not configured');
  }

  // Execute statement
  const response = await databricksFetch<StatementResponse>(
    '/api/2.0/sql/statements',
    {
      method: 'POST',
      body: JSON.stringify({
        warehouse_id: config.warehouseId,
        statement: sql,
        wait_timeout: '30s',
        on_wait_timeout: 'CONTINUE',
      }),
    }
  );

  // Poll for completion if still running
  let result = response;
  while (result.status.state === 'PENDING' || result.status.state === 'RUNNING') {
    await new Promise(resolve => setTimeout(resolve, 500));
    result = await databricksFetch<StatementResponse>(
      `/api/2.0/sql/statements/${result.statement_id}`
    );
  }

  if (result.status.state === 'FAILED') {
    throw new Error(
      `Query failed: ${result.status.error?.message || 'Unknown error'}`
    );
  }

  if (!result.manifest || !result.result) {
    return { columns: [], data: [], rowCount: 0 };
  }

  // Transform results into typed objects
  const columns = result.manifest.schema.columns.map(col => col.name);
  const data = result.result.data_array.map(row => {
    const obj: Record<string, unknown> = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    return obj as T;
  });

  return {
    columns,
    data,
    rowCount: result.manifest.total_row_count,
  };
}

// ============================================================================
// Pre-built Revenue Queries
// ============================================================================

export interface RevenueByTime {
  Date: string;
  TotalRevenue: number;
}

export interface RevenueByCommodity {
  Commodity: string;
  TotalRevenue: number;
}

export interface RevenueByState {
  State: string;
  TotalRevenue: number;
}

export interface RevenueByCounty {
  State: string;
  County: string;
  FIPSCode: number;
  TotalRevenue: number;
}

export interface RevenueFlow {
  LandClass: string;
  Commodity: string;
  RevenueType: string;
  Revenue: number;
}

export interface CommodityTimeSeries {
  Date: string;
  Commodity: string;
  TotalRevenue: number;
}

/**
 * Get total revenue aggregated by time period
 * Date is stored as MM/DD/YYYY format
 */
export async function getRevenueByTime(
  granularity: 'year' | 'month' = 'year'
): Promise<RevenueByTime[]> {
  // For MM/DD/YYYY format: year is at position 7, month at position 1
  const dateExpr = granularity === 'year' 
    ? "SUBSTRING(Date, 7, 4)" 
    : "CONCAT(SUBSTRING(Date, 7, 4), '-', SUBSTRING(Date, 1, 2))";
  
  const result = await executeQuery<RevenueByTime>(`
    SELECT 
      ${dateExpr} as Date,
      SUM(Revenue) as TotalRevenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL
    GROUP BY ${dateExpr}
    ORDER BY Date
  `);
  
  return result.data;
}

/**
 * Get total revenue by commodity
 */
export async function getRevenueByCommodity(): Promise<RevenueByCommodity[]> {
  const result = await executeQuery<RevenueByCommodity>(`
    SELECT 
      Commodity,
      SUM(Revenue) as TotalRevenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL AND Commodity IS NOT NULL
    GROUP BY Commodity
    ORDER BY TotalRevenue DESC
  `);
  
  return result.data;
}

/**
 * Get revenue by state
 */
export async function getRevenueByState(): Promise<RevenueByState[]> {
  const result = await executeQuery<RevenueByState>(`
    SELECT 
      State,
      SUM(Revenue) as TotalRevenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL AND State IS NOT NULL
    GROUP BY State
    ORDER BY TotalRevenue DESC
  `);
  
  return result.data;
}

/**
 * Get revenue by county with FIPS codes for mapping
 */
export async function getRevenueByCounty(): Promise<RevenueByCounty[]> {
  const result = await executeQuery<RevenueByCounty>(`
    SELECT 
      State,
      County,
      \`FIPS Code\` as FIPSCode,
      SUM(Revenue) as TotalRevenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL AND State IS NOT NULL AND County IS NOT NULL
    GROUP BY State, County, \`FIPS Code\`
    ORDER BY TotalRevenue DESC
  `);
  
  return result.data;
}

/**
 * Get revenue flow data for Sankey diagram
 */
export async function getRevenueFlowData(): Promise<RevenueFlow[]> {
  const result = await executeQuery<RevenueFlow>(`
    SELECT 
      \`Land Class\` as LandClass,
      Commodity,
      \`Revenue Type\` as RevenueType,
      SUM(Revenue) as Revenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL 
      AND \`Land Class\` IS NOT NULL 
      AND Commodity IS NOT NULL 
      AND \`Revenue Type\` IS NOT NULL
    GROUP BY \`Land Class\`, Commodity, \`Revenue Type\`
    HAVING SUM(Revenue) > 0
    ORDER BY Revenue DESC
  `);
  
  return result.data;
}

/**
 * Get time series data by commodity for forecasting
 */
export async function getCommodityTimeSeries(): Promise<CommodityTimeSeries[]> {
  // Date is stored as MM/DD/YYYY format, extract year-month for aggregation
  const result = await executeQuery<CommodityTimeSeries>(`
    SELECT 
      CONCAT(
        SUBSTRING(Date, 7, 4), '-',
        SUBSTRING(Date, 1, 2)
      ) as Date,
      Commodity,
      SUM(Revenue) as TotalRevenue
    FROM ${REVENUE_TABLE}
    WHERE Revenue IS NOT NULL AND Commodity IS NOT NULL
    GROUP BY CONCAT(SUBSTRING(Date, 7, 4), '-', SUBSTRING(Date, 1, 2)), Commodity
    ORDER BY Date, Commodity
  `);
  
  return result.data;
}

/**
 * Get summary statistics
 */
export async function getRevenueSummary(): Promise<{
  totalRevenue: number;
  commodityCount: number;
  stateCount: number;
  latestDate: string;
}> {
  const result = await executeQuery<{
    totalRevenue: number;
    commodityCount: number;
    stateCount: number;
    latestDate: string;
  }>(`
    SELECT 
      SUM(Revenue) as totalRevenue,
      COUNT(DISTINCT Commodity) as commodityCount,
      COUNT(DISTINCT State) as stateCount,
      MAX(Date) as latestDate
    FROM ${REVENUE_TABLE}
  `);
  
  return result.data[0];
}

/**
 * Get distinct commodities for filtering
 */
export async function getCommodities(): Promise<string[]> {
  const result = await executeQuery<{ Commodity: string }>(`
    SELECT DISTINCT Commodity
    FROM ${REVENUE_TABLE}
    WHERE Commodity IS NOT NULL
    ORDER BY Commodity
  `);
  
  return result.data.map(r => r.Commodity);
}

/**
 * Get distinct states for filtering
 */
export async function getStates(): Promise<string[]> {
  const result = await executeQuery<{ State: string }>(`
    SELECT DISTINCT State
    FROM ${REVENUE_TABLE}
    WHERE State IS NOT NULL
    ORDER BY State
  `);
  
  return result.data.map(r => r.State);
}
