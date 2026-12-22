import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

export const IconArrowLeft = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
);

export const IconChevronRight = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M9 6l6 6-6 6" /></svg>
);

export const IconChevronLeft = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M15 6l-6 6 6 6" /></svg>
);

export const IconEnvelope = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </svg>
);

export const IconSliders = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 6h16M4 12h16M4 18h16" />
    <circle cx="9" cy="6" r="2" fill="currentColor" />
    <circle cx="15" cy="12" r="2" fill="currentColor" />
    <circle cx="10" cy="18" r="2" fill="currentColor" />
  </svg>
);

export const IconPlus = ({ size = 18, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M12 5v14M5 12h14" /></svg>
);

export const IconMic = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
  </svg>
);

export const IconStop = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" /></svg>
);

export const IconDoc = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
    <path d="M14 3v5h5" />
  </svg>
);

export const IconDrop = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M12 3s6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11z" />
  </svg>
);

export const IconFlower = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="2.2" />
    <circle cx="12" cy="6.8" r="2.2" />
    <circle cx="16.9" cy="10.4" r="2.2" />
    <circle cx="15" cy="16.2" r="2.2" />
    <circle cx="9" cy="16.2" r="2.2" />
    <circle cx="7.1" cy="10.4" r="2.2" />
  </svg>
);

export const IconStamp = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="2 2" />
    <rect x="7" y="7" width="10" height="10" rx="1" />
  </svg>
);

export const IconLamp = ({ size = 16, className, filled }: IconProps & { filled?: boolean }) => (
  <svg {...base(size, className)}>
    <path d="M8 4h8l3 7H5l3-7z" fill={filled ? 'currentColor' : 'none'} />
    <path d="M12 11v7M8 20h8" />
  </svg>
);

export const IconShare = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M12 15V4M8 8l4-4 4 4" />
    <path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
  </svg>
);

export const IconBell = ({ size = 16, className, muted }: IconProps & { muted?: boolean }) => (
  <svg {...base(size, className)}>
    <path d="M18 16v-5a6 6 0 1 0-12 0v5l-2 2h16l-2-2zM10 20a2 2 0 0 0 4 0" />
    {muted && <path d="M4 4l16 16" />}
  </svg>
);

export const IconRibbon = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="7" cy="12" r="3" />
    <circle cx="17" cy="12" r="3" />
    <path d="M7 15h10M7 9h10" />
  </svg>
);

export const IconMargin = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 5v14M20 5v14M8 9h8M8 12h6M8 15h8" />
  </svg>
);

export const IconTextSize = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 18L8 7l4 11M5.5 14h5M15 18l2.5-6.5L20 18M15.8 15.8h3.4" />
  </svg>
);

export const IconTrash = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v6M14 11v6" />
  </svg>
);

export const IconCopy = ({ size = 14, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
  </svg>
);

export const IconCheck = ({ size = 14, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M5 12l5 5 9-10" /></svg>
);

export const IconUndo = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M9 14L4 9l5-5M4 9h10a6 6 0 1 1 0 12h-3" /></svg>
);

export const IconRedo = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M15 14l5-5-5-5M20 9H10a6 6 0 1 0 0 12h3" /></svg>
);

export const IconClose = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export const IconSearch = ({ size = 14, className }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="M16.5 16.5L21 21" />
  </svg>
);

export const IconArchive = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="4" width="18" height="4" rx="1" />
    <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" />
  </svg>
);

export const IconSparkle = ({ size = 14, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
  </svg>
);

export const IconWaveform = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 10v4M21 12h1" />
  </svg>
);

export const IconWidget = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <rect x="11" y="11" width="7" height="5" rx="1" />
  </svg>
);

export const IconInfo = ({ size = 16, className }: IconProps) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);

export const IconPin = ({ size = 13, className, filled }: IconProps & { filled?: boolean }) => (
  <svg {...base(size, className)}>
    <path d="M15 4l5 5-3 1-4 4 1 3-1 1-4-4-4 4-1-1 4-4-4-4 1-1 3 1 4-4 1-3z" fill={filled ? 'currentColor' : 'none'} />
  </svg>
);

export const IconRotate = ({ size = 13, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const IconArrowUp = ({ size = 13, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M12 19V5M6 11l6-6 6 6" /></svg>
);

export const IconArrowDown = ({ size = 13, className }: IconProps) => (
  <svg {...base(size, className)}><path d="M12 5v14M6 13l6 6 6-6" /></svg>
);

export const IconKeyboard = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </svg>
);

export const IconExpand = ({ size = 13, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </svg>
);

export const IconEclipse = ({ size = 16, className, dark }: IconProps & { dark?: boolean }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="8.5" fill={dark ? 'currentColor' : 'none'} fillOpacity={dark ? 0.18 : 0} />
    <path
      d={
        dark
          ? 'M14.5 5.2a7 7 0 1 0 4.3 10.6 6 6 0 0 1-4.3-10.6z'
          : 'M12 3.5a8.5 8.5 0 1 0 0 17 6.3 6.3 0 1 1 0-17z'
      }
      fill="currentColor"
      stroke="none"
    />
  </svg>
);

export const IconPaperclip = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}>
    <path d="M21 11.5l-8.8 8.8a5 5 0 0 1-7.1-7.1l9.2-9.2a3.3 3.3 0 0 1 4.7 4.7l-9.2 9.2a1.7 1.7 0 0 1-2.4-2.4l8.4-8.4" />
  </svg>
);

export const IconGrid = ({ size = 15, className }: IconProps) => (
  <svg {...base(size, className)}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
  </svg>
);
