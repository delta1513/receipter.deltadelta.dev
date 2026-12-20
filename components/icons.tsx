import type { ReactNode } from "react";

type P = { size?: number; className?: string };

function Svg({ size = 24, className, children }: P & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const CameraIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8h3l1.6-2.4a1 1 0 0 1 .8-.4h5.2a1 1 0 0 1 .8.4L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
    <circle cx="12" cy="13" r="3.6" />
  </Svg>
);
export const UploadIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 16V4" />
    <path d="m7 9 5-5 5 5" />
    <path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
  </Svg>
);
export const StorageIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z" />
    <path d="M9.5 8h5" />
    <path d="M9.5 12h5" />
  </Svg>
);
export const SettingsIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h9" />
    <path d="M17 7h3" />
    <circle cx="15" cy="7" r="2" />
    <path d="M4 17h3" />
    <path d="M11 17h9" />
    <circle cx="9" cy="17" r="2" />
  </Svg>
);
export const CheckIcon = (p: P) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
export const RetakeIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 12a8 8 0 1 0 2.6-5.9" />
    <path d="M4 4v4h4" />
  </Svg>
);
export const CloseIcon = (p: P) => (
  <Svg {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Svg>
);
export const DownloadIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 4v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M4 19h16" />
  </Svg>
);
export const ShareIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="6" cy="12" r="2.2" />
    <circle cx="18" cy="6" r="2.2" />
    <circle cx="18" cy="18" r="2.2" />
    <path d="m8 11 8-4M8 13l8 4" />
  </Svg>
);
export const ImportIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 16V4" />
    <path d="m7 11 5 5 5-5" />
    <path d="M4 20h16" />
    <path d="M4 20v-3M20 20v-3" />
  </Svg>
);
export const TrashIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 7h16" />
    <path d="M9 7V4h6v3" />
    <path d="M6 7l1 13h10l1-13" />
  </Svg>
);
export const InfoIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </Svg>
);
export const SearchIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Svg>
);
export const BackIcon = (p: P) => (
  <Svg {...p}>
    <path d="m14 6-6 6 6 6" />
  </Svg>
);
export const ChevronIcon = (p: P) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);

export const HomeScreenIcon = (p: P) => (
  <Svg {...p}>
    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
    <path d="M10.5 18.5h3" />
    <path d="M12 7v7M8.5 10.5h7" />
  </Svg>
);

export const BookmarkIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1z" />
    <path d="M12 7.5v5M9.5 10h5" />
  </Svg>
);

export const PencilIcon = (p: P) => (
  <Svg {...p}>
    <path d="M15.5 4.5l4 4L8.5 19.5 3.5 20.5l1-5z" />
    <path d="M13.5 6.5l4 4" />
  </Svg>
);
export const LessCompressionIcon = (p: P) => (
  <Svg {...p}>
    <path d="M14 4h6v6" />
    <path d="m20 4-6.5 6.5" />
    <path d="M10 20H4v-6" />
    <path d="m4 20 6.5-6.5" />
  </Svg>
);
export const MoreCompressionIcon = (p: P) => (
  <Svg {...p}>
    <path d="M20 4l-6 6" />
    <path d="M14 5v5h5" />
    <path d="M4 20l6-6" />
    <path d="M10 19v-5H5" />
  </Svg>
);
export const FlaskIcon = (p: P) => (
  <Svg {...p}>
    <path d="M9.5 8.5h5" />
    <path d="M10.5 8.5v4.6L5.2 19.6a1.4 1.4 0 0 0 1.2 2.1h11.2a1.4 1.4 0 0 0 1.2-2.1l-5.3-6.5V8.5" />
    <path d="M7.8 16.5h8.4" />
    <circle cx="12" cy="5.6" r="1" />
    <circle cx="14.6" cy="3.4" r="0.8" />
    <circle cx="10" cy="3.2" r="0.7" />
  </Svg>
);
export const CropIcon = (p: P) => (
  <Svg {...p}>
    <path d="M7 3v14h14" />
    <path d="M3 7h14v14" />
  </Svg>
);
export const TextScanIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
    <path d="M8 9h8M8 12h8M8 15h5" />
  </Svg>
);
export const ThemeIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" />
  </Svg>
);
export const BackupIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="4" width="17" height="5" rx="1.2" />
    <path d="M5 9v9a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18V9" />
    <path d="M10 13h4" />
  </Svg>
);
