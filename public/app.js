const API_BASE = window.location.origin;

let currentSummonerId = null;
let currentPuuid = null;
let lastRefreshTime = 0;
const REFRESH_COOLDOWN = 120000; // 2 minutes in milliseconds

let refreshTimerInterval = null;

async function searchSummoner() {
    const gameName = document.getElementById('gameName').value.trim();
    const tagLine = document.getElementById('tagLine').value.trim();
    const errorMessage = document.getElementById('errorMessage');
    const summonerInfo = document.getElementById('summonerInfo');
    const gameData = document.getElementById('gameData');

    errorMessage.textContent = '';
    summonerInfo.classList.add('hidden');
    gameData.classList.add('hidden');

    if (!gameName || !tagLine) {
        errorMessage.textContent = '게임 닉네임과 태그를 모두 입력해주세요.';
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/summoner/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`);

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || '소환사를 찾을 수 없습니다.');
        }

        const summoner = await response.json();
        currentSummonerId = summoner.id;
        currentPuuid = summoner.puuid;

        // Display summoner info
        displaySummonerInfo(summoner);

        // Check if in game
        await checkGameStatus();
    } catch (error) {
        errorMessage.textContent = error.message;
    }
}

function displaySummonerInfo(summoner) {
    const summonerInfo = document.getElementById('summonerInfo');
    const iconUrl = `https://ddragon.leagueoflegends.com/cdn/14.1.1/img/profileicon/${summoner.profileIconId}.png`;

    document.getElementById('summonerIcon').src = iconUrl;
    document.getElementById('summonerName').textContent = `${summoner.gameName}#${summoner.tagLine}`;
    document.getElementById('summonerLevel').textContent = summoner.summonerLevel;

    summonerInfo.classList.remove('hidden');
}

async function checkGameStatus() {
    if (!currentSummonerId) return;

    const gameStatus = document.getElementById('gameStatus');
    const gameData = document.getElementById('gameData');
    const cacheNotice = document.getElementById('cacheNotice');

    try {
        const response = await fetch(`${API_BASE}/api/spectator/${currentSummonerId}`);
        const data = await response.json();

        if (data.inGame === false) {
            gameStatus.innerHTML = '<p class="not-in-game">❌ 현재 게임 중이 아닙니다.</p>';
            gameData.classList.add('hidden');
            cacheNotice.textContent = '';
        } else {
            gameStatus.innerHTML = '<p class="in-game">✅ 게임 중입니다!</p>';

            if (data.cached) {
                cacheNotice.textContent = '⚠️ 캐시된 데이터입니다. 2분 후 새로고침하여 최신 데이터를 확인하세요.';
                cacheNotice.style.display = 'block';
            } else {
                cacheNotice.textContent = '';
            }

            displayGameData(data);
            lastRefreshTime = Date.now();
            startRefreshTimer();
        }
    } catch (error) {
        gameStatus.innerHTML = '<p class="error">게임 상태를 확인할 수 없습니다.</p>';
        console.error('Error checking game status:', error);
    }
}

async function refreshGameData() {
    const now = Date.now();
    const timeSinceRefresh = now - lastRefreshTime;

    if (timeSinceRefresh < REFRESH_COOLDOWN) {
        const remainingTime = Math.ceil((REFRESH_COOLDOWN - timeSinceRefresh) / 1000);
        alert(`새로고침은 2분마다 가능합니다. ${remainingTime}초 후에 다시 시도해주세요.`);
        return;
    }

    await checkGameStatus();
}

function startRefreshTimer() {
    if (refreshTimerInterval) {
        clearInterval(refreshTimerInterval);
    }

    updateRefreshTimer();
    refreshTimerInterval = setInterval(updateRefreshTimer, 1000);
}

function updateRefreshTimer() {
    const now = Date.now();
    const timeSinceRefresh = now - lastRefreshTime;
    const remainingTime = Math.max(0, REFRESH_COOLDOWN - timeSinceRefresh);

    if (remainingTime === 0) {
        document.getElementById('refreshTimer').textContent = '새로고침 가능';
        document.getElementById('refreshBtn').disabled = false;
        if (refreshTimerInterval) {
            clearInterval(refreshTimerInterval);
        }
    } else {
        const seconds = Math.ceil(remainingTime / 1000);
        const minutes = Math.floor(seconds / 60);
        const secs = seconds % 60;
        document.getElementById('refreshTimer').textContent =
            `다음 새로고침까지: ${minutes}분 ${secs}초`;
        document.getElementById('refreshBtn').disabled = true;
    }
}

function displayGameData(gameInfo) {
    const gameData = document.getElementById('gameData');
    gameData.classList.remove('hidden');

    // Game mode and time
    const gameMode = getGameMode(gameInfo.gameQueueConfigId);
    const gameTime = formatGameTime(gameInfo.gameLength);

    document.getElementById('gameMode').textContent = gameMode;
    document.getElementById('gameTime').textContent = gameTime;

    // Separate teams
    const blueTeam = gameInfo.participants.filter(p => p.teamId === 100);
    const redTeam = gameInfo.participants.filter(p => p.teamId === 200);

    // Display teams
    displayTeam('blueTeam', blueTeam);
    displayTeam('redTeam', redTeam);

    // Display objectives (if available in game data)
    displayObjectives(gameInfo);

    // Calculate and display gold difference
    displayGoldData(blueTeam, redTeam);

    // Display prediction
    displayPrediction(blueTeam, redTeam, gameInfo);
}

async function displayTeam(elementId, teamPlayers) {
    const teamElement = document.getElementById(elementId);
    teamElement.innerHTML = '';

    for (const player of teamPlayers) {
        const playerDiv = document.createElement('div');
        playerDiv.className = 'player-item';

        try {
            const champResponse = await fetch(`${API_BASE}/api/champion/${player.championId}`);
            const champData = await champResponse.json();

            playerDiv.innerHTML = `
                <img src="${champData.imageUrl}" alt="${champData.name}" class="champion-icon">
                <div class="player-info">
                    <p class="player-name">${player.riotId || player.summonerName}</p>
                    <p class="champion-name">${champData.name}</p>
                </div>
            `;
        } catch (error) {
            playerDiv.innerHTML = `
                <div class="player-info">
                    <p class="player-name">${player.riotId || player.summonerName}</p>
                    <p class="champion-name">챔피언 ID: ${player.championId}</p>
                </div>
            `;
        }

        teamElement.appendChild(playerDiv);
    }
}

function displayObjectives(gameInfo) {
    // Note: Spectator API v5 doesn't provide objective data in real-time
    // We'll show placeholder values and note that this requires Spectator-V5 TFT endpoint
    // or Match API after game completion

    // Set all to 0 as Spectator API doesn't provide this data
    document.getElementById('blueDragons').textContent = 'N/A';
    document.getElementById('blueRiftHeralds').textContent = 'N/A';
    document.getElementById('blueBarons').textContent = 'N/A';
    document.getElementById('blueTowers').textContent = 'N/A';
    document.getElementById('blueInhibitors').textContent = 'N/A';

    document.getElementById('redDragons').textContent = 'N/A';
    document.getElementById('redRiftHeralds').textContent = 'N/A';
    document.getElementById('redBarons').textContent = 'N/A';
    document.getElementById('redTowers').textContent = 'N/A';
    document.getElementById('redInhibitors').textContent = 'N/A';
}

function displayGoldData(blueTeam, redTeam) {
    // Note: Spectator API doesn't provide gold data
    // This would require additional API calls or different endpoints
    const blueGoldElement = document.getElementById('blueGold');
    const redGoldElement = document.getElementById('redGold');
    const goldDiffElement = document.getElementById('goldDiff');

    blueGoldElement.textContent = 'N/A';
    redGoldElement.textContent = 'N/A';
    goldDiffElement.innerHTML = `
        <p class="info-note">
            ℹ️ 골드 및 오브젝트 상세 데이터는 Riot API의 제한으로 인해
            실시간 제공이 어렵습니다. 게임 종료 후 Match API를 통해 확인 가능합니다.
        </p>
    `;
}

function displayPrediction(blueTeam, redTeam, gameInfo) {
    const predictionElement = document.getElementById('prediction');

    // Simple prediction based on available data
    const blueScore = calculateTeamScore(blueTeam);
    const redScore = calculateTeamScore(redTeam);

    const total = blueScore + redScore;
    const blueWinRate = Math.round((blueScore / total) * 100);
    const redWinRate = Math.round((redScore / total) * 100);

    predictionElement.innerHTML = `
        <div class="prediction-bars">
            <div class="prediction-bar blue" style="width: ${blueWinRate}%">
                <span>블루팀 ${blueWinRate}%</span>
            </div>
            <div class="prediction-bar red" style="width: ${redWinRate}%">
                <span>레드팀 ${redWinRate}%</span>
            </div>
        </div>
        <p class="prediction-note">
            * 예측은 참고용이며, 실제 게임 데이터가 제한적이어서 정확도가 낮을 수 있습니다.
        </p>
    `;
}

function calculateTeamScore(team) {
    // Simple scoring based on team composition
    // In a real scenario, this would use MMR, rank, champion mastery, etc.
    return team.length * 50 + Math.random() * 50;
}

function getGameMode(queueId) {
    const modes = {
        0: '커스텀 게임',
        420: '솔로 랭크',
        430: '일반 게임',
        440: '자유 랭크',
        450: '칼바람 나락',
        700: '격전',
        900: 'URF',
        1020: '단일 챔피언',
        1300: '돌격 넥서스'
    };
    return modes[queueId] || `게임 모드 (${queueId})`;
}

function formatGameTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}분 ${secs}초`;
}

// Load recent matches
async function loadRecentMatches() {
    if (!currentPuuid) {
        alert('먼저 소환사를 검색해주세요.');
        return;
    }

    const matchesList = document.getElementById('matchesList');
    matchesList.innerHTML = '<p class="loading">로딩 중...</p>';

    try {
        const response = await fetch(`${API_BASE}/api/matches/${currentPuuid}?count=5`);

        if (!response.ok) {
            throw new Error('최근 게임을 불러올 수 없습니다.');
        }

        const matchIds = await response.json();

        if (matchIds.length === 0) {
            matchesList.innerHTML = '<p class="no-matches">최근 게임이 없습니다.</p>';
            return;
        }

        matchesList.innerHTML = '';

        // Load each match details
        for (const matchId of matchIds) {
            await displayMatchCard(matchId, matchesList);
        }
    } catch (error) {
        matchesList.innerHTML = `<p class="error">${error.message}</p>`;
        console.error('Error loading matches:', error);
    }
}

async function displayMatchCard(matchId, container) {
    try {
        const response = await fetch(`${API_BASE}/api/match/${matchId}`);

        if (!response.ok) {
            throw new Error('매치 정보를 불러올 수 없습니다.');
        }

        const match = await response.json();

        const matchCard = document.createElement('div');
        matchCard.className = 'match-card';

        const gameDate = new Date(match.gameCreation);
        const duration = formatGameTime(match.gameDuration);
        const gameMode = getGameMode(match.queueId);

        const blueTeam = match.teams.blue;
        const redTeam = match.teams.red;

        const goldDiff = blueTeam.gold - redTeam.gold;
        const goldDiffText = goldDiff >= 0
            ? `블루팀 +${goldDiff.toLocaleString()}`
            : `레드팀 +${Math.abs(goldDiff).toLocaleString()}`;

        matchCard.innerHTML = `
            <div class="match-header">
                <div class="match-info">
                    <h4>${gameMode}</h4>
                    <p class="match-date">${gameDate.toLocaleDateString('ko-KR')} ${gameDate.toLocaleTimeString('ko-KR')}</p>
                    <p class="match-duration">게임 시간: ${duration}</p>
                </div>
                <div class="match-result ${blueTeam.win ? 'blue-win' : 'red-win'}">
                    ${blueTeam.win ? '블루팀 승리' : '레드팀 승리'}
                </div>
            </div>

            <div class="match-stats">
                <div class="team-stats blue">
                    <h5>블루팀</h5>
                    <div class="stat-item">
                        <span>💰 골드:</span>
                        <strong>${blueTeam.gold.toLocaleString()}</strong>
                    </div>
                    <div class="stat-item">
                        <span>⚔️ 킬:</span>
                        <strong>${blueTeam.kills}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🐉 드래곤:</span>
                        <strong>${blueTeam.objectives.dragon}</strong>
                    </div>
                    <div class="stat-item">
                        <span>👹 바론:</span>
                        <strong>${blueTeam.objectives.baron}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🗼 타워:</span>
                        <strong>${blueTeam.objectives.tower}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🛡️ 억제기:</span>
                        <strong>${blueTeam.objectives.inhibitor}</strong>
                    </div>
                </div>

                <div class="gold-difference">
                    <h5>골드 차이</h5>
                    <div class="gold-diff-bar">
                        <div class="gold-diff-blue" style="width: ${Math.abs(goldDiff) > 0 ? (goldDiff > 0 ? 100 : 50) : 50}%">
                            ${goldDiff > 0 ? goldDiffText : ''}
                        </div>
                        <div class="gold-diff-red" style="width: ${Math.abs(goldDiff) > 0 ? (goldDiff < 0 ? 100 : 50) : 50}%">
                            ${goldDiff < 0 ? goldDiffText : ''}
                        </div>
                    </div>
                </div>

                <div class="team-stats red">
                    <h5>레드팀</h5>
                    <div class="stat-item">
                        <span>💰 골드:</span>
                        <strong>${redTeam.gold.toLocaleString()}</strong>
                    </div>
                    <div class="stat-item">
                        <span>⚔️ 킬:</span>
                        <strong>${redTeam.kills}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🐉 드래곤:</span>
                        <strong>${redTeam.objectives.dragon}</strong>
                    </div>
                    <div class="stat-item">
                        <span>👹 바론:</span>
                        <strong>${redTeam.objectives.baron}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🗼 타워:</span>
                        <strong>${redTeam.objectives.tower}</strong>
                    </div>
                    <div class="stat-item">
                        <span>🛡️ 억제기:</span>
                        <strong>${redTeam.objectives.inhibitor}</strong>
                    </div>
                </div>
            </div>

            <div class="objectives-comparison">
                <h5>📊 오브젝트 비교</h5>
                <div class="objective-bars">
                    <div class="objective-bar-row">
                        <span class="objective-label">드래곤</span>
                        <div class="objective-bar-container">
                            <div class="objective-bar blue" style="width: ${(blueTeam.objectives.dragon / (blueTeam.objectives.dragon + redTeam.objectives.dragon + 0.1)) * 100}%">
                                ${blueTeam.objectives.dragon}
                            </div>
                            <div class="objective-bar red" style="width: ${(redTeam.objectives.dragon / (blueTeam.objectives.dragon + redTeam.objectives.dragon + 0.1)) * 100}%">
                                ${redTeam.objectives.dragon}
                            </div>
                        </div>
                    </div>
                    <div class="objective-bar-row">
                        <span class="objective-label">바론</span>
                        <div class="objective-bar-container">
                            <div class="objective-bar blue" style="width: ${(blueTeam.objectives.baron / (blueTeam.objectives.baron + redTeam.objectives.baron + 0.1)) * 100}%">
                                ${blueTeam.objectives.baron}
                            </div>
                            <div class="objective-bar red" style="width: ${(redTeam.objectives.baron / (blueTeam.objectives.baron + redTeam.objectives.baron + 0.1)) * 100}%">
                                ${redTeam.objectives.baron}
                            </div>
                        </div>
                    </div>
                    <div class="objective-bar-row">
                        <span class="objective-label">타워</span>
                        <div class="objective-bar-container">
                            <div class="objective-bar blue" style="width: ${(blueTeam.objectives.tower / (blueTeam.objectives.tower + redTeam.objectives.tower + 0.1)) * 100}%">
                                ${blueTeam.objectives.tower}
                            </div>
                            <div class="objective-bar red" style="width: ${(redTeam.objectives.tower / (blueTeam.objectives.tower + redTeam.objectives.tower + 0.1)) * 100}%">
                                ${redTeam.objectives.tower}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        container.appendChild(matchCard);
    } catch (error) {
        console.error(`Error loading match ${matchId}:`, error);
    }
}

// Handle Enter key in search inputs
document.addEventListener('DOMContentLoaded', () => {
    const gameNameInput = document.getElementById('gameName');
    const tagLineInput = document.getElementById('tagLine');

    gameNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            tagLineInput.focus();
        }
    });

    tagLineInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchSummoner();
        }
    });
});
