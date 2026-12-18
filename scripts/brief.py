"""Produce the single-page operations brief for the validated DataCo snapshot."""
import csv
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    with (ROOT/'data/exports'/f'{name}.csv').open() as f:
        return list(csv.DictReader(f))


tot = read('03_overview')[0]
modes = read('04_modes')
scen = read('10_scenarios')[0]
assert tot['orders']=='62897' and tot['late']=='36048', 'Review editorial findings for a new source'
book = load_workbook(ROOT/'excel/shipment-impact.xlsx', data_only=True)['Scenarios']
levers = [[book.cell(r, c).value for c in range(3, 8)] for r in (35, 36, 37)]  # avoided, rate, benefit, cost, net
assert all(isinstance(v, (int, float)) for row in levers for v in row), 'Open and save the workbook in Excel first'
navy,teal,muted,light = '#132E46','#06746B','#486073','#E6EFF2'
regular,bold='Helvetica','Helvetica-Bold'
(ROOT/'reports').mkdir(exist_ok=True)
c=Canvas(str(ROOT/'reports/executive-summary.pdf'),pagesize=(612,792))
c.setTitle('Late shipments: promise vs process | Operations brief')
c.setAuthor('Armaan Shahi')
c.setCreator('Armaan Shahi | ReportLab')
c.setSubject('DataCo shipment performance, January 2015 to January 2018')


def text(x,y,value,size=10,color=navy,font=regular,right=False):
    c.setFont(font,size)
    c.setFillColor(HexColor(color))
    (c.drawRightString if right else c.drawString)(x,792-y,value)


def rect(x,y,w,h,color):
    c.setFillColor(HexColor(color))
    c.rect(x,792-y-h,w,h,stroke=0,fill=1)


def paragraph(x,y,body,width=525,size=10):
    lines=simpleSplit(body,regular,size,width)
    for i,line in enumerate(lines):
        text(x,y+i*14,line,size)
    return len(lines)


rect(42,31,528,3,teal)
text(42,53,'OPERATIONS BRIEF     /     DISTRIBUTION',9,teal,bold)
text(570,53,'ORDER MONTHS     JAN 2015 - JAN 2018',9,muted,bold,True)
text(42,89,'Late shipments are a promise problem',26,navy,bold)
paragraph(42,113,'Second Class and Standard Class ship on the same 2-6 day process. Second Class promises 2 days, so 80% of its orders are late. Resetting the First and Second Class promises to what the process delivers cuts the late rate from 57.3% to 34.3%.',size=11)
rect(42,162,528,64,'#EFF5F7')
for x,label,value in [(53,'Eligible orders',f"{int(tot['orders']):,}"),(181,'Late rate today',f"{float(tot['rate']):.1%}"),
                      (302,'After promise reset',f"{float(scen['reset_promise_rate']):.1%}"),(421,'Gross sales on late orders',f"{float(tot['exposure'])/1e6:.2f}M")]:
    text(x,183,label,9,muted,bold)
    text(x,209,value,19,teal if x==302 else navy,bold)
text(42,258,'Same process, different promises',15,navy,bold)
rect(42,270,528,22,navy)
for x,h in zip([51,282,357,460,561],['Service','Promised days','Actual days','Late rate','Late orders']):
    text(x,285,h,9,'#FFFFFF',bold,x>51)
for i,m in enumerate(modes):
    y=309+i*23
    rect(42,y+6,528,.6,'#CFDDE2')
    text(51,y,m['mode'],10,navy,bold)
    rect(137,y-7,91,6,light)
    rect(137,y-7,91*float(m['rate']),6,teal)
    for x,v in zip([282,357,460,561],[f"{float(m['scheduled']):.0f}",f"{float(m['actual']):.1f}",
                                      f"{float(m['rate']):.1%}",f"{int(m['late']):,}"]):
        text(x,y,v,right=True)
text(42,402,'Bars show late rate. Within Standard and Second Class, lateness does not vary by market, region or status beyond chance.',9,muted)
text(42,436,'Three fixes, valued per year',15,navy,bold)
actions=[
    ('01','Reset First and Second Class promises to the real process',
     f"Promise 2 days for First Class and 4 for Second Class. This avoids about {levers[0][0]:,.0f} late orders a year (late rate {levers[0][1]:.1%}) for an illustrative net benefit of {levers[0][4]:,.0f}, before any premium revenue Second Class gives up."),
    ('02','Publish a noon cutoff for Same Day',
     f"Every late Same Day order was placed at or after noon and shipped 12 hours later. A next-day promise after noon avoids about {levers[2][0]:,.0f} late orders a year for a net {levers[2][4]:,.0f}."),
    ('03','Do not fund a faster Second Class without cost data',
     f"Speeding half of Second Class orders by a day avoids only {levers[1][0]:,.0f} late orders a year. At an assumed 60,000 a year it nets {levers[1][4]:,.0f}. Cost per late order is an assumption; replace it with real service and churn data.")]
for i,(num,title,body) in enumerate(actions):
    y=464+i*72
    text(42,y,num,11,teal,bold)
    text(70,y,title,11,navy,bold)
    assert paragraph(70,y+16,body,496)<=3
rect(42,687,528,1,'#CAD9E0')
paragraph(42,704,'Scope: distinct orders after excluding 2,855 canceled shipments, including suspected fraud. Late means actual shipping days exceeded scheduled days; customer receipt is unobserved. The data look partly synthetic and costs are assumptions, so values are illustrative.',size=9)
text(42,751,'Adapted from Constante, Silva & Pereira (2019), DataCo SMART Supply Chain V5. Aggregated under CC BY 4.0.',8,muted)
text(42,765,'doi.org/10.17632/8gx2fvg2k6.5',8,teal)
c.linkURL('https://doi.org/10.17632/8gx2fvg2k6.5',(42,24,190,37))
c.linkURL('https://creativecommons.org/licenses/by/4.0/',(396,38,490,52))
text(570,765,'ARMAAN SHAHI     /     1 OF 1',8,muted,bold,True)
c.showPage()
c.save()
