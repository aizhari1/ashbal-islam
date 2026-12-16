import { NextRequest, NextResponse } from 'next/server'
import { readFile, readdir } from 'fs/promises'
import path from 'path'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALLOWED = new Set(['kids-toddlers', 'kids-boys', 'kids-boys2', 'men-teachers'])

async function loadB64(dir: string, file: string): Promise<string> {
  // Prefer single file, else concatenate .b64.0 + .b64.1 + ...
  const single = path.join(dir, `${file}.b64`)
  try {
    const s = await readFile(single, 'utf8')
    if (s && s.length > 100 && !s.startsWith('PLACEHOLDER')) return s
  } catch {}
  const names = await readdir(dir)
  const parts = names
    .filter((n) => n.startsWith(`${file}.b64.`))
    .sort((a, b) => {
      const ia = parseInt(a.split('.').pop() || '0', 10)
      const ib = parseInt(b.split('.').pop() || '0', 10)
      return ia - ib
    })
  if (!parts.length) throw new Error('not found')
  let out = ''
  for (const n of parts) {
    out += await readFile(path.join(dir, n), 'utf8')
  }
  return out
}

export async function GET(req: NextRequest) {
  const file = String(req.nextUrl.searchParams.get('f') || '').replace(/[^a-z0-9-]/gi, '')
  if (!ALLOWED.has(file)) {
    return NextResponse.json({ error: 'not allowed' }, { status: 400 })
  }
  try {
    const dir = path.join(process.cwd(), 'public', 'certificates')
    const b64 = await loadB64(dir, file)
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
