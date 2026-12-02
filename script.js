const STORAGE_KEY = 'cad_fraction_calc_v1';
let items = [], saved = [], colNum = 1, editIdx = -1;
const dimIn = document.getElementById('dimIn');
const targetIn = document.getElementById('targetIn');

dimIn.addEventListener('keydown', e => {
  if (e.key === '+' || e.code === 'NumpadAdd' || e.key === 'Enter') {
    e.preventDefault();
    addDim();
  }
});

// 实时保存所有状态到本地浏览器
function syncStorage() {
  const data = {
    items: items,
    saved: saved,
    colNum: colNum,
    targetVal: targetIn.value
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// 页面打开/刷新时自动读取本地存档
function loadStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.items)) items = data.items;
    if (Array.isArray(data.saved)) saved = data.saved;
    if (typeof data.colNum === 'number') colNum = data.colNum;
    if (typeof data.targetVal === 'string') targetIn.value = data.targetVal;
    document.getElementById('colTitle').textContent = '当前：第 ' + colNum + ' 列';
  } catch (e) {
    console.error('读取本地存档失败', e);
  }
}

function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { let t = b; b = a % b; a = t; }
  return a;
}

function fmt16Reduced(num, den) {
  const s = num < 0 ? '-' : '';
  const total16 = Math.round((Math.abs(num) / den) * 16);
  if (total16 === 0) return '0"';
  const g = gcd(total16, 16);
  const n = total16 / g;
  const d = 16 / g;
  const w = Math.floor(n / d);
  const r = n % d;
  if (r === 0) return s + w + '"';
  if (w === 0) return s + r + '/' + d + '"';
  return s + w + ' ' + r + '/' + d + '"';
}

function fmt16Raw(num, den) {
  const s = num < 0 ? '-' : '';
  const t = Math.round((Math.abs(num) / den) * 16);
  return s + Math.floor(t / 16) + ' ' + (t % 16) + '/16"';
}

function parse(str) {
  str = str.replace(/["'“”]/g, '').trim();
  if (!str) return null;
  let s = 1;
  if (str.startsWith('-')) { s = -1; str = str.slice(1).trim(); }
  let m = str.match(/^(\d+)\s+(\d+)\/(\d+)$/) || str.match(/^()(\d+)\/(\d+)$/) || str.match(/^(\d+)()()$/);
  if (!m) return { err: '格式错误，请输入如 18 7/16' };
  let w = parseInt(m.at(1) || 0, 10), n = parseInt(m.at(2) || 0, 10), d = parseInt(m.at(3) || 1, 10);
  if (d === 0) return { err: '分母不能为0' };
  let num = s * (w * d + n);
  return { num, den: d, txt: fmt16Reduced(num, d), recalc: false };
}

function onTargetChange() {
  syncStorage();
  render();
}

function addDim() {
  const err = document.getElementById('err'); err.textContent = '';
  const p = parse(dimIn.value);
  if (!p) return;
  if (p.err) { err.textContent = p.err; return; }
  items.push(p); dimIn.value = ''; editIdx = -1;
  syncStorage(); render(); dimIn.focus();
}

function undoDim() { items.pop(); editIdx = -1; syncStorage(); render(); }
function clearDims() { items = []; editIdx = -1; syncStorage(); render(); }

function sumAll(list) {
  let num = 0, den = 1;
  list.forEach(i => {
    num = num * i.den + i.num * den; den *= i.den;
    let g = gcd(num, den); num /= g; den /= g;
  });
  return { num, den };
}

function recalc(idx) {
  const err = document.getElementById('err'); err.textContent = '';
  const t = parse(targetIn.value);
  if (!t || t.err) { err.textContent = '请先在上方输入框填入正确的锁定目标总长！'; return; }
  let oNum = 0, oDen = 1;
  items.forEach((it, i) => {
    if (i !== idx) {
      oNum = oNum * it.den + it.num * oDen; oDen *= it.den;
      let g = gcd(oNum, oDen); oNum /= g; oDen /= g;
    }
  });
  let nNum = t.num * oDen - oNum * t.den, nDen = t.den * oDen, g = gcd(nNum, nDen);
  nNum /= g; nDen /= g;
  items.forEach((it, i) => it.recalc = (i === idx));
  items.at(idx).num = nNum; items.at(idx).den = nDen;
  items.at(idx).txt = fmt16Reduced(nNum, nDen);
  editIdx = -1; syncStorage(); render();
}

function startEdit(idx) { editIdx = idx; render(); }
function saveEdit(idx, val) {
  const err = document.getElementById('err'); err.textContent = '';
  const p = parse(val);
  if (p && !p.err) { items[idx] = p; }
  else if (p && p.err) { err.textContent = p.err; return; }
  editIdx = -1; syncStorage(); render();
}

function render() {
  const s = sumAll(items);
  document.getElementById('resSimple').textContent = items.length ? fmt16Reduced(s.num, s.den) : '0"';
  document.getElementById('res16').textContent = items.length ? fmt16Raw(s.num, s.den) : '0 0/16"';
  const t = parse(targetIn.value), dLine = document.getElementById('diffLine');
  if (t && !t.err) {
    dLine.style.display = 'flex';
    let dNum = t.num * s.den - s.num * t.den, dDen = t.den * s.den;
    document.getElementById('resDiff').textContent = dNum === 0 ? '0" (完全吻合)' : (dNum > 0 ? '还差 ' : '超出 ') + fmt16Reduced(Math.abs(dNum), dDen);
    document.getElementById('resDiff').style.color = dNum === 0 ? '#3fb950' : '#ff7b72';
  } else dLine.style.display = 'none';

  const box = document.getElementById('chainBox'); box.innerHTML = '';
  items.forEach((it, i) => {
    const row = document.createElement('div'); row.className = 'seg-row';

    const btnEdit = document.createElement('button');
    btnEdit.className = 'side-btn btn-edit';
    btnEdit.textContent = editIdx === i ? '确定' : '改';
    btnEdit.onclick = () => {
      if (editIdx === i) saveEdit(i, document.getElementById('ed_' + i).value);
      else startEdit(i);
    };

    const seg = document.createElement('div');
    seg.className = 'seg' + (it.recalc ? ' recalc' : '');
    seg.innerHTML = '<div class="v-line"></div>';
    if (editIdx === i) {
      const inp = document.createElement('input');
      inp.id = 'ed_' + i; inp.className = 'edit-inline';
      inp.value = it.txt.replace('"', '');
      inp.onkeydown = e => {
        if (e.key === '+' || e.code === 'NumpadAdd' || e.key === 'Enter') {
          e.preventDefault();
          saveEdit(i, inp.value);
        }
      };
      seg.appendChild(inp);
      setTimeout(() => { inp.focus(); inp.select(); }, 10);
    } else {
      const sp = document.createElement('span'); sp.className = 'dim-txt'; sp.textContent = it.txt;
      seg.appendChild(sp);
    }
    const del = document.createElement('span'); del.className = 'seg-del'; del.textContent = '✕';
    del.onclick = () => { items.splice(i, 1); editIdx = -1; syncStorage(); render(); };
    seg.appendChild(del);

    const btnSub = document.createElement('button');
    btnSub.className = 'side-btn btn-sub';
    btnSub.textContent = '减';
    btnSub.title = '目标总长减去其余分段';
    btnSub.onclick = () => recalc(i);

    row.appendChild(btnEdit); row.appendChild(seg); row.appendChild(btnSub);
    box.appendChild(row);
  });
}

function saveCol() {
  if (!items.length) return;
  const s = sumAll(items);
  saved.push({ num: colNum++, simple: fmt16Reduced(s.num, s.den), s16: fmt16Raw(s.num, s.den), list: JSON.parse(JSON.stringify(items)) });
  document.getElementById('colTitle').textContent = '当前：第 ' + colNum + ' 列';
  items = []; editIdx = -1;
  syncStorage(); render(); renderSaved(); dimIn.focus();
}

function clearAllSaved() {
  if (!saved.length) return;
  if (confirm('确定要清空右侧所有已保存的历史列吗？（列号也会重置为第 1 列）')) {
    saved = [];
    colNum = 1;
    document.getElementById('colTitle').textContent = '当前：第 1 列';
    syncStorage(); renderSaved();
  }
}

function renderSaved() {
  const box = document.getElementById('savedBox'); box.innerHTML = '';
  saved.forEach((c, idx) => {
    const col = document.createElement('div'); col.className = 'saved-col';
    col.innerHTML = '<div style="font-size:12px;color:#888">第 ' + c.num + ' 列</div><div class="sum-tag">Σ ' + c.simple + '</div>';
    c.list.forEach(it => {
      const seg = document.createElement('div'); seg.className = 'seg' + (it.recalc ? ' recalc' : '');
      seg.innerHTML = '<div class="v-line"></div><span class="dim-txt">' + it.txt + '</span>';
      col.appendChild(seg);
    });
    const del = document.createElement('button'); del.className = 'btn-gray'; del.textContent = '删除此列';
    del.style.marginTop = '10px'; del.style.fontSize = '11px';
    del.onclick = () => { saved.splice(idx, 1); syncStorage(); renderSaved(); };
    col.appendChild(del); box.appendChild(col);
  });
}

// 启动时自动恢复本地数据并渲染界面
loadStorage();
render();
renderSaved();
