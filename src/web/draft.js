const $ = id => document.getElementById(id);
const fields = ['mode','activeWeapon','baseGray','maskId','profileBaseGray','profileMaskId',
  'weaponLayers','headgearLayers','customHeadgear','flatSheets','flatHelmetMask','flatProfile',
  'weaponStyles','camoTexture','profileSlots','edits','extras','sourceCode','seed','weights','colorCount'];

async function store(action, value) {
  const db = await new Promise((resolve,reject)=>{
    const req = indexedDB.open('ff-uniform-studio',1);
    req.onupgradeneeded = () => req.result.createObjectStore('drafts');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx = db.transaction('drafts',action === 'get' ? 'readonly' : 'readwrite');
      const table = tx.objectStore('drafts');
      const op = action === 'put' ? table.put(value,'current') : table[action]('current');
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export function bindDraft(state, meta, restore) {
  let timer, generation = 0;
  const auto = $('autoDraft'), status = $('draftStatus');
  const controls = [...document.querySelectorAll('#panel-studio select, #panel-studio input:not([type=file]), #panel-profile input:not([type=file]), #panel-profile select')]
    .filter(e=>e.id && e !== auto && e.id !== 'pickRecipe' && !e.closest('#library,#editor'));
  const prop = e=>e.type === 'checkbox' ? 'checked' : 'value';
  function cancel() { clearTimeout(timer); generation++; }
  async function run(action) {
    cancel();
    const seq = generation;
    try {
      if (action === 'put') {
        const data = Object.fromEntries(fields.map(k=>[k,state[k]]));
        const values = Object.fromEntries(controls.map(e=>[e.id,e[prop(e)]]));
        const snapshot = {data, values, ...meta()};
        // The folder index and user file handles stay out of the draft.
        data.extras = data.extras.map(({file,...e})=>({...e,file:file.slice(0,file.size,file.type)}));
        await store(action,snapshot);
        if (seq === generation) status.textContent = '已存本机 / Saved · ' + new Date().toLocaleTimeString();
      } else if (action === 'get') {
        const draft = await store(action);
        if (seq !== generation) return;
        if (!draft) { status.textContent = '本机暂无草稿 / No draft'; return; }
        restore(draft,()=>{
          for (const e of controls) if (Object.hasOwn(draft.values,e.id)) e[prop(e)] = draft.values[e.id];
        });
        status.textContent = '已恢复 / Restored';
      } else {
        auto.checked = false;
        await store('delete');
        status.textContent = '已删除 / Deleted';
      }
    } catch {
      auto.checked = false;
      status.textContent = '草稿操作失败，请单独保存配方和修正文件 / Storage unavailable';
    }
  }
  function schedule() {
    cancel();
    if (auto.checked) timer = setTimeout(()=>run('put'),1200);
  }
  $('saveDraft').onclick = ()=>run('put');
  $('restoreDraft').onclick = ()=>run('get');
  $('deleteDraft').onclick = ()=>run('delete');
  auto.onchange = schedule;
  return {schedule,cancel};
}
