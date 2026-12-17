import React, { useEffect, useState } from "react";
import logoImg from "../assets/pricemaster-logo.png";

interface Props {
  onDone: () => void;
}

export const SplashScreen: React.FC<Props> = ({ onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1250);
    const doneTimer = setTimeout(() => onDone(), 1650);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div className={`splash-overlay ${fading ? "splash-fade-out" : ""}`}>
      <div className="splash-card">
        <div className="splash-logo-wrap">
          <img src={logoImg} alt="PriceMaster Logo" className="splash-logo" />
        </div>
        <h1 className="splash-title">PriceMaster</h1>
        <p className="splash-slogan">
          Gestão Inteligente de Preços, Margem e Inteligência Tributária
        </p>
        <div className="splash-progress-track">
          <div className="splash-progress-bar" />
        </div>
        <span className="splash-meta">v0.1.0 • Motor Decimal &amp; Banco SQLite Offline</span>
      </div>
    </div>
  );
};
