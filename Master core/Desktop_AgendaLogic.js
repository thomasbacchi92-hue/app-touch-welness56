/* master core/Desktop_AgendaLogic.js - Motore Grafico, Zoom e Drag & Drop (Desktop) */

window.tToM = function(t) { 
    if(!t || typeof t !== 'string') return 0; 
    const p = t.split(':'); 
    return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); 
};

window.mToT = function(m) { 
    const h = Math.floor(m/60); 
    const mm = m%60; 
    return `${String(h).padStart(2,'0')}:${String(mm).padStart(2,'0')}`; 
};

window.getSlots = function() { 
    let s = []; 
    for(let i=10*60; i<=20*60; i+=15) s.push(window.mToT(i)); 
    return s; 
};

window.render = function() {
    try {
        const grid = document.getElementById("mainGrid"); if(!grid || grid.style.display === 'none') return;
        const selOp = document.getElementById("aOp");
        if(selOp && window.db.staff) {
            const currentVal = selOp.value; selOp.innerHTML = '<option value="">-- Seleziona Operatore --</option>';
            const staffList = window.normalizeFbArray(window.db.staff);
            // FILTRO ANTI-FANTASMA APPLICATO ALLA TENDINA DEL FORM
            staffList.forEach(s => { 
                const isGhost = (s.attivo === false || s.attiva === false || s.eliminato === true || s.deleted === true || s.attivo === "false" || s.attiva === "false" || s.eliminato === "true" || s.deleted === "true");
                if(s.nome && !isGhost) {
                    selOp.innerHTML += `<option value="${s.nome}">${s.nome} ${s.cognome || ''}</option>`; 
                }
            });
            selOp.value = currentVal;
        }
        
        const d = document.getElementById("mainDate").value; if(!d) return;
        const slots = window.getSlots();
        let dayApps = window.normalizeFbArray(window.db.app[d]);
        let dayReqs = window.normalizeFbArray(window.db.requests[d]);

        if(window.isDayClosed(d)) {
            document.getElementById("mainDateControls").style.border = "2px solid var(--red)";
            document.getElementById("mainDateControls").style.boxShadow = "0 0 10px rgba(239, 68, 68, 0.4)";
            document.getElementById("mainDateControls").title = "Giornata Chiusa dal Manager - Modifiche disabilitate";
        } else {
            document.getElementById("mainDateControls").style.border = "1px solid var(--border-line)";
            document.getElementById("mainDateControls").style.boxShadow = "none";
            document.getElementById("mainDateControls").title = "";
        }

        let cabineConfig = [];
        if(window.db.settings && window.db.settings.cabine_config) {
            cabineConfig = Array.isArray(window.db.settings.cabine_config) ? window.db.settings.cabine_config : Object.values(window.db.settings.cabine_config);
        } else if(window.db.settings && window.db.settings.cabine) {
            const num = parseInt(window.db.settings.cabine) || 2;
            for(let i=0; i<num; i++) cabineConfig.push({ attiva: true, nome: `Cabina ${i+1}`, start: "10:00", end: "20:00" });
        } else {
            cabineConfig = [{ attiva: true, nome: "Cabina 1", start: "10:00", end: "20:00" }, { attiva: true, nome: "Cabina 2", start: "10:00", end: "20:00" }];
        }

        let h = "";
        cabineConfig.forEach((cab, index) => {
            const cabNum = index + 1;
            if(cab.attiva === false) return; 
            
            const startM = window.tToM(cab.orari ? cab.orari.start : "10:00");
            const endM = window.tToM(cab.orari ? cab.orari.end : "20:00");

            h += `<div class="colonna"><div class="col-head">${cab.nome || ('CABINA ' + cabNum)}</div>`;
            
            slots.forEach(s => {
                const sMin = window.tToM(s);
                const slotAttrs = `data-ora="${s}" data-cab="${cabNum}" ondragover="sysAllowDrop(event)" ondragleave="sysDragLeave(event)" ondrop="sysDrop(event)"`;
                
                if(sMin < startM || sMin >= endM) {
                    h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot cabina-chiusa-bg" style="background: repeating-linear-gradient(45deg, rgba(0,0,0,0.05), rgba(0,0,0,0.05) 10px, transparent 10px, transparent 20px); cursor:not-allowed;" title="Fuori Servizio"></div></div>`;
                    return; 
                }

                const startApp = dayApps.find(x => {
                    const xM = window.tToM(x.ora);
                    return parseInt(x.cab) === cabNum && xM >= sMin && xM < (sMin + 15);
                });
                
                const busyApp = dayApps.find(x => {
                    const start = window.tToM(x.ora); const end = start + (parseInt(x.dur) || 30);
                    return parseInt(x.cab) === cabNum && sMin >= start && sMin < end && !startApp; 
                });
                
                const shadowApp = dayApps.find(x => {
                    const aStart = window.tToM(x.ora); const aEnd = aStart + (parseInt(x.dur) || 30);
                    return parseInt(x.cab) === cabNum && sMin >= aEnd && sMin < (aEnd + 10);
                });

                const startReq = dayReqs.find(x => {
                    if(x.status !== 'pending') return false;
                    const xM = window.tToM(x.ora);
                    return parseInt(x.cab) === cabNum && xM >= sMin && xM < (sMin + 15);
                });
                const busyReq = dayReqs.find(x => { 
                    if(x.status !== 'pending') return false; 
                    const start = window.tToM(x.ora); const end = start + (parseInt(x.dur) || 30); 
                    return parseInt(x.cab) === cabNum && sMin >= start && sMin < end && !startReq; 
                });
                
                if(startApp) {
                    let isEseg = startApp.pagato ? "pagato-style" : (startApp.eseguito ? "eseguito-style" : "");
                    const slotsCount = Math.ceil((parseInt(startApp.dur) || 30) / 15);
                    const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                    let noteHtml = startApp.note ? `<div class="app-note-preview"><i class="material-icons-round" style="font-size:10px; vertical-align:middle">chat</i> ${startApp.note}</div>` : '';
                    let safeName = (startApp.cog || 'N.D.').replace(/'/g, "\\'");
                    
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs}>
                            <div class="app-base ${isEseg}" style="${hCss}" draggable="true" ondragstart="sysDragStart(event, '${startApp.id}')" ondragend="sysDragEnd(event)" onclick="sysOpenEdit('${startApp.id}')">
                                <div class="app-info-col">
                                    <b style="cursor:pointer; pointer-events:auto;" onclick="sysOpenCustomerProfile(event, '${safeName}')">Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                    <span style="font-size:11px; margin-bottom:2px; opacity:0.9;">${startApp.serv || '-'} (${startApp.dur||30} min)</span>
                                    <span style="font-size:10px; font-weight:bold; color:var(--gold);">OP: ${startApp.op || '-'}</span>
                                    ${noteHtml}
                                </div>
                                <button class="btn-quick-eseg" onclick="sysToggleEseguitoAgenda(event, '${d}', '${startApp.id}')"><i class="material-icons-round">check</i></button>
                            </div>
                          </div></div>`;
                } else if(busyApp) { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs}>
                              <div class="app-busy" data-id="${busyApp.id}" onclick="sysOpenEdit('${busyApp.id}')"></div>
                          </div></div>`;
                } else if(shadowApp && !startReq && !busyReq) {
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot shadow-block" ${slotAttrs} onclick="sysOpenSlot('${s}', ${cabNum})">
                              <i class="material-icons-round">cleaning_services</i> RIORDINO
                          </div></div>`;
                } else if(startReq) {
                    const slotsCount = Math.ceil((parseInt(startReq.dur) || 30) / 15); 
                    const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                    let noteHtml = startReq.note ? `<div class="app-note-preview"><i class="material-icons-round" style="font-size:10px; vertical-align:middle">chat</i> ${startReq.note}</div>` : '';
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs}>
                              <div class="app-base req-style" style="${hCss}" onclick="sysOpenRequestSidebar('${startReq.id}')">
                                <div class="app-info-col">
                                    <b><i class="material-icons-round" style="font-size:12px">notifications_active</i> RICHIESTA SPA</b>
                                    <span style="font-size:11px; margin-bottom:2px; opacity:0.9;">Cam ${startReq.cam || '?'} - ${startReq.cog || 'Ospite'}</span>
                                    <span style="font-size:10px; font-weight:bold;">${startReq.serv || '-'} (${startReq.dur||30} min)</span>
                                    ${noteHtml}
                                </div>
                            </div>
                          </div></div>`;
                } else if(busyReq) { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs}>
                              <div class="app-busy req-busy" data-id="${busyReq.id}" onclick="sysOpenRequestSidebar('${busyReq.id}')"></div>
                          </div></div>`;
                } else { 
                    h += `<div class="time-row"><div class="time-lbl">${s}</div>
                          <div class="slot" ${slotAttrs} onclick="sysOpenSlot('${s}', ${cabNum})"></div>
                          </div>`; 
                }
            });
            h += `</div>`;
        });
        
        grid.innerHTML = h;
        if(window.sysApplyZoom) window.sysApplyZoom();
    } catch(err) {
        console.error("Errore nel render della griglia: ", err);
    }
};

window.sysSetZoom = function(offset) {
    const slider = document.getElementById('gridZoom');
    if(!slider) return;
    let val = parseInt(slider.value) + offset;
    if(val < 50) val = 50;
    if(val > 150) val = 150;
    slider.value = val;
    window.sysApplyZoom();
};

window.sysApplyZoom = function() {
    const slider = document.getElementById('gridZoom');
    if(!slider) return;
    const scale = parseInt(slider.value) / 100;
    const baseHeight = 75; 
    const newHeight = Math.floor(baseHeight * scale);
    
    let styleEl = document.getElementById('dynamicZoomStyle');
    if(!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'dynamicZoomStyle';
        document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `.time-row { height: ${newHeight}px !important; }`;
};

// ==========================================
// DRAG AND DROP - SPOSTAMENTO RAPIDO 15 MIN
// ==========================================
window.sysDragStart = function(e, appId) { 
    window.isDraggingApp = true;
    window.draggedAppId = appId; 
    e.dataTransfer.setData("text/plain", appId); 
    
    const ghost = document.createElement('div');
    ghost.className = 'dragging-ghost-mini';
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 20, 20);
    setTimeout(() => ghost.remove(), 1);

    setTimeout(() => {
        if(e.target) {
            e.target.classList.add('dragging');
            e.target.style.opacity = "0.01";
            e.target.style.pointerEvents = "none";
        }
    }, 10);
};

window.sysDragEnd = function(e) {
    window.isDraggingApp = false;
    window.draggedAppId = null;
    if(e.target) {
        e.target.classList.remove('dragging');
        e.target.style.opacity = "1";
        e.target.style.pointerEvents = "auto";
    }
    document.querySelectorAll('.slot').forEach(s => s.classList.remove('drag-over'));
};

window.sysAllowDrop = function(e) { 
    const slot = e.target.closest('.slot');
    if(!slot) return;

    const busyEl = slot.querySelector('.app-busy');
    if(busyEl && busyEl.getAttribute('data-id') !== window.draggedAppId) return; 
    if(slot.querySelector('.cabina-chiusa-bg')) return;

    e.preventDefault(); 
    slot.classList.add('drag-over'); 
};

window.sysDragLeave = function(e) { 
    const slot = e.target.closest('.slot');
    if(slot) slot.classList.remove('drag-over'); 
};

window.sysDrop = function(e) { 
    e.preventDefault(); 
    window.isDraggingApp = false;
    document.querySelectorAll('.slot').forEach(s => s.classList.remove('drag-over'));

    const slot = e.target.closest('.slot'); 
    if(!slot) return;

    const appId = e.dataTransfer.getData("text/plain") || window.draggedAppId; 
    if(!appId) return;

    const busyEl = slot.querySelector('.app-busy');
    if(busyEl && busyEl.getAttribute('data-id') !== appId) return;
    if(slot.querySelector('.cabina-chiusa-bg')) return;
    
    const newOra = slot.getAttribute('data-ora');
    const newCab = slot.getAttribute('data-cab');

    if(newOra && newCab) {
        window.sysMoveAppointment(appId, newOra, newCab); 
    }
};

window.sysMoveAppointment = function(appId, newOra, newCab) {
    const d = document.getElementById("mainDate").value; 
    if(!d || !window.twStructId) return;
    if(window.isDayClosed(d)) return window.showErrorToast("⛔ GIORNATA CHIUSA: Impossibile spostare appuntamenti.");

    const appRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app`);
    
    appRoot.child(d).once('value').then(snap => {
        let apps = window.normalizeFbArray(snap.val());

        const idx = apps.findIndex(x => x.id === appId);
        if(idx > -1) {
            const appToMove = apps[idx];
            const oldOra = appToMove.ora;
            
            if(appToMove.ora === newOra && String(appToMove.cab) === String(newCab)) return; 
            
            const startMin = window.tToM(newOra); 
            const appDur = parseInt(appToMove.dur) || 30; 
            const endMin = startMin + appDur;
            
            let hardCollision = false;
            let shadowCollision = false;

            apps.forEach(a => { 
                if(a.id === appId || parseInt(a.cab) !== parseInt(newCab)) return; 
                const aStart = window.tToM(a.ora); 
                const aEnd = aStart + (parseInt(a.dur) || 30); 
                if(startMin < aEnd && endMin > aStart) hardCollision = true; 
                else if(startMin < aEnd + 10 && endMin > aStart) shadowCollision = true;
            });

            if(hardCollision) { window.showErrorToast("Orario già occupato da un altro trattamento!"); return; }
            
            if (shadowCollision && !window.bypassShadow) {
                window.tempShadowApp = null;
                window.tempShadowMoveData = { appId: appId, newOra: newOra, newCab: newCab };
                document.getElementById('shadowWarningModal').style.display = 'flex';
                return; 
            }

            window.bypassShadow = false;

            apps[idx].ora = newOra; 
            apps[idx].cab = parseInt(newCab);
            
            appRoot.child(d).set(apps).then(() => { 
                window.showToast("Spostamento 15min eseguito con successo!"); 
                const operatorName = localStorage.getItem("tw_user") || "Staff SPA";
                const priceStr = parseFloat(appToMove.price || 0).toFixed(2);
                const servDetail = `${appToMove.serv||'N.D.'} [${appToMove.dur||30} min - ${priceStr} €]`;
                if(typeof window.sysPushAuditLog === 'function') window.sysPushAuditLog('SPOSTAMENTO RAPIDO', `Cliente: ${appToMove.cog||'N.D.'} | Servizio: ${servDetail} | Da ${oldOra} a ${newOra} | Cabina ${newCab}`, operatorName);
            });
        }
    });
};