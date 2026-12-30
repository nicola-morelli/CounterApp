import { state } from './state.js';
import {
    currentUser, initFirebase, subscribeToRoom, unsubscribeAll,
    createProfile, updateProfile, deleteMemberDoc, setRoomMeta,
    addIncrement, deleteLogAndDecrement, addLogReaction
} from './firebase.js';
import { renderCharts, renderHeatmap } from './charts.js';
import {
    showToast, spawnConfettiAndFloat, showView, hideLoading,
    updateRoomEmojiUI, renderEmojiPicker, renderProfilesList,
    renderGoalProgress, renderAdminUI, renderDashboard,
    renderDashboardLastActivity, renderStreakAndChallenge,
    renderLeaderboard, renderHistoryAndStats, buildWrappedSummary, openWrappedModal
} from './ui.js';

function setupPWA() {
    const svgIcon = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
            <rect width="512" height="512" rx="120" fill="#000000"/>
            <circle cx="256" cy="256" r="170" fill="#ACFF00"/>
            <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Inter, sans-serif" font-weight="900" font-size="190" fill="#000000">+1</text>
        </svg>`;
    const iconUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgIcon);
    document.getElementById('pwa-icon').href = iconUrl;

    const manifest = {
        name: "CounterApp",
        short_name: "CounterApp",
        description: "Traccia le attività di gruppo con i tuoi amici in tempo reale.",
        start_url: window.location.href,
        display: "standalone",
        background_color: "#000000",
        theme_color: "#000000",
        orientation: "portrait",
        icons: [
            { src: iconUrl, sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
            { src: iconUrl, sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
        ]
    };
    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    document.getElementById('pwa-manifest').href = URL.createObjectURL(manifestBlob);
}

const adminHandlers = {
    onTransferAdmin: async (targetId) => {
        try {
            await setRoomMeta({ adminId: targetId });
            showToast("Ruolo Admin trasferito!");
        } catch (err) {
            console.error(err);
            showToast("Errore trasferimento admin", "error");
        }
    },
    onDeleteMember: async (memberId, memberName) => {
        if (!confirm(`Vuoi davvero eliminare il profilo di "${memberName}" dal gruppo?`)) return;
        try {
            await deleteMemberDoc(memberId);
            showToast(`Profilo "${memberName}" eliminato`);
        } catch (err) {
            console.error(err);
            showToast("Controlla la regola 'allow delete: if true' su Firebase", "error");
        }
    }
};

const logHandlers = {
    onDeleteLog: async (logId) => {
        if (!currentUser || !state.roomCode || !state.profileId) return;
        try {
            await deleteLogAndDecrement(logId);
            showToast("Voce rimossa e contatore aggiornato");
        } catch (err) {
            console.error(err);
            showToast("Errore durante l'eliminazione", "error");
        }
    },
    onReactLog: async (logId, emoji) => {
        if (!currentUser || !state.roomCode) return;
        try {
            await addLogReaction(logId, emoji);
        } catch (err) {
            console.error(err);
            showToast("Errore invio reazione", "error");
        }
    }
};

function handleSelectProfile(profile) {
    state.profileId = profile.id;
    localStorage.setItem('cc_profile_id', profile.id);
    renderDashboard();
    renderStreakAndChallenge();
    renderGoalProgress();
    renderAdminUI(adminHandlers);
    renderCharts();
    renderHeatmap();
    showView('view-main');
    showToast(`Bentornato, ${profile.name}!`);
}

function connectRoom(roomCode) {
    subscribeToRoom(roomCode, {
        onMeta: () => {
            updateRoomEmojiUI();
            renderGoalProgress();
            renderAdminUI(adminHandlers);
        },
        onProfiles: () => {
            renderProfilesList(handleSelectProfile);
            if (state.profileId) {
                const myProfile = state.profiles.find(p => p.id === state.profileId);
                if (myProfile) {
                    renderDashboard();
                    renderGoalProgress();
                    renderAdminUI(adminHandlers);
                    renderCharts();
                } else {
                    state.profileId = null;
                    localStorage.removeItem('cc_profile_id');
                    showView('view-profile');
                }
            }
        },
        onLogs: () => {
            renderHistoryAndStats(logHandlers);
            renderDashboardLastActivity();
            renderStreakAndChallenge();
            renderLeaderboard();
            renderCharts();
            renderHeatmap();
        },
        onError: (msg) => showToast(msg, "error")
    });
}

function exportCSV() {
    if (state.logs.length === 0) {
        showToast("Nessun dato da esportare", "error");
        return;
    }
    const rows = [['Data', 'Utente', 'Nota']];
    state.logs.forEach(l => {
        const d = l.timestamp ? new Date(l.timestamp).toLocaleString('it-IT') : '';
        const name = (l.memberName || '').replace(/"/g, '""');
        const note = (l.note || '').replace(/"/g, '""');
        rows.push([`"${d}"`, `"${name}"`, `"${note}"`]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `counterapp-${state.roomCode || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV scaricato!");
}

function bindEvents() {
    document.getElementById('room-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = document.getElementById('room-code-input').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
        if (raw.length < 3) {
            showToast("Usa almeno 3 lettere o numeri", "error");
            return;
        }
        state.roomCode = raw;
        state.profileId = null;
        state.roomEmoji = '👥';
        state.goalCelebrated = false;
        state.showAllLogs = false;
        localStorage.setItem('cc_room_code', raw);
        localStorage.removeItem('cc_profile_id');
        connectRoom(raw);
        showView('view-profile');
    });

    document.querySelectorAll('.period-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            state.period = btn.dataset.period;
            state.showAllLogs = false;
            document.querySelectorAll('.period-btn').forEach(b => {
                const active = b.dataset.period === state.period;
                b.classList.toggle('bg-[#ACFF00]', active);
                b.classList.toggle('text-black', active);
                b.classList.toggle('text-zinc-400', !active);
            });
            renderLeaderboard();
            renderHistoryAndStats(logHandlers);
            renderCharts();
        });
    });

    document.getElementById('btn-toggle-logs').addEventListener('click', () => {
        state.showAllLogs = !state.showAllLogs;
        renderHistoryAndStats(logHandlers);
        if (!state.showAllLogs) {
            document.getElementById('activity-log-header')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });

    document.querySelectorAll('.quick-note-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const input = document.getElementById('increment-note-input');
            input.value = chip.textContent.trim();
            input.focus();
        });
    });

    document.getElementById('btn-export-csv').addEventListener('click', exportCSV);
    document.getElementById('btn-open-wrapped').addEventListener('click', openWrappedModal);
    document.getElementById('btn-open-wrapped-2').addEventListener('click', openWrappedModal);
    document.getElementById('btn-close-wrapped').addEventListener('click', () => document.getElementById('wrapped-modal').classList.add('hidden'));
    document.getElementById('btn-share-wrapped').addEventListener('click', () => {
        const w = buildWrappedSummary();
        const text = [
            `✨ CounterApp Wrapped ${w.year} (${state.roomCode})`,
            `🏆 Totale gruppo: ${w.total}`,
            `🥇 Campione: ${w.winner ? w.winner.name : '-'}`,
            `📅 Giorno record: ${w.bestDayCount > 0 ? `${w.bestDay} (${w.bestDayCount})` : '-'}`,
            `📝 Nota top: ${w.topNoteCount > 0 ? w.topNote : '-'}`
        ].join('\n');
        const temp = document.createElement('textarea');
        temp.value = text;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        showToast("Riepilogo copiato!");
    });

    document.getElementById('custom-profile-emoji').addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (val) {
            state.selectedEmoji = val;
            renderEmojiPicker();
        }
    });

    document.getElementById('create-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nameInput = document.getElementById('new-profile-name');
        const customEmojiInput = document.getElementById('custom-profile-emoji');
        const name = nameInput.value.trim();
        const finalEmoji = customEmojiInput.value.trim() || state.selectedEmoji || '😎';
        if (!name || !currentUser || !state.roomCode) return;

        try {
            const newId = await createProfile(name, finalEmoji);
            nameInput.value = '';
            state.profileId = newId;
            localStorage.setItem('cc_profile_id', newId);
            renderDashboard();
            showView('view-main');
            showToast(`Benvenuto nel gruppo, ${name}!`);
        } catch (err) {
            console.error(err);
            showToast("Errore creazione profilo", "error");
        }
    });

    let isIncrementing = false;
    document.getElementById('btn-increment').addEventListener('click', async () => {
        if (isIncrementing || !currentUser || !state.roomCode || !state.profileId) return;
        const myProfile = state.profiles.find(p => p.id === state.profileId);
        if (!myProfile) return;

        isIncrementing = true;
        if (navigator.vibrate) navigator.vibrate(25);
        const ring = document.getElementById('pulse-ring');
        ring.classList.remove('animate-pulse-ring');
        void ring.offsetWidth;
        ring.classList.add('animate-pulse-ring');
        spawnConfettiAndFloat();

        const noteInput = document.getElementById('increment-note-input');
        const note = noteInput.value.trim();
        noteInput.value = '';

        try {
            await addIncrement(myProfile, note);
            showToast("+1 aggiunto!");
        } catch (err) {
            console.error(err);
            showToast("Errore di rete, riprova", "error");
        } finally {
            isIncrementing = false;
        }
    });

    document.getElementById('btn-undo').addEventListener('click', async () => {
        const myLogs = state.logs.filter(l => l.memberId === state.profileId);
        if (myLogs.length === 0) return;
        await logHandlers.onDeleteLog(myLogs[0].id);
    });

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            state.activeTab = tab;
            ['counter', 'leaderboard', 'history'].forEach(t => {
                document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
            });
            document.querySelectorAll('.nav-btn').forEach(b => {
                const active = b.dataset.tab === tab;
                b.classList.toggle('text-[#ACFF00]', active);
                b.classList.toggle('text-zinc-500', !active);
            });
            if (tab === 'history') {
                setTimeout(() => { renderCharts(); renderHeatmap(); }, 50);
            }
        });
    });

    const settingsModal = document.getElementById('settings-modal');
    document.getElementById('btn-open-settings').addEventListener('click', () => {
        const myProfile = state.profiles.find(p => p.id === state.profileId);
        if (myProfile) {
            document.getElementById('edit-profile-name').value = myProfile.name || '';
            document.getElementById('edit-profile-emoji').value = myProfile.emoji || '😎';
        }
        document.getElementById('edit-group-emoji').value = state.roomEmoji || '👥';
        document.getElementById('edit-goal-label').value = state.goalLabel || '';
        document.getElementById('edit-goal-target').value = state.goalTarget || '';
        renderAdminUI(adminHandlers);
        settingsModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => settingsModal.classList.add('hidden'));
    settingsModal.addEventListener('click', (e) => { if (e.target === settingsModal) settingsModal.classList.add('hidden'); });

    document.getElementById('btn-claim-admin').addEventListener('click', async () => {
        try {
            await setRoomMeta({ adminId: state.profileId });
            showToast("Ora sei l'Admin della stanza!");
        } catch (err) {
            console.error(err);
            showToast("Errore assegnazione admin", "error");
        }
    });

    document.getElementById('edit-profile-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newName = document.getElementById('edit-profile-name').value.trim();
        const newEmoji = document.getElementById('edit-profile-emoji').value.trim() || '😎';
        if (!newName) return;
        try {
            await updateProfile(state.profileId, newName, newEmoji);
            showToast("Profilo aggiornato!");
            settingsModal.classList.add('hidden');
        } catch (err) {
            console.error(err);
            showToast("Errore aggiornamento profilo", "error");
        }
    });

    document.getElementById('edit-group-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const newEmoji = document.getElementById('edit-group-emoji').value.trim() || '👥';
        try {
            await setRoomMeta({ emoji: newEmoji });
            state.roomEmoji = newEmoji;
            localStorage.setItem('cc_room_emoji', newEmoji);
            updateRoomEmojiUI();
            showToast("Emoji del gruppo aggiornata!");
        } catch (err) {
            console.error(err);
            showToast("Errore aggiornamento gruppo", "error");
        }
    });

    document.getElementById('edit-goal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const label = document.getElementById('edit-goal-label').value.trim() || 'Obiettivo gruppo';
        const target = Math.max(0, Number(document.getElementById('edit-goal-target').value) || 0);
        try {
            await setRoomMeta({ goalLabel: label, goalTarget: target });
            state.goalCelebrated = false;
            showToast(target > 0 ? "Obiettivo salvato!" : "Obiettivo rimosso");
        } catch (err) {
            console.error(err);
            showToast("Errore salvataggio obiettivo", "error");
        }
    });

    document.getElementById('btn-copy-room').addEventListener('click', () => {
        const temp = document.createElement('input');
        temp.value = state.roomCode;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        showToast("Codice stanza copiato!");
    });

    document.getElementById('btn-copy-invite').addEventListener('click', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('room', state.roomCode);
        const temp = document.createElement('input');
        temp.value = url.toString();
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        showToast("Link di invito copiato!");
    });

    document.getElementById('btn-switch-profile').addEventListener('click', () => {
        settingsModal.classList.add('hidden');
        state.profileId = null;
        localStorage.removeItem('cc_profile_id');
        showView('view-profile');
    });

    const leaveRoom = () => {
        settingsModal.classList.add('hidden');
        unsubscribeAll();
        state.roomCode = null;
        state.profileId = null;
        state.roomEmoji = '👥';
        state.adminId = null;
        state.goalTarget = 0;
        state.goalLabel = '';
        state.showAllLogs = false;
        state.profiles = [];
        state.logs = [];
        localStorage.removeItem('cc_room_code');
        localStorage.removeItem('cc_profile_id');
        localStorage.removeItem('cc_room_emoji');
        document.getElementById('room-code-input').value = '';
        showView('view-room');
    };
    document.getElementById('btn-leave-room').addEventListener('click', leaveRoom);
    document.getElementById('btn-change-room-from-profile').addEventListener('click', leaveRoom);
}

async function initApp() {
    //setupPWA();
    renderEmojiPicker();
    bindEvents();

    try {
        await initFirebase();

        const urlParams = new URLSearchParams(window.location.search);
        const invitedRoom = urlParams.get('room');
        if (invitedRoom) {
            const cleanRoom = invitedRoom.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
            if (cleanRoom.length >= 3) {
                if (state.roomCode !== cleanRoom) {
                    state.profileId = null;
                    localStorage.removeItem('cc_profile_id');
                }
                state.roomCode = cleanRoom;
                localStorage.setItem('cc_room_code', cleanRoom);
            }
        }

        if (state.roomCode) {
            connectRoom(state.roomCode);
            showView(state.profileId ? 'view-main' : 'view-profile');
        } else {
            showView('view-room');
        }
    } catch (err) {
        console.error("Errore init:", err);
        showToast("Impossibile connettersi al cloud", "error");
        showView('view-room');
    } finally {
        hideLoading();
    }
}

window.addEventListener('load', initApp);
