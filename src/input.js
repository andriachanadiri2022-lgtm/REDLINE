/* ================= INPUT ================= */
const keys = {}; let camMode = 0, nightT = 0, night = 0, tod = 0.33, todHold = false;
const defaultBindings={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'};
const bindings={...defaultBindings};
const acceptableKey=code=>/^Key[ADGPRSUWXY]$|^Numpad[0-9]$/.test(code) && !['KeyR','KeyP'].includes(code);
try {
  const saved=JSON.parse(localStorage.getItem('redline.keys'));
  if(saved && Object.keys(bindings).every(k=>acceptableKey(saved[k])) && new Set(Object.values(saved)).size===4)
    for(const key of Object.keys(bindings)) bindings[key]=saved[key];
} catch {}
let bindingAction=null;
const keyName=code=>code.replace('Key','').replace('Numpad','Num ');
function renderBindings(){
  $('keyBindings').replaceChildren();
  const labels={up:'Throttle',down:'Brake',left:'Left',right:'Right'};
  for(const action of Object.keys(bindings)){
    const button=document.createElement('button'),kbd=document.createElement('kbd');
    button.type='button';button.textContent=labels[action];kbd.textContent=keyName(bindings[action]);button.append(kbd);
    button.onclick=()=>{bindingAction=action;$('keyHint').textContent='Press an unused driving key or a number pad key. Esc cancels.';};
    $('keyBindings').append(button);
  }
  const help=$('help').querySelectorAll('kbd');
  ['up','down','left','right'].forEach((a,i)=>help[i].textContent=keyName(bindings[a]));
}
function saveBindings(){try{localStorage.setItem('redline.keys',JSON.stringify(bindings));}catch{}renderBindings();}
$('defaultKeys').onclick=()=>{Object.assign(bindings,defaultBindings);bindingAction=null;saveBindings();$('keyHint').textContent='Default keys restored.';};
renderBindings();
addEventListener('keydown',e=>{
  if(!bindingAction)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.code==='Escape'){bindingAction=null;$('keyHint').textContent='Binding cancelled.';return;}
  if(!acceptableKey(e.code) || Object.keys(bindings).some(k=>k!==bindingAction && bindings[k]===e.code)){
    $('keyHint').textContent='Choose A, D, G, S, U, W, X, Y or Num 0?9. Each action needs its own key.';return;
  }
  bindings[bindingAction]=e.code;bindingAction=null;saveBindings();$('keyHint').textContent='Driving keys saved.';
},true);
addEventListener('keydown', e => {
  if(inMenu && e.code!=='Escape')return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'KeyC' && !inMenu) cycleView(); if (e.code === 'KeyV') { nextCar(); $('cn').textContent = CAR.n; } if (e.code === 'Escape') { if($('fullMap').classList.contains('on'))$('fullMap').classList.remove('on');else if(INSP.on)showroom(false);else if(touring && $('menu').classList.contains('title-settings'))$('titleBack').click();else if(inMenu && !touring)play();else openMenu(); } if (e.code === 'KeyF') uprightCar(); if (e.code === 'BracketLeft') camDist = Math.max(5, camDist - 0.5); if (e.code === 'BracketRight') camDist = Math.min(13, camDist + 0.5); if (e.code === 'KeyR') resetCar(); if (e.code === 'KeyN' && !inMenu) { tod = (tod + 0.25) % 1; $('timeChoice').value='cycle';todHold=false; } if (e.code === 'KeyM') $('fullMap').classList.toggle('on');
});
addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false });
const ctl = { up: 0, down: 0, left: 0, right: 0, space: 0, hb: 0, keyBrake: 0 };
const readKeys = () => { ctl.up = keys[bindings.up] || keys.ArrowUp; ctl.down = keys[bindings.down]; ctl.keyBrake = keys.ArrowDown; ctl.left = keys[bindings.left] || keys.ArrowLeft; ctl.right = keys[bindings.right] || keys.ArrowRight; ctl.space = 0; ctl.nos = keys.ShiftLeft || keys.ShiftRight; ctl.hb = keys.Space; RC.merge(); };

