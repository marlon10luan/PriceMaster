import React, { useEffect, useState } from "react";
import logoImg from "../assets/pricemaster-logo.png";
import type { BrandTheme } from "../types/pricing";

interface Props {
  brandTheme: BrandTheme | null;
  onDone: () => void;
}

export const SplashScreen: React.FC<Props> = ({ brandTheme, onDone }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 1250);
    const doneTimer = setTimeout(() => onDone(), 1650);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  const logoSrc = brandTheme?.logo_data_url || logoImg;
  const title = brandTheme?.brand_name || "PriceMaster";
  const slogan =
    brandTheme?.slogan ||
    "Gestão Inteligente de Preços, Margem e Inteligência Tributária";
  const bgStyle = brandTheme?.sidebar_bg
    ? {
        background: `radial-gradient(circle at 50% 35%, ${brandTheme.primary_color} 0%, ${brandTheme.sidebar_bg} 80%)`,
      }
    : undefined;

  return (
    <div
      className={`splash-overlay ${fading ? "splash-fade-out" : ""}`}
      style={bgStyle}
    >
      <div className="splash-card">
        <div className="splash-logo-wrap">
          <img src={logoSrc} alt={title} className="splash-logo" />
        </div>
        <h1 className="splash-title">{title}</h1>
        <p className="splash-slogan">{slogan}</p>
        <div className="splash-progress-track">
          <div className="splash-progress-bar" />
        </div>
        <span className="splash-meta">
          PriceMaster v0.1.0 • Motor Decimal &amp; Banco SQLite Offline
        </span>
      </div>
    </div>
  );
};
