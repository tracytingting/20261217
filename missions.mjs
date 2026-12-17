// Educational fictional cases, not medical guidance. Data and progression are independent of WebGL.
export const DIFFICULTIES=[
 {name:'簡單',speed:.95,range:3.5,hints:99,escape:110,limit:0,damage:9},
 {name:'普通',speed:1.5,range:5,hints:5,escape:90,limit:0,damage:13},
 {name:'困難',speed:2.05,range:6.5,hints:3,escape:75,limit:85,damage:18},
 {name:'醫學生',speed:2.25,range:7.5,hints:2,escape:65,limit:70,damage:20}];
export const TITLES=['消失的值班護士','不存在的病人','停止的心跳','午夜手術','零號病人'];
export const ROOMS=['掛號處／護理站','廢棄病房','急診／加護病房','手術／研究室','地下太平間／實驗室'];
export const DIGITS=['4','7','2','9'];
export const CENTER=i=>-8-i*11;
export const SIDE=i=>i%2===0?1:-1;
export const CASES=[
 [ ['辨認量體溫的器材','體溫計用於量測體溫。',['體溫計','血氧機','聽診器'],0],['辨認估測血氧飽和度的設備','脈搏血氧機以光學方式估測 SpO₂。',['血壓計','血氧機','體溫計'],1],['辨認收集使用過針頭的容器','使用過的針頭放入防穿刺的尖銳物容器。',['尖銳物容器','紙袋','普通垃圾桶'],0],['辨認可同步記錄心臟電位差的設備','心電圖機記錄體表心臟電活動；不是直接量測心肌收縮。',['超音波','心電圖機','血氧機'],1] ],
 [ ['心臟','胸腔中央偏左'],['肺臟','胸腔兩側'],['胃','上腹部偏左'],['肝臟','右上腹部'] ],
 [ ['圖中規律出現的尖峰代表什麼？','QRS 波群代表心室去極化。',['心室去極化','呼吸停止','血糖下降'],0],['哪個設備記錄心臟電活動？','心電圖記錄心臟電活動。',['體溫計','心電圖機','血糖機'],1],['這張示意圖中沒有明顯 QRS，僅憑圖可確診嗎？','應確認導聯、訊號及病人狀態，不能僅憑示意圖判定。',['可以直接確診','需要確認訊號與病人','只需測體溫'],1],['規律 P 波後 PR 逐漸延長，最後一個 P 波未下傳，最符合？','典型 Mobitz I（二度房室傳導阻滯 Wenckebach）。',['Mobitz II','Mobitz I','心室顫動'],1] ],
 [ ['示意 CT 中骨頭通常比空氣呈現什麼亮度？','一般 CT 顯示骨頭較亮、空氣較暗。',['較亮','較暗','完全相同'],0],['肺部 CT 中正常含氣肺通常如何呈現？','含氣肺的 CT 衰減低，通常較暗。',['明亮白色','較暗','金色'],1],['虛構病例：右下腹痛，CT 示闌尾增粗及周圍脂肪浸潤，最符合？','此組線索支持急性闌尾炎，但真實診斷需專業評估。',['急性闌尾炎','腕隧道症候群','白內障'],0],['虛構病例：突發偏癱，無對比頭部 CT 見基底核高密度灶，最符合？','急性腦內出血常呈高密度；需結合臨床及完整影像。',['慢性缺血性空洞','急性腦內出血','正常含氣竇腔'],1] ]
];
export function organPairs(d){return d===0?CASES[1].slice(0,2):d===1?CASES[1].slice(0,3):CASES[1];}
export function newState(profile){return {profile,stage:0,hp:100,san:0,stamina:100,battery:100,items:[],notes:[],attempts:0,correct:0,first:0,failed:[],seen:0,hints:DIFFICULTIES[profile.difficulty].hints,elapsed:0,stageElapsed:0,escape:null,done:false,rescues:0,training:[],position:[0,3]};}
export function addUnique(arr,id){if(!arr.includes(id)){arr.push(id);return true;}return false;}
export function ready(s){const i=s.stage;return i<5&&s.notes.includes('note'+i)&&s.items.includes('tool'+i)&&(i!==4||[0,1,2,3].every(j=>s.notes.includes('note'+j)));}
export function answer(s,ok){if(s.done||s.stage>=5||!ready(s))return false;s.attempts++;if(!ok){addUnique(s.failed,s.stage);s.san=Math.min(100,s.san+16);return false;}s.correct++;if(!s.failed.includes(s.stage))s.first++;s.stage++;s.stageElapsed=0;if(s.stage===5)s.escape=DIFFICULTIES[s.profile.difficulty].escape;return true;}
export function result(s,win,all=false){const secret=s.notes.filter(x=>x.startsWith('secret')).length;const accuracy=s.attempts?Math.round(100*s.correct/s.attempts):0;const collection=Math.round(100*s.notes.length/10);const ending=!win?'悲劇結局':secret===5&&all?'完美結局':secret===5?'隱藏結局':s.notes.includes('secret4')?'反轉結局':'普通結局';const achievements=[];if(win)achievements.push('初次逃生');if(win&&s.first===5)achievements.push('醫學天才');if(win&&s.seen===0)achievements.push('無聲行者');if(secret===5)achievements.push('午夜偵探');if(s.rescues>0)achievements.push('最佳隊友');if(win&&all)achievements.push('完美逃生');if(win&&secret===5)achievements.push('真相揭露者');const score=(win?45:0)+accuracy*.25+collection*.2+Math.max(0,10-s.seen*2);return {ending,achievements,accuracy,collection,grade:score>=95?'S':score>=80?'A':score>=65?'B':score>=50?'C':'D'};}
