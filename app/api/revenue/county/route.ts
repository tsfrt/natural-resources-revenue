import { NextResponse } from 'next/server';
import { getRevenueByCounty } from '@/lib/databricks-sql';

export async function GET() {
  try {
    const countyData = await getRevenueByCounty();
    
    return NextResponse.json({
      data: countyData,
    });
  } catch (error) {
    console.error('County revenue API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
