import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Spotify from '../../util/Spotify';
import { useSelection } from '../../components/SelectionContext/SelectionContext';
import { colorToVibe } from '../../util/ColorTranslator';
import './Home.css';

const COVER_SIZE = 640;
const MAX_BASE64_LENGTH = 250000;

function canvasToJpeg(canvas) {
  let quality = 0.9;
  let out = canvas.toDataURL('image/jpeg', quality);
  while (out.length > MAX_BASE64_LENGTH && quality > 0.3) {
    quality -= 0.1;
    out = canvas.toDataURL('image/jpeg', quality);
  }
  return out;
}

function fileToCoverDataUrl(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = COVER_SIZE;
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2;
      const sy = (img.height - side) / 2;
      canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, COVER_SIZE, COVER_SIZE);
      URL.revokeObjectURL(url);
      resolve(canvasToJpeg(canvas));
    };
    img.onerror = reject;
    img.src = url;
  });
}

function colorCoverDataUrl(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = COVER_SIZE;
  const ctx = canvas.getContext('2d');
  const c = COVER_SIZE / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c * Math.SQRT2);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, '#000000');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, COVER_SIZE, COVER_SIZE);
  return canvasToJpeg(canvas);
}

function Home() {
  const navigate = useNavigate();
  const {
    color, genre,
    playlistName, setPlaylistName,
    playlistTracks, setPlaylistTracks,
  } = useSelection();

  const [searchResults, setSearchResults] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [saveStatus, setSaveStatus] = useState('idle');
  const lastSearched = useRef(null);
  const fileInput = useRef(null);
  const [customCover, setCustomCover] = useState(() => {
    try { return sessionStorage.getItem('mood:cover'); } catch { return null; }
  });
  const vibe = useMemo(() => colorToVibe(color), [color]);
  const artPaletteLink = 'https://tineye.com/labs/multicolr#colors=' + color.replace('#', '') + ',000000;weights=50,50';
  const [shuffleCount, setShuffleCount] = useState(0);
  const searchId = useRef(0);

  useEffect(() => {
    if (!genre) {
      navigate('/pick');
      return;
    }
    const key = `${genre}|${shuffleCount}`;
    if (lastSearched.current === key) return;
    lastSearched.current = key;

    const myId = ++searchId.current;
    setLoadStatus('loading');
    Spotify.songsForColor(genre, vibe.targets)
      .then((results) => {
        if (myId !== searchId.current) return;
        setSearchResults(results);
        setLoadStatus('ready');
      })
      .catch(() => {
        if (myId === searchId.current) setLoadStatus('error');
      });
  }, [genre, shuffleCount]);

  const selectedIds = useMemo(
    () => new Set(playlistTracks.map((t) => t.id)),
    [playlistTracks]
  );

  const toggleTrack = (track) => {
    setSaveStatus('idle');
    if (selectedIds.has(track.id)) {
      setPlaylistTracks(playlistTracks.filter((t) => t.id !== track.id));
    } else {
      setPlaylistTracks([...playlistTracks, track]);
    }
  };

  const selectAll = () => {
    setSaveStatus('idle');
    setPlaylistTracks([
      ...playlistTracks,
      ...searchResults.filter((t) => !selectedIds.has(t.id)),
    ]);
  };

  const clearAll = () => {
    setSaveStatus('idle');
    setPlaylistTracks([]);
  };

  const handleCoverFile = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await fileToCoverDataUrl(file);
    setCustomCover(dataUrl);
    try { sessionStorage.setItem('mood:cover', dataUrl); } catch {}
    setSaveStatus('idle');
  } catch {
      alert('Sorry, that image could not be read.');
    }
  };

  const resetCover = () => {
    setCustomCover(null);
    try { sessionStorage.removeItem('mood:cover'); } catch {}
  };

  const savePlaylist = async () => {
    if (!playlistTracks.length || !playlistName.trim()) return;
    setSaveStatus('saving');
    try {
      const cover = customCover || colorCoverDataUrl(color);
      const result = await Spotify.savePlaylist(
        playlistName.trim(),
        playlistTracks.map((t) => t.uri),
        cover.split(',')[1]
      );

      if (!result) {
        setSaveStatus('idle');
        return;
      }

      setPlaylistTracks([]);
      setPlaylistName('New Playlist');
      resetCover();
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  return (
    <div
      className="home-pg"
      style={{
        background: `linear-gradient(black, black, color-mix(in srgb, ${color} 50%, black))`,
      }}
    >
      <header className="home-header">
        <a href="/landing"><img src="/assets/htr-logo-2.png" alt="logo" className="home-logo" /></a>
        <button className="home-back" onClick={() => navigate('/pick')}>
          ← Change color or genre
        </button>
      </header>

      <div className="home-columns">
        <section className="home-panel">
          <div className="home-panel-top">
            <h3>Results for “{genre}”</h3>
            <div className="home-actions">
              <button onClick={() => setShuffleCount((n) => n + 1)}>↻ Shuffle</button>
              <button onClick={selectAll} disabled={!searchResults.length}>Select all</button>
              <button onClick={clearAll} disabled={!playlistTracks.length}>Clear</button>
            </div>
          </div>

          {loadStatus === 'loading' && <p className="home-note">Finding songs…</p>}
          {loadStatus === 'error' && <p className="home-note">Something went wrong loading songs. Try again from the previous page.</p>}
          {loadStatus === 'ready' && !searchResults.length && (
            <p className="home-note">No songs found for that genre.</p>
          )}

          <ul className="track-list">
            {searchResults.map((track) => {
              const selected = selectedIds.has(track.id);
              return (
                <li key={track.id}>
                  <button
                    type="button"
                    className={`track-row ${selected ? 'selected' : ''}`}
                    style={selected ? { '--accent': color } : undefined}
                    onClick={() => toggleTrack(track)}
                    aria-pressed={selected}
                  >
                    {track.cover && <img src={track.cover} alt="" className="track-cover" />}
                    <span className="track-text">
                      <span className="track-name">{track.name}</span>
                      <span className="track-artist">{track.artist}</span>
                    </span>
                    <span className="track-check">{selected ? '✓' : '+'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="home-panel">
          <div className="cover-wrap">
            <button
              type="button"
              className="cover-art"
              style={
                customCover
                  ? { backgroundImage: `url("${customCover}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : { background: `radial-gradient(${color}, black)` }
              }
              onClick={() => fileInput.current?.click()}
              aria-label="Upload playlist cover art"
            >
              <span className="cover-hint">{customCover ? 'Change image' : 'Click to upload cover'}</span>
            </button>
            <input type="file" accept="image/*" ref={fileInput} onChange={handleCoverFile} hidden />
            {customCover && (
              <button type="button" className="cover-reset" onClick={resetCover}>
                Use my color instead
              </button>
            )}
          </div>
          <div style={{display: "flex", justifyContent: "center"}}>
            <a className="More-link" href={artPaletteLink} target="_blank">FIND COVER ART...</a>
          </div>
          <input
            className="playlist-name"
            value={playlistName}
            onChange={(e) => setPlaylistName(e.target.value)}
            placeholder="Playlist name"
          />
          <p className="home-note">
            {playlistTracks.length} {playlistTracks.length === 1 ? 'song' : 'songs'} selected
          </p>

          <ul className="track-list">
            {playlistTracks.map((track) => (
              <li key={track.id} className="playlist-row">
                <span className="track-text">
                  <span className="track-name">{track.name}</span>
                  <span className="track-artist">{track.artist}</span>
                </span>
                <button
                  type="button"
                  className="playlist-remove"
                  onClick={() => toggleTrack(track)}
                  aria-label={`Remove ${track.name}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>

          <button
            className="save-btn"
            style={{ '--accent': color }}
            onClick={savePlaylist}
            disabled={!playlistTracks.length || !playlistName.trim() || saveStatus === 'saving'}
          >
            {saveStatus === 'saving' ? 'Saving…' : 'SAVE TO SPOTIFY'}
          </button>
          {saveStatus === 'saved' && <p className="home-note">Saved! Wait a few minutes, then check your Spotify library.</p>}
          {saveStatus === 'error' && <p className="home-note">Couldn’t save the playlist. Please try again.</p>}
        </section>
      </div>
    </div>
  );
}

export default Home;