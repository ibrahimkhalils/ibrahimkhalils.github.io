// Run with an isolated PGlite installation (see docs/DISCUSSION.md).
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {handler} from '../supabase/functions/discussion/handler.mjs'
const {PGlite} = await import(process.env.PGLITE_PATH || '@electric-sql/pglite')
const db = new PGlite()
await db.exec('create role anon; create role authenticated; create role service_role;')
await db.exec(await readFile(new URL('../supabase/migrations/202612150001_discussion.sql',import.meta.url),'utf8'))
for (const role of ['anon','authenticated']) {
  await db.exec('set role '+role)
  for (const sql of ["select public.discussion_read('emergency-notice',0)",
    "select public.discussion_submit('x','x','x',null,'x',null,null,true)",
    "select * from discussion.comments","update discussion.comments set status='approved'",
    "delete from discussion.comments","select discussion.reply(null,'author')"]) {
    await assert.rejects(db.exec(sql), /permission denied/)
  }
  await db.exec('reset role')
}

let now=Date.now(), alerts=0
const origin='https://portfolio.invalid'
const config={DISCUSSION_ORIGINS:origin,DISCUSSION_DB_KEY:'local',DISCUSSION_SECRET:crypto.randomUUID(),
  SUPABASE_URL:'https://mock.invalid'}
const transport=async (url,options)=>{
  if (url.includes('resend.com')) {
    assert(!options.body.includes('reader'))
    alerts++
    throw Error('Email unavailable')
  }
  const proc=url.split('/').pop()
  assert(['discussion_read','discussion_submit'].includes(proc))
  const args=Object.entries(JSON.parse(options.body))
  const params=args.map(([key],i)=>key+' => $'+(i+1)).join(',')
  await db.exec('set role service_role')
  try {
    const {rows}=await db.query('select public.'+proc+'('+params+') as value',args.map(([,v])=>v))
    return Response.json(rows[0].value)
  } finally { await db.exec('reset role') }
}
const run=handler(k=>config[k],transport,()=>now)
const request=(data,site=origin,id='emergency-notice')=>run(new Request('https://mock.invalid/?article='+id,
  {method:data?'POST':'GET',headers:{origin:site,'content-type':'application/json'},body:JSON.stringify(data)}))
const read=async()=> (await request()).json()
const submit=async (data,code)=> {
  const res=await request(data)
  assert.equal(res.status,code)
  if(code===201) assert.deepEqual(await res.json(),{status:'pending'})
}
assert.equal((await request(undefined,'https://other.invalid')).status,403)
assert.equal((await request(undefined,origin,'unknown')).status,404)
const form={name:'নাম',email:'reader@example.invalid',comment:'বাংলা <script>test</script>',consent:true,
  website:'',notice:'v1',ticket:(await read()).ticket,status:'approved',author:true}
await submit(form,429)
now+=3000
for(const bad of [{email:'bad'},{name:' '},{comment:''},{consent:false},{website:'bot'},{mobile:'123456789'}])
  await submit({...form,...bad},400)
await submit({...form,ticket:'bad'},409)
await submit(form,201)
await submit(form,409)
assert.equal((await read()).total,0)
const [row]=(await db.query('select * from discussion.comments')).rows
assert.equal(row.author,false)
assert.equal(row.status,'pending')
assert.equal(row.mobile,null)
assert(row.acknowledged)
await db.exec("update discussion.comments set status='approved'")
const visible=await read()
assert.equal(visible.total,1)
assert.equal(visible.items[0].body,form.comment)
assert.deepEqual(Object.keys(visible.items[0]).sort(),['author','body','id','name','parent','published','replying_to'])
async function another(comment,code) {
  const {ticket}=await read()
  now+=3000
  await submit({...form,comment,ticket,parent:row.id},code)
}
await another(form.comment,429)
Object.assign(config,{DISCUSSION_NOTIFY:'true',DISCUSSION_FROM:'from',DISCUSSION_TO:'to',RESEND_API_KEY:'test'})
await another('English reply',201)
assert.equal(alerts,1)
await another('Second reply',201)
await another('Rate limited',429)
await db.query('select discussion.reply($1,$2)',[row.id,'Owner reply'])
assert.equal((await read()).total,1)
await db.exec("update discussion.comments set status='approved' where parent is not null")
const thread=await read()
assert.equal(thread.total,4)
assert.equal(thread.items.filter(c=>c.author).length,1)
assert.equal(thread.items[1].parent,row.id)
await db.exec("update discussion.comments set status='spam' where parent is null")
assert.equal((await read()).total,0)
await db.exec("update discussion.comments set submitted=now()-interval '31 days' where parent is null; select discussion.purge()")
assert.equal((await db.query('select * from discussion.comments')).rows.length,0)
await db.close()
console.log('Discussion database, role restrictions, handler and moderation checks passed.')
