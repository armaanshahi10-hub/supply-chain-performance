'use strict';
const $ = selector => document.querySelector(selector);
const get = id => $('#' + id).value;
const number = n => n.toLocaleString('en-US', {maximumFractionDigits:0});
const pct = n => n == null ? '—' : (n*100).toFixed(1)+'%';
const money = n => n >= 1e6 ? (n/1e6).toFixed(2)+'M' : number(n);
const label = d => new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'});
const unique = (rows,key) => [...new Set(rows.map(d=>d[key]))].sort();
const months = unique(observations,'month');
const modes = unique(observations,'mode');
const metrics = {
  rate: ['Late rate','Late orders as a share of eligible orders',pct],
  late: ['Count','Number of late orders',number],
  days: ['Delay days','Total days beyond schedule across late orders',number],
  mean: ['Avg. delay','Average days beyond schedule per late order',v=>v==null?'—':v.toFixed(2)]
};
const threshold = 200;
let detail=false, metric='rate';

function aggregate(rows) {
  const r={};
  for(const k of ['orders','late','days','exposure','gross','scheduled_days'])
    r[k]=rows.reduce((sum,d)=>sum+d[k],0);
  r.actual_days=rows.reduce((sum,d)=>sum+d.actual*d.orders,0);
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
  return `tabindex="-1" data-tip="${text}" aria-label="${text}"`;
}
const describe = d => `${number(d.late)} late of ${number(d.orders)} orders · ${pct(d.rate)}
${number(d.exposure)} gross sales on late orders (currency unspecified)`;
const track = (value,color='') => `<div class="track"><i class="${color}" style="width:${100*value}%"></i></div>`;
const table = (heads,body,css='') => `<div class="scroll"><table class="${css}"><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
function summary(d) {
  const values=[
    ['Eligible orders',number(d.orders),number(d.late)+' late orders'],
    ['Late-order rate',pct(d.rate),d.orders<threshold?'Small sample · fewer than 200':'Share of eligible orders'],
    ['Mean delay',d.mean==null?'—':d.mean.toFixed(2)+' days','Late orders only'],
    ['Gross sales on late orders',money(d.exposure),pct(d.exposure/d.gross)+' of gross · Currency unspecified']
  ];
  return values.map(([name,value,note])=>`<article><span>${name}</span><b>${value}</b><small>${note}</small></article>`).join('');
}

function trend(rows){
  const dates=months.filter(d=>d>=get('from')&&d<=get('to'));
  const points=dates.map(date=>aggregate(rows.filter(d=>d.month===date)));
  const width=Math.floor($('#trend').clientWidth), height=240;
  const x=i=>48+(width-86)*(dates.length===1 ? 0.5 : i/(dates.length-1));
  const total=aggregate(rows), p=total.rate;
  const margin=d=>1.96*Math.sqrt(p*(1-p)/d.orders);
  const rates=points.filter(d=>d.orders).flatMap(d=>[d.rate,p-margin(d),p+margin(d)]);
  const low=Math.min(90,Math.max(0,Math.floor(Math.min(...rates)*20)*5-5));
  const high=Math.min(100,Math.max(low+10,Math.ceil(Math.max(...rates)*20)*5+5));
  const y=v=>12+185*(high-v)/(high-low);
  let svg='';
  for(let i=0;i<=2;i++){
    const v=low+(high-low)*i/2;
    svg+=`<text x="43" y="${y(v)+4}" text-anchor="end">${v}%</text><path d="M48 ${y(v)}H${width-38}" stroke="#dce6ed" stroke-dasharray="4 3"/>`;
  }
  const intervals=Math.min(dates.length-1,Math.max(1,Math.floor((width-86)/85)));
  const ticks=new Set([0]);
  for(let i=1;i<=intervals;i++) ticks.add(Math.round(i*(dates.length-1)/intervals));
  let hit='', upper=[], lower=[];
  const flush=()=>{if(upper.length>1)svg+=`<path d="M${upper.join('L')}L${lower.reverse().join('L')}Z" fill="#3264b4" fill-opacity=".09"/>`;upper=[];lower=[]};
  points.forEach((d,i)=>{
    if(d.orders){upper.push(`${x(i)} ${y(100*(p+margin(d)))}`);lower.push(`${x(i)} ${y(100*(p-margin(d)))}`)}
    else flush();
  });
  flush();
  svg+=`<path d="M48 ${y(100*p)}H${width-38}" stroke="#51677a" stroke-dasharray="5 4"/>`;
  points.forEach((d,i)=>{
    const prev=points[i-1], X=x(i), Y=y(d.rate*100);
    if(ticks.has(i))
      svg+=`<text x="${X}" y="225" text-anchor="middle">${label(dates[i])}</text>`;
    if(d.orders){
      if(prev?.orders) svg+=`<path d="M${x(i-1)} ${y(prev.rate*100)}L${X} ${Y}" stroke="#3264b4" stroke-width="2.4"/>`;
      svg+=`<circle cx="${X}" cy="${Y}" r="3.3" fill="#3264b4" stroke="white"/>`;
    }
    const w=Math.min(56,(width-86)/Math.max(1,dates.length-1));
    hit+=`<rect x="${X-w/2}" y="0" width="${w}" height="206" fill="transparent" ${tip(label(dates[i])+'\n'+(d.orders?describe(d):'No observations'))}/>`;
  });
  $('#trend').innerHTML=`<svg class="plot" role="group" aria-label="Monthly late-order rate. Use arrow keys for months." viewBox="0 0 ${width} ${height}">${svg+hit}</svg>`;
}
// Determine leaders from filtered totals. Include ties and handle zero late orders.
function insights(services) {
  const total=services.reduce((n,d)=>n+d.late,0);
  if(!total) return 'No late orders in this selection. Average delay is undefined.';
  if(services.length===1) {
    const d=services[0];
    return `<strong>${d.name}</strong> recorded ${number(d.late)} late ${d.late===1?'order':'orders'} and ${number(d.days)} ${d.days===1?'day':'days'} beyond schedule.`;
  }
  function leader(key,title) {
    const max=Math.max(...services.map(d=>d[key]));
    const names=services.filter(d=>d[key]===max).map(d=>d.name).sort();
    return `<span>${title} <strong>${names.join(' &amp; ')} (${number(max)}${names.length>1?' each':''})</strong></span>`;
  }
  return leader('late','Most late orders')+leader('days','Most delay days');
}

// Orders by actual shipping days for each service, against the promised days.
function promise(rows) {
  const order=['Standard Class','Second Class','First Class','Same Day'];
  const services=groups(rows,'mode').filter(d=>d.orders).sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name));
  const days=[0,1,2,3,4,5,6];
  const body=services.map(s=>{
    const own=rows.filter(d=>d.mode===s.name);
    const promised=Math.round(s.scheduled_days/s.orders);
    const counts=days.map(k=>own.filter(d=>d.actual===k).reduce((n,d)=>n+d.orders,0));
    const bars=counts.map((c,k)=>`<i class="${k>promised?'late':''}" style="height:${c?Math.max(3,100*c/Math.max(...counts)):0}%" ${tip(`${s.name} · ${k} day${k===1?'':'s'}\n${number(c)} orders (${pct(c/s.orders)})${k>promised?' · late':''}`)}></i>`).join('');
    return `<div class="dist-row"><span>${s.name}<small>Promised ${promised} · avg ${(s.actual_days/s.orders).toFixed(1)} days</small></span>
      <div class="hist" style="--promise:${promised+1}">${bars}</div><b>${pct(s.rate)} late</b></div>`;
  }).join('');
  return `<section><h2>Promised vs actual shipping days</h2>
    <p>Orders by days to ship, each row scaled to its busiest day. Red bars shipped after the promise (dashed line). Second and Standard Class ship on the same 2–6 day spread; only the promise differs.</p>
    <div class="dist" role="group" aria-label="Orders by actual shipping days for each service">${body}
    <div class="dist-row axis"><span></span><div class="hist">${days.map(k=>`<em>${k}</em>`).join('')}</div><b></b></div></div></section>`;
}
function overview(rows) {
  const services=groups(rows,'mode').sort((a,b)=>(b[metric]??-1)-(a[metric]??-1));
  const markets=groups(rows,'market').sort((a,b)=>b.exposure-a.exposure);
  const all=aggregate(rows);
  const marketNote=markets.length<2?'':markets.every(d=>Math.abs(d.rate-all.rate)<=1.96*Math.sqrt(all.rate*(1-all.rate)/d.orders))
    ?'<div class="note">No market’s late rate differs from the overall rate by more than chance. Use these figures for volume, not ranking.</div>'
    :'<div class="note">At least one market differs from the overall rate by more than chance. Check its service mix and months covered before drawing conclusions.</div>';
  const max=metric==='rate'?1:(services[0][metric]||1);
  const [caption,definition,format]=metrics[metric];
  const bars=services.map(d=>{
    const timing=`Actual ${(d.actual_days/d.orders).toFixed(2)} days · Scheduled ${d.scheduled_days/d.orders} days`;
    const duration=`${number(d.days)} delay days · Mean ${metrics.mean[2](d.mean)}`;
    return `<div class="bar" ${tip([d.name,describe(d),timing,duration].join('\n'))}>
      <span>${d.name}</span>${track((d[metric]??0)/max)}<b>${format(d[metric])}</b></div>`;
  }).join('');
  const buttons=Object.entries(metrics).map(([k,[name,explanation]])=>
    `<button data-metric="${k}" aria-label="${name} — ${explanation}" aria-pressed="${metric===k}">${name}</button>`).join('');
  const n=unique(rows,'month').length, total=months.filter(d=>d>=get('from')&&d<=get('to')).length;
  $('#page').innerHTML=`<div class="insights" role="status">${insights(services)}</div><div class="pair">
    <section><h2>Late rate by order month</h2><p>${n} of ${total} months with orders · Shaded band: variation expected from chance around the dashed average</p><div id="trend"></div></section>
    <section><h2>Shipping service comparison</h2>
    <div class="switch" role="group" aria-label="Compare services by">${buttons}</div>
    <p aria-live="polite">${definition}${metric==='mean'&&services.some(d=>d.mean===null)?' · — No late orders':''}</p>
    <div class="bars" role="group" aria-label="${caption} by service">${bars}</div>
    ${services.some(d=>d.name==='First Class'&&d.actual_days===2*d.orders&&d.scheduled_days===d.orders)?
      '<div class="note">First Class records 2 days against 1 scheduled. Verify the service rule.</div>':''}</section></div>
    ${promise(rows)}
    <section><h2>Sales exposure by market</h2><p>Exposure is gross sales on late orders · Source currency unspecified</p><p class="mobile-note">Tap a market for order totals and gross sales.</p>
    ${table(['Market','Eligible','Late','Late rate','Gross sales','Exposure'],markets.map(d=>`<tr ${tip(d.name+'\n'+describe(d)+'\n'+number(d.gross)+' total gross sales')}><td>${d.name}</td><td>${number(d.orders)}</td><td>${number(d.late)}</td><td>${pct(d.rate)}</td><td>${number(d.gross)}</td><td>${track(d.exposure/(markets[0].exposure||1),'teal')}<b class="num">${money(d.exposure)}</b></td></tr>`))}${marketNote}</section>`;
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
      if(d.orders>=threshold) segments.push({...d,region:r.name,mode:m.name,gap:100*(d.rate-m.rate)});
      const se=Math.sqrt(m.rate*(1-m.rate)/d.orders), z=se?(d.rate-m.rate)/se:0;
      const level=z>1.96?'above':z<-1.96?'below':'within';
      const text={above:'More late than the service average beyond chance',below:'Fewer late than the service average beyond chance',within:'Within chance of the service average'}[level];
      return `<td class="${level}" ${tip(r.name+' · '+m.name+'\n'+describe(d)+'\nService average '+pct(m.rate)+'\n'+text)}>${pct(d.rate)}${d.orders<threshold?'*':''}</td>`;
    });
    return `<tr><td>${r.name}</td>${cells.join('')}</tr>`;
  });
  segments.sort((a,b)=>b.exposure-a.exposure||b.late-a.late||a.region.localeCompare(b.region)||a.mode.localeCompare(b.mode));
  const priority=segments.slice(0,5).map((d,i)=>{
    const gap=Number(d.gap.toFixed(1));
    const info=`Workload rank ${i+1} by gross sales on late orders\n${d.region} · ${d.mode}\n${describe(d)}\nService average ${pct(d.rate-d.gap/100)}`;
    return `<tr ${tip(info)}><td>${d.region}<small>${d.mode}</small></td><td>${number(d.late)}</td><td>${pct(d.rate)}</td><td>${gap>0?'+':''}${gap.toFixed(1)}</td><td><b>${money(d.exposure)}</b></td></tr>`;
  });
  $('#page').innerHTML=`<div class="pair detail"><section><h2>Late rate by region and service</h2>
    <p><span class="key above"></span> More late than the service average · <span class="key below"></span> Fewer late · <span class="key within"></span> Within chance &nbsp;·&nbsp; * Under ${threshold} orders</p>
    <p>About 1 cell in 20 is flagged by chance alone, so isolated colours are not evidence of a regional problem.</p>
    <p class="mobile-note">Scroll across for all services. Tap a rate for counts and sales.</p>
    ${table(['Region',...services.map(d=>d.name)],heat,'heat')}</section>
    <div class="stack"><section><h2>Largest late-order workloads</h2><p>Top five region and service pairs by gross sales on late orders. Their rates sit close to each service’s average, so this ranks volume, not performance.</p>
    ${priority.length?table(['Region / service','Late','Rate','Gap (pp)','Exposure'],priority):'<div class="note">No pairs qualify. Widen the date range or reset filters.</div>'}
    <div class="ranking"><p><b>Volume rule</b> &nbsp; At least ${threshold} eligible orders per pair to limit large rate swings in small samples.</p>
    <p><b>Gap (pp)</b> &nbsp; The pair’s late rate minus the same service’s rate across selected regions, in percentage points.</p></div></section>
    <section><h2>Regional workload</h2><p>Late orders and late rate · Top ten by late count</p>
    ${table(['Region','Late orders','Late rate'],regions.slice(0,10).map(d=>`<tr ${tip(d.name+'\n'+describe(d))}><td>${d.name}</td><td>${track(d.late/(regions[0].late||1),'teal')}<span class="num">${number(d.late)}</span></td><td>${track(d.rate)}<span class="num">${pct(d.rate)}</span></td></tr>`))}</section></div></div>`;
}
function matches(d){
  return d.month>=get('from') && d.month<=get('to') &&
    ['market','region','mode'].every(k=>!get(k)||get(k)===d[k]);
}
function render(){
  $('[role=tooltip]').hidden=true;
  for(const s of document.querySelectorAll('select'))
    s.classList.toggle('active',s.value!==({from:months[0],to:months.at(-1)}[s.id]||''));
  $('#overview').setAttribute('aria-pressed',!detail);
  $('#investigate').setAttribute('aria-pressed',detail);
  $('h1').textContent=detail?'Operational investigation':'Shipment performance';
  const rows=observations.filter(matches);
  $('#summary').innerHTML=rows.length?summary(aggregate(rows)):'';
  if(!rows.length) $('#page').innerHTML='<section role="status"><h2>No orders in this selection</h2><p>Try another period or reset the filters. Markets cover different months.</p></section>';
  else if(detail) investigation(rows);
  else overview(rows);
  // One tab stop per visual, with arrow-key navigation inside it.
  for(const group of document.querySelectorAll('.plot,.bars,.dist,table')){
    const first=group.querySelector('[data-tip]');
    if(first) first.setAttribute('tabindex','0');
  }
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
  const x=e.clientX ?? box.left;
  const y=e.clientY ?? box.bottom;
  tooltip.style.left=Math.max(4,Math.min(innerWidth-tooltip.offsetWidth-8,x+12))+'px';
  const above=(e.clientY ?? box.top)-tooltip.offsetHeight-10;
  tooltip.style.top=Math.max(4,y+tooltip.offsetHeight+16<innerHeight?y+10:above)+'px';
}
document.addEventListener('keydown',e=>{
  tooltip.hidden=true;
  const cell=e.target.closest('[data-tip]');
  if(!cell || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
  const items=[...cell.closest('.plot,.bars,.dist,table').querySelectorAll('[data-tip]')];
  const i=items.indexOf(cell);
  let next=items[i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)];
  if(e.key==='Home') next=items[0];
  if(e.key==='End') next=items.at(-1);
  if(cell.closest('.heat') && ['ArrowUp','ArrowDown'].includes(e.key)){
    let row=cell.parentElement;
    do {row=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling}
    while(row&&!row.cells[cell.cellIndex]?.hasAttribute('data-tip'));
    next=row?.cells[cell.cellIndex];
  }
  e.preventDefault();
  if(next){
    cell.setAttribute('tabindex','-1');
    next.setAttribute('tabindex','0');
    next.focus();
  }
});
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')show(e)});
document.addEventListener('pointerdown',show);
document.addEventListener('focusin',show);
document.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')tooltip.hidden=true});
for(const ev of ['focusout','scroll']) document.addEventListener(ev,()=>tooltip.hidden=true,true);
window.addEventListener('resize',()=>{
  if($('#trend')){
    const rows=observations.filter(matches);
    trend(rows);
    $('.plot [data-tip]').setAttribute('tabindex','0');
  }
});
reset();
