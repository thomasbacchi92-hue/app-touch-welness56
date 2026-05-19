/* master core/Desktop_Radar.js - Motore di Ricerca e Spostamento Rapido (Desktop) */

window.sysOpenSearchEngine = function(isMove) {
    window.searchContextAppId = isMove ? document.getElementById("mId").value : null;
    if(isMove) window.closeSidebar(null, true);
    
    const dEl = document.getElementById("aDate");
    const sDate = document.getElementById("sDate");
    if(dEl && dEl.value && sDate) {
        sDate.value = dEl.value;
    }

    const selOp = document.getElementById("sOpSearch");
    if(selOp) {
        selOp.innerHTML = '<option value="">Qualsiasi</option>';
        Object.values(window.allUsersData).forEach(u => {
            // FILTRO ANTI-FANTASMA
            const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
            if(String(u.structureId) === String(window.twStructId) && !isGhost) {
                selOp.innerHTML += `<option value="${u.nick}">${u.name} ${u.surname||''} (${u.nick})</option>`;
            }
        });
    }

    document.getElementById('searchEngineModal').style.display = 'flex';
    const resDiv = document.getElementById('searchResults');
    if(resDiv) {
        resDiv.innerHTML = `
            <div style='text-align:center; padding:60px 20px; color:var(--text-muted);'>
                <i class='material-icons-round' style='font-size:64px; opacity:0.5; margin-bottom:15px;'>manage_search</i>
                <h3 style='margin:0;'>Imposta i filtri e avvia la ricerca</h3>
                <p style="font-size:13px; max-width:300px; margin:10px auto 0;">Il sistema incrocerà le disponibilità delle cabine, degli operatori e i tempi di riordino per trovare lo slot perfetto.</p>
            </div>
        `;
    }
};

window.sysExecuteSearch = function() {
    const d = document.getElementById("sDate").value;
    const startMin = window.tToM(document.getElementById("sTimeStart").value || "10:00");
    const endMin = window.tToM(document.getElementById("sTimeEnd").value || "20:00");
    const dur = parseInt(document.getElementById("sDur").value || 30);
    const reqGender = document.getElementById("sGender").value;
    const reqOp = document.getElementById("sOpSearch").value;
    
    const resDiv = document.getElementById('searchResults');
    resDiv.innerHTML = "<div style='text-align:center; padding:60px 20px; color:var(--accent);'><i class='material-icons-round' style='font-size:48px; animation: spin 1s linear infinite;'>autorenew</i><br><h3 style='margin-top:15px;'>Ricerca in corso...</h3></div>";

    const nCab = (window.db.settings && window.db.settings.cabine) ? parseInt(window.db.settings.cabine) : 5;
    const dayApps = window.normalizeFbArray(window.db.app[d]);
    const dayReqs = window.normalizeFbArray(window.db.requests[d]);
    
    // FILTRO ANTI-FANTASMA SUI RISULTATI DELLA RICERCA
    const validOps = Object.values(window.allUsersData).filter(u => {
        const isGhost = (u.attivo === false || u.attiva === false || u.eliminato === true || u.deleted === true || u.attivo === "false" || u.attiva === "false" || u.eliminato === "true" || u.deleted === "true");
        return String(u.structureId) === String(window.twStructId) && !isGhost;
    });

    const matchingOps = validOps.filter(u => {
        const n = u.nick;
        if(reqOp && n !== reqOp) return false;
        if(reqGender) {
            const sesso = (u.sesso || u.gender || "").toUpperCase();
            if(sesso !== reqGender && sesso.charAt(0) !== reqGender) return false;
        }
        return true;
    });

    const results = [];
    for(let m = startMin; m <= endMin - dur; m += 15) {
        const isAnyOpFree = matchingOps.some(op => {
            const opName = op.nick;
            const isOpBusy = dayApps.some(a => {
                if(window.searchContextAppId && String(a.id) === String(window.searchContextAppId)) return false;
                if(String(a.op).toLowerCase().trim() !== String(opName).toLowerCase().trim()) return false;
                const as = window.tToM(a.ora); const ae = as + (parseInt(a.dur)||30) + 10;
                return (m < ae && (m+dur+10) > as);
            });
            return !isOpBusy;
        });

        if(!isAnyOpFree) continue;

        const freeCabs = [];
        for(let c=1; c<=nCab; c++) {
            const cBusy = dayApps.some(a => { 
                if(window.searchContextAppId && String(a.id) === String(window.searchContextAppId)) return false;
                const as = window.tToM(a.ora); const ae = as + (parseInt(a.dur)||30) + 10; 
                return parseInt(a.cab) === c && m < ae && (m+dur+10) > as; 
            });
            const rBusy = dayReqs.some(r => { 
                if(r.status !== 'pending') return false;
                const rs = window.tToM(r.ora); const re = rs + (parseInt(r.dur)||30); 
                return parseInt(r.cab) === c && m < re && (m+dur) > rs; 
            });
            if(!cBusy && !rBusy) freeCabs.push(c);
        }
        if(freeCabs.length > 0) results.push({time: window.mToT(m), cabs: freeCabs});
    }

    if(results.length === 0) { 
        resDiv.innerHTML = "<div style='text-align:center; color:var(--red); padding:60px 20px;'><i class='material-icons-round' style='font-size:64px;'>event_busy</i><h3 style='margin-top:15px;'>Nessuno slot disponibile</h3><p style='font-size:13px; color:var(--text-muted);'>Prova a modificare i filtri (es. cambia orario o rimuovi l'operatore specifico).</p></div>"; 
        return; 
    }
    
    let h = "<h3 style='margin-top:0; color:var(--text-main); border-bottom:1px solid var(--border-line); padding-bottom:10px; margin-bottom:15px;'><i class='material-icons-round' style='vertical-align:middle; color:var(--accent);'>check_circle</i> Slot Disponibili:</h3><div style='display:flex; flex-direction:column; gap:10px; padding-bottom:30px;'>";
    results.forEach(r => {
        const cabStr = encodeURIComponent(JSON.stringify(r.cabs));
        h += `<div style="background:var(--bg-body); border:1px solid var(--border-line); border-radius:10px; padding:15px; display:flex; justify-content:space-between; align-items:center; box-shadow: 0 4px 10px rgba(0,0,0,0.1); transition:0.2s;" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border-line)'">
                <div style="font-size:20px; font-weight:900; color:var(--accent);"><i class="material-icons-round" style="vertical-align:middle; font-size:18px;">schedule</i> ${r.time}</div>
                <div style="font-size:12px; color:var(--text-muted); font-weight:bold; text-transform:uppercase;">${r.cabs.length} Cabine Libere</div>
                <button class="btn-save" style="width:auto; margin:0; padding:10px 20px; font-size:13px; box-shadow:0 4px 10px rgba(56,189,248,0.3);" onclick="sysShowCabinChoice('${d}', '${r.time}', ${dur}, '${cabStr}')">SELEZIONA</button>
              </div>`;
    });
    h += "</div>";
    resDiv.innerHTML = h;
};

window.sysShowCabinChoice = function(date, time, dur, cabStr) {
    const cabins = JSON.parse(decodeURIComponent(cabStr));
    const cModal = document.getElementById('cabinChoiceList');
    document.getElementById('cabinChoiceTimeLabel').innerText = `Orario confermato: ${time}`;
    
    let h = `
        <label style="display:flex; align-items:center; gap:10px; padding:15px; background:rgba(255,255,255,0.05); border:1px solid var(--border-line); border-radius:12px; cursor:pointer; margin-bottom:5px; transition:0.2s;" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border-line)'">
            <input type="radio" name="cabChoice" value="indifferente" checked style="width:20px; height:20px; margin:0; accent-color:var(--accent); cursor:pointer;"> <b style="color:var(--text-main); font-size:15px;">Qualsiasi Cabina Libera</b>
        </label>
    `;
    cabins.forEach(c => {
        h += `<label style="display:flex; align-items:center; gap:10px; padding:15px; background:rgba(255,255,255,0.05); border:1px solid var(--border-line); border-radius:12px; cursor:pointer; margin-bottom:5px; transition:0.2s;" onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='var(--border-line)'">
                <input type="radio" name="cabChoice" value="${c}" style="width:20px; height:20px; margin:0; accent-color:var(--accent); cursor:pointer;"> <b style="color:var(--text-main); font-size:15px;">Cabina ${c}</b>
              </label>`;
    });
    
    cModal.innerHTML = h;
    document.getElementById('cabinChoiceModal').style.display = 'flex';
    window.tempCabinSearchData = { date, time, dur, cabins };
};

window.sysConfirmCabinAndSearch = function() {
    if(!window.tempCabinSearchData) return;
    const { date, time, dur, cabins } = window.tempCabinSearchData;
    const radios = document.getElementsByName('cabChoice');
    let selectedCab = "indifferente";
    for(let i=0; i<radios.length; i++) { if(radios[i].checked) { selectedCab = radios[i].value; break; } }
    if(selectedCab === "indifferente") selectedCab = cabins[0];

    document.getElementById('cabinChoiceModal').style.display = 'none';
    document.getElementById('searchEngineModal').style.display = 'none';

    if(window.searchContextAppId) {
        const appId = window.searchContextAppId;
        const appRoot = firebase.database().ref(`MASTER_ADMIN_DB/structures_data/${window.twStructId}/app/${date}`);
        appRoot.once('value').then(snap => {
            let apps = window.normalizeFbArray(snap.val());
            const idx = apps.findIndex(x => x.id === appId);
            if(idx > -1) {
                const oldOra = apps[idx].ora;
                apps[idx].ora = time;
                apps[idx].cab = parseInt(selectedCab);
                appRoot.set(apps).then(() => {
                    window.showToast("Spostamento Rapido Eseguito!");
                    if(document.getElementById("mainDate").value !== date) {
                        document.getElementById("mainDate").value = date;
                    }
                    if(typeof window.render === 'function') window.render();
                    window.searchContextAppId = null;
                    const operatorName = localStorage.getItem("tw_user") || "Staff SPA";
                    if(typeof window.sysPushAuditLog === 'function') window.sysPushAuditLog('SPOSTAMENTO RADAR', `Cliente: ${apps[idx].cog} | Da ${oldOra} a ${time} | Cabina ${selectedCab}`, operatorName);
                });
            } else {
                window.showErrorToast("Errore: L'appuntamento non si trova in questa data.");
            }
        });
    } else {
        if(document.getElementById("mainDate").value !== date) {
            document.getElementById("mainDate").value = date;
            if(typeof window.render === 'function') window.render();
        }
        window.sysOpenSlot(time, selectedCab);
        setTimeout(() => {
            const dEl = document.getElementById("aDur");
            if(dEl) dEl.value = dur;
            const reqOp = document.getElementById("sOpSearch") ? document.getElementById("sOpSearch").value : "";
            if(reqOp && document.getElementById("aOp")) document.getElementById("aOp").value = reqOp;
        }, 100);
    }
};