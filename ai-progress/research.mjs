import {JSDOM} from 'jsdom'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const exec=promisify(execFile)
const day=86400000
export const researchFeeds=[
 ['science','Anthropic','https://www.anthropic.com/science'],
 ['research','Anthropic','https://www.anthropic.com/research'],
 ['qup','Quanta','https://www.quantamagazine.org/updates/transformation/']
]
const math=/\b(?:math(?:s|ematics|ematical)?|theorems?|proofs?|formaliz\w*|geometry|conjectures?|hypothesis|millennium prize|prime numbers?|algebra|combinatorics|disprov\w*|navier.stokes|equations?)\b|数学|定理|反例|猜想|形式化|方程/i
const research=/\b(?:advances?|breakthrough|scientific|discover\w*|physic\w*|astronom\w*|solv\w*|telescope|astronomy|laboratory|chemistry|biology|experiments?)\b|突破|发现|科研|实验|物理|科学|求解/i
const clean=x=>String(x||'').replace(/\s+/g,' ').trim()
const id=x=>x.split(/[?#]/)[0].replace(/\/$/,'')
export function researchRows([key,org,url],body){
 const quanta=key==='qup'
 const dom=new JSDOM(body,{url})
 try{
  const entries=[]
  for(const el of dom.window.document.querySelectorAll(quanta?'article':'article,li')){
   const a=el.querySelector('h2 a[href],h3 a[href],h4 a[href],a[href]')
   const time=el.querySelector('time')
   const date=Date.parse(time?.getAttribute('datetime')||time?.textContent+' UTC')
   const href=a?.href
   const title=clean(el.querySelector('h2,h3,h4')?.textContent||a?.textContent)
   if(!href||!title||!Number.isFinite(date)||el.querySelectorAll('time').length!==1)continue
   const u=new URL(href,url)
   if(u.origin!==new URL(url).origin||u.username||u.password||(quanta?!u.pathname.startsWith('/updates/transformation/'):!/^\/(research|science|institute|news)\//.test(u.pathname)))continue
   entries.push({org,title:title.slice(0,148),url:u.origin+u.pathname,date:new Date(date).toISOString().slice(0,10),feed:key,math:quanta||math.test(title)})
  }
  if(!entries.length)throw Error('No dated research records')
  return entries
 }finally{dom.window.close()}
}
export function mergeResearch(entries,old=[],now=Date.now()){
 const pool=new Map()
 for(const x of [...old,...entries]){
  if(!Number.isFinite(Date.parse(x.date))||Date.parse(x.date)>now||now-Date.parse(x.date)>400*day)continue
  const text=x.title+' '+(x.excerpt||'')+' '+x.url.split('/').slice(-2).join(' ')
  const isMath=x.math??math.test(text)
  if(!isMath&&x.math==null&&x.category!=='AI 科学'&&!research.test(text))continue
  const prev=pool.get(id(x.url))
  pool.set(id(x.url),{org:x.org,date:x.date,url:x.url,title:x.title,feed:x.feed,math:!!(isMath||prev?.math)})
 }
 return [...pool.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title))
}
export async function collectResearch(releases,old={}){
 const status=[]
 const results=await Promise.all(researchFeeds.map(async f=>{
  let list=[]
  try{
   const body=(await exec('curl',['--compressed','--proto','=https','-fsSL','--max-time','22',f[2]],{maxBuffer:5000000})).stdout
   list=researchRows(f,body)
  }catch{}
  status.push({id:f[0],good:!!list.length,count:list.length})
  return list
 }))
 return {rows:mergeResearch([...releases,...results.flat()],old.rows),status:status.sort((a,b)=>a.id.localeCompare(b.id))}
}

