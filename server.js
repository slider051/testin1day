require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const RIOT_API_KEY = process.env.RIOT_API_KEY;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const REGION = 'kr';
const PLATFORM = 'KR';

// Rate limiting cache
const requestCache = new Map();
const CACHE_DURATION = 120000; // 2 minutes

// Get summoner by Riot ID (gameName#tagLine)
app.get('/api/summoner/:gameName/:tagLine', async (req, res) => {
  try {
    const { gameName, tagLine } = req.params;

    // Step 1: Get PUUID from Riot ID
    const accountUrl = `https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
    const accountResponse = await axios.get(accountUrl, {
      headers: { 'X-Riot-Token': RIOT_API_KEY }
    });

    const puuid = accountResponse.data.puuid;

    // Step 2: Get summoner info from PUUID
    const summonerUrl = `https://${REGION}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${puuid}`;
    const summonerResponse = await axios.get(summonerUrl, {
      headers: { 'X-Riot-Token': RIOT_API_KEY }
    });

    res.json({
      ...summonerResponse.data,
      gameName,
      tagLine
    });
  } catch (error) {
    console.error('Error fetching summoner:', error.response?.data || error.message);
    res.status(error.response?.status || 500).json({
      error: error.response?.data?.status?.message || 'Failed to fetch summoner data'
    });
  }
});

// Check if summoner is in game
app.get('/api/spectator/:summonerId', async (req, res) => {
  try {
    const { summonerId } = req.params;
    const cacheKey = `spectator-${summonerId}`;

    // Check cache
    const cached = requestCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return res.json({ ...cached.data, cached: true });
    }

    const spectatorUrl = `https://${REGION}.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${summonerId}`;
    const response = await axios.get(spectatorUrl, {
      headers: { 'X-Riot-Token': RIOT_API_KEY }
    });

    // Cache the response
    requestCache.set(cacheKey, {
      timestamp: Date.now(),
      data: response.data
    });

    res.json({ ...response.data, cached: false });
  } catch (error) {
    if (error.response?.status === 404) {
      res.json({ inGame: false });
    } else {
      console.error('Error fetching spectator data:', error.response?.data || error.message);
      res.status(error.response?.status || 500).json({
        error: error.response?.data?.status?.message || 'Failed to fetch spectator data'
      });
    }
  }
});

// Get champion data
app.get('/api/champion/:championId', async (req, res) => {
  try {
    const { championId } = req.params;
    const cacheKey = `champion-${championId}`;

    // Check cache
    const cached = requestCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 3600000) { // 1 hour cache
      return res.json(cached.data);
    }

    // Get latest version
    const versionUrl = 'https://ddragon.leagueoflegends.com/api/versions.json';
    const versionResponse = await axios.get(versionUrl);
    const latestVersion = versionResponse.data[0];

    // Get champion data
    const championUrl = `https://ddragon.leagueoflegends.com/cdn/${latestVersion}/data/ko_KR/champion.json`;
    const championResponse = await axios.get(championUrl);

    const championData = Object.values(championResponse.data.data).find(
      champ => champ.key === championId.toString()
    );

    const result = {
      id: championId,
      name: championData?.name || 'Unknown',
      imageUrl: `https://ddragon.leagueoflegends.com/cdn/${latestVersion}/img/champion/${championData?.id}.png`
    };

    // Cache the response
    requestCache.set(cacheKey, {
      timestamp: Date.now(),
      data: result
    });

    res.json(result);
  } catch (error) {
    console.error('Error fetching champion data:', error.message);
    res.json({
      id: req.params.championId,
      name: 'Unknown',
      imageUrl: ''
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} to view the app`);
});
