# SPDX-License-Identifier: GPL-3.0-only
# Creates the sample files used by tests/test_files.py and tests/test_custom.py in tests/fixtures/.
# Needs: Pillow, reportlab, python-docx, python-pptx, plus the qpdf and ffmpeg command-line tools.
import os, subprocess, tarfile, zipfile
from PIL import Image, ImageDraw
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
import docx, pptx
from pptx.util import Inches

FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures')
os.makedirs(os.path.join(FX, 'folder', 'sub'), exist_ok=True)
os.chdir(FX)

def run(*cmd):
    subprocess.run(cmd, check=True)

# images
im = Image.new('RGB', (640, 420), (240, 240, 250)); d = ImageDraw.Draw(im)
for i in range(0, 640, 40): d.rectangle([i, 100, i + 30, 300], fill=(i % 255, 120, 200))
d.ellipse([200, 50, 440, 370], fill=(230, 90, 120)); d.text((20, 20), 'Dart test', fill=(0, 0, 0))
im.save('test.png'); im.save('test.jpg', quality=90); im.save('test.webp'); im.save('test.bmp')
a = Image.new('RGBA', (300, 300), (255, 255, 255, 0)); ImageDraw.Draw(a).rectangle([50, 50, 250, 250], fill=(20, 120, 220, 255)); a.save('alpha.png')
Image.new('RGB', (300, 200), (10, 200, 30)).save('green.png')
frames = []
for i in range(6):
    f = Image.new('RGB', (120, 80), (255, 255, 255)); ImageDraw.Draw(f).ellipse([i * 15, 20, i * 15 + 40, 60], fill=(220, 60, 90)); frames.append(f)
frames[0].save('anim.gif', save_all=True, append_images=frames[1:], duration=100, loop=0)
open('test.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#cde"/><circle cx="100" cy="60" r="40" fill="#e06"/></svg>')

# PDFs
c = canvas.Canvas('sample.pdf', pagesize=A4)
for p in range(1, 6):
    c.setFont('Helvetica', 24); c.drawString(72, 760, f'Page {p} heading'); c.setFont('Helvetica', 12)
    for k in range(20): c.drawString(72, 720 - k * 16, f'Line {k} of page {p}: The quick brown fox jumps over the lazy dog.')
    if p == 2: c.drawImage('test.jpg', 72, 200, width=300, height=200)
    c.showPage()
c.showPage(); c.save()  # last page is blank
c = canvas.Canvas('sample2.pdf', pagesize=A4)
for p in range(1, 4):
    c.setFont('Helvetica', 14); c.drawString(72, 760, f'Second document page {p}'); c.drawString(72, 730, 'The quick brown cat jumps over the lazy dog.'); c.showPage()
c.save()
run('qpdf', '--encrypt', 'secret', 'secretowner', '128', '--use-aes=y', '--', 'sample.pdf', 'locked-aes128.pdf')
run('qpdf', '--encrypt', 'secret', 'secretowner', '256', '--', 'sample.pdf', 'locked-aes256.pdf')
run('qpdf', '--allow-weak-crypto', '--encrypt', 'secret', 'secretowner', '128', '--use-aes=n', '--', 'sample.pdf', 'locked-rc4.pdf')

# Office
w = docx.Document(); w.add_heading('Report title', 0); w.add_paragraph('Hello from a Word file. ').add_run('Bold bit').bold = True
w.add_paragraph('Item one', style='List Bullet'); w.add_paragraph('Item two', style='List Bullet')
t = w.add_table(rows=2, cols=2); t.cell(0, 0).text = 'A'; t.cell(0, 1).text = 'B'; t.cell(1, 0).text = '1'; t.cell(1, 1).text = '2'
w.add_picture('test.png', width=docx.shared.Inches(2)); w.save('sample.docx')
pr = pptx.Presentation(); s = pr.slides.add_slide(pr.slide_layouts[1]); s.shapes.title.text = 'Slide one'; s.placeholders[1].text = 'Bullet text here'
s = pr.slides.add_slide(pr.slide_layouts[5]); s.shapes.title.text = 'Picture slide'; s.shapes.add_picture('test.png', Inches(1), Inches(2), width=Inches(4)); pr.save('sample.pptx')

# text, archives, subtitles
open('sample.txt', 'w').write('Hello world\nSecond line\n')
open('sample.csv', 'w').write('name,age,city\nAda,36,London\nAlan,41,Wilmslow\n')
open('sample.srt', 'w').write('1\n00:00:00,200 --> 00:00:01,500\nHello from Dart Browser Tools\n\n2\n00:00:01,600 --> 00:00:02,900\nSecond line with <i>italics</i>\nand a wrapped line\n')
with zipfile.ZipFile('sample.zip', 'w') as z:
    z.writestr('readme.txt', 'hello'); z.writestr('folder/data.json', '{"a":1}'); z.write('test.png', 'img/test.png')
for f, dst in [('sample.txt', 'folder/sample.txt'), ('test.png', 'folder/test.png'), ('test.png', 'folder/sub/copy.png'), ('sample.csv', 'folder/sub/sample.csv')]:
    open(dst, 'wb').write(open(f, 'rb').read())
with tarfile.open('sample.tar.gz', 'w:gz') as tf:
    tf.add('folder', arcname='.')

# audio and video
run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-f', 'lavfi', '-i', 'sine=frequency=660:duration=3', '-filter_complex', '[0][1]amerge=inputs=2[a]', '-map', '[a]', '-ac', '2', 'sample.wav')
run('ffmpeg', '-loglevel', 'error', '-y', '-i', 'sample.wav', '-c:a', 'libmp3lame', 'sample.mp3')
run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=15', '-f', 'lavfi', '-i', 'sine=frequency=500:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', 'sample.mp4')
run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=15', '-f', 'lavfi', '-i', 'sine=frequency=500:duration=3', '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus', '-shortest', 'sample.webm')
try:
    run('ffmpeg', '-loglevel', 'error', '-y', '-i', 'test.png', '-c:v', 'libaom-av1', '-still-picture', '1', 'test.avif')
except Exception:
    print('Skipped test.avif (ffmpeg without libaom)')
print('Fixtures written to', FX)
