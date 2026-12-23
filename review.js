'use strict';
const catalog=JSON.parse(document.querySelector('#catalog-data').textContent);
const cameoCards=JSON.parse(document.getElementById('cameo-data').textContent).cards;
const pendingDataNode=document.querySelector('#pending-data');
const pendingCards=pendingDataNode?JSON.parse(pendingDataNode.textContent).cards:[];
const pendingById=new Map(pendingCards.map(row=>[row.id,row]));
const teachingNode=document.querySelector('#teaching-card-data');
const teachingData=teachingNode?.textContent?JSON.parse(teachingNode.textContent):{annotations:{}};
const teachingReview=row=>teachingData.annotations[row.id];
let activeView='catalog';
const modernFinishNode=document.querySelector('#modern-finish-data');
const modernFinishData=modernFinishNode?JSON.parse(modernFinishNode.textContent):{annotations:{}};
const modernReview=row=>modernFinishData.annotations[row.id];
const modernFilter=document.getElementById('modern-finish');
const baseFinishReview=row=>catalog.eraFinishIntegration?.baseFinishes?.[row.id]??catalog.finishIntegration?.baseFinishes?.[row.id];
function matchesFinish(row){
  const value=modernFilter?.value||'all';
  if(value==='all')return true;

  const variant=row.source==='variant-reviewed'||row.source==='finish-reviewed';
  const finish=modernReview(row)?.finish??baseFinishReview(row)?.finish??(variant?row.finish:null);
  // A stamp is independent of the foil pattern. An unknown foil alone is not a review.
  const pattern=finish==='reverse-holo-stamped'?'reverse-holo':finish;
  const stamped=finish==='reverse-holo-stamped'||(variant&&!!row.stamp);
  const reviewed=stamped||Boolean(pattern&&pattern!=='unreviewed');
  if(value==='reviewed')return reviewed;
  if(value==='unreviewed')return !reviewed;
  return value==='stamped'?stamped:pattern===value;
}
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const languageNames={ja:'日文','zh-tw':'繁中',en:'英文','zh-hans':'簡中'};
const sourceNames={official_ja:'日本官方',official_tw:'繁中官方',tcgcollector:'TCG Collector','early-reviewed':'早期卡面核對','finish-reviewed':'加工卡面核對','print-reviewed':'印刷版本核對','variant-reviewed':'版本卡面核對'};
const els=Object.fromEntries(['sort','language','species','year-status','scope','query','results','count','empty','sort-note','detail','bottom-crop'].map(id=>[id,document.getElementById(id)]));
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
const printLabel=row=>teachingReview(row)?.label||row.printLabel||printReview(row)?.printLabel||modernReview(row)?.label||baseFinishReview(row)?.printLabel||'';
function variantStatusText(row){
  const label=printLabel(row);
  if(row.source!=='variant-reviewed'||!row.stamp||row.finish!=='unreviewed')return label;
  return [label,'印章已確認，閃面待核'].filter(Boolean).join(' · ');
}
const scopeFor=row=>row.imagePolicy==='source-link-only'?'sources':row.source==='early-reviewed'?'early':['finish-reviewed','variant-reviewed'].includes(row.source)?'finishes':row.source==='print-reviewed'?'base-prints':'original';
function evidenceHtml(row){
  const teaching=teachingReview(row);
  if(teaching)return `<h3>教學卡核對</h3><p>${esc(teaching.observation)}</p><p>${esc(teaching.rulesNote)}</p><p>來源目錄序號：${esc(teaching.sourceCatalogNumber)}。${esc(teaching.numberPolicy)}</p><p>這張卡早已收錄，本次補標示並更正重複待辦，沒有新增相同卡片。</p><p>核對日期：${esc(teaching.reviewDate)}</p>`;
  if(row.source==='variant-reviewed')return `<h3>版本與核對記錄</h3><p>${esc(variantStatusText(row))}</p><p>${esc(row.notes)}</p><p>${esc(row.remaining)}</p><p>${esc(row.imageQuality.notes)}</p><p>同卡號既有版本：${esc(row.provenance.referenceId)}；分開收錄，不覆蓋原圖。</p><p>匯入：${esc(row.provenance.importedAt)}；系列發售日沿用原卡資料，不當作本版本發售日。</p><p><a href="${esc(byId.get(row.provenance.referenceId).localImage)}" target="_blank" rel="noopener">開啟既有版本對照圖 ↗</a></p>`;
  const m=modernReview(row);
  if(m)return `<h3>現代加工核對</h3><p>${esc(m.label)} · ${esc(m.observation)}</p><p>判讀綁定本張來源圖，核對日期 ${esc(m.reviewDate)}；只補標示，未新增卡片。其他加工是否存在仍需個別查證。</p><p>圖片SHA-256：${esc(m.imageSha256)}</p>`;
  const p=printReview(row);
  const remaining=imageUpdate(row)?'本卡主圖已更新，原資料與舊圖保留；完整年份另待覆核。':(row.remaining||'既有初版僅補充版本註記，原資料及主圖保留，不重複新增。');
  if(p)return `<h3>Base Set 印刷版本核對</h3><p>${esc(p.printLabel)}</p><p>初版標記：${p.editionMark==='present'?'有':'無'} · 插畫投影：${p.artworkShadow==='present'?'有':'無'}</p><p>已核對的 Wizards 字段：${esc(p.wizardsCopyrightText)}</p><p>${esc(p.copyrightScope)}</p><p>${esc(p.notes)}</p><p>${esc(remaining)}</p><p>核對記錄：${esc(p.provenance.evidenceId)} · 整合：${esc(p.provenance.importedAt)}</p>`;
  if(row.source==='finish-reviewed')return `<h3>加工版本與核對記錄</h3><p>${esc(printLabel(row))}</p><p>${esc(row.notes)}</p><p>${esc(row.remaining)}</p><p>同卡號一般面：${esc(row.provenance.referenceId)}；兩版分列，同插畫分組。</p><p>圖證下載：${esc(row.provenance.retrievedAt)} · 匯入：${esc(row.provenance.importedAt)}</p><p><a href="${esc(byId.get(row.provenance.referenceId).localImage)}" target="_blank" rel="noopener">開啟一般面對照圖 ↗</a></p>${row.imageHistory?.length?`<details class="finish-history"><summary>圖片更新記錄 · 舊圖保留（同版本）</summary>${row.imageHistory.map(old=>`<p><a href="${esc(old.localImage)}" target="_blank" rel="noopener">舊圖 ${old.imageVerification.width}×${old.imageVerification.height} ↗</a> · <a href="${esc(old.sourceUrl)}" target="_blank" rel="noopener noreferrer">舊圖來源 ↗</a></p>`).join('')}</details>`:''}`;
  if(row.source!=='early-reviewed')return printLabel(row)?`<h3>卡面加工</h3><p>${esc(printLabel(row))}；同組反閃另列，未覆蓋本圖。</p>`:'';
  return `<h3>版本與核對記錄</h3><p>${esc(row.printLabel||'印刷版本尚未查全')}</p><p>${esc(row.notes)}</p><p>${esc(row.remaining)}</p>${row.imageHistory.length?`<details><summary>圖片更新記錄 · 舊圖保留</summary><p>${esc(row.imageUpdateNotes)}</p>${row.imageHistory.map(old=>`<p><a href="${esc(old.localImage)}" target="_blank" rel="noopener">舊圖 ${old.imageVerification.width}×${old.imageVerification.height} ↗</a></p>`).join('')}</details>`:''}`;
}
const printedNumber=row=>teachingReview(row)?null:row.number;
const numberText=row=>teachingReview(row)?'無印刷卡號':row.number??'無系列卡號';
const numberPart=row=>String(printedNumber(row)??'').replace(/^No\.?\s*/i,'').split('/')[0];
const byNumber=(a,b)=>((printedNumber(a)==null)-(printedNumber(b)==null))||collator.compare(numberPart(a),numberPart(b))||collator.compare(printedNumber(a)??'',printedNumber(b)??'');
const bySet=(a,b)=>collator.compare(a.setCode||a.setName,b.setCode||b.setName)||byNumber(a,b)||collator.compare(a.language,b.language)||(({'1st-edition-shadowless':0,shadowless:1,unlimited:2,'4th-print':3}[printReview(a)?.version]??0)-({'1st-edition-shadowless':0,shadowless:1,unlimited:2,'4th-print':3}[printReview(b)?.version]??0))||Number(a.source==='finish-reviewed')-Number(b.source==='finish-reviewed')||collator.compare(a.id,b.id);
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
  if(row.imagePolicy==='source-link-only')return sourceCardHtml(row);
  const variant=variantStatusText(row)||(row.source==='early-reviewed'?(row.editionMark==='absent'?'無初版標記':'版本尚待核對'):'');
  return `<article data-id="${esc(row.id)}"><button class="art" data-inspect="${esc(row.id)}" aria-label="看圖 ${esc(row.name)} ${esc(numberText(row))}"><img loading="lazy" src="${esc(displayImage(row).localImage)}" alt="${esc(row.name)} ${esc(row.setCode)} ${esc(numberText(row))}"></button><span class="badge ${esc(row.language)}">${languageNames[row.language]}</span><h3>${esc(row.name)}</h3><p class="set">${esc(row.setCode||row.setName)}</p><p class="number">${esc(numberText(row))}</p>${variant?`<p class="variant">${esc(variant)}</p>`:''}<button class="inspect" data-inspect="${esc(row.id)}">查看卡片</button></article>`;
}
// All views search the same aliases. Keep the original spelling for partial name searches.
const speciesNames={
  growlithe:['卡蒂狗','ガーディ','growlithe'],
  arcanine:['風速狗','ウインディ','arcanine']
};
const hisuiNames=['洗翠','ヒスイ','hisuian'];
const normalizeSearch=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');

function indexCard(row,pending){
  const name=normalizeSearch(row.name);
  const aliases=speciesNames[row.species]??[];
  const hisuian=hisuiNames.some(form=>name.includes(form)||row.featuredName?.includes(form));
  const suffix=name.match(/(?:arcanine|風速狗|ウインディ|ウィンディ) *(v|ex|break|g)(?:$|\[)/)?.[1]??'';
  const fields=[row.name,row.species,row.setCode,row.number,numberText(row)];
  aliases.forEach((alias,i)=>{
    fields.push(alias+suffix);
    if(hisuian)fields.push(hisuiNames[i]+alias+suffix);
  });
  if(row.collectionKind==='cameo'){
    fields.push(...row.nameAliases,row.featuredName,'客串','cameo',row.half==='right'?'右半':'');
  }
  if(row.imagePolicy==='source-link-only')fields.push('僅附來源','加工待核');
  if(pending){
    fields.push(row.variant,row.issue);
  }else{
    const print=printReview(row);
    fields.push(row.setName,row.artist,row.originalName,printLabel(row),
      print?.version,print?.wizardsCopyrightText,row.finish,
      row.editionMark==='absent'?'無初版標記':'',
      row.source==='early-reviewed'?'早期補查':row.source==='finish-reviewed'?'加工補查':print?'Base Set 版本核對':'');
  }

  // Compact within a field only. A space between digit runs ("3 2023") must survive.
  const values=fields.map(normalizeSearch).filter(Boolean);
  const compact=values.map(value=>value.replace(/(\D) /g,'$1').replace(/ (?=\D)/g,''));
  // Allow catalog IDs as text, but their internal numbers are not card or set numbers.
  if(!pending)compact.push(normalizeSearch(row.id));
  return {
    values,fields:compact,
    numbers:new Set(values.flatMap(value=>value.match(/\d+/g)??[])),
    setCode:normalizeSearch(row.setCode),
    number:normalizeSearch(row.number)
  };
}

const searchIndex=new Map();
for(const row of catalog.cards)searchIndex.set(row,indexCard(row,false));
for(const row of cameoCards)searchIndex.set(row,indexCard(row,false));
for(const row of pendingCards)searchIndex.set(row,indexCard(row,true));

function searchFilter(query){
  const text=normalizeSearch(query).replace(/ウィンディ/g,'ウインディ')
    .replace(/(\d) *\/ *(?=\d)/g,'$1/').replace(/no\. +(?=\d)/g,'no.')
    .replace(/(arcanine|風速狗|ウインディ) (v|ex|break|g)(?= |$)/g,'$1$2');
  if(!text)return ()=>true;
  const tokens=text.split(' ');
  // Preserve literal prefixes such as "Scarlet & Violet 15" inside a single field.
  const literalPrefix=/^\D.* \d+$/.test(text);
  return row=>{
    const {values,fields,numbers,setCode,number}=searchIndex.get(row);
    if(literalPrefix&&values.some(value=>value.includes(text)))return true;
    return tokens.every((token,i)=>{
      // "2 059" can match SV2 but not 2023. Allow a partial card number after its set code.
      if(tokens.length>1&&/^\d+$/.test(token)){
        return numbers.has(token)||(tokens[i-1]===setCode&&number.startsWith(token));
      }
      return fields.some(field=>field.includes(token));
    });
  };
}

function render(){
  if(activeView==='cameo')return renderCameo();
  if(activeView==='pending')return renderPending();
  const matchesSearch=searchFilter(els.query.value),mode=els.sort.value;
  const cards=catalog.cards.filter(row=>(els.scope.value==='all'||(els.scope.value==='teaching'?!!teachingReview(row):els.scope.value==='base-prints'?!!printReview(row):els.scope.value==='era-finishes'?catalog.eraFinishIntegration.adopted.some(r=>r.id===row.id):scopeFor(row)===els.scope.value))&&(els.language.value==='all'||row.language===els.language.value)&&(els.species.value==='all'||row.species===els.species.value)&&(els['year-status'].value==='all'||row.printedYear.status===els['year-status'].value)&&matchesSearch(row))
    .filter(matchesFinish);
  const groups=new Map();for(const row of cards){if(!groups.has(row.artworkGroupId))groups.set(row.artworkGroupId,[]);groups.get(row.artworkGroupId).push(row);}
  if(mode==='artwork'){
    const sorted=[...groups].sort(([,a],[,b])=>(a[0].species==='growlithe'?0:1)-(b[0].species==='growlithe'?0:1)||bySet([...a].sort(bySet)[0],[...b].sort(bySet)[0]));
    els.results.className='';
    els.results.innerHTML=sorted.map(([id,rows])=>{
      const group=groupById.get(id),total=group.members.length;
      // Artwork descriptions are shared. A set or card number identifies one member only.
      const representative=total>1&&group.members.some(memberId=>{
        const card=byId.get(memberId);
        return (card?.number&&group.label.endsWith(' '+card.number))||
          (card?.setName&&group.label.endsWith(' · '+card.setName));
      });
      const title=teachingReview(rows[0])
        ?(rows[0].species==='growlithe'?'卡蒂狗':'風速狗')+' · My First Battle 教學卡'
        :group.label+(representative?'（代表版本）':'');
      return `<section class="group" data-group="${esc(id)}"><header class="group-head">
        <div><h2>${esc(title)}</h2>${total>1?'<p>同一張插畫的不同語言與版本</p>':''}</div>
        <span>符合 ${rows.length} 張／同圖共 ${total} 張</span>
      </header><div class="grid">${rows.sort(bySet).map(cardHtml).join('')}</div></section>`;
    }).join('');
  }else{els.results.className='grid flat';els.results.innerHTML=cards.sort((a,b)=>compareRows(a,b,mode)).map(cardHtml).join('');}
  els.count.textContent=`找到 ${cards.length} 張卡片`;
  els.empty.hidden=cards.length!==0;
  els['sort-note'].textContent=mode.startsWith('printed-')?'年份排序包含尚待確認的辨識結果；未知年份排在最後。':'';
}
let composing=false;els.query.addEventListener('compositionstart',()=>{composing=true;});els.query.addEventListener('compositionend',()=>{composing=false;render();});els.query.addEventListener('input',()=>{if(!composing)render();});
for(const name of ['sort','language','species','year-status','scope'])els[name].addEventListener('change',render);
modernFilter?.addEventListener('change',render);
document.getElementById('reset').addEventListener('click',()=>{els.sort.value='artwork';for(const name of ['language','species','year-status','scope'])els[name].value='all';if(modernFilter)modernFilter.value='all';els.query.value='';render();});
// Each attempt owns a fresh image. A detached image cannot deliver a late
// load/error to the document's capture listeners, even for an identical URL.
function replaceImage(old,alt){
  const img=new Image();
  if(old.id)img.id=old.id;
  img.alt=alt;
  img.hidden=true;
  old.replaceWith(img);
  return img;
}

function updateCrop(img){
  const canvas=els['bottom-crop'];
  canvas.hidden=canvas.previousElementSibling.hidden=!img;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(!img)return;
  const y=Math.floor(img.naturalHeight*.82),h=img.naturalHeight-y;
  canvas.width=img.naturalWidth*3;
  canvas.height=h*3;
  ctx.drawImage(img,0,y,img.naturalWidth,h,0,0,canvas.width,canvas.height);
}

function setDialogImage(id,src,alt=''){
  const old=document.getElementById(id);
  if(id==='detail-image')updateCrop(null);
  if(old.nextElementSibling?.matches('.failed'))old.nextElementSibling.remove();
  const img=replaceImage(old,src?alt:'');
  if(src)img.src=src;
}

function retryImage(event){
  const button=event.currentTarget;
  if(button.getAttribute('aria-disabled')==='true')return;
  const panel=button.parentElement,host=panel.previousElementSibling;
  const old=host.matches('img')?host:host.querySelector('img');
  const src=old.getAttribute('src');
  if(!src)return;
  button.setAttribute('aria-disabled','true');
  panel.querySelector('[role="status"]').textContent='圖片載入中…';
  const img=replaceImage(old,old.alt);
  // Issue one request in a new task. Closing or re-rendering cancels the intent.
  setTimeout(()=>{
    const dialog=img.closest('dialog');
    if(img.isConnected&&(!dialog||dialog.open))img.src=src;
  },0);
}

function imageResult(event){
  const img=event.target;
  if(!img.matches?.('.art > img, #detail-image, #pending-image')||!img.getAttribute('src'))return;
  const dialog=img.closest('dialog');
  if(dialog&&!dialog.open)return;
  const host=dialog?img:img.parentElement;
  const loaded=event.type==='load'&&img.naturalWidth>0;
  if(img.id==='detail-image')updateCrop(loaded?img:null);
  let panel=host.nextElementSibling;
  if(!panel?.matches('.failed'))panel=null;
  const focused=host===document.activeElement||panel?.contains(document.activeElement);
  host.hidden=img.hidden=!loaded;
  if(loaded){
    panel?.remove();
    if(focused){
      if(dialog)img.tabIndex=-1;
      host.focus({preventScroll:true});
    }
    return;
  }

  if(!panel){
    panel=document.createElement('div');
    panel.className='failed';
    panel.innerHTML='<span role="status"></span><button type="button" class="retry-image">重試載入</button>';
    const retry=panel.querySelector('button');
    retry.setAttribute('aria-label','重試載入 '+img.alt);
    retry.addEventListener('click',retryImage);
    host.after(panel);
  }
  panel.querySelector('[role="status"]').textContent='圖片未能載入';
  const retry=panel.querySelector('button');
  retry.removeAttribute('aria-disabled');
  if(focused)retry.focus({preventScroll:true});
}
document.addEventListener('error',imageResult,true);
document.addEventListener('load',imageResult,true);

function closeImageView(dialog,id,opener){
  // A queued close event can arrive after the next card has already opened.
  if(dialog.open)return;
  setDialogImage(id,null);
  if(opener?.isConnected){
    (opener.hidden?opener.parentElement.querySelector('.inspect'):opener)?.focus();
  }
}

let inspectionButton=null;
els.results.addEventListener('click',event=>{const button=event.target.closest('[data-inspect]');if(!button)return;const row=byId.get(button.dataset.inspect);inspectionButton=button;document.getElementById('detail-records').open=false;document.getElementById('detail-title').textContent=row.name;document.getElementById('detail-meta').textContent=[languageNames[row.language],row.setCode||row.setName,numberText(row),variantStatusText(row)].filter(Boolean).join(' · ');document.getElementById('detail-year').textContent=yearText(row);document.getElementById('detail-release').textContent=`系列發售年：${row.releaseYear||'未知'}（來源的系列日期，不代替底部年份）`;document.getElementById('detail-evidence').innerHTML=imageUpdateHtml(row)+evidenceHtml(row);document.getElementById('ocr-text').textContent=(imageUpdate(row)?'以下是舊圖的 OCR，並非目前新主圖的辨識結果。\n':'')+(row.printedYear.rawText||'未辨識出文字');document.getElementById('source-link').href=row.sourceUrl;document.getElementById('original-image').href=displayImage(row).localImage;setDialogImage('detail-image',displayImage(row).localImage,row.name+' '+numberText(row));els.detail.showModal();});
document.getElementById('close-detail').addEventListener('click',()=>els.detail.close());
els.detail.addEventListener('close',()=>closeImageView(els.detail,'detail-image',inspectionButton));
// Link only the four reviewed references. A shared illustration alone is insufficient.
const pendingRefIds=new Map([
  ['pending:question-zh-tw-S10a-033-071-poke-ball','official_tw:6399'],
  ['pending:question-ja-S10a-033-071-poke-ball','official_ja:41552'],
  ['pending:question-ja-S12a-070-172-textured-mirror','official_ja:42331'],
  ['pending:question-zh-tw-S12a-070-172-textured-mirror','official_tw:7294']
]);

function verifiedReference(row){
  const ref=byId.get(pendingRefIds.get(row.id));
  if(!ref||!row.referenceOnly||ref.language!==row.language||ref.setCode!==row.setCode||
     ref.number!==row.number||ref.sourceUrl!==row.sourceUrl||ref.localImage!==row.localImage||
     displayImage(ref).localImage!==row.localImage)return null;
  const review=modernReview(ref);
  if(review?.finish!=='standard-holo'||!review.label||review.sourceUrl!==ref.sourceUrl||
     !/^[a-f0-9]{64}$/.test(row.imageSha256)||row.imageSha256!==ref.imageVerification?.sha256||
     row.imageSha256!==review.imageSha256)return null;
  return review;
}

function pendingImageMeta(row){
  const status=row.kind==='version'?'待查版本是否存在、閃面種類均待核。':'';
  if(!row.localImage)return {caption:'',note:'目前尚未取得可用卡圖。'+status};
  if(row.kind==='version'){
    const review=verifiedReference(row);
    if(review){
      const caption=review.label+'參考圖';
      return {caption,note:`下圖是${caption}，取自已收錄的官方卡圖，非該待查版本。${status}`};
    }
    return {caption:'既有版本參考圖',note:'既有版本參考圖，是否為該版本實圖待核。'+status};
  }
  if(row.referenceOnly)return {caption:'來源示意圖',note:'這張是來源示意圖，是否為該版本實圖待核，仍需能確認加工的實卡照片。'};
  if(!['photo','organize'].includes(row.kind))return {caption:'參考圖',note:'是否為該版本實圖待核。'};
  return {caption:'',note:''};
}

function pendingImageAlt(row,caption){
  return caption?`${row.name} · ${caption}（待查：${row.variant}）`:`${row.name} ${row.variant}`;
}

const pendingKindLabels={organize:'資料整理中',photo:'待補照片',version:'版本待確認',scope:'收錄範圍待確認'};
function pendingCardHtml(row){
  const {caption}=pendingImageMeta(row);
  const alt=pendingImageAlt(row,caption);
  return `<article class="pending-card" data-id="${esc(row.id)}"><button class="art ${row.localImage?'':'placeholder'}" data-pending="${esc(row.id)}" aria-label="查看 ${esc(alt)} 的待確認事項">${row.localImage?`<img loading="lazy" src="${esc(row.localImage)}" alt="${esc(alt)}">`:'<span>尚待補圖</span>'}</button>${caption?`<p class="reference-caption">${esc(caption)}</p>`:''}<span class="badge ${esc(row.language)}">${languageNames[row.language]}</span><h3>${esc(row.name)}</h3><p class="set">${esc(row.setCode)}${row.number?' · '+esc(row.number):''}</p><p class="variant">${row.kind==='version'?'待查：':''}${esc(row.variant)}</p><span class="pending-tag status-${esc(row.kind)}">${esc(pendingKindLabels[row.kind]||'待確認')}</span><p class="issue">${esc(row.issue)}</p><button class="inspect" data-pending="${esc(row.id)}">查看卡片</button></article>`;
}
// Link-only records have no image request, crop or retry controls.
function sourceCardHtml(row){
  const cameo=row.collectionKind==='cameo';
  const feature=cameo?'<p class="feature">客串 · '+esc(row.featuredName)+'</p>':'';
  const caveat=row.caveat?'<p class="variant">英文官方卡表待複核</p>':'';
  return `<article class="source-card" data-id="${esc(row.id)}">
    <span class="badge ${esc(row.language)}">${languageNames[row.language]}</span>
    <h3>${esc(row.name)}${row.half==='right'?'（右半）':''}</h3>
    <p class="number">${esc(row.setCode||row.setName)} · ${esc(numberText(row))}</p>${feature}
    <p class="set">${esc(row.artist)}</p>
    <p class="source-note">僅附來源 · 未收錄圖片<br>加工待核</p>${caveat}
    <button type="button" class="inspect" data-source-card="${esc(row.id)}" aria-haspopup="dialog">查看資料與來源</button>
  </article>`;
}

const sourceRows=new Map([...catalog.cards,...cameoCards]
  .filter(row=>row.imagePolicy==='source-link-only').map(row=>[row.id,row]));
function openSourceRecord(event){
  const button=event.target.closest('[data-source-card]');
  if(!button)return;
  const row=sourceRows.get(button.dataset.sourceCard);
  const links=row.evidence.filter(([,url])=>url.startsWith('https://')).map(([label,url])=>
    `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`).join('');
  document.getElementById('source-title').textContent=row.name+(row.half==='right'?'（右半）':'');
  document.getElementById('source-content').innerHTML=`
    <p>${languageNames[row.language]} · ${esc(row.setCode||row.setName)} ${esc(numberText(row))}</p>
    <p class="muted">${row.setCode&&row.setName!==row.setCode?esc(row.setName)+' · ':''}繪師 ${esc(row.artist)}</p>
    ${row.featuredName?'<p class="feature">插畫客串 · '+esc(row.featuredName)+'</p>':''}
    <p>${esc(row.identityNote)}</p>
    ${row.caveat?'<p class="issue-summary">'+esc(row.caveat)+'</p>':''}
    <p class="source-note">僅提供外部來源，未收錄圖片。閃面及印刷加工待核。</p>
    <h3>核對來源</h3><ul>${links}</ul>
    <p class="small">${esc(row.verifiedOn)} 依卡表或資料庫文字核對，連結需網路。</p>`;
  document.getElementById('source-detail').showModal();
}
els.results.addEventListener('click',openSourceRecord);
document.getElementById('cameo-results').addEventListener('click',openSourceRecord);

function renderCameo(){
  const match=searchFilter(els.query.value),mode=els.sort.value;
  const cards=cameoCards.filter(row=>(els.language.value==='all'||row.language===els.language.value)&&
    (els.species.value==='all'||row.species===els.species.value)&&match(row));
  const host=document.getElementById('cameo-results');
  if(mode==='artwork'){
    const groups=new Map();
    for(const row of cards){
      if(!groups.has(row.cameoGroup))groups.set(row.cameoGroup,[]);
      groups.get(row.cameoGroup).push(row);
    }
    host.className='';
    host.innerHTML=[...groups].map(([key,rows])=>{
      const total=cameoCards.filter(row=>row.cameoGroup===key).length;
      const title=rows[0].nameAliases[2]+(rows[0].half==='right'?'（右半）':'');
      return `<section class="group"><header class="group-head"><h2>${esc(title)}</h2>
        <span>符合 ${rows.length} 張／同圖共 ${total} 張</span></header>
        <div class="grid">${rows.sort(bySet).map(sourceCardHtml).join('')}</div></section>`;
    }).join('');
  }else{
    host.className='grid flat';
    host.innerHTML=cards.sort((a,b)=>compareRows(a,b,mode)).map(sourceCardHtml).join('');
  }
  els.count.textContent=`找到 ${cards.length} 張客串卡片`;
  els.empty.hidden=!cards.length;
  els['sort-note'].textContent=mode.startsWith('printed-')?'客串卡底部年份尚未確認，依系列與卡號排列。':'';
}

function renderPending(){
  const matchesSearch=searchFilter(els.query.value),mode=els.sort.value,host=document.getElementById('pending-results');
  const cards=pendingCards.filter(row=>(els.language.value==='all'||row.language===els.language.value)&&(els.species.value==='all'||row.species===els.species.value)&&matchesSearch(row));
  if(mode==='artwork'){
    const groups=new Map();for(const row of cards){const key=row.artworkGroupId||row.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
    host.className='grid flat';host.innerHTML=[...groups].sort(([,a],[,b])=>Number(a[0].kind==='scope')-Number(b[0].kind==='scope')||Number(a[0].species==='arcanine')-Number(b[0].species==='arcanine')||bySet(a[0],b[0])).flatMap(([,rows])=>rows.sort(bySet)).map(pendingCardHtml).join('');
  }else{host.className='grid flat';host.innerHTML=cards.sort((a,b)=>compareRows(a,b,mode)).map(pendingCardHtml).join('');}
  els.count.textContent=`${cards.length} 張卡片待確認`;els.empty.hidden=cards.length!==0;els['sort-note'].textContent='';
}
const views=['catalog','cameo','pending'];
function changeView(view,updateHash=false){
  activeView=views.includes(view)?view:'catalog';
  for(const name of views){
    const selected=name===activeView,tab=document.getElementById(name+'-tab');
    document.getElementById(name+'-panel').hidden=!selected;
    tab.setAttribute('aria-selected',String(selected));
    tab.tabIndex=selected?0:-1;
    if(!selected)document.getElementById(name==='catalog'?'results':name+'-results').replaceChildren();
  }
  for(const id of ['scope','year-status','modern-finish'])document.getElementById(id).closest('label').hidden=activeView!=='catalog';
  document.querySelector('.advanced-filters .small').hidden=activeView!=='catalog';
  if(updateHash)history.replaceState(null,'','#'+activeView);
  render();
}
if(pendingDataNode){
  for(const [i,name] of views.entries()){
    const tab=document.getElementById(name+'-tab');
    tab.addEventListener('click',()=>changeView(name,true));
    tab.addEventListener('keydown',event=>{
      const targets={Home:0,End:views.length-1,ArrowLeft:(i+views.length-1)%views.length,ArrowRight:(i+1)%views.length};
      const target=views[targets[event.key]];
      if(!target)return;
      event.preventDefault();
      changeView(target,true);
      document.getElementById(target+'-tab').focus();
    });
  }
  let pendingButton=null;const dialog=document.getElementById('pending-detail');
  document.getElementById('pending-results').addEventListener('click',event=>{
    const button=event.target.closest('[data-pending]');if(!button)return;const row=pendingById.get(button.dataset.pending);pendingButton=button;
    document.getElementById('pending-title').textContent=row.name;
    document.getElementById('pending-meta').textContent=[languageNames[row.language],row.setCode,row.number,row.variant].filter(Boolean).join(' · ');
    document.getElementById('pending-issue').textContent=row.issue;
    const {caption,note}=pendingImageMeta(row);
    document.getElementById('pending-image-note').textContent=note;
    setDialogImage('pending-image',row.localImage,pendingImageAlt(row,caption));
    document.getElementById('pending-observation').textContent=row.observation||row.issue;
    document.getElementById('pending-source').href=row.sourceUrl;
    let evidence=document.getElementById('pending-extra-evidence');
    if(!evidence){
      evidence=document.createElement('ul');evidence.id='pending-extra-evidence';
      document.getElementById('pending-observation').after(evidence);
    }
    evidence.replaceChildren();
    for(const [label,url] of row.additionalEvidence||[]){
      if(!url.startsWith('https://'))continue;
      const li=document.createElement('li'),a=document.createElement('a');
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label+' ↗';
      li.append(a);evidence.append(li);
    }
    evidence.hidden=!evidence.childElementCount;

    dialog.querySelector('details').open=false;dialog.showModal();
  });
  document.getElementById('close-pending').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>closeImageView(dialog,'pending-image',pendingButton));
  window.addEventListener('hashchange',()=>changeView(location.hash.slice(1)));
  changeView(location.hash.slice(1));
}else render();
