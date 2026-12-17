// Run from the project root with Playwright and Chrome. Only local files are opened.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
try {
  const p=await browser.newPage({viewport:{width:1400,height:970},deviceScaleFactor:1.5,offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(resolve(process.argv[2] || 'dashboard/index.html')).href);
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
      for(const bar of await p.locator('.bar').all()){
        const name=(await bar.innerText()).trim().split('\n')[0];
        const part=rs.filter(r=>r.mode===name);
        const byRate=await p.getAttribute('[data-metric=rate]','aria-pressed')==='true';
        assert.equal(await bar.locator('b').innerText(),byRate?rate(sum(part,'late'),sum(part,'orders')):fmt(sum(part,'late')));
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
  const snap=async name=>{await p.mouse.move(0,0);await p.screenshot({path:'images/'+name+'.png',fullPage:true})};
  await snap('overview');
  await p.locator('.plot rect').first().hover();
  assert(await p.locator('[role=tooltip]').isVisible());
  await click('[data-metric=late]');await check();
  await click('[data-metric=rate]');await click('#help');assert(await p.isVisible('dialog'));await click('#close');
  await click('#investigate');await check();
  assert.deepEqual((await values('.stack section:first-child tr:nth-child(1) td')).slice(1),['2,307','40.7%','+0.8','1.35M']);
  assert.deepEqual((await values('.stack section:last-child tr:nth-child(1) td')),['Western Europe','5,585','58.4%']);
  await snap('investigation');
  await select('market','Europe');await check();
  await select('region','Western Europe');await check();
  await select('mode','Second Class');await check();
  await select('from','2016-01-01');await select('to','2017-12-01');await check();
  await click('#overview');await check();
  await select('market','Africa');assert.equal(await p.inputValue('#region'),'');await check();
  await select('to','2015-01-01');await check();assert.equal(await p.inputValue('#from'),'2015-01-01');
  await select('from','2018-01-01');await check();assert.equal(await p.inputValue('#to'),'2018-01-01');
  await click('[type=reset]');await check();
  for(const k of ['market','mode','region']){
    for(const v of new Set(rows.map(d=>d[k]))){await select(k,v);await check()}
    await click('[type=reset]');
  }
  await select('to','2015-01-01');await select('mode','Same Day');await check();
  await click('#investigate');await check();assert.match(await p.innerText('#page'),/No pairs/);
  await click('[type=reset]');
  for(const width of [390,768,1050,1280]){
    await p.setViewportSize({width,height:880});
    for(const id of ['overview','investigate']){
      await click('#'+id);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390)await p.screenshot({path:'tmp/'+id+'-mobile.png',fullPage:true});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Dashboard passed. All dimension values, date boundaries, combinations, charts, reset and responsive views.');
} finally {await browser.close()}
