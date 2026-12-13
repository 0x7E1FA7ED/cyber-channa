// Tiny WXML renderer for static previews: {{expr}}, wx:if/elif/else, wx:for, block; tags mapped to HTML.
const VOID=new Set(['image','input','slider','icon']);
function parse(src){
  src=src.replace(/<!--[\s\S]*?-->/g,'');
  const root={children:[]},stack=[root];const re=/<\/?([a-zA-Z-]+)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;let m;
  while((m=re.exec(src))){
    if(m[4]!==undefined){if(m[4].trim())stack[stack.length-1].children.push({text:m[4]});continue}
    if(m[0][1]==='/'){stack.pop();continue}
    const attrs={};(m[2]||'').replace(/([^\s=]+)(?:="([^"]*)")?/g,(_,k,v)=>{attrs[k]=v===undefined?'true':v});
    const node={tag:m[1],attrs,children:[]};stack[stack.length-1].children.push(node);
    if(!m[3]&&!VOID.has(m[1]))stack.push(node);
  }
  return root.children;
}
function evalExpr(expr,ctx){try{return Function('ctx','with(ctx){return ('+expr+')}')(ctx)}catch(e){return undefined}}
function interp(str,ctx){
  const whole=str.match(/^\s*\{\{([\s\S]*?)\}\}\s*$/);if(whole&&str.split('{{').length===2)return evalExpr(whole[1],ctx);
  return str.replace(/\{\{([\s\S]*?)\}\}/g,(_,e)=>{const v=evalExpr(e,ctx);return v==null||v===false?'':v});
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const MAP={view:'div','scroll-view':'div',text:'span',block:null,button:'button',navigator:'div',label:'label',picker:'div',swiper:'div','swiper-item':'div'};
function renderNodes(nodes,ctx,hooks){
  let out='',prevTaken=null;
  for(const n of nodes){
    if(n.text!==undefined){out+=esc(interp(n.text,ctx));continue}
    const a=n.attrs;
    if('wx:for' in a){ // wx:for wraps wx:if on the same element, as in WXML
      const list=interp(a['wx:for'],ctx)||[],it=a['wx:for-item']||'item',ix=a['wx:for-index']||'index';
      const one={...n,attrs:Object.fromEntries(Object.entries(a).filter(([k])=>!k.startsWith('wx:for')))};
      (Array.isArray(list)?list:[]).forEach((v,i)=>{out+=renderNodes([one],Object.assign(Object.create(ctx),{[it]:v,[ix]:i}),hooks)});
      prevTaken=null;continue;
    }
    if('wx:if' in a){prevTaken=!!interp(a['wx:if'],ctx);if(!prevTaken)continue}
    else if('wx:elif' in a){if(prevTaken)continue;prevTaken=!!interp(a['wx:elif'],ctx);if(!prevTaken)continue}
    else if('wx:else' in a){if(prevTaken)continue;prevTaken=null}
    else prevTaken=null;
    if('wx:for' in a){
      const list=interp(a['wx:for'],ctx)||[],it=a['wx:for-item']||'item',ix=a['wx:for-index']||'index';
      const one={...n,attrs:Object.fromEntries(Object.entries(a).filter(([k])=>!k.startsWith('wx:')))};
      (Array.isArray(list)?list:[]).forEach((v,i)=>{out+=renderNodes([one],Object.assign(Object.create(ctx),{[it]:v,[ix]:i}),hooks)});
      continue;
    }
    out+=renderEl(n,ctx,hooks);
  }
  return out;
}
function renderEl(n,ctx,hooks){
  const a=n.attrs,cls=a.class?interp(a.class,ctx):'',style=a.style?interp(a.style,ctx):'';
  const ca=(cls?` class="${esc(cls)}"`:'')+(style?` style="${esc(style)}"`:'');
  if(n.tag==='canvas'){const src=hooks.canvas&&hooks.canvas(interp(a.id||'',ctx),cls,ctx);return src?`<img${ca} src="${src}">`:`<div${ca}></div>`}
  if(n.tag==='image'){return `<img${ca} src="${esc(hooks.src?hooks.src(interp(a.src||'',ctx)):interp(a.src||'',ctx))}">`}
  if(n.tag==='slider'){return `<input type="range"${ca} min="${interp(a.min||'0',ctx)}" max="${interp(a.max||'100',ctx)}" step="${interp(a.step||'1',ctx)}" value="${interp(a.value||'0',ctx)}">`}
  const inner=renderNodes(n.children,ctx,hooks);
  const tag=MAP[n.tag]===undefined?'div':MAP[n.tag];
  if(tag===null)return inner;
  return `<${tag}${ca}${n.tag==='button'&&a.disabled&&interp(a.disabled,ctx)?' disabled':''}>${inner}</${tag}>`;
}
module.exports={render:(src,data,hooks={})=>renderNodes(parse(src),data,hooks)};
