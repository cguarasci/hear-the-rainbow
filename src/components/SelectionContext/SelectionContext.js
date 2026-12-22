import React, { createContext, useContext, useEffect, useState } from 'react';

const SelectionContext = createContext(null);

function load(key, fallback) {
  try {
    const value = sessionStorage.getItem(key);
    return value !== null ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function usePersistentState(key, fallback) {
  const [value, setValue] = useState(() => load(key, fallback));
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}

export function SelectionProvider({ children }) {
  const [color, setColor] = usePersistentState('selection:color', '#ff0000');
  const [genre, setGenre] = usePersistentState('selection:genre', '');
  const [playlistName, setPlaylistName] = usePersistentState('selection:playlistName', 'New Playlist');
  const [playlistTracks, setPlaylistTracks] = usePersistentState('selection:playlistTracks', []);

  return (
    <SelectionContext.Provider
      value={{
        color, setColor,
        genre, setGenre,
        playlistName, setPlaylistName,
        playlistTracks, setPlaylistTracks,
      }}
    >
      {children}
    </SelectionContext.Provider>
  );
}

export const useSelection = () => useContext(SelectionContext);