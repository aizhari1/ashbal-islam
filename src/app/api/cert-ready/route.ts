import { NextRequest, NextResponse } from 'next/server'
import { readFile } from 'fs/promises'
import path from 'path'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['kids-toddlers', 'kids-boys', 'kids-boys2', 'men-teachers'])

export async function GET(req: NextRequest) {
  const file = String(req.nextUrl.searchParams.get('f') || '').replace(/[^a-z0-9-]/gi, '')
  if (!ALLOWED.has(file)) {
    return NextResponse.json({ error: 'not allowed' }, { status: 400 })
  }
  try {
    const p = path.join(process.cwd(), 'public', 'certificates', `${file}.b64`)
    const b64 = await readFile(p, 'utf8')
    const buf = Buffer.from(b64.replace(/\s+/g, ''), 'base64')
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=86400, immutable',
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'not found' }, { status: 404 })
  }
}
