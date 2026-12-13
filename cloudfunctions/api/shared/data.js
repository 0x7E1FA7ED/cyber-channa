// Shared game data + pure rules. Canonical copy: /shared/data.js
// Run `node scripts/sync-shared.js` after editing; it copies this file to the mini program and cloud function.
// Fish species, odds, decor catalogue and tank styles are ported unchanged from v12.
const species=[
['奶茶雷龙','Channa andrao','小型',17,'#a78977','#8fdfda','#a0aeb1','#bda082','plain'],['七彩雷龙','Channa bleheri','小型',16,'#9a7650','#60c6bc','#ef843d','#d8bb68','spots'],['酒红雷龙','Channa sp.','小型',18,'#b58b83','#62cbd1','#c65b48','#d9b19c','marble'],['巧克力雷龙','Channa sp.','小型',20,'#99594d','#bc6d64','#df4b40','#b7a47c','marble'],['冰火雷龙','Channa sp.','小型',20,'#245cb7','#3ba9f5','#ec712d','#a0c7e9','spots'],['赤鳍雷龙','Channa sp.','小型',19,'#635b69','#8ca8b0','#a73b3e','#b4b5ba','plain'],['彩虹雷龙','Channa sp.','中型',30,'#496b87','#19c9dc','#d55b46','#d3ad67','spots'],['火背雷龙','Channa sp.','中型',35,'#303b40','#556b83','#e84d37','#8c9687','plain'],['虎克雷龙','Channa sp.','中型',34,'#8a6c42','#afa16d','#d4a04b','#d3b376','marble'],['梅豹雷龙','Channa sp.','中型',32,'#346b6a','#34bcb7','#759f9c','#9cc3a6','spots'],['蓝月光雷龙','Channa sp.','中型',35,'#4a678e','#5e90e5','#b6c1dc','#97a6d6','plain'],['绿翡翠雷龙','Channa sp.','中型',33,'#778c65','#78d0a3','#81a479','#c8c9a4','marble'],['幻红雷龙','Channa sp.','中型',30,'#a05260','#e37e8b','#e682a1','#d4a2b6','spots'],['金生雷龙','Channa sp.','中型',36,'#26477a','#398bea','#4268a9','#9bb1e5','spots'],["金边七彩雷龙","Channa · GAME VARIANT","小型",17,"#987448","#d6a855","#e5b555","#d0c2a0","spots"],["紫罗兰雷龙","Channa · GAME VARIANT","小型",18,"#7355a2","#bd8cf3","#c966ac","#e0b9f2","spots"],["黑曜雷龙","Channa · GAME VARIANT","小型",19,"#283544","#557080","#cf6846","#91a4b1","plain"],["珊瑚雷龙","Channa · GAME VARIANT","小型",18,"#ad5d61","#f3937e","#f7c888","#f1b2ad","marble"],["蓝宝石雷龙","Channa · GAME VARIANT","小型",20,"#2850ac","#53b4fc","#b1eaff","#a3c9f7","spots"],["翡翠冰纹雷龙","Channa · GAME VARIANT","小型",19,"#226e6b","#51e4c0","#c6d9a7","#b0f2e4","marble"],["霜雪雷龙","Channa · GAME VARIANT","小型",17,"#afb7c9","#e4f3ff","#bad6ff","#e9f3ff","plain"],["极光雷龙","Channa · GAME VARIANT","小型",20,"#37449c","#72ffdb","#f479cf","#d7d7ff","spots"],["珍珠赤雷龙","Channa sp.","中型",32,"#6b392d","#cd805c","#e8c7a5","#d7c2a6","spots"],["钻蓝雷龙","Channa sp.","中型",35,"#244d91","#5b9beb","#8cd5ed","#bfd3ec","spots"],["梦幻五斑雷龙","Channa sp.","中型",38,"#55673c","#b4ca67","#d9a855","#d0c6a0","marble"],["香蕉雷龙","Channa sp.","中型",34,"#826332","#f4ca57","#d9a24f","#fff0af","marble"],["鬼王雷龙","Channa sp.","中型",39,"#243b51","#42658e","#bd486d","#9dabc6","spots"],["露西亚雷龙","Channa sp.","中型",40,"#254735","#77aa7c","#f2c890","#bad8ab","marble"]];
// Adoption odds in basis points (sum 10,000): small 7,000 / medium 3,000.
const odds=[1000, 900, 850, 800, 450, 350, 400, 350, 350, 300, 180, 220, 150, 50, 700, 600, 500, 350, 250, 150, 80, 20, 300, 250, 200, 120, 90, 40];
function tier(i){let n=odds[i];return [13,21,27].includes(i)?{key:'legend',cn:'传说',en:'LEGENDARY',stars:4}:[10,12,19,20,25,26].includes(i)?{key:'epic',cn:'史诗',en:'EPIC',stars:3}:n<500?{key:'rare',cn:'稀有',en:'RARE',stars:2}:{key:'common',cn:'普通',en:'COMMON',stars:1}}
function pickSpecies(random=Math.random()){let n=Math.floor(random*10000);for(let i=0;i<odds.length;i++){n-=odds[i];if(n<0)return i}return odds.length-1}
function stars(i){return '★'.repeat(tier(i).stars)}
const styles=[{name:'南美缸',en:'AMBER RIVER',desc:'暗夜聚光 · 巨型根系 · 黄金底沙',ratio:1.75,bg:['#0d1012','#2a2014','#5c4322'],kind:'wood',spot:{x:.68,w:.55,lean:-.04,color:'#ffd890'},
  kit:[{id:'sand-7',x:.5,y:.88,size:1},{id:'wood-9',x:.66,y:.74,size:1.7},{id:'wood-4',x:.48,y:.82,size:1.4},{id:'wood-7',x:.28,y:.86,size:1.2},{id:'wood-6',x:.85,y:.8,size:1},{id:'rock-5',x:.14,y:.93,size:.7},{id:'rock-6',x:.6,y:.94,size:.6}]},{name:'潮流缸',en:'NEON STREAM',desc:'青紫霓虹 · 长方缸',ratio:1.75,bg:['#101f39','#23546b','#8a427b'],kind:'rock'},{name:'正方鱼缸',en:'FOREST CUBE',desc:'森林绿 · 正方缸 · 初始鱼缸',ratio:1.3,bg:['#0a2222','#26564a','#65886b'],kind:'plant'},{name:'溪流缸',en:'CLEAR STREAM',desc:'清亮冷白 · 长方缸 · 更宽敞舒适',
  kit:[{id:'sand-6',x:.5,y:.88,size:1},{id:'rock-2',x:.18,y:.86,size:1.7},{id:'rock-7',x:.74,y:.88,size:1.6},{id:'wood-8',x:.46,y:.76,size:1.2},{id:'plant-7',x:.06,y:.76,size:1.5},{id:'plant-1',x:.88,y:.93,size:1.2}],ratio:1.75,bg:['#1d4d5c','#4f8f98','#acd2c8'],kind:'clear'}];
const groups=[
['wood','沉木',['天然树根','杜鹃根','鹿角木','阴沉木','红树林根','空心树干','枯枝林','扭曲藤根','龙骨木','高耸枯树'],120],
['rock','岩石',['溪流石','青龙石','松皮石','火山岩','白石英','黑曜岩','黄蜡石','板岩','珊瑚形岩','山峰石'],80],
['plant','水草',['水草','小水榕','皇冠草','铁皇冠','莫斯丛','红蝴蝶','辣椒榕','苦草','浮萍丛','狐尾藻'],60],
['cave','躲避屋',['躲避屋','陶瓷洞','石拱洞','竹筒','空心圆木','废墟门','岩穴','黑陶罐','双孔洞','沉船残骸'],200],
['led','灯光',['氛围灯','琥珀灯','冰蓝灯','紫罗兰灯','翡翠灯','月光灯','日出灯','玫红灯','极光灯','暖白灯'],350],
['sand','底床',['浅色底砂','黑砂','白砂','火山砂','赤玉土','水草泥','河床砾石','金色砂','灰色细砂','混色砂'],90],
['gear','设备',['过滤器','气泡石','造浪泵','加热棒','进水管','出水管','温度计','海绵过滤','小型水泵','滴流管','生化滤材'],180]
];
const items=groups.flatMap(([base,cat,names,price])=>names.map((name,n)=>({id:base+(n?'-'+n:''),base,n,name,cat,en:cat,price:price+Math.floor(n/3)*25,desc:base==='led'?'全缸受光 · 实时改变水体、鱼与造景':base==='sand'?'覆盖底床':base==='gear'?([2,8].includes(n)?'必要设备 · 水泵':n===3?'必要设备 · 加热棒':n===10?'必要设备 · 滤材':'辅助水族设备'):'自由布置 · 可调大小与景深'})));
const baseId=id=>String(id).split('-')[0], variant=id=>Number(String(id).split('-')[1])||0;
const lightColors=['#ffe1ac','#ffaf61','#74dcff','#cc8cff','#75ffb8','#b0bfff','#ff8a65','#ff7dcf','#78efdc','#fff7dd'];
const sandColors=['#b8a17e','#292c35','#e5dfcf','#7c4c45','#a16a42','#524237','#7e8074','#ceaa58','#a2aab2','#b19c8e'];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const seed=(i)=>{let x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const groundDecor=id=>!['led','sand'].includes(baseId(id));
const decorId=d=>typeof d==='string'?d:d.id;
const decorHas=(ds,id)=>ds.some(d=>baseId(decorId(d))===baseId(id));
const slots=[.49,.66,.37,.58,.27,.77,.42,.17,.84,.72,.12,.54];
function decorObject(d,i){return typeof d==='string'?{id:d,x:slots[i%slots.length],y:.88,size:1}:{id:d.id,x:clamp(Number(d.x)||.49,.09,.91),y:clamp(Number(d.y)||.88,.58,.94),size:clamp(Number(d.size)||1,.5,3.2)}}
function mounted(id){return baseId(id)==='gear'&&![1,7].includes(variant(id))}
// Life support: the three required devices.
const requirements=[['pump','水泵','gear-8'],['media','滤材','gear-10'],['heater','加热棒','gear-3']];
function gearRole(id){return ['gear-8','gear-2'].includes(id)?'pump':id==='gear-10'?'media':id==='gear-3'?'heater':null}
function missing(decor){return requirements.filter(([r])=>!decor.some(d=>gearRole(decorId(d))===r))}
function lifeOK(decor){return missing(decor).length===0}

// Adoption chance as a percentage string (adoption always yields a fish, so odds/100).
function oddsPct(i){const p=odds[i]/100;return (p>=1?p.toFixed(p%1?1:0):p.toFixed(2).replace(/0$/,''))+'%'}
// Total chance per rarity tier, for the adoption screen.
function tierOdds(){const order=['common','rare','epic','legend'],m={};species.forEach((_,i)=>{const t=tier(i);m[t.key]=m[t.key]||{...t,bp:0,count:0};m[t.key].bp+=odds[i];m[t.key].count++});return order.filter(k=>m[k]).map(k=>({...m[k],pct:(m[k].bp/100).toFixed(m[k].bp%100?1:0)+'%'}))}

module.exports={species,odds,tier,pickSpecies,stars,oddsPct,tierOdds,styles,groups,items,baseId,variant,lightColors,sandColors,
  clamp,seed,groundDecor,decorId,decorHas,decorObject,mounted,requirements,gearRole,missing,lifeOK};
