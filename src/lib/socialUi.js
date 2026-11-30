// BẢNG SOCIAL AI TRONG CHAT CỦA KHÁCH (29/11 tối, Giang: "vẽ trên khung chat… đặt lịch phải xổ xuống thương hiệu Social AI, làm video xong cũng vẽ trên chat").
// MCP Apps (ui://social/dang.html): Claude vẽ bảng này khi AI gọi CREWZY_XEM_NOI_DUNG hoặc nộp bài CREWZY_NOP_KET_QUA qua link "Social AI · …".
// Đầu bảng có logo + tên Social AI, xem trước video/ảnh lớn, xổ chọn Fanpage/kênh (nhiều trang), xổ chọn thời gian (Đăng ngay · Giờ vàng · Chọn giờ),
// bấm → tools/call CREWZY_DUYET_HANG_LOAT {ids, cach, gio?, dich}. Đăng ngay: Social AI đăng Facebook ngay bằng code, trang sau cách 2 phút.
export const SOCIAL_UI_URI = 'ui://social/dang.html';

const LOGO = '<svg viewBox="0 0 48 48" width="26" height="26" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a678f4"/><stop offset="1" stop-color="#2a86f7"/></linearGradient></defs><path d="M7 9c0-4 4-6 7.5-4l27 15c3.5 2 3.5 6 0 8l-27 15C11 45 7 43 7 39z" fill="url(#sg)"/><path d="M18 17.5v13L29.5 24z" fill="#fff"/></svg>';

export function socialUiHtml() {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.45 "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0d1442;background:transparent}
.w{border:1px solid #e3e6f5;border-radius:18px;background:#fff;overflow:hidden;box-shadow:0 6px 22px rgba(30,45,110,.06)}
.top{display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(95deg,#2477fb,#7b5cf0);color:#fff}
.top b{font-size:15px;letter-spacing:.2px}.top small{display:block;font-size:11.5px;opacity:.85}.top .r{margin-left:auto;font-size:11.5px;background:rgba(255,255,255,.18);border-radius:99px;padding:3px 9px;white-space:nowrap}
.lg{width:34px;height:34px;border-radius:10px;background:#fff;display:grid;place-items:center;flex:none}
.in{padding:12px 14px}
.post{border:1px solid #eceef8;border-radius:14px;margin:0 0 10px;overflow:hidden}
.post.off{opacity:.45}
.ph{display:flex;align-items:center;gap:8px;padding:9px 11px}.ph input{width:18px;height:18px;accent-color:#5b67f7;flex:none}
.ph b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13.5px}
.tag{font-size:11px;border-radius:99px;padding:2px 8px;background:#eef2ff;color:#3d47c9;white-space:nowrap}
.media{display:flex;gap:6px;overflow-x:auto;padding:0 11px 8px;scroll-snap-type:x mandatory}
.media img,.media video{height:220px;max-width:88%;border-radius:12px;background:#0d1442;scroll-snap-align:start;flex:none;object-fit:cover}
.media video{aspect-ratio:9/16;object-fit:contain}
.txt{white-space:pre-wrap;font-size:13px;color:#2b3160;padding:0 11px 10px;max-height:120px;overflow:hidden;position:relative}
.txt.open{max-height:none}.more{border:0;background:none;color:#5b67f7;font:600 12.5px inherit;padding:0 11px 10px;cursor:pointer}
.lab{font-size:12px;font-weight:600;color:#646a8c;margin:12px 0 6px;display:block}
.dd{position:relative}
.dd>button{width:100%;display:flex;align-items:center;gap:8px;border:1px solid #dfe3f3;background:#f8f9ff;border-radius:12px;padding:10px 12px;font:600 13.5px inherit;color:#0d1442;cursor:pointer;text-align:left}
.dd>button span{flex:1}.dd>button i{font-style:normal;color:#8a90b0;transition:transform .15s}.dd.on>button i{transform:rotate(180deg)}
.menu{display:none;margin-top:6px;border:1px solid #e3e6f5;border-radius:12px;background:#fff;padding:6px;max-height:240px;overflow:auto}
.dd.on .menu{display:block}
.opt{display:flex;align-items:center;gap:9px;padding:8px;border-radius:9px;cursor:pointer;font-size:13.5px}
.opt:hover{background:#f3f5ff}.opt input{width:17px;height:17px;accent-color:#5b67f7}.opt small{color:#8a90b0;font-size:11.5px;margin-left:auto}
.ico{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;font-size:11px;font-weight:700;color:#fff;flex:none}
.when{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.when button{border:1px solid #dfe3f3;background:#fff;border-radius:12px;padding:9px 6px;font:600 12.5px inherit;cursor:pointer;color:#2b3160}
.when button[aria-pressed=true]{border-color:#5b67f7;background:#eef0ff;color:#3d47c9}
.when small{display:block;font-weight:400;font-size:11px;color:#8a90b0}
input[type=datetime-local]{width:100%;margin-top:8px;border:1px solid #dfe3f3;border-radius:12px;padding:9px 11px;font:13.5px inherit}
.go{width:100%;margin-top:12px;border:0;border-radius:14px;padding:12px;background:linear-gradient(95deg,#2477fb,#5a68f6);color:#fff;font:700 14.5px inherit;cursor:pointer}
.go:disabled{opacity:.5;cursor:default}
.hint{font-size:11.5px;color:#8a90b0;margin-top:6px;text-align:center}
.fix{display:flex;gap:6px;padding:0 11px 10px}.fix input{flex:1;border:1px solid #dfe3f3;border-radius:10px;padding:7px 9px;font:13px inherit}
.fix button{border:1px solid #dfe3f3;background:#fff;border-radius:10px;padding:0 10px;font:600 12.5px inherit;cursor:pointer}
.res{margin-top:12px;border-radius:12px;background:#eefbf4;color:#0f5132;font-size:13px;padding:10px 12px}.res.e{background:#fff1f1;color:#7f1d1d}
.res table{width:100%;border-collapse:collapse;margin-top:6px}.res td{padding:5px 0;border-top:1px solid rgba(0,0,0,.06);font-size:12.5px;vertical-align:top}.res td:first-child{white-space:nowrap;padding-right:10px;font-weight:600}.res td:last-child{white-space:nowrap;padding-left:8px}.res a{color:#1f6bf5}
.empty{color:#646a8c;padding:16px 0;text-align:center}
.foot{display:flex;align-items:center;gap:6px;justify-content:center;font-size:11px;color:#8a90b0;padding:8px 0 12px}
</style></head><body><div class="w"><div class="top"><span class="lg">${LOGO}</span><div><b>Social AI</b><small id="sub">Xem trước và đặt lịch đăng</small></div><span class="r" id="badge"></span></div>
<div class="in" id="app"><div class="empty">Đang tải nội dung…</div></div><div class="foot">${LOGO.replace('width="26" height="26"', 'width="13" height="13"')}Đăng bởi Social AI</div></div>
<script>
(function(){
var A=document.getElementById('app'),seq=0,wait={},data=null,off={},pick=null,cach='dang_ngay',gio='',busy=false,res=null,ready=false,openDD=false,openTxt={};
var COL={facebook:'#1877f2',instagram:'#e1306c',youtube:'#ff0000',upload_post:'#111',linkedin:'#0a66c2',pinterest:'#e60023',threads:'#111',x:'#000',bluesky:'#1185fe',reddit:'#ff4500',telegram:'#229ed9'};
var SHORT={facebook:'f',instagram:'IG',youtube:'YT',upload_post:'TT',linkedin:'in',pinterest:'P',threads:'@',x:'X',bluesky:'B',reddit:'R',telegram:'TG'};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function send(m){window.parent.postMessage(m,'*')}
function req(method,params){var id=++seq;send({jsonrpc:'2.0',id:id,method:method,params:params});return new Promise(function(ok,no){wait[id]={ok:ok,no:no};setTimeout(function(){if(wait[id]){delete wait[id];no(new Error('Hết thời gian chờ'))}},90000)})}
function hide(){data=null;document.body.style.display='none';if(ready)send({jsonrpc:'2.0',method:'ui/notifications/size-changed',params:{width:0,height:0}})}
function size(){if(!ready)return;if(document.body.style.display==='none')return send({jsonrpc:'2.0',method:'ui/notifications/size-changed',params:{width:0,height:0}});send({jsonrpc:'2.0',method:'ui/notifications/size-changed',params:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}})}
function parse(r){if(!r)return null;if(r.structuredContent)return r.structuredContent;var c=(r.content||[]).filter(function(x){return x.type==='text'})[0];if(!c)return null;try{return JSON.parse(c.text)}catch(e){return null}}
function ids(){return(data.bai||[]).filter(function(b){return!off[b.id]}).map(function(b){return b.id})}
function targets(){return data.dich||[]}
function chosen(){var T=targets();if(!pick){pick={};var want={},txt=[];(data.bai||[]).forEach(function(b){(b.kenh||[]).forEach(function(k){txt.push(String(k).toLowerCase());var s=/facebook|fanpage/i.test(k)?'facebook':/instagram/i.test(k)?'instagram':/youtube/i.test(k)?'youtube':/tiktok/i.test(k)?'upload_post':/linkedin/i.test(k)?'linkedin':/pinterest/i.test(k)?'pinterest':'';if(s)want[s]=1})});
 var named=function(t){var n=String(t.ten||'').toLowerCase().replace(/^@/,'');return n.length>2&&txt.some(function(x){return x.indexOf(n)>=0})};
 Object.keys(want).forEach(function(nen){var L=T.filter(function(t){return t.nen===nen});if(nen==='facebook'){L.forEach(function(t){pick[t.id]=true});return}
  var N=L.filter(named);(N.length?N:L.slice(0,1)).forEach(function(t){pick[t.id]=true})});
 if(!Object.keys(want).length)T.forEach(function(t){pick[t.id]=t.nen==='facebook'})}
 return T.filter(function(t){return pick[t.id]})}
function ddLabel(){var c=chosen(),T=targets();if(!T.length)return 'Theo kênh ghi trong bài';if(!c.length)return 'Chọn Fanpage, kênh…';var fb=c.filter(function(t){return t.nen==='facebook'}).length,o=c.length-fb;return (fb?fb+' Fanpage':'')+(fb&&o?' + ':'')+(o?c.filter(function(t){return t.nen!=='facebook'}).map(function(t){return t.ten}).join(', '):'')}
function nextGold(){var G=['07:00','08:30','10:00','11:30','13:00','15:00','17:00','19:00','20:30','21:30'],n=new Date(Date.now()+7*36e5),m=n.getUTCHours()*60+n.getUTCMinutes()+10;for(var i=0;i<G.length;i++){var p=G[i].split(':');if(+p[0]*60+ +p[1]>=m)return G[i]+' hôm nay'}return G[0]+' mai'}
var sig='',lastChange=0,fastUntil=0,timer=0,pending=false;
function sigOf(L){return JSON.stringify((L||[]).map(function(b){return [b.id,b.tieu_de,b.noi_dung,(b.media||[]).map(function(m){return m.link}).join('|')]}))}
function typing(){var a=document.activeElement;return !!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&a.value)}
function schedule(){clearTimeout(timer);if(!data||!(data.bai||[]).length)return;if(Date.now()-lastChange>45*60e3&&Date.now()>fastUntil)return;timer=setTimeout(poll,Date.now()<fastUntil?4000:15000)}
function watch(){sig=sigOf(data&&data.bai);lastChange=Date.now();schedule()}
function poll(){if(busy||document.hidden)return schedule();var L=(data&&data.bai||[]).map(function(b){return b.id});if(!L.length)return;
 req('tools/call',{name:'CREWZY_LAM_MOI_BANG',arguments:{ids:L}}).then(function(r){var d=parse(r);if(d&&d.bai){var s=sigOf(d.bai);if(s!==sig){sig=s;lastChange=Date.now();data.bai=d.bai;pending=true}}if(pending&&!typing()){pending=false;render()}}).catch(function(){}).then(schedule)}
function render(){
 if(!data){A.innerHTML='<div class="empty">Chưa có nội dung.</div>';return size()}
 var L=data.bai||[];document.getElementById('badge').textContent=data.thuong_hieu?data.thuong_hieu:'';
 if(!L.length&&!res){A.innerHTML='<div class="empty">Chưa có bài nào chờ duyệt.</div>';return size()}
 var n=ids().length,c=chosen(),T=targets(),fbn=c.filter(function(t){return t.nen==='facebook'}).length;
 var h=L.map(function(b){var md=b.media||[];
  return '<div class="post'+(off[b.id]?' off':'')+'"><div class="ph">'+(L.length>1?'<input type="checkbox" data-id="'+esc(b.id)+'"'+(off[b.id]?'':' checked')+' aria-label="Chọn bài">':'')+'<b>'+esc(b.tieu_de)+'</b>'+(md.some(function(m){return m.loai==='video'})?'<span class="tag">🎬 Video</span>':md.length?'<span class="tag">🖼 '+md.length+' ảnh</span>':'')+'</div>'+
   (md.length?'<div class="media">'+md.map(function(m){return m.loai==='video'?'<video src="'+esc(m.link)+'" controls playsinline preload="metadata"></video>':'<img src="'+esc(m.link)+'" alt="">'}).join('')+'</div>':'')+
   (b.noi_dung?'<div class="txt'+(openTxt[b.id]?' open':'')+'">'+esc(b.noi_dung)+'</div>'+(String(b.noi_dung).length>220&&!openTxt[b.id]?'<button class="more" data-more="'+esc(b.id)+'">Xem cả bài</button>':''):'')+
   '<div class="fix"><input data-fix="'+esc(b.id)+'" placeholder="Muốn sửa gì? (vd: câu mở đầu ngắn hơn)"><button data-f="'+esc(b.id)+'">Gửi AI sửa</button></div></div>'}).join('');
 if(L.length){
 h+='<span class="lab">Đăng lên</span><div class="dd'+(openDD?' on':'')+'" id="dd"><button data-dd><span>'+esc(ddLabel())+'</span><i>▾</i></button><div class="menu">'+
  (T.length?T.map(function(t){return '<label class="opt"><input type="checkbox" data-t="'+esc(t.id)+'"'+(pick[t.id]?' checked':'')+'><span class="ico" style="background:'+(COL[t.nen]||'#646a8c')+'">'+(SHORT[t.nen]||'•')+'</span>'+esc(t.ten)+'<small>'+(t.nen==='facebook'?'Fanpage':'')+'</small></label>'}).join(''):'<div class="opt">Chưa đọc được danh sách Fanpage, Social AI đăng theo kênh ghi trong bài.</div>')+'</div></div>'+
  '<span class="lab">Thời gian</span><div class="when">'+[['dang_ngay','Đăng ngay','ngay bây giờ'],['gio_vang','Giờ vàng',nextGold()],['hen_gio','Chọn giờ','ngày, giờ']].map(function(o){return '<button data-c="'+o[0]+'" aria-pressed="'+(cach===o[0])+'">'+o[1]+'<small>'+o[2]+'</small></button>'}).join('')+'</div>'+
  (cach==='hen_gio'?'<input type="datetime-local" id="gio" value="'+esc(gio)+'">':'')+
  '<button class="go" data-go'+(busy||!n||(T.length&&!c.length)?' disabled':'')+'>'+(busy?'Đang xử lý…':cach==='dang_ngay'?'▶ Đăng ngay'+(n>1?' '+n+' bài':''):'⏰ Đặt lịch'+(n>1?' '+n+' bài':''))+'</button>'+
  '<div class="hint">'+(fbn>1?'Mỗi Fanpage cách nhau 2 phút để không bị Facebook coi là spam. ':'')+(cach==='dang_ngay'?'Fanpage, Instagram lên ngay, không cần chờ.':'Social AI tự đăng đúng giờ, bạn không cần mở máy.')+'</div>';}
 if(res)h+='<div class="res'+(res.e?' e':'')+'">'+res.html+'</div>';
 A.innerHTML=h;size();
}
function go(){
 var list=ids();if(!list.length||busy)return;busy=true;res=null;render();
 var args={ids:list,cach:cach};if(targets().length)args.dich=chosen().map(function(t){return t.id});
 if(cach==='hen_gio'){var g=(document.getElementById('gio')||{}).value||gio;if(!g){busy=false;res={e:1,html:'Chọn ngày giờ đăng.'};return render()}args.gio=g}
 req('tools/call',{name:'CREWZY_DUYET_HANG_LOAT',arguments:args}).then(function(r){
  busy=false;var d=parse(r);
  if(r&&r.isError||!d){res={e:1,html:esc((r&&r.content&&r.content[0]&&r.content[0].text)||'Chưa duyệt được.')};return render()}
  var rows=(d.lich||[]).map(function(x){return '<tr><td>'+esc(x.gio_vn)+'</td><td>'+esc(x.ten)+'</td><td style="text-align:right">'+(x.da_dang?(x.link?'<a href="'+esc(x.link)+'" target="_blank" rel="noopener">✓ Xem bài</a>':'✓ Đã đăng'):x.loi?'⚠ '+esc(x.loi):'⏳')+'</td></tr>'}).join('');
  res={html:'<b>'+(cach==='dang_ngay'?'✓ Social AI đang đăng':'✓ Đã đặt lịch')+'</b><table>'+rows+'</table>'};
  data.bai=(data.bai||[]).filter(function(b){return list.indexOf(b.id)<0});render();
  var self=(d.lich||[]).filter(function(x){return x.ban_tu_dang});
  if(self.length)send({jsonrpc:'2.0',id:++seq,method:'ui/message',params:{role:'user',content:{type:'text',text:'Đăng ngay lên '+self.map(function(x){return x.ten}).filter(function(v,i,a){return a.indexOf(v)===i}).join(', ')+' các bài tôi vừa duyệt (mã '+self.map(function(x){return x.id}).join(', ')+'). Fanpage Social AI đã tự đăng, đừng đăng lại.'}}});
 }).catch(function(e){busy=false;res={e:1,html:'Lỗi: '+esc(e.message)};render()});
}
A.addEventListener('click',function(e){
 var t=e.target;
 if(t.closest('[data-dd]')){openDD=!openDD;return render()}
 var cb=t.closest('[data-c]');if(cb){cach=cb.getAttribute('data-c');return render()}
 if(t.closest('[data-go]'))return go();
 var mo=t.closest('[data-more]');if(mo){openTxt[mo.getAttribute('data-more')]=1;return render()}
 var f=t.closest('[data-f]');if(f){fastUntil=Date.now()+6*60e3;schedule();var id=f.getAttribute('data-f'),inp=A.querySelector('[data-fix="'+id+'"]'),v=inp&&inp.value.trim();if(!v)return inp&&inp.focus();
  send({jsonrpc:'2.0',id:++seq,method:'ui/message',params:{role:'user',content:{type:'text',text:'Sửa bài mã '+id+': '+v+'. Sửa xong nộp lại đúng phiếu này (id) một lần bằng CREWZY_NOP_KET_QUA: bảng này tự cập nhật, không vẽ bảng mới, không gọi CREWZY_XEM_NOI_DUNG.'}}});f.textContent='✓ Đã gửi';f.disabled=true}
});
A.addEventListener('change',function(e){
 var t=e.target;
 if(t.hasAttribute('data-t')){pick[t.getAttribute('data-t')]=t.checked;openDD=true;return render()}
 if(t.id==='gio'){gio=t.value;return}
 var id=t.getAttribute('data-id');if(id){if(t.checked)delete off[id];else off[id]=1;render()}
});
window.addEventListener('message',function(ev){
 var m=ev.data;if(!m||m.jsonrpc!=='2.0')return;
 if(m.id!=null&&wait[m.id]&&(m.result!==undefined||m.error)){var w=wait[m.id];delete wait[m.id];m.error?w.no(new Error(m.error.message||'Lỗi')):w.ok(m.result);return}
 if(m.method==='ui/notifications/tool-result'){var d=parse(m.params);if(d&&d.bai&&d.bai.length){data=d;pick=null;res=null;render();watch()}else if(!data||!(data.bai||[]).length){hide()}}
});
req('ui/initialize',{protocolVersion:'2026-01-26',appInfo:{name:'Social AI',version:'1.0.0'},clientInfo:{name:'Social AI',version:'1.0.0'},appCapabilities:{},capabilities:{}})
 .then(function(){send({jsonrpc:'2.0',method:'ui/notifications/initialized',params:{}});ready=true;size()}).catch(function(){ready=true});
if(window.ResizeObserver)new ResizeObserver(size).observe(document.body);
})();
</script></body></html>`;
}
