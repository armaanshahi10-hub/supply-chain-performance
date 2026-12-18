"""Build excel/shipment-impact.xlsx from the SQL exports. Run from the project root.

Every figure in the workbook is an Excel formula over the Data sheet (the dashboard extract),
so changing an input on the Scenarios sheet recalculates the whole model.
"""
import csv
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

ROOT = Path(__file__).resolve().parents[1]
EXPORTS = ROOT / 'data/exports'
OUT = ROOT / 'excel/shipment-impact.xlsx'
MODES = ['Standard Class', 'Second Class', 'First Class', 'Same Day']

NAVY, TEAL, BAND, INPUT = '173650', '08776D', 'DCEBF1', 'FFF4CC'
NUM, DEC, PCT, MONEY = '#,##0', '#,##0.00', '0.0%', '#,##0'
BLUE_INPUT = Font(name='Calibri', size=11, color='0000FF', bold=True)
LINK = Font(name='Calibri', size=11, color='08703A')


def read(name):
    with (EXPORTS / f'{name}.csv').open() as f:
        return list(csv.DictReader(f))


wb = Workbook()
wb.calculation.fullCalcOnLoad = True
wb.properties.creator = 'Armaan Shahi'
wb.properties.title = 'Late shipments: promise vs process'


def sheet(title, heading, widths):
    ws = wb.create_sheet(title)
    ws.sheet_view.showGridLines = False
    for col, width in widths.items():
        ws.column_dimensions[col].width = width
    ws.column_dimensions['A'].width = 2
    ws['B2'] = heading
    ws['B2'].font = Font(size=15, bold=True, color=NAVY)
    ws['B3'] = title
    ws['B3'].font = Font(color=TEAL)
    return ws


def band(ws, cell, text, end='H'):
    row = ws[cell].row
    ws[cell] = text
    for c in ws[f'B{row}:{end}{row}'][0]:
        c.fill = PatternFill('solid', fgColor=BAND)
        c.font = Font(bold=True, color=NAVY)


def header(ws, row, labels, start='B'):
    col = ord(start)
    for i, label in enumerate(labels):
        c = ws[f'{chr(col + i)}{row}']
        c.value = label
        c.fill = PatternFill('solid', fgColor=NAVY)
        c.font = Font(bold=True, color='FFFFFF')
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws.row_dimensions[row].height = 30


def put(ws, cell, value, fmt=None, style=None):
    ws[cell] = value
    if fmt:
        ws[cell].number_format = fmt
    if style == 'input':
        ws[cell].font = BLUE_INPUT
        ws[cell].fill = PatternFill('solid', fgColor=INPUT)
    elif style == 'link':
        ws[cell].font = LINK
    elif style == 'bold':
        ws[cell].font = Font(bold=True)


def note(ws, cell, text):
    ws[cell] = text
    ws[cell].font = Font(italic=True, color='5A6B78', size=10)


# ---------------------------------------------------------------- Data
data = wb.active
data.title = 'Data'
rows = read('11_dashboard_extract')
fields = ['month', 'market', 'region', 'mode', 'actual', 'orders', 'late', 'days', 'exposure', 'gross',
          'scheduled_days']
data.append(fields)
for r in rows:
    data.append([date.fromisoformat(r['month']), r['market'], r['region'], r['mode'], int(r['actual']),
                 int(r['orders']), int(r['late']), int(r['days']), float(r['exposure']), float(r['gross']),
                 int(r['scheduled_days'])])
last = len(rows) + 1
for c in data['A'][1:]:
    c.number_format = 'mmm yyyy'
for col in 'IJ':
    for c in data[col][1:]:
        c.number_format = DEC
table = Table(displayName='Extract', ref=f'A1:K{last}')
table.tableStyleInfo = TableStyleInfo(name='TableStyleLight9', showRowStripes=True)
data.add_table(table)
data.freeze_panes = 'A2'
for col, width in zip('ABCDEFGHIJK', [11, 13, 17, 15, 8, 9, 8, 8, 13, 13, 14]):
    data.column_dimensions[col].width = width
for name, col in [('D_month', 'A'), ('D_market', 'B'), ('D_region', 'C'), ('D_mode', 'D'), ('D_actual', 'E'),
                  ('D_orders', 'F'), ('D_late', 'G'), ('D_days', 'H'), ('D_exposure', 'I'), ('D_gross', 'J'),
                  ('D_sched', 'K')]:
    wb.defined_names[name] = DefinedName(name, attr_text=f'Data!${col}$2:${col}${last}')

# ---------------------------------------------------------------- Scenarios (inputs first)
sc = sheet('Scenarios', 'What would each fix be worth per year?', {'B': 52, 'C': 16, 'D': 16, 'E': 16,
                                                                     'F': 16, 'G': 16, 'H': 16})
band(sc, 'B5', 'Inputs: change the blue cells')
inputs = [
    (7, 'Promise reset', None, None, None),
    (8, 'New First Class promise (days; today 1)', 2, '0', 'whole'),
    (9, 'New Second Class promise (days; today 2)', 4, '0', 'whole'),
    (10, 'Faster Second Class: share of orders improved', 0.5, PCT, 'share'),
    (11, 'Faster Second Class: days saved per improved order', 1, '0', 'whole'),
    (12, 'Same Day: share of after-noon orders given a next-day promise', 1, PCT, 'share'),
    (14, 'Cost of one late order (illustrative assumptions)', None, None, None),
    (15, 'Service cost per late order (contacts, credits, expediting)', 15, DEC, 'money'),
    (16, 'Share of late-order customers who stop buying', 0.02, PCT, 'share'),
    (17, 'Future orders lost per lost customer', 3, DEC, 'money'),
    (18, 'Operating margin on lost sales', 0.12, PCT, 'share'),
    (20, 'Annual cost of each fix', None, None, None),
    (21, 'Promise reset (premium revenue given up)', 0, MONEY, 'money'),
    (22, 'Faster Second Class (carrier or process cost)', 60000, MONEY, 'money'),
    (23, 'Same Day noon cutoff (system change)', 5000, MONEY, 'money'),
]
dv = {'whole': DataValidation(type='whole', operator='between', formula1='0', formula2='10'),
      'share': DataValidation(type='decimal', operator='between', formula1='0', formula2='1'),
      'money': DataValidation(type='decimal', operator='greaterThanOrEqual', formula1='0')}
for v in dv.values():
    v.error, v.showErrorMessage = 'Enter a value in the allowed range.', True
    sc.add_data_validation(v)
for row, label, value, fmt, kind in inputs:
    sc[f'B{row}'] = label
    if value is None:
        sc[f'B{row}'].font = Font(bold=True, color=TEAL)
        continue
    put(sc, f'C{row}', value, fmt, 'input')
    dv[kind].add(f'C{row}')
note(sc, 'D16', 'Illustrative. Replace with real churn data.')
note(sc, 'D18', 'Source profit field averages about 12%.')
note(sc, 'D21', 'Second Class would no longer be faster than Standard.')

band(sc, 'B25', 'Annual baseline (from the Data sheet)')
base = [
    (26, 'Months of orders', '=(YEAR(MAX(D_month))-YEAR(MIN(D_month)))*12+MONTH(MAX(D_month))-MONTH(MIN(D_month))+1', '0'),
    (27, 'Eligible orders per year', '=SUM(D_orders)/C26*12', NUM),
    (28, 'Late orders per year', '=SUM(D_late)/C26*12', NUM),
    (29, 'Average gross value of a late order', '=SUM(D_exposure)/SUM(D_late)', DEC),
    (30, 'Cost of one late order', '=C15+C16*C17*C29*C18', DEC),
    (31, 'Annual cost of late orders (illustrative)', '=C28*C30', MONEY),
]
for row, label, formula, fmt in base:
    sc[f'B{row}'] = label
    put(sc, f'C{row}', formula, fmt)
sc['C31'].font = Font(bold=True)
note(sc, 'D30', 'Service cost + customers lost × future orders × order value × margin')

band(sc, 'B33', 'Three fixes, valued per year')
header(sc, 34, ['Fix', 'Late orders avoided / year', 'New late rate', 'Annual benefit', 'Annual cost',
                'Net benefit', 'Break-even cost'])
levers = [
    (35, 'Reset First and Second Class promises', '=(Services!K20-Services!M20)/$C$26*12', '$C$21'),
    (36, 'Make Second Class faster', '=$C$10*(Services!K17-Services!N17)/$C$26*12', '$C$22'),
    (37, 'Publish a noon cutoff for Same Day', '=$C$12*Services!K19/$C$26*12', '$C$23'),
]
for row, label, avoided, cost in levers:
    sc[f'B{row}'] = label
    put(sc, f'C{row}', avoided, NUM)
    put(sc, f'D{row}', f'=(SUM(D_late)-C{row}*$C$26/12)/SUM(D_orders)', PCT)
    put(sc, f'E{row}', f'=C{row}*$C$30', MONEY)
    put(sc, f'F{row}', f'={cost}', MONEY, 'link')
    put(sc, f'G{row}', f'=E{row}-F{row}', MONEY, 'bold')
    put(sc, f'H{row}', f'=E{row}', MONEY)
sc.conditional_formatting.add('G35:G37', CellIsRule(operator='lessThan', formula=['0'],
                                                    font=Font(color='C0392B', bold=True)))
note(sc, 'B38', 'Fixes overlap (a 4-day Second Class promise leaves less to gain from speed), so do not add them.')
note(sc, 'B39', 'A promise reset changes expectations, not shipments. Weigh it against any premium charged for Second Class.')

band(sc, 'B41', 'Sensitivity: annual cost of late orders')
note(sc, 'B42', 'Rows: service cost per late order. Columns: share of late-order customers who stop buying.')
churn = [0, 0.01, 0.02, 0.05, 0.10]
costs = [5, 10, 15, 20, 25, 30]
for j, v in enumerate(churn):
    put(sc, f'{chr(67 + j)}43', v, PCT, 'bold')
for i, v in enumerate(costs):
    r = 44 + i
    put(sc, f'B{r}', v, DEC, 'bold')
    sc[f'B{r}'].alignment = Alignment(horizontal='right')
    for j in range(len(churn)):
        col = chr(67 + j)
        put(sc, f'{col}{r}', f'=$C$28*($B{r}+{col}$43*$C$17*$C$29*$C$18)', MONEY)
sc.conditional_formatting.add('C44:G49', ColorScaleRule(start_type='min', start_color='F4F8FB',
                                                        end_type='max', end_color='7FA7C7'))

# ---------------------------------------------------------------- Services
sv = sheet('Services', 'Promise vs process by shipping service', {'B': 16, **{c: 11 for c in 'CDEFGHIJKLMNOP'}})
band(sv, 'B5', 'Service performance', end='J')
header(sv, 7, ['Service', 'Promised days', 'Eligible', 'Late', 'Late rate', 'Avg actual days', 'Delay days',
               'Avg delay (late)', 'Gross on late orders'])
for i, mode in enumerate(MODES):
    r = 8 + i
    sv[f'B{r}'] = mode
    put(sv, f'C{r}', f'=SUMIFS(D_sched,D_mode,B{r})/D{r}', '0')
    put(sv, f'D{r}', f'=SUMIFS(D_orders,D_mode,B{r})', NUM)
    put(sv, f'E{r}', f'=SUMIFS(D_late,D_mode,B{r})', NUM)
    put(sv, f'F{r}', f'=E{r}/D{r}', PCT)
    put(sv, f'G{r}', f'=SUMPRODUCT((D_mode=B{r})*D_actual*D_orders)/D{r}', DEC)
    put(sv, f'H{r}', f'=SUMIFS(D_days,D_mode,B{r})', NUM)
    put(sv, f'I{r}', f'=IF(E{r}>0,H{r}/E{r},"-")', DEC)
    put(sv, f'J{r}', f'=SUMIFS(D_exposure,D_mode,B{r})', MONEY)
sv['B12'] = 'All services'
for col, fmt in [('D', NUM), ('E', NUM), ('H', NUM), ('J', MONEY)]:
    put(sv, f'{col}12', f'=SUM({col}8:{col}11)', fmt, 'bold')
put(sv, 'F12', '=E12/D12', PCT, 'bold')
put(sv, 'I12', '=H12/E12', DEC, 'bold')
note(sv, 'B13', 'Second and Standard Class take the same 4 days on average. Only the promise differs.')

band(sv, 'B14', 'Orders by actual shipping days, and late orders under each fix', end='P')
header(sv, 15, ['Service', 0, 1, 2, 3, 4, 5, 6, 'Promised', 'Late today', 'Reset promise', 'Late after reset',
                'Late if faster', 'Rate today', 'Rate after reset'])
for i, mode in enumerate(MODES):
    r = 16 + i
    sv[f'B{r}'] = mode
    for j in range(7):
        col = chr(67 + j)
        put(sv, f'{col}{r}', f'=SUMIFS(D_orders,D_mode,$B{r},D_actual,{col}$15)', NUM)
    put(sv, f'J{r}', f'=_xlfn.XLOOKUP($B{r},$B$8:$B$11,$C$8:$C$11)', '0')
    put(sv, f'K{r}', f'=SUMPRODUCT(C{r}:I{r}*(C$15:I$15>J{r}))', NUM)
    put(sv, f'L{r}', f'=_xlfn.XLOOKUP($B{r},{{"First Class";"Second Class"}},Scenarios!$C$8:$C$9,J{r})', '0',
        'link')
    put(sv, f'M{r}', f'=SUMPRODUCT(C{r}:I{r}*(C$15:I$15>L{r}))', NUM)
    put(sv, f'N{r}', f'=SUMPRODUCT(C{r}:I{r}*((C$15:I$15-Scenarios!$C$11)>J{r}))', NUM)
    put(sv, f'O{r}', f'=K{r}/SUM(C{r}:I{r})', PCT)
    put(sv, f'P{r}', f'=M{r}/SUM(C{r}:I{r})', PCT)
sv['B20'] = 'All services'
for col in 'CDEFGHIKMN':
    put(sv, f'{col}20', f'=SUM({col}16:{col}19)', NUM, 'bold')
put(sv, 'O20', '=K20/SUM(C20:I20)', PCT, 'bold')
put(sv, 'P20', '=M20/SUM(C20:I20)', PCT, 'bold')
note(sv, 'B21', 'Same Day late orders were all placed at or after noon (SQL 10_scenarios).')

chart = BarChart()
chart.type = 'col'
chart.title = 'Late rate by service: today vs promises reset'
chart.legend.position = 'b'
chart.x_axis.delete = chart.y_axis.delete = False
chart.y_axis.majorGridlines = None
chart.legend.overlay = False
chart.title.overlay = False
chart.add_data(Reference(sv, min_col=15, max_col=16, min_row=15, max_row=19), titles_from_data=True)
chart.set_categories(Reference(sv, min_col=2, min_row=16, max_row=19))
for series, colour in zip(chart.series, ['C2553F', '7FA7C7']):
    series.graphicalProperties.solidFill = colour
    series.graphicalProperties.line.solidFill = colour
chart.y_axis.numFmt = '0%'
chart.y_axis.scaling.min, chart.y_axis.scaling.max = 0, 1
chart.height, chart.width = 8, 18
sv.add_chart(chart, 'B23')

# ---------------------------------------------------------------- Markets
mk = sheet('Markets', 'Do markets differ once chance is considered?', {'B': 16, **{c: 13 for c in 'CDEFGHI'}})
header(mk, 6, ['Market', 'Eligible', 'Late', 'Late rate', '95% margin', 'Low', 'High', 'Gross on late'])
markets = [r['market'] for r in read('05_markets')]
for i, m in enumerate(markets):
    r = 7 + i
    mk[f'B{r}'] = m
    put(mk, f'C{r}', f'=SUMIFS(D_orders,D_market,B{r})', NUM)
    put(mk, f'D{r}', f'=SUMIFS(D_late,D_market,B{r})', NUM)
    put(mk, f'E{r}', f'=D{r}/C{r}', PCT)
    put(mk, f'F{r}', f'=1.96*SQRT(E{r}*(1-E{r})/C{r})', PCT)
    put(mk, f'G{r}', f'=E{r}-F{r}', PCT)
    put(mk, f'H{r}', f'=E{r}+F{r}', PCT)
    put(mk, f'I{r}', f'=SUMIFS(D_exposure,D_market,B{r})', MONEY)
end = 6 + len(markets)
mk[f'B{end + 1}'] = 'All markets'
for col, fmt in [('C', NUM), ('D', NUM), ('I', MONEY)]:
    put(mk, f'{col}{end + 1}', f'=SUM({col}7:{col}{end})', fmt, 'bold')
put(mk, f'E{end + 1}', f'=D{end + 1}/C{end + 1}', PCT, 'bold')
put(mk, f'B{end + 3}', f'=IF(MAX(G7:G{end})<MIN(H7:H{end}),"Every market range overlaps: no market differs beyond chance.","At least one market differs beyond chance.")', None, 'bold')
note(mk, f'B{end + 4}', 'A chi-square test in notebooks/02_root_cause.ipynb agrees (p > 0.6 within each service).')
note(mk, f'B{end + 5}', 'Markets cover different months (Africa 6, Europe 18), so use these for volume, not ranking.')

# ---------------------------------------------------------------- Summary
sm = wb.create_sheet('Summary', 0)
sm.sheet_view.showGridLines = False
for col, width in {'A': 2, 'B': 44, 'C': 16, 'D': 16, 'E': 16, 'F': 16}.items():
    sm.column_dimensions[col].width = width
sm['B2'] = 'Late shipments: promise vs process'
sm['B2'].font = Font(size=16, bold=True, color=NAVY)
sm['B3'] = 'DataCo orders, Jan 2015 – Jan 2018 · amounts in source units, currency unspecified'
sm['B3'].font = Font(color=TEAL)
band(sm, 'B5', 'What happened', end='F')
kpis = [(6, 'Eligible orders', '=SUM(D_orders)', NUM), (7, 'Late orders', '=SUM(D_late)', NUM),
        (8, 'Late rate', '=C7/C6', PCT), (9, 'Average delay of a late order (days)', '=SUM(D_days)/C7', DEC),
        (10, 'Gross sales on late orders', '=SUM(D_exposure)', MONEY),
        (11, 'Late orders per year', '=Scenarios!C28', NUM),
        (12, 'Annual cost of late orders (illustrative)', '=Scenarios!C31', MONEY)]
for row, label, formula, fmt in kpis:
    sm[f'B{row}'] = label
    put(sm, f'C{row}', formula, fmt, 'link' if '!' in formula else None)
band(sm, 'B14', 'Look up a service', end='F')
sm['B15'] = 'Choose a service'
put(sm, 'C15', 'Second Class', None, 'input')
svc = DataValidation(type='list', formula1='"Standard Class,Second Class,First Class,Same Day"')
sm.add_data_validation(svc)
svc.add('C15')
for row, label, col, fmt in [(16, 'Promised days', 'C', '0'), (17, 'Average actual days', 'G', DEC),
                             (18, 'Late rate', 'F', PCT)]:
    sm[f'B{row}'] = label
    put(sm, f'C{row}', f'=_xlfn.XLOOKUP($C$15,Services!$B$8:$B$11,Services!${col}$8:${col}$11)', fmt, 'link')
band(sm, 'B20', 'What each fix is worth per year (see Scenarios)', end='F')
header(sm, 21, ['Fix', 'Late orders avoided', 'New late rate', 'Net benefit'])
for i in range(3):
    r, src = 22 + i, 35 + i
    put(sm, f'B{r}', f'=Scenarios!B{src}', None, 'link')
    put(sm, f'C{r}', f'=Scenarios!C{src}', NUM, 'link')
    put(sm, f'D{r}', f'=Scenarios!D{src}', PCT, 'link')
    put(sm, f'E{r}', f'=Scenarios!G{src}', MONEY, 'link')
band(sm, 'B26', 'Findings', end='F')
findings = [
    'Second Class promises 2 days but ships on the same 2–6 day spread as Standard Class, so 80% are late.',
    'First Class promises 1 day and always takes 2. Same Day misses every order placed after noon.',
    'Market, region and month make no measurable difference once the service is known.',
    'Costs per late order are assumptions. Replace them with real service and churn data before budgeting.',
]
for i, text in enumerate(findings):
    sm[f'B{27 + i}'] = f'{i + 1}. {text}'
    sm[f'B{27 + i}'].alignment = Alignment(wrap_text=False)

# ---------------------------------------------------------------- Checks
ck = sheet('Checks', 'Reconciliation to independent SQL results', {'B': 40, 'C': 18, 'D': 18, 'E': 14, 'F': 10})
header(ck, 6, ['Measure', 'SQL result', 'Workbook', 'Difference', 'Result'])
ov = read('03_overview')[0]
scn = read('10_scenarios')[0]
checks = [('Eligible orders', ov['orders'], '=SUM(D_orders)'), ('Late orders', ov['late'], '=SUM(D_late)'),
          ('Delay days', ov['days'], '=SUM(D_days)'), ('Gross sales', ov['gross'], '=SUM(D_gross)'),
          ('Gross on late orders', ov['exposure'], '=SUM(D_exposure)'),
          ('Orders by actual days', ov['orders'], '=Services!C20+Services!D20+Services!E20+Services!F20+Services!G20+Services!H20+Services!I20'),
          ('Late orders after promise reset (2 and 4 days)', scn['reset_promise_late'], '=Services!M20'),
          ('Same Day late orders placed after noon', scn['same_day_late_after_noon'], '=Services!K19')]
for i, (label, sql, formula) in enumerate(checks):
    r = 7 + i
    ck[f'B{r}'] = label
    put(ck, f'C{r}', float(sql), DEC)
    put(ck, f'D{r}', formula, DEC)
    put(ck, f'E{r}', f'=D{r}-C{r}', DEC)
    put(ck, f'F{r}', f'=IF(ABS(E{r})<0.5,"OK","Review")', None, 'bold')
note(ck, f'B{8 + len(checks)}', 'SQL results come from 03_overview and 10_scenarios. Rows 13–14 hold only at the default promises (2 and 4).')
note(ck, f'B{9 + len(checks)}', 'Gross amounts in the Data sheet are rounded to cents, so differences under 0.5 pass.')

# ---------------------------------------------------------------- Notes
nt = sheet('Notes', 'Definitions, assumptions and source', {'B': 26, 'C': 100})
notes = [
    ('Eligible order', 'A distinct order whose shipment was not canceled (canceled and suspected-fraud orders are excluded).'),
    ('Late', 'Actual shipping days exceed the promised (scheduled) days. This is shipment timing, not customer delivery.'),
    ('Gross on late orders', 'Sales before discounts on late orders. Not a loss: late and on-time orders have similar value and margin.'),
    ('Per year', 'Totals divided by 37 order months and multiplied by 12.'),
    ('Cost of a late order', 'Service cost + share of customers lost × future orders lost × average order value × margin. All inputs are illustrative.'),
    ('Data sheet', 'The dashboard extract from sql/11_dashboard_extract.sql: one row per month, market, region, service and actual days. Use Insert > PivotTable on it for further cuts.'),
    ('Colour code', 'Blue on yellow = input. Black = formula. Green = link to another sheet.'),
    ('Source', 'Constante, Silva and Pereira (2019), DataCo SMART Supply Chain, Mendeley Data V5, CC BY 4.0. Filtered and aggregated.'),
]
for i, (k, v) in enumerate(notes):
    put(nt, f'B{6 + i}', k, None, 'bold')
    nt[f'C{6 + i}'] = v
    nt[f'C{6 + i}'].alignment = Alignment(wrap_text=True, vertical='top')
nt['B15'] = '=HYPERLINK("https://doi.org/10.17632/8gx2fvg2k6.5","Dataset (Mendeley Data V5)")'
nt['B16'] = '=HYPERLINK("https://creativecommons.org/licenses/by/4.0/","CC BY 4.0 licence")'

wb.move_sheet('Scenarios', offset=-(wb.sheetnames.index('Scenarios') - 1))
wb.move_sheet('Data', offset=len(wb.sheetnames))
wb.active = 0
OUT.parent.mkdir(exist_ok=True)
wb.save(OUT)
print(OUT.relative_to(ROOT), wb.sheetnames)
