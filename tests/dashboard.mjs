// Use --pages for the loopback project subpath, --webkit for another engine.
import {chromium,webkit} from 'playwright';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const args=process.argv.slice(2);
const pages=args.includes('--pages');
const capture=args.includes('--capture');
const safariEngine=args.includes('--webkit');
const folder=process.env.PAGES_DIR || 'dashboard';
const prefix='/supply-chain-performance/';
const types={'index.html':'text/html','app.js':'text/javascript','data.js':'text/javascript','style.css':'text/css'};
const server=createServer((req,res)=>{
  const name=req.url===prefix?'index.html':req.url.slice(prefix.length);
  if(!req.url.startsWith(prefix)||!Object.hasOwn(types,name))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[name]+'; charset=utf-8'});
  res.end(readFileSync(resolve(folder,name)));
});
const browser=safariEngine ? await webkit.launch() :
  await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
try {
  mkdirSync('tmp',{recursive:true});
  const file=args.find(a=>!a.startsWith('--')) || 'dashboard/index.html';
  let url=pathToFileURL(resolve(file)).href;
  if(pages){
    await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    url=`http://127.0.0.1:${server.address().port}${prefix}`;
    for(const path of ['../','private/learning.md','data/raw/orders.csv','.git/config','README.md']){
      assert.equal((await fetch(url+path)).status,404);
    }
  }
  // WebKit's offline simulation can also block file URLs. Deny HTTP explicitly.
  const p=await browser.newPage({viewport:{width:1400,height:970},deviceScaleFactor:1.5,offline:!pages&&!safariEngine});
  if(!pages)await p.route(/^https?:/,route=>route.abort());
  p.setDefaultTimeout(5000);
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>requests.push(r.url()));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await p.goto(url);
  console.log(safariEngine?'WebKit':'Chrome',pages?'Pages preview':'offline',
              'local load in ms',Math.round(await p.evaluate(()=>performance.now())));
  assert.deepEqual(errors,[]);
  if(pages) assert(requests.every(r=>r.startsWith(url)));
  else if(file.endsWith('shipment-performance.html'))assert.deepEqual(requests,[url]);
  const csv=readFileSync('data/exports/15_cube.csv','utf8').trim().split(/\r?\n/);
  const headers=csv.shift().split(',');
  const rows=csv.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[headers[i],i<4?v:+v])));
  const values=s=>p.locator(s).allTextContents();
  const select=(id,v)=>p.selectOption('#'+id,v);
  const click=s=>p.locator(s).click();
  const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:0});
  const money=n=>n>=1e6?(n/1e6).toFixed(2)+'M':fmt(n);
  const rate=(a,b)=>(100*(a/b)).toFixed(1)+'%';
  const sum=(rs,key)=>rs.reduce((n,d)=>n+d[key],0);
  // Check contrast from browser-computed colors, including every displayed heat bin.
  async function contrast(){
    const failures=await p.evaluate(()=>{
      function luminance(rgb){
        const v=rgb.match(/\d+/g).slice(0,3).map(n=>+n/255)
          .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
        return .2126*v[0]+.7152*v[1]+.0722*v[2];
      }
      return [...document.querySelectorAll('button,select,label,article *,p,small,td,th,.insights strong,footer,a,text')]
        .filter(el=>el.getClientRects().length).flatMap(el=>{
          let node=el;
          while(node.parentElement && getComputedStyle(node).backgroundColor==='rgba(0, 0, 0, 0)')node=node.parentElement;
          const bg=luminance(getComputedStyle(node).backgroundColor);
          const fg=luminance(getComputedStyle(el)[el.tagName==='text'?'fill':'color']);
          const ratio=(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
          return ratio<4.5?[[el.tagName,el.textContent.slice(0,24),ratio]]:[];
        });
    });
    assert.deepEqual(failures,[]);
  }
  async function check(){
    const [from,to,market,region,mode]=await p.locator('select').evaluateAll(ss=>ss.map(s=>s.value));
    const rs=rows.filter(r=>r.month>=from && r.month<=to && (!market||r.market===market)
      && (!region||r.region===region) && (!mode||r.mode===mode));
    const [n,l,d,e]=['orders','late','days','exposure'].map(k=>sum(rs,k));
    if(!n){assert.match(await p.innerText('#page'),/No orders/);return}
    assert.deepEqual(await values('article b'),[fmt(n),rate(l,n),l?(d/l).toFixed(2)+' days':'—',money(e)]);
    if(await p.locator('.plot').count()){
      const points=await p.locator('.plot rect').evaluateAll(els=>els.map(e=>e.dataset.tip));
      const dates=[...new Set(rows.map(r=>r.month))].filter(m=>m>=from&&m<=to);
      assert.equal(points.length,dates.length);
      for(const [i,m] of dates.entries()){
        const part=rs.filter(r=>r.month===m);
        assert(points[i].includes(part.length?rate(sum(part,'late'),sum(part,'orders')):'No observations'));
      }
      for(const tr of await p.locator('tbody tr').all()){
        const cells=await tr.locator('td').allTextContents();
        const part=rs.filter(r=>r.market===cells[0]);
        assert.deepEqual(cells.slice(1),[fmt(sum(part,'orders')),fmt(sum(part,'late')),rate(sum(part,'late'),sum(part,'orders')),fmt(sum(part,'gross')),money(sum(part,'exposure'))]);
      }
      const services=[...new Set(rs.map(r=>r.mode))].map(name=>{
        const part=rs.filter(r=>r.mode===name);
        const late=sum(part,'late'),days=sum(part,'days');
        return {name,late,days,orders:sum(part,'orders')};
      });
      const metric=await p.getAttribute('[data-metric][aria-pressed=true]','data-metric');
      const bars=await p.locator('.bar').evaluateAll(bars=>bars.map(b=>[
        b.querySelector('span').textContent,b.querySelector('b').textContent]));
      assert.equal(bars.length,services.length);
      for(const [name,value] of bars){
        const s=services.find(x=>x.name===name);
        const expected={rate:rate(s.late,s.orders),late:fmt(s.late),days:fmt(s.days),
                        mean:s.late?(s.days/s.late).toFixed(2):'—'};
        assert.equal(value,expected[metric]);
      }
      const insight=await p.innerText('.insights');
      if(!l)assert.match(insight,/No late orders/);
      else if(services.length===1){
        assert(insight.includes(services[0].name)&&insight.includes(fmt(l))&&insight.includes(fmt(d)));
      }else{
        const leaders=['late','days'].map(k=>{
          const max=Math.max(...services.map(s=>s[k]));
          const names=services.filter(s=>s[k]===max).map(s=>s.name).sort();
          return names.join(' & ')+' ('+fmt(max)+(names.length>1?' each':'')+')';
        });
        assert.deepEqual(await values('.insights strong'),leaders);
      }
    }else{
      const modes=await values('.heat th');
      for(const tr of await p.locator('.heat tbody tr').all()){
        const cells=await tr.locator('td').allTextContents();
        for(let i=1;i<cells.length;i++){
          const part=rs.filter(r=>r.region===cells[0]&&r.mode===modes[i]);
          const orders=sum(part,'orders');
          assert.equal(cells[i],orders?rate(sum(part,'late'),orders)+(orders<200?'*':''):'—');
        }
      }
    }
  }
  await check();
  await contrast();
  const snap=async name=>{
    if(!capture)return;
    await p.mouse.move(0,0);
    await p.screenshot({path:'images/'+name+'.png',fullPage:true});
  };
  await snap('overview');
  await p.locator('.plot rect').first().hover();
  assert(await p.locator('[role=tooltip]').isVisible());
  await p.locator('.plot rect').first().focus();
  await p.keyboard.press('ArrowRight');
  assert.match(await p.innerText('[role=tooltip]'),/Feb 2015/);
  await p.keyboard.press('End');
  assert.match(await p.innerText('[role=tooltip]'),/Jan 2018/);
  await p.keyboard.press('Escape');
  assert(!await p.isVisible('[role=tooltip]'));
  for(const metric of ['late','days','mean']){
    await p.locator('[data-metric='+metric+']').press('Enter');
    await check();
  }
  await click('#help'); await p.keyboard.press('Escape');assert(!await p.isVisible('dialog'));
  await click('[data-metric=rate]');await click('#help');assert(await p.isVisible('dialog'));await click('#close');
  await click('#investigate');await check();
  await contrast();
  assert.deepEqual((await values('.stack section:first-child tr:nth-child(1) td')).slice(1),['2,307','40.7%','+0.8','1.35M']);
  assert.deepEqual((await values('.stack section:last-child tr:nth-child(1) td')),['Western Europe','5,585','58.4%']);
  const priority=readFileSync('data/exports/11_priority.csv','utf8').trim().split(/\r?\n/).slice(1,6);
  for(const [i,line] of priority.entries()){
    const [,region,mode,,late,share,sales,,gap]=line.split(',');
    const cells=await p.locator('.stack section:first-child tbody tr').nth(i).locator('td').allTextContents();
    assert.deepEqual(cells,[region+mode,fmt(+late),rate(+share,1),(+gap>0?'+':'')+(+gap).toFixed(1),money(+sales)]);
  }
  await snap('investigation');
  await p.locator('.heat td[data-tip]').first().focus();
  await p.keyboard.press('ArrowDown');
  assert.match(await p.innerText('[role=tooltip]'),/Central America/);
  await select('market','Europe');await check();
  await select('region','Western Europe');await check();
  await select('mode','Second Class');await check();
  await select('from','2016-01-01');await select('to','2017-12-01');await check();
  await click('#overview');await check();
  for(const metric of ['days','mean','late']){await click('[data-metric='+metric+']');await check()}
  await select('market','Africa');assert.equal(await p.inputValue('#region'),'');await check();
  await select('to','2015-01-01');await check();assert.equal(await p.inputValue('#from'),'2015-01-01');
  await select('from','2018-01-01');await check();assert.equal(await p.inputValue('#to'),'2018-01-01');
  await click('[type=reset]');await check();
  for(const k of ['market','mode','region']){
    for(const v of new Set(rows.map(d=>d[k]))){await select(k,v);await check()}
    await click('[type=reset]');
  }
  await select('from','2015-05-01');await select('to','2015-05-01');
  await select('region','Northern Europe');await check();
  assert.match(await p.innerText('.insights'),/each/);
  const zero=rows.find(r=>r.late===0);
  await select('from',zero.month);await select('to',zero.month);
  await select('region',zero.region);await select('mode',zero.mode);
  await click('[data-metric=mean]');await check();
  await click('[type=reset]');await check();
  assert.equal(await p.getAttribute('[data-metric=rate]','aria-pressed'),'true');
  await select('to','2015-01-01');await select('mode','Same Day');await check();
  await click('#investigate');await check();assert.match(await p.innerText('#page'),/No pairs/);
  await click('[type=reset]');
  for(const width of [320,390,768,1050,1280,1440]){
    await p.setViewportSize({width,height:880});
    for(const id of ['overview','investigate']){
      await click('#'+id);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(id==='overview')assert(await p.evaluate(()=>{
        const scroller=document.querySelector('#page>section .scroll');
        return scroller.scrollWidth<=scroller.clientWidth+1;
      }));
      if(capture){
        await p.mouse.move(0,0);
        await p.screenshot({path:'tmp/'+id+'-'+width+'.png',fullPage:true});
      }
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Dashboard passed. All dimension values, date boundaries, combinations, charts, reset and responsive views.');
} finally {if(pages)server.close();await browser.close()}
