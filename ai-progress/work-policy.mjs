// Title screening is an early exclusion only. Featured status always needs review.
export function nonWork(title){
 return /公开课(?!程设计)|教程|第一课|课程|慕课|教学|入门指南|新手入门|入门到精通|训练营|新闻(?:解读|速递|汇总)|行业资讯|一周速览|访谈|专访|发布会|讲座|网课|评测盘点|\b(?:tutorials?|webinars?|interviews?|lectures?|online course|news roundup)\b/i.test(String(title||'').normalize('NFKC'))
}
export function checkWork(track,title,article){
 if(track!=='front')return ''
 if(article)return '精选作品需要可播放的成片或实操录像。文章可提交到大事记或资料库。'
 if(nonWork(title))return '课程、教程、访谈和资讯请留在资料库。精选作品需要成片或实操录像。'
 return ''
}

