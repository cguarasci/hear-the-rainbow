import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

function Landing() {
  const navigate = useNavigate();
  return (
    <div className="landing-pg-content">
      <p className="landing-pg-title">SPOTIFY MOOD RING</p>
      <p className="landing-pg-description">Create a playlist that fits your color mood.</p>
      <button className="button" onClick={() => navigate('/pick')}>
        <div className="display">
          <div id="msg">
            <img style={{ width: '90px' }} src="/assets/htr-logo-2.png" alt="Start" />
          </div>
        </div>
        <span></span>
        <span></span>
      </button>
    </div>
  );
}

export default Landing;