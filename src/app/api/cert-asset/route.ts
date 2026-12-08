import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BASE = 'https://bmemllsjduxlqmwnpfya.supabase.co/storage/v1/object/public/certificates'
const ALLOWED = new Set([
  'templates/green.jpg',
  'templates/blue.jpg',
  'templates/burgundy.jpg',
  'templates/turquoise.jpg',
  'seal.png',
])

/** بروكسي نفس الدومين لصور الشهادات — يحل CORS/WebView */
export async function GET(req: NextRequest) {
  const file = String(req.nextUrl.searchParams.get('f') || '').replace(/^\/+/, '')
  if (!ALLOWED.has(file)) {
    return NextResponse.json({ error: 'not allowed' }, { status: 400 })
  }
  const upstream = `${BASE}/${file}`
  try {
    const r = await fetch(upstream, { cache: 'force-cache', next: { revalidate: 86400 } })
    if (!r.ok) {
      return NextResponse.json({ error: `upstream ${r.status}` }, { status: 502 })
    }
    const buf = Buffer.from(await r.arrayBuffer())
    const type = r.headers.get('content-type') || (file.endsWith('.png') ? 'image/png' : 'image/jpeg')
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=86400, immutable',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'fetch failed' }, { status: 502 })
  }
}
