interface RobotAvatarFaceProps {
  size?: number;
  isSpeaking?: boolean;
  isThinking?: boolean;
  className?: string;
}

export function RobotAvatarFace({
  size = 54,
  isSpeaking = false,
  isThinking = false,
  className = '',
}: RobotAvatarFaceProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`select-none ${isSpeaking ? 'robot-bob-speaking' : 'robot-bob-idle'} ${className}`}
    >
      <defs>
        {/* 3D pearl-white helmet shading */}
        <radialGradient id="robotHeadGrad" cx="35%" cy="25%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E6E9F8" />
          <stop offset="100%" stopColor="#B2B7D9" />
        </radialGradient>

        {/* Dark glossy visor face screen */}
        <linearGradient id="robotVisorGrad" x1="20" y1="30" x2="60" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B193D" />
          <stop offset="55%" stopColor="#0D0C22" />
          <stop offset="100%" stopColor="#161238" />
        </linearGradient>

        {/* Glowing indigo-violet antenna bulb */}
        <radialGradient id="antennaBulbGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#4338CA" />
        </radialGradient>

        {/* Ear pod gradient */}
        <linearGradient id="earPodGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>

        {/* Soft glowing filter for eyes & antenna */}
        <filter id="robotGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Subtle drop shadow under helmet */}
        <filter id="headShadow" x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#1E1B4B" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Antenna Stem & Glowing Bulb */}
      <g className={isSpeaking || isThinking ? 'robot-antenna-pulse' : ''}>
        <line
          x1="40"
          y1="14"
          x2="40"
          y2="24"
          stroke="#6366F1"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle
          cx="40"
          cy="11"
          r="5.2"
          fill="url(#antennaBulbGrad)"
          filter={isSpeaking ? 'url(#robotGlow)' : undefined}
        />
        <circle cx="38.3" cy="9.2" r="1.6" fill="#FFFFFF" fillOpacity="0.75" />
      </g>

      {/* Left & Right Glowing Ear Pods */}
      <g filter="url(#headShadow)">
        {/* Left Ear */}
        <rect x="6" y="38" width="9" height="19" rx="4.5" fill="url(#earPodGrad)" />
        <rect
          x="8.2"
          y="41.5"
          width="4.5"
          height="12"
          rx="2.25"
          fill="#1E1B4B"
          stroke={isSpeaking ? '#A78BFA' : '#818CF8'}
          strokeWidth="1.6"
        />

        {/* Right Ear */}
        <rect x="65" y="38" width="9" height="19" rx="4.5" fill="url(#earPodGrad)" />
        <rect
          x="67.3"
          y="41.5"
          width="4.5"
          height="12"
          rx="2.25"
          fill="#1E1B4B"
          stroke={isSpeaking ? '#A78BFA' : '#818CF8'}
          strokeWidth="1.6"
        />

        {/* Rounded 3D White Robot Helmet */}
        <rect
          x="13"
          y="22"
          width="54"
          height="48"
          rx="23"
          fill="url(#robotHeadGrad)"
          stroke="#C7CCF0"
          strokeWidth="1"
        />

        {/* Top helmet glossy specular highlight */}
        <ellipse cx="33" cy="28.5" rx="12" ry="3.2" fill="#FFFFFF" fillOpacity="0.75" />

        {/* Dark Visor Screen Face */}
        <rect
          x="20"
          y="32"
          width="40"
          height="30"
          rx="13.5"
          fill="url(#robotVisorGrad)"
          stroke="#312E81"
          strokeWidth="1.5"
        />

        {/* Subtle visor glass sheen */}
        <path
          d="M27 35.5C32 33.8 48 33.8 53 35.5"
          stroke="#FFFFFF"
          strokeOpacity="0.16"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Expressive Glowing Face (Eyes + Mouth) */}
      <g filter="url(#robotGlow)">
        {isThinking ? (
          <>
            {/* Curious thinking eyes */}
            <circle cx="31.5" cy="45.5" r="3.1" fill="#E0E7FF" />
            <circle cx="48.5" cy="45.5" r="3.1" fill="#E0E7FF" />
            <circle cx="40" cy="54.5" r="2.2" fill="#A5B4FC" className="animate-pulse" />
          </>
        ) : (
          <>
            {/* Cute Glowing ^ ^ Happy Eyes matching reference image */}
            <g className="robot-eyes-blink">
              <path
                d="M26.5 47.2C27.8 42.6 34.4 42.6 35.7 47.2"
                stroke="#F5F3FF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M44.3 47.2C45.6 42.6 52.2 42.6 53.5 47.2"
                stroke="#F5F3FF"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </g>

            {/* Animated Speaking Mouth vs Cute Smile */}
            {isSpeaking ? (
              <g className="robot-mouth-talk">
                <rect x="35.5" y="51.8" width="9" height="5.4" rx="2.7" fill="#C4B5FD" />
                <rect x="37.2" y="53.1" width="5.6" height="2.6" rx="1.3" fill="#FFFFFF" />
              </g>
            ) : (
              <path
                d="M36 52.8C37.5 55.6 42.5 55.6 44 52.8"
                stroke="#E0E7FF"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            )}
          </>
        )}
      </g>

      {/* Soft Indigo Cheek Glows */}
      <ellipse cx="26.5" cy="52" rx="2.6" ry="1.4" fill="#818CF8" fillOpacity="0.45" />
      <ellipse cx="53.5" cy="52" rx="2.6" ry="1.4" fill="#818CF8" fillOpacity="0.45" />
    </svg>
  );
}
