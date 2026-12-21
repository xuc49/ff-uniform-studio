import { Stroke, replay } from '../core/paint.js';
import { ZONES, MASK_ID_COLORS } from '../core/redress.js';
import { downloadBytes } from './canvas-io.js';

const $ = id => document.getElementById(id);
const names = ['自动', '上衣', '裤子', '头盔', '装具', '皮肤', '靴子', '血迹', '金属', '护木', '臂章'];
const colors = ZONES.map(k => MASK_ID_COLORS[k]);
const keyFor = state => state.mode + '/' + state.activeWeapon;

export function bindEditor(state, render, notify) {
  const pane = $('editor'), canvas = $('pixelCanvas'), stage = $('pixelStage');
  const pointers = new Map();
  let frame = 25, zoom = 1, x = 0, y = 0, pinch, drawing, previous, comparing = false;
  let key, image, plane, automatic, size;
  const undo = [], redo = [];

  for (const [i,name] of names.entries()) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = name + ' / ' + (ZONES[i] || 'Auto');
    if (i) $('zoneChoice').append(opt);
    $('zoneLock').append(opt.cloneNode(true));
  }
  $('zoneLock').options[0].textContent = '不锁定 / Unlocked';

  function transform() {
    const cap = (zoom - 1) * stage.clientWidth / 2;
    x = Math.max(-cap, Math.min(x,cap)); y = Math.max(-cap, Math.min(y,cap));
    canvas.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    $('pixelZoom').value = zoom;
  }
  function paint() {
    if (!image || !pane.open) return;
    const mode = comparing ? 'original' : $('pixelView').value;
    const original = state.mode === 'flat' ? state.flatSheets[state.activeWeapon] : state.baseGray;
    const data = new Uint8ClampedArray(size*size*4);
    const onion = $('onion').checked && !comparing && frame%6;
    const start = Math.floor(frame/6)*image.width*size + (frame%6)*size;
    for (let i=0; i<size*size; i++) {
      const pos = start + Math.floor(i/size)*image.width + i%size;
      const src = mode === 'original' ? original.data : image.data;
      const dst = i*4;
      const tint = colors[plane[pos] || automatic[pos]];
      const mix = mode === 'original' || !tint ? 0 : mode === 'zones' || drawing && plane[pos] ? 1 : mode === 'mix' ? 0.5 : 0;
      for(let ch=0;ch<3;ch++) data[dst+ch] = mix ? src[pos*4+ch]*(1-mix)+tint[ch]*mix : src[pos*4+ch];
      data[dst+3] = src[pos*4+3];
      if (onion && !data[dst+3] && src[(pos-size)*4+3]>20)
        data.set([159,209,255,95],dst);
    }
    canvas.width = canvas.height = size;
    canvas.getContext('2d').putImageData(new ImageData(data,size,size),0,0);
    $('frameInfo').textContent = `${key} · ${Math.floor(frame/6)+1} 行 ${frame%6+1} 列 · ${size} px`;
    $('pixelUndo').disabled = !undo.length;
    $('pixelRedo').disabled = !redo.length;
    $('zoneChip').style.background = 'rgb('+colors[+$('zoneChoice').value].join(',')+')';
  }
  function refresh() {
    image = state.rendered;
    const next = keyFor(state);
    if (!image || !state.zoneMap || !pane.open) {
      if (!image) $('frameInfo').textContent = '请选择有图的俯视表 / Select a sheet';
      stage.hidden = !image;
      return;
    }
    stage.hidden = false;
    size = image.width / 6;
    if (key !== next || plane !== state.edits[next]) {
      drawing = pinch = null;
      pointers.clear();
      undo.length = redo.length = 0;
      key = next;
      plane = state.edits[key] ??= new Uint8Array(image.width * image.height);
    }
    automatic = state.zoneMap;
    paint();
  }
  function point(e) {
    const box = canvas.getBoundingClientRect();
    const clamp = a => Math.min(size-1,Math.max(0,Math.floor(a)));
    return { x:clamp((e.clientX-box.left)*size/box.width), y:clamp((e.clientY-box.top)*size/box.height) };
  }
  function drag(e) {
    const p = point(e);
    const mode = $('pixelTool').value;
    const code = mode === 'erase' ? 0 : +$('zoneChoice').value;
    if (mode === 'bucket' || mode === 'wand') {
      if (!previous) drawing.fill(p.x,p.y,code,mode === 'wand' ? image.data : null,+$('magicTolerance').value);
    } else drawing.line(previous || p,p,+$('brushSize').value,code);
    previous = p;
    paint();
  }
  function span() {
    const [a,b] = [...pointers.values()];
    return { x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2,
      dist: Math.max(1, Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)) };
  }
  function finish(cancel) {
    if (!drawing) return;
    const changes = drawing.changes();
    drawing = null;
    if (cancel) replay(plane,changes,false);
    else if (changes.length) {
      undo.push({frame,changes});
      if (undo.length > 40) undo.shift();
      redo.length = 0;
      render();
    }
    paint();
  }
  canvas.onpointerdown = e => {
    if (!image || e.button !== 0 || !plane) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    if (pointers.size >= 2) {
      finish(true);
      pinch = { ...span(), zoom, panX:x, panY:y };
      return;
    }
    drawing = new Stroke(plane,automatic,image.width,frame,+$('zoneLock').value);
    previous = null;
    drag(e);
  };
  canvas.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,e);
    if (pinch && pointers.size>=2) {
      const p = span();
      zoom = Math.min(6,Math.max(1,pinch.zoom*p.dist/pinch.dist));
      x = pinch.panX+p.x-pinch.x; y = pinch.panY+p.y-pinch.y;
      transform();
    } else if (drawing) drag(e);
  };
  function lift(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (!pointers.size) {
      pinch = null;
      finish(e.type !== 'pointerup');
    }
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = lift;
  function shift(change) {
    if (drawing) return;
    frame = (frame + change + 30)%30;
    $('pixelFrame').value = frame;
    paint();
  }
  for (const [id,step] of [['pixelPrev',-1],['pixelNext',1]]) $(id).onclick = () => shift(step);
  $('pixelFrame').oninput = e => shift(+e.target.value-frame);
  $('pixelZoom').oninput = e => { zoom=+e.target.value; transform(); };
  for(const id of ['pixelView','zoneChoice','onion']) $(id).onchange = paint;
  $('compare').onpointerdown = e => { e.target.setPointerCapture(e.pointerId); comparing=true;paint(); };
  $('compare').onlostpointercapture = $('compare').onpointerup = () => { comparing=false;paint(); };
  function history(back) {
    if (!image || drawing) return;
    const entry = (back ? undo : redo).pop();
    if (!entry) return;
    replay(plane,entry.changes,!back);
    (back ? redo : undo).push(entry);
    shift(entry.frame-frame);
    render();
  }
  $('pixelUndo').onclick = () => history(true);
  $('pixelRedo').onclick = () => history(false);
  $('saveEdits').onclick = () => {
    if (!image || !plane) return;
    const points = [];
    plane.forEach((id,i) => { if (id) points.push([i,ZONES[id]]); });
    const bytes = new TextEncoder().encode(JSON.stringify({format:'ff-edits-1',key,width:image.width,points}));
    downloadBytes(bytes,state.activeWeapon+'.edits.json','application/json');
  };
  $('loadEdits').onchange = async e => {
    const file = e.target.files[0], target = plane;
    e.target.value = '';
    if (!image || !target || !file) return;
    try {
      const json = JSON.parse(await file.text());
      if (target !== plane || !image || json.key!==key || json.width!==image.width ||
          json.format!=='ff-edits-1' || !Array.isArray(json.points)) throw Error('分区表不匹配 / Sheet mismatch');
      const next = new Uint8Array(plane.length);
      for(const [i,zone] of json.points) {
        if (!Number.isInteger(i) || !automatic[i] || ZONES.indexOf(zone)<1) throw Error('分区像素不匹配 / Invalid pixel');
        next[i] = ZONES.indexOf(zone);
      }
      state.edits[key] = next;
      render();
    } catch(err) {notify(err.message);}
  };
  pane.ontoggle = render;
  $('sheetCanvas').onclick = e => {
    if (!state.rendered) return;
    const box = e.target.getBoundingClientRect();
    const index = Math.floor(6*(e.clientX-box.left)/box.width)+6*Math.floor(5*(e.clientY-box.top)/box.height);
    pane.open = true;
    shift(index-frame);
    render();
    pane.scrollIntoView?.({block:'start'});
  };
  return {refresh};
}
