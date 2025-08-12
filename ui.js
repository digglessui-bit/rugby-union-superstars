/* ui.js */
(function(){
  const $ = id => document.getElementById(id);
  const btnNew = $('btnNew'), btnContinue = $('btnContinue'), btnHow = $('btnHow'), btnStats = $('btnStats');
  const btnTrain = $('btnTrain'), btnRest = $('btnRest'), btnMatch = $('btnMatch');
  const selPos = $('selPosition'), selStyle = $('selStyle');
  const btnSave = $('btnSave'), btnExport = $('btnExport');
  const summary = $('summary'), events = $('events');

  function safeCall(fn){ try{ if(window.RUGBY && typeof window.RUGBY[fn] === 'function') window.RUGBY[fn](); } catch(e){ console.error(e); } }
  btnNew.addEventListener('click', ()=> { const name = prompt('Player name','Digby')||'Digby'; safeCall('startNewCareer', name); });
  btnContinue.addEventListener('click', ()=> { safeCall('continueCareer'); });
  btnHow.addEventListener('click', ()=> { safeCall('showHowTo'); });
  btnStats.addEventListener('click', ()=> { safeCall('showStats'); });

  btnTrain.addEventListener('click', ()=> { safeCall('train'); });
  btnRest.addEventListener('click', ()=> { safeCall('rest'); });
  btnMatch.addEventListener('click', ()=> { safeCall('playMatch'); });

  selPos.addEventListener('change', e=>{ if(window.RUGBY) window.RUGBY.setPosition(e.target.value); });
  selStyle.addEventListener('change', e=>{ if(window.RUGBY) window.RUGGY && window.RUGBY.setStyle(e.target.value); if(window.RUGBY) window.RUGBY.setStyle(e.target.value); });

  btnSave.addEventListener('click', ()=>{ if(window.RUGBY) window.RUGBY.saveToStorage(); });
  btnExport.addEventListener('click', ()=>{ if(window.RUGBY) window.RUGBY.exportSave(); });

  window.UI = {
    setSummary(html){ summary.innerHTML = html; },
    pushEvent(text){ const d = new Date(); const el = document.createElement('div'); el.innerHTML = '<small style="color:#ffd88a">'+d.toLocaleTimeString()+ '</small> — ' + text; events.prepend(el); },
    setPosition(pos){ selPos.value = pos; },
    setStyle(s){ selStyle.value = s; }
  };
})();
