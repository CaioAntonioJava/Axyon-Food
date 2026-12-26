const {DatabaseSync}=require('node:sqlite')
const {randomUUID}=require('node:crypto')
const fs=require('node:fs')
const qr=require('qrcode')
const db=new DatabaseSync(process.env.DB_FILE||'food.sqlite')
db.exec(`CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE, data TEXT);
CREATE TABLE IF NOT EXISTS config(cap INTEGER, paused INTEGER);
INSERT INTO config SELECT 12,0 WHERE NOT EXISTS(SELECT 1 FROM config)`)
const menu=[
 ['Frango grelhado',2690,'Arroz, feijão, legumes e filé de frango'],
 ['Bife à parmegiana',3490,'Arroz, batata frita e molho de tomate'],
 ['Feijoada completa',3290,'Arroz, couve, farofa e laranja'],
 ['Strogonoff de frango',2890,'Arroz e batata palha'],
 ['Bowl vegetariano',2490,'Grão-de-bico, legumes e folhas'],
 ['Suco de laranja',900,'Copo de 300 ml'],
 ['Coca-Cola',700,'Lata de 350 ml'],
 ['Pudim de leite',850,'Fatia individual']]
const all=()=>db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map(r=>({id:r.id,token:r.token,...JSON.parse(r.data)}))
const config=()=>db.prepare('SELECT * FROM config').get()
const slots=()=>{const orders=all(),{cap,paused}=config()
 return Array.from({length:8},(_,i)=>{
 const time=(Math.ceil(Date.now()/900000)+2+i)*900000
 return {time,left:paused?0:Math.max(0,cap-orders.filter(o=>o.slot===time&&o.stage!==5).length)}
 })}
function check(ok,msg='Dados inválidos'){if(!ok)throw Error(msg)}
function create(b,seed){
 check(typeof b.name==='string'&&b.name.trim()&&b.name.length<=60)
 check(['Entrega','Retirada'].includes(b.mode))
 check(b.mode==='Retirada'||b.address?.trim().length>=5,'Informe o endereço completo')
 check(Array.isArray(b.items)&&b.items.length===menu.length&&b.items.every(n=>Number.isInteger(n)&&n>=0&&n<=50))
 const subtotal=b.items.reduce((s,n,i)=>s+n*menu[i][1],0)
 check(subtotal,'Escolha um item')
 check(slots().some(s=>s.time===b.slot&&s.left),'Horário indisponível. Escolha outro.')
 const data={name:b.name,mode:b.mode,address:String(b.address||''),note:String(b.note||''),items:b.items,slot:b.slot,total:subtotal+(b.mode==='Entrega'?600:0),created:Date.now(),stage:0,...seed}
 const token=randomUUID()
 db.prepare('INSERT INTO orders(token,data) VALUES(?,?)').run(token,JSON.stringify(data))
 return token
}
if(!all().length&&process.env.DEMO!=='0'){
 db.prepare("INSERT INTO orders(id) VALUES(1039)").run()
 db.exec('DELETE FROM orders')
 const time=slots()[0].time
 ;['Lucas Costa','Fernanda Alves','Rafael Souza','Camila Lima','João Pedro','Mariana Silva','Bruno Santos','Ana Beatriz'].forEach((name,i)=>{
 const items=menu.map(()=>0);items[i%5]=i%3?1:2;items[5+i%3]=items[i%5]
 create({name,items,slot:time,mode:i%2?'Entrega':'Retirada',address:'Rua das Flores, 120',note:i===7?'Sem cebola, por favor.':''},{stage:[2,2,1,1,1,0,0,0][i],created:Date.now()-(23-i*3)*60000,demo:true})
 })
}
const port=Number(process.env.PORT||3030)
require('node:http').createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),p=url.pathname
 function send(x,type='application/json'){res.setHeader('Content-Type',type);res.setHeader('Cache-Control','no-store');res.end(type==='application/json'?JSON.stringify(x):x)}
 try{
 check(['localhost','127.0.0.1'].includes(req.headers.host.split(':')[0]))
 if(req.method==='POST'){
 check(req.headers['content-type']==='application/json')
 let raw='';req.setEncoding('utf8');for await(const part of req){raw+=part;check(raw.length<10000)}
 const b=JSON.parse(raw)
 if(p==='/order')return send({token:create(b)})
 if(p==='/config'){
 check(Number.isInteger(b.cap)&&b.cap>=1&&b.cap<=100)
 db.prepare('UPDATE config SET cap=?,paused=?').run(b.cap,+!!b.paused)
 return send({})
 }
 check(p==='/stage')
 const o=all().find(o=>o.id===b.id)
 check(o&&o.stage===b.stage&&o.stage<4,'Pedido atualizado. Confira a fila.')
 o.stage=b.cancel?5:o.stage===2&&o.mode==='Retirada'?4:o.stage+1
 db.prepare('UPDATE orders SET data=? WHERE id=?').run(JSON.stringify(o),o.id)
 return send({})
 }
 if(p==='/state')return send({orders:all(),menu,slots:slots(),...config()})
 if(p==='/menu')return send({menu,slots:slots(),paused:config().paused})
 if(p==='/track')return send({order:all().find(o=>o.token===url.searchParams.get('t')),menu})
 if(p==='/qr')return send(await qr.toString('http://'+req.headers.host+'/sabor-da-casa',{type:'svg'}),'image/svg+xml')
 if(/^[/]icons[/][a-z-]+.svg$/.test(p))return send(fs.readFileSync('node_modules/lucide-static'+p),'image/svg+xml')
 if(p==='/font')return send(fs.readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),'font/woff2')
 send(fs.readFileSync('index.html'),'text/html; charset=utf-8')
 }catch(e){res.statusCode=400;send({error:e.message})}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))

