'use strict';
const $ = selector => document.querySelector(selector);
const get = id => $('#' + id).value;
const number = n => n.toLocaleString('en-US', {maximumFractionDigits:0});
const pct = n => n == null ? '—' : (n*100).toFixed(1)+'%';
const money = n => n >= 1e6 ? (n/1e6).toFixed(2)+'M' : number(n);
const label = d => new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'});
const unique = (rows,key) => [...new Set(rows.map(d=>d[key]))].sort();
const months = unique(observations,'month');
const modes = ['Standard Class','Second Class','First Class','Same Day'];
let detail=false, metric='rate';

function aggregate(rows) {
  const r={};
  for(const k of ['orders','late','days','exposure','gross','actual_days','scheduled_days'])
    r[k]=rows.reduce((sum,d)=>sum+d[k],0);
  r.rate=r.orders ? r.late/r.orders : null;
  r.mean=r.late ? r.days/r.late : null;
  return r;
}
function groups(rows,key) {
  return unique(rows,key).map(name=>({name,...aggregate(rows.filter(d=>d[key]===name))}));
}
function options(id,values,all) {
  const select=$('#'+id);
  select.replaceChildren();
  if(all) select.add(new Option(all,''));
  for(const v of values) select.add(new Option(all?v:label(v),v));
}
function regions() {
  const old=get('region');
  const values=unique(observations.filter(d=>!get('market')||d.market===get('market')),'region');
  options('region',values,'All regions');
  if(values.includes(old)) $('#region').value=old;
}
function reset(){
  options('from',months);
  options('to',months);
  $('#to').value=months.at(-1);
  options('market',unique(observations,'market'),'All markets');
  options('mode',modes,'All modes');
  $('#region').value='';
  regions();
  metric='rate';
  render();
}
function tip(text) {
  return `tabindex="0" data-tip="${text}" aria-label="${text}"`;
}
const describe = d => `${number(d.late)} late of ${number(d.orders)} orders · ${pct(d.rate)}
${number(d.exposure)} gross sales on late orders`;
const track = (value,color='') => `<div class="track"><i class="${color}" style="width:${100*value}%"></i></div>`;
const table = (heads,body,css='') => `<div class="scroll"><table class="${css}"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
function summary(d) {
  const values=[
    ['Eligible orders',number(d.orders),number(d.late)+' late orders'],
    ['Late-order rate',pct(d.rate),d.orders<200?'Small sample · fewer than 200':'Share of eligible orders'],
    ['Mean delay',d.mean==null?'—':d.mean.toFixed(2)+' days','Late orders only'],
    ['Gross sales on late orders',money(d.exposure),pct(d.exposure/d.gross)+' of gross sales']
  ];
  return values.map(([name,value,note])=>`<article><span>${name}</span><b>${value}</b><small>${note}</small></article>`).join('');
}

function trend(rows){
  const dates=months.filter(d=>d>=get('from')&&d<=get('to'));
  const points=dates.map(date=>aggregate(rows.filter(d=>d.month===date)));
  const width=Math.floor($('#trend').clientWidth), height=208;
  const x=i=>44+(width-78)*(dates.length===1?.5:i/(dates.length-1));
  const rates=points.filter(d=>d.orders).map(d=>d.rate);
  const low=Math.min(90,Math.max(0,Math.floor(Math.min(...rates)*20)*5-5));
  const high=Math.min(100,Math.max(low+10,Math.ceil(Math.max(...rates)*20)*5+5));
  const y=v=>12+155*(high-v)/(high-low);
  let svg='';
  for(let i=0;i<=2;i++){
    const v=low+(high-low)*i/2;
    svg+=`<text x="36" y="${y(v)+4}" text-anchor="end">${v}%</text><path d="M43 ${y(v)}H${width-30}" stroke="#dce6ed" stroke-dasharray="4 3"/>`;
  }
  const step=Math.ceil(dates.length/Math.max(2,Math.floor(width/92)));
  let hit='';
  points.forEach((d,i)=>{
    const prev=points[i-1], X=x(i), Y=y(d.rate*100);
    if(i%step===0 || (i===dates.length-1 && i%step>=step*.7))
      svg+=`<text x="${X}" y="193" text-anchor="middle">${label(dates[i])}</text>`;
    if(d.orders){
      if(prev?.orders) svg+=`<path d="M${x(i-1)} ${y(prev.rate*100)}L${X} ${Y}" stroke="#3264b4" stroke-width="2.4"/>`;
      svg+=`<circle cx="${X}" cy="${Y}" r="3.3" fill="#3264b4" stroke="white"/>`;
    }
    const w=Math.min(56,(width-78)/Math.max(1,dates.length-1));
    hit+=`<rect x="${X-w/2}" y="0" width="${w}" height="176" fill="transparent" ${tip(label(dates[i])+'\n'+(d.orders?describe(d):'No observations'))}/>`;
  });
  $('#trend').innerHTML=`<svg class="plot" aria-label="Monthly late-order rate" viewBox="0 0 ${width} ${height}">${svg+hit}</svg>`;
}
function overview(rows) {
  const services=groups(rows,'mode').sort((a,b)=>b[metric]-a[metric]);
  const markets=groups(rows,'market').sort((a,b)=>b.exposure-a.exposure);
  const max=metric==='rate'?1:services[0].late||1;
  const bars=services.map(d=>`<div class="bar" ${tip(d.name+'\n'+describe(d)+'\nActual '+(d.actual_days/d.orders).toFixed(2)+' days · Scheduled '+(d.scheduled_days/d.orders)+' days')}>
    ${d.name}${track(d[metric]/max)}<b>${metric==='rate'?pct(d.rate):number(d.late)}</b></div>`).join('');
  const n=unique(rows,'month').length, total=months.filter(d=>d>=get('from')&&d<=get('to')).length;
  $('#page').innerHTML=`<div class="pair">
    <section><h2>Late rate by order month</h2><p>${n} of ${total} months with orders · Market coverage varies over time</p><div id="trend"></div></section>
    <section><div class="row"><h2>Late orders by service</h2><div class="switch">${['rate','late'].map(k=>`<button data-metric="${k}" aria-pressed="${metric===k}">${k==='rate'?'Rate':'Count'}</button>`).join('')}</div></div>
    <p>${metric==='rate'?'Share of orders late within each service':'Number of late orders within each service'}</p><div class="bars">${bars}</div>
    <div class="note">${services.some(d=>d.name==='First Class')?'First Class always records 2 days against 1 scheduled. Verify the service rule.':'Compare actual days with each service’s own schedule.'}</div></section></div>
    <section><h2>Sales exposure by market</h2><p>Gross sales associated with late orders · Financial loss is unknown</p>
    ${table(['Market','Eligible','Late','Late rate','Gross sales','Gross sales on late orders'],markets.map(d=>`<tr ${tip(d.name+'\n'+describe(d))}><td>${d.name}</td><td>${number(d.orders)}</td><td>${number(d.late)}</td><td>${pct(d.rate)}</td><td>${number(d.gross)}</td><td>${track(d.exposure/(markets[0].exposure||1),'teal')}<b class="num">${money(d.exposure)}</b></td></tr>`))}</section>`;
  trend(rows);
}
function investigation(rows) {
  const services=groups(rows,'mode');
  const regions=groups(rows,'region').sort((a,b)=>b.late-a.late);
  const segments=[];
  const heat=regions.map(r=>{
    const cells=services.map(m=>{
      const d=aggregate(rows.filter(x=>x.region===r.name&&x.mode===m.name));
      if(!d.orders) return '<td>—</td>';
      if(d.orders>=200) segments.push({...d,region:r.name,mode:m.name,gap:100*(d.rate-m.rate)});
      const i=Math.min(4,Math.floor(d.rate*5));
      const bg=['#eef5fb','#d4e6f7','#a8ccea','#407bb2','#174b82'][i];
      return `<td style="background:${bg};color:${i>=3?'white':'#132e46'}" ${tip(r.name+' · '+m.name+'\n'+describe(d))}>${pct(d.rate)}${d.orders<200?'*':''}</td>`;
    });
    return `<tr><td>${r.name}</td>${cells.join('')}</tr>`;
  });
  segments.sort((a,b)=>b.exposure-a.exposure||b.late-a.late||a.region.localeCompare(b.region)||a.mode.localeCompare(b.mode));
  const priority=segments.slice(0,5).map(d=>`<tr ${tip(d.region+' · '+d.mode+'\n'+describe(d))}><td>${d.region}<small>${d.mode}</small></td><td>${number(d.late)}</td><td>${pct(d.rate)}</td><td>${d.gap>0?'+':''}${d.gap.toFixed(1)}</td><td><b>${money(d.exposure)}</b></td></tr>`);
  $('#page').innerHTML=`<div class="pair detail"><section><h2>Late rate by region and service</h2>
    <p>0% <span class="legend"></span> 100% &nbsp; · &nbsp; * Under 200 orders &nbsp; · &nbsp; — No orders</p>
    ${table(['Region',...services.map(d=>d.name)],heat,'heat')}</section>
    <div class="stack"><section><h2>Investigation priorities</h2><p>Top five by late gross sales · At least 200 orders per pair</p>
    ${priority.length?table(['Region / service','Late','Rate','Gap (pp)','Exposure'],priority):'<div class="note">No pairs meet the volume screen. Widen the selection.</div>'}
    <p>Gap compares each rate with the selected average for that service.</p></section>
    <section><h2>Regional workload</h2><p>Late orders and late rate · Top ten by late count</p>
    ${table(['Region','Late orders','Late rate'],regions.slice(0,10).map(d=>`<tr ${tip(d.name+'\n'+describe(d))}><td>${d.name}</td><td>${track(d.late/(regions[0].late||1),'teal')}<span class="num">${number(d.late)}</span></td><td>${track(d.rate)}<span class="num">${pct(d.rate)}</span></td></tr>`))}</section></div></div>`;
}
function render(){
  $('[role=tooltip]').hidden=true;
  for(const s of document.querySelectorAll('select'))
    s.classList.toggle('active',s.value!==({from:months[0],to:months.at(-1)}[s.id]||''));
  $('#overview').setAttribute('aria-pressed',!detail);
  $('#investigate').setAttribute('aria-pressed',detail);
  $('h1').textContent=detail?'Operational investigation':'Shipment performance';
  const rows=observations.filter(d=>d.month>=get('from')&&d.month<=get('to')&&
    ['market','region','mode'].every(k=>!get(k)||get(k)===d[k]));
  $('#summary').innerHTML=rows.length?summary(aggregate(rows)):'';
  if(!rows.length) $('#page').innerHTML='<section><h2>No orders in this selection</h2><p>Try another period or reset the filters. Markets cover different months.</p></section>';
  else if(detail) investigation(rows);
  else overview(rows);
}
$('form').onchange=e=>{
  if(e.target.id==='market') regions();
  if(get('from')>get('to')) $(e.target.id==='from'?'#to':'#from').value=e.target.value;
  render();
};
$('form').onreset=e=>{e.preventDefault();reset()};
$('#overview').onclick=()=>{detail=false;render()};
$('#investigate').onclick=()=>{detail=true;render()};
$('#page').onclick=e=>{if(e.target.dataset.metric){metric=e.target.dataset.metric;render(); $('[data-metric="'+metric+'"]').focus()}};
$('#help').onclick=()=>$('dialog').showModal();
$('#close').onclick=()=>$('dialog').close();
const tooltip=$('[role=tooltip]');
function show(e){
  const el=e.target.closest('[data-tip]');
  tooltip.hidden=!el;
  if(!el)return;
  tooltip.textContent=el.dataset.tip;
  const box=el.getBoundingClientRect();
  tooltip.style.left=Math.max(4,Math.min(innerWidth-tooltip.offsetWidth-8,(e.clientX||box.left)+12))+'px';
  tooltip.style.top=Math.max(4,Math.min(innerHeight-tooltip.offsetHeight-8,(e.clientY||box.top)+16))+'px';
}
document.addEventListener('pointermove',show);
document.addEventListener('focusin',show);
for(const ev of ['pointerleave','focusout','scroll','keydown']) document.addEventListener(ev,()=>tooltip.hidden=true,true);
window.addEventListener('resize',render);
reset();
