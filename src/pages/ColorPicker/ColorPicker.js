import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HexColorPicker } from 'react-colorful';
import SearchBar from '../../components/SearchBar/SearchBar';
import Spotify from '../../util/Spotify';
import { useSelection } from '../../components/SelectionContext/SelectionContext';
import './ColorPicker.css';

const styles = {
  colorPicker: { width: '100%', height: '100%' },
};

function ColorPicker() {
  const navigate = useNavigate();
  const { color, setColor, setGenre } = useSelection();
  const [genres, setGenres] = useState([]);

  useEffect(() => {
    Spotify.getGenres().then(setGenres);
  }, []);

  const handleSearch = (genre) => {
    setGenre(genre);
    navigate('/home');
  };

  return (
    <div className="color-picker-pg-content">
      <div style={{ height: '100%', width: '65%' }}>
        <HexColorPicker style={styles.colorPicker} color={color} onChange={setColor} />
      </div>
      <div
        style={{
          height: '100%',
          width: '35%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          style={{ width: '50%', margin: '50px' }}
          src="/assets/htr-logo-2.png"
          alt="logo"
        />
        <p style={{ color: 'white', fontFamily: 'GothamLight' }}>Choose a genre and a color.</p>
        <SearchBar onSearch={handleSearch} color={color} genres={genres} />
      </div>
    </div>
  );
}

export default ColorPicker;