import { ArrowUpRight, Bot, Download, KeyRound, Wifi } from "lucide-react";
import BlurText from "./BlurText";
import SpotlightCard from "./SpotlightCard";
import { useState, useEffect } from "react";

import NeonLogo from "./NeonLogo";

const QUERY_ICONS = {
  wifi: Wifi,
  download: Download,
  key: KeyRound,
};

function WelcomeScreen({
  suggestedQueries,
  onSelectQuery,
  animationKey
}) {
  const [blurKey, setBlurKey] = useState(0);

useEffect(() => {
  const interval = setInterval(() => {
    setBlurKey(prev => prev + 1);
  }, 5000);

  return () => clearInterval(interval);
}, []);

  return (
    <section className="welcome-screen" aria-labelledby="welcome-heading">

      <div className="welcome-neon-logo" role="img" aria-label="IntelliDesk">
  <NeonLogo
  text="IntelliDesk"
  fontWeight={600}
  scale={0.85}
  baseColor="#94a3b8"
  colors={[
    "#1e293b",
    "#334155",
    "#64748b",
    "#94a3b8",
    "#cbd5e1",
    "#e2e8f0",
    "#ffffff"
  ]}
  heat={0.4}
  radius={2}
  softness={0.15}
  swell={0}
  idle="drift"
  speed={1}
  igniteOnClick={true}
  interactive={true}
  intro={true}
/>
</div>

      <div className="welcome-screen__title" id="welcome-heading">
        <BlurText
  key={blurKey}
  text="How can we help you today?"
  delay={150}
  animateBy="words"
  direction="top"
  className="justify-center"
/>
      </div>

      <p className="welcome-screen__subtitle">
        Ask about technical issues, software requests, or account access.
        Select a common topic below or type your IT question to get started.
      </p>

      <div className="suggested-grid" role="list" aria-label="Suggested IT queries">

        {suggestedQueries.map((item) => {
          const IconComponent = QUERY_ICONS[item.icon] || ArrowUpRight;

          return (
            <SpotlightCard
  key={item.id}
  role="listitem"
  className="custom-spotlight-card"
  theme="light"
  spotlightColor="#000dff"
  intensity={50.0}
  spotlightSize={200}
  softness={0.6}
  shape="circle"
  borderGlow={2}
  proximity={120}
  smoothing={0.3}
  ambient={true}
  flare={true}
  grain={0}
>
              <button
                type="button"
                className="suggested-card"
                onClick={() => onSelectQuery(item.query)}
              >
                <div className="suggested-card__top">
                  <span className="suggested-card__icon" aria-hidden="true">
                    <IconComponent size={18} />
                  </span>

                  <span className="suggested-card__label">
                    {item.label}
                  </span>
                </div>

                <p className="suggested-card__query">
                  {item.query}
                </p>

                <span className="suggested-card__cta">
                  Use prompt <ArrowUpRight size={14} aria-hidden="true" />
                </span>
              </button>
            </SpotlightCard>
          );
        })}

      </div>
    </section>
  );
}

export default WelcomeScreen;