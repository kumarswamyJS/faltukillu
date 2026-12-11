export function DavangereCrest({ className = 'w-24 h-12' }) {
  return (
    <svg
      viewBox="0 0 180 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M15 70H165M25 70V46H45V70M135 70V46H155V70M50 70V38H130V70"
        stroke="#4fd1c5"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M65 38C65 24 76 16 90 16C104 16 115 24 115 38"
        fill="#0f7686"
        stroke="#4fd1c5"
        strokeWidth="2"
      />
      <path d="M90 6V16M86 10H94" stroke="#7de8de" strokeWidth="2" strokeLinecap="round" />
      <circle cx="90" cy="29" r="5" fill="#d9fbf8" />
      <path
        d="M32 46C32 39 38 35 38 35C38 35 44 39 44 46M136 46C136 39 142 35 142 35C142 35 148 39 148 46"
        stroke="#4fd1c5"
        strokeWidth="1.8"
      />
      <rect x="62" y="48" width="10" height="14" rx="5" fill="#4fd1c5" fillOpacity="0.35" />
      <rect x="85" y="48" width="10" height="22" rx="5" fill="#4fd1c5" fillOpacity="0.45" />
      <rect x="108" y="48" width="10" height="14" rx="5" fill="#4fd1c5" fillOpacity="0.35" />
    </svg>
  );
}

export function HeroLandmarkSilhouette({ dark = false }) {
  const fill = dark ? '#ffffff' : '#084c59';
  const opacity = dark ? '0.16' : '0.18';
  return (
    <svg
      viewBox="0 0 600 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-auto select-none pointer-events-none"
      aria-hidden="true"
    >
      <g fill={fill} fillOpacity={opacity}>
        <rect x="40" y="70" width="110" height="50" rx="2" />
        <rect x="450" y="70" width="110" height="50" rx="2" />
        <rect x="160" y="52" width="280" height="68" rx="3" />
        <path d="M250 52C250 22 272 10 300 10C328 10 350 22 350 52H250Z" />
        <rect x="296" y="0" width="8" height="14" rx="2" />
        <path d="M75 70C75 56 85 48 95 48C105 48 115 56 115 70H75Z" />
        <path d="M485 70C485 56 495 48 505 48C515 48 525 56 525 70H485Z" />
        <circle cx="300" cy="34" r="7" fill={dark ? '#052c36' : '#f3f7f9'} />
      </g>
    </svg>
  );
}
