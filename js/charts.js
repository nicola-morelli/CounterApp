import { state, getFilteredLogs, getRankedProfilesForPeriod } from './state.js';

let weeklyChart = null;
let distributionChart = null;
let timeOfDayChart = null;

export function renderHeatmap() {
    const grid = document.getElementById('heatmap-grid');
    const monthLabel = document.getElementById('heatmap-month-name');
    if (!grid) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    monthLabel.textContent = now.toLocaleDateString('it-IT', { month: 'long' });

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const dayCounts = {};
    let maxCount = 0;
    state.logs.forEach(l => {
        if (!l.timestamp) return;
        const d = new Date(l.timestamp);
        if (d.getFullYear() === year && d.getMonth() === month) {
            const day = d.getDate();
            dayCounts[day] = (dayCounts[day] || 0) + 1;
            if (dayCounts[day] > maxCount) maxCount = dayCounts[day];
        }
    });

    grid.innerHTML = '';
    for (let i = 0; i < startOffset; i++) {
        const empty = document.createElement('div');
        empty.className = 'aspect-square rounded-md';
        grid.appendChild(empty);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const count = dayCounts[day] || 0;
        let bg = 'bg-[#1a1a1a] text-zinc-600';
        if (count > 0 && maxCount > 0) {
            const ratio = count / maxCount;
            if (ratio >= 0.75) bg = 'bg-[#ACFF00] text-black font-black';
            else if (ratio >= 0.4) bg = 'bg-[#ACFF00]/65 text-black font-bold';
            else bg = 'bg-[#ACFF00]/30 text-[#ACFF00] font-bold';
        }
        const isToday = day === now.getDate();
        const cell = document.createElement('div');
        cell.className = `aspect-square rounded-md flex items-center justify-center text-[10px] tabular-nums ${bg} ${isToday ? 'ring-1 ring-white/70' : ''}`;
        cell.title = `${day}: ${count} punti`;
        cell.textContent = day;
        grid.appendChild(cell);
    }
}

export function renderCharts() {
    if (typeof Chart === 'undefined') return;
    const filteredLogs = getFilteredLogs();

    // 1. Andamento 7 giorni
    const weeklyCanvas = document.getElementById('chart-weekly');
    if (weeklyCanvas) {
        const labels = [];
        const counts = [];
        const dayNames = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setHours(0, 0, 0, 0);
            d.setDate(d.getDate() - i);
            const nextD = new Date(d);
            nextD.setDate(nextD.getDate() + 1);

            labels.push(i === 0 ? 'Oggi' : dayNames[d.getDay()]);
            counts.push(state.logs.filter(l => l.timestamp >= d.getTime() && l.timestamp < nextD.getTime()).length);
        }

        if (weeklyChart) weeklyChart.destroy();
        weeklyChart = new Chart(weeklyCanvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    data: counts,
                    backgroundColor: labels.map((_, idx) => idx === 6 ? '#ACFF00' : 'rgba(172, 255, 0, 0.35)'),
                    borderColor: '#ACFF00',
                    borderWidth: 1,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#141414',
                        titleColor: '#ACFF00',
                        bodyColor: '#ffffff',
                        borderColor: '#262626',
                        borderWidth: 1,
                        displayColors: false,
                        callbacks: { label: (ctx) => `${ctx.parsed.y} punti` }
                    }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#71717a', font: { size: 11, weight: '600' } } },
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#71717a', precision: 0, font: { size: 10 } } }
                }
            }
        });
    }

    // 2. Fascia oraria
    const timeCanvas = document.getElementById('chart-timeofday');
    if (timeCanvas) {
        const buckets = [0, 0, 0, 0];
        const bucketLabels = ['Notte', 'Mattina', 'Pomeriggio', 'Sera'];
        filteredLogs.forEach(l => {
            if (!l.timestamp) return;
            const h = new Date(l.timestamp).getHours();
            if (h < 6) buckets[0]++;
            else if (h < 12) buckets[1]++;
            else if (h < 18) buckets[2]++;
            else buckets[3]++;
        });

        const maxB = Math.max(...buckets);
        const peakLabel = document.getElementById('peak-hour-label');
        if (peakLabel) peakLabel.textContent = maxB > 0 ? `Top: ${bucketLabels[buckets.indexOf(maxB)]}` : '-';

        if (timeOfDayChart) timeOfDayChart.destroy();
        timeOfDayChart = new Chart(timeCanvas, {
            type: 'bar',
            data: {
                labels: bucketLabels,
                datasets: [{
                    data: buckets,
                    backgroundColor: buckets.map(v => v === maxB && v > 0 ? '#ACFF00' : 'rgba(255, 255, 255, 0.16)'),
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#a1a1aa', font: { size: 10, weight: '600' } } },
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#71717a', precision: 0, font: { size: 10 } } }
                }
            }
        });
    }

    // 3. Quote del gruppo
    const distCanvas = document.getElementById('chart-distribution');
    if (distCanvas) {
        const ranked = getRankedProfilesForPeriod().filter(p => p.displayCount > 0);
        const palette = ['#ACFF00', '#38bdf8', '#f59e0b', '#a855f7', '#fb7185', '#34d399', '#94a3b8'];

        if (distributionChart) distributionChart.destroy();
        distributionChart = new Chart(distCanvas, {
            type: 'doughnut',
            data: {
                labels: ranked.length ? ranked.map(p => `${p.emoji || ''} ${p.name}`.trim()) : ['Nessun dato'],
                datasets: [{
                    data: ranked.length ? ranked.map(p => p.displayCount) : [1],
                    backgroundColor: ranked.length ? ranked.map((_, i) => palette[i % palette.length]) : ['#262626'],
                    borderColor: '#141414',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { color: '#d4d4d8', boxWidth: 10, boxHeight: 10, padding: 10, font: { size: 11, weight: '600' } }
                    },
                    tooltip: {
                        backgroundColor: '#141414',
                        titleColor: '#ACFF00',
                        bodyColor: '#ffffff',
                        borderColor: '#262626',
                        borderWidth: 1
                    }
                }
            }
        });
    }
}
