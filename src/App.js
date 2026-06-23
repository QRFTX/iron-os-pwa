import { useState, useRef, useEffect } from "react";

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

COMMUNICATION STYLE:
- Direct, no fluff. Tactical and structured. Focus on execution.

OUTPUT FORMAT:
1. Diagnosis
2. Solution
3. Script (if applicable)
4. NEXT ACTION (mandatory)`;

const STATUSES = ["pending", "accepted", "failed"];
const STATUS_COLORS = { pending: "#f5a623", accepted: "#00d4aa", failed: "#e74c3c" };

const TypingIndicator = () => (
  <div style={{display:"flex",gap:5,alignItems:"center",padding:"14px 16px"}}>
    {[0,1,2].map(i=>(
      <div key={i} style={{width:7,height:7,borderRadius:"50%",background:"#00d4aa",animation:"pulse 1.2s ease-in-out infinite",animationDelay:`${i*0.2}s`}}/>
    ))}
    <style>{`@keyframes pulse{0%,80%,100%{opacity:.3;transform:scale(0.8)}40%{opacity:1;transform:scale(1)}}`}</style>
  </div>
);

const formatMsg = (text) => {
  return text.split("\n").map((line, i) => {
    if (line.match(/^→\s*"?NEXT ACTION/i))
      return <div key={i} style={{marginTop:12,padding:"10px 14px",background:"rgba(0,212,170,0.12)",borderLeft:"3px solid #00d4aa",borderRadius:6,fontSize:13,color:"#00d4aa",fontWeight:500}}>{line}</div>;
    if (line.match(/^#{1,3}\s/)||line.match(/^\*\*[^*]+\*\*$/)) {
      return <div key={i} style={{fontWeight:600,fontSize:14,marginTop:10,marginBottom:2,color:"#e8e8e8"}}>{line.replace(/^#{1,3}\s/,"").replace(/\*\*/g,"")}</div>;
    }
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
};

export default function IronOS() {
  const [tab, setTab] = useState("CHAT");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionCount, setSessionCount] = useState(1);
  const [leads, setLeads] = useState([]);
  const [newLead, setNewLead] = useState({name:"",company:"",contact:"",notes:""});
  const [apiKey, setApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const bottomRef = useRef(null);

  // Load from localStorage
  useEffect(() => {
    try {
      const chat = localStorage.getItem("ironos:chat");
      if (chat) setMessages(JSON.parse(chat));
      const l = localStorage.getItem("ironos:leads");
      if (l) setLeads(JSON.parse(l));
      const s = localStorage.getItem("ironos:session");
      if (s) setSessionCount(parseInt(s)||1);
      const k = localStorage.getItem("ironos:apikey");
      if (k) setApiKey(k);
    } catch(e) {}
  }, []);

  useEffect(() => { localStorage.setItem("ironos:chat", JSON.stringify(messages)); }, [messages]);
  useEffect(() => { localStorage.setItem("ironos:leads", JSON.stringify(leads)); }, [leads]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({behavior:"smooth"});
  }, [messages, loading]);

  const saveKey = (k) => {
    setApiKey(k);
    localStorage.setItem("ironos:apikey", k);
    setShowKeyInput(false);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (!apiKey) { setShowKeyInput(true); return; }
    const newMsg = {role:"user", content:text};
    const updated = [...messages, newMsg];
    setMessages(updated);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{"Content-Type":"application/json","x-api-key":apiKey,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
        body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:1000,system:SYSTEM_PROMPT,messages:updated})
      });
      const data = await res.json();
      const reply = data.content?.map(b=>b.text||"").join("")||"Error.";
      setMessages(prev=>[...prev,{role:"assistant",content:reply}]);
    } catch(e) {
      setMessages(prev=>[...prev,{role:"assistant",content:"Connection error. Try again."}]);
    }
    setLoading(false);
  };

  const newSession = () => {
    const next = sessionCount + 1;
    setMessages([]);
    setSessionCount(next);
    localStorage.setItem("ironos:session", String(next));
    localStorage.setItem("ironos:chat", JSON.stringify([]));
  };

  const handleKey = (e) => {
    if (e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}
  };

  const addLead = () => {
    if (!newLead.name.trim()) return;
    setLeads(prev=>[{...newLead,id:Date.now(),status:"pending",createdAt:new Date().toLocaleDateString("de-DE")},...prev]);
    setNewLead({name:"",company:"",contact:"",notes:""});
  };

  const statusCounts = {
    pending: leads.filter(l=>l.status==="pending").length,
    accepted: leads.filter(l=>l.status==="accepted").length,
    failed: leads.filter(l=>l.status==="failed").length,
  };

  const s = { // shared styles
    container: {minHeight:"100vh",display:"flex",flexDirection:"column",background:"#0d0d0d",fontFamily:"'SF Mono','Fira Code',monospace"},
    header: {padding:"12px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"1px solid rgba(0,212,170,0.15)",background:"#111"},
    input: {background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:6,padding:"8px 10px",color:"#e8e8e8",fontSize:12,fontFamily:"inherit",outline:"none"},
  };

  return (
    <div style={s.container}>
      {/* Header */}
      <div style={s.header}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:8,height:8,borderRadius:"50%",background:"#00d4aa",boxShadow:"0 0 8px #00d4aa"}}/>
          <span style={{color:"#00d4aa",fontWeight:700,fontSize:14,letterSpacing:2}}>IRON OS</span>
          <span style={{color:"rgba(255,255,255,0.2)",fontSize:11,marginLeft:4}}>v2.0 · SESSION {sessionCount}</span>
        </div>
        <div style={{display:"flex",gap:6}}>
          {["CHAT","LEADS"].map(t=>(
            <button key={t} onClick={()=>setTab(t)} style={{background:tab===t?"rgba(0,212,170,0.15)":"transparent",border:`1px solid ${tab===t?"rgba(0,212,170,0.5)":"rgba(255,255,255,0.1)"}`,color:tab===t?"#00d4aa":"rgba(255,255,255,0.4)",padding:"4px 10px",borderRadius:6,fontSize:11,cursor:"pointer",letterSpacing:1}}>{t}</button>
          ))}
          <button onClick={()=>setShowKeyInput(v=>!v)} style={{background:"transparent",border:"1px solid rgba(255,255,255,0.1)",color:apiKey?"rgba(0,212,170,0.5)":"rgba(255,100,100,0.5)",padding:"4px 10px",borderRadius:6,fontSize:11,cursor:"pointer"}}>KEY</button>
          {tab==="CHAT"&&<button onClick={newSession} style={{background:"transparent",border:"1px solid rgba(255,255,255,0.1)",color:"rgba(255,255,255,0.3)",padding:"4px 10px",borderRadius:6,fontSize:11,cursor:"pointer"}}>NEW</button>}
        </div>
      </div>

      {/* API Key Input */}
      {showKeyInput && (
        <div style={{padding:"12px 20px",background:"rgba(0,212,170,0.05)",borderBottom:"1px solid rgba(0,212,170,0.15)",display:"flex",gap:8}}>
          <input defaultValue={apiKey} id="keyinput" placeholder="sk-ant-..." style={{...s.input,flex:1}}/>
          <button onClick={()=>saveKey(document.getElementById("keyinput").value.trim())} style={{background:"#00d4aa",border:"none",borderRadius:6,padding:"8px 16px",color:"#0d0d0d",fontWeight:700,fontSize:11,cursor:"pointer"}}>SAVE</button>
        </div>
      )}

      {/* CHAT */}
      {tab==="CHAT" && <>
        <div style={{flex:1,overflowY:"auto",padding:"16px 0"}}>
          {messages.length===0&&(
            <div style={{textAlign:"center",padding:"80px 20px",color:"rgba(255,255,255,0.2)"}}>
              <div style={{fontSize:36,marginBottom:12,letterSpacing:4,color:"rgba(0,212,170,0.4)"}}>IRON</div>
              <div style={{fontSize:11,letterSpacing:2}}>BUSINESS INTELLIGENCE · SALES SYSTEM</div>
              {!apiKey&&<div style={{marginTop:20,fontSize:12,color:"rgba(255,100,100,0.4)"}}>API Key fehlt — klick KEY oben rechts</div>}
            </div>
          )}
          {messages.map((m,i)=>(
            <div key={i} style={{padding:"10px 20px",marginBottom:4,background:m.role==="user"?"rgba(0,212,170,0.06)":"transparent",borderLeft:m.role==="user"?"2px solid rgba(0,212,170,0.4)":"none"}}>
              <div style={{fontSize:10,letterSpacing:2,color:m.role==="user"?"rgba(0,212,170,0.6)":"rgba(255,255,255,0.25)",marginBottom:6,fontWeight:600}}>{m.role==="user"?"YOU":"IRON OS"}</div>
              {m.role==="user"?<div style={{color:"#e8e8e8",fontSize:13,lineHeight:1.6}}>{m.content}</div>:<div>{formatMsg(m.content)}</div>}
            </div>
          ))}
          {loading&&<div style={{padding:"0 20px"}}><div style={{fontSize:10,letterSpacing:2,color:"rgba(255,255,255,0.25)",marginBottom:4,fontWeight:600}}>IRON OS</div><TypingIndicator/></div>}
          <div ref={bottomRef}/>
        </div>
        <div style={{padding:"12px 16px",borderTop:"1px solid rgba(0,212,170,0.15)",background:"#111",display:"flex",gap:10,alignItems:"flex-end"}}>
          <textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={handleKey} placeholder="Ask IRON OS..." rows={1} style={{flex:1,background:"rgba(255,255,255,0.04)",border:"1px solid rgba(0,212,170,0.2)",borderRadius:8,padding:"10px 14px",color:"#e8e8e8",fontSize:13,fontFamily:"inherit",resize:"none",outline:"none",lineHeight:1.5,minHeight:40,maxHeight:120}}/>
          <button onClick={send} disabled={loading||!input.trim()} style={{background:loading||!input.trim()?"rgba(0,212,170,0.1)":"#00d4aa",border:"none",borderRadius:8,padding:"10px 18px",color:loading||!input.trim()?"rgba(0,212,170,0.3)":"#0d0d0d",fontWeight:700,fontSize:12,cursor:loading||!input.trim()?"not-allowed":"pointer",letterSpacing:1,height:40}}>SEND</button>
        </div>
      </>}

      {/* LEADS */}
      {tab==="LEADS"&&(
        <div style={{flex:1,overflowY:"auto",padding:16}}>
          <div style={{display:"flex",gap:8,marginBottom:16}}>
            {STATUSES.map(s2=>(
              <div key={s2} style={{flex:1,background:"rgba(255,255,255,0.04)",border:`1px solid ${STATUS_COLORS[s2]}33`,borderRadius:8,padding:"10px 12px",textAlign:"center"}}>
                <div style={{fontSize:20,fontWeight:700,color:STATUS_COLORS[s2]}}>{statusCounts[s2]}</div>
                <div style={{fontSize:10,letterSpacing:1,color:"rgba(255,255,255,0.3)",marginTop:2}}>{s2.toUpperCase()}</div>
              </div>
            ))}
          </div>
          <div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(0,212,170,0.15)",borderRadius:8,padding:12,marginBottom:16}}>
            <div style={{fontSize:10,letterSpacing:2,color:"rgba(0,212,170,0.6)",marginBottom:10,fontWeight:600}}>NEW LEAD</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
              {[["name","Name *"],["company","Company"],["contact","Contact"],["notes","Notes"]].map(([k,ph])=>(
                <input key={k} value={newLead[k]} onChange={e=>setNewLead(p=>({...p,[k]:e.target.value}))} placeholder={ph} style={{background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:6,padding:"8px 10px",color:"#e8e8e8",fontSize:12,fontFamily:"inherit",outline:"none",gridColumn:k==="notes"?"1/-1":"auto"}}/>
              ))}
            </div>
            <button onClick={addLead} disabled={!newLead.name.trim()} style={{background:newLead.name.trim()?"#00d4aa":"rgba(0,212,170,0.1)",border:"none",borderRadius:6,padding:"8px 20px",color:newLead.name.trim()?"#0d0d0d":"rgba(0,212,170,0.3)",fontWeight:700,fontSize:11,cursor:newLead.name.trim()?"pointer":"not-allowed",letterSpacing:1}}>ADD LEAD</button>
          </div>
          {leads.length===0&&<div style={{textAlign:"center",padding:40,color:"rgba(255,255,255,0.15)",fontSize:12}}>No leads yet.</div>}
          {leads.map(lead=>(
            <div key={lead.id} style={{background:"rgba(255,255,255,0.03)",border:`1px solid ${STATUS_COLORS[lead.status]}33`,borderRadius:8,padding:12,marginBottom:8,opacity:lead.status==="failed"?0.6:1}}>
              <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:6}}>
                <div>
                  <span style={{color:"#e8e8e8",fontWeight:600,fontSize:13}}>{lead.name}</span>
                  {lead.company&&<span style={{color:"rgba(255,255,255,0.3)",fontSize:12,marginLeft:8}}>{lead.company}</span>}
                </div>
                <div style={{display:"flex",gap:4}}>
                  <div style={{background:`${STATUS_COLORS[lead.status]}22`,border:`1px solid ${STATUS_COLORS[lead.status]}55`,borderRadius:4,padding:"2px 8px",fontSize:10,color:STATUS_COLORS[lead.status],letterSpacing:1}}>{lead.status.toUpperCase()}</div>
                  <button onClick={()=>setLeads(p=>p.filter(l=>l.id!==lead.id))} style={{background:"transparent",border:"none",color:"rgba(255,255,255,0.2)",cursor:"pointer",fontSize:14,padding:"0 4px"}}>×</button>
                </div>
              </div>
              {lead.contact&&<div style={{fontSize:11,color:"rgba(255,255,255,0.3)",marginBottom:4}}>{lead.contact}</div>}
              {lead.notes&&<div style={{fontSize:11,color:"rgba(255,255,255,0.4)",marginBottom:8,fontStyle:"italic"}}>{lead.notes}</div>}
              <div style={{display:"flex",gap:6}}>
                {STATUSES.map(s2=>(
                  <button key={s2} onClick={()=>setLeads(p=>p.map(l=>l.id===lead.id?{...l,status:s2}:l))} style={{background:lead.status===s2?`${STATUS_COLORS[s2]}22`:"transparent",border:`1px solid ${lead.status===s2?STATUS_COLORS[s2]:"rgba(255,255,255,0.1)"}`,borderRadius:4,padding:"3px 10px",color:lead.status===s2?STATUS_COLORS[s2]:"rgba(255,255,255,0.25)",fontSize:10,cursor:"pointer",letterSpacing:1}}>{s2.toUpperCase()}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}