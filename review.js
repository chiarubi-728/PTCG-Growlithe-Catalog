'use strict';
const catalog=JSON.parse(document.querySelector('#catalog-data').textContent);
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const languageNames={ja:'日文','zh-tw':'繁中',en:'英文'};
const sourceNames={official_ja:'日本官方',official_tw:'繁中官方',tcgcollector:'TCG Collector','early-reviewed':'早期卡面核對','finish-reviewed':'加工卡面核對','print-reviewed':'印刷版本核對'};
const els=Object.fromEntries(['sort','language','species','year-status','scope','query','results','count','empty','sort-note','detail','detail-image','bottom-crop'].map(id=>[id,document.getElementById(id)]));
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const byId=new Map(catalog.cards.map(row=>[row.id,row]));
const groupById=new Map(catalog.groups.map(group=>[group.id,group]));
const imageUpdate=row=>catalog.imageUpdates?.updates?.[row.id];
const displayImage=row=>imageUpdate(row)||row;
function imageUpdateHtml(row){
  const u=imageUpdate(row);if(!u)return '';
  return `<section class="image-update"><h3>主圖已更新 · ${esc(u.provenance.importedAt)}</h3><p>${esc(u.notes)}</p><p>目前主圖：${u.imageVerification.width}×${u.imageVerification.height} · <a href="${esc(u.sourceUrl)}" target="_blank" rel="noopener noreferrer">新圖來源 ↗</a></p><p>${esc(u.yearPolicy)}</p><details class="updated-history"><summary>圖片更新記錄 · 舊圖保留</summary>${u.imageHistory.map(old=>`<p><a href="${esc(old.localImage)}" target="_blank" rel="noopener">舊圖 ${old.imageVerification.width}×${old.imageVerification.height} ↗</a> · <a href="${esc(old.sourceUrl)}" target="_blank" rel="noopener noreferrer">舊圖來源 ↗</a></p>`).join('')}</details></section>`;
}
const printReview=row=>row.source==='print-reviewed'?row:catalog.printIntegration?.existingAnnotations?.[row.id];
const printLabel=row=>row.printLabel||printReview(row)?.printLabel||catalog.finishIntegration?.baseFinishes[row.id]?.printLabel||'';
const scopeFor=row=>row.source==='early-reviewed'?'early':row.source==='finish-reviewed'?'finishes':row.source==='print-reviewed'?'base-prints':'original';
function evidenceHtml(row){
  const p=printReview(row);
  const remaining=imageUpdate(row)?'本卡主圖已更新，原資料與舊圖保留；完整年份另待覆核。':(row.remaining||'既有初版僅補充版本註記，原資料及主圖保留，不重複新增。');
  if(p)return `<h3>Base Set 印刷版本核對</h3><p>${esc(p.printLabel)}</p><p>初版標記：${p.editionMark==='present'?'有':'無'} · 插畫投影：${p.artworkShadow==='present'?'有':'無'}</p><p>已核對的 Wizards 字段：${esc(p.wizardsCopyrightText)}</p><p>${esc(p.copyrightScope)}</p><p>${esc(p.notes)}</p><p>${esc(remaining)}</p><p>核對記錄：${esc(p.provenance.evidenceId)} · 整合：${esc(p.provenance.importedAt)}</p>`;
  if(row.source==='finish-reviewed')return `<h3>加工版本與核對記錄</h3><p>${esc(printLabel(row))}</p><p>${esc(row.notes)}</p><p>${esc(row.remaining)}</p><p>同卡號一般面：${esc(row.provenance.referenceId)}；兩版分列，同插畫分組。</p><p>圖證下載：${esc(row.provenance.retrievedAt)} · 匯入：${esc(row.provenance.importedAt)}</p><p><a href="${esc(byId.get(row.provenance.referenceId).localImage)}" target="_blank" rel="noopener">開啟一般面對照圖 ↗</a></p>`;
  if(row.source!=='early-reviewed')return printLabel(row)?`<h3>卡面加工</h3><p>${esc(printLabel(row))}；同組反閃另列，未覆蓋本圖。</p>`:'';
  return `<h3>版本與核對記錄</h3><p>${esc(row.printLabel||'印刷版本尚未查全')}</p><p>${esc(row.notes)}</p><p>${esc(row.remaining)}</p>${row.imageHistory.length?`<details><summary>圖片更新記錄 · 舊圖保留</summary><p>${esc(row.imageUpdateNotes)}</p>${row.imageHistory.map(old=>`<p><a href="${esc(old.localImage)}" target="_blank" rel="noopener">舊圖 ${old.imageVerification.width}×${old.imageVerification.height} ↗</a></p>`).join('')}</details>`:''}`;
}
const numberText=row=>row.number??'無系列卡號';
const numberPart=row=>String(row.number??'').replace(/^No\.?\s*/i,'').split('/')[0];
const byNumber=(a,b)=>((a.number==null)-(b.number==null))||collator.compare(numberPart(a),numberPart(b))||collator.compare(a.number??'',b.number??'');
const bySet=(a,b)=>collator.compare(a.setCode||a.setName,b.setCode||b.setName)||byNumber(a,b)||collator.compare(a.language,b.language)||(({'1st-edition-shadowless':0,shadowless:1,unlimited:2,'4th-print':3}[printReview(a)?.version]??0)-({'1st-edition-shadowless':0,shadowless:1,unlimited:2,'4th-print':3}[printReview(b)?.version]??0))||collator.compare(a.id,b.id);
const yearValue=row=>row.printedYear.status==='confirmed'?row.printedYear.confirmedYear:row.printedYear.status==='ocr-candidate'?row.printedYear.candidate:null;
function compareRows(a,b,mode){
  if(mode==='number')return byNumber(a,b)||bySet(a,b);
  if(mode==='name')return collator.compare(a.species,b.species)||collator.compare(a.name,b.name)||bySet(a,b);
  if(mode.startsWith('printed-')){const x=yearValue(a),y=yearValue(b);if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;if(x!=null&&y!=null&&x!==y)return mode==='printed-desc'?y-x:x-y;return bySet(a,b);}
  return bySet(a,b);
}
function baselineYearText(row){const y=row.printedYear;if(y.status==='confirmed')return `底部年份：${y.confirmedYear??y.confirmedYears.join('／')}（已目視確認${y.confirmedYear==null?'，多年份':''}）`;if(y.status==='ocr-candidate')return `底部年份：${y.years.join('／')}（OCR 待確認${y.years.length>1?'，多年份':''}）`;return row.source==='print-reviewed'?'完整底部年份：待核對（已辨讀 Wizards 字段）':'底部年份：尚未讀出';}
function yearText(row){return baselineYearText(row)+(imageUpdate(row)?'〔舊圖紀錄；新圖年份尚未回填〕':'');}
function cardHtml(row){
  const y=row.printedYear;
  return `<article data-id="${esc(row.id)}"><button class="art" data-inspect="${esc(row.id)}" aria-label="看圖 ${esc(row.name)} ${esc(numberText(row))}"><img loading="lazy" src="${esc(displayImage(row).localImage)}" alt="${esc(row.name)} ${esc(row.setCode)} ${esc(numberText(row))}"><span class="failed" hidden>本機圖未能載入，請確認 images 資料夾</span></button><span class="badge ${esc(row.language)}">${languageNames[row.language]}</span><h3>${esc(row.name)}</h3><p class="set">${esc(row.setCode||row.setName)}${row.setCode&&row.setName!==row.setCode?' · '+esc(row.setName):''}</p><p class="number">${esc(numberText(row))}</p>${row.source!=='early-reviewed'&&printLabel(row)?`<p class="variant">${esc(printLabel(row))}</p>`:''}${row.source==='early-reviewed'?`<p class="variant">${esc(row.printLabel||(row.editionMark==='absent'?'無初版標記 · 已看圖':'卡面已核對 · 印刷版本未查全'))}</p>${row.number==null?`<p class="small">圖鑑號：No.${esc(row.printedPokedexNumber||'未知')}（非卡號）</p>`:''}<p class="small">早期補查</p>`:''}<p class="small">繪師：${esc(row.artist)}</p><p class="year ${y.status==='confirmed'?'confirmed':y.status==='ocr-candidate'?'candidate':''}">${esc(yearText(row))}</p><p class="small">系列發售年：${row.releaseYear||'尚無來源欄位'}</p><p class="small">${esc(sourceNames[row.source])} · ${esc(row.id.split(':')[1])}</p><button class="inspect" data-inspect="${esc(row.id)}">看圖／底部放大</button><a class="source" href="${esc(row.sourceUrl)}" target="_blank" rel="noopener noreferrer">來源 ↗</a></article>`;
}
function render(){
  const q=els.query.value.trim().toLowerCase(),mode=els.sort.value;
  const cards=catalog.cards.filter(row=>(els.scope.value==='all'||(els.scope.value==='base-prints'?!!printReview(row):scopeFor(row)===els.scope.value))&&(els.language.value==='all'||row.language===els.language.value)&&(els.species.value==='all'||row.species===els.species.value)&&(els['year-status'].value==='all'||row.printedYear.status===els['year-status'].value)&&[row.name,row.species,row.species==='growlithe'?'卡蒂狗':'風速狗',/Hisuian|ヒスイ|洗翠/.test(row.name)?'洗翠':'',row.setName,row.setCode,row.number,row.artist,row.id,row.originalName,printLabel(row),printReview(row)?.version,printReview(row)?.wizardsCopyrightText,row.finish,row.editionMark==='absent'?'無初版標記':'',row.source==='early-reviewed'?'早期補查':row.source==='finish-reviewed'?'加工補查':printReview(row)?'Base Set 版本核對':''].join(' ').toLowerCase().includes(q));
  const groups=new Map();for(const row of cards){if(!groups.has(row.artworkGroupId))groups.set(row.artworkGroupId,[]);groups.get(row.artworkGroupId).push(row);}
  if(mode==='artwork'){
    const sorted=[...groups].sort(([,a],[,b])=>(a[0].species==='growlithe'?0:1)-(b[0].species==='growlithe'?0:1)||bySet([...a].sort(bySet)[0],[...b].sort(bySet)[0]));
    els.results.className='';els.results.innerHTML=sorted.map(([id,rows])=>{const group=groupById.get(id);return `<section class="group" data-group="${esc(id)}"><header class="group-head"><div><h2>${esc(group.label)}</h2><p>${group.members.length>1?'同插畫 · 語言／再版／加工差異分開保留':'本批尚無其他同圖配對'}</p></div><span>${rows.length} / ${group.members.length} 筆</span></header><div class="grid">${rows.sort(bySet).map(cardHtml).join('')}</div></section>`;}).join('');
  }else{els.results.className='grid flat';els.results.innerHTML=cards.sort((a,b)=>compareRows(a,b,mode)).map(cardHtml).join('');}
  els.count.textContent=`${cards.length} / ${catalog.cards.length} 筆 · ${groups.size} 組插畫`;
  els.empty.hidden=cards.length!==0;
  els['sort-note'].textContent=mode.startsWith('printed-')?'含未確認 OCR 候選；未知／多年份未定者置後，不用發售年補值。':mode==='number'?'按卡號分子自然排序；不同系列仍保留，不視為同一張卡。':mode==='artwork'?'跨語言同圖並排，不合併卡片紀錄。':'同排序值以系列、卡號、語言及來源 ID 穩定排列。';
}
let composing=false;els.query.addEventListener('compositionstart',()=>{composing=true;});els.query.addEventListener('compositionend',()=>{composing=false;render();});els.query.addEventListener('input',()=>{if(!composing)render();});
for(const name of ['sort','language','species','year-status','scope'])els[name].addEventListener('change',render);
document.getElementById('reset').addEventListener('click',()=>{els.sort.value='artwork';for(const name of ['language','species','year-status','scope'])els[name].value='all';els.query.value='';render();});
let inspectionId=null;
function drawBottom(){const img=els['detail-image'];if(!img.naturalWidth)return;const canvas=els['bottom-crop'],ctx=canvas.getContext('2d');const y=Math.floor(img.naturalHeight*.82),h=img.naturalHeight-y;canvas.width=img.naturalWidth*3;canvas.height=h*3;ctx.drawImage(img,0,y,img.naturalWidth,h,0,0,canvas.width,canvas.height);}
els['detail-image'].addEventListener('load',drawBottom);
els.results.addEventListener('click',event=>{const button=event.target.closest('[data-inspect]');if(!button)return;const row=byId.get(button.dataset.inspect);inspectionId=row.id;document.getElementById('detail-title').textContent=row.name;document.getElementById('detail-meta').textContent=`${languageNames[row.language]} · ${row.setCode||row.setName} · ${numberText(row)} · ${row.id}`;document.getElementById('detail-year').textContent=yearText(row);document.getElementById('detail-release').textContent=`系列發售年：${row.releaseYear||'未知'}（來源的系列日期，不代替底部年份）`;document.getElementById('detail-evidence').innerHTML=imageUpdateHtml(row)+evidenceHtml(row);document.getElementById('ocr-text').textContent=(imageUpdate(row)?'以下是舊圖的 OCR，並非目前新主圖的辨識結果。\n':'')+(row.printedYear.rawText||'未辨識出文字');document.getElementById('source-link').href=row.sourceUrl;document.getElementById('original-image').href=displayImage(row).localImage;els['bottom-crop'].getContext('2d').clearRect(0,0,els['bottom-crop'].width,els['bottom-crop'].height);els['detail-image'].src=displayImage(row).localImage;els['detail-image'].alt=row.name+' '+numberText(row);els.detail.showModal();if(els['detail-image'].complete)drawBottom();});
document.getElementById('close-detail').addEventListener('click',()=>els.detail.close());
els.detail.addEventListener('close',()=>{const button=[...els.results.querySelectorAll('[data-inspect]')].find(el=>el.dataset.inspect===inspectionId);button?.focus();});
document.addEventListener('error',event=>{const img=event.target;if(img.tagName==='IMG'&&img.closest('article')){img.hidden=true;img.nextElementSibling.hidden=false;}},true);
render();
