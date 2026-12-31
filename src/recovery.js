// Interrupt the game clock until the first new frame has been submitted
// and the player is ready to take over. An existing pause dialog stays open.
export function recovery(dialog,t,hold,resume,retry){
  let state=''
  const title=dialog.querySelector('h2'),note=dialog.querySelector('p')
  const button=dialog.querySelector('button')
  const show=phase=>{
    if(!state)hold()
    state=phase
    const online=phase==='online',loading=phase==='loading',failed=phase==='failed'
    document.body.classList.toggle('flat',!online)
    title.textContent=online?t('三维画面已恢复','Graphics restored'):
      loading?t('正在重新载入场景','Rebuilding the scene'):
      failed?t('暂时无法恢复画面','Reconnect failed'):t('三维画面中断','Graphics interrupted')
    note.textContent=online?t('任务仍在暂停。准备好后，继续刚才的操作。','The clock is paused. Continue when ready.'):
      failed?t('任务已暂停。可以先关闭其他占用显存的应用，再尝试连接。','The clock is paused. Free up graphics memory and try again.'):
      t('任务已暂停，当前操作保留在本页。正在等待图形设备恢复。','The clock is paused. Your work is held in this tab while the graphics device reconnects.')
    button.textContent=online?t('继续','Continue'):loading?t('正在载入…','Loading…'):t('用流畅画质重新连接','Reconnect on low settings')
    button.disabled=loading
    if(!dialog.open)dialog.showModal()
    if(!loading)button.focus({preventScroll:true})
  }
  button.addEventListener('click',()=>{
    if(state==='online'){
      state=''
      dialog.close()
      resume()
    }else if(state&&state!=='loading'){
      show('loading')
      retry()
    }
  })
  dialog.addEventListener('cancel',e=>e.preventDefault())
  return {show,get active(){return Boolean(state)}}
}
