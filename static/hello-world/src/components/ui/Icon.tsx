import type { ReactNode, SVGProps } from 'react';

export type IconName =
  | 'assembly'
  | 'flight'
  | 'diagnostics'
  | 'notes'
  | 'jira'
  | 'play'
  | 'plus'
  | 'search'
  | 'reset'
  | 'close'
  | 'check'
  | 'alert'
  | 'info'
  | 'trash'
  | 'grid'
  | 'axes'
  | 'orbit'
  | 'wind'
  | 'link'
  | 'arrow'
  | 'chevron'
  | 'save'
  | 'download'
  | 'upload'
  | 'chevron-left'
  | 'chevron-right';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

const paths: Record<IconName, ReactNode> = {
  assembly: (
    <>
      <path d="M3.5 7.2 12 3l8.5 4.2v9.6L12 21l-8.5-4.2Z" />
      <path d="M3.5 7.2 12 11.4l8.5-4.2M12 11.4V21" />
    </>
  ),
  flight: (
    <>
      <path d="M21 12.2c0 .7-.6 1.2-1.3 1.2h-4.1l-2.9 5.2c-.2.4-.7.6-1.2.6h-1.2l1.5-5.8H8.3l-1.7 2.4H5l.6-3.6L5 8.6h1.6l1.7 2.4h3.5L10.3 5.2h1.2c.5 0 1 .2 1.2.6l2.9 5.2h4.1c.7 0 1.3.5 1.3 1.2Z" />
    </>
  ),
  diagnostics: (
    <>
      <path d="M3 12h3.3l2.1-5.2 3.4 10.4 2.1-5.2H21" />
    </>
  ),
  notes: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v18H6.5A1.5 1.5 0 0 1 5 19.5Z" />
      <path d="M5 17.5A1.5 1.5 0 0 1 6.5 16H19M9 7h6M9 10.5h6" />
    </>
  ),
  jira: (
    <>
      <path d="m12 3 8.5 8.5L12 20 3.5 11.5Z" />
      <path d="m12 7.5 4 4-4 4-4-4Z" />
    </>
  ),
  play: <path d="m9 6.5 8 5.5-8 5.5Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.5 15.5 4.2 4.2" />
    </>
  ),
  reset: (
    <>
      <path d="M4.5 10.5A7.5 7.5 0 1 1 6 16.2" />
      <path d="M4.5 5.5v5h5" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.4 4.4L19 7" />,
  alert: (
    <>
      <path d="M12 3.5 21 20H3Z" />
      <path d="M12 9v5M12 17.2v.1" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.8v.1" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l1 13h8l1-13" />
      <path d="M10.5 10.5v6M13.5 10.5v6" />
    </>
  ),
  grid: (
    <>
      <path d="M4 4h16v16H4Z" />
      <path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" />
    </>
  ),
  axes: (
    <>
      <path d="M5 19V5M5 19h14M5 19l9-9" />
      <path d="M5 5 3.4 7M5 5l1.6 2M19 19l-2-1.6M19 19l-2 1.6" />
    </>
  ),
  orbit: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M4.2 8.4c-1.2 2.7 1 6.8 4.9 9.1 3.9 2.3 8 2 9.2-.7 1.2-2.7-1-6.8-4.9-9.1-3.9-2.3-8-2-9.2.7Z" />
    </>
  ),
  wind: (
    <>
      <path d="M3.5 8.5h9.2a2.7 2.7 0 1 0-2.5-3.6M3.5 12.5h14.1a2.4 2.4 0 1 1-2.2 3.4M3.5 16.5h5.8" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4L11 6.6" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4L13 17.4" />
    </>
  ),
  arrow: <path d="M5 12h13M13 7l5 5-5 5" />,
  chevron: <path d="m8 10 4 4 4-4" />,
  save: (
    <>
      <path d="M5 4h11l3 3v13H5Z" />
      <path d="M8.5 4v5.5h7V4M8 20v-5.5h8V20" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
      <path d="M5 19h14" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" />
      <path d="M5 19h14" />
    </>
  ),
  'chevron-left': <path d="m14 7-5 5 5 5" />,
  'chevron-right': <path d="m10 7 5 5-5 5" />
};

export function Icon({ name, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
