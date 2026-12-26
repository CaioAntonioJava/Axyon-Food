const {chromium}=require('playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
const p=await browser.newPage()
p.setDefaultTimeout(4000)
p.on('pageerror',console.error)
p.on('response',r=>{if(!r.ok())console.log(r.url(),r.status())})
const base='http://127.0.0.1:3030'
await p.goto(base)
await p.waitForSelector('article')
console.log(await p.locator('article').count())
await p.getByText('Novo pedido').click()
await p.waitForSelector('dialog form')
await p.setViewportSize({width:390,height:844})
await p.goto(base+'/sabor-da-casa')
await p.getByText('+',{exact:true}).first().click()
console.log(await p.locator('#submit').textContent(),await p.evaluate(()=>document.body.scrollWidth))
}finally{await browser.close()}
})()
