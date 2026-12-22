const clientId = '5875795b367747bf801d98ef9b5ffeb2';
const redirect_uri = 'https://hear-the-rainbow.vercel.app/home';
const scopes = 'playlist-modify-public ugc-image-upload user-top-read';
let accessToken;

const GENRE_SEEDS = [
  'acoustic', 'afrobeat', 'alt-rock', 'alternative', 'ambient', 'blues',
  'chill', 'classical', 'country', 'dance', 'deep-house', 'disco',
  'drum-and-bass', 'dubstep', 'edm', 'electronic', 'folk', 'funk',
  'hip-hop', 'house', 'indie', 'indie-pop', 'jazz', 'k-pop', 'latin',
  'lo-fi', 'metal', 'pop', 'punk', 'r-n-b', 'reggae', 'rock', 'soul',
  'synth-pop', 'techno'
];

async function sha256(plain) {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return await crypto.subtle.digest('SHA-256', data);
}

function base64encode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const RECCO = 'https://api.reccobeats.com/v1';
const FEATURE_KEY = 'mood:features:v1';

const SPREAD = 0.25;
const USE_TARGETS = ['valence', 'energy'];
const MIN_POPULARITY = 0;
const MAX_SPEECHINESS = 0.5;

async function getSongInfo(spotifyIds) {
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(FEATURE_KEY)) || {}; } catch {}

  const result = new Map();
  const missing = [];
  spotifyIds.forEach((id) => {
    if (id in cache) {
      if (cache[id]) result.set(id, cache[id]);
    } else {
      missing.push(id);
    }
  });
  if (!missing.length) return result;

  const idFromHref = (t) => (t.href || '').split('/').pop().split('?')[0];
  const getList = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    const json = await response.json();
    return Array.isArray(json) ? json : json.content || [];
  };
  const pick = (f) => ({
    valence: f.valence, energy: f.energy, danceability: f.danceability, speechiness: f.speechiness,
  });
  const usable = (f) => typeof f.valence === 'number' && typeof f.energy === 'number';

  const info = new Map();
  const uuids = new Map();
  let lookupDone = true;

  for (let i = 0; i < missing.length; i += 20) {
    try {
      const list = await getList(`${RECCO}/track?ids=${missing.slice(i, i + 20).join(',')}`);
      list.forEach((t) => {
        const id = idFromHref(t);
        if (id && t.id) {
          uuids.set(id, t.id);
          info.set(id, { popularity: t.popularity });
        }
      });
    } catch (err) {
      console.warn('ReccoBeats song lookup failed:', err.message);
      lookupDone = false;
      break;
    }
  }

  const known = [...uuids.keys()];
  let batchWorked = false;
  for (let i = 0; i < known.length; i += 40) {
    try {
      const list = await getList(`${RECCO}/audio-features?ids=${known.slice(i, i + 40).join(',')}`);
      list.forEach((f) => {
        const id = idFromHref(f);
        if (id && info.has(id) && usable(f)) {
          info.set(id, { ...info.get(id), ...pick(f) });
          batchWorked = true;
        }
      });
    } catch (err) {
      console.warn('batch audio features failed:', err.message);
      break;
    }
  }

  if (!batchWorked && known.length) {
    console.info('batch audio features unavailable; using one request per song');
    let next = 0;
    let stopped = false;
    const worker = async () => {
      while (!stopped && next < known.length) {
        const id = known[next++];
        try {
          const response = await fetch(`${RECCO}/track/${uuids.get(id)}/audio-features`);
          if (response.status === 429) {
            stopped = true;
            console.warn('ReccoBeats rate limit hit; using what we have');
            return;
          }
          if (!response.ok) continue;
          const f = await response.json();
          if (usable(f)) info.set(id, { ...info.get(id), ...pick(f) });
        } catch {}
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
  }

  missing.forEach((id) => {
    const entry = info.get(id);
    if (entry && typeof entry.valence === 'number') {
      cache[id] = entry;
      result.set(id, entry);
    } else if (lookupDone && !uuids.has(id)) {
      cache[id] = null;
    }
  });
  try { localStorage.setItem(FEATURE_KEY, JSON.stringify(cache)); } catch {}
  return result;
}

const Spotify = {
  async getAccessToken() {
    if (accessToken) return accessToken;

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    if (!code) {
      const verifier = crypto.randomUUID() + crypto.randomUUID();
      localStorage.setItem('verifier', verifier);
      const challenge = base64encode(await sha256(verifier));

      window.location = `https://accounts.spotify.com/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(
        redirect_uri
      )}&scope=${encodeURIComponent(
        scopes
      )}&code_challenge_method=S256&code_challenge=${challenge}`;
      return null;
    }

    const verifier = localStorage.getItem('verifier');
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri,
      code_verifier: verifier,
    });

    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });

    const data = await response.json();
    accessToken = data.access_token;
    window.history.replaceState({}, '', '/');
    return accessToken;
  },

    async getGenres() {
    return GENRE_SEEDS;
  },

  async songsForColor(genre, targets) {
    const token = await Spotify.getAccessToken();
    if (!token) return [];

    const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
    const runQuery = async (offset) => {
      const url = new URL('https://' + 'api.spotify.com' + '/v1/search');
      url.searchParams.set('q', `genre:"${genre}"`);
      url.searchParams.set('type', 'track');
      url.searchParams.set('limit', '10');
      url.searchParams.set('offset', String(offset));
      url.searchParams.set('market', 'US');
      const response = await fetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Search request failed!');
      const json = await response.json();
      return json.tracks?.items || [];
    };

    const offsets = [0, ...shuffle(Array.from({ length: 30 }, (_, i) => (i + 1) * 10)).slice(0, 7)];
    const pages = await Promise.allSettled(offsets.map(runQuery));
    if (pages[0].status === 'rejected') throw pages[0].reason; // the first page must work
    const seen = new Set();
    const candidates = pages
      .flatMap((p) => (p.status === 'fulfilled' ? p.value : []))
      .filter((t) => t?.type === 'track' && t.id && !seen.has(t.id) && seen.add(t.id));
    console.info(`${candidates.length} songs found in "${genre}"`);

    const toResult = (track) => ({
      id: track.id,
      name: track.name,
      artist: track.artists.at(0)?.name || 'Unknown Artist',
      uri: track.uri,
      cover: track.album?.images?.at(0)?.url || '',
    });

    const info = await getSongInfo(candidates.map((t) => t.id));
    console.info(`ReccoBeats had numbers for ${info.size} of ${candidates.length} songs`);

    const rows = [];
    candidates.forEach((track) => {
      const f = info.get(track.id);
      if (!f) return;
      if (typeof f.speechiness === 'number' && f.speechiness > MAX_SPEECHINESS) return;
      if (typeof f.popularity === 'number' && f.popularity < MIN_POPULARITY) return;
      const diffs = USE_TARGETS.map((name) => Math.abs(f[name] - targets[name]));
      rows.push({
        track, f,
        widest: Math.max(...diffs),
        dist: Math.sqrt(diffs.reduce((sum, d) => sum + d * d, 0)),
      });
    });

    if (!rows.length) {
      console.warn('no audio numbers available, so the color could not be applied');
      return shuffle(candidates).slice(0, 30).map(toResult);
    }

    const inside = shuffle(rows.filter((r) => r.widest <= SPREAD));
    const outside = rows.filter((r) => r.widest > SPREAD).sort((a, b) => a.dist - b.dist);
    console.info(`${inside.length} of ${rows.length} songs are inside the range`);
    console.table(
      inside.slice(0, 10).map((r) => ({
        song: r.track.name,
        artist: r.track.artists.at(0)?.name,
        valence: r.f.valence,
        energy: r.f.energy,
        popularity: r.f.popularity,
      }))
    );

    return [...inside, ...outside].slice(0, 30).map((r) => toResult(r.track));
  },

  async savePlaylist(playlistName, trackURIs, coverBase64) {
    if (!playlistName || !trackURIs.length) return;

    const accessToken = await Spotify.getAccessToken();
    if (!accessToken) return;

    const base = 'https://' + 'api.spotify.com' + '/v1';
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    const createResponse = await fetch(`${base}/me/playlists`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: playlistName }),
    });

    if (!createResponse.ok) {
      throw new Error('Failed to create playlist!');
    }

    const playlistData = await createResponse.json();
    const playlistID = playlistData.id;

    const addItemsResponse = await fetch(`${base}/playlists/${playlistID}/items`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ uris: trackURIs }),
    });

    if (!addItemsResponse.ok) {
      throw new Error('Failed to add items to playlist!');
    }

    const result = await addItemsResponse.json();

    if (coverBase64) {
      try {
        const imgResponse = await fetch(`${base}/playlists/${playlistID}/images`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'image/jpeg',
          },
          body: coverBase64,
        });
        if (!imgResponse.ok) {
          console.warn('cover upload failed:', imgResponse.status, await imgResponse.text());
        }
      } catch (err) {
        console.warn('cover upload failed:', err);
      }
    }

    return result;
  },
};

export default Spotify;