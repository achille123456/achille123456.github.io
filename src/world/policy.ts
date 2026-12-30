import { COUNTER_URL } from '../lib/visits';
/**
 * The world pages read public feeds in the browser and show pictures from the owners of the cameras.
 * Each of those hosts is named here; anything else is refused, scripts and inline styles included.
 */
const LIVE = import.meta.env.PUBLIC_LIVE as string | undefined,
  CAMERAS = [
    'https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/',
    'https://weathercam.digitraffic.fi',
    'https://images.data.gov.sg',
    'https://cdn.star.nesdis.noaa.gov',
    'https://sdo.gsfc.nasa.gov',
  ],
  FEEDS = [
    'https://earthquake.usgs.gov',
    'https://eonet.gsfc.nasa.gov',
    'https://services.swpc.noaa.gov',
    'https://celestrak.org',
    'https://api.open-meteo.com',
    'https://gibs.earthdata.nasa.gov',
    'https://api.data.gov.sg',
    'https://wzmedia.dot.ca.gov',
  ];
const list = (...l: (string | false | undefined)[]) => l.filter(Boolean).join(' ');
export const policy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  `img-src ${list("'self'", 'data:', 'https://i.ytimg.com', ...CAMERAS)}`,
  `media-src ${list('blob:', 'https://wzmedia.dot.ca.gov', CAMERAS[0], 'https://sdo.gsfc.nasa.gov')}`,
  'frame-src https://www.youtube-nocookie.com',
  "font-src 'self'",
  "manifest-src 'self'",
  `connect-src ${list("'self'", LIVE && `${LIVE}/`, COUNTER_URL, ...FEEDS)}`,
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
].join('; ');
