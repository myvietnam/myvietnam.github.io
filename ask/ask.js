// Semantic Ask box — static int8 index + transformers.js query embedding, no server.
(function(){
 const el=document.currentScript, idxUrl=el.dataset.index, lang=el.dataset.lang||'en';
 const T=lang==='vi'?{ph:'Hỏi bất cứ điều gì…',btn:'Hỏi',load:'Đang tải mô hình…',sim:'Tương tự / Tiếp theo'}:{ph:'Ask anything…',btn:'Ask',load:'Loading model…',sim:'Similar / Next'};
 const box=document.createElement('div');box.className='semantic-ask';
 box.innerHTML=`<style>.semantic-ask{max-width:760px;margin:24px auto;padding:16px;border:1px solid #8884;border-radius:14px;font-family:inherit}.semantic-ask form{display:flex;gap:8px}.semantic-ask input{flex:1;padding:10px;border-radius:10px;border:1px solid #8886;background:transparent;color:inherit}.semantic-ask button{padding:10px 18px;border-radius:10px;cursor:pointer}.semantic-ask li{margin:8px 0}.semantic-ask small{opacity:.7}</style>
 <form><input placeholder="${T.ph}" aria-label="${T.ph}"><button>${T.btn}</button></form><div class="sa-out"></div>`;
 el.parentNode.insertBefore(box,el);
 let data=null,pipe=null;
 async function load(){ if(data)return; box.querySelector('.sa-out').textContent=T.load;
  data=await (await fetch(idxUrl)).json();
  const bin=atob(data.emb),arr=new Int8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i)<<24>>24;data.q=arr;
  const tf=await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
  pipe=await tf.pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{quantized:true}); }
 async function search(text,likeIdx){ await load(); let v;
  if(likeIdx!=null){v=Array.from(data.q.slice(likeIdx*384,(likeIdx+1)*384),x=>x/127);}
  else{const o=await pipe(text,{pooling:'mean',normalize:true});v=Array.from(o.data);}
  const scores=data.docs.map((d,i)=>{let s=0;for(let j=0;j<384;j++)s+=v[j]*data.q[i*384+j]/127;return[s,i]}).sort((a,b)=>b[0]-a[0]);
  const top=scores.filter(x=>x[1]!==likeIdx).slice(0,8);
  box.querySelector('.sa-out').innerHTML='<ul>'+top.map(([s,i])=>{const d=data.docs[i];return `<li><a href="${d.u}" target="_blank" rel="noopener">${d.t}</a> <small>${d.k} · ${s.toFixed(2)}</small> <button data-like="${i}">${T.sim}</button></li>`}).join('')+'</ul>';
  box.querySelectorAll('[data-like]').forEach(b=>b.onclick=()=>search(null,+b.dataset.like)); }
 box.querySelector('form').onsubmit=e=>{e.preventDefault();search(box.querySelector('input').value.trim());};
 window.SemanticAsk={search};
})();
