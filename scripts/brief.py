"""Produce the single-page operations brief for the validated DataCo snapshot."""
import csv
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    with (ROOT/'data/exports'/f'{name}.csv').open() as f:
        return list(csv.DictReader(f))


tot = read('03_overview')[0]
modes = read('04_modes')
assert tot['orders']=='62897' and tot['late']=='36048', 'Review editorial findings for a new source'
navy,teal,muted,light = '#132E46','#06746B','#486073','#E6EFF2'
regular,bold='Helvetica','Helvetica-Bold'
(ROOT/'reports').mkdir(exist_ok=True)
c=Canvas(str(ROOT/'reports/executive-summary.pdf'),pagesize=(612,792))
c.setTitle('Shipment delays and sales exposure | Operations brief')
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
text(42,89,'Shipment delays and sales exposure',26,navy,bold)
paragraph(42,113,'Verify the First Class schedule before judging service performance. For the first operational review, sample Standard Class orders in Western Europe and Central America.',size=11)
rect(42,148,528,64,'#EFF5F7')
for x,label,value in [(53,'Eligible orders',f"{int(tot['orders']):,}"),(181,'Late orders',f"{int(tot['late']):,}"),
                      (302,'Late rate',f"{float(tot['rate']):.2%}"),(421,'Gross sales on late orders',f"{float(tot['exposure'])/1e6:.2f}M")]:
    text(x,169,label,9,muted,bold)
    text(x,195,value,19,teal if x==421 else navy,bold)
paragraph(42,231,'Late orders averaged 1.62 days over schedule, with a median of one day. They accounted for 57.15% of eligible gross sales and 18.08M after discounts. Currency, recognized revenue and financial loss are unknown.')
text(42,283,'Where the workload falls',15,navy,bold)
rect(42,295,528,22,navy)
for x,h in zip([51,282,357,460,561],['Service','Late orders','Late rate','Delay days','Exposure']):
    text(x,310,h,9,'#FFFFFF',bold,x>51)
for i,m in enumerate(modes):
    y=334+i*23
    rect(42,y+6,528,.6,'#CFDDE2')
    text(51,y,m['mode'],10,navy,bold)
    rect(137,y-7,91,6,light)
    rect(137,y-7,91*int(m['late'])/max(int(row['late']) for row in modes),6,teal)
    for x,v in zip([282,357,460,561],[f"{int(m['late']):,}",f"{float(m['rate']):.1%}",
                                      f"{int(m['days']):,}",f"{float(m['exposure'])/1e6:.2f}M"]):
        text(x,y,v,right=True)
text(42,427,'Bars show late orders. Exposure is gross sales on late orders in unspecified source currency.',9,muted)
text(42,461,'What management should investigate',15,navy,bold)
actions=[
    ('01','Confirm how the system assigns First Class dates',
     'All 9,602 First Class orders show two days against one scheduled day. Check service codes, cutoff rules and original dispatch scans before attributing these exceptions to a carrier.'),
    ('02','Start with two high-volume Standard Class groups',
     'Western Europe and Central America account for 4,470 late orders and 2.68M in gross exposure. Their rates are within one percentage point of the service average. Compare release and pickup scans with on-time orders to locate bottlenecks.'),
    ('03','Review Second Class if the goal is fewer days late',
     'Second Class accumulated 24,548 delay days, more than Standard Class despite 5,192 fewer late orders. Review two-day commitments against dispatch logs and measure rework costs before funding changes.')]
for i,(num,title,body) in enumerate(actions):
    y=489+i*68
    text(42,y,num,11,teal,bold)
    text(70,y,title,11,navy,bold)
    assert paragraph(70,y+16,body,496)<=3
rect(42,687,528,1,'#CAD9E0')
paragraph(42,704,'Scope includes distinct orders after excluding 2,855 canceled shipments, including suspected fraud. Late means actual shipping days exceeded scheduled days. Customer receipt is unobserved. Only one market appears in 26 of 37 months.',size=9)
text(42,751,'Adapted from Constante, Silva & Pereira (2019), DataCo SMART Supply Chain V5. Aggregated under CC BY 4.0.',8,muted)
text(42,765,'doi.org/10.17632/8gx2fvg2k6.5',8,teal)
c.linkURL('https://doi.org/10.17632/8gx2fvg2k6.5',(42,24,190,37))
c.linkURL('https://creativecommons.org/licenses/by/4.0/',(396,38,490,52))
text(570,765,'ARMAAN SHAHI     /     1 OF 1',8,muted,bold,True)
c.showPage()
c.save()
