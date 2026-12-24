// แทน claude.use('db'|'user'|'downloads') ด้วย Supabase เพื่อให้โค้ดแอปเดิมทำงานต่อได้
(function(){
const C=window.MDM_CFG||{},sb=supabase.createClient(C.url,C.anon);
let admin=false;
const cut=p=>{const i=p.lastIndexOf('/');return[p.slice(0,i),p.slice(i+1)]};
const mk=r=>({id:r.id,data:()=>r.data});
function col(path){const o={
 async get(){const{data,error}=await sb.from('docs').select('id,data').eq('coll',path);if(error)throw error;return{docs:data.map(mk)}},
 onSnapshot(ok,no){let live=true;const load=async()=>{try{ok(await o.get())}catch(e){no&&no(e)}};load();
  const ch=sb.channel('c'+Math.random().toString(36).slice(2)).on('postgres_changes',{event:'*',schema:'public',table:'docs',filter:'coll=eq.'+path},()=>{if(live)load()}).subscribe();
  return()=>{live=false;sb.removeChannel(ch)}}};return o}
function doc(path){const[c,id]=cut(path);return{
 async get(){const{data,error}=await sb.from('docs').select('data').eq('coll',c).eq('id',id).maybeSingle();if(error)throw error;return{exists:!!data,data:()=>data?data.data:undefined}},
 async set(v){const{error}=await sb.from('docs').upsert({coll:c,id:id,data:JSON.parse(JSON.stringify(v))});if(error)throw error},
 async delete(){const{error}=await sb.from('docs').delete().eq('coll',c).eq('id',id);if(error)throw error}}}
const db={collection:col,doc:doc};
const user={isOwner:async()=>{try{await window.__adminReady}catch(e){}return admin}};
const downloads={save:async({filename,data})=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};
window.claude={use:async n=>({db:db,user:user,downloads:downloads})[n]||null};
async function check(){const{data:{session}}=await sb.auth.getSession();if(!session)return false;const r=await sb.rpc("is_admin");if(!r.error)return r.data===true;const{data}=await sb.from("admins").select("email").eq("email",session.user.email).maybeSingle();return !!data}
window.__adminReady=check().then(v=>{admin=v;return v});
// ปุ่มเข้าสู่ระบบผู้ดูแล (Supabase Auth)
window.addEventListener("load",()=>{window.__adminReady.then(v=>{
 // ปุ่มผู้ดูแลไม่แสดงให้พนักงาน: เปิดครั้งแรกด้วยลิงก์ ...#admin แล้วเครื่องนี้จะจำไว้ (ความปลอดภัยจริงอยู่ที่ RLS ไม่ใช่การซ่อนปุ่ม)
 let f=false;try{if(location.hash==="#admin")localStorage.setItem("mdm_adm","1");f=localStorage.getItem("mdm_adm")==="1"}catch(e){}
 if(!v&&!f)return;
 const b=document.createElement("button");b.textContent=v?"ออกจากระบบผู้ดูแล":"ผู้ดูแลระบบ";
 b.style.cssText="position:fixed;right:8px;bottom:8px;z-index:99;font:12px sans-serif;padding:6px 10px;border:0;border-radius:99px;background:#123D7A;color:#fff;opacity:.85";
 b.onclick=async()=>{if(v){await sb.auth.signOut();location.reload();return}
  const e=prompt("อีเมลผู้ดูแล");if(!e)return;const p=prompt("รหัสผ่าน");if(!p)return;
  const{error}=await sb.auth.signInWithPassword({email:e,password:p});if(error){alert("เข้าสู่ระบบไม่สำเร็จ");return}location.reload()};
 document.body.appendChild(b)})});
})();
