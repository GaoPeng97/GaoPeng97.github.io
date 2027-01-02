import {nonWork} from './work-policy.mjs'
import {JSDOM} from 'jsdom'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const exec=promisify(execFile)
const day=864e5
const iso=t=>new Date(t).toISOString().slice(0,10)
const clean=t=>String(t||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
const ai=/\b(?:ai|llms?|gpu|robotics|robots?|generative|inference|chatbots?|diffusion|transformers?|neural|machine learning|artificial intelligence|text.to.video|agents?|agentic|language models?|foundation models?|open weights|vibe coding)\b|人工智能|大模型|机器人|智能体|深度学习|文生|生成式|开源模型|AI(?=[\u3400-\u9fff])/i
const use=/Show HN|I (built|made|created|used)|we (made|built)|demo\b|案例|实测|自制|做了|实战|亲测|我用|我把|复盘|实录|实拍|创作|作品|短片|体验/i
const skip=new Set('search windows playstation live interaction programming discovery dynamic api public support llm gpu mac linux iphone android showhn tell ask problem thoughts projects project personal browser internet online start end way can years month one two now launches comes buy service don really need top million without against people day back things never get new should out why where just through you web nvidia ios local ceo world skills new open-source infrastructure applications train native hundreds pixel says meet find running biggest meta global advancing training news researchers first today startup frontier future super high performance open-source released releases why how been china billion ceo introducing technology chinese american science systems tools visual agentic human architecture multi deep microsoft generative intelligence business apple engineering developer developers scale across state different international next with from into about this that which here your more what like have will just their first than best when after them then some they making make users millions only every there does using used update launch models model research learning agent agents agentic open source intelligence announced introducing announces released release generative artificial news language video github daily paper show build built next data year time china tech tools software work most other over tool billion system company world free chat coding code google anthropic openai microsoft huggingface 人工智能 大模型 模型 首次 开源 发布 上线 生成 智能体 支持 推出 视频 全球 全新 今天 最新 时代 研究 机器人 技术 生成式 中国 一个 如何 可以 功能 公司 使用 我们 宣布 用户 正式 自己 关于'.split(' '))
const segment=new Intl.Segmenter('zh',{granularity:'word'})
function tokens(title){
 const t=clean(title).normalize('NFKC')
 const words=[...t.matchAll(/[A-Za-z][A-Za-z0-9]*(?:[-.][A-Za-z0-9]+)*/g)].map(x=>x[0])
 for(const block of t.match(/[\u3400-\u9fff]+/g)||[]){
  const terms=[...segment.segment(block)].map(x=>x.segment)
  words.push(...terms.filter(x=>x.length>=3),...terms.slice(1).map((x,i)=>terms[i]+x).filter(x=>x.length>=4&&x.length<9))
 }
 return [...new Set(words.filter(x=>/[a-z][A-Z]|[A-Z][a-z]+|[0-9]|[\u3400-\u9fff]|^[A-Z]{3,}$/.test(x)&&x.length>=3&&x.length<=35&&(x.length>3||/[A-Z]{2}|[\u3400-\u9fff]/.test(x))).map(x=>x.toLowerCase()).filter(x=>!skip.has(x)&&!ai.test(x)))]
}
// Repeated phrases can describe a new use even before it has a product name.
function phrases(title){
 const bag=new Set()
 for(const part of clean(title).normalize('NFKC').match(/[a-zA-Z]+(?:[ -][a-zA-Z]+)+|[\u3400-\u9fff]+/g)||[]){
  if(/^[a-zA-Z]/.test(part)){
   const terms=part.toLowerCase().split(/[ -]/)
   for(const word of terms)if(word.length>=4&&ai.test(word))bag.add(word.replace(/s$/,''))
   for(let i=1;i<terms.length;i++){
    const a=terms[i-1],b=terms[i]
    if(a.length>=3&&b.length>=3&&(!skip.has(a)||ai.test(a))&&(!skip.has(b)||ai.test(b)))bag.add(a+' '+b)
   }
  }else{
   for(const x of segment.segment(part))if(x.segment.length>=2&&(!skip.has(x.segment)||ai.test(x.segment)))bag.add(x.segment)
  }
 }
 return bag
}
function link(raw){
 try{
  const u=new URL(raw)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.href.length>1200||!u.hostname.includes('.')||!/[a-z]$/i.test(u.hostname))return ''
  for(const k of [...u.searchParams.keys()])if(/^(utm_|spm|ref$|fbclid|gclid)/i.test(k))u.searchParams.delete(k)
  if(!/deepseek.com|bigmodel.cn/.test(u.hostname))u.hash=''
  return u.href
 }catch{return ''}
}
// Vary the discovery sample. Approved community links are checked separately.
export function biliSearch(t){
 const dayIndex=Math.floor(t/day)
 const query=['AI','AI动画','AI编程','AI短片','智能体','AI实测','AI创作','机器人'][dayIndex%8]
 const order=Math.floor(dayIndex/8)%2?'click':'stow'
 return 'https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword='+encodeURIComponent(query)+'&order='+order+'&pubtime_begin_s='+Math.floor((t-30*day)/1000)+'&pubtime_end_s='+Math.floor(t/1000)
}
export const sources=[
 ['hn','Hacker News','讨论',t=>'https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i%3E'+Math.floor((t-14*day)/1000)+',points%3E40&hitsPerPage=300'],
 ['github','GitHub','开源','https://github.com/trending?since=daily'],
 ['hf','Hugging Face','研究','https://huggingface.co/api/daily_papers'],
 ['bili','哔哩哔哩','作品',biliSearch],
 ['ithome','IT之家','报道','https://www.ithome.com/rss/'],
 ['media','TechCrunch','报道','https://techcrunch.com/category/artificial-intelligence/feed/'],
 ['mit','MIT Technology Review','报道','https://www.technologyreview.com/topic/artificial-intelligence/feed'],
 ['verge','The Verge','报道','https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'],
 ['google','Google 新闻','报道','https://news.google.com/rss/search?q=AI+when:7d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans']
]
export function readSource(id,body,now){
 if(id==='hn')return JSON.parse(body).hits.map(x=>({title:x.title,url:link(x.url)||'https://news.ycombinator.com/item?id='+x.objectID,date:x.created_at,value:x.points,unit:'积分',discussion:'https://news.ycombinator.com/item?id='+x.objectID}))
 if(id==='hf')return JSON.parse(body).map(x=>({title:x.title,url:'https://huggingface.co/papers/'+x.paper.id,date:x.publishedAt,value:x.paper.upvotes,unit:'赞同'}))
 if(id==='bili')return JSON.parse(body).data.result.filter(x=>/^BV\w{10}$/.test(x.bvid)).map(x=>({title:clean(x.title),author:x.author,url:'https://www.bilibili.com/video/'+x.bvid+'/',date:x.pubdate*1000,value:x.like,unit:'赞'}))
 const dom=new JSDOM(body,{contentType:id==='github'?'text/html':'text/xml'})
 try{
  const all=s=>[...dom.window.document.querySelectorAll(s)]
  if(id==='github')return all('article.Box-row').map(a=>{
   const path=a.querySelector('h2 a')?.getAttribute('href')
   const value=Number(clean(a.textContent).match(/([\d,]+) stars? today/)?.[1]?.replaceAll(',',''))
   return {url:path?'https://github.com'+path:'',title:path?.slice(1)+' · '+clean(a.querySelector('p')?.textContent),date:now,observed:true,value,unit:'今日新增星标'}
  })
  return all('item,entry').map(x=>{
   const get=k=>x.querySelector(k)?.textContent
   const l=x.querySelector('link')
   return {title:get('title'),date:get('pubDate')||get('published')||get('updated'),url:l?.getAttribute('href')||l?.textContent,author:id==='google'?get('source'):''}
  })
 }finally{dom.window.close()}
}
export function summarize(batches,old={},now=Date.now()){
 const today=iso(now),prior=new Map((old.items||[]).map(x=>[x.channel+'|'+x.url,x]))
 const pool=new Map()
 for(const {channel,type,entries} of batches){
  const rows=entries.map(x=>{
   const url=link(x.url),title=clean(x.title).slice(0,125),t=new Date(x.date).valueOf()
   if(!url||!title||!Number.isFinite(t)||t>now+3600000||now-t>45*day)return
   const key=channel+'|'+url,before=prior.get(key)
   const date=x.observed&&before?before.date:iso(t)
   const found={channel,type,title,url,date,first:before?.first||today,last:today}
   if(x.observed)found.observed=true
   if(x.author)found.author=clean(x.author).slice(0,50)
   if(x.discussion)found.discussion=link(x.discussion)
   if(Number.isFinite(x.value)&&x.value>=0&&x.unit){
    found.value=x.value;found.unit=x.unit
    const base=before?.last===today?before.base:before?.value
    const since=before?.last===today?before.since:before?.last
    if(base!=null&&since&&!x.observed){found.base=base;found.since=since}
   }
   return found
  }).filter(Boolean).sort((a,b)=>(b.value||0)-(a.value||0)||b.date.localeCompare(a.date))
  const seen=new Set()
  let slot=0,blind=0
  for(const r of rows){
   if(seen.has(r.url))continue
   seen.add(r.url)
   const general=['Hacker News','GitHub','IT之家'].includes(channel)
   if(general&&!ai.test(r.title)&&!new URL(r.url).hostname.endsWith('.ai')){
    // Open discovery slots are reviewed even if there is no AI term in the title.
    if(++blind>12)continue
    r.open=true
   }else if(++slot>80)continue
   const key=channel+'|'+r.url
   pool.set(key,r)
  }
 }
 for(const [key,x] of prior)if(!pool.has(key)&&now-Date.parse(x.last)<15*day&&now-Date.parse(x.date)<45*day)pool.set(key,x)
 const items=[...pool.values()].sort((a,b)=>b.last.localeCompare(a.last)||b.date.localeCompare(a.date)).slice(0,1250)
 const topics=[],clusters=new Map(),byChannel=new Map(),concepts=new Map()
 for(const r of items){
  if(r.unit&&r.last===today&&!r.open&&!(r.type==='作品'&&nonWork(r.title))){
   const list=byChannel.get(r.channel)||[]
   list.push(r);byChannel.set(r.channel,list)
  }
  if(now-Date.parse(r.date)>21*day&&!r.observed)continue
  for(const name of phrases(r.title)){
   if(!concepts.has(name))concepts.set(name,[])
   concepts.get(name).push(r)
  }
  for(const name of tokens(r.title)){
   if(!clusters.has(name))clusters.set(name,[])
   clusters.get(name).push(r)
  }
 }
 for(const r of items){
  delete r.topic;delete r.rank;delete r.growing;delete r.example
  if(typeCase(r))r.example=true
 }
 for(const list of byChannel.values()){
  list.sort((a,b)=>b.value-a.value).forEach((r,i)=>{if(i<5&&r.value>0)r.rank=i+1})
 }
 for(const [name,list] of concepts)if(!clusters.has(name)&&new Set(list.map(r=>r.channel)).size>=3)clusters.set(name,list)
 for(const [name,list] of clusters){
  const independent=new Map(),titles=new Set(),urls=new Set()
  // Count a publisher from its first mention, so follow-ups cannot fake a surge.
  for(const r of [...list].sort((a,b)=>a.first.localeCompare(b.first))){
   const t=r.title.toLowerCase().replace(/ - [^-]+$/,'').replace(/[^\p{L}\p{N}]/gu,'')
   const host=r.channel==='Google 新闻'?r.author:new URL(r.url).hostname.replace(/^www\./,'')
   if(!host||titles.has(t)||urls.has(r.url)||independent.has(host))continue
   independent.set(host,r);titles.add(t);urls.add(r.url)
  }
  const unique=[...independent.values()]
  if(unique.length<2||new Set(unique.map(x=>x.channel)).size<2)continue
  const recent=unique.filter(x=>now-Date.parse(x.first)<3*day).length
  const prev=unique.filter(x=>now-Date.parse(x.first)>=3*day&&now-Date.parse(x.first)<10*day).length
  const growing=old.start&&now-Date.parse(old.start)>=10*day&&recent>=3&&recent>prev
  topics.push({name,ids:unique.map(r=>items.indexOf(r)),recent,prev,growing:!!growing})
  for(const r of list)if(!r.topic||r.topic.count<unique.length){
   r.topic={name,count:unique.length}
   if(growing)r.growing=true
   else delete r.growing
  }
 }
 return {start:old.start||today,checked:today,items,topics:topics.sort((a,b)=>Number(b.growing)-Number(a.growing)||b.ids.length-a.ids.length)}
}
function typeCase(x){return !x.open&&!nonWork(x.title)&&(x.type==='作品'||use.test(x.title))}
// Keep a small, inspectable monthly sample independent of the current topic vocabulary.
export function archiveMonth(body,month){
 const entries=readSource('hn',body)
 const t=Date.parse(month+'-01T00:00:00Z')
 const end=new Date(t);end.setUTCMonth(end.getUTCMonth()+1)
 const monthRows=entries.filter(r=>r.date?.startsWith(month)&&r.title&&r.url).sort((a,b)=>b.value-a.value)
 // A repeated unfamiliar name or a very short launch headline can lack a category word.
 const groups=new Map()
 for(const r of monthRows){
  for(const name of tokens(r.title)){
   if(!groups.has(name))groups.set(name,new Map())
   groups.get(name).set(r.url,r)
  }
 }
 const extra=new Map()
 for(const [name,hits] of groups){
  const rows=[...hits.values()]
  if(rows.length<2||!rows.some(x=>ai.test(x.title)||/[a-z][A-Z]/.test(x.title.split(' ').find(w=>w.toLowerCase().includes(name))||'')))continue
  const lead=rows[0]
  if(!extra.has(lead.url))extra.set(lead.url,{...lead,signal:name+' · '+rows.length+' 条相关标题'})
 }
 for(const r of monthRows.filter(x=>/^[A-Z][A-Za-z0-9.-]{3,25}$/.test(x.title)).slice(0,5)){
  if(!extra.has(r.url))extra.set(r.url,{...r,signal:'项目短标题'})
 }
 const result=summarize([{channel:'Hacker News',type:'讨论',entries:entries.filter(r=>r.date?.startsWith(month))}],{},end.valueOf()-1)
 const selected=result.items.sort((a,b)=>b.value-a.value).filter((r,i,list)=>list.filter(x=>!!x.open===!!r.open).indexOf(r)<(r.open?4:10)).map(({title,url,discussion,unit,value,channel,date,type,open})=>({title,url,discussion,unit,value,channel,date,type,open}))
 for(const x of [...extra.values()].sort((a,b)=>b.value-a.value).slice(0,16)){
  if(!selected.some(y=>y.url===x.url))selected.push({...x,title:clean(x.title).slice(0,125),date:iso(Date.parse(x.date)),channel:'Hacker News',type:'讨论',open:true})
 }
 // Preserve source-linked discussions even when both title and domain lack the word AI.
 for(const x of monthRows.filter(x=>/^(www[.])?(openai[.]com|anthropic[.]com|deepmind[.]google|research[.]google|deepseek[.]com|kimi[.]com|bigmodel[.]cn|quantamagazine[.]org)$/.test(new URL(x.url).hostname))){
  if(!selected.some(y=>y.url===x.url))selected.push({...x,title:clean(x.title).slice(0,125),date:iso(Date.parse(x.date)),channel:'Hacker News',type:'讨论',signal:'原始来源回查'})
 }
 return selected
}
export async function discover(official,old={},now=Date.now()){
 const status=[]
 const batches=await Promise.all(sources.map(async ([id,channel,type,where])=>{
  let entries=[]
  try{
   const url=typeof where==='function'?where(now):where
   const raw=(await exec('curl',['--compressed','--proto','=https','-fsSL','--max-time','24',url],{maxBuffer:6*1024*1024})).stdout
   entries=readSource(id,raw,now)
  }catch{}
  status.push({channel,good:entries.length>0,count:entries.length})
  return {channel,type,entries}
 }))
 for(const org of new Set(official.map(x=>x.org)))batches.push({channel:org,type:'官方',entries:official.filter(x=>x.org===org)})
 const result=summarize(batches,old,now)
 for(const s of status)if(!s.good){
  for(const x of result.items)if(x.channel===s.channel)delete x.rank
 }
 const archive={...old.archive}
 const end=new Date(iso(now).slice(0,7)+'-01T00:00:00Z'),start=new Date(end)
 start.setUTCMonth(start.getUTCMonth()-1)
 const month=iso(start).slice(0,7)
 if(!archive[month]?.length){
  try{
   const url='https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i%3E='+start.valueOf()/1000+',created_at_i%3C'+end.valueOf()/1000+',points%3E=100&hitsPerPage=300'
   const body=(await exec('curl',['--compressed','-fsSL','--max-time','24',url],{maxBuffer:6*1024*1024})).stdout
   archive[month]=archiveMonth(body,month)
  }catch{}
 }
 return {...result,archive,status:status.sort((a,b)=>a.channel.localeCompare(b.channel))}
}


// Only released videos are public. Never read drafts, archive, user profiles or votes.
const publicList='https://firestore.googleapis.com/v1/projects/ai-progress-97-4fca9390/databases/(default)/documents/videos?pageSize=300&mask.fieldPaths=url&mask.fieldPaths=details.track'
async function getJson(url){
 const r=await exec('curl',['--compressed','--proto','=https','-fsS','--max-time','9',url],{maxBuffer:2*1024*1024})
 return JSON.parse(r.stdout)
}
export function publishedBvids(documents){
 const ids=new Set()
 for(const {fields:f} of documents){
  const track=f?.details?.mapValue?.fields?.track?.stringValue
  if(track&&track!=='community'&&track!=='front')continue
  const id=f?.url?.stringValue?.match(/^https:\/\/www\.bilibili\.com\/video\/(BV[a-zA-Z0-9]{10})(?:\/|\?|$)/)?.[1]
  if(id)ids.add(id)
 }
 return [...ids]
}
export function videoStat(id,body,now){
 const x=body?.data
 if(body?.code!==0||x?.bvid!==id||!Number.isSafeInteger(x?.stat?.like)||x.stat.like<0||!(x.pubdate>0)||!x.title)return
 const cover=String(x.pic||'').replace(/^http:/,'https:')
 return {likes:x.stat.like,checked:new Date(now).toISOString(),date:iso(x.pubdate*1000+8*3600000),
  author:clean(x.owner?.name).slice(0,50),title:clean(x.title).slice(0,160),
  cover:/^https:\/\/i\d+\.hdslb\.com\/bfs\/archive\/[a-f0-9]+\.(jpg|png|webp)$/i.test(cover)?cover:''}
}
export async function checkBili(seed,old={},now=Date.now(),request=getJson){
 let published=[],listed=false
 try{
  let token=''
  do{
   const body=await request(publicList+(token?'&pageToken='+encodeURIComponent(token):''))
   if(body.error)throw Error('list')
   published.push(...publishedBvids(body.documents||[]))
   token=body.nextPageToken
  }while(token)
  listed=true
 }catch{}
 const ids=[...new Set([...published,...Object.keys(seed).filter(id=>seed[id].editorial),...(!listed?Object.keys(old):[])])].filter(id=>/^BV[a-zA-Z0-9]{10}$/.test(id))
 const stats={}
 for(const id of ids){
  const x=old[id]||seed[id]
  if(x){const {editorial,...data}=x;stats[id]=data}
 }
 // Limit calls and renew the oldest snapshots first. Unknown counts stay unknown.
 const pending=ids.filter(id=>!stats[id]||iso(Date.parse(stats[id].checked))!==iso(now))
  .sort((a,b)=>(stats[a]?.checked||'').localeCompare(stats[b]?.checked||''))
 let updated=0
 for(const id of pending.slice(0,24)){
  try{
   const body=await request('https://api.bilibili.com/x/web-interface/view?bvid='+id)
   if([-352,-412,-509].includes(body.code))break
   const value=videoStat(id,body,now)
   if(value){stats[id]=value;updated++}
  }catch(e){if(/(412|403|429)/.test(e.message))break}
  if(request===getJson)await new Promise(resolve=>setTimeout(resolve,600))
 }
 return {listed,total:ids.length,updated,stale:pending.length-updated,stats}
}

