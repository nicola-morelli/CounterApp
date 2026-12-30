import { EMOJIS, REACTIONS, DEFAULT_LOGS_LIMIT, MAX_LOGS_LIMIT } from './config.js';
import {
    state, escapeHtml, formatRelativeDate, formatFullDate,
    getFilteredLogs, getRankedProfilesForPeriod
} from './state.js';

export function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    const colors = type === 'error'
        ? 'bg-red-950/90 border-red-500/40 text-red-200'
        : 'bg-[#141414]/95 border-[#ACFF00]/40 text-white';

    toast.className = `animate-pop-in flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-md ${colors}`;
    toast.innerHTML = `<span>${type === 'error' ? '⚠️' : '✓'}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        toast.style.transition = 'all 0.25s ease';
        setTimeout(() => toast.remove(), 250);
    }, 2600);
}

export function spawnConfettiAndFloat(big = false) {
    const container = document.getElementById('btn-fx-container');
    if (!container) return;

    const plus = document.createElement('span');
    plus.textContent = big ? '🎉 GOAL!' : '+1';
    plus.className = 'floating-plus pointer-events-none absolute top-0 left-1/2 z-30 text-2xl font-black text-[#ACFF00] drop-shadow-[0_0_8px_rgba(172,255,0,0.8)] whitespace-nowrap';
    container.appendChild(plus);
    setTimeout(() => plus.remove(), 750);

    const colors = ['#ACFF00', '#ffffff', '#7acc00', '#d9ff80', '#fbbf24'];
    const count = big ? 28 : 12;
    for (let i = 0; i < count; i++) {
        const p = document.createElement('span');
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const dist = (big ? 120 : 85) + Math.random() * 65;
        p.className = 'confetti-piece pointer-events-none absolute top-1/2 left-1/2 z-20 h-2 w-2 rounded-sm';
        p.style.backgroundColor = colors[i % colors.length];
        p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
        p.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
        p.style.setProperty('--rot', `${(Math.random() - 0.5) * 360}deg`);
        container.appendChild(p);
        setTimeout(() => p.remove(), 850);
    }
}

export function showView(viewId) {
    ['view-room', 'view-profile', 'view-main'].forEach(id => {
        const el = document.getElementById(id);
        el.classList.toggle('hidden', id !== viewId);
        el.classList.toggle('flex', id === viewId);
    });
}

export function hideLoading() {
    const loader = document.getElementById('loading-screen');
    loader.style.opacity = '0';
    setTimeout(() => loader.classList.add('hidden'), 300);
}

export function updateRoomEmojiUI() {
    const profileEmoji = document.getElementById('profile-room-emoji');
    const headerEmoji = document.getElementById('header-room-emoji');
    const editGroupInput = document.getElementById('edit-group-emoji');
    if (profileEmoji) profileEmoji.textContent = state.roomEmoji || '👥';
    if (headerEmoji) headerEmoji.textContent = state.roomEmoji || '👥';
    if (editGroupInput && document.activeElement !== editGroupInput) {
        editGroupInput.value = state.roomEmoji || '👥';
    }
}

export function renderEmojiPicker() {
    const container = document.getElementById('emoji-picker');
    container.innerHTML = '';
    EMOJIS.forEach(emoji => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = emoji;
        const isSelected = emoji === state.selectedEmoji;
        btn.className = `flex h-11 items-center justify-center rounded-xl border text-xl transition ${
            isSelected
                ? 'border-[#ACFF00] bg-[#ACFF00]/15 scale-105'
                : 'border-[#262626] bg-[#0a0a0a] hover:bg-[#1f1f1f]'
        }`;
        btn.onclick = () => {
            state.selectedEmoji = emoji;
            const customInput = document.getElementById('custom-profile-emoji');
            if (customInput) customInput.value = emoji;
            renderEmojiPicker();
        };
        container.appendChild(btn);
    });
}

export function renderProfilesList(onSelectProfile) {
    const container = document.getElementById('existing-profiles-container');
    const emptyMsg = document.getElementById('empty-profiles-msg');
    document.getElementById('profile-room-label').textContent = state.roomCode;
    updateRoomEmojiUI();

    container.innerHTML = '';
    if (state.profiles.length === 0) {
        emptyMsg.classList.remove('hidden');
        return;
    }
    emptyMsg.classList.add('hidden');

    state.profiles.forEach(profile => {
        const isAdmin = state.adminId === profile.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flex w-full items-center justify-between rounded-2xl border border-[#262626] bg-[#141414] p-3.5 text-left transition hover:border-[#ACFF00]/50 active:scale-[0.98]';
        btn.innerHTML = `
            <div class="flex items-center gap-3">
                <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0a0a0a] text-2xl border border-[#262626]">${profile.emoji || '😎'}</span>
                <div>
                    <p class="font-bold text-white flex items-center gap-1.5">
                        ${escapeHtml(profile.name)}
                        ${isAdmin ? '<span class="text-[11px]" title="Admin">👑</span>' : ''}
                    </p>
                    <p class="text-xs text-zinc-500">${profile.count || 0} punti totali</p>
                </div>
            </div>
            <span class="text-xs font-bold text-[#ACFF00]">Scegli →</span>
        `;
        btn.onclick = () => onSelectProfile(profile);
        container.appendChild(btn);
    });
}

export function renderGoalProgress() {
    const card = document.getElementById('goal-card');
    if (!card) return;
    if (!state.goalTarget || state.goalTarget <= 0) {
        card.classList.add('hidden');
        return;
    }
    card.classList.remove('hidden');
    const total = state.profiles.reduce((sum, p) => sum + (p.count || 0), 0);
    const pct = Math.min(100, Math.round((total / state.goalTarget) * 100));
    document.getElementById('goal-label').textContent = `🎯 ${state.goalLabel || 'Obiettivo gruppo'}`;
    document.getElementById('goal-progress-text').textContent = `${total} / ${state.goalTarget} (${pct}%)`;
    document.getElementById('goal-progress-bar').style.width = `${pct}%`;

    if (total >= state.goalTarget && !state.goalCelebrated) {
        state.goalCelebrated = true;
        spawnConfettiAndFloat(true);
        showToast("Obiettivo del gruppo raggiunto!");
    }
}

export function renderAdminUI({ onTransferAdmin, onDeleteMember }) {
    const isAdmin = state.adminId && state.adminId === state.profileId;
    const headerBadge = document.getElementById('header-admin-badge');
    const statusText = document.getElementById('admin-status-text');
    const claimBtn = document.getElementById('btn-claim-admin');
    const list = document.getElementById('admin-members-list');

    if (headerBadge) headerBadge.classList.toggle('hidden', !isAdmin);

    if (!state.adminId) {
        statusText.textContent = 'Nessun admin';
        claimBtn.classList.remove('hidden');
        list.classList.add('hidden');
        return;
    }

    const adminProf = state.profiles.find(p => p.id === state.adminId);
    statusText.textContent = isAdmin ? 'Sei tu' : (adminProf ? adminProf.name : 'Assegnato');
    claimBtn.classList.toggle('hidden', Boolean(adminProf));
    list.classList.toggle('hidden', !isAdmin);

    if (isAdmin) {
        list.innerHTML = '';
        state.profiles.forEach(p => {
            const isMe = p.id === state.profileId;
            const row = document.createElement('div');
            row.className = 'flex items-center justify-between rounded-xl border border-[#262626] bg-[#141414] px-3 py-2';
            row.innerHTML = `
                <div class="flex items-center gap-2 min-w-0">
                    <span class="text-base">${p.emoji || '😎'}</span>
                    <span class="text-xs font-bold text-white truncate">${escapeHtml(p.name)}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    ${!isMe ? `
                        <button type="button" data-make-admin="${p.id}" title="Passa ruolo Admin" class="btn-make-admin rounded-lg border border-amber-400/30 bg-amber-400/10 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-400/20">👑</button>
                        <button type="button" data-del-member="${p.id}" data-del-name="${escapeHtml(p.name)}" title="Elimina profilo" class="btn-del-member rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[10px] font-bold text-red-400 hover:bg-red-500/20">Elimina</button>
                    ` : '<span class="text-[10px] text-zinc-500 font-semibold">Tu</span>'}
                </div>
            `;
            list.appendChild(row);
        });

        list.querySelectorAll('.btn-make-admin').forEach(btn => {
            btn.onclick = () => onTransferAdmin(btn.dataset.makeAdmin);
        });
        list.querySelectorAll('.btn-del-member').forEach(btn => {
            btn.onclick = () => onDeleteMember(btn.dataset.delMember, btn.dataset.delName);
        });
    }
}

function computeMyStreak() {
    const myLogs = state.logs.filter(l => l.memberId === state.profileId && l.timestamp);
    if (myLogs.length === 0) return 0;
    const daySet = new Set();
    myLogs.forEach(l => {
        const d = new Date(l.timestamp);
        daySet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    });
    let streak = 0;
    const check = new Date();
    check.setHours(0, 0, 0, 0);
    if (!daySet.has(`${check.getFullYear()}-${check.getMonth()}-${check.getDate()}`)) {
        check.setDate(check.getDate() - 1);
    }
    while (daySet.has(`${check.getFullYear()}-${check.getMonth()}-${check.getDate()}`)) {
        streak++;
        check.setDate(check.getDate() - 1);
    }
    return streak;
}

export function renderStreakAndChallenge() {
    const streak = computeMyStreak();
    const streakEl = document.getElementById('my-streak-display');
    const streakDot = document.getElementById('header-streak-dot');
    if (streakEl) streakEl.innerHTML = `${streak}<span class="text-sm ml-0.5">${streak > 0 ? '🔥' : '💤'}</span>`;
    if (streakDot) streakDot.classList.toggle('hidden', streak < 2);

    const banner = document.getElementById('challenge-banner');
    if (!banner || state.profiles.length === 0 || !state.profileId) return;
    const myIndex = state.profiles.findIndex(p => p.id === state.profileId);
    if (myIndex === -1) return;

    const myScore = state.profiles[myIndex].count || 0;
    if (myIndex === 0) {
        if (state.profiles.length > 1) {
            const gap = myScore - (state.profiles[1].count || 0);
            banner.innerHTML = gap === 0
                ? `👑 Sei a pari merito in vetta con <strong class="text-white">${escapeHtml(state.profiles[1].name)}</strong>!`
                : `👑 Sei <strong class="text-[#ACFF00]">#1</strong> con <strong class="text-white">+${gap}</strong> su ${escapeHtml(state.profiles[1].name)}`;
        } else {
            banner.innerHTML = `👑 Sei il primo della stanza! Invita gli amici per sfidarvi.`;
        }
    } else {
        const ahead = state.profiles[myIndex - 1];
        const diff = (ahead.count || 0) - myScore;
        banner.innerHTML = diff === 0
            ? `⚔️ Testa a testa con <strong class="text-white">${escapeHtml(ahead.name)}</strong>!`
            : `🎯 Ti manca <strong class="text-[#ACFF00]">${diff === 1 ? '1 punto' : diff + ' punti'}</strong> per superare <strong class="text-white">${escapeHtml(ahead.name)}</strong>`;
    }
}

export function renderDashboard() {
    const myProfile = state.profiles.find(p => p.id === state.profileId);
    if (!myProfile) return;

    const rankIndex = state.profiles.findIndex(p => p.id === state.profileId);
    const rank = rankIndex !== -1 ? rankIndex + 1 : '-';

    document.getElementById('header-avatar').textContent = myProfile.emoji || '😎';
    document.getElementById('header-name').textContent = myProfile.name;
    document.getElementById('header-rank-badge').textContent = `#${rank}`;
    document.getElementById('header-room').textContent = state.roomCode;
    document.getElementById('settings-room-code').textContent = state.roomCode;
    updateRoomEmojiUI();

    document.getElementById('my-total-count').textContent = myProfile.count || 0;
    document.getElementById('my-rank-display').textContent = `#${rank}`;
    document.getElementById('my-rank-total').textContent = `/${state.profiles.length}`;

    renderLeaderboard();
    renderDashboardLastActivity();
    renderStreakAndChallenge();
}

export function renderDashboardLastActivity() {
    const myLogs = state.logs.filter(l => l.memberId === state.profileId);
    const lastText = document.getElementById('last-activity-text');
    const undoBtn = document.getElementById('btn-undo');

    if (myLogs.length > 0) {
        const latest = myLogs[0];
        lastText.textContent = `Ultimo: ${formatRelativeDate(latest.timestamp)}${latest.note ? ' • ' + latest.note : ''}`;
        undoBtn.disabled = false;
    } else {
        lastText.textContent = 'Nessuna attività registrata';
        undoBtn.disabled = true;
    }
}

function computeMemberBadges() {
    const badges = {};
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const nightCounts = {}, monthCounts = {}, daySets = {};

    state.logs.forEach(l => {
        if (!l.timestamp || !l.memberId) return;
        const d = new Date(l.timestamp);
        if (d.getHours() >= 0 && d.getHours() < 5) nightCounts[l.memberId] = (nightCounts[l.memberId] || 0) + 1;
        if (d.getMonth() === curMonth && d.getFullYear() === curYear) monthCounts[l.memberId] = (monthCounts[l.memberId] || 0) + 1;
        if (!daySets[l.memberId]) daySets[l.memberId] = new Set();
        daySets[l.memberId].add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    });

    let mvpId = null, maxM = 0;
    Object.entries(monthCounts).forEach(([id, c]) => { if (c > maxM) { maxM = c; mvpId = id; } });
    if (mvpId && maxM > 0) badges[mvpId] = '🏆 MVP mese';

    let nightId = null, maxN = 0;
    Object.entries(nightCounts).forEach(([id, c]) => { if (c > maxN) { maxN = c; nightId = id; } });
    if (nightId && maxN >= 1 && !badges[nightId]) badges[nightId] = '🌙 Il Notturno';

    let sniperId = null, maxD = 0;
    Object.entries(daySets).forEach(([id, s]) => { if (s.size > maxD) { maxD = s.size; sniperId = id; } });
    if (sniperId && maxD >= 3 && !badges[sniperId]) badges[sniperId] = '🎯 Costante';

    return badges;
}

export function renderLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    const podium = document.getElementById('podium-container');
    const ranked = getRankedProfilesForPeriod();
    const badges = computeMemberBadges();

    document.getElementById('leaderboard-count-badge').textContent = `${ranked.length} ${ranked.length === 1 ? 'amico' : 'amici'}`;
    list.innerHTML = '';

    if (ranked.length === 0) {
        podium.classList.add('hidden');
        list.innerHTML = `<div class="rounded-2xl border border-dashed border-[#262626] p-8 text-center text-sm text-zinc-500">Nessun dato in classifica.</div>`;
        return;
    }

    if (ranked.length >= 2) {
        podium.classList.remove('hidden');
        const [p1, p2, p3 = null] = ranked;
        podium.innerHTML = `
            <div class="flex flex-col items-center">
                <span class="text-2xl mb-1">${p2.emoji || '😎'}</span>
                <p class="text-[11px] font-bold text-zinc-300 truncate max-w-[90px]">${escapeHtml(p2.name)}</p>
                <div class="mt-1.5 flex h-16 w-full flex-col items-center justify-center rounded-t-2xl border border-b-0 border-[#262626] bg-[#141414]">
                    <span class="text-sm font-black text-zinc-300">🥈</span>
                    <span class="text-sm font-black text-white tabular-nums">${p2.displayCount}</span>
                </div>
            </div>
            <div class="flex flex-col items-center">
                <span class="text-3xl mb-1">${p1.emoji || '😎'}</span>
                <p class="text-xs font-extrabold text-[#ACFF00] truncate max-w-[96px]">${escapeHtml(p1.name)}</p>
                <div class="mt-1.5 flex h-24 w-full flex-col items-center justify-center rounded-t-2xl border border-b-0 border-[#ACFF00]/50 bg-[#ACFF00]/10">
                    <span class="text-base font-black">🥇</span>
                    <span class="text-lg font-black text-[#ACFF00] tabular-nums">${p1.displayCount}</span>
                </div>
            </div>
            <div class="flex flex-col items-center">
                ${p3 ? `
                    <span class="text-2xl mb-1">${p3.emoji || '😎'}</span>
                    <p class="text-[11px] font-bold text-zinc-400 truncate max-w-[90px]">${escapeHtml(p3.name)}</p>
                    <div class="mt-1.5 flex h-12 w-full flex-col items-center justify-center rounded-t-2xl border border-b-0 border-[#262626] bg-[#141414]/80">
                        <span class="text-xs font-black">🥉</span>
                        <span class="text-xs font-black text-zinc-200 tabular-nums">${p3.displayCount}</span>
                    </div>
                ` : `<div class="h-12 w-full rounded-t-2xl border border-dashed border-[#262626]/60"></div>`}
            </div>
        `;
    } else {
        podium.classList.add('hidden');
    }

    const maxCount = Math.max(...ranked.map(p => p.displayCount), 1);
    ranked.forEach((profile, idx) => {
        const isMe = profile.id === state.profileId;
        const percent = Math.round((profile.displayCount / maxCount) * 100);
        const badge = badges[profile.id] || '';
        let medal = `<span class="text-xs font-black text-zinc-500">#${idx + 1}</span>`;
        if (idx === 0) medal = '<span class="text-lg">🥇</span>';
        else if (idx === 1) medal = '<span class="text-lg">🥈</span>';
        else if (idx === 2) medal = '<span class="text-lg">🥉</span>';

        const card = document.createElement('div');
        card.className = `rounded-2xl border p-3.5 transition ${isMe ? 'border-[#ACFF00]/50 bg-[#141414] shadow-[0_0_20px_rgba(172,255,0,0.06)]' : 'border-[#262626] bg-[#141414]'}`;
        card.innerHTML = `
            <div class="flex items-center justify-between mb-2">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="flex w-6 justify-center">${medal}</div>
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0a0a0a] border border-[#262626] text-lg">${profile.emoji || '😎'}</span>
                    <div class="truncate">
                        <div class="flex items-center gap-1.5">
                            <p class="text-sm font-bold text-white truncate">${escapeHtml(profile.name)}</p>
                            ${state.adminId === profile.id ? '<span class="text-[10px]" title="Admin">👑</span>' : ''}
                            ${isMe ? '<span class="rounded bg-[#ACFF00] px-1.5 py-0.5 text-[9px] font-black uppercase text-black">TU</span>' : ''}
                        </div>
                        ${badge ? `<p class="text-[10px] font-semibold text-zinc-400">${badge}</p>` : ''}
                    </div>
                </div>
                <span class="text-xl font-black tabular-nums ${isMe ? 'text-[#ACFF00]' : 'text-white'}">${profile.displayCount}</span>
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                <div class="h-full rounded-full transition-all duration-500 ${isMe ? 'bg-[#ACFF00]' : 'bg-zinc-500'}" style="width: ${percent}%"></div>
            </div>
        `;
        list.appendChild(card);
    });
}

export function renderHistoryAndStats({ onDeleteLog, onReactLog }) {
    const filteredLogs = getFilteredLogs();
    const ranked = getRankedProfilesForPeriod();

    const totalGroup = state.period === 'all'
        ? state.profiles.reduce((sum, p) => sum + (p.count || 0), 0)
        : filteredLogs.length;
    document.getElementById('stat-group-total').textContent = totalGroup;

    const uniqueDays = new Set();
    filteredLogs.forEach(log => {
        if (!log.timestamp) return;
        const d = new Date(log.timestamp);
        uniqueDays.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    });
    document.getElementById('stat-active-days').textContent = uniqueDays.size;

    const leader = ranked[0];
    document.getElementById('stat-month-leader').textContent = (leader && leader.displayCount > 0) ? leader.name : '-';

    const list = document.getElementById('activity-log-list');
    const toggleBtn = document.getElementById('btn-toggle-logs');
    list.innerHTML = '';

    if (filteredLogs.length === 0) {
        if (toggleBtn) toggleBtn.classList.add('hidden');
        list.innerHTML = `<div class="rounded-2xl border border-dashed border-[#262626] p-8 text-center text-sm text-zinc-500">Nessuna attività nel periodo selezionato.</div>`;
        return;
    }

    const totalAvailable = Math.min(filteredLogs.length, MAX_LOGS_LIMIT);
    const limit = state.showAllLogs ? MAX_LOGS_LIMIT : DEFAULT_LOGS_LIMIT;
    const logsToShow = filteredLogs.slice(0, limit);

    logsToShow.forEach(log => {
        const isMine = log.memberId === state.profileId;
        const reactions = log.reactions || {};

        const reactionBtns = REACTIONS.map(emoji => {
            const count = Number(reactions[emoji]) || 0;
            return `<button type="button" data-react-id="${log.id}" data-react-emoji="${emoji}" class="btn-react rounded-full border ${count > 0 ? 'border-[#ACFF00]/40 bg-[#ACFF00]/10 text-[#ACFF00]' : 'border-[#262626] bg-[#0a0a0a] text-zinc-400'} px-2 py-0.5 text-[10px] font-bold transition hover:border-[#ACFF00]/60">
                ${emoji}${count > 0 ? ` ${count}` : ''}
            </button>`;
        }).join('');

        const item = document.createElement('div');
        item.className = 'rounded-2xl border border-[#262626] bg-[#141414] px-3.5 py-3 space-y-2';
        item.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-3 min-w-0 pr-2">
                    <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0a0a0a] border border-[#262626] text-lg">${log.emoji || '😎'}</span>
                    <div class="min-w-0">
                        <p class="text-sm font-semibold text-white truncate">
                            ${escapeHtml(log.memberName || 'Utente')} <span class="text-[#ACFF00] font-black">+1</span>
                        </p>
                        <p class="text-[11px] text-zinc-500 truncate">
                            ${formatFullDate(log.timestamp)}${log.note ? ' • ' + escapeHtml(log.note) : ''}
                        </p>
                    </div>
                </div>
                ${isMine ? `
                    <button data-delete-id="${log.id}" aria-label="Elimina voce" class="btn-del-log shrink-0 rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-red-400 transition hover:bg-red-500/20">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                ` : ''}
            </div>
            <div class="flex flex-wrap gap-1.5 pl-12">${reactionBtns}</div>
        `;
        list.appendChild(item);
    });

    list.querySelectorAll('.btn-del-log').forEach(btn => {
        btn.onclick = () => onDeleteLog(btn.dataset.deleteId);
    });
    list.querySelectorAll('.btn-react').forEach(btn => {
        btn.onclick = () => onReactLog(btn.dataset.reactId, btn.dataset.reactEmoji);
    });

    if (toggleBtn) {
        if (filteredLogs.length > DEFAULT_LOGS_LIMIT) {
            toggleBtn.classList.remove('hidden');
            toggleBtn.textContent = state.showAllLogs
                ? `Mostra solo gli ultimi ${DEFAULT_LOGS_LIMIT}`
                : `Mostra tutti (${totalAvailable})`;
        } else {
            toggleBtn.classList.add('hidden');
        }
    }
}

export function buildWrappedSummary() {
    const year = new Date().getFullYear();
    const yearLogs = state.logs.filter(l => l.timestamp && new Date(l.timestamp).getFullYear() === year);
    const total = state.profiles.reduce((s, p) => s + (p.count || 0), 0);
    const winner = state.profiles[0];

    const dayCounts = {}, noteCounts = {};
    yearLogs.forEach(l => {
        const key = new Date(l.timestamp).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
        dayCounts[key] = (dayCounts[key] || 0) + 1;
        if (l.note) noteCounts[l.note] = (noteCounts[l.note] || 0) + 1;
    });

    let bestDay = '-', bestDayCount = 0;
    Object.entries(dayCounts).forEach(([k, v]) => { if (v > bestDayCount) { bestDayCount = v; bestDay = k; } });

    let topNote = '-', topNoteCount = 0;
    Object.entries(noteCounts).forEach(([k, v]) => { if (v > topNoteCount) { topNoteCount = v; topNote = k; } });

    return { year, total, winner, bestDay, bestDayCount, topNote, topNoteCount };
}

export function openWrappedModal() {
    const w = buildWrappedSummary();
    document.getElementById('wrapped-title').textContent = `Il vostro ${w.year}`;
    document.getElementById('wrapped-stats-content').innerHTML = `
        <div class="rounded-2xl border border-white/10 bg-black/50 p-4">
            <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Totale accumulato</p>
            <p class="text-4xl font-black text-[#ACFF00] mt-0.5 tabular-nums">${w.total}</p>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
            <div class="rounded-2xl border border-white/10 bg-black/50 p-3.5">
                <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Campione</p>
                <p class="text-lg font-black text-white mt-0.5 truncate">${w.winner ? `${w.winner.emoji || ''} ${escapeHtml(w.winner.name)}` : '-'}</p>
            </div>
            <div class="rounded-2xl border border-white/10 bg-black/50 p-3.5">
                <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Giorno record</p>
                <p class="text-lg font-black text-white mt-0.5">${w.bestDayCount > 0 ? `${w.bestDay} (${w.bestDayCount})` : '-'}</p>
            </div>
        </div>
        <div class="rounded-2xl border border-white/10 bg-black/50 p-3.5">
            <p class="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Nota più usata</p>
            <p class="text-base font-bold text-white mt-0.5 truncate">${w.topNoteCount > 0 ? `${escapeHtml(w.topNote)} (${w.topNoteCount}x)` : 'Nessuna nota'}</p>
        </div>
    `;
    document.getElementById('wrapped-modal').classList.remove('hidden');
}
