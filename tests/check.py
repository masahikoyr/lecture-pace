# SPDX-License-Identifier: Apache-2.0
"""Recalculate selected term directly from CSV. No JavaScript dependencies."""
import csv
import sys
from pathlib import Path
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

folder = Path(sys.argv[1])
term = sys.argv[2]

def read(key):
    with (folder / (key + '.csv')).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def total(rows, name):
    return sum(int(row[name]) for row in rows)

def divide(x, y, digits='0.01'):
    if y == 0:
        return '—'
    return (Decimal(x) / Decimal(y)).quantize(Decimal(digits), rounding=ROUND_HALF_UP)

m = next(r for r in read('course_master') if r['term_id'] == term)
ga = read('ga4_daily')
start = m['recruitment_start']
end = min(m['recruitment_end'], date.fromisoformat(max(r['date'] for r in ga)).isoformat())
days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
g = [r for r in ga if r['landingPage'] == m['landing_page']
     and start.replace('-', '') <= r['date'] <= end.replace('-', '')]
a, b = [[r for r in read(key) if r['term_id'] == term and start <= r['date'] <= end]
        for key in ['applications_daily', 'ads_daily']]
assert len({r['date'] for r in a}) == days == len(a)
actual = total(a, 'applications')
paid = [r for r in g if r['sessionDefaultChannelGroup'] in ['Paid Search', 'Paid Social']]
cost = total(b, 'cost_jpy')
done = total(paid, 'keyEvents_application_submit')
complete = all(len({r['date'] for r in b if r['platform'] in group}) == days
               for group in [{'Google広告'}, {'Meta広告', 'X広告'}])
print(term, start, end, '実績', actual, '達成率%', divide(100*actual, int(m['target_applications'])))
print('LP', total(g, 'sessions'), '遷移', total(g, 'keyEvents_form_start'),
      'CVR%', divide(100*total(g, 'keyEvents_form_start'), total(g, 'sessions')))
print('広告費', cost, '有料完了', done, 'CPA', divide(cost, done, '1') if complete and cost else '—')
