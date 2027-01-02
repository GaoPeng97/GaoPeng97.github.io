import {JSDOM} from 'jsdom'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const exec=promisify(execFile)
export const feeds=[
 ['openai','GPT','OpenAI','https://openai.com/news/rss.xml'],
 ['gsm','Gemini','Google','https://blog.google/innovation-and-ai/models-and-research/gemini-models/rss/'],
 ['deepmind','Gemini','Google DeepMind','https://deepmind.google/blog/rss.xml'],
 ['google','Gemini','Google','https://blog.google/innovation-and-ai/technology/ai/rss/'],
 ['anthropic','Claude','Anthropic','https://www.anthropic.com/news'],
 ['deepseek','DeepSeek','深度求索','https://api-docs.deepseek.com/zh-cn/updates/'],
 ['glm','GLM','智谱','https://docs.bigmodel.cn/cn/update/new-releases'],
 ['kimi','Kimi','月之暗面','https://www.kimi.com/en/blog/'],
 ['kw','Kimi','月之暗面','https://www.kimi.com/en/product-updates/']
]
const categories=[['具身智能',/robot|embodied|机器人|具身/i],['世界模型',/genie|world model|世界模型/i],['智能体',/computer use|computer control|desktop agent|skydive|use.{0,12}computer|browser use|电脑操作|智能体|读屏/i],['视频生成',/video generation|veo\b|视频生成/i],['AI 音频',/audio|voice|speech|live translate|语音/i],['AI 编程',/codex|coding|programming|编程/i],['AI 科学',/scien|math|physic|telescope|科研/i],['智能体',/agent/i]]
const text=v=>(v||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').replace(/\u200b/g,'').trim()
export function parse(feed,html,now=Date.now(),days=75){
 const [id,family,org,base]=feed,items=new Map()
 const dom=new JSDOM(html,{url:base,contentType:/rss(?:\.xml|\/)$/.test(base)?'text/xml':'text/html'})
 const doc=dom.window.document,all=s=>Array.from(doc.querySelectorAll(s))
 let parsed=0
 function add(href,title,date,excerpt=''){
  if(!href||!date)return
  let u
  try{u=new URL(href,base)}catch{return}
  if(u.origin!==new URL(base).origin||u.username||u.password||u.href.length>1700)return
  const when=Date.parse(text(date)+(id==='anthropic'?' UTC':''))
  title=text(title);excerpt=text(excerpt)
  if(!title||!Number.isFinite(when))return
  parsed++
  if(when>now+86400000||now-when>86400000*days)return
  u.search=''
  if(!['deepseek','glm'].includes(id))u.hash=''
  if(id==='openai'&&u.pathname.startsWith('/index/')&&!u.pathname.endsWith('/'))u.pathname+='/'
  const category=categories.find(([,pat])=>pat.test(title))?.[0]||categories.find(([,pat])=>pat.test(excerpt))?.[0]||'大语言模型'
  // Rank by type of evidence, never discard an unfamiliar product name.
  const priority=/^(introducing|announcing|meet |launching|new )|发布|推出|上线|更新|^kimi k|^gemini |^claude |^gpt/i.test(title)||category==='智能体'?2:/recap|holiday|policy|partnership|sponsorship|tips|roundup|year in review|招聘/i.test(title)?0:1
  if(!items.has(u.href))items.set(u.href,{org,family,feed:id,url:u.href,title:title.slice(0,80),date:new Date(when).toISOString().slice(0,10),category,priority,excerpt:excerpt.slice(0,780)})
 }
 try{
 if(/rss(?:\.xml|\/)$/.test(base)){
   for(const item of all('item')){
    const get=k=>item.querySelector(k)?.textContent
    add(get('link'),get('title'),get('pubDate'),get('description'))
   }
 }else if(id==='deepseek'){
   for(const h of all('h2[id]')){
    const date=h.id.match(/\d{4}-\d\d-\d\d/)?.[0]
    let parts=[]
    for(let n=h.nextElementSibling;n&&n.tagName!=='H2';n=n.nextElementSibling)parts.push(n.textContent)
    add('#'+h.id,parts[0],date,parts.slice(1).join(' '))
   }
 }else if(id==='glm'){
   for(const b of all('[data-component-part="update-label"]')){
     const block=b.closest('[id]'),desc=block?.querySelector('[data-component-part="update-description"]')
     if(desc)add('#'+block.id,desc.textContent,b.textContent,block.querySelector('[data-component-part="update-content"]')?.textContent)
   }
 }else if(id==='anthropic'){
   for(const time of all('time')){
    const card=time.closest('li')||time.closest('article')
    if(!card||card.querySelectorAll('time').length>1)continue
    const a=[...card.querySelectorAll('a[href]')].find(x=>x.textContent.trim()&&!/^\/(news\/(announcements|policy|product)|science|research\/team)/.test(x.getAttribute('href')))
    if(a)add(a.href,card.querySelector('h2,h3,h4')?.textContent||a.textContent,time.textContent,card.textContent)
   }
 }else{
   for(const a of all('a[href]')){
    if(!a.href.startsWith(base)||a.href===base)continue
    let el=a
    for(let i=0;el&&i<5;i++,el=el.parentElement){
     const content=text(el.textContent),dates=content.match(/\d{4}-\d\d-\d\d/g)
     if(dates?.length!==1)continue
     const title=content.replace(dates[0],'')
     add(a.href,title,dates[0],title)
     break
    }
   }
 }
 if(!parsed)throw Error('未识别发布日期')
 return [...items.values()]
 }finally{dom.window.close()}
}
export function rotate(list){
 const groups=new Map()
 for(const row of [...list].sort((a,b)=>b.priority-a.priority||b.date.localeCompare(a.date)||a.url.localeCompare(b.url))){
   if(!groups.has(row.family))groups.set(row.family,[])
   groups.get(row.family).push(row)
 }
 const out=[]
 for(let i=0;i<Math.max(0,...[...groups.values()].map(g=>g.length));i++)for(const group of groups.values())if(group[i])out.push(group[i])
 return out
}
// Keep the public benchmark separate from official news and from reviewed scores.
const prompts={
 pour:['liquid-coffee-pour','Coffee being poured into a clear glass cup in slow motion, steam rising, backlit'],
 turn:['face-turn-smile','Medium shot of a woman turning her head from profile to camera and breaking into a genuine smile, soft daylight'],
 street:['multishot-street-follow','Two shots of the same man in a yellow jacket: first from behind as he walks down an alley, then front-on as he turns the corner']
}
export function readPour(html,scene='pour'){
 const [slug,expected]=prompts[scene]
 const dom=new JSDOM(html)
 try{
  const rows=new Map()
  for(const el of dom.window.document.querySelectorAll('[data-clip]')){
   const r=JSON.parse(el.getAttribute('data-clip'))
   if(!/^[a-z0-9-]+$/.test(r.key)||typeof r.title!=='string'||!r.src?.startsWith('https://clips.genativity.com/runs/')||!r.src.endsWith('/'+r.key+'__'+slug+'.mp4'))continue
   if(text(r.prompt)!==expected)throw Error('prompt changed')
   rows.set(r.key,{name:r.title.slice(0,80),src:r.src})
  }
  if(!rows.size)throw Error('no public samples')
  return [...rows.values()]
 }finally{dom.window.close()}
}
async function sceneIndex(old,scene){
 const testUrl='https://genativity.com/test/'+prompts[scene][0]
 try{
  const html=(await exec('curl',['-fsSL','--compressed','--max-time','24','--retry','1','--proto','=https',testUrl],{maxBuffer:2*1024*1024})).stdout
  return {good:true,last:new Date().toISOString().slice(0,10),rows:readPour(html,scene)}
 }catch{return {good:false,last:old?.last||'',rows:old?.rows||[]}}
}


export async function scan(previous={},fixture=''){
 const collected=new Map(),status=[]
 const results=await Promise.allSettled(feeds.map(async feed=>{
  const html=fixture?readFileSync(fixture+'/'+feed[0]+'.txt','utf8'):(await exec('curl',['-fsSL','--compressed','--max-time','28','--retry','1','--proto','=https',feed[3]],{maxBuffer:16*1024*1024})).stdout
  return parse(feed,html,Date.now(),400)
 }))
 const today=new Date().toISOString().slice(0,10)
 results.forEach((v,i)=>{
   const [id,family,org,url]=feeds[i],good=v.status==='fulfilled'
   status.push({id,family,org,url,good,count:good?v.value.length:0,last:good?today:previous.status?.find(s=>s.id===id)?.last||''})
   if(good)for(const r of v.value)if(!collected.has(r.url))collected.set(r.url,r)
 })
 if(!status.some(s=>s.good))throw Error('全部官网暂不可用，保留上次结果')
 for(const old of previous.rows||[])if(!collected.has(old.url)&&Date.now()-Date.parse(old.date)<75*86400000)collected.set(old.url,old)
 const candidates=[...collected.values()]
 const {mergeResearch}=await import('./research.mjs')
 return {checked:today,status,rows:rotate(candidates.filter(v=>Date.now()-Date.parse(v.date)<=75*86400000)),research:{rows:mergeResearch(candidates,previous.research?.rows)}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const output=process.argv[2]||'official.json'
 const previous=existsSync(output)?JSON.parse(readFileSync(output)):{}
 const {discover,checkBili}=await import('./signals.mjs')
 const feed=await scan(previous,process.argv[3]).catch(e=>{
  if(!previous.rows?.length)throw e
  return {...previous,checked:new Date().toISOString().slice(0,10),status:previous.status.map(s=>({...s,good:false}))}
 })
 const bundled=existsSync('official.json')?JSON.parse(readFileSync('official.json')):{}
 const radar=await discover(feed.rows,previous.radar||bundled.radar||{})
 for(const [month,seed] of Object.entries(bundled.radar?.archive||{})){
  const history=radar.archive[month]||=[]
  const urls=new Set(history.map(r=>r.url))
  for(const x of seed)if(!urls.has(x.url))history.push(x)
 }
 feed.radar=radar
 const {collectResearch}=await import('./research.mjs')
 feed.research=await collectResearch(feed.research?.rows||[],previous.research||bundled.research)
 for(const s of feed.research.status)if(!s.good)console.log('::warning::No fresh research from '+s.id)
 feed.bili=await checkBili(bundled.bili?.stats||{},previous.bili?.stats)
 console.log('Bilibili video snapshots',feed.bili.total,'stale',feed.bili.stale)
 if(!feed.bili.listed||feed.bili.stale)console.log('::warning::Some published videos could not be refreshed')
 console.log('Discovery',radar.items.length,radar.topics.length)
 for(const s of radar.status)if(!s.good)console.log('::warning::No fresh results from '+s.channel)
 await Promise.all(Object.keys(prompts).map(async scene=>{
  feed[scene]=await sceneIndex(previous[scene],scene)
  console.log(scene,feed[scene].good,feed[scene].rows.length)
 }))
 const rows=feed.rows.map(({excerpt,...row})=>row)
 writeFileSync(output,JSON.stringify({...feed,rows},null,2)+'\n')
 console.log(feed.status.map(s=>s.id+' '+(s.good?s.count:'读取失败')).join(', '),rows.length)
}
