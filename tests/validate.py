"""Independent checks using the source CSV, PostgreSQL, public dashboard and XLSX."""
import csv
import hashlib
import json
import sys
from decimal import Decimal as D
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from analyze import connect, EXPORTS

RAW = ROOT / 'data/raw/DataCo SMART Supply Chain/DataCoSupplyChainDataset.csv'
PREP = ROOT / 'data/prepared/dataco_order_items.csv'
FIELDS = ['Order Item Id','Order Id','order date (DateOrders)','shipping date (DateOrders)',
          'Days for shipping (real)','Days for shipment (scheduled)','Delivery Status',
          'Late_delivery_risk','Shipping Mode','Order Region','Market','Order Status',
          'Order Item Quantity','Sales','Order Item Total']


def read(name):
    with (EXPORTS / (name + '.csv')).open() as f:
        return list(csv.DictReader(f))


def close(a, b, tolerance='0.000001'):
    assert abs(D(str(a))-D(str(b))) <= D(tolerance), (a,b)


def audit():
    with RAW.open(encoding='latin1', newline='') as f:
        data = csv.reader(f, strict=True)
        header = next(data)
        assert len(header) == len(set(header)) == 53
        count = 0
        for row in data:
            assert len(row) == 53
            count += 1
        assert count == 180519
    assert hashlib.sha256(RAW.read_bytes()).hexdigest() == 'fa6d022ed437155e1a2f0378710602848703c8a7f203f7ff5d77805bf8480aa6'
    p = pd.read_csv(PREP, dtype=str)
    assert p.shape == (180519,15) and p.order_item_id.is_unique
    assert p.notna().all().all() and not p.duplicated().any()
    assert p.order_id.nunique() == 65752
    assert p.groupby('order_id')[list(p.columns[2:12])].nunique().eq(1).all().all()
    raw = pd.read_csv(RAW, encoding='latin1', dtype=str,
                      usecols=FIELDS+['Order Item Discount','Order Item Product Price'])
    assert raw.notna().all().all()
    for i,k in enumerate(FIELDS):
        x = raw[k].str.strip()
        if i in [2,3]:
            x = pd.to_datetime(x,format='%m/%d/%Y %H:%M').dt.strftime('%Y-%m-%d %H:%M:%S')
        if i>=13:
            assert x.map(D).eq(p.iloc[:,i].map(D)).all()
        else:
            assert x.eq(p.iloc[:,i]).all(), k
    p.sales = p.sales.map(D)
    p.order_item_total = p.order_item_total.map(D)
    assert sum(p.sales)==D('36784735.013379846')
    assert sum(p.order_item_total)==D('33054402.380216615')
    gross_error = (p.sales-raw['Order Item Product Price'].map(D)*p.quantity.astype(int)).abs()
    discount_error = (p.sales-raw['Order Item Discount'].map(D)-p.order_item_total).abs()
    print('Maximum gross and discount residuals',gross_error.max(),discount_error.max())
    assert gross_error.max()<D('0.00003') and discount_error.max()<D('0.011')
    start,end = pd.to_datetime(p.order_date),pd.to_datetime(p.shipping_date)
    a,s = p.shipping_days_actual.astype(int),p.shipping_days_scheduled.astype(int)
    assert (end>=start).all() and (end.dt.normalize()-start.dt.normalize()).dt.days.eq(a).all()
    diff = ((end-start).dt.total_seconds()/86400-a).abs()
    assert diff.ne(0).equals(p.shipping_mode.eq('Same Day')) and diff.ne(0).sum()==9737
    assert diff.max()==.5 and (end-start)[diff.ne(0)].eq(pd.Timedelta(hours=12)).all()
    canceled = p.delivery_status.eq('Shipping canceled')
    assert canceled.equals(p.order_status.isin(['CANCELED','SUSPECTED_FRAUD']))
    late = a.gt(s) & ~canceled
    assert late.equals(p.delivery_status.eq('Late delivery'))
    assert late.equals(p.late_delivery_risk.eq('1'))
    assert (a.lt(s)&~canceled).equals(p.delivery_status.eq('Advance shipping'))
    assert (a.eq(s)&~canceled).equals(p.delivery_status.eq('Shipping on time'))
    assert p[canceled].order_id.nunique()==2855
    assert p.groupby('order_region').market.nunique().max()==1
    p['late'],p['days'] = late.astype(int),(a-s).clip(lower=0)
    p['month']=p.order_date.str[:7]+'-01'
    p['region']=p.order_region.str.replace('  ',' ')
    p['exposure']=p.sales.where(late,D(0))
    assert sum(p[p.order_id=='4'].sales)==D('699.85000994')
    assert p.loc[p.order_id=='75902','days'].item()==1
    assert canceled[p.order_id=='75935'].item()
    print('Raw and prepared line checks passed.')
    return p[~canceled].copy()


def reconcile(p):
    # Independently use distinct IDs for counts and all lines for financial sums.
    orders=p.drop_duplicates('order_id')
    overview=read('03_overview')[0]
    n,l=len(orders),int(orders.late.sum())
    assert (n,l)==(62897,36048)
    for k,val in dict(orders=n,late=l,days=orders.days.sum(),gross=sum(p.sales),
                      exposure=sum(p.exposure),discounted=sum(p.order_item_total),
                      late_discounted=sum(p[p.late==1].order_item_total)).items():
        assert D(overview[k])==D(str(val)), k
    close(overview['rate'],l/n)
    close(overview['mean_delay'],orders[orders.late==1].days.mean())
    close(overview['median_delay'],orders[orders.late==1].days.median())
    close(overview['exposure_share'],sum(p.exposure)/sum(p.sales))
    path=ROOT/'dashboard/data.js'
    data=json.loads(path.read_text().split(' = ',1)[1].rstrip(';\n'))
    def check_groups(rows,keys):
        groups=p.groupby(keys if len(keys)>1 else keys[0])
        assert len(rows)==len(groups)
        seen=set()
        for row in rows:
            key=tuple(row[k] for k in keys)
            assert key not in seen
            seen.add(key)
            g=groups.get_group(key if len(keys)>1 else key[0])
            o=g.drop_duplicates('order_id')
            assert int(row['orders'])==len(o) and int(row['late'])==o.late.sum()
            checks={'exposure':sum(g.exposure),'gross':sum(g.sales),'rate':o.late.mean(),
                    'days':o.days.sum(),'actual_days':o.shipping_days_actual.astype(int).sum(),
                    'scheduled_days':o.shipping_days_scheduled.astype(int).sum(),
                    'late_share':o.late.sum()/l}
            for k in checks.keys() & row.keys():
                close(row[k],checks[k])
    p['mode']=p.shipping_mode
    check_groups(data,['month','market','region','mode'])
    for name,dim in [('04_modes','mode'),('05_markets','market'),('06_regions','region'),('08_months','month')]:
        check_groups(read(name),[dim])
    assert all(row['full_calendar']=='True' for row in read('08_months'))
    weights=orders.shipping_mode.value_counts(normalize=True)
    for row in read('07_mix'):
        group=orders[orders.market==row['market']]
        close(row['common_mix_rate'],(weights*group.groupby('shipping_mode').late.mean()).sum())
    for row in read('09_calendar'):
        cal=orders[orders.month<'2018-01-01']
        monthly=cal[cal.month.str[5:7].astype(int)==int(row['calendar_month'])]
        close(row['pooled_rate'],monthly.late.mean())
        rates=monthly.groupby('month').late.mean()
        assert len(rates)==3
        close(row['low'],rates.min())
        close(row['high'],rates.max())
    values=p.groupby('order_id').sales.sum().sort_values()
    cuts=[values.iloc[(n*i+3)//4-1] for i in [1,2,3]]
    flags=orders.set_index('order_id').late
    for i,row in enumerate(read('10_value')):
        band=values[(values>(cuts[i-1] if i else 0)) & (values<=(cuts[i] if i<3 else values.max()))]
        assert len(band)==int(row['orders'])
        close(row['rate'],flags.loc[band.index].mean())
        close(row['exposure'],sum(band[flags.loc[band.index]==1]))
    sensitivity=read('12_sensitivity')[0]
    elapsed=pd.to_datetime(orders.shipping_date)-pd.to_datetime(orders.order_date)
    close(sensitivity['elapsed_rate'],(elapsed.dt.total_seconds()>orders.shipping_days_scheduled.astype(int)*86400).mean())
    close(sensitivity['complete_rate'],orders[orders.order_status=='COMPLETE'].late.mean())
    for key,mode in [('without_first','First Class'),('without_same_day','Same Day')]:
        close(sensitivity[key],orders[orders.shipping_mode!=mode].late.mean())
    ranks=[]
    for (reg,mode),g in p.groupby(['region','mode']):
        ranks.append((sum(g.exposure),g[g.late==1].order_id.nunique(),reg,mode,g.order_id.nunique()))
    for cutoff in [100,200,500]:
        top=sorted([r for r in ranks if r[4]>=cutoff],key=lambda r:(-r[0],-r[1],r[2],r[3]))
        print('Screen',cutoff,len(top),'pairs. First two:',[r[2:4] for r in top[:2]])
        if cutoff==200:
            for r,d in zip(top,read('11_priority'),strict=True):
                assert r[2:4]==(d['region'],d['mode'])
                close(d['gap_pp'],100*(r[1]/r[4]-orders.loc[orders.shipping_mode==r[3],'late'].mean()))
    print('All 796 dashboard cells, segment ranks, group totals and KPIs reconcile.')
    return overview


def database():
    with connect() as db:
        # Compare all fifteen fields in both directions without changing the source.
        db.execute('CREATE TEMP TABLE expected (LIKE public.dataco_order_items)')
        with db.cursor().copy('COPY expected FROM STDIN (FORMAT CSV, HEADER TRUE)') as copy:
            with PREP.open('rb') as f:
                for chunk in iter(lambda:f.read(1024*1024),b''):
                    copy.write(chunk)
        assert not db.execute("""
            (SELECT * FROM expected EXCEPT ALL SELECT * FROM public.dataco_order_items)
            UNION ALL
            (SELECT * FROM public.dataco_order_items EXCEPT ALL SELECT * FROM expected)
            LIMIT 1""").fetchone()
    print('All prepared fields match PostgreSQL including multiplicity.')


def workbook(t):
    with ZipFile(ROOT/'excel/shipment-impact.xlsx') as book:
        def xml(path):
            return ET.fromstring(book.read(path))
        assert len(xml('xl/workbook.xml').findall('.//{*}sheet'))==7
        sheets=[]
        for i in range(1,8):
            x=xml(f'xl/worksheets/sheet{i}.xml')
            tags=[k.tag.split('}')[-1] for k in x]
            for tag in ['printOptions','pageMargins','pageSetup','drawing']:
                assert tags.count(tag)<=1
                if tag in tags and 'hyperlinks' in tags:
                    assert tags.index('hyperlinks')<tags.index(tag)
            assert len(x.findall('.//{*}pane'))<=1
            cells={c.get('r'):c for c in x.findall('.//{*}c')}
            assert all(c.get('t')!='e' for c in cells.values())
            sheets.append({k:v.findtext('{*}v') for k,v in cells.items()})
        for k,key in zip(range(6,13),['orders','late','rate','mean_delay','exposure','exposure_share','late_discounted']):
            close(sheets[0]['C'+str(k)],t[key])
        assert all(sheets[-1][f'F{i}']=='OK' for i in range(7,18))
        for i in range(1,4):
            series=xml(f'xl/drawings/charts/chart{i}.xml').findall('.//{*}ser')
            assert len(series)==1 and len(series[0].findall('.//{*}f'))==2
        s=sheets[1]
        count=(D(t['late'])*D(s['C6'])).quantize(D(1),rounding='ROUND_HALF_UP')
        for i,v in enumerate([count,(D(t['late'])-count)/D(t['orders']),
                              count*D(s['C7']),count*D(s['C7'])-D(s['C8'])],15):
            close(sheets[0][f'C{i}'],v)
        for r in range(12,17):
            avoided=(D(t['late'])*D(s[f'E{r}'])).quantize(D(1),rounding='ROUND_HALF_UP')
            close(s[f'G{r}'],avoided*D(s['C7']))
    print('Workbook headline figures, scenario, sensitivity and 11 checks passed.')


if __name__=='__main__':
    if not __debug__:
        raise RuntimeError('Run without -O so assertions are enabled.')
    database()
    workbook(reconcile(audit()))
