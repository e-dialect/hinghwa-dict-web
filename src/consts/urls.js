export const COS_URL = 'https://cos.edialect.top/'
const TEST_WEB_HOST = 'pxm.test.edialect.top'
const webHost = window.location.hostname
export const IS_TEST_SITE = webHost === TEST_WEB_HOST
export const CITY_LISTENING_ENABLED = IS_TEST_SITE ||
  (process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1'].includes(webHost))
export const BASE_URL = IS_TEST_SITE
  ? 'https://api.' + webHost
  : process.env.NODE_ENV === 'development'
    ? 'https://api.' + TEST_WEB_HOST
    : 'https://api.pxm.edialect.top'
