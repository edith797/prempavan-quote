// Decorative sweeping curves behind the login page and the dashboard header.
export default function Curves({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
    >
      <g fill="#fff" fillOpacity="0.028">
        <path d="M0 640 C360 700 620 300 1440 250 V900 H0 z" />
        <path d="M0 760 C420 800 760 420 1440 400 V900 H0 z" />
        <path d="M0 860 C480 880 900 560 1440 560 V900 H0 z" />
      </g>
      <g stroke="#d8b25e" strokeWidth="1.5">
        <path d="M0 610 C360 670 620 270 1440 220" strokeOpacity="0.75" />
        <path d="M0 590 C360 650 620 245 1440 180" strokeOpacity="0.35" />
      </g>
    </svg>
  );
}
