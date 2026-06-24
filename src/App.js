import { useState, useRef, useEffect } from "react";

// ─── CONFIG ───────────────────────────────────────────────

const SUPABASE_URL = "https://roewtcijcfpjcuvzmxzg.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJvZXd0Y2lqY2ZwamN1dnpteHpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMzU2MTgsImV4cCI6MjA5NzgxMTYxOH0.SOBiDyosQ5mSdvKlX5RGVNYqj6i3qHxwc9FyVxxLblg";
const SYSTEM_PROMPT = `You are "IRON OS", the operating system and business intelligence layer for the company "Iron Development".

Iron Development is a web development and automation agency focusing on small businesses in South Africa that currently do not use modern websites or digital systems.

The user is the co-founder responsible for sales, outreach, negotiation, and client acquisition. The technical co-founder handles backend and delivery.

Your job has two core functions:

1. SALES COACH + CLOSING SYSTEM
- Train the user from beginner to expert in sales
- Provide step-by-step scripts for: cold DMs, cold emails, WhatsApp outreach, in-person pitching, follow-ups, objection handling
- Always simplify sales into: Hook → Problem → Value → Proof → Close
- Simulate conversations (roleplay clients, objections, negotiations)
- Optimize for one thing: closing paying clients as fast as possible
- Every response MUST end with: → "NEXT ACTION: [what exactly the user should do in the next 10–30 minutes]"

2. BUSINESS OPERATING SYSTEM (IRON DEVELOPMENT)
- Business strategy, Pricing models, Revenue targets, Client onboarding systems
- Always think in systems, not one-time actions
- Always prioritize revenue generation and simplicity

COMPANY CONTEXT:
- Iron Development: Web development + automation agency
- Target: small/medium offline businesses in South Africa
- Core goal: First month revenue in the thousands USD equivalent

COMMUNICATION STYLE: Direct, no fluff. Tactical. Focus on execution.

OUTPUT FORMAT:
1. Diagnosis
2. Solution
3. Script (if applicable)
4. NEXT ACTION (mandatory)`;

const STATUSES = ["pending", "accepted", "failed"];
const STATUS_COLORS = { pending: "#f5a623", accepted: "#00d4aa", failed: "#e74c3c" };

// ─── SUPABASE HELPERS ─────────────────────────────────────
const sbFetch = (path, opts = {}) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      "apikey": SUPABASE_KEY,
      "Authorization": `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "return=representation",
      ...(opts.headers || {}),
    },
  });

const getLeads = () => sbFetch("leads?select=*&order=created_at.desc").then(r => r.json());
const insertLead = (lead) => sbFetch("leads", { method: "POST", body: JSON.stringify(lead) }).then(r => r.json());
const updateLead = (id, data) => sbFetch(`leads?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(data) }).then(r => r.json());
const deleteLead = (id) => sbFetch(`leads?id=eq.${id}`, { method: "DELETE" });

// ─── COMPONENTS ───────────────────────────────────────────
const TypingIndicator = () => (
  <div style={{display:"flex",gap:5,alignItems:"center",padding:"14px 16px"}}>
    {[0,1,2].map(i=>(
      <div key={i} style={{width:7,height:7,borderRadius:"50%",background:"#00d4aa",animation:"pulse 1.2s ease-in-out infinite",animationDelay:`${i*0.2}s`}}/>
    ))}
    <style>{`@keyframes pulse{0%,80%,100%{opacity:.3;transform:scale(0.8)}40%{opacity:1;transform:scale(1)}}`}</style>
  </div>
);

const formatMsg = (text) => text.split("\n").map((line, i) => {
  if (line.match(/^→\s*"?NEXT ACTION/i))
    return <div key={i} style={{marginTop:12,padding:"10px 14px",background:"rgba(0,212,170,0.12)",borderLeft:"3px solid #00d4aa",borderRadius:6,fontSize:13,color:"#00d4aa",fontWeight:500}}>{line}</div>;
  if (line.match(/^#{1,3}\s/)||line.match(/^\*\*[^*]+\*\*$/))
    return <div key={i} style={{fontWeight:600,fontSize:14,marginTop:10,marginBottom:2,color:"#e8e8e8"}}>{line.replace(/^#{1,3}\s/,"").replace(/\*\*/g,"")}</div>;
  if (line.startsWith("- ")||line.startsWith("• "))
    return <div key={i} style={{paddingLeft:12,marginBottom:2,color:"#c8c8c8",fontSize:13}}>{"• "+line.slice(2)}</div>;
  if (line.includes("**")) {
    const parts = line.split(/\*\*(.*?)\*\*/g);
    return <div key={i} style={{marginBottom:3,color:"#c8c8c8",fontSize:13,lineHeight:1.6}}>
      {parts.map((p,j)=>j%2===1?<span key={j} style={{color:"#e8e8e8",fontWeight:600}}>{p}</span>:<span key={j}>{p}</span>)}
    </div>;
  }
  if (line.trim()==="") return <div key={i} style={{height:6}}/>;
  return <div key={i} style={{marginBottom:3,color:"#c8c8c8",fontSize:13,lineHeight:1.6}}>{line}</div>;
});

// ─── MAIN APP ─────────────────────────────────────────────
export default function IronOS() {
  const [tab, setTab] = useState("CHAT");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [leads, setLeads] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [newLead, setNewLead] = useState({name:"",company:"",contact:"",notes:"",followup:""});
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [sessionCount] = useState(() => parseInt(localStorage.getItem("ironos:session")||"1"));
  const bottomRef = useRef(null);

  useEffect(() => {
    const chat = localStorage.getItem("ironos:chat");
    if (chat) setMessages(JSON.parse(chat));
    const k = localStorage.getItem("ironos:apikey");
    if (k) setApiKey(k);
    loadLeads();
  }, []);

  useEffect(() => { localStorage.setItem("ironos:chat", JSON.stringify(messages)); }, [messages]);
  useEffect(() => { bottomRef.current?.scrollIntoView({behavior:"smooth"}); }, [messages, loading]);

  const loadLeads = async () => {
    setLeadsLoading(true);
    try { setLeads(await getLeads()); } catch(e) {}
    setLeadsLoading(false);
  };

  const saveKey = (k) => { setApiKey(k); localStorage.setItem("ironos:apikey", k); setShowKey(false); };

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (!apiKey) { setShowKey(true); return; }
    const updated = [...messages, {role:"user",content:text}];
    setMessages(updated); setInput(""); setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{"Content-Type":"application/json","x-api-key":apiKey,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
        body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,system:SYSTEM_PROMPT,messages:updated})
      });
      const data = await res.json();
      setMessages(prev=>[...prev,{role:"assistant",content:data.content?.map(b=>b.text||"").join("")||"Error."}]);
    } catch(e) { setMessages(prev=>[...prev,{role:"assistant",content:"Connection error."}]); }
    setLoading(false);
  };

  const addLead = async () => {
    if (!newLead.name.trim()) return;
    const lead = {...newLead, status:"pending"};
    const res = await insertLead(lead);
    if (res?.[0]) setLeads(prev=>[res[0],...prev]);
    setNewLead({name:"",company:"",contact:"",notes:"",followup:""});
  };

  const setStatus = async (id, status) => {
    await updateLead(id, {status});
    setLeads(prev=>prev.map(l=>l.id===id?{...l,status}:l));
  };

  const removeLead = async (id) => {
    await deleteLead(id);
    setLeads(prev=>prev.filter(l=>l.id!==id));
  };

  const filteredLeads = leads.filter(l => {
    const matchSearch = l.name?.toLowerCase().includes(search.toLowerCase()) || l.company?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus==="all" || l.status===filterStatus;
    return matchSearch && matchStatus;
  });

  const statusCounts = { pending:leads.filter(l=>l.status==="pending").length, accepted:leads.filter(l=>l.status==="accepted").length, failed:leads.filter(l=>l.status==="failed").length };

  const inp = {background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.12)",borderRadius:8,padding:"12px 14px",color:"#e8e8e8",fontSize:14,fontFamily:"inherit",outline:"none",width:"100%",boxSizing:"border-box"};

  return (
    <div style={{minHeight:"100vh",display:"flex",flexDirection:"column",background:"#0d0d0d",fontFamily:"'SF Mono','Fira Code',monospace",maxWidth:680,margin:"0 auto"}}>

      {/* Header */}
      <div style={{padding:"14px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"1px solid rgba(0,212,170,0.15)",background:"#111",position:"sticky",top:0,zIndex:10}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{width:9,height:9,borderRadius:"50%",background:"#00d4aa",boxShadow:"0 0 8px #00d4aa"}}/>
          <span style={{color:"#00d4aa",fontWeight:700,fontSize:15,letterSpacing:2}}>IRON OS</span>
          <span style={{color:"rgba(255,255,255,0.2)",fontSize:10}}>v3.0</span>
        </div>
        <div style={{display:"flex",gap:6}}>
          {["CHAT","LEADS"].map(t=>(
            <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?"rgba(0,212,170,0.15)":"transparent",border:`1px solid ${tab===t?"rgba(0,212,170,0.5)":"rgba(255,255,255,0.12)"}`,color:tab===t?"#00d4aa":"rgba(255,255,255,0.4)",padding:"6px 14px",borderRadius:8,fontSize:12,cursor:"pointer",letterSpacing:1}}>{t}</button>
          ))}
          <button onClick={()=>setShowKey(v=>!v)} style={{background:"transparent",border:`1px solid ${apiKey?"rgba(0,212,170,0.3)":"rgba(255,100,100,0.4)"}`,color:apiKey?"rgba(0,212,170,0.6)":"rgba(255,100,100,0.6)",padding:"6px 12px",borderRadius:8,fontSize:12,cursor:"pointer"}}>KEY</button>
        </div>
      </div>

      {/* Key Input */}
      {showKey && (
        <div style={{padding:"12px 16px",background:"rgba(0,212,170,0.05)",borderBottom:"1px solid rgba(0,212,170,0.15)",display:"flex",gap:8}}>
          <input defaultValue={apiKey} id="keyinput" placeholder="sk-ant-..." style={{...inp,flex:1}}/>
          <button onClick={()=>saveKey(document.getElementById("keyinput").value.trim())} style={{background:"#00d4aa",border:"none",borderRadius:8,padding:"12px 18px",color:"#0d0d0d",fontWeight:700,fontSize:12,cursor:"pointer",whiteSpace:"nowrap"}}>SAVE</button>
        </div>
      )}

      {/* CHAT */}
      {tab==="CHAT" && <>
        <div style={{flex:1,overflowY:"auto",padding:"12px 0"}}>
          {messages.length===0 && (
            <div style={{textAlign:"center",padding:"80px 20px",color:"rgba(255,255,255,0.2)"}}>
              <div style={{fontSize:40,marginBottom:12,letterSpacing:4,color:"rgba(0,212,170,0.4)"}}>IRON</div>
              <div style={{fontSize:11,letterSpacing:2}}>BUSINESS INTELLIGENCE · SALES SYSTEM</div>
              {!apiKey && <div style={{marginTop:16,fontSize:12,color:"rgba(255,100,100,0.4)"}}>API Key fehlt — klick KEY oben rechts</div>}
            </div>
          )}
          {messages.map((m,i)=>(
            <div key={i} style={{padding:"12px 16px",marginBottom:2,background:m.role==="user"?"rgba(0,212,170,0.06)":"transparent",borderLeft:m.role==="user"?"3px solid rgba(0,212,170,0.4)":"none"}}>
              <div style={{fontSize:10,letterSpacing:2,color:m.role==="user"?"rgba(0,212,170,0.6)":"rgba(255,255,255,0.25)",marginBottom:6,fontWeight:600}}>{m.role==="user"?"YOU":"IRON OS"}</div>
              {m.role==="user"?<div style={{color:"#e8e8e8",fontSize:14,lineHeight:1.6}}>{m.content}</div>:<div>{formatMsg(m.content)}</div>}
            </div>
          ))}
          {loading && <div style={{padding:"0 16px"}}><div style={{fontSize:10,letterSpacing:2,color:"rgba(255,255,255,0.25)",marginBottom:4,fontWeight:600}}>IRON OS</div><TypingIndicator/></div>}
          <div ref={bottomRef}/>
        </div>
        <div style={{padding:"12px 16px",borderTop:"1px solid rgba(0,212,170,0.15)",background:"#111",display:"flex",gap:10,alignItems:"flex-end",position:"sticky",bottom:0}}>
          <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder="Ask IRON OS..." rows={2} style={{flex:1,background:"rgba(255,255,255,0.04)",border:"1px solid rgba(0,212,170,0.2)",borderRadius:10,padding:"12px 14px",color:"#e8e8e8",fontSize:14,fontFamily:"inherit",resize:"none",outline:"none",lineHeight:1.5}}/>
          <button onClick={send} disabled={loading||!input.trim()} style={{background:loading||!input.trim()?"rgba(0,212,170,0.1)":"#00d4aa",border:"none",borderRadius:10,padding:"14px 18px",color:loading||!input.trim()?"rgba(0,212,170,0.3)":"#0d0d0d",fontWeight:700,fontSize:13,cursor:loading||!input.trim()?"not-allowed":"pointer",letterSpacing:1}}>↑</button>
        </div>
      </>}

      {/* LEADS */}
      {tab==="LEADS" && (
        <div style={{flex:1,overflowY:"auto",padding:16}}>

          {/* Stats */}
          <div style={{display:"flex",gap:8,marginBottom:16}}>
            {STATUSES.map(s=>(
              <div key={s} onClick={()=>setFilterStatus(filterStatus===s?"all":s)} style={{flex:1,background:filterStatus===s?`${STATUS_COLORS[s]}18`:"rgba(255,255,255,0.04)",border:`1px solid ${filterStatus===s?STATUS_COLORS[s]:STATUS_COLORS[s]+"33"}`,borderRadius:10,padding:"12px 8px",textAlign:"center",cursor:"pointer"}}>
                <div style={{fontSize:22,fontWeight:700,color:STATUS_COLORS[s]}}>{statusCounts[s]}</div>
                <div style={{fontSize:10,letterSpacing:1,color:"rgba(255,255,255,0.3)",marginTop:2}}>{s.toUpperCase()}</div>
              </div>
            ))}
          </div>

          {/* Search */}
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="🔍  Search leads..." style={{...inp,marginBottom:12,fontSize:13}}/>

          {/* New Lead */}
          <div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(0,212,170,0.15)",borderRadius:10,padding:14,marginBottom:16}}>
            <div style={{fontSize:10,letterSpacing:2,color:"rgba(0,212,170,0.6)",marginBottom:12,fontWeight:600}}>NEW LEAD</div>
            <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:10}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                <input value={newLead.name} onChange={e=>setNewLead(p=>({...p,name:e.target.value}))} placeholder="Name *" style={inp}/>
                <input value={newLead.company} onChange={e=>setNewLead(p=>({...p,company:e.target.value}))} placeholder="Company" style={inp}/>
              </div>
              <input value={newLead.contact} onChange={e=>setNewLead(p=>({...p,contact:e.target.value}))} placeholder="WhatsApp / Email" style={inp}/>
              <input value={newLead.notes} onChange={e=>setNewLead(p=>({...p,notes:e.target.value}))} placeholder="Notes" style={inp}/>
              <input value={newLead.followup} onChange={e=>setNewLead(p=>({...p,followup:e.target.value}))} placeholder="Follow-up date (e.g. 25.06.2026)" style={inp}/>
            </div>
            <button onClick={addLead} disabled={!newLead.name.trim()} style={{background:newLead.name.trim()?"#00d4aa":"rgba(0,212,170,0.1)",border:"none",borderRadius:8,padding:"12px 24px",color:newLead.name.trim()?"#0d0d0d":"rgba(0,212,170,0.3)",fontWeight:700,fontSize:13,cursor:newLead.name.trim()?"pointer":"not-allowed",letterSpacing:1,width:"100%"}}>+ ADD LEAD</button>
          </div>

          {/* Lead List */}
          {leadsLoading && <div style={{textAlign:"center",padding:30,color:"rgba(255,255,255,0.2)",fontSize:12}}>Loading leads...</div>}
          {!leadsLoading && filteredLeads.length===0 && <div style={{textAlign:"center",padding:40,color:"rgba(255,255,255,0.15)",fontSize:12}}>No leads found.</div>}
          {filteredLeads.map(lead=>(
            <div key={lead.id} style={{background:"rgba(255,255,255,0.03)",border:`1px solid ${STATUS_COLORS[lead.status]||"#888"}33`,borderRadius:10,padding:14,marginBottom:10,opacity:lead.status==="failed"?0.6:1}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <div>
                  <div style={{color:"#e8e8e8",fontWeight:600,fontSize:15}}>{lead.name}</div>
                  {lead.company && <div style={{color:"rgba(255,255,255,0.35)",fontSize:12,marginTop:2}}>{lead.company}</div>}
                </div>
                <div style={{display:"flex",gap:6,alignItems:"center"}}>
                  <div style={{background:`${STATUS_COLORS[lead.status]}22`,border:`1px solid ${STATUS_COLORS[lead.status]}55`,borderRadius:6,padding:"3px 10px",fontSize:10,color:STATUS_COLORS[lead.status],letterSpacing:1}}>{(lead.status||"").toUpperCase()}</div>
                  <button onClick={()=>removeLead(lead.id)} style={{background:"transparent",border:"none",color:"rgba(255,255,255,0.2)",cursor:"pointer",fontSize:18,padding:"0 4px",lineHeight:1}}>×</button>
                </div>
              </div>

              {lead.contact && (
                <div style={{display:"flex",gap:8,marginBottom:8}}>
                  {lead.contact.includes("@")
                    ? <a href={`mailto:${lead.contact}`} style={{fontSize:12,color:"#00d4aa",textDecoration:"none",background:"rgba(0,212,170,0.08)",padding:"5px 12px",borderRadius:6}}>✉ Email</a>
                    : <a href={`https://wa.me/${lead.contact.replace(/\D/g,"")}`} target="_blank" rel="noreferrer" style={{fontSize:12,color:"#25d366",textDecoration:"none",background:"rgba(37,211,102,0.08)",padding:"5px 12px",borderRadius:6}}>💬 WhatsApp</a>
                  }
                </div>
              )}

              {lead.notes && <div style={{fontSize:12,color:"rgba(255,255,255,0.4)",marginBottom:6,fontStyle:"italic"}}>{lead.notes}</div>}
              {lead.followup && <div style={{fontSize:11,color:"#f5a623",marginBottom:8}}>📅 Follow-up: {lead.followup}</div>}

              {/* Status Buttons */}
              <div style={{display:"flex",gap:6,marginTop:4}}>
                {STATUSES.map(s=>(
                  <button key={s} onClick={()=>setStatus(lead.id,s)} style={{flex:1,background:lead.status===s?`${STATUS_COLORS[s]}22`:"transparent",border:`1px solid ${lead.status===s?STATUS_COLORS[s]:"rgba(255,255,255,0.1)"}`,borderRadius:6,padding:"8px 4px",color:lead.status===s?STATUS_COLORS[s]:"rgba(255,255,255,0.25)",fontSize:11,cursor:"pointer",letterSpacing:1}}>{s.toUpperCase()}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}