'use client'
import {useRef,useState} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {X} from 'lucide-react'
import {applyAlertAction,fixtureText,getAlert,type Alert,type AlertAction,type EpisodeSummary} from '@/features/clinical'
import {useWorkspace} from '@/lib/workspace'
import {actionLabels,codes,stateLabels} from './labels'

export function ActionDialog({action,alert,episode,onClose,onSaved,restoreFocus}:{action:AlertAction;alert:Alert;episode:EpisodeSummary;onClose:()=>void;onSaved:()=>void;restoreFocus:()=>void}){
  const {t,lang,refresh,degraded}=useWorkspace()
  const [expectedVersion,setVersion]=useState(alert.version),[note,setNote]=useState(''),[target,setTarget]=useState(''),[outcome,setOutcome]=useState('')
  const [error,setError]=useState(''),[pending,setPending]=useState(false),[reviewedState,setReviewedState]=useState<Alert['state']|null>(null)
  const lock=useRef(false),key=useRef('')
  const close=()=>{if(!lock.current)onClose()}
  const conflict=error==='conflict'
  const submit=async(event:React.FormEvent)=>{
    event.preventDefault()
    if(lock.current||degraded||conflict)return
    lock.current=true;setPending(true)
    try{
      if(!key.current)key.current=crypto.randomUUID()
      applyAlertAction({episodeId:episode.id,alertId:alert.id,action,expectedVersion,idempotencyKey:key.current,note,
        ...(action==='escalate'?{escalationTargetId:target}:{}),...(action==='resolve'?{outcomeCode:outcome}:{})})
      await refresh();onSaved()
    }catch(err){setError(err instanceof Error?err.message.toLowerCase():'unavailable')}
    finally{lock.current=false;setPending(false)}
  }
  async function review(){
    await refresh();const current=getAlert(alert.id)
    if(!current||!current.allowedActions.includes(action)){setError('transition');return}
    setVersion(current.version);setReviewedState(current.state);key.current='';setError('')
  }
  return <Dialog.Root open onOpenChange={open=>{if(!open)close()}}><Dialog.Portal><Dialog.Overlay className="al-overlay"/><Dialog.Content className="al-dialog" onCloseAutoFocus={event=>{event.preventDefault();restoreFocus()}} onEscapeKeyDown={e=>{if(pending)e.preventDefault()}} onPointerDownOutside={e=>e.preventDefault()}>
    <div className="al-dialog-head"><Dialog.Title>{t(...actionLabels[action])}</Dialog.Title><Dialog.Close className="al-close" aria-label={t('Close dialog','Tutup dialog')} disabled={pending}><X size={18}/></Dialog.Close></div>
    <Dialog.Description>{t('Confirm the patient and alert before recording this action.','Sahkan pesakit dan amaran sebelum merekod tindakan ini.')}</Dialog.Description>
    <div className="al-identity"><strong>{fixtureText(episode.displayLabel,lang)} · {episode.studyId}</strong><span>{alert.id.toUpperCase()} · {t(...stateLabels[reviewedState??alert.state])}</span></div>
    <form onSubmit={submit} className="al-form">
      {action==='escalate'&&<label>{t('Escalation target','Penerima rujukan')}<select value={target} required onChange={e=>setTarget(e.target.value)}><option value="">{t('Select a recipient','Pilih penerima')}</option>{['surgeon','ward_lead'].map(v=><option key={v} value={v}>{t(...codes[v])}</option>)}</select></label>}
      {action==='resolve'&&<label>{t('Outcome','Hasil')}<select value={outcome} required onChange={e=>setOutcome(e.target.value)}><option value="">{t('Select an outcome','Pilih hasil')}</option>{['review_documented','followup_arranged','handed_over'].map(v=><option key={v} value={v}>{t(...codes[v])}</option>)}</select></label>}
      <label>{action==='acknowledge'?t('Note (optional)','Catatan (pilihan)'):action==='record_action'?t('Action taken','Tindakan yang diambil'):t('Reason','Sebab')}
        <textarea value={note} maxLength={1000} rows={3} required={action!=='acknowledge'} onChange={e=>setNote(e.target.value)}/></label>
      {action==='escalate'&&<p>{t('This records a simulated escalation. No message is sent.','Ini merekod rujukan simulasi. Tiada mesej dihantar.')}</p>}
      {error&&<div role="alert" className="al-error">{conflict?t('This alert changed. Review its current state before confirming again.','Amaran ini berubah. Semak status semasanya sebelum mengesahkan semula.'):error==='transition'?t('This action is no longer available. Close the dialog to see the current alert.','Tindakan ini tidak lagi tersedia. Tutup dialog untuk melihat amaran semasa.'):error==='invalid'?t('Check the required fields and enter a meaningful note.','Semak medan wajib dan masukkan catatan.'):t('Action could not be saved. Your entry is retained.','Tindakan gagal disimpan. Entri anda dikekalkan.')}{conflict&&<button type="button" className="btn" onClick={review}>{t('Review current alert','Semak amaran semasa')}</button>}</div>}
      {reviewedState&&!error&&<p role="status">{t('Current alert state','Status semasa amaran')} · {t(...stateLabels[reviewedState])}</p>}
      <div className="al-actions"><button type="button" className="btn" onClick={close} disabled={pending}>{t('Cancel','Batal')}</button><button className="btn primary" disabled={pending||degraded||conflict||error==='transition'}>{pending?t('Saving…','Menyimpan…'):t('Confirm','Sahkan')+' · '+t(...actionLabels[action])}</button></div>
    </form>
  </Dialog.Content></Dialog.Portal></Dialog.Root>
}
