const AudioManager = {
    enabled: true,
    audioContext: null,
    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch(e) {}
    },
    playClick() {
        if (!this.enabled || !this.audioContext) return;
        this.playTone(800, 0.05);
    },
    playUpgrade() {
        if (!this.enabled || !this.audioContext) return;
        this.playTone(1200, 0.1);
    },
    playAchievement() {
        if (!this.enabled || !this.audioContext) return;
        this.playTone(1500, 0.15);
    },
    playTone(frequency, duration) {
        try {
            const ctx = this.audioContext;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.value = frequency;
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
            osc.start(ctx.currentTime);
            osc.stop(ctx.currentTime + duration);
        } catch(e) {}
    }
};

const gameState = {
    score: 0,
    damagePerClick: 1,
    totalClicks: 0,
    perSecond: 0,
    level: 1,
    multiplier: 1,
    sessionTime: 0,
    criticalChance: 0,
    speedBonus: 1,
    upgrades: {
        upgrade1: { level: 0, baseCost: 10, baseDamage: 1, multiplier: 1.15 },
        upgrade2: { level: 0, baseCost: 100, baseDamage: 5, multiplier: 1.15 },
        upgrade3: { level: 0, baseCost: 1000, baseDamage: 20, multiplier: 1.15 },
        upgrade4: { level: 0, baseCost: 50000, baseDamage: 100, multiplier: 1.15 },
        upgrade5: { level: 0, baseCost: 500000, baseDamage: 500, multiplier: 1.15 }
    },
    assistants: {
        assistant1: { level: 0, baseCost: 50, baseDamage: 1, multiplier: 1.15 },
        assistant2: { level: 0, baseCost: 500, baseDamage: 5, multiplier: 1.15 },
        assistant3: { level: 0, baseCost: 5000, baseDamage: 25, multiplier: 1.15 },
        assistant4: { level: 0, baseCost: 100000, baseDamage: 100, multiplier: 1.15 },
        assistant5: { level: 0, baseCost: 1000000, baseDamage: 500, multiplier: 1.15 }
    },
    items: {
        item1: { level: 0, baseCost: 10000, effect: 'multiplier', value: 2 },
        item2: { level: 0, baseCost: 50000, effect: 'critical', value: 10 },
        item3: { level: 0, baseCost: 100000, effect: 'speed', value: 1.5 }
    },
    achievements: [],
    bonuses: [],
    scoreHistory: [],
    clickHistory: [],
    startTime: Date.now()
};

const achievements = [
    { id: 'first_click', name: '👶 Primeiro Clique', requirement: () => gameState.totalClicks >= 1 },
    { id: 'hundred_clicks', name: '💯 Cem Cliques', requirement: () => gameState.totalClicks >= 100 },
    { id: 'thousand_clicks', name: '🎯 Mil Cliques', requirement: () => gameState.totalClicks >= 1000 },
    { id: 'ten_thousand_clicks', name: '🔥 Dez Mil Cliques', requirement: () => gameState.totalClicks >= 10000 },
    { id: 'million_score', name: '💎 Um Milhão', requirement: () => gameState.score >= 1000000 },
    { id: 'billion_score', name: '🌟 Um Bilhão', requirement: () => gameState.score >= 1000000000 },
    { id: 'assistant_master', name: '🤖 Mestre dos Robôs', requirement: () => Object.values(gameState.assistants).reduce((sum, a) => sum + a.level, 0) >= 10 },
    { id: 'upgrade_master', name: '⚡ Mestre das Melhorias', requirement: () => Object.values(gameState.upgrades).reduce((sum, u) => sum + u.level, 0) >= 20 },
    { id: 'level_25', name: '🚀 Nível 25', requirement: () => gameState.level >= 25 },
    { id: 'level_50', name: '🌌 Nível 50', requirement: () => gameState.level >= 50 },
    { id: 'critical_hit', name: '⚔️ Golpe Crítico', requirement: () => gameState.criticalChance > 0 },
    { id: 'speed_demon', name: '🏃 Velocista', requirement: () => gameState.speedBonus > 1 },
    { id: 'shop_owner', name: '🏪 Dono de Loja', requirement: () => Object.values(gameState.items).reduce((sum, i) => sum + i.level, 0) >= 3 }
];

function formatNumber(num) {
    if (num >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (num >= 1e3) return (num / 1e3).toFixed(2) + 'K';
    return Math.floor(num).toString();
}

function getCost(upgrade) {
    return Math.floor(upgrade.baseCost * Math.pow(upgrade.multiplier, upgrade.level));
}

function calculatePerSecond() {
    gameState.perSecond = (
        gameState.assistants.assistant1.level * 1 +
        gameState.assistants.assistant2.level * 5 +
        gameState.assistants.assistant3.level * 25 +
        gameState.assistants.assistant4.level * 100 +
        gameState.assistants.assistant5.level * 500
    ) * gameState.multiplier;
}

function calculateDamagePerClick() {
    gameState.damagePerClick = (1 +
        gameState.upgrades.upgrade1.level * 1 +
        gameState.upgrades.upgrade2.level * 5 +
        gameState.upgrades.upgrade3.level * 20 +
        gameState.upgrades.upgrade4.level * 100 +
        gameState.upgrades.upgrade5.level * 500
    ) * gameState.multiplier;
}

function calculateLevel() {
    gameState.level = 1 + Math.floor(Math.log10(gameState.score + 1) / 2);
}

function updateBonuses() {
    gameState.multiplier = 1;
    gameState.criticalChance = 0;
    gameState.speedBonus = 1;
    gameState.bonuses = [];

    if (gameState.items.item1.level > 0) {
        gameState.multiplier *= Math.pow(2, gameState.items.item1.level);
        gameState.bonuses.push(`Multiplicador: ${gameState.multiplier.toFixed(1)}x`);
    }
    if (gameState.items.item2.level > 0) {
        gameState.criticalChance = gameState.items.item2.level * 10;
        gameState.bonuses.push(`Crítico: ${gameState.criticalChance}%`);
    }
    if (gameState.items.item3.level > 0) {
        gameState.speedBonus = 1 + (gameState.items.item3.level * 0.5);
        gameState.bonuses.push(`Velocidade: ${(gameState.speedBonus * 100).toFixed(0)}%`);
    }

    calculatePerSecond();
    calculateDamagePerClick();
}

function updateUI() {
    document.getElementById('score').textContent = formatNumber(gameState.score);
    document.getElementById('damagePerClick').textContent = formatNumber(gameState.damagePerClick);
    document.getElementById('totalClicks').textContent = formatNumber(gameState.totalClicks);
    document.getElementById('perSecond').textContent = formatNumber(gameState.perSecond);
    document.getElementById('level').textContent = gameState.level;
    document.getElementById('multiplier').textContent = gameState.multiplier.toFixed(2) + 'x';
    document.getElementById('cps').textContent = formatNumber(gameState.perSecond);

    const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
    const hours = Math.floor(elapsed / 3600);
    const minutes = Math.floor((elapsed % 3600) / 60);
    document.getElementById('sessionTime').textContent = hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;

    const bonusEl = document.getElementById('bonusList');
    if (gameState.bonuses.length > 0) {
        bonusEl.innerHTML = gameState.bonuses.map(b => `<div class="bonus-item">✓ ${b}</div>`).join('');
    } else {
        bonusEl.innerHTML = '<div class="bonus-item">Nenhum bônus ativo</div>';
    }

    for (let key in gameState.upgrades) {
        const upgrade = gameState.upgrades[key];
        const cost = getCost(upgrade);
        const btn = document.getElementById(key);
        const costEl = document.getElementById(`cost${key.slice(-1)}`);
        btn.disabled = gameState.score < cost;
        costEl.textContent = formatNumber(cost);
    }

    for (let key in gameState.assistants) {
        const assistant = gameState.assistants[key];
        const cost = getCost(assistant);
        const btn = document.getElementById(key);
        const costEl = document.getElementById(`costA${key.slice(-1)}`);
        btn.disabled = gameState.score < cost;
        costEl.textContent = formatNumber(cost);
    }

    for (let key in gameState.items) {
        const item = gameState.items[key];
        const cost = getCost(item);
        const btn = document.getElementById(key);
        const costEl = document.getElementById(`costI${key.slice(-1)}`);
        btn.disabled = gameState.score < cost;
        costEl.textContent = formatNumber(cost);
    }

    checkAchievements();
}

function handleClick() {
    let damage = gameState.damagePerClick;

    if (Math.random() < gameState.criticalChance / 100) {
        damage *= 2;
        showFloatingNumber(damage, event.clientX, event.clientY, '#ff6b6b');
    } else {
        showFloatingNumber(damage, event.clientX, event.clientY);
    }

    gameState.score += damage;
    gameState.totalClicks++;
    gameState.clickHistory.push(gameState.totalClicks);
    calculateLevel();
    AudioManager.playClick();
    updateUI();
}

function showFloatingNumber(num, x, y, color = null) {
    const floatDiv = document.createElement('div');
    floatDiv.className = 'floating-number';
    floatDiv.textContent = '+' + formatNumber(num);
    if (color) floatDiv.style.color = color;
    floatDiv.style.left = x + 'px';
    floatDiv.style.top = y + 'px';
    document.body.appendChild(floatDiv);
    setTimeout(() => floatDiv.remove(), 1000);
}

function buyUpgrade(upgradeKey) {
    const upgrade = gameState.upgrades[upgradeKey];
    const cost = getCost(upgrade);
    if (gameState.score >= cost) {
        gameState.score -= cost;
        upgrade.level++;
        calculateDamagePerClick();
        AudioManager.playUpgrade();
        updateUI();
    }
}

function buyAssistant(assistantKey) {
    const assistant = gameState.assistants[assistantKey];
    const cost = getCost(assistant);
    if (gameState.score >= cost) {
        gameState.score -= cost;
        assistant.level++;
        calculatePerSecond();
        AudioManager.playUpgrade();
        updateUI();
    }
}

function buyItem(itemKey) {
    const item = gameState.items[itemKey];
    const cost = getCost(item);
    if (gameState.score >= cost) {
        gameState.score -= cost;
        item.level++;
        updateBonuses();
        AudioManager.playUpgrade();
        showAchievementNotif('🎁 Item Comprado!');
        updateUI();
    }
}

function checkAchievements() {
    achievements.forEach(achievement => {
        if (achievement.requirement() && !gameState.achievements.includes(achievement.id)) {
            gameState.achievements.push(achievement.id);
            showAchievementNotif(achievement.name);
            AudioManager.playAchievement();
            updateAchievementsUI();
        }
    });
}

function showAchievementNotif(name) {
    const notif = document.createElement('div');
    notif.className = 'milestone';
    notif.textContent = name;
    document.body.appendChild(notif);
    setTimeout(() => notif.remove(), 3000);
}

function updateAchievementsUI() {
    const container = document.getElementById('achievements');
    container.innerHTML = '';
    achievements.forEach(ach => {
        if (gameState.achievements.includes(ach.id)) {
            const div = document.createElement('div');
            div.className = 'achievement';
            div.textContent = ach.name;
            container.appendChild(div);
        }
    });
}

let progressChart, gainsChart, clicksChart;

function initCharts() {
    const ctx1 = document.getElementById('progressChart')?.getContext('2d');
    const ctx2 = document.getElementById('gainsChart')?.getContext('2d');
    const ctx3 = document.getElementById('clicksChart')?.getContext('2d');

    if (ctx1) {
        progressChart = new Chart(ctx1, {
            type: 'line',
            data: {
                labels: ['Início', 'Agora'],
                datasets: [{
                    label: 'Pontuação Total',
                    data: [0, gameState.score],
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    }

    if (ctx2) {
        gainsChart = new Chart(ctx2, {
            type: 'doughnut',
            data: {
                labels: ['Cliques Manuais', 'Cliques Passivos', 'Multiplicador'],
                datasets: [{
                    data: [50, 30, 20],
                    backgroundColor: ['#667eea', '#764ba2', '#f39c12']
                }]
            },
            options: { responsive: true }
        });
    }

    if (ctx3) {
        clicksChart = new Chart(ctx3, {
            type: 'bar',
            data: {
                labels: ['Cliques Totais'],
                datasets: [{
                    label: 'Quantidade',
                    data: [gameState.totalClicks],
                    backgroundColor: '#667eea'
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    }
}

function updateCharts() {
    if (progressChart) {
        progressChart.data.datasets[0].data = [0, gameState.score];
        progressChart.update();
    }
    if (clicksChart) {
        clicksChart.data.datasets[0].data = [gameState.totalClicks];
        clicksChart.update();
    }
}

document.getElementById('clickerBtn').addEventListener('click', handleClick);
document.getElementById('upgrade1').addEventListener('click', () => buyUpgrade('upgrade1'));
document.getElementById('upgrade2').addEventListener('click', () => buyUpgrade('upgrade2'));
document.getElementById('upgrade3').addEventListener('click', () => buyUpgrade('upgrade3'));
document.getElementById('upgrade4').addEventListener('click', () => buyUpgrade('upgrade4'));
document.getElementById('upgrade5').addEventListener('click', () => buyUpgrade('upgrade5'));
document.getElementById('assistant1').addEventListener('click', () => buyAssistant('assistant1'));
document.getElementById('assistant2').addEventListener('click', () => buyAssistant('assistant2'));
document.getElementById('assistant3').addEventListener('click', () => buyAssistant('assistant3'));
document.getElementById('assistant4').addEventListener('click', () => buyAssistant('assistant4'));
document.getElementById('assistant5').addEventListener('click', () => buyAssistant('assistant5'));
document.getElementById('item1').addEventListener('click', () => buyItem('item1'));
document.getElementById('item2').addEventListener('click', () => buyItem('item2'));
document.getElementById('item3').addEventListener('click', () => buyItem('item3'));

document.getElementById('soundBtn').addEventListener('click', function() {
    AudioManager.enabled = !AudioManager.enabled;
    this.textContent = AudioManager.enabled ? '🔊' : '🔇';
});

document.getElementById('soundToggle').addEventListener('change', function() {
    AudioManager.enabled = this.checked;
});

document.getElementById('darkModeBtn').addEventListener('click', function() {
    document.body.classList.toggle('dark-mode');
    this.textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
    localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
});

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
        const tabId = this.dataset.tab + 'Tab';
        document.getElementById(tabId).classList.add('active');
        if (this.dataset.tab === 'stats') {
            setTimeout(initCharts, 100);
        }
    });
});

document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('Tem certeza que quer reiniciar o jogo?')) {
        localStorage.removeItem('gameState');
        location.reload();
    }
});

document.getElementById('hardResetBtn').addEventListener('click', () => {
    if (confirm('AVISO: Isso vai deletar TUDO! Tem certeza?')) {
        localStorage.removeItem('gameState');
        localStorage.removeItem('darkMode');
        location.reload();
    }
});

document.getElementById('exportBtn').addEventListener('click', () => {
    const data = JSON.stringify(gameState, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clicker-save-${Date.now()}.json`;
    a.click();
});

document.getElementById('importBtn').addEventListener('click', () => {
    document.getElementById('importFile').click();
});

document.getElementById('importFile').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(event) {
        try {
            const imported = JSON.parse(event.target.result);
            Object.assign(gameState, imported);
            localStorage.setItem('gameState', JSON.stringify(gameState));
            location.reload();
        } catch(err) {
            alert('Erro ao importar arquivo!');
        }
    };
    reader.readAsText(file);
});

setInterval(() => {
    if (gameState.perSecond > 0) {
        gameState.score += gameState.perSecond;
        calculateLevel();
        gameState.scoreHistory.push(gameState.score);
        if (gameState.scoreHistory.length > 100) gameState.scoreHistory.shift();
        updateUI();
        updateCharts();
    }
}, 1000);

setInterval(() => {
    localStorage.setItem('gameState', JSON.stringify(gameState));
}, 3000);

function loadGame() {
    const saved = localStorage.getItem('gameState');
    if (saved) {
        try {
            const loaded = JSON.parse(saved);
            Object.assign(gameState, loaded);
            gameState.startTime = Date.now() - (gameState.sessionTime * 1000);
        } catch(e) {}
    }

    updateBonuses();
    updateAchievementsUI();
    updateUI();

    if (localStorage.getItem('darkMode') === 'true') {
        document.body.classList.add('dark-mode');
        document.getElementById('darkModeBtn').textContent = '☀️';
    }
}

try {
    AudioManager.init();
} catch(e) {
    console.log('Audio não disponível');
}

loadGame();

document.getElementById('statsBtn').addEventListener('click', () => {
    document.querySelector('[data-tab="stats"]').click();
});
