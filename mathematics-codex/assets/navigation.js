(() => {
'use strict';
const data=window.MATH_TREE, tree=document.getElementById('treeNav'), search=document.getElementById('chapterSearch'), status=document.getElementById('navStatus');
if(!data||!tree||!search||!status)return;
const current=document.body.dataset.node, nodes=new Map(), ui=new Map(), branches=[], order=[];
const key='mathematicsCodexNavigationV2', oldKey='mathematicsCodexNavigationV1';
const fmt=new Intl.NumberFormat('en-NZ');
const norm=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
const read=(storage,k)=>{try{return JSON.parse(window[storage].getItem(k)||'null')}catch(e){return null}};
let saved=read('sessionStorage',key)||read('localStorage',key)||read('sessionStorage',oldKey)||{};
const expanded=new Set(Array.isArray(saved.expanded)?saved.expanded:[data.id,...data.children.map(c=>c.id)]);
let searchMode=false, query='', normalScroll=Number.isFinite(saved.scroll)?saved.scroll:0;
let searchScroll=Number.isFinite(saved.searchScroll)?saved.searchScroll:0, saveTimer=0, frame=0;
const side=document.getElementById('sidebar'), mobile=document.getElementById('mobileNav'), handle=document.getElementById('resizeHandle');
function safeSave(){
  const state={expanded:[...expanded],scroll:searchMode?normalScroll:tree.scrollTop,searchScroll:searchMode?tree.scrollTop:searchScroll,query,width:document.documentElement.style.getPropertyValue('--nav-width')};
  for(const name of ['sessionStorage','localStorage'])try{window[name].setItem(key,JSON.stringify(state))}catch(e){}
}
function create(node,parent,list,depth){
  const {id,name,file,children}=node;
  const lineage=parent?nodes.get(parent).lineage.concat(name):[name];
  nodes.set(id,{node,parent,lineage,depth,titleKey:norm(name),pathKey:norm(lineage.join(' '))});
  order.push(id);
  const li=document.createElement('li'), row=document.createElement('div'), a=document.createElement('a');
  li.dataset.node=id; li.setAttribute('aria-level',String(depth+1));
  row.className='node-line';row.style.setProperty('--node-depth',String(depth));
  const control=document.createElement(children.length?'button':'span');
  let group=null;
  if(children.length){
    control.className='node-toggle';control.type='button';control.textContent='+';
    control.setAttribute('aria-label','Expand '+name);control.setAttribute('aria-expanded','false');
    group=document.createElement('ul');group.id='children-'+id;group.hidden=true;
    control.setAttribute('aria-controls',group.id);
    control.addEventListener('click',()=>{setOpen(id,group.hidden,!searchMode);safeSave()});
    branches.push(id);
  }else{control.className='node-dot';control.textContent='·';control.setAttribute('aria-hidden','true')}
  a.className='node-label';a.href=file;a.textContent=name;a.title=lineage.join(' › ');
  if(id===current)a.setAttribute('aria-current','page');
  a.addEventListener('click',safeSave);
  row.append(control,a);li.append(row);if(group)li.append(group);list.append(li);
  ui.set(id,{li,row,a,control,group,node});
  return group;
}
function setOpen(id,open,remember=false){
  const item=ui.get(id);if(!item||!item.group)return;
  item.group.hidden=!open;item.control.textContent=open?'−':'+';
  item.control.setAttribute('aria-expanded',String(open));
  item.control.setAttribute('aria-label',(open?'Collapse ':'Expand ')+item.node.name);
  if(remember){if(open)expanded.add(id);else expanded.delete(id)}
}
function ancestors(id,fn){for(let p=id;p&&nodes.has(p);p=nodes.get(p).parent)fn(p)}
const home=document.createElement('a');home.className='node-label home-link';home.href='index.html';home.textContent='Contents';home.addEventListener('click',safeSave);tree.append(home);
if(current==='home')home.setAttribute('aria-current','page');
const rootList=document.createElement('ul');rootList.className='tree-root';tree.append(rootList);
// Iterative preorder: the taxonomy is not limited by a fixed recursion depth.
const stack=[{node:data,parent:null,list:rootList,depth:0}];
while(stack.length){
  const x=stack.pop(), group=create(x.node,x.parent,x.list,x.depth);
  if(group)for(let i=x.node.children.length-1;i>=0;i--)stack.push({node:x.node.children[i],parent:x.node.id,list:group,depth:x.depth+1});
}
for(const id of [...expanded])if(!ui.get(id)?.group)expanded.delete(id);
ancestors(current,id=>{if(ui.get(id)?.group)expanded.add(id)});
function reveal(id,center=false){
  const item=ui.get(id);if(!item||item.li.hidden)return;
  const r=item.row.getBoundingClientRect(), t=tree.getBoundingClientRect();
  if(t.height===0)return;
  if(center)tree.scrollTop+=r.top-t.top-(t.height-r.height)/2;
  else if(r.top<t.top)tree.scrollTop+=r.top-t.top;
  else if(r.bottom>t.bottom)tree.scrollTop+=r.bottom-t.bottom;
}
function resetFilter(restore=true){
  if(searchMode)searchScroll=tree.scrollTop;
  search.value='';query='';searchMode=false;
  for(const item of ui.values()){item.li.hidden=false;item.row.classList.remove('search-match')}
  for(const id of branches)setOpen(id,expanded.has(id));
  status.textContent=fmt.format(nodes.size)+' topic pages';
  if(restore)tree.scrollTop=normalScroll;
}
function filter(value,restoring=false){
  const q=norm(value);
  if(!q){resetFilter();if(!restoring)safeSave();return}
  if(!searchMode&&!restoring)normalScroll=tree.scrollTop;
  searchMode=true;query=value.trim();
  const terms=q.split(' '), matched=new Set(), visible=new Set();
  // A single term searches titles. Multiple terms can match across a title and its taxonomy path.
  for(const id of order){
    const meta=nodes.get(id);
    const match=terms.every(t=>meta.titleKey.includes(t))||
      (terms.length>1&&terms.every(t=>meta.pathKey.includes(t))&&terms.some(t=>meta.titleKey.includes(t)));
    if(match){matched.add(id);ancestors(id,p=>visible.add(p))}
  }
  for(const id of order){
    const item=ui.get(id);item.li.hidden=!visible.has(id);item.row.classList.toggle('search-match',matched.has(id));
    if(item.group)setOpen(id,visible.has(id)&&item.node.children.some(c=>visible.has(c.id)));
  }
  status.textContent=fmt.format(matched.size)+(matched.size===1?' matching topic':' matching topics');
  if(!matched.size)status.textContent='No matching topics. Try a shorter search.';
  tree.scrollTop=restoring?searchScroll:0;
  if(!restoring)safeSave();
}
search.addEventListener('input',()=>{if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;filter(search.value)})});
search.addEventListener('keydown',e=>{if(e.key==='Escape'){if(frame)cancelAnimationFrame(frame);frame=0;resetFilter();safeSave();}if(e.key==='Enter'&&searchMode){const first=order.find(id=>ui.get(id).row.classList.contains('search-match'));if(first){e.preventDefault();ui.get(first).a.focus();reveal(first)}}});
document.getElementById('expandAll')?.addEventListener('click',()=>{resetFilter(false);for(const id of branches)setOpen(id,true,true);safeSave()});
document.getElementById('collapseAll')?.addEventListener('click',()=>{resetFilter(false);for(const id of branches)setOpen(id,false,true);tree.scrollTop=0;safeSave()});
document.getElementById('showCurrent')?.addEventListener('click',()=>{resetFilter(false);ancestors(current,id=>setOpen(id,true,true));if(current==='home'){tree.scrollTop=0;home.focus();}else{reveal(current,true);ui.get(current)?.a.focus({preventScroll:true})}safeSave()});
// Keyboard navigation follows the visible preorder, not a fixed-depth tree.
function visibleOrder(){
  const out=[];
  for(const id of order){
    const item=ui.get(id);if(item.li.hidden)continue;
    let shown=true;
    for(let p=nodes.get(id).parent;p;p=nodes.get(p).parent){const parent=ui.get(p);if(parent.li.hidden||parent.group.hidden){shown=false;break}}
    if(shown)out.push(id)
  }
  return out;
}
tree.addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const li=e.target.closest?.('li[data-node]');const id=li?.dataset.node;
  if(!id&&e.target!==home)return;
  const list=visibleOrder();let next=null;
  if(e.key==='Home'){e.preventDefault();home.focus();tree.scrollTop=0;return}
  if(e.key==='End'){next=list[list.length-1]}
  if(e.key==='ArrowDown')next=id?list[list.indexOf(id)+1]:list[0];
  if(e.key==='ArrowUp'){const i=list.indexOf(id);if(i===0){e.preventDefault();home.focus();tree.scrollTop=0;return}next=list[i-1]}
  if(e.key==='ArrowRight'&&id){const item=ui.get(id);if(item.group?.hidden){e.preventDefault();setOpen(id,true,!searchMode);safeSave();return}next=item.node.children.find(c=>!ui.get(c.id).li.hidden)?.id}
  if(e.key==='ArrowLeft'&&id){const item=ui.get(id);if(item.group&&!item.group.hidden){e.preventDefault();setOpen(id,false,!searchMode);safeSave();return}next=nodes.get(id).parent}
  if(next){e.preventDefault();ui.get(next).a.focus({preventScroll:true});reveal(next)}
});
function resize(w,remember=true){
  const upper=Math.max(260,Math.min(680,window.innerWidth-300));
  const width=Math.round(Math.max(260,Math.min(upper,w)));
  document.documentElement.style.setProperty('--nav-width',width+'px');
  if(handle){handle.setAttribute('aria-valuemin','260');handle.setAttribute('aria-valuemax',String(upper));handle.setAttribute('aria-valuenow',String(width))}
  if(remember)safeSave();
}
if(saved.width&&/^\d+(\.\d+)?px$/.test(saved.width))resize(parseFloat(saved.width),false);
else if(handle&&side)handle.setAttribute('aria-valuenow',String(Math.round(side.getBoundingClientRect().width)));
resetFilter(false);
if(saved.query&&typeof saved.query==='string'){
  search.value=saved.query;filter(saved.query,true);
  // An article reached by a nonsearch link must not disappear behind a stale filter.
  if(current!=='home'&&ui.get(current)?.li.hidden)resetFilter(false);
}
requestAnimationFrame(()=>{tree.scrollTop=searchMode?searchScroll:normalScroll;if(current!=='home')reveal(current);});
tree.addEventListener('scroll',()=>{clearTimeout(saveTimer);if(!searchMode)normalScroll=tree.scrollTop;else searchScroll=tree.scrollTop;saveTimer=setTimeout(safeSave,80)},{passive:true});
window.addEventListener('pagehide',safeSave);
window.addEventListener('resize',()=>{const w=parseFloat(document.documentElement.style.getPropertyValue('--nav-width'));if(Number.isFinite(w)&&window.innerWidth>780)resize(w,false)});
if(mobile&&side){
  if(matchMedia('(max-width:780px)').matches&&current!=='home'){side.classList.add('mobile-collapsed');mobile.setAttribute('aria-expanded','false');mobile.textContent='Show contents'}
  mobile.addEventListener('click',()=>{const off=side.classList.toggle('mobile-collapsed');mobile.textContent=off?'Show contents':'Hide contents';mobile.setAttribute('aria-expanded',String(!off));if(!off)reveal(current)});
}
if(handle&&side){
  handle.addEventListener('pointerdown',e=>{handle.setPointerCapture(e.pointerId);handle.onpointermove=ev=>resize(ev.clientX);handle.onpointerup=handle.onpointercancel=()=>{handle.onpointermove=null}});
  handle.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();resize(e.key==='Home'?260:e.key==='End'?680:side.getBoundingClientRect().width+(e.key==='ArrowRight'?20:-20))}});
}
})();