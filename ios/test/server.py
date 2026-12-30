# Google giả cho phần nghe liên tục: báo sẵn sàng, mỗi giây trả một đoạn chữ và một đoạn tiếng, đếm tiếng nhận được.
import asyncio, base64, json, time, websockets
async def go(ws):
    n = 0
    await ws.recv(); await ws.send('{"setupComplete":{}}')
    async def talk():
        k = 0
        while True:
            await asyncio.sleep(1); k += 1
            print(time.strftime('%X'), 'audio chunks', n, flush=True)
            await ws.send(json.dumps({'serverContent': {'inputTranscription': {'text': f' câu {k}.'}, 'outputTranscription': {'text': f' line {k}.'}, 'modelTurn': {'parts': [{'inlineData': {'data': base64.b64encode(bytes(9600)).decode()}}]}}}))
    t = asyncio.create_task(talk())
    try:
        async for m in ws: n += 1
    finally: t.cancel()
async def main():
    async with websockets.serve(go, 'localhost', 8199, max_size=None): await asyncio.Future()
asyncio.run(main())
