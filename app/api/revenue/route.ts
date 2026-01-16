import { NextRequest, NextResponse } from 'next/server';
import {
  getRevenueByTime,
  getRevenueByCommodity,
  getRevenueByState,
  getRevenueByCounty,
  getRevenueFlowData,
  getCommodityTimeSeries,
  getRevenueSummary,
  getCommodities,
  getStates,
} from '@/lib/databricks-sql';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const queryType = searchParams.get('type') || 'summary';

  try {
    let data;

    switch (queryType) {
      case 'summary':
        data = await getRevenueSummary();
        break;
      case 'by-time':
        const granularity = (searchParams.get('granularity') as 'year' | 'month') || 'year';
        data = await getRevenueByTime(granularity);
        break;
      case 'by-commodity':
        data = await getRevenueByCommodity();
        break;
      case 'by-state':
        data = await getRevenueByState();
        break;
      case 'by-county':
        data = await getRevenueByCounty();
        break;
      case 'flow':
        data = await getRevenueFlowData();
        break;
      case 'time-series':
        data = await getCommodityTimeSeries();
        break;
      case 'commodities':
        data = await getCommodities();
        break;
      case 'states':
        data = await getStates();
        break;
      default:
        return NextResponse.json(
          { error: `Unknown query type: ${queryType}` },
          { status: 400 }
        );
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.error('Revenue API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
