import { EMOJIS } from './config.js';

export const state = {
    roomCode: localStorage.getItem('cc_room_code') || null,
    profileId: localStorage.getItem('cc_profile_id') || null,
    roomEmoji: localStorage.getItem('cc_room_emoji') || '👥',
    selectedEmoji: EMOJIS[0],
    adminId: null,
    goalTarget: 0,
    goalLabel: '',
    goalCelebrated: false,
    period: 'all', // 'all' | 'year' | 'month'
    showAllLogs: false,
    profiles: [],
    logs: [],
    unsubProfiles: null,
    unsubLogs: null,
    unsubRoomMeta: null,
    activeTab: 'counter'
};

export function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

export function formatRelativeDate(ms) {
    if (!ms) return '';
    const diffSec = Math.floor((Date.now() - ms) / 1000);
    if (diffSec < 60) return 'Adesso';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m fa`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h fa`;
    const d = new Date(ms);
    return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
}

export function formatFullDate(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return d.toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function getFilteredLogs() {
    if (state.period === 'all') return state.logs;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    return state.logs.filter(l => {
        if (!l.timestamp) return false;
        const d = new Date(l.timestamp);
        if (state.period === 'year') return d.getFullYear() === year;
        if (state.period === 'month') return d.getFullYear() === year && d.getMonth() === month;
        return true;
    });
}

export function getRankedProfilesForPeriod() {
    if (state.period === 'all') {
        return state.profiles
            .map(p => ({ ...p, displayCount: p.count || 0 }))
            .sort((a, b) => b.displayCount - a.displayCount);
    }
    const logs = getFilteredLogs();
    const counts = {};
    logs.forEach(l => {
        counts[l.memberId] = (counts[l.memberId] || 0) + 1;
    });
    return state.profiles
        .map(p => ({ ...p, displayCount: counts[p.id] || 0 }))
        .sort((a, b) => b.displayCount - a.displayCount);
}
