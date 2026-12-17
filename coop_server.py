"""Optional development/cooperative server. Separate from the teacher's mp.js.
Run: python -m pip install 'websockets>=14,<17'; python coop_server.py
Production: deploy behind TLS reverse proxy, restrict allowed origins, add authentication/rate limits.
"""
import asyncio, json, math, os, secrets, string
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
ROOMS = {}
MAX_PLAYERS = 6

def state(room):
    return {'type':'state','host':room['host'],'difficulty':room['difficulty'],'stage':room['stage'],
            'notes':sorted(room['notes']),'items':sorted(room['items']),
            'players':[{k:v for k,v in p.items() if k!='ws'} for p in room['players'].values()]}
async def emit(ws, obj):
    try: await ws.send(json.dumps(obj,ensure_ascii=False))
    except ConnectionClosed: pass
async def broadcast(room,obj=None):
    await asyncio.gather(*(emit(p['ws'],obj or state(room)) for p in list(room['players'].values())))
def code():
    while True:
        c=''.join(secrets.choice(string.ascii_uppercase+string.digits) for _ in range(6))
        if c not in ROOMS:return c

def num(x,lo,hi,default=0):
    return max(lo,min(hi,float(x))) if isinstance(x,(int,float)) and math.isfinite(x) else default

def close_enough(a,b,dist):return math.hypot(a['x']-b['x'],a['z']-b['z'])<=dist
async def handler(ws):
    rid=None; pid=secrets.token_hex(8); room=None
    async def err(msg):await emit(ws,{'type':'error','message':msg})
    try:
        async for raw in ws:
            try: m=json.loads(raw)
            except (ValueError,TypeError):continue
            if not isinstance(m,dict):continue
            typ=m.get('type')
            if room is None:
                if typ!='join':continue
                profile=m.get('profile');requested=str(m.get('room','')).upper().strip()
                if not isinstance(profile,dict):await err('玩家資料錯誤');continue
                name=str(profile.get('name','')).strip()[:12]
                if not name:await err('請輸入暱稱');continue
                d=int(num(profile.get('difficulty'),0,3,1))
                if requested:
                    if requested not in ROOMS:await err('找不到房間');continue
                    rid=requested;room=ROOMS[rid]
                    if room['started'] or len(room['players'])>=MAX_PLAYERS:
                        room=None;await err('房間已開始或已滿');continue
                else:
                    if len(ROOMS)>=100:await err('伺服器房間已滿');continue
                    rid=code();room=ROOMS[rid]={'host':pid,'difficulty':d,'stage':0,'notes':set(),'items':set(),'players':{},'started':False,'batteries':set()}
                p={'id':pid,'ws':ws,'profile':{'name':name,'appearance':int(num(profile.get('appearance'),0,2)),'outfit':int(num(profile.get('outfit'),0,2)),'difficulty':room['difficulty'],'online':True},'ready':False,'x':0,'z':3,'yaw':0,'hp':100,'battery':100,'hidden':False,'finished':False,'win':False,'stats':None}
                room['players'][pid]=p;await emit(ws,{'type':'welcome','id':pid,'room':rid});await broadcast(room);continue
            p=room['players'][pid]
            if typ=='ready' and not room['started']:p['ready']=not p['ready']
            elif typ=='start' and not room['started']:
                if pid!=room['host'] or not all(x['ready'] for x in room['players'].values()):await err('只有房主可在全員準備後開始');continue
                room['started']=True;await broadcast(room);await broadcast(room,{'type':'start','difficulty':room['difficulty']});continue
            elif not room['started']:continue
            elif typ=='move' and not p['finished']:
                p.update(x=num(m.get('x'),-9,9),z=num(m.get('z'),-60,5),yaw=num(m.get('yaw'),-10000,10000),hp=num(m.get('hp'),0,100),battery=num(m.get('battery'),0,100),hidden=bool(m.get('hidden')))
            elif typ=='collect' and not p['finished']:
                item=m.get('id','');allowed={f'{prefix}{i}' for prefix in ('note','secret','tool') for i in range(min(4,room['stage'])+1)}
                if item not in allowed:await err('道具尚未解鎖');continue
                (room['items'] if item.startswith('tool') else room['notes']).add(item)
            elif typ=='advance' and not p['finished']:
                i=room['stage'];target=m.get('stage')
                if target==i+1 and i<5 and f'note{i}' in room['notes'] and f'tool{i}' in room['items']:
                    room['stage']+=1
                elif target!=i:await err('共同關卡尚未具備必要線索');continue
            elif typ=='gift' and not p['finished']:
                other=room['players'].get(m.get('to'))
                if other and other is not p and not other['finished'] and close_enough(p,other,3.5) and p['battery']>=25:
                    p['battery']-=25;other['battery']=min(100,other['battery']+25);await emit(other['ws'],{'type':'gift'})
                else:await err('電池分享失敗：距離或電量不足');await emit(ws,{'type':'gift'})
            elif typ=='revive' and not p['finished']:
                other=room['players'].get(m.get('to'))
                if other and other is not p and p['hp']>0 and other['hp']<=0 and not other['finished'] and close_enough(p,other,2.8):
                    other['hp']=45;await emit(other['ws'],{'type':'revived'});await emit(ws,{'type':'rescuer'})
                else:await err('救援失敗：隊友未倒下或距離太遠')
            elif typ=='finish' and not p['finished']:
                win=bool(m.get('win')) and room['stage']==5 and abs(p['x'])<3 and p['z']>2.4
                p['finished']=True;p['win']=win;stats=m.get('stats') or {};p['stats']={'elapsed':num(stats.get('elapsed'),0,86400),'accuracy':num(stats.get('accuracy'),0,100),'notes':num(stats.get('notes'),0,10)}
            else:continue
            await broadcast(room)
    except ConnectionClosed:pass
    finally:
        if room and pid in room['players']:
            room['players'].pop(pid)
            if not room['players']:ROOMS.pop(rid,None)
            else:
                if room['host']==pid:room['host']=next(iter(room['players']))
                await broadcast(room)

async def main():
    origins=os.getenv('WARD_ORIGINS');allowed=origins.split(',') if origins else None
    async with serve(handler,os.getenv('HOST','0.0.0.0'),int(os.getenv('PORT','8765')),max_size=8192,origins=allowed):
        print('Ward cooperative server ready',flush=True);await asyncio.Future()
if __name__=='__main__':asyncio.run(main())
