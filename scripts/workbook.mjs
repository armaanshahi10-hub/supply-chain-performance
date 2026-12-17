// Build the Excel report from the fixed, aggregate SQL exports. Run from project root.
import {Workbook,SpreadsheetFile,FileBlob} from '@oai/artifact-tool';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

async function source(name) {
  const csv=await fs.readFile('data/exports/'+name+'.csv','utf8');
  const raw=await Workbook.fromCSV(csv,{sheetName:'Data'});
  const [keys,...rows]=raw.worksheets.getItemAt(0).getUsedRange().values;
  return rows.filter(r=>r[0]!=null).map(r=>Object.fromEntries(keys.map((k,i)=>
    [k,Number.isFinite(+r[i]) ? +r[i] : r[i]])));
}
const [tot]=await source('03_overview');
const markets=await source('05_markets'), modes=await source('04_modes'), bands=await source('10_value');
const font='Helvetica Neue', ink='#173650', teal='#08776D', green='#14734A';
const num='#,##0;(#,##0);"-"', dec='#,##0.00;(#,##0.00);0.00', pct='0.0%;(0.0%);0.0%';
const wb=Workbook.create({defaultFont:font});
const sheets=[];
function sheet(name,title,widths,last) {
  const s=wb.worksheets.add(name);
  const end='ABCDEFGHIJKLM'[widths.length];
  sheets.push([name,'A1:'+end+last]);
  s.showGridLines=false;
  const area=s.getRange('A1:'+end+last);
  area.format.font={name:font,size:10,color:ink};
  area.format.rowHeight=19;
  area.format.verticalAlignment='center';
  s.getRange('A1').format.columnWidth=2;
  widths.forEach((w,i)=>s.getCell(0,i+1).format.columnWidthPx=w);
  put(s,'B2',title);
  s.getRange('B2').format.font={name:font,bold:true,size:14,color:ink};
  s.getRange('B2').format.rowHeight=29;
  s.getRange('B2:'+end+'2').format.borders={bottom:{style:'thin',color:'#94B7C5'}};
  put(s,'B3',name);
  s.getRange('B3').format.font.color=teal;
  s.getRange('B4').format.rowHeight=8;
  return s;
}
function put(s,a,v,f) {
  const c=s.getRange(a);
  if(typeof v==='string'&&v.startsWith('=')){
    c.formulas=[[v]];
    c.format.font.color=s.name==='Summary'?ink:v.includes('!')?green:'#000000';
  }else c.values=[[v]];
  if(f){c.setNumberFormat(f);c.format.horizontalAlignment='right'}
}
function band(s,r,end,text) {
  put(s,'A'+r,'x');
  s.getRange('A'+r).format.font.color='#CCD8DF';
  put(s,'B'+r,text);
  const b=s.getRange('B'+r+':'+end+r);
  b.format.fill='#DCEBF1'; b.format.font.bold=true;
}
function header(s,r,labels){
  const h=s.getRangeByIndexes(r-1,1,1,labels.length);
  h.values=[labels];
  h.format.fill=ink;
  h.format.font={name:font,size:10,bold:true,color:'#FFFFFF'};
  h.format.horizontalAlignment='center';h.format.rowHeight=30;h.format.wrapText=true;
}
function note(s,r,text){
  put(s,'B'+r,text);
  s.getRange('B'+r).format.font.italic=true;
}
function input(s,addr,value,format,rate=false){
  put(s,addr,value,format);
  const c=s.getRange(addr);
  c.format.fill='#FFF0BE';c.format.font.color='#144AC0';
  c.dataValidation={rule:rate?{type:'decimal',operator:'between',formula1:0,formula2:1}:
    {type:'decimal',operator:'greaterThanOrEqual',formula1:0}};
}
const alert={fill:'#FFE1DF',font:{bold:true,color:'#982623'}};
const summary=sheet('Summary','Shipment performance and financial exposure',[246,155,30,135,135,135,135],23);
const sc=sheet('Scenario','How much could an initiative cost at break-even?',[248,150,32,170,160,158],23);
const ma=sheet('Markets','Sales on late orders by destination market',[162,118,110,112,146,155,158,127],17);
const sh=sheet('Shipping','Shipment timing and workload by service',[180,104,100,105,119,114,123,125,144],25);
const ex=sheet('Exposure','Gross order value and exposure after discounts',[175,138,138,107,107,107,150,148],20);
const defs=sheet('Definitions','How to interpret the measures',[210,760],19);
const checks=sheet('Checks','Reconciliation to the PostgreSQL overview',[235,161,161,150,138],18);

// Each data row has a single source group. Rebuild rates from additive amounts.
function schedule(s,heads,rows,formats,totals){
  const end='ABCDEFGHIJK'[heads.length],last=rows.length+7;
  header(s,7,heads);
  rows.forEach((row,i)=>row.forEach((v,j)=>put(s,'BCDEFGHIJK'[j]+(8+i),v,formats[j])));
  const t=s.tables.add('B7:'+end+last,true,s.name+'Data');
  t.style='TableStyleLight1';t.showFilterButton=true;
  header(s,7,heads);
  totals.forEach((v,j)=>{
    const col='BCDEFGHIJK'[j];
    put(s,col+(last+1),v==='sum'?`=SUM(${col}8:${col}${last})`:v,formats[j]);
  });
  const total=s.getRange('B'+(last+1)+':'+end+(last+1));
  total.format.fill='#DFF1EC';total.format.font.bold=true;
}
note(ma,5,'January 2015 to January 2018. Amounts use source units. Coverage counts months with eligible orders.');
schedule(ma,['Market','Eligible','Late','Late rate','Gross sales','Late gross','Late discounted','Months'],
  markets.map((d,i)=>[d.market,d.orders,d.late,`=D${i+8}/C${i+8}`,d.gross,d.exposure,d.late_discounted,d.months]),
  [null,num,num,pct,num,num,num,num],['All markets','sum','sum','=D13/C13','sum','sum','sum',null]);
note(ma,15,'Markets cover different periods. Compare staffing needs using volumes and check service mix before ranking performance.');
note(ma,16,'Table filters hide rows. Totals on every sheet always cover the full historical sample.');
note(sh,5,'Scheduled and actual days average all eligible orders. Mean delay covers late orders only.');
schedule(sh,['Service','Eligible','Late','Late rate','Scheduled days','Actual days','Delay days','Mean delay','Late gross'],
  modes.map((d,i)=>[d.mode,d.orders,d.late,`=D${i+8}/C${i+8}`,d.scheduled,d.actual,d.days,`=H${i+8}/D${i+8}`,d.exposure]),
  [null,num,num,pct,dec,dec,num,dec,num],['All services','sum','sum','=D12/C12','=SUMPRODUCT(C8:C11,F8:F11)/C12','=SUMPRODUCT(C8:C11,G8:G11)/C12','sum','=H12/D12','sum']);
note(ex,5,'Order value bands use gross sales quartiles with ties kept together. Boundaries below are rounded for display.');
schedule(ex,['Value band','Minimum','Maximum','Eligible','Late','Late rate','Gross sales','Late gross'],
  bands.map((d,i)=>[['1   Lowest','2','3','4   Highest'][i],d.low,d.high,d.orders,d.late,`=F${i+8}/E${i+8}`,d.gross,d.exposure]),
  [null,dec,dec,num,num,pct,num,num],['All bands',null,null,'sum','sum','=F12/E12','sum','sum']);
band(ex,14,'I','Sales on late orders in source units');
[['Before discounts','=Markets!G13',num],['After discounts','=Markets!H13',num],['Difference','=C15-C16',num],['Share of gross sales','=C15/Markets!F13',pct]].forEach(([k,v,f],i)=>{
  put(ex,'B'+(i+15),k);put(ex,'C'+(i+15),v,f);
});
note(ex,20,'The difference reflects pricing discounts and source rounding. The data do not establish lost sales or customer refunds.');

// A single hypothetical model plus a one-variable sensitivity, over the entire observed volume.
band(sc,5,'G','Illustrative assumptions for the full 37 months');
const assumptions=[['Relative reduction in late orders',.10,pct],['Avoidable cost per late order',12,dec],['Proposed total spend',30000,num]];
assumptions.forEach(([k,v,f],i)=>{put(sc,'B'+(6+i),k);input(sc,'C'+(6+i),v,f,i===0)});
put(sc,'E6','Enter a reduction from 0% to 100%.');
put(sc,'E7','Use the same cost units for both cost inputs.');
put(sc,'E8','Include setup and ongoing costs for the period.');
band(sc,10,'C','Historical baseline and estimated impact');
const model=[
  ['Eligible orders','=Markets!C13',num],['Late orders','=Markets!D13',num],
  ['Late orders avoided','=IF(AND(COUNT(C6)=1,C6>=0,C6<=1,COUNT(Markets!C8:D12)=10,C11>0,C12>=0,C12<=C11),ROUND(C12*C6,0),"Input needed")',num],
  ['Revised late rate','=IF(COUNT(C13)=1,(C12-C13)/C11,"Input needed")',pct],
  ['Unit cost check','=IF(AND(COUNT(C7)=1,C7>=0),"OK","Input needed")',null],
  ['Savings before spend','=IF(AND(C15="OK",COUNT(C13)=1),C13*C7,"Input needed")',dec],
  ['Break-even spend','=C16',dec],
  ['Net savings after spend','=IF(AND(COUNT(C16,C8)=2,C8>=0),C16-C8,"Input needed")',dec]
];
model.forEach(([k,v,f],i)=>{put(sc,'B'+(i+11),k);put(sc,'C'+(i+11),v,f)});
sc.getRange('C13:C18').conditionalFormats.addCustom('=C13="Input needed"',alert);
sc.getRange('C18').conditionalFormats.add('cellIs',{operator:'lessThan',formula:0,format:alert});
sc.getRange('B18:C18').format.font.bold=true;
put(sc,'E10','Sensitivity to the assumed reduction');
sc.getRange('E10:G10').format.fill='#DCEBF1';sc.getRange('E10').format.font.bold=true;
sc.getRange('E11:G11').values=[['Reduction','Avoided orders','Break-even spend']];
sc.getRange('E11:G11').format.font.bold=true;sc.getRange('E11:G11').format.horizontalAlignment='center';
[0,.05,.15,.20,.25].forEach((v,i)=>{
  const r=i+12;
  input(sc,'E'+r,v,pct,true);
  put(sc,'F'+r,`=IF(AND(COUNT(E${r})=1,E${r}>=0,E${r}<=1,COUNT(Markets!C8:D12)=10),ROUND($C$12*E${r},0),"Input needed")`,num);
  put(sc,'G'+r,`=IF(AND($C$15="OK",COUNT(F${r})=1),F${r}*$C$7,"Input needed")`,dec);
});
note(sc,20,'The model holds order volume constant and rounds avoided orders to the nearest whole order.');
note(sc,21,'A 10% relative reduction removes one in ten late orders. Costs and savings are hypothetical and undiscounted.');
note(sc,22,'Validate cost per exception against actual rework, overtime and service credits before setting a budget.');

band(summary,5,'C','Observed orders from Jan 2015 to Jan 2018');
const metrics=[
  ['Eligible orders','=Markets!C13',num],['Late orders','=Markets!D13',num],['Late-order rate','=Markets!E13',pct],
  ['Mean delay in days','=Shipping!I12',dec],['Gross sales on late orders','=Exposure!C15',num],
  ['Share of gross sales','=Exposure!C18',pct],['After discounts','=Exposure!C16',num]
];
metrics.forEach(([k,v,f],i)=>{put(summary,'B'+(6+i),k);put(summary,'C'+(6+i),v,f)});
band(summary,14,'C','Illustrative scenario over the same period');
['Avoided late orders','Revised late rate','Break-even spend','Estimated net savings'].forEach((k,i)=>{
  put(summary,'B'+(15+i),k); put(summary,'C'+(15+i),'=Scenario!C'+[13,14,17,18][i],[num,pct,dec,dec][i]);
});
summary.getRange('C15:C18').conditionalFormats.addCustom('=C15="Input needed"',alert);
band(summary,20,'H','Management decision');
put(summary,'B21','Verify the First Class schedule. Review Standard Class for volume and Second Class for total delay days.');
note(summary,22,'Sales are in unspecified source units. Exposure measures sales on late orders. The Scenario sheet uses separate assumed costs.');

function chart(target,source,col,last,title,start,end,color){
  const ch=target.charts.add('bar',{});
  const series=ch.series.add(title);
  series.categoryFormula=`'${source.name}'!$B$8:$B$${last}`;
  series.formula=`'${source.name}'!$${col}$8:$${col}$${last}`;
  series.fill=color;
  ch.hasLegend=false;ch.title=title;ch.setPosition(start,end);
  ch.apply({titleTextStyle:{fontSize:13,typeface:font},barOptions:{direction:'column'},
    xAxis:{majorGridlines:null,textStyle:{fontSize:11,typeface:font}},
    yAxis:{min:0,numberFormatCode:'#,##0',numberFormatSourceLinked:false,majorGridlines:{fill:'#EBEFF3',width:1}}});
}
chart(summary,ma,'G',12,'Gross sales on late orders by market','E5','H18',teal);
chart(sh,sh,'D',11,'Late orders by service','B14','F25','#3264B4');
chart(sh,sh,'H',11,'Total delay days by service','G14','J25',teal);

band(defs,5,'C','Measurement rules');
const dictionary=[
  ['Order','One order can have multiple lines. Sum each line once and count the order once.'],
  ['Eligibility','Exclude canceled shipments, canceled orders and suspected fraud. Open payment statuses remain.'],
  ['Late rate','Late orders divided by eligible orders. Actual shipping days must exceed scheduled days.'],
  ['Delay days','Sum of positive calendar-day overruns. Mean delay divides this sum by late orders.'],
  ['Same Day','All intervals last 12 hours. Only those crossing midnight count as one day in the source.'],
  ['Shipment','The shipment date does not establish customer receipt. First Class always takes two days in this extract.'],
  ['Gross exposure','Sum of Sales on late orders before discounts. The data do not identify currency or recognized revenue.'],
  ['Discounted exposure','Sum of Order Item Total on late orders. The line amounts approximately equal Sales less item discounts.'],
  ['Scenario','Multiply rounded avoided orders by assumed cost per exception. This gives the maximum break-even spend.'],
  ['Net savings','Subtract proposed spending from estimated avoided cost. No savings have been observed.']
];
defs.getRange('B6:C15').values=dictionary;
defs.getRange('B6:B15').format.font.bold=true;
put(defs,'B17','Data and license');
put(defs,'C17','Constante, Silva and Pereira (2019). DataCo SMART Supply Chain, V5. Filtered and aggregated in PostgreSQL.');
put(defs,'B18','=HYPERLINK("https://doi.org/10.17632/8gx2fvg2k6.5","Mendeley Data V5")');
put(defs,'C18','=HYPERLINK("https://creativecommons.org/licenses/by/4.0/","Creative Commons Attribution 4.0")');
defs.getRange('B18:C18').format.font={name:font,size:10,underline:'single',color:'#225CB4'};

header(checks,6,['Measure','SQL control','Workbook','Difference','Result']);
const controls=[['Eligible orders','orders','Markets!C13'],['Late orders','late','Markets!D13'],
 ['Shipping count','orders','Shipping!C12'],['Late by service','late','Shipping!D12'],
 ['Total delay days','days','Shipping!H12'],['Gross sales','gross','Markets!F13'],
 ['Gross on late orders','exposure','Markets!G13'],['Discounted on late orders','late_discounted','Markets!H13'],
 ['Gross by value band','gross','Exposure!H12'],['Exposure by value band','exposure','Exposure!I12'],
 ['Exposure by service','exposure','Shipping!J12']];
controls.forEach(([k,key,ref],i)=>{
  const r=i+7;
  put(checks,'B'+r,k); put(checks,'C'+r,tot[key],dec);put(checks,'D'+r,'='+ref,dec);
  put(checks,'E'+r,`=D${r}-C${r}`,dec);
  put(checks,'F'+r,`=IF(AND(COUNT(C${r}:D${r})=2,ROUND(E${r},2)=0),"OK","Review")`);
});
checks.getRange('F7:F17').format.horizontalAlignment='center';
checks.getRange('F7:F17').conditionalFormats.addCustom('=F7="Review"',alert);
note(checks,18,'Controls use the SQL overview. Differences must round to zero at two decimal places.');

wb.recalculate();
await fs.mkdir('tmp',{recursive:true});
await fs.mkdir('excel',{recursive:true});
await fs.mkdir('outputs/impact-review',{recursive:true});
const output='outputs/impact-review/shipment-impact.xlsx';
await (await SpreadsheetFile.exportXlsx(wb)).save(output);
const saved=await SpreadsheetFile.importXlsx(await FileBlob.load(output));
for (const [sheetName,range] of sheets){
  const preview=await wb.render({sheetName,range,scale:1,format:'png'});
  await fs.writeFile('tmp/'+sheetName+'.png',new Uint8Array(await preview.arrayBuffer()));
  assert.equal(saved.worksheets.getItem(sheetName).getRange('B3').values[0][0],sheetName);
}
console.log((await saved.inspect({kind:'table',range:'Summary!B6:C18',include:'values,formulas',tableMaxRows:13})).ndjson);
console.log((await saved.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME[?]|#N/A|#NUM!|#NULL!',options:{useRegex:true,maxResults:10}})).ndjson);
const scenario=saved.worksheets.getItem('Scenario'), out=saved.worksheets.getItem('Summary');
for(const [a,v,expected] of [['C6',0,-30000],['C6',1,402576],['C6',null,'Input needed'],['C6',1.1,'Input needed'],['C7',0,-30000],['C7',null,'Input needed'],['C8',null,'Input needed'],['C8',0,43260],['C6',.10,13260]]){
  const original=scenario.getRange(a).values[0][0];
  put(scenario,a,v);saved.recalculate();
  assert.equal(out.getRange('C18').values[0][0],expected,a+' set to '+v);
  put(scenario,a,original);
}
console.log('Scenario tests passed');
await fs.copyFile(output,'excel/shipment-impact.xlsx');
