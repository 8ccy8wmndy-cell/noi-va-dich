"""Thêm thẻ Camera vào trang web. Dùng chung cho trang tiếng Việt và tiếng Anh; ứng dụng dựng từ trang tiếng Anh đã có Camera.
Lời trong camera.html, camera.js, live.js là tiếng Anh; camera.vi.txt chứa bản tiếng Việt (mỗi dòng: Anh⇒Việt)."""
import pathlib

web = pathlib.Path(__file__).parent


def add_camera(s, lang):
    vi = [l.split('⇒') for l in (web / 'camera.vi.txt').read_text('utf-8').splitlines() if l] if lang == 'vi' else []
    used, bad = set(), []

    def part(n):
        t = (web / n).read_text('utf-8')
        for a, b in vi:
            if a in t:
                used.add(a)
                t = t.replace(a, b)
        return t

    def sub(old, new):
        nonlocal s
        if s.count(old) != 1:
            bad.append(f'{s.count(old)} lần: {old[:110]!r}')
        s = s.replace(old, new)

    html, js = part('camera.html'), part('camera.js') + part('live.js')
    sub('</style>\n</head>', part('camera.css') + part('look.css') + '</style>\n</head>')
    sub("'use strict';\n", "'use strict';\n" + part('shim.js'))
    CAM = '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.300"/>'
    sub('  <button role="tab" id="tC"', '  <button role="tab" id="tS" aria-selected="false"><i><svg viewBox="0 0 24 24" aria-hidden="true">' + CAM + '</svg></i>Camera</button>\n  <button role="tab" id="tC"')
    sub('  <div class="dock">', html + '  <div class="dock">')
    # clear() xóa mọi canvas trên trang, kể cả ảnh vừa chụp: chừa các canvas của Camera ra.
    sub("for(const c of document.querySelectorAll('canvas'))c.width=c.width", "for(const c of document.querySelectorAll('canvas'))if(!c.closest('#cam'))c.width=c.width")
    sub("tQuit();lStop();cStop();mic.rest();mic.source='mic';mode=m;", "tQuit();lStop();cStop();camQuit();S.photo=null;S.qa=[];mic.rest();mic.source='mic';mode=m;")
    sub("status('');paintMode()}\nfunction paintFace", "status('');paintMode();if(m==='S'&&store.get('cam')&&(apiKey||OCR))camOpen()}\nfunction paintFace")
    sub("[['tT','T'],['tL','L'],['tC','C']]", "[['tT','T'],['tL','L'],['tC','C'],['tS','S']]")
    sub("$('logT').hidden=$('dockT').hidden=$('pickT').hidden=mode==='C';", "$('cam').hidden=mode!=='S';document.querySelector('.dock').hidden=mode==='S';if(mode==='S')camPaint();$('logT').hidden=$('dockT').hidden=$('pickT').hidden=mode==='C'||mode==='S';")
    sub("const TABS=['T','L','C'];", "const TABS=['T','L','S','C'];")
    sub("ArrowLeft:2}[e.key]", "ArrowLeft:3}[e.key]")
    sub("(TABS.indexOf(k)+d)%3", "(TABS.indexOf(k)+d)%4")
    sub("const x=mode!=='C'?T.all.map(", "const x=mode==='S'?camText():mode!=='C'?T.all.map(")
    sub("download((mode!=='C'?", "download((mode==='S'?'photo-':mode!=='C'?")
    sub("$('bClear').onclick=()=>{\n", "$('bClear').onclick=()=>{\n  if(mode==='S'){if(S.photo)camLive();return}\n")
    sub("if(!f||mode==='C'||e.repeat", "if(!f||mode==='C'||mode==='S'||e.repeat")
    sub("function openSettings(){tQuit();", "function openSettings(){camQuit();if(mode==='S')camPaint();tQuit();")
    sub("setInterval(()=>awake((L.on||C.on)&&", "setInterval(()=>awake((L.on||C.on||S.stream)&&")
    sub("function openKey(){tQuit();", "function openKey(){camQuit();if(mode==='S')camPaint();tQuit();")
    sub("$('dlg').addEventListener('close',()=>{", "for(const d of ['dlg','dKey'])$(d).addEventListener('close',()=>setTimeout(()=>{if(mode==='S'&&!document.querySelector('dialog[open]')&&(apiKey||OCR)&&!document.hidden){if(!S.photo){if(store.get('cam'))camOpen()}else if(!S.photo.blocks)camSend()}},0));\n$('dlg').addEventListener('close',()=>{")
    sub("/* ---------- điều khiển chung ---------- */", js + "\n/* ---------- điều khiển chung ---------- */")
    bad += ['không thấy: ' + a for a, b in vi if a not in used]
    if bad:
        raise SystemExit('Không khớp:\n' + '\n'.join(bad))
    return s
