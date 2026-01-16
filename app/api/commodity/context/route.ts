import { NextRequest, NextResponse } from 'next/server';
import { getCommodityContext, getTooltipContext } from '@/lib/commodity-llm';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const commodity = searchParams.get('commodity');
  const brief = searchParams.get('brief') === 'true';

  console.log('[Commodity Context API] Request:', { commodity, brief });

  if (!commodity) {
    console.log('[Commodity Context API] ERROR: No commodity specified');
    return NextResponse.json(
      { error: 'Commodity name is required' },
      { status: 400 }
    );
  }

  try {
    if (brief) {
      console.log('[Commodity Context API] Fetching tooltip for:', commodity);
      const tooltip = await getTooltipContext(commodity);
      console.log('[Commodity Context API] Tooltip result:', tooltip);
      return NextResponse.json({ tooltip });
    }

    console.log('[Commodity Context API] Fetching full context for:', commodity);
    const context = await getCommodityContext(commodity);
    console.log('[Commodity Context API] Context result:', JSON.stringify(context, null, 2));
    return NextResponse.json({ context });
  } catch (error) {
    console.error('[Commodity Context API] ERROR:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
