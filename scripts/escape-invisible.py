import sys, glob, re
pat = re.compile('[ ­̀-ͯ​-‏  ‪- ⁠-⁤⃝　️﻿]')
for f in sys.argv[1:]:
    s = open(f, encoding='utf-8').read()
    n = pat.sub(lambda m: '\\u%04X' % ord(m.group(0)), s)
    if n != s:
        open(f, 'w', encoding='utf-8').write(n); print('escaped', f, len(pat.findall(s)))
