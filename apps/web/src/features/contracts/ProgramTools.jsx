import { useEffect, useRef, useState } from 'react'
import { programRequest } from './programApi'

export const programSections=[['resumen','Resumen'],['licencias','Licencias y activaciones'],['adopcion','Uso y adopción'],['satisfaccion','Satisfacción'],['empleabilidad','Empleabilidad'],['soporte','Soporte']]
const button='rounded-lg bg-teal-800 px-4 py-2 font-medium text-white disabled:opacity-50'
const field='w-full rounded-lg border border-slate-300 bg-white p-2'
const card='rounded-xl border bg-white p-5'
function useLoad(token,path,revision) {
  const [state,setState]=useState(null)
  useEffect(()=>{
    let live=true
    programRequest(token,path).then(data=>live&&setState({data,path,token,revision})).catch(e=>live&&setState({error:e.message,path,token,revision}))
    return ()=>{live=false}
  },[token,path,revision])
  return state?.path===path && state.token===token && state.revision===revision?state:{}
}
export function Feedback({token,participant=false,onSaved}) {
  const [score,setScore]=useState(''),[outcome,setOutcome]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true)
    try {await programRequest(token,(participant?'participant':'hr')+'/feedback',{score:Number(score),outcome:outcome||null}); setStatus('Respuesta del mes guardada.');onSaved?.()}
    catch(err){setStatus(err.message)}finally{setBusy(false)}
  }
  return <form className={card+' space-y-3 print:hidden'} onSubmit={submit}><h3 className="font-semibold">Encuesta mensual del programa</h3>
    <label className="block">¿Qué tan satisfecho estás con el acompañamiento de ELVIA?
      <select className={field} required value={score} onChange={e=>setScore(e.target.value)}><option value="">Elige una puntuación</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}{n===1?' · Muy insatisfecho':n===5?' · Muy satisfecho':''}</option>)}</select></label>
    {participant&&<label className="block">Situación laboral (opcional)<select className={field} value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="">Prefiero omitirla</option><option value="searching">En búsqueda activa</option><option value="placed">Me he recolocado</option><option value="other">Otra situación</option></select></label>}
    <button className={button} disabled={busy}>Guardar respuesta</button><p role="status">{status}</p></form>
}
export function SupportBox({token,scope='hr',initial='',onChange}) {
  const [subject,setSubject]=useState(initial),[id,setId]=useState(()=>crypto.randomUUID()),[status,setStatus]=useState(''),[busy,setBusy]=useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true)
    try {const ticket=await programRequest(token,scope+'/tickets',{subject,id})
      setStatus('Folio '+ticket.id.slice(0,8)+(ticket.notified_at?' · Aviso enviado a ELVIA.':' · Registrado. Aviso por correo pendiente.'))
      if(ticket.notified_at){setSubject(''); setId(crypto.randomUUID())}
      onChange?.()
    }catch(err){setStatus(err.message)}finally{setBusy(false)}
  }
  return <form onSubmit={submit} className="space-y-2"><label className="block font-medium">Consulta para ELVIA
    <textarea required minLength={5} maxLength={1200} className={field} value={subject} placeholder="Describe la consulta sin incluir datos de participantes." onChange={e=>{setSubject(e.target.value);setId(crypto.randomUUID())}}/></label>
    <button className={button} disabled={busy}>Confirmar y avisar a ELVIA</button><p role="status">{status}</p></form>
}
export function ProgramAssistant({token}) {
  const [open,setOpen]=useState(false),[messages,setMessages]=useState([]),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[ticket,setTicket]=useState(false)
  const bottom=useRef(null)
  useEffect(()=>{if(open) bottom.current?.scrollIntoView?.({block:'nearest'})},[messages,open])
  async function ask(text){
    if(!text.trim()||busy)return
    setQuestion('');setBusy(true);setMessages(prev=>[...prev,{from:'Tú',text}])
    try{const {reply}=await programRequest(token,'hr/assistant',{question:text});setMessages(prev=>[...prev,{from:'ELVIA',text:reply}])}
    catch(err){setMessages(prev=>[...prev,{from:'ELVIA',text:err.message}])}finally{setBusy(false)}
  }
  return <div className="fixed bottom-5 right-5 z-40 print:hidden">
    {open&&<section aria-label="Asistente ELVIA" className="mb-3 flex max-h-[75vh] w-[min(24rem,90vw)] flex-col overflow-hidden rounded-2xl border bg-white shadow-xl">
      <header className="flex items-center gap-3 bg-teal-950 p-4 text-white"><img alt="" src="/Avatar-Elvia-HD.webp" className="h-9 w-9 rounded-full object-cover"/><div><b>ELVIA</b><p className="text-xs">Seguimiento del programa</p></div><button aria-label="Cerrar asistente" className="ml-auto" onClick={()=>setOpen(false)}>×</button></header>
      <div className="space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
        {!messages.length&&<button className="rounded-xl border p-3 text-left" onClick={()=>ask('¿Cuántas licencias quedan disponibles y qué significa cada estado?')}>¿Cuántas licencias quedan disponibles?</button>}
        {messages.map((m,i)=><p key={i} className="whitespace-pre-wrap"><b>{m.from}</b><br/>{m.text}</p>)}{busy&&<p>Consultando los indicadores…</p>}
        {ticket&&<SupportBox token={token} initial={messages.filter(m=>m.from==='Tú').at(-1)?.text||''}/>}<div ref={bottom}/>
      </div><form className="flex gap-2 border-t p-3" onSubmit={e=>{e.preventDefault();ask(question)}}><input aria-label="Pregunta a ELVIA" className={field} value={question} maxLength={600} onChange={e=>setQuestion(e.target.value)} placeholder="Pregunta sobre tu programa"/><button className={button} disabled={busy||question.trim().length<2}>Enviar</button></form>
      <button onClick={()=>setTicket(!ticket)} className="pb-3 text-sm text-teal-800 underline">{ticket?'Ocultar consulta':'Crear ticket de consulta'}</button></section>}
    <button onClick={()=>setOpen(!open)} aria-expanded={open} className="ml-auto flex items-center gap-2 rounded-full bg-teal-950 px-4 py-2 text-white shadow-lg"><img src="/Avatar-Elvia-HD.webp" alt="" className="h-8 w-8 rounded-full"/>ELVIA</button></div>
}
function Tickets({token,scope}) {
  const [revision,refresh]=useState(0),[offset,setOffset]=useState(0),[error,setError]=useState('')
  const {data,error:loadError}=useLoad(token,scope+'/tickets?offset='+offset,revision)
  async function update(id,status){try{await programRequest(token,scope+'/tickets/'+id,{status},'PATCH');refresh(v=>v+1)}catch(err){setError(err.message)}}
  return <section className="space-y-4"><h2 className="text-xl font-bold">Soporte</h2>{scope==='hr'&&<SupportBox token={token} onChange={()=>refresh(v=>v+1)}/>}
    <p role="status">{error||loadError||(!data?'Cargando consultas…':!data.length?'Sin consultas en esta página.':'')}</p>
    {data?.map(t=><article key={t.id} className={card}><b>Folio {t.id.slice(0,8)}</b> · {({open:'Abierta',working:'En atención',resolved:'Resuelta'})[t.status]}
    <p>{t.subject}</p><p className="text-sm">Registro {new Date(t.created_at).toLocaleString('es-MX')}{t.attended_at?' · Atención '+new Date(t.attended_at).toLocaleString('es-MX'):''}{t.resolved_at?' · Resolución '+new Date(t.resolved_at).toLocaleString('es-MX'):''}</p>
    {scope!=='hr'&&t.status!=='resolved'&&<button className={button} onClick={()=>update(t.id,t.status==='open'?'working':'resolved')}>{t.status==='open'?'Atender':'Resolver'}</button>}</article>)}
    {offset>0&&<button onClick={()=>setOffset(offset-50)}>Anterior</button>} {data?.length===50&&<button onClick={()=>setOffset(offset+50)}>Siguiente</button>}</section>
}
export function Report({token,section,scope='hr'}) {
  const [month,setMonth]=useState(()=>new Date().toISOString().slice(0,7)),[revision,refresh]=useState(0)
  const {data,error}=useLoad(token,scope+'/report?period='+month,revision)
  if(section==='soporte')return <Tickets token={token} scope={scope}/>
  const all=section==='informe'
  const participant=data?.feedback.find(f=>f.audience==='participant')
  return <section className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3">
    <h2 className="text-xl font-bold">{all?'Informe de implementación':programSections.find(([k])=>k===section)?.[1]}</h2>
    <label>Mes del informe (UTC) <input required type="month" value={month} onChange={e=>e.target.value&&setMonth(e.target.value)} className="rounded border p-2"/></label></div>
    {error?<p role="alert">{error}</p>:!data?<p role="status">Cargando indicadores…</p>:<>
      {all&&<article className={card}><h3 className="font-semibold">Operación</h3><p>{data.activated} altas en el mes · {data.tickets} consultas registradas.</p><p>Al día de hoy: {data.summary?.activated} licencias activas · {data.summary?.pending} no activas · {data.summary?.available} disponibles · {data.summary?.expired} vencidas.</p></article>}
      {(all||section==='adopcion')&&<article className={card}><h3 className="font-semibold">Avance actual por módulo</h3>{[['autoconocimiento','Autoconocimiento'],['cv','CV'],['linkedin','LinkedIn® Pro']].map(([key,name])=><p key={key}>{name} · {data.modules[key]} de {data.modules.total} participantes completaron el módulo.</p>)}<p className="mt-3">{data.ai} operaciones de IA registradas en el mes.</p></article>}
      {(all||section==='satisfaccion')&&<article className={card}><h3 className="font-semibold">Satisfacción del mes</h3>{!data.feedback.length&&<p>Aún no se recibieron respuestas.</p>}{data.feedback.map(f=><p key={f.audience}>{f.audience==='hr'?'Administradores':'Participantes'} · {f.score}/5 · {f.responses} respuestas</p>)}</article>}
      {(all||section==='empleabilidad')&&<article className={card}><h3 className="font-semibold">Empleabilidad reportada en la encuesta</h3>{participant?.outcome_responses>0?<p>{participant.searching} en búsqueda activa · {participant.placed} recolocaciones · Tasa de recolocación {Math.round(100*participant.placed/participant.outcome_responses)}% sobre {participant.outcome_responses} respuestas del mes.</p>:<p>Sin respuestas sobre situación laboral en este período.</p>}</article>}
      {scope==='hr'&&section==='satisfaccion'&&<Feedback token={token} onSaved={()=>refresh(v=>v+1)}/>}
      {all&&<button className={button+' print:hidden'} onClick={()=>window.print()}>Imprimir o guardar PDF</button>}
    </>}</section>
}
export function KamFollowup({token,account}) {
 const [tab,setTab]=useState('informe'),[note,setNote]=useState(''),[due,setDue]=useState(''),[revision,refresh]=useState(0),[message,setMessage]=useState('')
 const scope='kam/'+account.company_id
 const {data:notes,error}=useLoad(token,scope+'/notes',revision)
 async function save(e){e.preventDefault();try{await programRequest(token,scope+'/notes',{note,due_on:due||null});setNote('');setDue('');refresh(v=>v+1);setMessage('Acuerdo registrado.')}catch(err){setMessage(err.message)}}
 return <div className="mt-4 space-y-4"><nav className="flex gap-4 print:hidden">{[['informe','Informe'],['soporte','Soporte'],['notas','Seguimiento interno']].map(([k,label])=><button className={tab===k?'font-bold underline':''} key={k} onClick={()=>setTab(k)}>{label}</button>)}</nav>
 {tab==='notas'?<section className="space-y-3 print:hidden"><form className="space-y-2" onSubmit={save}><label>Acuerdo o siguiente acción<textarea className={field} required maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/></label><label>Fecha compromiso <input type="date" value={due} onChange={e=>setDue(e.target.value)}/></label> <button className={button}>Guardar</button></form><p role="status">{error||message}</p>{notes?.map(n=><p key={n.id} className={card}>{n.note} {n.due_on&&' · '+n.due_on}</p>)}</section>:<Report token={token} scope={scope} section={tab}/>}</div>
}
