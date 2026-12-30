#!/usr/bin/env python3
"""Tạo trang cho ứng dụng Android và iPhone từ bản web tiếng Anh (en/index.html) và thư mục android/web.
Dùng: build_web.py <gốc kho> <thư mục ra> [ios]. Dừng lại nếu một chỗ cần thay không còn đúng như cũ."""
import pathlib, shutil, sys

root, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
web = root / 'android' / 'web'
IOS = sys.argv[3:] == ['ios']
s = (root / 'en' / 'index.html').read_text('utf-8')
part = lambda n: (web / n).read_text('utf-8')
bad = []


def sub(old, new, n=1):
    global s
    if s.count(old) != n:
        bad.append(f'{s.count(old)} lần thay vì {n}: {old[:110]!r}')
    s = s.replace(old, new)


def block(start, end, new):
    """Thay cả đoạn từ start tới ngay trước end."""
    global s
    a = s.find(start)
    b = s.find(end, a + 1)
    if a < 0 or b < 0 or s.count(start) != 1:
        bad.append(f'không thấy đoạn {start[:60]!r}')
        return
    s = s[:a] + new + s[b:]


# Những chỗ chỉ đổi ở bản Android.
asub, ablock = (lambda *a: None,) * 2 if IOS else (sub, block)

# --- khung trang ---
sub("script-src 'self' 'unsafe-inline';", "script-src 'self' 'unsafe-inline' blob:;")
sub("img-src 'self' data:;", "img-src 'self' data: blob:;")
sub('</style>\n</head>', part('camera.css') + part('look.css') + (part('ios.css') if IOS else '') + '</style>\n</head>')
block('  <div class="tabs" role="tablist">', '  <div class="tools">', '')
ICON = {
    'T': '<path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M20 9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2v3l-4-3h-4"/>',
    'L': '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13.500" width="4.500" height="7" rx="2"/><rect x="17" y="13.500" width="4.500" height="7" rx="2"/>',
    'S': '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.300"/>',
    'C': '<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900z"/><path d="M19 16v4m-2-2h4"/>'}
tab = lambda k, name: f'<button role="tab" id="t{k}" aria-selected="{"true" if k == "T" else "false"}"><i><svg viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg></i>{name}</button>'
sub('</main>\n', '</main>\n<nav class="tabs" role="tablist">' + tab('T', 'Interpret') + tab('L', 'Live listen') + tab('S', 'Camera') + tab('C', 'Chat') + '</nav>\n')

# --- hoa sen ở màn hình đầu, nút đổi chiều ---
petal = lambda a, fill, k=1: f'<path fill="{fill}" transform="rotate({a}) scale({k})" d="M0 0C-19-20-17-50 0-68C17-50 19-20 0 0Z"/>'
lotus = '<svg class="lotus" viewBox="-80 -74 160 96" aria-hidden="true"><ellipse cy="9" rx="66" ry="11" fill="var(--en)" opacity=".9"/><g>' + ''.join(petal(a, 'color-mix(in srgb,var(--vi) 32%,var(--pond))', 1) for a in (-74, 74, -50, 50)) + ''.join(petal(a, 'color-mix(in srgb,var(--vi) 58%,var(--pond))', .98) for a in (-27, 27)) + petal(0, 'var(--vi)', 1) + '</g><circle cy="-3" r="6" fill="var(--gold)"/></svg>'
sub('<div class="v"><div class="forT"><strong>', '<div class="v">' + lotus + '<div class="forT"><strong>')
sub('</select><select id="sB"', '</select><button type="button" id="bSwap" aria-label="Swap the two languages"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/></svg></button><select id="sB"')
sub("langSet();\nconst T={", "langSet();\n$('bSwap').onclick=()=>{const s=$('sA');s.value=cfg.b;s.onchange()};\nconst T={")
sub('  <div class="dock">', part('camera.html') + '  <div class="dock">')
sub("const VER='1.9.3';", "const VER='1.1.0';")
sub("'use strict';\n", "'use strict';\n" + (part('shim-ios.js') if IOS else '') + part('shim.js'))
sub("loud:/iP(hone|ad|od)/.test(navigator.userAgent)", 'loud:true')
sub("addModule('cap.js').catch(e=>", "addModule('cap.js').catch(()=>fetchCap()).catch(e=>")
sub("const audio={", "const fetchCap=()=>{const u=URL.createObjectURL(new Blob([CAP],{type:'text/javascript'}));return audio.get().audioWorklet.addModule(u).finally(()=>URL.revokeObjectURL(u))};\nconst CAP=" + repr((root / 'en' / 'cap.js').read_text('utf-8')) + ";\nconst audio={")

# clear() xóa mọi canvas trên trang, kể cả ảnh vừa chụp: chừa các canvas của Camera ra.
sub("for(const c of document.querySelectorAll('canvas'))c.width=c.width", "for(const c of document.querySelectorAll('canvas'))if(!c.closest('#cam'))c.width=c.width")

# --- thẻ Camera là chế độ thứ tư, 'S' ---
sub("tQuit();lStop();cStop();mic.rest();mic.source='mic';mode=m;", "tQuit();lStop();cStop();camQuit();S.photo=null;S.qa=[];mic.rest();mic.source='mic';mode=m;")
sub("status('');paintMode()}\nfunction paintFace", "status('');paintMode();if(m==='S'&&store.get('cam')&&(apiKey||OCR))camOpen()}\nfunction paintFace")
sub("[['tT','T'],['tL','L'],['tC','C']]", "[['tT','T'],['tL','L'],['tC','C'],['tS','S']]")
sub("$('logT').hidden=$('dockT').hidden=$('pickT').hidden=mode==='C';", "$('cam').hidden=mode!=='S';document.querySelector('.dock').hidden=mode==='S';if(mode==='S')camPaint();$('logT').hidden=$('dockT').hidden=$('pickT').hidden=mode==='C'||mode==='S';")
sub("const TABS=['T','L','C'];", "const TABS=['T','L','S','C'];")
sub("ArrowLeft:2}[e.key]", "ArrowLeft:3}[e.key]")
sub("(TABS.indexOf(k)+d)%3", "(TABS.indexOf(k)+d)%4")
sub("const x=mode!=='C'?T.all.map(", "const x=mode==='S'?camText():mode!=='C'?T.all.map(")
sub("download((mode!=='C'?'translation-':'chat-')", "download((mode==='S'?'photo-':mode!=='C'?'translation-':'chat-')")
sub("$('bClear').onclick=()=>{\n", "$('bClear').onclick=()=>{\n  if(mode==='S'){if(S.photo)camLive();return}\n")
sub("if(!f||mode==='C'||e.repeat", "if(!f||mode==='C'||mode==='S'||e.repeat")
sub("function openSettings(){tQuit();", "function openSettings(){camQuit();if(mode==='S')camPaint();tQuit();")
sub("function openKey(){tQuit();", "function openKey(){camQuit();if(mode==='S')camPaint();tQuit();")
sub("$('dlg').addEventListener('close',()=>{", "for(const d of ['dlg','dKey'])$(d).addEventListener('close',()=>setTimeout(()=>{if(mode==='S'&&!document.querySelector('dialog[open]')&&(apiKey||OCR)&&!document.hidden){if(!S.photo){if(store.get('cam'))camOpen()}else if(!S.photo.blocks)camSend()}},0));\n$('dlg').addEventListener('close',()=>{")
sub("/* ---------- điều khiển chung ---------- */", part('camera.js') + part('live.js') + (part('ios.js') if IOS else '') + "\n/* ---------- điều khiển chung ---------- */")

# --- nghe tiếp khi khóa máy: dịch vụ chạy nền của Android ---
asub("if(L.run!==run||!L.on)return;\n  status('Connecting…')", "if(L.run!==run||!L.on)return;\n  if(Native&&cfg.lock!==false)Native.listen(true);\n  status('Connecting…')")
asub("if(!L.on)return;L.on=false;", "if(!L.on)return;L.on=false;if(Native)Native.listen(false);")
asub("cfg.lock=$('cLock').checked;", "cfg.lock=$('cLock').checked;if(Native&&L.on)Native.listen(cfg.lock);")
asub("'The iPhone does not let web pages listen in the background.'", "'To keep translating in the background, use Live listen.'")
asub("the iPhone cut the microphone for about", "the phone cut the microphone for about")
asub("Next time, use “Black screen” instead of locking the phone.", "If this keeps happening, set the battery use of this app to Unrestricted in Android Settings.")

sub("document.documentElement.classList.toggle('dark',on);", "document.documentElement.classList.toggle('dark',on);if(Native)Native.black(on);")
sub("getDisplayMedia||IOS)", "getDisplayMedia||IOS||Native)")

# --- lưu tệp ---
sub("async function download(name,text){\n", "async function download(name,text){\n  if(Native){Native.save(name,'\\ufeff'+text);return}\n")

# --- lời hướng dẫn cho Android ---
asub('Makes the iPhone speaker louder and clearer.', 'Makes the phone’s speaker louder and clearer.')
ablock('  <div id="addHome">', '  <p class="hint" id="ver">', '  <div id="addHome" hidden></div>\n')
asub('Copy the address and open it in Safari.', 'Copy the address and open it in Chrome.')
asub('Already using this app in Safari? Open Settings there', 'Already using the web page? Open Settings there')
asub('If the iPhone shows “Paste”, tap it. The app then', 'The app then')
asub('How to get a contacts file on iPhone</summary><p>Open the Contacts app and tap Lists at the top. Touch and hold the list you want, choose Export, keep only names, phone numbers and emails, then save to Files. After that, tap “Import contacts file” here.</p>',
    'How to get a contacts file on Android</summary><p>Open the Google Contacts app, tap Organize, then Export to file, and save the .vcf file. On other contacts apps, look for Export in the menu. After that, tap “Import contacts file” here.</p>')
asub('Open this address directly in Safari.', 'Open the app itself.')
asub("'The iPhone opened the microphone", "'The phone opened the microphone")
asub("swipe the app closed, reopen it, and send", "close the app, reopen it, and send")
asub("The iPhone has not allowed the microphone. Reload the page and choose Allow. If you are not asked, open iPhone Settings, go to Safari, then Microphone, and choose Ask or Allow.", "The phone has not allowed the microphone. Open Android Settings, Apps, Talk & Translate, Permissions, and allow Microphone.")
asub("The iPhone has not allowed the microphone. Swipe this app closed, reopen it from the Home Screen, press the button and choose Allow.", "The phone has not allowed the microphone.")
asub('Open this address in Safari, not inside Zalo, Facebook or another app.', 'Update Android System WebView in Google Play, then try again.')
asub('If the iPhone is asking, allow the microphone.', 'If the phone is asking, allow the microphone.')
asub('Swipe the app closed and reopen it. If it still fails, open this page in Safari or Chrome.', 'Close the app and reopen it.')
asub('When the iPhone asks about the microphone, choose Allow.', 'When the phone asks about the microphone, choose Allow.')
asub("(APP?', opened from the Home Screen':', opened in the browser')", "' for Android'")

# --- tin nhắn, cuộc gọi, mở ứng dụng ---
ablock('// [tên hiện, các cách gọi, liên kết mở', "const cleanLink=", 'const E=encodeURIComponent;\n' + part('apps.js'))
asub("on the user\\'s iPhone", "on the user\\'s Android phone")
asub("on the user's iPhone with", "on the user's Android phone with")
asub('call: "phone", "facetime" or "zalo". directions: "apple" or "google".', 'call: "phone" or "zalo". directions: leave out.')
asub("(text?'&body='+E(text):'')", "(text?'?body='+E(text):'')")
asub("/zalo/.test(app)?'zalo':/face/.test(app)?'facetime':", "/zalo/.test(app)?'zalo':")
asub("'zalo://'", "'ttapp:com.zing.zalo'", 1)
asub("google=/google/.test(app);", "google=true;")
asub("ap=q&&'maps://?daddr='+q+({driving:'&dirflg=d',motorbike:'&dirflg=d',walking:'&dirflg=w',transit:'&dirflg=r'}[v]||'')", "ap=q&&'geo:0,0?q='+q")
asub("google?'Use Apple Maps':'Use Google Maps'", "'Use another maps app'")
asub("n!=='App Store'&&n!=='Google')extra('Find in the App Store'", "n!=='Google Play'&&n!=='Google')extra('Find in Google Play'")
asub("const x=findApp(want),", "const own=Native&&!findApp(want)?JSON.parse(Native.find(want)||'null'):null,x=own?{name:own.name,open:'ttapp:'+own.id,web:''}:findApp(want),")
asub("'Find “'+want+'” in the App Store'", "'Find “'+want+'” in Google Play'")
asub('There is no direct link to this app yet. In the App Store, tap Open if it is already installed. You can also add a link in Settings.', 'This app was not found on your phone. You can look for it in Google Play, or add a link in Settings.')
asub('There is no direct link for this app. The button finds it in the App Store, where the user can press Open if it is installed. ', 'This app was not found on the phone. The button looks for it in Google Play. ')
asub("'The phone did not allow saving. Turn off private browsing and try again.'", "'The phone did not allow saving. Free some storage and try again.'")

# --- riêng iPhone ---
if IOS:
    # Nghe liên tục do vỏ iPhone tự làm trọn (Ear.swift), vì trang bị ngừng chạy khi khóa máy.
    sub("  try{await mic.open()}catch(e){if(L.run===run", "  if(Native){earGo(run);return}\n  try{await mic.open()}catch(e){if(L.run===run")
    sub("if(!L.on)return;L.on=false;", "if(!L.on)return;L.on=false;if(Native)Native.ear('');")
    sub("const now=performance.now();\n  if(L.u&&(now-L.at", "const now=L.clock||performance.now();\n  if(L.u&&(now-L.at")
    sub("if(!readAloud)speaker.stop()}", "if(!readAloud)speaker.stop();if(Native)Native.earRead(readAloud)}")
    sub("if(!document.hidden){lBack();return}if(L.on&&cfg.lock!==false){lHide();return}", "if(Native&&L.on&&cfg.lock!==false)return;if(!document.hidden){lBack();return}")
    sub("'The iPhone does not let web pages listen in the background.'", "'To keep translating in the background, use Live listen.'")
    sub("Do not press the lock button.", "You can also lock the phone.")
    block('  <div id="addHome">', '  <p class="hint" id="ver">', '  <div id="addHome" hidden></div>\n')
    sub("$('kIn').hidden=!IOS||", "$('kIn').hidden=!!Native||!IOS||")
    sub('Already using this app in Safari? Open Settings there', 'Already using the web page? Open Settings there')
    sub('If the iPhone shows “Paste”, tap it.', 'If the iPhone asks, tap Allow Paste.')
    sub("swipe the app closed, reopen it, and send", "close the app, reopen it, and send")
    sub("The iPhone has not allowed the microphone. Reload the page and choose Allow. If you are not asked, open iPhone Settings, go to Safari, then Microphone, and choose Ask or Allow.", "The iPhone has not allowed the microphone. Open iPhone Settings, choose Talk & Translate, and turn on Microphone.")
    sub('Open this address in Safari, not inside Zalo, Facebook or another app.', 'Update iOS, then try again.')
    sub("(APP?', opened from the Home Screen':', opened in the browser')", "' for iPhone'")
    sub('The phone has not allowed the camera. Open Android Settings, Apps, Talk & Translate, Permissions, and allow Camera.', 'The iPhone has not allowed the camera. Open iPhone Settings, choose Talk & Translate, and turn on Camera.')
    s = s.replace('Add one in Android Settings, under Text-to-speech.', 'Add one in iPhone Settings, Accessibility, Read & Speak, Voices.')

# --- tên ứng dụng ---
s = s.replace('Talk & Translate', 'Talk & Translate-AI')

# --- WebView quá cũ thì nói rõ, thay vì hỏng lặng lẽ ---
asub("paintMode();\n$('inBox')", "paintMode();\nif(!CSS.supports('color','color-mix(in srgb,red,blue)'))notice('This phone’s Android System WebView is too old. Update it in Google Play, then reopen the app.');\n$('inBox')")

left = [] if IOS else [l.strip()[:160] for l in s.splitlines() if not l.strip().startswith(('/*', '//')) and any(w in l.split(' // ')[0] for w in ('iPhone', 'App Store', 'Apple Maps', 'Home Screen'))]
if bad:
    sys.exit('Không khớp:\n' + '\n'.join(bad))
out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(s, 'utf-8')
for f in ('cap.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'):
    shutil.copyfile(root / 'en' / f, out / f)
for l in left:
    print('còn chữ iPhone:', l)
print('xong', out / 'index.html', len(s))
