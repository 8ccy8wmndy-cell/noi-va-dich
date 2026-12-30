from PIL import Image,ImageDraw,ImageFont
import numpy as np,json
F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
W,H=1280,960
def scene(bg,fg,lines):
    im=Image.new('RGB',(W,H),(90,80,70));d=ImageDraw.Draw(im);d.rounded_rectangle((420,60,860,900),20,fill=bg);b=[]
    for y,s,t in lines:
        d.text((450,y),t,font=F(s),fill=fg);b.append((list(d.textbbox((450,y),t,font=F(s))),t))
    return im,b
A,ba=scene((250,240,220),(60,30,20),[(110,44,"TODAY'S MENU"),(230,28,"Grilled salmon  $18"),(330,28,"Beef noodle soup  $12"),(430,28,"Fried rice with egg  $9"),(560,24,"Contains nuts and milk."),(600,24,"Ask staff about allergies.")])
B,bb=scene((20,70,160),(255,255,255),[(200,52,"WARNING"),(330,34,"Wet floor"),(430,34,"Do not run")])
A.save('menu.jpg',quality=92);json.dump({'a':ba,'b':bb},open('boxes.json','w'))
def yuv(im):
    a=np.asarray(im.convert('YCbCr'));y=a[...,0];return y.tobytes()+a[::2,::2,1].tobytes()+a[::2,::2,2].tobytes()
with open('cam.y4m','wb') as f:
    f.write(f'YUV4MPEG2 W{W} H{H} F5:1 Ip A1:1 C420jpeg\n'.encode())
    for im,n in ((A,30),(B,30)):
        d=yuv(im)
        for _ in range(n):f.write(b'FRAME\n'+d)
