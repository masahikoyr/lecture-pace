# SPDX-License-Identifier: Apache-2.0
from pathlib import Path
root = Path(__file__).resolve().parent
def read(name):
    return (root / 'src' / name).read_text(encoding='utf-8')
html = read('app.html').replace('/*CSS*/',read('style.css')).replace('/*JS*/','\n'.join(read(f+'.js') for f in ['core','demo','report','ui']))
(root/'Pace.html').write_text(html,encoding='utf-8')
