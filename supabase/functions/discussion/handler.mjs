// Anonymous Edge Function. Only fixed RPCs may cross the service-role boundary.
const bytes = new TextEncoder()
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const clean = v => typeof v === 'string' ? v.trim() : ''

async function readBody(request) {
  const stream = request.body.getReader()
  const buffer = new Uint8Array(24576)
  let used = 0
  while (true) {
    const {done, value} = await stream.read()
    if (done) return JSON.parse(new TextDecoder().decode(buffer.subarray(0, used)))
    if (used + value.length > buffer.length) {
      await stream.cancel()
      throw Error('Oversize')
    }
    buffer.set(value, used)
    used += value.length
  }
}

export function handler(env, send = fetch, clock = Date.now) {
  const origins = (env('DISCUSSION_ORIGINS') || '').split(',').map(s => s.trim())
  const key = env('DISCUSSION_DB_KEY') || env('SUPABASE_SERVICE_ROLE_KEY')
  const secret = env('DISCUSSION_SECRET')
  const mobile = env('DISCUSSION_MOBILE') === 'true'
  async function rpc(method, args) {
    const headers = {apikey:key, 'Content-Type':'application/json'}
    if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key
    const response = await send(env('SUPABASE_URL') + '/rest/v1/rpc/discussion_' + method, {
      method:'POST', headers, body:JSON.stringify(args), signal:AbortSignal.timeout(6000), redirect:'error'
    })
    if (!response.ok) throw Error('Database unavailable')
    return response.json()
  }
  async function notify() {
    if (env('DISCUSSION_NOTIFY') !== 'true' || !env('RESEND_API_KEY') ||
        !env('DISCUSSION_FROM') || !env('DISCUSSION_TO')) return
    await send('https://api.resend.com/emails', {
      method:'POST', redirect:'error', signal:AbortSignal.timeout(2000),
      headers:{'Content-Type':'application/json', Authorization:'Bearer ' + env('RESEND_API_KEY'),
        'Idempotency-Key':'discussion-' + Math.floor(clock()/3600000)},
      body:JSON.stringify({from:env('DISCUSSION_FROM'), to:[env('DISCUSSION_TO')],
        subject:'Blog moderation',text:'New comments are awaiting review in the Supabase dashboard.'})
    })
  }
  return async request => {
    const origin = request.headers.get('origin')
    if (!origin || !origins.includes(origin)) return new Response(null,{status:403})
    const headers = {'Access-Control-Allow-Origin':origin, 'Vary':'Origin', 'Cache-Control':'no-store',
      'Access-Control-Allow-Headers':'content-type', 'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
      'Access-Control-Max-Age':'3600'}
    const reply = (status, data={}) => Response.json(data,{status,headers})
    if (request.method==='OPTIONS') return new Response(null,{status:204,headers})
    if (!key || !secret || secret.length<32) return reply(503)
    const params = new URL(request.url).searchParams
    const article_id = params.get('article') || ''
    if (!/^[a-z0-9][a-z0-9_-]{0,95}$/.test(article_id)) return reply(400)
    try {
      const mac = await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
      const payload = value => bytes.encode([origin,article_id,value].join('|'))
      if (request.method==='GET') {
        const start_at = Number(params.get('offset') || 0)
        if (!Number.isInteger(start_at) || start_at<0 || start_at>5000) return reply(400)
        const page = await rpc('read',{article_id,start_at})
        if (!page) return reply(404)
        const value = clock()+'.'+crypto.randomUUID()
        const signature = await crypto.subtle.sign('HMAC',mac,payload(value))
        const ticket = value+'.'+btoa(String.fromCharCode(...new Uint8Array(signature)))
        return reply(200,{items:page.items,total:page.total,ticket,mobile})
      }
      if (request.method!=='POST') return reply(405)
      if (request.headers.get('content-type')?.split(';')[0]!=='application/json') return reply(415)
      let form
      try { form = await readBody(request) } catch { return reply(400) }
      if (!form || form.website!=='' || form.consent!==true || form.notice!=='v1') return reply(400)
      const reader=clean(form.name), address=clean(form.email), message=clean(form.comment)
      const phone=clean(form.mobile) || null, target=form.parent || null
      if (!reader || reader.length>80 || /[\u0000-\u001f@]/.test(reader) ||
          address.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ||
          !message || message.length>3000 || message.includes('\0') ||
          (phone && (!mobile || !/^\+?[\d ()-]{7,24}$/.test(phone) || phone.replace(/\D/g,'').length<7)) ||
          (target && (typeof target!=='string' || !uuid.test(target)))) return reply(400)
      const [stamp,nonce,sig] = clean(form.ticket).split('.')
      if (!/^\d{13}$/.test(stamp) || !uuid.test(nonce) || !/^[a-zA-Z0-9+/]{43}=$/.test(sig) ||
          clock()-Number(stamp)>3600000 ||
          !await crypto.subtle.verify('HMAC',mac,Uint8Array.from(atob(sig),s=>s.charCodeAt(0)),payload(stamp+'.'+nonce)))
        return reply(409)
      if (clock()-Number(stamp)<2000) return reply(429)
      const result = await rpc('submit',{article_id,reader,address,phone,message,target,nonce,consent:true})
      if (result==='spent') return reply(409)
      if (result==='limited') return reply(429)
      if (result==='invalid') return reply(400)
      if (result!=='pending') return reply(503)
      await notify().catch(()=>{})
      return reply(201,{status:'pending'})
    } catch { return reply(503) }
  }
}
