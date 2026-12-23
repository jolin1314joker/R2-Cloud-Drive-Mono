/**
 * R2 Cloud Drive - Cloudflare Worker
 * Monochrome Atmospheric Minimal UI (95/5 Single-Tone Aesthetic)
 * Redesigned by jolin1314joker
 * ============================================
 * 配置说明 (Configuration)
 * ============================================
 *
 * 1. R2 存储桶 (必须)
 *    在 wrangler.toml 中绑定 R2 存储桶:
 *    [[r2_buckets]]
 *    binding = "R2_BUCKET"
 *    bucket_name = "your-bucket-name"
 *
 * 2. D1 数据库 (必须 - 用于文件路径映射和上传会话)
 *    在 wrangler.toml 中绑定 D1:
 *    [[d1_databases]]
 *    binding = "DB"
 *    database_name = "your-db-name"
 *    database_id = "your-database-id"
 *
 * 3. 访问密码 (可选 - 不设置则为公开访问)
 *    在 Worker 环境变量中设置:
 *    ACCESS_PASSWORD = "your-password"
 *
 * 4. 站点标题 (可选)
 *    SITE_TITLE = "My Cloud Drive"
 *
 * 5. 云盘图标 (可选 - 图片链接)
 *    CLOUD_ICON_URL = "https://example.com/icon.png"
 *
 * 6. 登录页背景图 (可选 - 图片链接，不设置则为淡灰色)
 *    LOGIN_BACKGROUND_URL = "https://example.com/login-bg.jpg"
 *
 * 7. 存储节点密钥 (可选 - 节点 Worker 接收分片时使用)
 *    STORAGE_NODE_TOKEN = "your-node-token"
 */

const MIME_TYPES = {
  // Images
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp',
  // Videos
  mp4: 'video/mp4', webm: 'video/webm', ogg: 'video/ogg', avi: 'video/x-msvideo',
  mov: 'video/quicktime', mkv: 'video/x-matroska',
  // Audio
  mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac',
  m4a: 'audio/mp4', opus: 'audio/opus',
  // Documents
  pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Text
  txt: 'text/plain', md: 'text/markdown', csv: 'text/csv',
  html: 'text/html', css: 'text/css', js: 'text/javascript',
  json: 'application/json', xml: 'application/xml',
  // Archives
  zip: 'application/zip', tar: 'application/x-tar', gz: 'application/gzip',
  rar: 'application/x-rar-compressed', '7z': 'application/x-7z-compressed',
};

function getMimeType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'];
  const videoExts = ['mp4', 'webm', 'ogg', 'avi', 'mov', 'mkv'];
  const audioExts = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus'];
  const docExts = ['pdf', 'doc', 'docx'];
  const sheetExts = ['xls', 'xlsx', 'csv'];
  const slideExts = ['ppt', 'pptx'];
  const codeExts = ['js', 'ts', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'rb', 'php', 'html', 'css', 'json', 'xml', 'yaml', 'yml'];
  const archiveExts = ['zip', 'tar', 'gz', 'rar', '7z'];
  const textExts = ['txt', 'md', 'log'];

  if (imageExts.includes(ext)) return { icon: 'image', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (videoExts.includes(ext)) return { icon: 'movie', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (audioExts.includes(ext)) return { icon: 'audio_file', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (docExts.includes(ext)) return { icon: 'description', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (sheetExts.includes(ext)) return { icon: 'table_chart', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (slideExts.includes(ext)) return { icon: 'slideshow', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (codeExts.includes(ext)) return { icon: 'code', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (archiveExts.includes(ext)) return { icon: 'folder_zip', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
  if (textExts.includes(ext)) return { icon: 'article', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
  return { icon: 'insert_drive_file', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
}

function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(date) {
  if (!date) return '-';
  return new Date(date).toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Shanghai'
  });
}

function escapeAttr(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtml(value = '') {
  return escapeAttr(value);
}

function jsString(value = '') {
  return JSON.stringify(String(value ?? ''));
}

function jsAttr(source = '') {
  return escapeAttr(source);
}

const ASSET_VERSION = '1.4.1';

const SVG_ICON_PATHS = {
  add: '<path d="M12 5v14M5 12h14"/>',
  arrow_back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  article: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
  audio_file: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  broken_image: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m2 2 20 20M10.41 10.41a2 2 0 1 1-2.83-2.83"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  check_circle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  chevron_left: '<path d="m15 18-6-6 6-6"/>',
  chevron_right: '<path d="m9 18 6-6-6-6"/>',
  cleaning_services: '<path d="m16 22-1-4M19 13.99a1 1 0 0 0 1-1v-1.99a2 2 0 0 0-2-2h-3a1 1 0 0 1-1-1V4a2 2 0 0 0-4 0v4a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2v2a1 1 0 0 0 1 1Z"/><path d="M5 14h14l1.97 6.76A1 1 0 0 1 20 22H4a1 1 0 0 1-.97-1.24Z"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  cloud_upload: '<path d="M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24"/><path d="M12 12v9M16 16l-4-4-4 4"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  content_copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  content_cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
  content_paste: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  create_new_folder: '<path d="M12 10v6M9 13h6"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  dark_mode: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  delete_forever: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="m10 11 4 4m0-4-4 4"/>',
  delete_outline: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  description: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  downloading: '<circle cx="12" cy="12" r="10"/><path d="M12 8v8m-4-4 4 4 4-4"/>',
  drive_file_rename_outline: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  folder_open: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
  folder_shared: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><circle cx="12" cy="12" r="2"/><path d="M15.5 17a3.5 3.5 0 0 0-7 0"/>',
  folder_zip: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="M12 10v6m-1-4h2m-2 3h2"/>',
  grid_view: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  hide_image: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m2 2 20 20"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
  hourglass_empty: '<path d="M5 22h14M5 2h14M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2"/>',
  hub: '<circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><circle cx="5" cy="5" r="2"/><path d="m14.12 9.88 3.47-3.47M6.41 17.59l3.47-3.47M14.12 14.12l3.47 3.47M6.41 6.41l3.47 3.47"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  insert_drive_file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  ios_share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  link_off: '<path d="M9 17H7A5 5 0 0 1 7 7M15 7h2a5 5 0 0 1 4 8M8 12h4M2 2l20 20"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  more_vert: '<circle cx="12" cy="5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>',
  movie: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 12h20M2 8h5M2 16h5M17 8h5M17 16h5"/>',
  network_check: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1" fill="currentColor"/>',
  palette: '<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.75 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9Z"/>',
  play_arrow: '<polygon points="8 5 19 12 8 19 8 5" fill="currentColor" stroke="none"/>',
  qr_code: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3M14 20h7"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15.36-6.36L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.36 6.36L3 16M3 21v-5h5"/>',
  restart_alt: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  select_all: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="m9 12 2 2 4-4"/>',
  slideshow: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M10 8l5 3-5 3Z"/>',
  storage: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  sync: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16M16 16h5v5"/>',
  table_chart: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  unfold_more: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  upload_file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3-3 3 3"/>',
  view_list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  visibility: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  wb_sunny: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2M20 12h2m-15.66 5.66-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  wb_twilight: '<path d="M12 10V2M4.93 10.93l1.41 1.41M2 18h2M20 18h2M19.07 10.93l-1.41 1.41M22 22H2M16 18a4 4 0 0 0-8 0"/>'
};

function renderSvgIconHtml(name) {
  const paths = SVG_ICON_PATHS[name] || SVG_ICON_PATHS.insert_drive_file;
  return '<svg class="mono-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
}

function hydrateMaterialIcons(html) {
  return html.replace(/<span class="material-icons-round([^"]*)"([^>]*)>([a-z0-9_]+)<\/span>/g, function(_, cls, attrs, iconName) {
    return '<span class="material-icons-round' + cls + '"' + attrs + ' data-icon="' + iconName + '">' + renderSvgIconHtml(iconName) + '</span>';
  });
}

function renderLogoIcon(iconUrl = '', fallbackIcon = 'cloud') {
  const url = String(iconUrl || '').trim();
  if (url) {
    return `<div class="logo-icon logo-icon-custom"><img src="${escapeAttr(url)}" alt=""></div>`;
  }
  if (fallbackIcon === 'cloud') {
    return `<div class="logo-icon logo-icon-brand" aria-hidden="true"><svg viewBox="0 0 40 40" width="40" height="40" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="monoLogoBg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#1E2B4D"/><stop offset="55%" stop-color="#0F1526"/><stop offset="100%" stop-color="#090C14"/></linearGradient><linearGradient id="monoLogoRim" x1="20" y1="0" x2="20" y2="40" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#9CB9FF" stop-opacity="0.55"/><stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.06"/></linearGradient><linearGradient id="monoCloudFill" x1="12" y1="11" x2="28" y2="29" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#C9D9FF"/></linearGradient></defs><rect x="0.75" y="0.75" width="38.5" height="38.5" rx="12.25" fill="url(#monoLogoBg)" stroke="url(#monoLogoRim)" stroke-width="1.5"/><path d="M13.5 26.5H27.2C29.85 26.5 32 24.38 32 21.76C32 19.35 30.18 17.36 27.83 17.07C27.08 13.59 23.98 11 20.25 11C16.12 11 12.74 14.2 12.51 18.24C10.02 18.67 8.15 20.82 8.15 23.42C8.15 25.13 9.52 26.5 11.23 26.5H13.5Z" fill="url(#monoCloudFill)"/><rect x="13.5" y="29.2" width="13" height="2.2" rx="1.1" fill="#7CA2FA" fill-opacity="0.9"/></svg></div>`;
  }
  return `<div class="logo-icon"><span class="material-icons-round">${fallbackIcon}</span></div>`;
}

const APP_CSS = "\r\n  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }\r\n\r\n  /* ══════════════════════════════════════════════════════════════\r\n     极简单色调氛围美学（95/5 单色克制 · 浅/深三主题全端通用版）\r\n     ══════════════════════════════════════════════════════════════ */\r\n  :root {\r\n    color-scheme: light dark;\r\n\r\n    /* ── 几何与弹簧动效常量 ── */\r\n    --radius-outer: 28px;\r\n    --radius-card: 22px;\r\n    --radius-inner: 14px;\r\n    --radius-pill: 9999px;\r\n\r\n    --ease-expo: cubic-bezier(0.16, 1, 0.3, 1);\r\n    --ease-spring: cubic-bezier(0.34, 1.38, 0.64, 1);\r\n    --ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);\r\n\r\n    --font-display: -apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Inter\", \"PingFang SC\", \"Microsoft YaHei\", \"Segoe UI\", sans-serif;\r\n    --font-body: -apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Inter\", \"PingFang SC\", \"Microsoft YaHei\", \"Segoe UI\", sans-serif;\r\n\r\n    /* ── 主题 1：浅色 · 晨雾蓝灰（默认） ── */\r\n    --bg-base: #F2F4F8;\r\n    --bg-atmosphere:\r\n      radial-gradient(120% 50% at 50% -8%, rgba(92, 138, 166, 0.86) 0%, rgba(132, 162, 188, 0.48) 38%, rgba(164, 180, 214, 0.18) 66%, transparent 100%),\r\n      linear-gradient(180deg, #6C94AC 0%, #9BB5C9 22%, #E9EEF6 58%, #F2F4F8 100%);\r\n\r\n    --text-sky-primary: #FFFFFF;\r\n    --text-sky-secondary: rgba(255, 255, 255, 0.82);\r\n\r\n    --card-rgb: 255, 255, 255;\r\n    --veil-rgb: 242, 244, 248;\r\n    --ui-card-alpha: 0.92;\r\n    --ui-card-blur: 0px;\r\n    --bg-veil-alpha: 0;\r\n\r\n    --surface-card: rgba(var(--card-rgb), var(--ui-card-alpha));\r\n    --surface-card-soft: rgba(var(--card-rgb), var(--ui-card-alpha));\r\n    --surface-modal: #FFFFFF;\r\n    --surface-acrylic: rgba(255, 255, 255, 0.76);\r\n    --surface-subtle: #F4F6FA;\r\n    --surface-hover: rgba(15, 23, 42, 0.045);\r\n    --surface-active: rgba(15, 23, 42, 0.08);\r\n    --surface-sky-btn: rgba(255, 255, 255, 0.20);\r\n    --surface-sky-btn-hover: rgba(255, 255, 255, 0.30);\r\n\r\n    --border-card: rgba(15, 23, 42, 0.07);\r\n    --border-light: rgba(255, 255, 255, 0.78);\r\n    --border-sky: rgba(255, 255, 255, 0.24);\r\n\r\n    --text-primary: #0F141E;\r\n    --text-secondary: #525B6B;\r\n    --text-muted: #848E9F;\r\n\r\n    /* 单一冷蓝点缀（仅用于进度、激活态微光、聚焦框） */\r\n    --accent-mono: #3B6CE6;\r\n    --accent-mono-light: #7CA2FA;\r\n    --accent-mono-soft: rgba(59, 108, 230, 0.10);\r\n\r\n    /* 全屏唯一高对比视觉锚点：纯炭黑胶囊 */\r\n    --cta-bg: #0B0D12;\r\n    --cta-bg-hover: #1D2230;\r\n    --cta-text: #FFFFFF;\r\n    --cta-text-muted: rgba(255, 255, 255, 0.58);\r\n    --cta-shadow: 0 10px 24px -8px rgba(11, 13, 18, 0.34);\r\n\r\n    --shadow-card: 0 8px 28px -10px rgba(24, 42, 74, 0.08), 0 1px 2px rgba(24, 42, 74, 0.04);\r\n    --shadow-card-hover: 0 14px 34px -10px rgba(24, 42, 74, 0.13);\r\n    --shadow-modal: 0 24px 64px -16px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.06);\r\n\r\n    /* 极克制低饱和状态色（仅用于表单报错/删除确认等极端必要场景） */\r\n    --danger-muted: #C2414B;\r\n    --danger-soft: rgba(194, 65, 75, 0.10);\r\n\r\n    /* 滚动条变量 */\r\n    --scrollbar-thumb: rgba(82, 91, 107, 0.34);\r\n    --scrollbar-track: transparent;\r\n\r\n    /* 兼容旧变量别名 */\r\n    --primary: var(--accent-mono);\r\n    --primary-light: var(--accent-mono-soft);\r\n    --primary-dark: var(--accent-mono);\r\n    --surface: var(--surface-card);\r\n    --background: var(--bg-base);\r\n    --on-surface: var(--text-primary);\r\n    --on-surface-variant: var(--text-secondary);\r\n    --outline: var(--border-card);\r\n    --error: var(--danger-muted);\r\n    --success: var(--accent-mono);\r\n    --warning: var(--text-secondary);\r\n    --shadow-1: var(--shadow-card);\r\n    --shadow-2: var(--shadow-card-hover);\r\n    --shadow-3: var(--shadow-modal);\r\n    --radius-s: 10px;\r\n    --radius-m: 14px;\r\n    --radius-l: 22px;\r\n    --radius-xl: 9999px;\r\n  }\r\n\r\n  :root:has(> head > meta[name=\"color-scheme\"][content=\"dark\"]) { color-scheme: dark; }\r\n  :root:has(> head > meta[name=\"color-scheme\"][content=\"light\"]) { color-scheme: light; }\r\n\r\n  /* ── 主题 2：浅色 · 暮光深钴 ── */\r\n  html[data-sky=\"twilight\"]:not([data-theme=\"dark\"]) {\r\n    --bg-base: #F3F5FA;\r\n    --bg-atmosphere:\r\n      radial-gradient(115% 46% at 50% -10%, #050814 0%, #101B42 32%, rgba(72, 106, 218, 0.68) 62%, transparent 100%),\r\n      linear-gradient(180deg, #060914 0%, #18275A 20%, #7F9BEE 50%, #EFF2FA 76%, #F3F5FA 100%);\r\n    --text-sky-primary: #F7F9FF;\r\n    --text-sky-secondary: #9BB0E3;\r\n    --surface-sky-btn: rgba(255, 255, 255, 0.14);\r\n    --surface-sky-btn-hover: rgba(255, 255, 255, 0.24);\r\n    --border-sky: rgba(255, 255, 255, 0.18);\r\n  }\r\n\r\n  /* ── 主题 3：深色 · 午夜靛蓝 ── */\r\n  .dark,\r\n  html[data-theme=\"dark\"] {\r\n    --bg-base: #070910;\r\n    --bg-atmosphere:\r\n      radial-gradient(112% 48% at 50% -12%, rgba(56, 97, 232, 0.40) 0%, rgba(28, 48, 118, 0.22) 42%, transparent 78%),\r\n      linear-gradient(180deg, #090E1F 0%, #0A0E1B 34%, #070910 100%);\r\n\r\n    --text-sky-primary: #F5F7FF;\r\n    --text-sky-secondary: #7F91BD;\r\n\r\n    --card-rgb: 17, 22, 37;\r\n    --veil-rgb: 7, 9, 16;\r\n\r\n    --surface-card: rgba(var(--card-rgb), var(--ui-card-alpha));\r\n    --surface-card-soft: rgba(var(--card-rgb), var(--ui-card-alpha));\r\n    --surface-modal: #111625;\r\n    --surface-acrylic: rgba(22, 29, 48, 0.78);\r\n    --surface-subtle: #171E31;\r\n    --surface-hover: rgba(243, 246, 252, 0.06);\r\n    --surface-active: rgba(243, 246, 252, 0.10);\r\n    --surface-sky-btn: rgba(255, 255, 255, 0.10);\r\n    --surface-sky-btn-hover: rgba(255, 255, 255, 0.18);\r\n\r\n    --border-card: rgba(255, 255, 255, 0.08);\r\n    --border-light: rgba(255, 255, 255, 0.14);\r\n    --border-sky: rgba(255, 255, 255, 0.12);\r\n\r\n    --text-primary: #F3F6FC;\r\n    --text-secondary: #98A4BF;\r\n    --text-muted: #697592;\r\n\r\n    --accent-mono: #6B97FF;\r\n    --accent-mono-light: #9CB9FF;\r\n    --accent-mono-soft: rgba(107, 151, 255, 0.16);\r\n\r\n    /* 极性反转：珍珠白实心胶囊 */\r\n    --cta-bg: #F4F6FB;\r\n    --cta-bg-hover: #FFFFFF;\r\n    --cta-text: #090C14;\r\n    --cta-text-muted: rgba(9, 12, 20, 0.56);\r\n    --cta-shadow: 0 10px 26px -8px rgba(244, 246, 251, 0.22);\r\n\r\n    --shadow-card: 0 8px 28px -8px rgba(0, 0, 0, 0.50), inset 0 1px 0 rgba(255, 255, 255, 0.07);\r\n    --shadow-card-hover: 0 16px 36px -8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);\r\n    --shadow-modal: 0 28px 72px -12px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.10);\r\n\r\n    --danger-muted: #E07A82;\r\n    --danger-soft: rgba(224, 122, 130, 0.14);\r\n\r\n    --scrollbar-thumb: rgba(152, 164, 191, 0.32);\r\n    --scrollbar-track: transparent;\r\n  }\r\n\r\n  /* ── 现代滚动条（含 WebKit 回退） ── */\r\n  * {\r\n    scrollbar-width: thin;\r\n    scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);\r\n  }\r\n  @supports not (scrollbar-color: auto) {\r\n    * { scrollbar-width: auto; }\r\n    *::-webkit-scrollbar { width: 8px; height: 8px; }\r\n    *::-webkit-scrollbar-track { background: var(--scrollbar-track); }\r\n    *::-webkit-scrollbar-thumb { background: var(--scrollbar-thumb); border-radius: 9999px; }\r\n  }\r\n\r\n  html, body { height: 100dvh; overflow: hidden; }\r\n  body {\r\n    font-family: var(--font-body);\r\n    background-color: var(--bg-base);\r\n    color: var(--text-primary);\r\n    height: 100dvh;\r\n    overflow: hidden;\r\n    display: flex;\r\n    flex-direction: column;\r\n    position: relative;\r\n    -webkit-font-smoothing: antialiased;\r\n    -moz-osx-font-smoothing: grayscale;\r\n  }\r\n\r\n  /* 顶部蓝色氛围渐变天空画布（固定底层，零滚动卡顿） */\r\n  body::before {\r\n    content: '';\r\n    position: fixed;\r\n    inset: 0;\r\n    z-index: 0;\r\n    pointer-events: none;\r\n    background: var(--bg-atmosphere);\r\n    transition: opacity .35s var(--ease-smooth);\r\n  }\r\n  body.has-custom-bg::before {\r\n    background:\r\n      linear-gradient(180deg, rgba(var(--veil-rgb), var(--bg-veil-alpha)) 0%, rgba(var(--veil-rgb), var(--bg-veil-alpha)) 100%),\r\n      var(--drive-bg-image) center / cover no-repeat;\r\n  }\r\n  html[data-theme=\"dark\"] body.has-custom-bg::before {\r\n    background:\r\n      linear-gradient(180deg, rgba(var(--veil-rgb), var(--bg-veil-alpha)) 0%, rgba(var(--veil-rgb), var(--bg-veil-alpha)) 100%),\r\n      var(--drive-bg-image) center / cover no-repeat;\r\n  }\r\n\r\n  .app-bar, .layout, body > main, .login-wrap, .foot-bar {\r\n    position: relative;\r\n    z-index: 1;\r\n  }\r\n\r\n  /* Material Icons Round */\r\n  .material-icons-round {\r\n    font-family: \"Material Icons Round\";\r\n    font-weight: normal;\r\n    font-style: normal;\r\n    font-size: 22px;\r\n    line-height: 1;\r\n    letter-spacing: normal;\r\n    text-transform: none;\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    white-space: nowrap;\r\n    word-wrap: normal;\r\n    direction: ltr;\r\n    flex-shrink: 0;\r\n    vertical-align: middle;\r\n    overflow: hidden;\r\n    -webkit-font-smoothing: antialiased;\r\n    text-rendering: optimizeLegibility;\r\n    -moz-osx-font-smoothing: grayscale;\r\n    font-feature-settings: \"liga\";\r\n  }\r\n\r\n  /* ── 顶部氛围页头（全宽流式铺展，直接悬浮于蓝色天空之上） ── */\r\n  .app-bar {\r\n    z-index: 100;\r\n    height: 68px;\r\n    width: 100%;\r\n    padding: 0 24px;\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 14px;\r\n    background: transparent;\r\n    border-bottom: none;\r\n    box-shadow: none;\r\n    flex-shrink: 0;\r\n  }\r\n  .app-bar-logo {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 12px;\r\n    text-decoration: none;\r\n    color: var(--text-sky-primary);\r\n    min-width: 0;\r\n  }\r\n  .logo-icon {\r\n    width: 40px;\r\n    height: 40px;\r\n    background: var(--surface-sky-btn);\r\n    backdrop-filter: blur(12px) saturate(140%);\r\n    -webkit-backdrop-filter: blur(12px) saturate(140%);\r\n    border: 1px solid var(--border-sky);\r\n    border-radius: 14px;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    color: var(--text-sky-primary);\r\n    font-size: 20px;\r\n    overflow: hidden;\r\n    flex-shrink: 0;\r\n    box-shadow: 0 4px 14px -4px rgba(15, 23, 42, 0.16);\r\n  }\r\n  .logo-icon .material-icons-round { font-size: inherit; }\r\n  .logo-icon-custom { background: rgba(255, 255, 255, 0.16); border-color: var(--border-sky); }\r\n  .logo-icon-custom img { width: 100%; height: 100%; display: block; object-fit: cover; }\r\n\r\n  .app-bar-title {\r\n    font-family: var(--font-display);\r\n    font-size: 21px;\r\n    font-weight: 600;\r\n    letter-spacing: -0.025em;\r\n    color: var(--text-sky-primary);\r\n    text-shadow: 0 1px 10px rgba(15, 23, 42, 0.14);\r\n    white-space: nowrap;\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n  }\r\n  .app-bar-spacer { flex: 1; min-width: 8px; }\r\n  .app-bar-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }\r\n\r\n  /* ── 圆形图标按钮（默认 & 天空轻亚克力变体） ── */\r\n  .icon-btn {\r\n    width: 38px;\r\n    height: 38px;\r\n    border: 1px solid transparent;\r\n    background: transparent;\r\n    cursor: pointer;\r\n    border-radius: var(--radius-pill);\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    color: var(--text-secondary);\r\n    transition: background .18s var(--ease-smooth), color .18s var(--ease-smooth), transform .22s var(--ease-spring), border-color .18s;\r\n    position: relative;\r\n    flex-shrink: 0;\r\n  }\r\n  .icon-btn:hover { background: var(--surface-hover); color: var(--text-primary); }\r\n  .icon-btn:active { transform: scale(0.92); background: var(--surface-active); }\r\n  .icon-btn .material-icons-round { font-size: 20px; }\r\n\r\n  /* 顶部天空上的圆形快捷按钮：轻量亚克力半透明 */\r\n  .app-bar-actions .icon-btn,\r\n  .login-theme-toggle {\r\n    background: var(--surface-sky-btn);\r\n    backdrop-filter: blur(12px) saturate(140%);\r\n    -webkit-backdrop-filter: blur(12px) saturate(140%);\r\n    border: 1px solid var(--border-sky);\r\n    color: var(--text-sky-primary);\r\n  }\r\n  .app-bar-actions .icon-btn:hover,\r\n  .login-theme-toggle:hover {\r\n    background: var(--surface-sky-btn-hover);\r\n    color: var(--text-sky-primary);\r\n    transform: translateY(-1px);\r\n  }\r\n  .app-bar-actions .icon-btn:active,\r\n  .login-theme-toggle:active {\r\n    transform: scale(0.94);\r\n  }\r\n\r\n  /* 主题切换 View Transitions 圆形涟漪 */\r\n  .theme-ripple {\r\n    position: fixed; left: 0; top: 0; z-index: 10000;\r\n    width: 1px; height: 1px; border-radius: 50%;\r\n    pointer-events: none; transform: translate(-50%, -50%) scale(0);\r\n    transition: transform .52s var(--ease-expo);\r\n    will-change: transform;\r\n  }\r\n  ::view-transition-old(root),\r\n  ::view-transition-new(root) {\r\n    animation: none;\r\n    mix-blend-mode: normal;\r\n  }\r\n\r\n  /* ── 主体布局（全宽流式自适应，侧边栏贴左、内容区随窗口缩放） ── */\r\n  .layout {\r\n    display: flex;\r\n    flex: 1;\r\n    min-height: 0;\r\n    min-width: 0;\r\n    width: 100%;\r\n    padding: 4px 24px 20px;\r\n    gap: 18px;\r\n  }\r\n\r\n  /* ── 独立侧边栏大圆角卡片 ── */\r\n  .sidebar {\r\n    width: 244px;\r\n    flex-shrink: 0;\r\n    min-width: 0;\r\n    background: var(--surface-card-soft);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-card);\r\n    box-shadow: var(--shadow-card);\r\n    padding: 14px 10px;\r\n    display: flex;\r\n    flex-direction: column;\r\n    overflow: hidden;\r\n    align-self: stretch;\r\n  }\r\n  .sidebar-section { padding: 4px 0; display: flex; flex-direction: column; gap: 4px; }\r\n  .sidebar-label {\r\n    font-family: var(--font-display);\r\n    font-size: 11px;\r\n    font-weight: 600;\r\n    color: var(--text-muted);\r\n    letter-spacing: 0.06em;\r\n    text-transform: uppercase;\r\n    padding: 8px 14px 4px;\r\n  }\r\n  .sidebar-item {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 11px;\r\n    padding: 0 14px;\r\n    height: 40px;\r\n    cursor: pointer;\r\n    border-radius: var(--radius-pill);\r\n    border: none;\r\n    background: transparent;\r\n    color: var(--text-secondary);\r\n    transition: background .18s var(--ease-smooth), color .18s var(--ease-smooth), transform .22s var(--ease-spring);\r\n    text-decoration: none;\r\n    font-size: 14px;\r\n    font-family: var(--font-body);\r\n    font-weight: 500;\r\n    width: 100%;\r\n    text-align: left;\r\n  }\r\n  .sidebar-item:hover { background: var(--surface-hover); color: var(--text-primary); }\r\n  .sidebar-item:active { transform: scale(0.97); }\r\n  /* 激活导航：清透厚白微光胶囊（深色模式为冷灰微光胶囊），柔和融入浅色磨砂主题 */\n  .sidebar-item.active {\n    background: rgba(255, 255, 255, 0.88);\n    color: #0F141E;\n    font-weight: 600;\n    border: 1px solid rgba(255, 255, 255, 0.92);\n    box-shadow: 0 4px 16px -4px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 1);\n  }\n  .sidebar-item.active:hover { background: rgba(255, 255, 255, 0.96); color: #0F141E; }\n  .sidebar-item.active .material-icons-round { color: #0F141E; }\n  html[data-theme=\"dark\"] .sidebar-item.active {\n    background: rgba(244, 246, 251, 0.16);\n    color: #FFFFFF;\n    border: 1px solid rgba(255, 255, 255, 0.22);\n    box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16);\n  }\n  html[data-theme=\"dark\"] .sidebar-item.active:hover { background: rgba(244, 246, 251, 0.22); color: #FFFFFF; }\n  html[data-theme=\"dark\"] .sidebar-item.active .material-icons-round { color: #FFFFFF; }\n  .sidebar-item .material-icons-round { font-size: 19px; color: var(--text-secondary); transition: color .18s; }\n  .sidebar-item:hover .material-icons-round { color: var(--text-primary); }\n  .sidebar-item.active:hover .material-icons-round { color: inherit; }\r\n  .sidebar-divider { height: 1px; background: var(--border-card); margin: 10px 10px; }\r\n\r\n  /* ── 主内容区 ── */\r\n  .main {\n    flex: 1;\n    min-width: 0;\n    min-height: 0;\n    overflow-x: hidden;\n    overflow-y: auto;\n    padding: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n  }\r\n\r\n  /* ── 面包屑导航（轻量独立圆角条） ── */\r\n  .breadcrumb {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 4px;\r\n    flex-wrap: wrap;\r\n    padding: 10px 16px;\r\n    background: var(--surface-card-soft);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 18px;\r\n    box-shadow: var(--shadow-card);\r\n    min-width: 0;\r\n  }\r\n  .breadcrumb-item {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    gap: 4px;\r\n    font-family: var(--font-display);\r\n    font-size: 14px;\r\n    min-width: 0;\r\n  }\r\n  .breadcrumb-link {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    gap: 6px;\r\n    color: var(--text-secondary);\r\n    text-decoration: none;\r\n    padding: 4px 10px;\r\n    border-radius: var(--radius-pill);\r\n    transition: background .16s, color .16s;\r\n    font-weight: 500;\r\n  }\r\n  .breadcrumb-link:hover { background: var(--surface-hover); color: var(--text-primary); }\r\n  .breadcrumb-current {\r\n    color: var(--text-primary);\r\n    font-weight: 600;\r\n    padding: 4px 10px;\r\n    letter-spacing: -0.015em;\r\n  }\r\n  .breadcrumb-sep { color: var(--text-muted); font-size: 18px; }\r\n\r\n  /* ── 顶部操作工具栏 ── */\r\n  .toolbar {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 10px;\r\n    flex-wrap: wrap;\r\n    min-width: 0;\r\n  }\r\n  .toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }\r\n\r\n  /* ── 主 CTA 按钮：纯炭黑 / 珍珠白高对比实心胶囊 ── */\r\n  .fab {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    gap: 8px;\r\n    background: var(--cta-bg);\r\n    color: var(--cta-text);\r\n    border: 1px solid transparent;\r\n    border-radius: var(--radius-pill);\r\n    padding: 0 22px;\r\n    height: 44px;\r\n    cursor: pointer;\r\n    font-family: var(--font-display);\r\n    font-size: 14px;\r\n    font-weight: 600;\r\n    letter-spacing: -0.01em;\r\n    box-shadow: var(--cta-shadow);\r\n    transition: background .18s var(--ease-smooth), transform .24s var(--ease-spring), box-shadow .2s;\r\n    white-space: nowrap;\r\n  }\r\n  .fab:hover { background: var(--cta-bg-hover); transform: translateY(-1px); }\r\n  .fab:active { transform: scale(0.96); }\r\n  .fab:disabled { opacity: .4; cursor: default; transform: none; pointer-events: none; }\r\n  .fab .material-icons-round { font-size: 18px; }\r\n  .fab.is-danger {\r\n    background: var(--danger-muted);\r\n    color: #FFFFFF;\r\n    box-shadow: 0 10px 24px -8px rgba(194, 65, 75, 0.32);\r\n  }\r\n  .fab.is-danger:hover { opacity: .92; }\r\n\r\n  /* ── 次级胶囊按钮 ── */\r\n  .btn-outlined {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    gap: 7px;\r\n    background: var(--surface-card);\r\n    color: var(--text-primary);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-pill);\r\n    padding: 0 18px;\r\n    height: 42px;\r\n    cursor: pointer;\r\n    font-family: var(--font-display);\r\n    font-size: 14px;\r\n    font-weight: 500;\r\n    box-shadow: var(--shadow-card);\r\n    transition: background .18s var(--ease-smooth), border-color .18s, transform .24s var(--ease-spring), box-shadow .18s;\r\n    white-space: nowrap;\r\n  }\r\n  .btn-outlined:hover {\r\n    background: var(--surface-subtle);\r\n    border-color: rgba(59, 108, 230, 0.28);\r\n    transform: translateY(-1px);\r\n  }\r\n  .btn-outlined:active { transform: scale(0.96); }\r\n  .btn-outlined:disabled { opacity: .4; cursor: default; transform: none; pointer-events: none; }\r\n  .btn-outlined .material-icons-round { font-size: 18px; color: var(--text-secondary); }\r\n\r\n  /* ── 视图切换分段胶囊 ── */\r\n  .view-toggle {\r\n    display: inline-flex;\r\n    padding: 3px;\r\n    gap: 2px;\r\n    background: var(--surface-card);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-pill);\r\n    box-shadow: var(--shadow-card);\r\n  }\r\n  .view-toggle-btn {\r\n    width: 38px;\r\n    height: 34px;\r\n    border: none;\r\n    border-radius: var(--radius-pill);\r\n    background: transparent;\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    cursor: pointer;\r\n    color: var(--text-secondary);\r\n    transition: background .18s var(--ease-smooth), color .18s, transform .22s var(--ease-spring);\r\n  }\r\n  .view-toggle-btn:hover { background: var(--surface-hover); color: var(--text-primary); }\r\n  .view-toggle-btn.active {\r\n    background: var(--cta-bg);\r\n    color: var(--cta-text);\r\n  }\r\n  .view-toggle-btn .material-icons-round { font-size: 19px; }\r\n\r\n  /* ── 横向操作栏（独立圆角卡片） ── */\r\n  .action-bar {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 4px;\r\n    background: var(--surface-card);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 18px;\r\n    padding: 6px 10px;\r\n    min-height: 48px;\r\n    flex-wrap: wrap;\r\n    box-shadow: var(--shadow-card);\r\n    min-width: 0;\r\n  }\r\n  .action-bar:empty { display: none; }\r\n  .action-bar.download-only { display: none; }\r\n  .action-bar.download-only.has-download { display: flex; }\r\n  .action-bar-count {\r\n    font-size: 13px;\r\n    font-weight: 600;\r\n    color: var(--text-secondary);\r\n    padding: 0 8px;\r\n    white-space: nowrap;\r\n    font-variant-numeric: tabular-nums;\r\n  }\r\n  .action-bar-divider {\r\n    width: 1px;\r\n    height: 22px;\r\n    background: var(--border-card);\r\n    margin: 0 4px;\r\n    flex-shrink: 0;\r\n  }\r\n  .action-btn {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    gap: 5px;\r\n    padding: 6px 12px;\r\n    border: none;\r\n    background: transparent;\r\n    border-radius: var(--radius-pill);\r\n    cursor: pointer;\r\n    font-family: var(--font-body);\r\n    font-size: 13px;\r\n    font-weight: 500;\r\n    color: var(--text-secondary);\r\n    transition: background .16s var(--ease-smooth), color .16s, transform .2s var(--ease-spring);\r\n    white-space: nowrap;\r\n  }\r\n  .action-btn:hover { background: var(--surface-hover); color: var(--text-primary); }\r\n  .action-btn:active { transform: scale(0.96); }\r\n  .action-btn .material-icons-round { font-size: 17px; }\r\n  .action-btn.danger:hover { color: var(--danger-muted); background: var(--danger-soft); }\r\n  .action-btn:disabled { opacity: .36; cursor: default; pointer-events: none; }\r\n\r\n  /* ── 下载进度条（柔光单色渐变） ── */\r\n  .download-progress {\r\n    display: none;\r\n    align-items: center;\r\n    gap: 10px;\r\n    margin-left: auto;\r\n    min-width: 240px;\r\n    max-width: 520px;\r\n    flex: 1 1 320px;\r\n    padding: 2px 6px;\r\n  }\r\n  .download-progress.open { display: flex; }\r\n  .download-progress .material-icons-round { font-size: 18px; color: var(--accent-mono); flex: 0 0 auto; }\r\n  .download-progress-main { display: flex; flex-direction: column; gap: 6px; min-width: 0; flex: 1; }\r\n  .download-progress-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; font-size: 12px; }\r\n  .download-progress-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-primary); font-weight: 600; }\r\n  .download-progress-stats { color: var(--text-secondary); white-space: nowrap; flex: 0 0 auto; font-variant-numeric: tabular-nums; }\r\n  .download-progress-bar { height: 8px; border-radius: var(--radius-pill); overflow: hidden; background: var(--surface-subtle); }\r\n  .download-progress-fill {\r\n    width: 0%;\r\n    height: 100%;\r\n    border-radius: inherit;\r\n    background: linear-gradient(90deg, var(--accent-mono), var(--accent-mono-light));\r\n    transition: width .15s linear;\r\n  }\r\n  .download-progress.done .download-progress-fill { background: var(--cta-bg); }\r\n  .download-progress.error .download-progress-fill { background: var(--danger-muted); }\r\n\r\n  /* ── 文件网格（独立 22px 哑光大圆角卡片 + 60ms 交错入场） ── */\r\n  .file-grid {\r\n    display: grid;\r\n    grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));\r\n    gap: 14px;\r\n    min-width: 0;\r\n  }\r\n  .file-card {\r\n    background: var(--surface-card);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-card);\r\n    padding: 18px;\r\n    cursor: pointer;\r\n    box-shadow: var(--shadow-card);\r\n    transition: transform .28s var(--ease-spring), box-shadow .24s var(--ease-smooth), border-color .2s, background .2s;\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 10px;\r\n    position: relative;\r\n    user-select: none;\r\n    min-width: 0;\r\n    animation: monoCardIn .42s var(--ease-expo) backwards;\r\n  }\r\n  .file-card:nth-child(1) { animation-delay: 0ms; }\r\n  .file-card:nth-child(2) { animation-delay: 45ms; }\r\n  .file-card:nth-child(3) { animation-delay: 90ms; }\r\n  .file-card:nth-child(4) { animation-delay: 135ms; }\r\n  .file-card:nth-child(5) { animation-delay: 180ms; }\r\n  .file-card:nth-child(6) { animation-delay: 225ms; }\r\n  .file-card:nth-child(7) { animation-delay: 270ms; }\r\n  .file-card:nth-child(8) { animation-delay: 315ms; }\r\n  .file-card:nth-child(n+9) { animation-delay: 340ms; }\r\n\r\n  @keyframes monoCardIn {\r\n    from { opacity: 0; transform: translateY(10px); }\r\n    to { opacity: 1; transform: translateY(0); }\r\n  }\r\n\r\n  .file-card:hover {\r\n    transform: translateY(-2px);\r\n    box-shadow: var(--shadow-card-hover);\r\n    border-color: rgba(59, 108, 230, 0.22);\r\n  }\r\n  .file-card:active { transform: scale(0.985); }\r\n  .file-card.selected {\r\n    border-color: var(--accent-mono);\r\n    background: var(--surface-card);\r\n    box-shadow: 0 0 0 2px var(--accent-mono-soft), var(--shadow-card-hover);\r\n  }\r\n  .file-card.cut, .file-list tr.cut { opacity: .48; }\r\n\r\n  .file-card-top {\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: space-between;\r\n    min-height: 24px;\r\n  }\r\n  .file-card-icon {\r\n    width: 48px;\r\n    height: 48px;\r\n    border-radius: var(--radius-inner);\r\n    background: var(--surface-subtle);\r\n    color: var(--text-secondary);\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    font-size: 26px;\r\n    flex-shrink: 0;\r\n  }\r\n  .file-card-icon.is-folder {\r\n    background: var(--accent-mono-soft);\r\n    color: var(--accent-mono);\r\n  }\r\n  .file-card-name {\r\n    font-size: 14px;\r\n    font-weight: 600;\r\n    letter-spacing: -0.01em;\r\n    color: var(--text-primary);\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n    display: -webkit-box;\r\n    -webkit-line-clamp: 2;\r\n    -webkit-box-orient: vertical;\r\n    line-height: 1.45;\r\n    word-break: break-word;\r\n  }\r\n  .file-card-meta {\r\n    font-size: 12px;\r\n    color: var(--text-muted);\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 2px;\r\n    margin-top: auto;\r\n    font-variant-numeric: tabular-nums;\r\n  }\r\n  .file-card-actions {\r\n    position: absolute;\r\n    top: 12px;\r\n    right: 12px;\r\n    display: flex;\r\n    gap: 2px;\r\n    opacity: 0;\r\n    transition: opacity .16s var(--ease-smooth);\r\n  }\r\n  .file-card:hover .file-card-actions,\r\n  .file-card.selected .file-card-actions { opacity: 1; }\r\n\r\n  /* 圆形选择框 */\r\n  .row-check {\r\n    width: 22px;\r\n    height: 22px;\r\n    border-radius: 50%;\r\n    border: 1.5px solid var(--text-muted);\r\n    background: transparent;\r\n    display: inline-flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    cursor: pointer;\r\n    flex: none;\r\n    padding: 0;\r\n    transition: background .16s, border-color .16s, transform .2s var(--ease-spring);\r\n  }\r\n  .row-check:hover { border-color: var(--text-primary); }\r\n  .row-check .material-icons-round { font-size: 14px; visibility: hidden; }\r\n  .row-check.on, .row-check.partial {\r\n    background: var(--cta-bg);\r\n    border-color: var(--cta-bg);\r\n    color: var(--cta-text);\r\n  }\r\n  .row-check.on .material-icons-round,\r\n  .row-check.partial .material-icons-round { visibility: visible; }\r\n\r\n  /* ── 文件列表视图（独立 22px 圆角卡片容器） ── */\r\n  #fileList {\r\n    background: var(--surface-card);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-card);\r\n    box-shadow: var(--shadow-card);\r\n    overflow-x: auto;\r\n    min-width: 0;\r\n  }\r\n  .file-list { width: 100%; border-collapse: collapse; }\r\n  .file-list th {\r\n    text-align: left;\r\n    padding: 13px 16px;\r\n    font-size: 12px;\r\n    font-weight: 600;\r\n    color: var(--text-muted);\r\n    border-bottom: 1px solid var(--border-card);\r\n    white-space: nowrap;\r\n    cursor: pointer;\r\n    user-select: none;\r\n  }\r\n  .file-list th:hover { color: var(--text-primary); }\r\n  .file-list th .th-inner { display: inline-flex; align-items: center; gap: 4px; }\r\n  .file-list td {\r\n    padding: 11px 16px;\r\n    border-bottom: 1px solid var(--border-card);\r\n    vertical-align: middle;\r\n  }\r\n  .file-list tbody tr:last-child td { border-bottom: none; }\r\n  .file-list tbody tr { transition: background .15s; cursor: pointer; }\r\n  .file-list tbody tr:hover td { background: var(--surface-hover); }\r\n  .file-list tbody tr.selected td { background: var(--accent-mono-soft); }\r\n  .file-row-checkcell { width: 46px; }\r\n  .file-row-icon { display: flex; align-items: center; gap: 12px; min-width: 0; }\r\n  .file-row-icon .folder-icon { color: var(--accent-mono); font-size: 22px; }\r\n  .file-row-name {\r\n    font-size: 14px;\r\n    font-weight: 500;\r\n    color: var(--text-primary);\r\n    cursor: pointer;\r\n    white-space: nowrap;\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n    max-width: 420px;\r\n  }\r\n  .file-row-name:hover { color: var(--accent-mono); }\r\n  .file-row-meta {\r\n    font-size: 13px;\r\n    color: var(--text-secondary);\r\n    white-space: nowrap;\r\n    font-variant-numeric: tabular-nums;\r\n  }\r\n  .file-row-actions { opacity: 0; display: flex; gap: 4px; justify-content: flex-end; transition: opacity .15s; }\r\n  .file-list tr:hover .file-row-actions { opacity: 1; }\r\n\r\n  /* ── 空状态卡片 ── */\r\n  .empty-state {\r\n    display: flex;\r\n    flex-direction: column;\r\n    align-items: center;\r\n    justify-content: center;\r\n    flex: 1;\r\n    min-height: 360px;\r\n    padding: 64px 24px;\r\n    gap: 12px;\r\n    background: var(--surface-card);\r\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-card);\r\n    box-shadow: var(--shadow-card);\r\n    color: var(--text-secondary);\r\n    text-align: center;\r\n  }\r\n  .empty-state > .material-icons-round { font-size: 64px; opacity: .38; color: var(--accent-mono); }\r\n  .empty-state h3 { font-family: var(--font-display); font-size: 19px; font-weight: 600; letter-spacing: -0.02em; color: var(--text-primary); }\r\n  .empty-state p { font-size: 14px; max-width: 320px; line-height: 1.55; }\r\n\r\n  /* ── 弹窗（局部轻量亚克力遮罩 + 24px 大圆角卡片） ── */\r\n  .modal-overlay {\r\n    position: fixed;\r\n    inset: 0;\r\n    z-index: 200;\r\n    background: rgba(7, 9, 16, 0.44);\r\n    backdrop-filter: blur(8px);\r\n    -webkit-backdrop-filter: blur(8px);\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    padding: 20px;\r\n    opacity: 0;\r\n    pointer-events: none;\r\n    transition: opacity .22s var(--ease-smooth);\r\n  }\r\n  .modal-overlay.open { opacity: 1; pointer-events: all; }\r\n  .modal {\r\n    background: var(--surface-modal);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 24px;\r\n    width: 100%;\r\n    max-width: 500px;\r\n    box-shadow: var(--shadow-modal);\r\n    transform: translateY(16px) scale(.97);\r\n    transition: transform .3s var(--ease-expo);\r\n    overflow: hidden;\r\n  }\r\n  .modal-overlay.open .modal { transform: translateY(0) scale(1); }\r\n  .modal-header {\r\n    padding: 22px 24px 14px;\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 12px;\r\n  }\r\n  .modal-header .material-icons-round { color: var(--accent-mono); }\r\n  .modal-title {\r\n    font-family: var(--font-display);\r\n    font-size: 18px;\r\n    font-weight: 600;\r\n    letter-spacing: -0.02em;\r\n    color: var(--text-primary);\r\n  }\r\n  .modal-body { padding: 4px 24px 18px; }\r\n  .modal-footer {\r\n    padding: 12px 24px 20px;\r\n    display: flex;\r\n    justify-content: flex-end;\r\n    align-items: center;\r\n    gap: 10px;\r\n    flex-wrap: wrap;\r\n  }\r\n\r\n  /* ── 分享弹窗 ── */\r\n  #shareModal .modal { max-width: 720px; max-height: calc(100dvh - 40px); display: flex; flex-direction: column; }\r\n  #shareModal .modal-body { overflow-y: auto; min-height: 0; }\r\n  #shareModal .modal-header, #shareModal .modal-footer { flex-shrink: 0; }\r\n  #shareModal .share-records { max-height: none; overflow: visible; }\r\n  #shareModal .share-record-meta { overflow-wrap: anywhere; }\r\n  .share-summary {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 12px;\r\n    padding: 12px 14px;\r\n    margin-bottom: 16px;\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-inner);\r\n    background: var(--surface-subtle);\r\n  }\r\n  .share-summary .material-icons-round { color: var(--accent-mono); }\r\n  .share-summary-main { min-width: 0; flex: 1; }\r\n  .share-summary-label { font-size: 12px; color: var(--text-muted); margin-bottom: 2px; }\r\n  .share-summary-path { font-size: 14px; font-weight: 500; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r\n  .share-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }\r\n  .share-form-grid .full { grid-column: 1 / -1; }\r\n  .share-hint { font-size: 12px; color: var(--text-muted); margin-top: 6px; line-height: 1.5; }\r\n  .share-result {\r\n    display: none;\r\n    margin-top: 16px;\r\n    padding: 14px;\r\n    border: 1px solid rgba(59, 108, 230, 0.25);\r\n    border-radius: var(--radius-inner);\r\n    background: var(--accent-mono-soft);\r\n  }\r\n  .share-result.open { display: block; }\r\n  .share-link-row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }\r\n  .share-link-row .text-field { flex: 1; min-width: 0; }\r\n  .share-records {\r\n    margin-top: 18px;\r\n    border-top: 1px solid var(--border-card);\r\n    padding-top: 14px;\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 10px;\r\n    max-height: 260px;\r\n    overflow-y: auto;\r\n  }\r\n  .share-record-row {\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-inner);\r\n    padding: 12px 14px;\r\n    background: var(--surface-subtle);\r\n  }\r\n  .share-record-row.editing { border-color: var(--accent-mono); background: var(--accent-mono-soft); }\r\n  .share-record-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }\r\n  .share-record-url {\r\n    flex: 1;\r\n    min-width: 0;\r\n    font-size: 13px;\r\n    font-weight: 500;\r\n    color: var(--accent-mono);\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n    white-space: nowrap;\r\n  }\r\n  .share-record-meta { font-size: 12px; color: var(--text-secondary); line-height: 1.55; font-variant-numeric: tabular-nums; }\r\n  .share-record-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }\r\n  .share-record-actions .btn-outlined { height: 32px; padding: 0 12px; font-size: 12px; box-shadow: none; }\r\n  .share-record-empty {\r\n    padding: 16px;\r\n    border: 1px dashed var(--border-card);\r\n    border-radius: var(--radius-inner);\r\n    color: var(--text-muted);\r\n    font-size: 13px;\r\n    text-align: center;\r\n  }\r\n\r\n  /* ── 上传区域 ── */\r\n  .upload-zone {\r\n    border: 1.5px dashed var(--border-card);\r\n    border-radius: 18px;\r\n    background: var(--surface-subtle);\r\n    padding: 36px 24px;\r\n    text-align: center;\r\n    cursor: pointer;\r\n    transition: border-color .18s, background .18s, transform .22s var(--ease-spring);\r\n    margin-bottom: 16px;\r\n  }\r\n  .upload-zone:hover, .upload-zone.drag-over {\r\n    border-color: var(--accent-mono);\r\n    background: var(--accent-mono-soft);\r\n  }\r\n  .upload-zone .material-icons-round { font-size: 44px; color: var(--accent-mono); margin-bottom: 10px; }\r\n  .upload-zone h4 { font-family: var(--font-display); font-size: 16px; font-weight: 600; color: var(--text-primary); margin-bottom: 4px; }\r\n  .upload-zone p { font-size: 13px; color: var(--text-secondary); }\r\n\r\n  /* ── 预览弹窗 ── */\r\n  .preview-overlay {\r\n    position: fixed;\r\n    inset: 0;\r\n    z-index: 220;\r\n    background: rgba(7, 9, 16, 0.58);\r\n    backdrop-filter: blur(10px);\r\n    -webkit-backdrop-filter: blur(10px);\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    padding: 16px;\r\n    opacity: 0;\r\n    pointer-events: none;\r\n    transition: opacity .22s var(--ease-smooth);\r\n  }\r\n  .preview-overlay.open { opacity: 1; pointer-events: all; }\r\n  .preview-modal {\r\n    background: var(--surface-modal);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 24px;\r\n    width: min(1100px, 96vw);\r\n    height: 88dvh;\r\n    max-height: 94dvh;\r\n    box-shadow: var(--shadow-modal);\r\n    display: flex;\r\n    flex-direction: column;\r\n    overflow: hidden;\r\n  }\r\n  .preview-header {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 12px;\r\n    padding: 14px 20px;\r\n    border-bottom: 1px solid var(--border-card);\r\n    flex-shrink: 0;\r\n  }\r\n  .preview-title {\r\n    font-family: var(--font-display);\r\n    font-size: 15px;\r\n    font-weight: 600;\r\n    letter-spacing: -0.015em;\r\n    flex: 1;\r\n    min-width: 0;\r\n    overflow: hidden;\r\n    text-overflow: ellipsis;\r\n    white-space: nowrap;\r\n  }\r\n  .preview-header-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }\r\n  .preview-body {\r\n    flex: 1;\r\n    min-height: 0;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    overflow: hidden;\r\n    background: var(--surface-subtle);\r\n  }\r\n  .preview-body img { max-width: 100%; max-height: 100%; object-fit: contain; padding: 12px; }\r\n  .preview-body video { max-width: 100%; max-height: 100%; width: 100%; padding: 12px; }\r\n  .preview-body audio { width: 80%; padding: 0 24px; }\r\n  .preview-body iframe, .preview-body embed { width: 100%; height: 100%; border: none; }\r\n  .preview-body .preview-text-wrap { width: 100%; height: 100%; overflow: auto; padding: 18px 24px; align-self: stretch; }\r\n  .preview-body .preview-text-wrap pre {\r\n    font-family: ui-monospace, SFMono-Regular, \"SF Mono\", Consolas, monospace;\r\n    font-size: 13px;\r\n    line-height: 1.65;\r\n    white-space: pre;\r\n    overflow: visible;\r\n    color: var(--text-primary);\r\n    margin: 0;\r\n  }\r\n  .preview-loading, .preview-unavailable {\r\n    display: flex;\r\n    flex-direction: column;\r\n    align-items: center;\r\n    gap: 12px;\r\n    color: var(--text-secondary);\r\n    padding: 24px;\r\n    text-align: center;\r\n  }\r\n  .preview-unavailable .material-icons-round { font-size: 56px; opacity: .38; }\r\n  .preview-unavailable h3 { font-family: var(--font-display); font-size: 18px; font-weight: 600; color: var(--text-primary); }\r\n  .preview-unavailable p { font-size: 14px; max-width: 360px; }\r\n\r\n  /* ── 代码编辑器（克制冷调高亮） ── */\r\n  .code-editor { width: 100%; height: 100%; display: flex; flex-direction: column; background: var(--surface-card); }\r\n  .code-toolbar { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--border-card); font-size: 12px; flex-wrap: wrap; }\r\n  .code-status { flex: 1; color: var(--text-secondary); }\r\n  .code-surface { position: relative; flex: 1; min-height: 0; overflow: hidden; }\r\n  .code-surface pre, .code-surface textarea {\r\n    position: absolute; inset: 0; width: 100%; height: 100%; border: 0; margin: 0; padding: 16px;\r\n    font: 13.5px/1.65 ui-monospace, SFMono-Regular, Consolas, monospace;\r\n    letter-spacing: normal; tab-size: 4; white-space: pre; overflow: auto; text-align: left; border-radius: 0;\r\n  }\r\n  .code-surface pre { pointer-events: none; color: var(--text-primary); background: transparent; }\r\n  .code-surface textarea { resize: none; background: transparent; color: transparent; caret-color: var(--text-primary); -webkit-text-fill-color: transparent; outline: none; }\r\n  .code-surface textarea::selection { background: var(--accent-mono-soft); }\r\n  .tok-comment { color: var(--text-muted); font-style: italic; }\r\n  .tok-string { color: #3D5A80; }\r\n  .tok-keyword { color: var(--accent-mono); font-weight: 600; }\r\n  .tok-number { color: #2B59C3; }\r\n  .tok-key { color: var(--text-primary); font-weight: 600; }\r\n  html[data-theme=\"dark\"] .tok-string { color: #9BB8E0; }\r\n  html[data-theme=\"dark\"] .tok-number { color: #9CB9FF; }\r\n\r\n  /* ── 上传进度条 ── */\r\n  .progress-list { display: flex; flex-direction: column; gap: 10px; max-height: 200px; overflow-y: auto; }\r\n  .progress-item { display: flex; flex-direction: column; gap: 6px; }\r\n  .progress-item-name { font-size: 13px; display: flex; justify-content: space-between; gap: 8px; }\r\n  .upload-item { flex-wrap: wrap; }\r\n  .upload-item-pct { min-width: 160px; width: auto; text-align: right; font-variant-numeric: tabular-nums; color: var(--text-secondary); }\r\n  .progress-bar { height: 8px; background: var(--surface-subtle); border-radius: var(--radius-pill); overflow: hidden; }\r\n  .progress-fill {\r\n    height: 100%;\r\n    background: linear-gradient(90deg, var(--accent-mono), var(--accent-mono-light));\r\n    border-radius: var(--radius-pill);\r\n    transition: width .25s var(--ease-smooth);\r\n  }\r\n  .progress-fill.done { background: var(--cta-bg); }\r\n  .progress-fill.error { background: var(--danger-muted); }\r\n\r\n  /* ── 输入框（14px 圆角 + 微凹底色） ── */\r\n  .text-field {\r\n    width: 100%;\r\n    min-height: 44px;\r\n    padding: 10px 14px;\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-inner);\r\n    font-family: var(--font-body);\r\n    font-size: 14px;\r\n    color: var(--text-primary);\r\n    background: var(--surface-subtle);\r\n    outline: none;\r\n    transition: border-color .18s, box-shadow .18s, background .18s;\r\n  }\r\n  .text-field:focus {\r\n    background: var(--surface-card);\r\n    border-color: var(--accent-mono);\r\n    box-shadow: 0 0 0 3px var(--accent-mono-soft);\r\n  }\r\n  .field-label {\r\n    display: block;\r\n    font-size: 12px;\r\n    font-weight: 600;\r\n    color: var(--text-secondary);\r\n    margin-bottom: 6px;\r\n    text-align: left;\r\n  }\r\n\r\n  /* ── 悬浮通知胶囊 Snackbar ── */\r\n  .snackbar {\r\n    position: fixed;\r\n    bottom: 24px;\r\n    left: 50%;\r\n    transform: translateX(-50%) translateY(96px);\r\n    background: var(--cta-bg);\r\n    color: var(--cta-text);\r\n    border-radius: var(--radius-pill);\r\n    padding: 12px 22px;\r\n    font-size: 14px;\r\n    font-weight: 500;\r\n    z-index: 320;\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 14px;\r\n    box-shadow: var(--cta-shadow);\r\n    transition: transform .32s var(--ease-spring);\r\n    white-space: nowrap;\r\n    max-width: calc(100vw - 32px);\r\n  }\r\n  .snackbar.show { transform: translateX(-50%) translateY(0); }\r\n  .snackbar-action {\r\n    color: var(--accent-mono-light);\r\n    font-weight: 600;\r\n    cursor: pointer;\r\n    background: none;\r\n    border: none;\r\n    font-size: 14px;\r\n  }\r\n\r\n  /* ── 登录页 / 分享密码页（独立 28px Hero Card 落于氛围天空上） ── */\r\n  .login-wrap {\r\n    flex: 1;\r\n    min-height: 0;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    background: transparent;\r\n    position: relative;\r\n    overflow: hidden;\r\n    padding: 24px;\r\n  }\r\n  .login-bg-image {\r\n    position: absolute;\r\n    inset: 0;\r\n    z-index: 0;\r\n    width: 100%;\r\n    height: 100%;\r\n    object-fit: cover;\r\n  }\r\n  .login-theme-toggle {\r\n    position: fixed;\r\n    top: 20px;\r\n    right: 20px;\r\n    z-index: 10;\r\n  }\r\n  .login-card {\r\n    background: var(--surface-card);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-outer);\r\n    padding: 40px 34px 34px;\r\n    width: 408px;\r\n    max-width: 100%;\r\n    box-shadow: var(--shadow-modal);\r\n    text-align: center;\r\n    position: relative;\r\n    z-index: 1;\r\n    animation: monoCardIn .48s var(--ease-expo) backwards;\r\n  }\r\n  .login-logo { margin-bottom: 28px; }\r\n  .login-logo .logo-icon {\r\n    width: 60px;\r\n    height: 60px;\r\n    margin: 0 auto 16px;\r\n    border-radius: 18px;\r\n    font-size: 28px;\r\n    background: var(--accent-mono-soft);\r\n    color: var(--accent-mono);\r\n    border: 1px solid rgba(59, 108, 230, 0.16);\r\n    box-shadow: none;\r\n  }\r\n  .login-logo .logo-icon-custom { background: transparent; border-color: var(--border-card); }\r\n  .login-title {\r\n    font-family: var(--font-display);\r\n    font-size: 26px;\r\n    font-weight: 700;\r\n    letter-spacing: -0.025em;\r\n    color: var(--text-primary);\r\n    margin-bottom: 6px;\r\n  }\r\n  .login-sub { color: var(--text-secondary); font-size: 14px; }\r\n  .login-btn {\r\n    width: 100%;\r\n    height: 46px;\r\n    background: var(--cta-bg);\r\n    color: var(--cta-text);\r\n    border: none;\r\n    border-radius: var(--radius-pill);\r\n    cursor: pointer;\r\n    font-family: var(--font-display);\r\n    font-size: 15px;\r\n    font-weight: 600;\r\n    margin-top: 14px;\r\n    box-shadow: var(--cta-shadow);\r\n    transition: background .18s var(--ease-smooth), transform .24s var(--ease-spring);\r\n  }\r\n  .login-btn:hover { background: var(--cta-bg-hover); transform: translateY(-1px); }\r\n  .login-btn:active { transform: scale(0.97); }\r\n  .login-error { color: var(--danger-muted); font-size: 13px; margin-top: 8px; min-height: 20px; }\r\n\r\n  /* ── 右键上下文浮层（局部轻量亚克力） ── */\r\n  .context-menu {\r\n    position: fixed;\r\n    z-index: 250;\r\n    background: var(--surface-acrylic);\r\n    backdrop-filter: blur(14px) saturate(140%);\r\n    -webkit-backdrop-filter: blur(14px) saturate(140%);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 18px;\r\n    box-shadow: var(--shadow-modal);\r\n    padding: 6px;\r\n    min-width: 186px;\r\n    display: none;\r\n  }\r\n  .context-menu.open { display: block; animation: monoCardIn .18s var(--ease-expo); }\r\n  .context-menu-item {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 10px;\r\n    padding: 9px 12px;\r\n    border-radius: 12px;\r\n    cursor: pointer;\r\n    font-size: 13.5px;\r\n    font-weight: 500;\r\n    color: var(--text-primary);\r\n    transition: background .14s;\r\n  }\r\n  .context-menu-item:hover { background: var(--surface-hover); }\r\n  .context-menu-item.danger { color: var(--danger-muted); }\r\n  .context-menu-item .material-icons-round { font-size: 18px; color: var(--text-secondary); }\r\n  .context-menu-item.danger .material-icons-round { color: var(--danger-muted); }\r\n  .context-menu-divider { height: 1px; background: var(--border-card); margin: 4px 8px; }\r\n\r\n  /* ── 存储空间信息卡（侧边栏底部微凹子模块） ── */\r\n  .storage-info {\n    padding: 14px;\n    margin-top: auto;\n    border: 1px solid var(--border-card);\n    border-radius: 16px;\n    background: rgba(var(--card-rgb), calc(var(--ui-card-alpha) * 0.72));\n    text-align: left;\n    width: 100%;\n    cursor: pointer;\n    transition: background .18s, border-color .18s;\n  }\r\n  .storage-info:hover { border-color: rgba(59, 108, 230, 0.24); }\r\n  .storage-bar {\r\n    height: 8px;\r\n    background: var(--border-card);\r\n    border-radius: var(--radius-pill);\r\n    overflow: hidden;\r\n    margin: 8px 0;\r\n  }\r\n  .storage-fill {\r\n    height: 100%;\r\n    background: linear-gradient(90deg, var(--accent-mono), var(--accent-mono-light));\r\n    border-radius: var(--radius-pill);\r\n    transition: width .4s var(--ease-expo);\r\n  }\r\n  .storage-text { font-size: 12px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }\r\n  .storage-details { display: none; margin-top: 12px; gap: 10px; flex-direction: column; }\r\n  .storage-info.expanded .storage-details { display: flex; }\r\n  .storage-node-name { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 500; color: var(--text-primary); font-variant-numeric: tabular-nums; }\r\n  .storage-node-meta { font-size: 11px; color: var(--text-muted); margin-top: 2px; font-variant-numeric: tabular-nums; }\r\n\r\n  /* ── 底部居中悬浮选择胶囊（高对比纯黑 / 珍珠白极性反转） ── */\r\n  .selection-bar {\r\n    position: fixed;\r\n    left: 50%;\r\n    bottom: 22px;\r\n    z-index: 160;\r\n    transform: translateX(-50%) translateY(120px);\r\n    width: max-content;\r\n    max-width: calc(100vw - 24px);\r\n    min-height: 52px;\r\n    padding: 6px 12px;\r\n    gap: 4px;\r\n    display: flex;\r\n    align-items: center;\r\n    background: var(--cta-bg);\r\n    color: var(--cta-text);\r\n    border: 1px solid rgba(255, 255, 255, 0.14);\r\n    border-radius: var(--radius-pill);\r\n    box-shadow: var(--cta-shadow);\r\n    overflow-x: auto;\r\n    visibility: hidden;\r\n    transition: transform .32s var(--ease-spring), visibility .32s;\r\n  }\r\n  .selection-bar.open { transform: translateX(-50%) translateY(0); visibility: visible; }\r\n  .selection-bar-count {\r\n    flex: none;\r\n    padding: 0 10px;\r\n    font-family: var(--font-display);\r\n    font-size: 13.5px;\r\n    font-weight: 600;\r\n    white-space: nowrap;\r\n    font-variant-numeric: tabular-nums;\r\n  }\r\n  .selection-bar .icon-btn { color: var(--cta-text); width: 36px; height: 36px; }\r\n  .selection-bar .icon-btn:hover { background: rgba(128, 140, 168, 0.22); color: var(--cta-text); }\r\n\r\n  /* ── 存储节点 & R2 文件浏览器 ── */\r\n  .node-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }\r\n  .node-row {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 12px;\r\n    padding: 12px 14px;\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-inner);\r\n    background: var(--surface-subtle);\r\n  }\r\n  .node-row-main { flex: 1; min-width: 0; }\r\n  .node-row-title { font-size: 14px; font-weight: 600; color: var(--text-primary); }\r\n  .node-row-sub { font-size: 12px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }\r\n  .node-row-bar { height: 6px; background: var(--border-card); border-radius: var(--radius-pill); overflow: hidden; margin-top: 8px; }\r\n  .node-row-fill { height: 100%; background: linear-gradient(90deg, var(--accent-mono), var(--accent-mono-light)); border-radius: var(--radius-pill); }\r\n  .node-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }\r\n  .node-form-grid .full { grid-column: 1 / -1; }\r\n\r\n  .r2file-view { display: none; flex-direction: column; gap: 0; }\r\n  .r2file-view.open { display: flex; }\r\n  .r2file-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }\r\n  .r2file-toolbar .node-row-title { flex: 1; }\r\n  .r2file-list { display: flex; flex-direction: column; gap: 4px; max-height: 360px; overflow-y: auto; margin-bottom: 12px; }\r\n  .r2file-row {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 10px;\r\n    padding: 8px 12px;\r\n    border-radius: 10px;\r\n    font-size: 12.5px;\r\n    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;\r\n    color: var(--text-primary);\r\n  }\r\n  .r2file-row:hover { background: var(--surface-hover); }\r\n  .r2file-key { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r\n  .r2file-size { font-size: 12px; color: var(--text-secondary); white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }\r\n  .r2file-stats { font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; font-variant-numeric: tabular-nums; }\r\n  .r2file-load-more { text-align: center; margin-top: 4px; }\r\n  .r2file-load-more button {\r\n    padding: 7px 20px;\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-pill);\r\n    background: var(--surface-subtle);\r\n    cursor: pointer;\r\n    font-size: 13px;\r\n    font-weight: 500;\r\n    color: var(--text-primary);\r\n    transition: background .16s;\r\n  }\r\n  .r2file-load-more button:hover { background: var(--surface-hover); }\r\n  .r2file-load-more button:disabled { opacity: .38; cursor: default; }\r\n\r\n  /* ── 孤儿文件清扫 ── */\r\n  .orphan-list { display: flex; flex-direction: column; gap: 4px; max-height: 340px; overflow-y: auto; margin-bottom: 12px; }\r\n  .orphan-row {\r\n    display: flex;\r\n    align-items: center;\r\n    gap: 10px;\r\n    padding: 9px 12px;\r\n    border-radius: 12px;\r\n    cursor: pointer;\r\n    transition: background .14s, border-color .14s;\r\n    border: 1px solid transparent;\r\n  }\r\n  .orphan-row:hover { background: var(--surface-hover); }\r\n  .orphan-row:has(input:checked) { background: var(--accent-mono-soft); border-color: rgba(59, 108, 230, 0.35); }\r\n  .orphan-check { width: 17px; height: 17px; flex-shrink: 0; cursor: pointer; accent-color: var(--accent-mono); }\r\n  .orphan-key { flex: 1; min-width: 0; font-size: 12.5px; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\r\n  .orphan-size { font-size: 12px; color: var(--text-secondary); white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }\r\n  .orphan-select-all { display: flex; align-items: center; gap: 8px; padding: 4px 12px; margin-bottom: 4px; font-size: 13px; color: var(--text-secondary); cursor: pointer; }\r\n  .orphan-stats { font-size: 12px; color: var(--text-secondary); padding: 0 12px; margin-bottom: 8px; font-variant-numeric: tabular-nums; }\r\n\r\n  /* ── 界面设置弹窗 ── */\r\n  #settingsModal .modal { max-width: 600px; max-height: 90dvh; overflow-y: auto; }\r\n  .bg-preview {\r\n    width: 100%;\r\n    aspect-ratio: 16 / 9;\r\n    background: var(--surface-subtle) center / cover no-repeat;\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 16px;\r\n    margin-bottom: 14px;\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    color: var(--text-muted);\r\n    font-size: 13px;\r\n  }\r\n  .settings-actions { display: flex; gap: 10px; flex-wrap: wrap; }\r\n  .settings-sliders {\r\n    margin-top: 18px;\r\n    padding-top: 16px;\r\n    border-top: 1px solid var(--border-card);\r\n    display: flex;\r\n    flex-direction: column;\r\n    gap: 14px;\r\n  }\r\n  .slider-row { display: flex; flex-direction: column; gap: 8px; }\r\n  .slider-row-head {\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: space-between;\r\n    gap: 12px;\r\n  }\r\n  .slider-row-head .field-label { margin-bottom: 0; }\r\n  .slider-val {\r\n    font-size: 12px;\r\n    font-weight: 600;\r\n    color: var(--text-primary);\r\n    background: var(--surface-subtle);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: var(--radius-pill);\r\n    padding: 2px 10px;\r\n    font-variant-numeric: tabular-nums;\r\n  }\r\n  .mono-range {\r\n    width: 100%;\r\n    height: 6px;\r\n    accent-color: var(--accent-mono);\r\n    cursor: pointer;\r\n  }\r\n\r\n  @keyframes spin { to { transform: rotate(360deg); } }\r\n\r\n  /* ── 极简页脚 ── */\r\n  .foot-bar {\r\n    background: transparent;\r\n    border-top: none;\r\n    padding: 8px 20px 14px;\r\n    font-size: 12px;\r\n    color: var(--text-muted);\r\n    display: flex;\r\n    align-items: center;\r\n    justify-content: center;\r\n    gap: 10px;\r\n    flex-wrap: wrap;\r\n    text-align: center;\r\n    line-height: 1.5;\r\n    flex-shrink: 0;\r\n  }\r\n  .foot-bar a { color: var(--text-secondary); text-decoration: none; font-weight: 500; transition: color .15s; }\r\n  .foot-bar a:hover { color: var(--accent-mono); }\r\n  .foot-bar-sep { opacity: .4; user-select: none; }\r\n\r\n  /* ── 版本检查提示 ── */\r\n  .version-info {\r\n    display: inline-flex;\r\n    align-items: center;\r\n    gap: 6px;\r\n    cursor: pointer;\r\n    position: relative;\r\n    color: inherit;\r\n    padding-top: 6px;\r\n    margin-top: -6px;\r\n  }\r\n  .version-info:hover { color: var(--text-primary); }\r\n  .version-badge {\r\n    display: none;\r\n    font-size: 10px;\r\n    font-weight: 700;\r\n    background: var(--accent-mono);\r\n    color: #fff;\r\n    border-radius: var(--radius-pill);\r\n    padding: 1px 7px;\r\n    line-height: 1.6;\r\n    white-space: nowrap;\r\n  }\r\n  .version-badge.show { display: inline; }\r\n  .version-info::before { content: ''; position: absolute; bottom: 100%; left: 0; right: 0; height: 22px; background: transparent; }\r\n  .version-tooltip {\r\n    opacity: 0;\r\n    visibility: hidden;\r\n    pointer-events: none;\r\n    position: absolute;\r\n    bottom: calc(100% + 6px);\r\n    left: 50%;\r\n    transform: translateX(-50%) translateY(6px);\r\n    background: var(--surface-card);\r\n    border: 1px solid var(--border-card);\r\n    border-radius: 16px;\r\n    box-shadow: var(--shadow-modal);\r\n    padding: 14px 16px;\r\n    min-width: 260px;\r\n    z-index: 500;\r\n    text-align: left;\r\n    cursor: default;\r\n    transition: opacity .2s ease, visibility .2s ease, transform .22s var(--ease-expo);\r\n    transition-delay: .25s;\r\n  }\r\n  .version-info:hover .version-tooltip {\r\n    opacity: 1;\r\n    visibility: visible;\r\n    pointer-events: auto;\r\n    transform: translateX(-50%) translateY(0);\r\n    transition-delay: 0s;\r\n  }\r\n  .version-tooltip-title { font-size: 13.5px; font-weight: 600; color: var(--text-primary); margin-bottom: 6px; }\r\n  .version-tooltip-body { font-size: 12px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 10px; }\r\n  .version-tooltip-link { font-size: 12px; color: var(--accent-mono); text-decoration: none; font-weight: 600; }\r\n  .version-tooltip-link:hover { text-decoration: underline; }\r\n\r\n  /* ── 全端响应式（防撑破、零横向溢出） ── */\r\n  @media (max-width: 768px) {\r\n    .file-card, #fileList, .filter-pill, .sort-control, .breadcrumb, .action-bar, .search-input-wrap .text-field { backdrop-filter: none; -webkit-backdrop-filter: none; }\r\n    .file-card { contain: layout style paint; }\r\n    .app-bar { height: 60px; padding: 0 14px; gap: 10px; }\r\n    .app-bar-title { max-width: 44vw; font-size: 17px; }\r\n    .app-bar-actions { gap: 5px; }\r\n    .app-bar-actions .icon-btn { width: 34px; height: 34px; }\r\n    .layout { padding: 4px 12px 12px; gap: 0; }\r\n    .sidebar { display: none; }\r\n    .main { padding: 0 0 84px; gap: 12px; }\r\n    .file-grid { grid-template-columns: repeat(auto-fill, minmax(146px, 1fr)); gap: 10px; }\r\n    .file-card { padding: 14px; border-radius: 18px; }\r\n    .file-card-actions { opacity: 1; }\r\n    .action-bar { flex-wrap: nowrap; overflow-x: auto; padding: 6px 8px; }\r\n    .action-btn { flex-shrink: 0; padding: 6px 9px; }\r\n    .action-btn span:not(.material-icons-round) { display: none; }\r\n    .download-progress { min-width: 100%; margin-left: 0; }\r\n    .preview-overlay { padding: 6px; }\r\n    .preview-modal { width: 100%; height: 94dvh; border-radius: 20px; }\r\n    .preview-header { padding: 12px 14px; }\r\n    .selection-bar { bottom: 14px; padding: 5px 8px; }\r\n    .selection-bar-count { font-size: 12px; padding: 0 6px; }\r\n    .selection-bar .icon-btn { width: 34px; height: 34px; }\r\n    .login-theme-toggle { top: 14px; right: 14px; }\r\n    .login-card { padding: 32px 24px; border-radius: 24px; }\r\n    .upload-item-pct { width: 100%; text-align: left; }\r\n    .foot-bar { padding: 6px 14px 10px; gap: 6px; }\r\n    .foot-bar-sep { display: none; }\r\n  }\r\n  @media (max-width: 640px) {\r\n    .share-form-grid { grid-template-columns: 1fr; }\r\n    .share-link-row { flex-direction: column; align-items: stretch; }\r\n  }\r\n  @media (max-width: 560px) {\r\n    .node-form-grid { grid-template-columns: 1fr; }\r\n  }\r\n\r\n  /* ── 完整遵守 prefers-reduced-motion ── */\r\n  @media (prefers-reduced-motion: reduce) {\r\n    *, *::before, *::after {\r\n      animation-duration: 0.01ms !important;\r\n      animation-iteration-count: 1 !important;\r\n      transition-duration: 0.01ms !important;\r\n    }\r\n  }\r\n\n  /* ── 内联 SVG 图标（零 CDN 依赖） ── */\n  .material-icons-round .mono-svg {\n    width: 1em;\n    height: 1em;\n    display: block;\n    flex-shrink: 0;\n  }\n\n  /* ── 自定义壁纸顶部渐隐可读性护盾（只覆盖页头区域，不改下方原图色彩） ── */\n  body.has-custom-bg .app-bar::before {\n    content: '';\n    position: fixed;\n    top: 0;\n    left: 0;\n    right: 0;\n    height: 92px;\n    background: linear-gradient(180deg, rgba(7, 9, 16, 0.34) 0%, rgba(7, 9, 16, 0) 100%);\n    pointer-events: none;\n    z-index: -1;\n  }\n\n  /* ── 搜索与类型筛选栏 ── */\n  .search-filter-bar {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    flex-wrap: wrap;\n    min-width: 0;\n  }\n  .search-input-wrap {\n    position: relative;\n    flex: 1 1 240px;\n    min-width: 0;\n    max-width: 420px;\n    display: flex;\n    align-items: center;\n  }\n  .search-input-wrap .search-icon {\n    position: absolute;\n    left: 14px;\n    color: var(--text-muted);\n    pointer-events: none;\n    font-size: 18px;\n  }\n  .search-input-wrap .text-field {\n    padding-left: 40px;\n    padding-right: 36px;\n    border-radius: var(--radius-pill);\n    background: var(--surface-card);\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    box-shadow: var(--shadow-card);\n    min-height: 40px;\n    height: 40px;\n  }\n  .search-clear-btn {\n    position: absolute;\n    right: 6px;\n    width: 28px;\n    height: 28px;\n    display: none;\n  }\n  .search-clear-btn.show { display: inline-flex; }\n  .filter-pills {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex-wrap: wrap;\n    min-width: 0;\n  }\n  .filter-pill {\n    height: 34px;\n    padding: 0 13px;\n    border-radius: var(--radius-pill);\n    border: 1px solid var(--border-card);\n    background: var(--surface-card);\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    color: var(--text-secondary);\n    font-size: 12.5px;\n    font-weight: 500;\n    cursor: pointer;\n    transition: background .16s, color .16s, border-color .16s, transform .2s var(--ease-spring);\n    white-space: nowrap;\n  }\n  .filter-pill:hover { color: var(--text-primary); border-color: rgba(59, 108, 230, 0.25); }\n  .filter-pill:active { transform: scale(0.96); }\n  .filter-pill.active {\n    background: var(--cta-bg);\n    color: var(--cta-text);\n    border-color: var(--cta-bg);\n    font-weight: 600;\n  }\n\n  /* ── 统一排序控件 ── */\n  .sort-control {\n    display: inline-flex;\n    align-items: center;\n    gap: 2px;\n    padding: 3px;\n    background: var(--surface-card);\n    backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    -webkit-backdrop-filter: blur(var(--ui-card-blur)) saturate(135%);\n    border: 1px solid var(--border-card);\n    border-radius: var(--radius-pill);\n    box-shadow: var(--shadow-card);\n  }\n  .sort-select {\n    height: 34px;\n    border: none;\n    background: transparent;\n    color: var(--text-primary);\n    font-size: 13px;\n    font-weight: 500;\n    padding: 0 8px 0 12px;\n    outline: none;\n    cursor: pointer;\n    font-family: var(--font-body);\n  }\n  .sort-dir-btn { width: 32px; height: 32px; }\n\n  /* ── 网格图片缩略图 ── */\n  .file-card-thumb {\n    width: 100%;\n    height: 112px;\n    border-radius: var(--radius-inner);\n    overflow: hidden;\n    background: var(--surface-subtle);\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    position: relative;\n    contain: layout paint;\n  }\n  .file-card-thumb img {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n    transition: transform .35s var(--ease-expo);\n  }\n  .file-card:hover .file-card-thumb img { transform: scale(1.04); }\n\n  /* ── 预览弹窗左右切换按钮 ── */\n  .preview-body { position: relative; }\n  .preview-nav-btn {\n    position: absolute;\n    top: 50%;\n    transform: translateY(-50%);\n    z-index: 5;\n    width: 44px;\n    height: 44px;\n    border-radius: var(--radius-pill);\n    border: 1px solid var(--border-card);\n    background: var(--surface-acrylic);\n    backdrop-filter: blur(12px) saturate(140%);\n    -webkit-backdrop-filter: blur(12px) saturate(140%);\n    color: var(--text-primary);\n    display: none;\n    align-items: center;\n    justify-content: center;\n    cursor: pointer;\n    box-shadow: var(--shadow-card);\n    transition: transform .22s var(--ease-spring), background .18s;\n  }\n  .preview-nav-btn.show { display: inline-flex; }\n  .preview-nav-btn:hover { background: var(--cta-bg); color: var(--cta-text); transform: translateY(-50%) scale(1.06); }\n  .preview-nav-btn.prev { left: 16px; }\n  .preview-nav-btn.next { right: 16px; }\n\n  /* ── 全局拖放上传蒙层 ── */\n  .global-drop-overlay {\n    position: fixed;\n    inset: 14px;\n    z-index: 400;\n    border-radius: var(--radius-outer);\n    border: 2px dashed var(--accent-mono);\n    background: var(--surface-acrylic);\n    backdrop-filter: blur(14px) saturate(140%);\n    -webkit-backdrop-filter: blur(14px) saturate(140%);\n    display: none;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 12px;\n    color: var(--text-primary);\n    pointer-events: none;\n  }\n  .global-drop-overlay.open { display: flex; }\n  .global-drop-overlay .material-icons-round { font-size: 56px; color: var(--accent-mono); }\n\n  /* ── 二维码弹窗 ── */\n  .qr-box {\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 14px;\n    padding: 8px 0;\n  }\n  .qr-canvas-wrap {\n    padding: 14px;\n    background: #FFFFFF;\n    border-radius: 18px;\n    border: 1px solid var(--border-card);\n    box-shadow: var(--shadow-card);\n  }\n  .qr-url-text {\n    width: 100%;\n    font-size: 12px;\n    color: var(--text-secondary);\n    word-break: break-all;\n    text-align: center;\n    padding: 8px 12px;\n    border-radius: 12px;\n    background: var(--surface-subtle);\n  }\n\n  /* ── 移动端底部悬浮胶囊导航 Dock ── */\n  .mobile-dock {\n    display: none;\n  }\n  @media (max-width: 768px) {\n    .mobile-dock {\n      position: fixed;\n      left: 50%;\n      bottom: max(12px, env(safe-area-inset-bottom));\n      transform: translateX(-50%);\n      z-index: 140;\n      display: flex;\n      align-items: center;\n      gap: 4px;\n      padding: 6px 8px;\n      background: var(--surface-acrylic);\n      backdrop-filter: blur(14px) saturate(140%);\n      -webkit-backdrop-filter: blur(14px) saturate(140%);\n      border: 1px solid var(--border-card);\n      border-radius: var(--radius-pill);\n      box-shadow: var(--shadow-modal);\n      max-width: calc(100vw - 24px);\n    }\n    .mobile-dock-btn {\n      display: inline-flex;\n      align-items: center;\n      gap: 5px;\n      height: 38px;\n      padding: 0 12px;\n      border: none;\n      border-radius: var(--radius-pill);\n      background: transparent;\n      color: var(--text-secondary);\n      font-size: 12px;\n      font-weight: 500;\n      text-decoration: none;\n      cursor: pointer;\n      white-space: nowrap;\n      transition: background .16s, color .16s, transform .2s var(--ease-spring);\n    }\n    .mobile-dock-btn:active { transform: scale(0.94); }\n    .mobile-dock-btn.active { background: var(--cta-bg); color: var(--cta-text); }\n    .mobile-dock-btn .material-icons-round { font-size: 18px; }\n    .selection-bar.open { bottom: 72px; }\n    .search-input-wrap { max-width: none; flex-basis: 100%; }\n  }\n\n  /* ── 低透明度磨砂态文字高可视性增强 ── */\n  html[data-translucent=\"1\"] {\n    --text-primary: #0B0F19;\n    --text-secondary: #1E2636;\n    --text-muted: #333E52;\n    --border-card: rgba(255, 255, 255, 0.36);\n  }\n  html[data-translucent=\"1\"][data-theme=\"dark\"] {\n    --text-primary: #F8FAFF;\n    --text-secondary: #DDE5F7;\n    --text-muted: #B6C3DE;\n    --border-card: rgba(255, 255, 255, 0.16);\n  }\n  html[data-translucent=\"1\"] .sidebar-item,\n  html[data-translucent=\"1\"] .sidebar-label,\n  html[data-translucent=\"1\"] .action-btn,\n  html[data-translucent=\"1\"] .action-bar-count,\n  html[data-translucent=\"1\"] .breadcrumb-link,\n  html[data-translucent=\"1\"] .breadcrumb-current,\n  html[data-translucent=\"1\"] .storage-text,\n  html[data-translucent=\"1\"] .filter-pill:not(.active) {\n    font-weight: 500;\n    text-shadow: none;\n  }\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .sidebar-item,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .sidebar-label,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .action-btn,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .action-bar-count,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .breadcrumb-link,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .breadcrumb-current,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .storage-text,\n  html[data-translucent=\"1\"][data-theme=\"dark\"] .filter-pill:not(.active) {\n    text-shadow: none;\n  }\n  /* ── 照片与视频缩略图（网格 + 列表通用） ── */\n  .file-card-thumb img,\n  .file-card-thumb video {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n    opacity: 0;\n    transition: opacity .22s ease;\n    pointer-events: none;\n  }\n  .file-card-thumb img.is-ready,\n  .file-card-thumb video.is-ready {\n    opacity: 1;\n  }\n  .file-card-thumb .thumb-fallback,\n  .file-row-thumb .thumb-fallback {\n    position: absolute;\n    inset: 0;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    font-size: 28px;\n    color: var(--accent-mono);\n    opacity: .72;\n    transition: opacity .2s ease;\n    pointer-events: none;\n  }\n  .file-row-thumb .thumb-fallback { font-size: 20px; }\n  .thumb-loaded .thumb-fallback, .is-video .thumb-fallback { opacity: 0; }\n  .video-play-badge {\n    position: absolute;\n    top: 50%;\n    left: 50%;\n    transform: translate(-50%, -50%);\n    width: 44px;\n    height: 44px;\n    border-radius: 9999px;\n    background: rgba(11, 13, 18, 0.62);\n    border: 1.5px solid rgba(255, 255, 255, 0.72);\n    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);\n    color: #fff;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    backdrop-filter: blur(6px);\n    z-index: 2;\n    pointer-events: none;\n  }\n  .video-play-badge .material-icons-round { font-size: 26px; color: #fff; }\n  .video-play-badge.is-mini { width: 22px; height: 22px; border-width: 1px; }\n  .video-play-badge.is-mini .material-icons-round { font-size: 14px; }\n  .file-row-thumb {\n    width: 38px;\n    height: 38px;\n    border-radius: 10px;\n    overflow: hidden;\n    background: var(--surface-subtle);\n    flex-shrink: 0;\n    position: relative;\n    contain: layout paint;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n  }\n  .file-row-thumb img,\n  .file-row-thumb video {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n    opacity: 0;\n    transition: opacity .2s ease;\n    pointer-events: none;\n  }\n  .file-row-thumb img.is-ready,\n  .file-row-thumb video.is-ready {\n    opacity: 1;\n  }\n  /* ── SPA 视图平滑过渡 ── */\n  ::view-transition-old(root),\n  ::view-transition-new(root) {\n    animation-duration: 160ms;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    ::view-transition-old(root),\n    ::view-transition-new(root) {\n      animation-duration: 1ms;\n    }\n  }\n  /* ── 移动端工具栏与筛选栏布局优化 ── */\n  @media (max-width: 768px) {\n    .main { padding: 10px 12px 24px; gap: 10px; }\n    .toolbar {\n      display: grid;\n      grid-template-columns: 1fr 1fr;\n      gap: 10px;\n      align-items: center;\n    }\n    .toolbar > .fab,\n    .toolbar > .btn-outlined {\n      width: 100%;\n      justify-content: center;\n      height: 42px;\n      padding: 0 12px;\n      font-size: 14px;\n    }\n    .toolbar > .toolbar-right {\n      grid-column: 1 / -1;\n      width: 100%;\n      margin-left: 0;\n      display: flex;\n      align-items: center;\n      justify-content: space-between;\n      gap: 10px;\n    }\n    .toolbar > .toolbar-right .sort-control {\n      flex: 1;\n      justify-content: space-between;\n    }\n    .search-filter-bar { gap: 8px; }\n    .search-input-wrap .text-field { height: 40px; }\n    .filter-pills {\n      flex-wrap: nowrap;\n      overflow-x: auto;\n      scrollbar-width: none;\n      -webkit-overflow-scrolling: touch;\n      gap: 6px;\n      padding-bottom: 2px;\n    }\n    .filter-pills::-webkit-scrollbar,\n    .action-bar::-webkit-scrollbar { display: none; }\n    .filter-pill { flex-shrink: 0; padding: 6px 12px; font-size: 13px; }\n    .action-bar {\n      padding: 6px 10px;\n      gap: 4px;\n      overflow-x: auto;\n      scrollbar-width: none;\n    }\n    .file-card .row-check {\n      opacity: 0.78;\n    }\n  }\n";

const APP_JS = `
// ── State ──
let viewMode = localStorage.getItem('viewMode') || 'grid';
let selectedFiles = new Set();
let ctxTarget = null;
let currentPath = '';
let sortBy = 'name';
let sortDir = 1;

// ── Helper (client-side) ──
function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ── Clipboard (Copy/Cut) ──
let clipboard = { items: [], action: null, sourcePath: '' }; // action: 'copy' or 'cut'

// ── Storage ──
const STORAGE_TOTAL = 10 * 1024 * 1024 * 1024; // 10 GB per account/node
let storageUsed = 0;
let storageExpanded = false;

// ── Snackbar ──
let snackbarTimer;
function showSnackbar(msg, action, actionCb) {
  const el = document.getElementById('snackbar');
  const msgEl = document.getElementById('snackbar-msg');
  const btnEl = document.getElementById('snackbar-action-btn');
  msgEl.textContent = msg;
  if (action && actionCb) {
    btnEl.textContent = action; btnEl.style.display = ''; btnEl.onclick = actionCb;
  } else { btnEl.style.display = 'none'; }
  el.classList.add('show');
  clearTimeout(snackbarTimer);
  snackbarTimer = setTimeout(hideSnackbar, 4000);
}
function hideSnackbar() { document.getElementById('snackbar').classList.remove('show'); }

const RANGED_DOWNLOAD_THRESHOLD = 512 * 1024 * 1024;
const RANGED_DOWNLOAD_CHUNK = 512 * 1024 * 1024;
const RANGED_DOWNLOAD_RETRIES = 3;
let activeDownloadId = 0;
let downloadProgressTimer;

function downloadUrl(path) {
  if (window.__shareId) {
    const params = new URLSearchParams();
    params.set('id', window.__shareId);
    if (window.__shareTargetType !== 'file' && path) params.set('path', path);
    return '/api/share-download?' + params.toString();
  }
  return '/api/download?path=' + encodeURIComponent(path);
}

const CSRF_HEADER = { 'X-R2Drive-CSRF': 'same-origin' };
function jsonHeaders(extra) {
  return Object.assign({ 'Content-Type': 'application/json' }, CSRF_HEADER, extra || {});
}

function getFileSizeByName(name) {
  for (const el of document.querySelectorAll('[data-name]')) {
    if (el.dataset.name === name) return Number(el.dataset.size || 0);
  }
  return 0;
}

function downloadProgressElements() {
  const bar = document.getElementById('actionBar');
  const panel = document.getElementById('downloadProgress');
  if (!bar || !panel) return null;
  return {
    bar,
    panel,
    name: document.getElementById('downloadProgressName'),
    stats: document.getElementById('downloadProgressStats'),
    fill: document.getElementById('downloadProgressFill')
  };
}

function showDownloadProgress(filename, size) {
  clearTimeout(downloadProgressTimer);
  const els = downloadProgressElements();
  if (!els) return false;
  els.bar.classList.add('has-download');
  els.panel.classList.add('open');
  els.panel.classList.remove('done', 'error');
  if (els.name) els.name.textContent = filename;
  if (els.stats) els.stats.textContent = '0% · 0 B / ' + formatSize(size) + ' · 0 B/s';
  if (els.fill) els.fill.style.width = '0%';
  return true;
}

function updateDownloadProgress(filename, downloaded, size, speed) {
  const els = downloadProgressElements();
  if (!els) return false;
  const pct = size > 0 ? Math.min(100, downloaded / size * 100) : 0;
  if (els.name) els.name.textContent = filename;
  if (els.stats) {
    els.stats.textContent = Math.floor(pct) + '% · ' + formatSize(downloaded) + ' / ' + formatSize(size) + ' · ' + formatSize(speed) + '/s';
  }
  if (els.fill) els.fill.style.width = pct.toFixed(2) + '%';
  return true;
}

function finishDownloadProgress(filename, size, ok) {
  const els = downloadProgressElements();
  if (!els) return false;
  els.panel.classList.toggle('done', ok);
  els.panel.classList.toggle('error', !ok);
  if (els.name) els.name.textContent = filename;
  if (els.stats) els.stats.textContent = ok ? '100% · ' + formatSize(size) + ' · 完成' : '下载失败';
  if (els.fill) els.fill.style.width = ok ? '100%' : els.fill.style.width;
  downloadProgressTimer = setTimeout(() => {
    els.panel.classList.remove('open', 'done', 'error');
    els.bar.classList.remove('has-download');
  }, ok ? 2400 : 6000);
  return true;
}

function formatTransferStats(loaded, total, speed, done) {
  if (done) return '100% · ' + formatSize(total || loaded) + ' · 完成';
  const speedText = formatSize(speed) + '/s';
  if (total > 0) {
    const pct = Math.min(100, Math.floor(loaded / total * 100));
    return pct + '% · ' + formatSize(loaded) + ' / ' + formatSize(total) + ' · ' + speedText;
  }
  return formatSize(loaded) + ' · ' + speedText;
}

function trackTransferSpeed() {
  let lastBytes = 0;
  let lastAt = performance.now();
  let speed = 0;
  return (loaded, force) => {
    const now = performance.now();
    const elapsed = (now - lastAt) / 1000;
    if (force || elapsed >= 0.35) {
      const instant = (loaded - lastBytes) / Math.max(elapsed, 0.001);
      speed = speed ? speed * 0.65 + instant * 0.35 : instant;
      lastBytes = loaded;
      lastAt = now;
    }
    return speed;
  };
}

async function fetchDownloadRange(path, start, end) {
  let lastError;
  for (let attempt = 0; attempt < RANGED_DOWNLOAD_RETRIES; attempt++) {
    try {
      const res = await fetch(downloadUrl(path), {
        headers: { 'Range': 'bytes=' + start + '-' + end }
      });
      if (res.status !== 206 || !res.body) throw new Error('range request failed: ' + res.status);
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < RANGED_DOWNLOAD_RETRIES - 1) {
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function downloadInRanges(path, size) {
  const filename = path.split('/').pop() || 'download';
  const downloadId = ++activeDownloadId;
  let writable;
  try {
    const handle = await window.showSaveFilePicker({ suggestedName: filename });
    writable = await handle.createWritable();
    showDownloadProgress(filename, size);
    let downloaded = 0;
    let lastSpeedBytes = 0;
    let lastSpeedAt = performance.now();
    let speed = 0;
    while (downloaded < size) {
      const start = downloaded;
      const end = Math.min(size - 1, start + RANGED_DOWNLOAD_CHUNK - 1);
      const expected = end - start + 1;
      const res = await fetchDownloadRange(path, start, end);
      const reader = res.body.getReader();
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        downloaded += value.byteLength;
        await writable.write(value);
        const now = performance.now();
        const elapsed = (now - lastSpeedAt) / 1000;
        if (elapsed >= 0.4 || downloaded >= size) {
          const instantSpeed = (downloaded - lastSpeedBytes) / Math.max(elapsed, 0.001);
          speed = speed ? speed * 0.65 + instantSpeed * 0.35 : instantSpeed;
          lastSpeedBytes = downloaded;
          lastSpeedAt = now;
          if (downloadId === activeDownloadId) updateDownloadProgress(filename, downloaded, size, speed);
        }
      }
      if (received !== expected) throw new Error('range ended early');
    }
    await writable.close();
    if (downloadId === activeDownloadId) finishDownloadProgress(filename, size, true);
  } catch (err) {
    if (writable) await writable.abort().catch(() => {});
    if (err?.name !== 'AbortError') {
      console.error(err);
      if (downloadId === activeDownloadId) finishDownloadProgress(filename, size, false);
      showSnackbar('Download failed');
    }
  }
}

function startDownload(path, size = 0) {
  if (size >= RANGED_DOWNLOAD_THRESHOLD && 'showSaveFilePicker' in window) {
    downloadInRanges(path, size);
    return;
  }
  window.open(downloadUrl(path));
}

// ── View Mode ──
function setView(mode) {
  viewMode = mode; localStorage.setItem('viewMode', mode);
  document.querySelectorAll('.view-toggle-btn').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
  const grid = document.getElementById('fileGrid');
  const list = document.getElementById('fileList');
  if (grid && list) { grid.style.display = mode === 'grid' ? '' : 'none'; list.style.display = mode === 'list' ? '' : 'none'; }
  syncSelectionDom();
}

// ── Preview ──
let previewPath = '';
let previewName = '';
let previewOriginalEtag = '';

function getPreviewType(name) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg','jpeg','png','gif','webp','svg','bmp','ico'];
  const videoExts = ['mp4','webm','ogg','avi','mov','mkv'];
  const audioExts = ['mp3','wav','flac','aac','m4a','opus'];
  const textExts = ['txt','md','html','css','js','ts','py','java','c','cpp','h','hpp','go','rs','rb','php','json','xml','yaml','yml','log','sh','bash','sql','conf','ini','cfg','toml','env','gitignore','Makefile','Dockerfile','cmake','gradle','svelte','vue','jsx','tsx','mjs','cjs'];
  if (imageExts.includes(ext)) return 'image';
  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  if (ext === 'pdf') return 'pdf';
  if (textExts.includes(ext)) return 'text';
  if (['doc','docx','xls','xlsx','ppt','pptx'].includes(ext)) return 'office';
  return null;
}

function openPreview(path, name) {
  previewPath = path;
  previewName = name;
  const overlay = document.getElementById('previewOverlay');
  document.getElementById('previewTitle').textContent = name;
  overlay.classList.add('open');
  updatePreviewNavButtons(path, name);
  loadPreview(path, name);
}

function closePreview() {
  const overlay = document.getElementById('previewOverlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  const body = document.getElementById('previewBody');
  if (body) {
    body.innerHTML = '<div class="preview-loading"><span class="material-icons-round" style="font-size:48px;opacity:.4">hourglass_empty</span><p>加载中...</p></div>';
  }
  previewPath = '';
  previewName = '';
  previewOriginalEtag = '';
}

function doPreviewDownload() {
  if (previewPath && previewName) {
    const size = getFileSizeByName(previewName);
    startDownload(previewPath, size || 0);
  }
}

function loadPreview(path, name) {
  var body = document.getElementById('previewBody');
  if (!body) return;
  var type = getPreviewType(name);
  var url = downloadUrl(path);
  body.innerHTML = '';

  if (type === 'image') {
    var img = document.createElement('img');
    img.src = url;
    img.alt = name;
    img.onerror = function() {
      body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">broken_image</span><h3>图片加载失败</h3><p>请尝试下载查看</p></div>';
    };
    body.appendChild(img);

  } else if (type === 'video') {
    var vid = document.createElement('video');
    vid.src = url;
    vid.controls = true;
    vid.autoplay = true;
    vid.style.cssText = 'max-height:100%;max-width:100%';
    attachMediaResume(vid, path);
    body.appendChild(vid);

  } else if (type === 'audio') {
    var aud = document.createElement('audio');
    aud.src = url;
    aud.controls = true;
    aud.autoplay = true;
    aud.style.cssText = 'width:100%';
    attachMediaResume(aud, path);
    body.appendChild(aud);

  } else if (type === 'pdf') {
    var iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.title = name;
    body.appendChild(iframe);

  } else if (type === 'text') {
    body.innerHTML = '<div class="preview-text-wrap"><pre id="previewTextContent">加载中...</pre></div>';
    var PREVIEW_TEXT_MAX = 2 * 1024 * 1024;
    fetch(url)
      .then(function(r) {
        if (!r.ok) throw new Error('Failed to load');
        var len = Number(r.headers.get('Content-Length') || 0);
        previewOriginalEtag = r.headers.get('ETag') || '';
        if (len > PREVIEW_TEXT_MAX) throw new Error('too large');
        return r.text();
      })
      .then(function(text) {
        if (text.length > PREVIEW_TEXT_MAX) throw new Error('too large');
        renderCodeEditor(text, name, !!window.__shareId);
      })
      .catch(function(err) {
        var el = document.getElementById('previewTextContent');
        if (el) el.textContent = err && err.message === 'too large' ? '文件过大，无法在线预览或编辑，请下载查看。' : '文件加载失败，请尝试下载查看。';
      });

  } else if (type === 'office') {
    body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">description</span><h3>暂不支持在线预览</h3><p>Office / WPS 文档暂不支持在线预览，请下载后使用本地软件查看。</p><button class="fab" style="box-shadow:none;margin-top:8px" onclick="doPreviewDownload()"><span class="material-icons-round">download</span> 下载文件</button></div>';

  } else {
    body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">insert_drive_file</span><h3>暂不支持预览</h3><p>此文件类型暂不支持在线预览，请下载查看。</p><button class="fab" style="box-shadow:none;margin-top:8px" onclick="doPreviewDownload()"><span class="material-icons-round">download</span> 下载文件</button></div>';
  }
}

function codeLanguage(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (['js','ts','jsx','tsx','mjs','cjs','java','c','cpp','h','hpp','go','rs','rb','php','py','sh','bash'].includes(ext)) return 'code';
  if (['json','yaml','yml','toml','ini','cfg','conf','env'].includes(ext)) return 'config';
  if (['html','xml','svg','css','md','txt','log','sql'].includes(ext)) return ext;
  return 'text';
}
function highlightCode(text, lang) {
  let html = escapeHtml(text);
  html = html.replace(/(&quot;.*?&quot;|&#39;.*?&#39;)/g, '<span class="tok-string">$1</span>');
  html = html.replace(/\\b(0x[a-fA-F0-9]+|\\d+(?:\\.\\d+)?)\\b/g, '<span class="tok-number">$1</span>');
  if (lang === 'config') html = html.replace(/^([\\w.-]+)(\\s*:|\\s*=)/gm, '<span class="tok-key">$1</span>$2');
  html = html.replace(/\\b(const|let|var|function|return|if|else|for|while|class|import|export|from|async|await|try|catch|def|None|True|False|int|float|char|void|struct|public|private|static|new|package|interface|type)\\b/g, '<span class="tok-keyword">$1</span>');
  html = html.replace(/(^|\\s)(#.*$|\\/\\/.*$)/gm, '$1<span class="tok-comment">$2</span>');
  return html;
}
function renderCodeEditor(text, name, readonly) {
  const body = document.getElementById('previewBody');
  if (!body) return;
  const lang = codeLanguage(name);
  body.innerHTML = '<div class="code-editor">'
    + '<div class="code-toolbar"><span>纯文本 / ' + escapeHtml(lang) + '</span><span class="code-status" id="codeStatus">' + (readonly ? '分享预览只读' : '可编辑，Ctrl+S 保存') + '</span>'
    + (readonly ? '' : '<button class="btn-outlined" onclick="saveCodeEditor()"><span class="material-icons-round">save</span> 保存</button>')
    + '</div><div class="code-surface"><pre id="codeHighlight"></pre><textarea id="codeTextarea" spellcheck="false" ' + (readonly ? 'readonly' : '') + '></textarea></div></div>';
  const textarea = document.getElementById('codeTextarea');
  const pre = document.getElementById('codeHighlight');
  const sync = () => { pre.innerHTML = highlightCode(textarea.value, lang) + '\\n'; pre.scrollTop = textarea.scrollTop; pre.scrollLeft = textarea.scrollLeft; };
  textarea.value = text;
  textarea.addEventListener('input', sync);
  textarea.addEventListener('scroll', sync);
  textarea.addEventListener('keydown', e => { if (!readonly && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveCodeEditor(); } });
  sync();
}
async function saveCodeEditor() {
  const textarea = document.getElementById('codeTextarea');
  const status = document.getElementById('codeStatus');
  if (!textarea || !previewPath || window.__shareId) return;
  status.textContent = '保存中...';
  try {
    const res = await fetch('/api/text-file?path=' + encodeURIComponent(previewPath), {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'text/plain;charset=UTF-8', 'If-Match': previewOriginalEtag || '' }, CSRF_HEADER),
      body: textarea.value
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '保存失败');
    previewOriginalEtag = data.etag || '';
    status.textContent = '已保存 ' + new Date().toLocaleTimeString();
    showSnackbar('文件已保存');
  } catch (err) {
    status.textContent = '保存失败：' + (err.message || '未知错误');
    showSnackbar(status.textContent);
  }
}

// ── Selection & Click Handling ──
function isMobileTouchDevice() {
  return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 768;
}

// ── File Click: mobile single-tap previews/downloads; desktop double-click previews/downloads; circle handles selection
function handleFileClick(event, name) {
  if (event.target.closest('.row-check, .icon-btn, button, a')) return;
  if (event.ctrlKey || event.metaKey) {
    toggleSelect(name, event.currentTarget);
    return;
  }
  const openAction = isMobileTouchDevice() ? event.detail >= 1 : event.detail === 2;
  if (openAction) {
    const path = currentPath ? currentPath + '/' + name : name;
    const type = getPreviewType(name);
    if (type) {
      openPreview(path, name);
    } else {
      const size = Number(event.currentTarget?.dataset.size || getFileSizeByName(name) || 0);
      startDownload(path, size);
    }
  }
}

// ── Folder Click: mobile single-tap enters; desktop double-click enters; circle handles selection
function handleFolderClick(event, name, href) {
  if (event.target.closest('.row-check, .icon-btn, button, a')) return;
  if (event.ctrlKey || event.metaKey) {
    toggleSelect(name, event.currentTarget);
    return;
  }
  const openAction = isMobileTouchDevice() ? event.detail >= 1 : event.detail === 2;
  if (openAction) {
    if (location.pathname === '/' || location.pathname === '') {
      const nextPath = currentPath ? currentPath + '/' + name : name;
      navigateToPath(nextPath, true);
    } else {
      location.href = href;
    }
  }
}

function toggleSelect(name, el) {
  if (selectedFiles.has(name)) selectedFiles.delete(name);
  else selectedFiles.add(name);
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function syncSelectionDom() {
  document.querySelectorAll('.file-card[data-name], .file-list tr[data-name]').forEach(el => {
    const isSel = selectedFiles.has(el.dataset.name);
    el.classList.toggle('selected', isSel);
    el.classList.toggle('cut', clipboard.action === 'cut' && clipboard.sourcePath === currentPath && clipboard.items.includes(el.dataset.name));
    el.querySelectorAll('.row-check:not(.all)').forEach(btn => btn.classList.toggle('on', isSel));
  });
  updateSelectAllState();
}
function selectableItems() {
  const names = new Set();
  document.querySelectorAll('.file-card[data-name], .file-list tr[data-name]').forEach(el => { if (el.dataset.name) names.add(el.dataset.name); });
  return [...names];
}
function toggleSelectAll() {
  const items = selectableItems();
  const allSelected = items.length > 0 && items.every(name => selectedFiles.has(name));
  if (allSelected) selectedFiles.clear(); else items.forEach(name => selectedFiles.add(name));
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function updateSelectAllState() {
  const items = selectableItems();
  const selectedCount = items.filter(name => selectedFiles.has(name)).length;
  document.querySelectorAll('.row-check.all').forEach(btn => {
    btn.classList.toggle('on', items.length > 0 && selectedCount === items.length);
    btn.classList.toggle('partial', selectedCount > 0 && selectedCount < items.length);
  });
}
function clearSelection() {
  selectedFiles.clear();
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function updateSelectionBar() {
  const bar = document.getElementById('selectionBar');
  if (!bar) return;
  const n = selectedFiles.size;
  bar.classList.toggle('open', n > 0);
  const countEl = document.getElementById('selectionCount');
  if (countEl) countEl.textContent = n + ' 个已选中';
  updateSelectAllState();
}
function setPasteButtonsDisabled(disabled) {
  document.querySelectorAll('#pasteBtn, #pasteBtnIsland').forEach(btn => { btn.disabled = !!disabled; });
}
function updateActionBar() {
  const bar = document.getElementById('actionBar');
  if (!bar) return;
  const countEl = document.getElementById('actionBarCount');
  const n = selectedFiles.size;
  if (countEl) countEl.textContent = n > 0 ? '已选 ' + n + ' 项' : '未选中';
  // Update paste button state (check clipboard in memory)
  setPasteButtonsDisabled(!clipboard.items.length);
  syncSelectionDom();
}

// ── Async check clipboard from metadata store on load ──
async function checkClipboardFromStore() {
  try {
    const res = await fetch('/api/clipboard?id=' + getClipboardId());
    const data = await res.json();
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      clipboard = { items: data.items, action: data.action || null, sourcePath: data.sourcePath || '' };
      setPasteButtonsDisabled(false);
      syncSelectionDom();
    }
  } catch(e) { /* ignore */ }
}

// ── Monochrome 2-Theme Switcher (light <-> dark) ──
const MONO_THEMES = ['mist', 'midnight'];
const MONO_THEME_META = {
  mist:     { icon: 'wb_sunny',     label: '浅色模式', ripple: '#E9EEF6', scheme: 'light' },
  midnight: { icon: 'dark_mode',    label: '深色模式', ripple: '#070910', scheme: 'dark' }
};

function normalizeMonoTheme(theme) {
  return 'midnight';
}

function getCurrentMonoTheme() {
  const html = document.documentElement;
  if (html.getAttribute('data-theme') === 'dark') return 'midnight';
  if (html.getAttribute('data-sky') === 'twilight') return 'twilight';
  return 'mist';
}

function applyMonoTheme(theme, persist = true) {
  const mode = normalizeMonoTheme(theme);
  const html = document.documentElement;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (mode === 'midnight') {
    html.setAttribute('data-theme', 'dark');
    html.removeAttribute('data-sky');
  } else if (mode === 'twilight') {
    html.removeAttribute('data-theme');
    html.setAttribute('data-sky', 'twilight');
  } else {
    html.removeAttribute('data-theme');
    html.removeAttribute('data-sky');
  }
  if (meta) meta.content = MONO_THEME_META[mode].scheme;
  if (persist) {
    try {
      localStorage.setItem('monoTheme', mode);
      localStorage.setItem('theme', mode === 'midnight' ? 'dark' : '');
    } catch (_) {}
  }
  const info = MONO_THEME_META[mode];
  const nextMode = MONO_THEMES[(MONO_THEMES.indexOf(mode) + 1) % MONO_THEMES.length];
  document.querySelectorAll('#darkModeToggle').forEach(btn => {
    btn.title = '当前：' + info.label + '（点击切换至 ' + MONO_THEME_META[nextMode].label + '）';
    const icon = btn.querySelector('.material-icons-round');
    if (icon) icon.textContent = info.icon;
  });
  const select = document.getElementById('uiThemeSelect');
  if (select) select.value = mode;
}

function applyDarkMode(isDark) {
  applyMonoTheme(isDark ? 'midnight' : 'mist', true);
}

function getThemeRipplePoint(event) {
  if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    return { x: event.clientX, y: event.clientY };
  }
  return { x: window.innerWidth - 48, y: 48 };
}

function getThemeRippleRadius(x, y) {
  return Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
}

function animateThemeRipple(event, targetMode, applyTheme) {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) { applyTheme(); return; }

  const { x, y } = getThemeRipplePoint(event);
  const radius = getThemeRippleRadius(x, y);

  if (document.startViewTransition) {
    const transition = document.startViewTransition(applyTheme);
    transition.ready.then(() => {
      document.documentElement.animate({
        clipPath: [
          'circle(0px at ' + x + 'px ' + y + 'px)',
          'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'
        ]
      }, {
        duration: 520,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        pseudoElement: '::view-transition-new(root)'
      });
    });
    return;
  }

  const ripple = document.createElement('span');
  const diameter = radius * 2;
  ripple.className = 'theme-ripple';
  ripple.style.left = x + 'px';
  ripple.style.top = y + 'px';
  ripple.style.width = diameter + 'px';
  ripple.style.height = diameter + 'px';
  ripple.style.background = (MONO_THEME_META[targetMode] || MONO_THEME_META.mist).ripple;
  document.body.appendChild(ripple);

  requestAnimationFrame(() => {
    ripple.style.transform = 'translate(-50%, -50%) scale(1)';
  });
  window.setTimeout(applyTheme, 420);
  window.setTimeout(() => ripple.remove(), 560);
}

function toggleDarkMode(event) {
  const current = getCurrentMonoTheme();
  const next = MONO_THEMES[(MONO_THEMES.indexOf(current) + 1) % MONO_THEMES.length];
  animateThemeRipple(event, next, () => applyMonoTheme(next, true));
}
function initDarkMode() {
  applyMonoTheme('midnight', false);
}

// ── Clipboard ID (random per browser session, survives navigation) ──
function getClipboardId() {
  let id = sessionStorage.getItem('r2clipboardId');
  if (!id) {
    id = 'cb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('r2clipboardId', id);
  }
  return id;
}

// ── Clipboard Persistence via metadata API (survives page navigation) ──
async function saveClipboard() {
  try {
    await fetch('/api/clipboard?id=' + getClipboardId(), {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(clipboard)
    });
  } catch(e) { /* ignore */ }
}
async function loadClipboard() {
  try {
    const res = await fetch('/api/clipboard?id=' + getClipboardId());
    const data = await res.json();
    if (data && Array.isArray(data.items)) {
      clipboard = { items: data.items, action: data.action || null, sourcePath: data.sourcePath || '' };
    } else {
      clipboard = { items: [], action: null, sourcePath: '' };
    }
  } catch(e) { clipboard = { items: [], action: null, sourcePath: '' }; }
}
async function clearClipboard() {
  clipboard = { items: [], action: null, sourcePath: '' };
  try {
    await fetch('/api/clipboard?id=' + getClipboardId(), { method: 'DELETE', headers: CSRF_HEADER });
  } catch(e) { /* ignore */ }
  updateActionBar();
}

// ── Clipboard Operations ──
async function copySelected() {
  if (!selectedFiles.size) { showSnackbar('请先选择要复制的文件或文件夹'); return; }
  clipboard.items = [...selectedFiles];
  clipboard.action = 'copy';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar('已复制 ' + clipboard.items.length + ' 项，请进入目标文件夹后粘贴', '清除', () => clearClipboard());
  updateActionBar();
}
async function cutSelected() {
  if (!selectedFiles.size) { showSnackbar('请先选择要剪切的文件或文件夹'); return; }
  clipboard.items = [...selectedFiles];
  clipboard.action = 'cut';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar('已剪切 ' + clipboard.items.length + ' 项，请进入目标文件夹后粘贴', '清除', () => clearClipboard());
  updateActionBar();
}
async function pasteFiles() {
  // Reload clipboard from metadata store in case of page navigation
  await loadClipboard();
  if (!clipboard.items.length) { showSnackbar('剪贴板为空，请先复制或剪切'); setPasteButtonsDisabled(true); return; }
  const action = clipboard.action || 'copy';
  setPasteButtonsDisabled(true);
  showSnackbar('正在粘贴 ' + clipboard.items.length + ' 项...');

  try {
    const res = await fetch('/api/clipboard/paste', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({
        action,
        items: clipboard.items,
        sourcePath: clipboard.sourcePath || '',
        targetPath: currentPath || ''
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'paste failed');

    const results = Array.isArray(data.results) ? data.results : [];
    const failed = results.filter(item => !item.ok);
    if (failed.length) {
      clipboard.items = failed.map(item => item.name).filter(Boolean);
      await saveClipboard();
      showSnackbar('操作完成，失败 ' + failed.length + ' 项');
      setTimeout(() => navigateToPath(currentPath, false), 450);
    } else {
      if (action === 'cut') await clearClipboard();
      else updateActionBar();
      showSnackbar('操作完成');
      setTimeout(() => navigateToPath(currentPath, false), 450);
    }
  } catch(e) {
    showSnackbar('粘贴失败');
    updateActionBar();
  }
}

// ── Rename Selected ──
async function renameSelected() {
  if (selectedFiles.size !== 1) { showSnackbar('请只选择一个文件进行重命名'); return; }
  const name = [...selectedFiles][0];
  const newName = await monoPrompt('重命名', '请输入新的名称', name);
  if (!newName || newName === name) return;
  const oldPath = currentPath ? currentPath + '/' + name : name;
  const newPath = currentPath ? currentPath + '/' + newName : newName;
  fetch('/api/rename', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ from: oldPath, to: newPath })
  }).then(r => r.ok ? (showSnackbar('已重命名'), navigateToPath(currentPath, false)) : showSnackbar('重命名失败'));
}

// ── Download Selected ──
function downloadSelected() {
  if (!selectedFiles.size) { showSnackbar('请先选择要下载的文件'); return; }
  const names = [...selectedFiles];
  if (names.length === 1) {
    const path = currentPath ? currentPath + '/' + names[0] : names[0];
    startDownload(path, getFileSizeByName(names[0]));
  } else {
    names.forEach(name => {
      const path = currentPath ? currentPath + '/' + name : name;
      startDownload(path, getFileSizeByName(name));
    });
  }
}

// ── Storage Calculation ──
async function updateStorageInfo() {
  try {
    const res = await fetch('/api/storage');
    const data = await res.json();
    storageUsed = data.used || 0;
    const storageTotal = data.total || STORAGE_TOTAL;
    const fillEl = document.getElementById('storageFill');
    const textEl = document.getElementById('storageText');
    if (fillEl) {
      const pct = Math.min(100, (storageUsed / storageTotal) * 100);
      fillEl.style.width = pct + '%';
      if (pct > 85) fillEl.style.background = 'var(--error)';
      else if (pct > 60) fillEl.style.background = 'var(--warning)';
    }
    if (textEl) {
      textEl.textContent = '已用 ' + formatSize(storageUsed) + ' / 共 ' + formatSize(storageTotal);
    }
    window.storageInfoData = data;
    renderStorageDetails(data.nodes || []);
  } catch(e) {
    const textEl = document.getElementById('storageText');
    if (textEl) textEl.textContent = '无法获取存储信息';
  }
}

function toggleStorageDetails() {
  storageExpanded = !storageExpanded;
  const info = document.getElementById('storageInfo');
  if (info) info.classList.toggle('expanded', storageExpanded);
  if (storageExpanded && !window.storageInfoData) updateStorageInfo();
}

function renderStorageDetails(nodes) {
  const list = document.getElementById('storageDetails');
  if (!list) return;
  if (!nodes.length) {
    list.innerHTML = '<div class="storage-node-meta">暂无节点容量信息</div>';
    return;
  }
  list.innerHTML = nodes.map(node => {
    const used = node.used || 0;
    const total = node.total || STORAGE_TOTAL;
    const pct = total > 0 ? Math.min(100, Math.round(used / total * 100)) : 0;
    const statusText = node.online === false ? ' · 离线' : (node.storageAvailable === false ? ' · 用量不可用' : '');
    return '<div>' +
      '<div class="storage-node-name"><span>' + escapeHtml(node.name || node.id) + '</span><span>' + pct + '%</span></div>' +
      '<div class="storage-bar"><div class="storage-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="storage-node-meta">' + formatSize(used) + ' / ' + formatSize(total) + statusText + '</div>' +
    '</div>';
  }).join('');
}
async function deleteSelected() {
  if (!selectedFiles.size) {
    openOrphanCleanup();
    return;
  }
  if (!await monoConfirm('确认删除', '确定删除选中的 ' + selectedFiles.size + ' 个项目？删除后将无法恢复。', { danger: true, okText: '删除' })) return;
  const paths = [...selectedFiles].map(name => currentPath ? currentPath + '/' + name : name);
  fetch('/api/delete-batch', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ paths })
  }).then(r => r.ok ? (showSnackbar('已删除 ' + selectedFiles.size + ' 个文件'), navigateToPath(currentPath, false)) : showSnackbar('删除失败'));
}

// ── Orphan File Cleanup ──
let orphanScanResults = [];

function openOrphanCleanup() {
  document.getElementById('orphanModal')?.classList.add('open');
  const list = document.getElementById('orphanList');
  const btn = document.getElementById('orphanScanBtn');
  if (list) list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center">点击"扫描"按钮查找未被引用的 R2 对象</div>';
  if (btn) { btn.disabled = false; btn.textContent = '开始扫描'; }
  orphanScanResults = [];
  updateOrphanSelectAll();
}
function closeOrphanCleanup() {
  document.getElementById('orphanModal')?.classList.remove('open');
}
async function scanOrphans() {
  const list = document.getElementById('orphanList');
  const btn = document.getElementById('orphanScanBtn');
  const stats = document.getElementById('orphanStats');
  if (list) list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center"><span class="material-icons-round" style="animation:spin 1s linear infinite;display:block;margin:0 auto 8px">sync</span>正在扫描 R2 对象...</div>';
  if (btn) { btn.disabled = true; btn.textContent = '扫描中...'; }
  if (stats) stats.textContent = '';

  try {
    const res = await fetch('/api/orphan-cleanup', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ action: 'scan' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'scan failed');

    orphanScanResults = data.orphans || [];
    if (stats) {
      const totalSize = formatSize(data.totalSize || 0);
      stats.textContent = '共扫描 ' + (data.totalObjects || 0) + ' 个对象，发现 ' + orphanScanResults.length + ' 个孤儿文件 (' + totalSize + ')';
    }

    if (!orphanScanResults.length) {
      if (list) list.innerHTML = '<div style="padding:24px;color:var(--success);text-align:center"><span class="material-icons-round" style="font-size:48px;display:block;margin:0 auto 8px">check_circle</span>未发现孤儿文件，所有 R2 对象均被引用</div>';
    } else {
      if (list) {
        list.innerHTML = orphanScanResults.map((o, i) =>
          '<label class="orphan-row" data-index="' + i + '">' +
          '<input type="checkbox" class="orphan-check" onchange="updateOrphanSelectAll()" data-index="' + i + '">' +
          '<span class="orphan-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
          '<span class="orphan-size">' + formatSize(o.size) + '</span>' +
          '</label>'
        ).join('');
      }
    }
    updateOrphanSelectAll();
  } catch (err) {
    if (list) list.innerHTML = '<div style="padding:16px;color:var(--error);text-align:center">扫描失败：' + escapeHtml(err.message || '未知错误') + '</div>';
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '重新扫描'; }
  }
}

function updateOrphanSelectAll() {
  const checkAll = document.getElementById('orphanCheckAll');
  const checks = document.querySelectorAll('.orphan-check');
  const delBtn = document.getElementById('orphanDeleteBtn');
  const label = document.getElementById('orphanSelectAllLabel');
  if (checkAll) checkAll.checked = checks.length > 0 && [...checks].every(c => c.checked);
  if (delBtn) delBtn.disabled = ![...checks].some(c => c.checked);
  if (label) label.style.display = checks.length > 0 ? '' : 'none';
}

function toggleOrphanSelectAll() {
  const checkAll = document.getElementById('orphanCheckAll');
  const checks = document.querySelectorAll('.orphan-check');
  const checked = checkAll?.checked || false;
  checks.forEach(c => { c.checked = checked; });
  updateOrphanSelectAll();
}

async function deleteSelectedOrphans() {
  const checks = document.querySelectorAll('.orphan-check:checked');
  if (!checks.length) return;
  const keys = [...checks].map(c => orphanScanResults[parseInt(c.dataset.index)]?.key).filter(Boolean);
  if (!keys.length) return;
  if (!await monoConfirm('清扫孤儿文件', '确定永久删除选中的 ' + keys.length + ' 个孤儿文件？此操作不可撤销。', { danger: true, okText: '永久删除' })) return;

  const delBtn = document.getElementById('orphanDeleteBtn');
  const list = document.getElementById('orphanList');
  if (delBtn) { delBtn.disabled = true; delBtn.textContent = '删除中...'; }

  try {
    const res = await fetch('/api/orphan-cleanup', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ action: 'clean', keys })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'delete failed');

    showSnackbar('已删除 ' + (data.deleted || 0) + ' 个孤儿文件，释放 ' + formatSize(data.freedBytes || 0) +
      (data.failed ? '，失败 ' + data.failed + ' 个' : ''));

    // Remove deleted items from the list
    const deletedKeys = new Set(keys);
    orphanScanResults = orphanScanResults.filter(o => !deletedKeys.has(o.key));
    if (list) {
      const rows = list.querySelectorAll('.orphan-row');
      rows.forEach(row => {
        const idx = parseInt(row.dataset.index);
        if (idx >= 0 && idx < orphanScanResults.length && deletedKeys.has(orphanScanResults[idx]?.key)) {
          // Actually, after filtering, indices change. Let's just re-render.
        }
      });
      // Re-render remaining
      if (!orphanScanResults.length) {
        list.innerHTML = '<div style="padding:24px;color:var(--success);text-align:center"><span class="material-icons-round" style="font-size:48px;display:block;margin:0 auto 8px">check_circle</span>所有孤儿文件已清除</div>';
      } else {
        list.innerHTML = orphanScanResults.map((o, i) =>
          '<label class="orphan-row" data-index="' + i + '">' +
          '<input type="checkbox" class="orphan-check" onchange="updateOrphanSelectAll()" data-index="' + i + '">' +
          '<span class="orphan-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
          '<span class="orphan-size">' + formatSize(o.size) + '</span>' +
          '</label>'
        ).join('');
      }
      const stats = document.getElementById('orphanStats');
      if (stats) {
        const remainingSize = orphanScanResults.reduce((s, o) => s + o.size, 0);
        stats.textContent = '剩余 ' + orphanScanResults.length + ' 个孤儿文件 (' + formatSize(remainingSize) + ')';
      }
    }
    updateOrphanSelectAll();
  } catch (err) {
    showSnackbar('删除失败：' + (err.message || '未知错误'));
  } finally {
    if (delBtn) { delBtn.disabled = false; delBtn.textContent = '删除选中'; }
  }
}

// ── Context Menu ──
function showCtxMenu(e, name) {
  e.preventDefault(); e.stopPropagation();
  ctxTarget = name;
  const menu = document.getElementById('contextMenu');
  if (!menu) return;

  // 先让菜单可见并移到屏幕外，以便测量真实尺寸
  menu.classList.add('open');
  menu.style.left = '-9999px';
  menu.style.top = '-9999px';

  // 强制重排以获取准确尺寸
  const menuW = menu.offsetWidth;
  const menuH = menu.offsetHeight;

  // 计算菜单位置，确保不超出屏幕边界（留 8px 安全边距）
  const MARGIN = 8;
  let x = e.clientX;
  let y = e.clientY;

  // 右侧溢出：向左偏移
  if (x + menuW > window.innerWidth - MARGIN) {
    x = Math.max(MARGIN, window.innerWidth - menuW - MARGIN);
  }
  // 底部溢出：向上偏移
  if (y + menuH > window.innerHeight - MARGIN) {
    y = Math.max(MARGIN, window.innerHeight - menuH - MARGIN);
  }
  // 确保不超出左/上边界
  x = Math.max(MARGIN, x);
  y = Math.max(MARGIN, y);

  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}
document.addEventListener('click', () => document.getElementById('contextMenu')?.classList.remove('open'));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    var po = document.getElementById('previewOverlay');
    if (po && po.classList.contains('open')) { closePreview(); return; }
    clearSelection();
    document.getElementById('contextMenu')?.classList.remove('open');
  }
});

function ctxItems() {
  if (!ctxTarget) return [];
  if (selectedFiles.has(ctxTarget) && selectedFiles.size > 1) return [...selectedFiles];
  return [ctxTarget];
}
async function ctxCopy() {
  const items = ctxItems();
  if (!items.length) return;
  clipboard.items = items;
  clipboard.action = 'copy';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar('已复制 ' + clipboard.items.length + ' 项，请进入目标文件夹后粘贴', '清除', () => clearClipboard());
  updateActionBar();
}
async function ctxCut() {
  const items = ctxItems();
  if (!items.length) return;
  clipboard.items = items;
  clipboard.action = 'cut';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar('已剪切 ' + clipboard.items.length + ' 项，请进入目标文件夹后粘贴', '清除', () => clearClipboard());
  updateActionBar();
}
function ctxPaste() {
  pasteFiles();
}
function ctxPreview() {
  if (!ctxTarget) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  openPreview(path, ctxTarget);
}
function previewSelected() {
  if (selectedFiles.size !== 1) { showSnackbar('请只选择一个文件进行预览'); return; }
  const name = [...selectedFiles][0];
  const path = currentPath ? currentPath + '/' + name : name;
  openPreview(path, name);
}
function ctxDownload() {
  if (!ctxTarget) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  startDownload(path, getFileSizeByName(ctxTarget));
}
async function ctxRename() {
  if (!ctxTarget) return;
  const newName = await monoPrompt('重命名', '请输入新的名称', ctxTarget);
  if (!newName || newName === ctxTarget) return;
  const oldPath = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  const newPath = currentPath ? currentPath + '/' + newName : newName;
  fetch('/api/rename', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({from: oldPath, to: newPath}) })
    .then(r => r.ok ? (showSnackbar('已重命名'), navigateToPath(currentPath, false)) : showSnackbar('重命名失败'));
}
function ctxCopyLink() {
  if (!ctxTarget) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  const url = location.origin + '/api/download?path=' + encodeURIComponent(path);
  navigator.clipboard.writeText(url).then(() => showSnackbar('链接已复制'));
}
let shareTargetPathValue = '';
let createdShareLink = '';
let shareEditId = '';
let shareRecordsCache = [];
let shareManagerMode = false;
let shareLoadSequence = 0;
function openShareManager() {
  openShareModal('');
}
function openShareModal(path) {
  shareManagerMode = !path;
  shareTargetPathValue = path || '';
  createdShareLink = '';
  shareEditId = '';
  shareRecordsCache = [];
  const modal = document.getElementById('shareModal');
  const target = document.getElementById('shareTargetPath');
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const result = document.getElementById('shareResult');
  const linkInput = document.getElementById('shareLinkInput');
  if (target) target.textContent = path || '全部文件和目录的分享';
  document.getElementById('shareModalTitle').textContent = shareManagerMode ? '分享管理' : '分享设置';
  document.getElementById('shareSearchInput').value = '';
  document.getElementById('shareSearchInput').style.display = shareManagerMode ? '' : 'none';
  if (result) result.classList.remove('open');
  if (linkInput) linkInput.value = '';
  modal?.classList.add('open');
  resetShareForm();
  loadSharesForTarget(path);
  setTimeout(() => password?.focus(), 100);
}
function closeShareModal() {
  shareLoadSequence++;
  document.getElementById('shareModal')?.classList.remove('open');
}
function resetShareForm() {
  shareEditId = '';
  createdShareLink = '';
  document.getElementById('shareSuffixInput').value = '';
  document.getElementById('shareFormGrid').style.display = shareManagerMode ? 'none' : '';
  document.getElementById('shareCreateBtn').style.display = shareManagerMode ? 'none' : '';
  if (shareManagerMode) {
    shareTargetPathValue = '';
    document.getElementById('shareTargetPath').textContent = '全部文件和目录的分享';
  }
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const clearPassword = document.getElementById('shareClearPasswordInput');
  const clearLabel = document.getElementById('shareClearPasswordLabel');
  const hint = document.getElementById('sharePasswordHint');
  const result = document.getElementById('shareResult');
  const linkInput = document.getElementById('shareLinkInput');
  const btn = document.getElementById('shareCreateBtn');
  const newBtn = document.getElementById('shareNewBtn');
  if (password) {
    password.value = '';
    password.placeholder = '留空表示无需密码';
  }
  if (days) days.value = '';
  if (maxAccess) maxAccess.value = '';
  if (clearPassword) clearPassword.checked = false;
  if (clearLabel) clearLabel.style.display = 'none';
  if (hint) hint.textContent = '创建新分享时留空表示无需密码';
  if (result) result.classList.remove('open');
  if (linkInput) linkInput.value = '';
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '<span class="material-icons-round">ios_share</span> 创建分享';
  }
  if (newBtn) newBtn.style.display = 'none';
  renderShareRecords(shareRecordsCache);
}
function daysFromExpiresAt(expiresAt) {
  if (!expiresAt) return '';
  const diff = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '0';
  return String(Math.max(1, Math.ceil(diff / 86400000)));
}
async function submitShareForm() {
  if (!shareTargetPathValue) return;
  const password = document.getElementById('sharePasswordInput')?.value || '';
  const daysRaw = document.getElementById('shareDaysInput')?.value || '';
  const maxRaw = document.getElementById('shareMaxAccessInput')?.value || '';
  const clearPassword = !!document.getElementById('shareClearPasswordInput')?.checked;
  const days = Number(String(daysRaw).trim() || 0);
  const maxAccesses = Number(String(maxRaw).trim() || 0);
  if (!Number.isFinite(days) || days < 0) { showSnackbar('有效天数格式不正确'); return; }
  if (!Number.isInteger(maxAccesses) || maxAccesses < 0) { showSnackbar('访问次数格式不正确'); return; }

  const btn = document.getElementById('shareCreateBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons-round">sync</span> ' + (shareEditId ? '保存中...' : '创建中...');
  }
  try {
    const body = {
      path: shareTargetPathValue,
      suffix: document.getElementById('shareSuffixInput').value.trim(),
      ttlSeconds: days > 0 ? Math.round(days * 86400) : 0,
      maxAccesses
    };
    if (shareEditId) {
      const original = shareRecordsCache.find(item => item.id === shareEditId);
      if (original && daysRaw === daysFromExpiresAt(original.expiresAt)) {
        delete body.ttlSeconds;
      }
      body.id = shareEditId;
      body.passwordMode = clearPassword ? 'clear' : (password ? 'set' : 'keep');
      if (password) body.password = password;
    } else {
      body.password = password;
    }
    const res = await fetch(shareEditId ? '/api/shares?id=' + encodeURIComponent(shareEditId) : '/api/shares', {
      method: shareEditId ? 'PUT' : 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.share?.url) throw new Error(data.error || 'share failed');
    createdShareLink = location.origin + data.share.url;
    const linkInput = document.getElementById('shareLinkInput');
    const result = document.getElementById('shareResult');
    if (linkInput) {
      linkInput.value = createdShareLink;
      linkInput.select();
    }
    result?.classList.add('open');
    await navigator.clipboard.writeText(createdShareLink).catch(() => {});
    showSnackbar(shareEditId ? '分享设置已更新' : '分享链接已创建并复制');
    await loadSharesForTarget(shareTargetPathValue, data.share.id);
  } catch (err) {
    showSnackbar((shareEditId ? '更新分享失败：' : '创建分享失败：') + (err.message || '未知错误'));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = shareEditId
        ? '<span class="material-icons-round">save</span> 保存修改'
        : '<span class="material-icons-round">ios_share</span> 创建分享';
    }
  }
}
function copyCreatedShareLink() {
  const link = createdShareLink || document.getElementById('shareLinkInput')?.value || '';
  if (!link) return;
  navigator.clipboard.writeText(link).then(() => showSnackbar('分享链接已复制'));
}
function shareAbsoluteUrl(share) {
  return location.origin + (share?.url || ('/s/' + share?.id));
}
async function copyDownloadLink(url) {
  try {
    await navigator.clipboard.writeText(new URL(url, location.origin).href);
    showSnackbar('下载直链已复制');
  } catch {
    await monoPrompt('复制下载直链', '请手动复制以下链接', new URL(url, location.origin).href);
  }
}
function shareMetaText(share) {
  const expires = share.expiresAt ? ('有效期至 ' + formatDate(share.expiresAt)) : '长期有效';
  const limit = share.maxAccesses ? ('访问 ' + (share.accessCount || 0) + ' / ' + share.maxAccesses + ' 次') : ('已访问 ' + (share.accessCount || 0) + ' 次');
  const pwd = share.hasPassword ? '需要密码' : '无需密码';
  const reasons = { expired: '已过期', access_limit: '访问次数已用完', not_found: '分享不存在' };
  const inactive = share.inactiveReason ? (' · 已失效：' + (reasons[share.inactiveReason] || share.inactiveReason)) : '';
  return pwd + ' · ' + expires + ' · ' + limit + inactive;
}
function renderShareRecords(shares = []) {
  const list = document.getElementById('shareRecords');
  if (!list) return;
  if (!list.dataset.delegated) {
    list.dataset.delegated = '1';
    list.addEventListener('click', function(e) {
      const btn = e.target.closest('[data-share-action]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.shareId || '';
      const action = btn.dataset.shareAction || '';
      if (action === 'copy') copyShareRecordLink(id);
      else if (action === 'markdown') copyShareRecordMarkdown(id);
      else if (action === 'qr') openShareRecordQr(id);
      else if (action === 'download') {
        const share = shareRecordsCache.find(item => item.id === id);
        if (share?.downloadUrl) copyDownloadLink(share.downloadUrl);
      } else if (action === 'edit') editShareRecord(id);
      else if (action === 'refresh') refreshShareRecord(id);
      else if (action === 'delete') deleteShareRecord(id);
    });
  }
  const query = document.getElementById('shareSearchInput')?.value.trim().toLowerCase() || '';
  if (shareManagerMode && query) shares = shares.filter(share => (share.path + ' ' + share.id).toLowerCase().includes(query));
  if (!shares.length) {
    list.innerHTML = '<div class="share-record-empty">暂无分享记录</div>';
    return;
  }
  list.innerHTML = '';
  shares.forEach(share => {
    const row = document.createElement('div');
    row.className = 'share-record-row' + (share.id === shareEditId ? ' editing' : '');

    const top = document.createElement('div');
    top.className = 'share-record-top';
    const icon = document.createElement('span');
    icon.className = 'material-icons-round';
    icon.textContent = share.hasPassword ? 'lock' : 'link';
    const url = document.createElement('div');
    url.className = 'share-record-url';
    url.title = shareAbsoluteUrl(share);
    url.textContent = shareAbsoluteUrl(share);
    top.append(icon, url);

    const meta = document.createElement('div');
    meta.className = 'share-record-meta';
    meta.textContent = (share.targetType === 'folder' ? '目录：' : '文件：') + share.path + ' · ' + shareMetaText(share);

    const actions = document.createElement('div');
    actions.className = 'share-record-actions';
    const actionDefs = [
      ['content_copy', '复制', 'copy'],
      ['code', 'Markdown', 'markdown'],
      ['qr_code', '二维码', 'qr'],
      ['drive_file_rename_outline', '编辑', 'edit'],
      ['refresh', '刷新链接', 'refresh'],
      ['link_off', '取消分享', 'delete']
    ];
    if (share.downloadUrl) actionDefs.splice(1, 0, ['download', '复制下载直链', 'download']);
    actionDefs.forEach(([iconName, label, action]) => {
      const btn = document.createElement('button');
      btn.className = 'btn-outlined';
      btn.type = 'button';
      btn.dataset.shareAction = action;
      btn.dataset.shareId = share.id;
      btn.innerHTML = '<span class="material-icons-round">' + iconName + '</span> ' + label;
      actions.appendChild(btn);
    });

    row.append(top, meta, actions);
    list.appendChild(row);
  });
}
async function loadSharesForTarget(path, highlightId = '') {
  const sequence = ++shareLoadSequence;
  const list = document.getElementById('shareRecords');
  if (list) list.innerHTML = '<div class="share-record-empty">正在加载分享记录...</div>';
  try {
    const res = await fetch('/api/shares?path=' + encodeURIComponent(shareManagerMode ? '' : (path || '')));
    const data = await res.json().catch(() => ({}));
    if (sequence !== shareLoadSequence) return;
    if (!res.ok) throw new Error(data.error || 'load shares failed');
    shareRecordsCache = Array.isArray(data.shares) ? data.shares : [];
    if (highlightId) editShareRecord(highlightId);
    else renderShareRecords(shareRecordsCache);
  } catch (err) {
    if (sequence !== shareLoadSequence) return;
    if (list) list.innerHTML = '<div class="share-record-empty">分享记录加载失败</div>';
  }
}
function copyShareRecordLink(id) {
  const share = shareRecordsCache.find(item => item.id === id);
  if (!share) return;
  navigator.clipboard.writeText(shareAbsoluteUrl(share)).then(() => showSnackbar('分享链接已复制'));
}
function editShareRecord(id) {
  const share = shareRecordsCache.find(item => item.id === id);
  if (!share) return;
  shareEditId = id;
  shareTargetPathValue = share.path;
  document.getElementById('shareTargetPath').textContent = share.path;
  document.getElementById('shareSuffixInput').value = share.id;
  document.getElementById('shareFormGrid').style.display = '';
  document.getElementById('shareCreateBtn').style.display = '';
  createdShareLink = shareAbsoluteUrl(share);
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const clearPassword = document.getElementById('shareClearPasswordInput');
  const clearLabel = document.getElementById('shareClearPasswordLabel');
  const hint = document.getElementById('sharePasswordHint');
  const linkInput = document.getElementById('shareLinkInput');
  const result = document.getElementById('shareResult');
  const btn = document.getElementById('shareCreateBtn');
  const newBtn = document.getElementById('shareNewBtn');
  if (password) {
    password.value = '';
    password.placeholder = share.hasPassword ? '留空则保留原密码' : '输入新密码';
  }
  if (days) days.value = daysFromExpiresAt(share.expiresAt);
  if (maxAccess) maxAccess.value = share.maxAccesses || '';
  if (clearPassword) clearPassword.checked = false;
  if (clearLabel) clearLabel.style.display = share.hasPassword ? 'flex' : 'none';
  if (hint) hint.textContent = '编辑分享时，密码留空表示保持不变';
  if (linkInput) linkInput.value = createdShareLink;
  result?.classList.add('open');
  if (btn) btn.innerHTML = '<span class="material-icons-round">save</span> 保存修改';
  if (newBtn) {
    newBtn.style.display = '';
    newBtn.textContent = shareManagerMode ? '返回全部分享' : '新建分享';
  }
  renderShareRecords(shareRecordsCache);
}
async function deleteShareRecord(id) {
  const btnShare = shareRecordsCache.find(item => item.id === id);
  if (!btnShare) return;
  try {
    const res = await fetch('/api/shares?id=' + encodeURIComponent(id), { method: 'DELETE', headers: CSRF_HEADER });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'delete failed');
    if (shareEditId === id) resetShareForm();
    showSnackbar('分享已取消');
    await loadSharesForTarget(shareTargetPathValue);
  } catch (err) {
    showSnackbar('取消分享失败：' + (err.message || '未知错误'));
  }
}
async function refreshShareRecord(id) {
  try {
    const res = await fetch('/api/shares/refresh', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ id })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.share?.url) throw new Error(data.error || 'refresh failed');
    createdShareLink = shareAbsoluteUrl(data.share);
    const linkInput = document.getElementById('shareLinkInput');
    const result = document.getElementById('shareResult');
    if (linkInput) linkInput.value = createdShareLink;
    result?.classList.add('open');
    await navigator.clipboard.writeText(createdShareLink).catch(() => {});
    shareEditId = data.share.id;
    showSnackbar('分享链接已刷新并复制');
    await loadSharesForTarget(shareTargetPathValue, data.share.id);
  } catch (err) {
    showSnackbar('刷新链接失败：' + (err.message || '未知错误'));
  }
}
function selectedPathFromName(name) {
  return currentPath ? currentPath + '/' + name : name;
}
async function createShareForPath(path) {
  openShareModal(path);
}
function shareSelected() {
  if (selectedFiles.size !== 1) { showSnackbar('请选择一个文件或目录再分享'); return; }
  createShareForPath(selectedPathFromName([...selectedFiles][0]));
}
function ctxShare() {
  if (!ctxTarget) return;
  createShareForPath(selectedPathFromName(ctxTarget));
}
async function ctxDelete() {
  if (!ctxTarget) return;
  if (!await monoConfirm('确认删除', '确定删除 "' + ctxTarget + '"？删除后将无法恢复。', { danger: true, okText: '删除' })) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  fetch('/api/delete?path=' + encodeURIComponent(path), { method: 'DELETE', headers: CSRF_HEADER })
    .then(r => r.ok ? (showSnackbar('已删除'), navigateToPath(currentPath, false)) : showSnackbar('删除失败'));
}

// ── Upload ──
function openUpload() { document.getElementById('uploadModal')?.classList.add('open'); }
function closeUpload() { document.getElementById('uploadModal')?.classList.remove('open'); }
function openNewFolder() { document.getElementById('newFolderModal')?.classList.add('open'); setTimeout(() => document.getElementById('folderNameInput')?.focus(), 100); }
function closeNewFolder() { document.getElementById('newFolderModal')?.classList.remove('open'); }

function handleDrop(e) {
  e.preventDefault();
  document.querySelector('.upload-zone')?.classList.remove('drag-over');
  uploadFiles(e.dataTransfer.files);
}
function handleDragOver(e) { e.preventDefault(); document.querySelector('.upload-zone')?.classList.add('drag-over'); }
function handleDragLeave() { document.querySelector('.upload-zone')?.classList.remove('drag-over'); }
function handleFileInput(e) { uploadFiles(e.target.files); }

const DIRECT_UPLOAD_LIMIT = 512 * 1024; // 512 KB - 小于此大小的文件直传主 R2，大于则走分布式存储
const MULTIPART_DEFAULT_CHUNK = 32 * 1024 * 1024;
const MULTIPART_MAX_CHUNK = 90 * 1024 * 1024;
const MULTIPART_MAX_PARTS = 10000;

function uploadFiles(files) {
  if (!files.length) return;
  const list = document.getElementById('progressList');
  if (list) list.innerHTML = '';
  const tasks = [...files].map(file => {
    const item = document.createElement('div'); item.className = 'progress-item';
    const nameRow = document.createElement('div'); nameRow.className = 'progress-item-name';
    const nameSpan = document.createElement('span'); nameSpan.textContent = file.name;
    const pctSpan = document.createElement('span'); pctSpan.textContent = '0%';
    nameRow.append(nameSpan, pctSpan);
    const bar = document.createElement('div'); bar.className = 'progress-bar';
    const fill = document.createElement('div'); fill.className = 'progress-fill'; fill.style.width = '0%';
    bar.append(fill); item.append(nameRow, bar);
    if (list) list.append(item);

    const relName = (file.webkitRelativePath && file.webkitRelativePath.includes('/')) ? file.webkitRelativePath.split('/').filter(Boolean).join('/') : file.name;
    const path = currentPath ? currentPath + '/' + relName : relName;
    return uploadSingleFile(file, path, fill, pctSpan);
  });

  Promise.allSettled(tasks).then(results => {
    const failed = results.filter(result => result.status === 'rejected');
    if (failed.length) {
      const message = failed[0].reason?.message || '上传失败';
      showSnackbar(failed.length + ' 个文件上传失败：' + message);
      return;
    }
    showSnackbar('上传完成');
    navigateToPath(currentPath, false);
  });
}

function uploadSingleFile(file, path, fill, pctSpan) {
  if (file.size <= DIRECT_UPLOAD_LIMIT) {
    return uploadDirect(file, path, fill, pctSpan);
  }
  // 优先走分布式存储，失败时给出明确提示再回退到 R2 分片上传
  return uploadDistributed(file, path, fill, pctSpan)
    .catch(err => {
      console.warn('[分布式上传失败，回退到主 R2 分片上传]', err?.message || err);
      showSnackbar('分布式存储不可用，使用主 R2 上传', '', null);
      return uploadMultipart(file, path, fill, pctSpan);
    });
}

function uploadErrorMessage(xhr, fallback = 'upload failed') {
  const text = xhr.responseText || '';
  if (!text) return fallback;
  try {
    const data = JSON.parse(text);
    return data.error || data.message || fallback;
  } catch {
    return text.slice(0, 200) || fallback;
  }
}

async function fetchErrorMessage(res, fallback) {
  const text = await res.text().catch(() => '');
  if (!text) return fallback;
  try {
    const data = JSON.parse(text);
    return data.error || data.message || fallback;
  } catch {
    return text.slice(0, 200) || fallback;
  }
}

function uploadDirect(file, path, fill, pctSpan) {
  return new Promise((resolve, reject) => {
    const speedOf = trackTransferSpeed();
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload?path=' + encodeURIComponent(path));
    xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        const pct = Math.round(e.loaded / e.total * 100);
        fill.style.width = pct + '%'; pctSpan.textContent = formatTransferStats(e.loaded, e.total, speedOf(e.loaded, e.loaded >= e.total), false);
      }
    };
    xhr.onload = () => {
      if (xhr.status === 200) {
        fill.classList.add('done'); pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true); resolve();
      } else {
        fill.classList.add('error'); pctSpan.textContent = '✗'; reject(new Error(uploadErrorMessage(xhr)));
      }
    };
    xhr.onerror = () => {
      fill.classList.add('error'); pctSpan.textContent = '✗'; reject(new Error('upload failed'));
    };
    xhr.send(file);
  });
}

async function uploadMultipart(file, path, fill, pctSpan) {
  const chunkSize = Math.min(MULTIPART_MAX_CHUNK, Math.max(MULTIPART_DEFAULT_CHUNK, Math.ceil(file.size / MULTIPART_MAX_PARTS)));
  const totalParts = Math.ceil(file.size / chunkSize);
  if (totalParts > MULTIPART_MAX_PARTS) {
    fill.classList.add('error'); pctSpan.textContent = '文件过大';
    throw new Error('too many multipart chunks');
  }

  let uploadId = '';
  const parts = [];
  let uploadedBytes = 0;
  const speedOf = trackTransferSpeed();

  try {
    const initRes = await fetch('/api/multipart/init', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path, contentType: file.type || '' })
    });
    if (!initRes.ok) throw new Error(await fetchErrorMessage(initRes, 'multipart init failed'));
    const initData = await initRes.json();
    uploadId = initData.uploadId;

    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
      const start = (partNumber - 1) * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);
      const part = await uploadMultipartPart(path, uploadId, partNumber, chunk, loaded => {
        const pct = Math.min(99, Math.round((uploadedBytes + loaded) / file.size * 100));
        fill.style.width = pct + '%';
        const current = uploadedBytes + loaded;
        pctSpan.textContent = formatTransferStats(current, file.size, speedOf(current, current >= file.size), false);
      });
      uploadedBytes += chunk.size;
      parts.push(part);
    }

    const completeRes = await fetch('/api/multipart/complete', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path, uploadId, parts })
    });
    if (!completeRes.ok) throw new Error(await fetchErrorMessage(completeRes, 'multipart complete failed'));
    fill.style.width = '100%';
    fill.classList.add('done');
    pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true);
  } catch (err) {
    if (uploadId) {
      fetch('/api/multipart/abort', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ path, uploadId })
      }).catch(() => {});
    }
    fill.classList.add('error');
    pctSpan.textContent = '✗';
    throw err;
  }
}

function uploadMultipartPart(path, uploadId, partNumber, chunk, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = '/api/multipart/part?path=' + encodeURIComponent(path)
      + '&uploadId=' + encodeURIComponent(uploadId)
      + '&partNumber=' + partNumber;
    xhr.open('POST', url);
    xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (xhr.status !== 200) {
        reject(new Error(uploadErrorMessage(xhr, 'multipart part failed')));
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch (err) {
        reject(err);
      }
    };
    xhr.onerror = () => reject(new Error('multipart part failed'));
    xhr.send(chunk);
  });
}

async function uploadDistributed(file, path, fill, pctSpan) {
  const chunkSize = Math.min(MULTIPART_MAX_CHUNK, Math.max(MULTIPART_DEFAULT_CHUNK, Math.ceil(file.size / MULTIPART_MAX_PARTS)));
  const totalParts = Math.ceil(file.size / chunkSize);
  if (totalParts > MULTIPART_MAX_PARTS) throw new Error('too many distributed chunks');

  const initRes = await fetch('/api/distributed/init', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      path,
      size: file.size,
      contentType: file.type || '',
      chunkSize,
      parts: totalParts
    })
  });
  if (!initRes.ok) {
    const errMsg = await fetchErrorMessage(initRes, '分布式存储不可用');
    throw new Error(errMsg + (initRes.status === 409 ? '（文件过小）' : ''));
  }
  const session = await initRes.json();
  const sessionId = session.sessionId;
  const speedOf = trackTransferSpeed();

  // 打印分片分布情况到控制台，便于确认是否真正分布
  if (session.distribution && session.distribution.length > 0) {
    const totalBytes = session.distribution.reduce((s, d) => s + d.bytes, 0);
    console.log('[分布式存储] 分片分布 (' + formatSize(totalBytes) + ')：',
      session.distribution.map(d => d.nodeName + ': ' + d.parts + ' 个分片, ' + formatSize(d.bytes)).join(' | '));
  }

  let uploadedBytes = 0;
  try {
    for (let index = 0; index < totalParts; index++) {
      const partInfo = session.parts[index];
      const start = index * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);
      await uploadDistributedPart(partInfo, chunk, loaded => {
        const pct = Math.min(99, Math.round((uploadedBytes + loaded) / file.size * 100));
        fill.style.width = pct + '%';
        const current = uploadedBytes + loaded;
        pctSpan.textContent = formatTransferStats(current, file.size, speedOf(current, current >= file.size), false);
      });
      uploadedBytes += chunk.size;
    }

    const completeRes = await fetch('/api/distributed/complete', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ sessionId })
    });
    if (!completeRes.ok) throw new Error(await fetchErrorMessage(completeRes, 'distributed complete failed'));
    fill.style.width = '100%';
    fill.classList.add('done');
    pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true);
  } catch (err) {
    if (sessionId) {
      await fetch('/api/distributed/abort', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ sessionId })
      }).catch(() => {});
    }
    throw err;
  }
}

function uploadDistributedPart(partInfo, chunk, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', partInfo.uploadUrl);
    if (String(partInfo.uploadUrl || '').startsWith('/')) xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    if (partInfo.token) xhr.setRequestHeader('Authorization', 'Bearer ' + partInfo.token);
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error('分片 ' + (partInfo.partNumber || '?') + ' 上传失败 (HTTP ' + xhr.status + ')：' + (xhr.responseText || '').slice(0, 120)));
    };
    xhr.onerror = () => reject(new Error('分片 ' + (partInfo.partNumber || '?') + ' 网络错误：' + partInfo.uploadUrl));
    xhr.send(chunk);
  });
}

function openStorageNodes() {
  document.getElementById('storageNodesModal')?.classList.add('open');
  backToNodeList();
  loadStorageNodes();
}
function closeStorageNodes() {
  document.getElementById('storageNodesModal')?.classList.remove('open');
  // Reset R2 file viewer state
  backToNodeList();
}
async function loadStorageNodes() {
  const list = document.getElementById('storageNodeList');
  if (!list) return;
  list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">加载中...</div></div></div>';
  try {
    const res = await fetch('/api/storage-nodes');
    // 尝试解析 JSON，如果响应不是 JSON（如 Worker 崩溃返回的 HTML），则优雅降级
    let data;
    try {
      data = await res.json();
    } catch {
      // 响应不是有效 JSON，可能服务器出错
      if (list) list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">服务器响应异常，请刷新页面重试</div></div></div>';
      return;
    }
    if (!res.ok) {
      throw new Error(data?.error || 'HTTP ' + res.status);
    }
    const externalNodes = Array.isArray(data?.nodes) ? data.nodes : [];
    // Always include main account as the first node
    const allNodes = [
      { id: 'main', name: '主控账号', url: '本地 R2 存储桶', enabled: true },
      ...externalNodes
    ];
    renderStorageNodes(allNodes);
  } catch (err) {
    console.warn('loadStorageNodes failed:', err?.message || err);
    if (list) list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">加载失败：' + escapeHtml((err?.message || '网络错误').slice(0, 40)) + '</div></div></div>';
  }
}
function renderStorageNodes(nodes) {
  const list = document.getElementById('storageNodeList');
  if (!list) return;
  if (!nodes.length) {
    list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">暂无存储节点，大于 512KB 的文件将分布到外部节点</div></div></div>';
    return;
  }
  list.innerHTML = '';
  nodes.forEach(node => {
    const isMain = node.id === 'main';
    const row = document.createElement('div');
    row.className = 'node-row';
    const main = document.createElement('div');
    main.className = 'node-row-main';
    const title = document.createElement('div');
    title.className = 'node-row-title';
    title.textContent = node.name || node.id || '';
    const sub = document.createElement('div');
    sub.className = 'node-row-sub';
    sub.textContent = isMain ? '本地 R2 存储桶' : ((node.url || '') + ' \u00B7 ' + (node.enabled !== false ? '启用' : '停用'));
    main.append(title, sub);

    const viewBtn = document.createElement('button');
    viewBtn.className = 'icon-btn';
    viewBtn.title = '查看R2文件';
    viewBtn.innerHTML = '<span class="material-icons-round">folder_open</span>';
    viewBtn.addEventListener('click', function() {
      viewNodeR2Files(node.id, node.name || node.id);
    });

    row.append(main, viewBtn);

    // Only add test/delete for external nodes
    if (!isMain) {
      const testBtn = document.createElement('button');
      testBtn.className = 'icon-btn';
      testBtn.title = '测试';
      testBtn.innerHTML = '<span class="material-icons-round">network_check</span>';
      testBtn.addEventListener('click', function() {
        testStorageNode(node.id);
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn';
      delBtn.title = '删除';
      delBtn.innerHTML = '<span class="material-icons-round">delete_outline</span>';
      delBtn.addEventListener('click', function() {
        deleteStorageNode(node.id);
      });

      row.append(testBtn, delBtn);
    }

    list.appendChild(row);
  });
}
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
async function saveStorageNode() {
  const name = document.getElementById('nodeNameInput')?.value?.trim();
  const url = document.getElementById('nodeUrlInput')?.value?.trim();
  const token = document.getElementById('nodeTokenInput')?.value?.trim();
  if (!name || !url || !token) { showSnackbar('请填写节点名称、地址和密钥'); return; }
  const res = await fetch('/api/storage-nodes', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ name, url, token })
  });
  if (!res.ok) { showSnackbar('保存节点失败'); return; }
  document.getElementById('nodeNameInput').value = '';
  document.getElementById('nodeUrlInput').value = '';
  document.getElementById('nodeTokenInput').value = '';
  showSnackbar('节点已保存');
  loadStorageNodes();
}
async function deleteStorageNode(id) {
  if (!await monoConfirm('删除存储节点', '确定移除这个存储节点配置？', { danger: true, okText: '删除' })) return;
  const res = await fetch('/api/storage-nodes?id=' + encodeURIComponent(id), { method: 'DELETE', headers: CSRF_HEADER });
  showSnackbar(res.ok ? '节点已删除' : '删除节点失败');
  loadStorageNodes();
}
async function testStorageNode(id) {
  const res = await fetch('/api/storage-nodes/test?id=' + encodeURIComponent(id), { method: 'POST', headers: CSRF_HEADER });
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    showSnackbar('节点正常，容量 ' + formatSize(data.used || 0) + ' / ' + formatSize(data.total || STORAGE_TOTAL));
  } else if (data.ping && data.storage === false) {
    showSnackbar('节点可连接，但容量接口不可用，请更新节点 Worker');
  } else {
    showSnackbar('节点连接失败');
  }
}

// ── R2 File Viewer ──
let r2fileViewNodeId = '';
let r2fileViewNodeName = '';
let r2fileCursor = null;
let r2fileTruncated = false;
let r2fileAllObjects = [];

function viewNodeR2Files(nodeId, nodeName) {
  r2fileViewNodeId = nodeId;
  r2fileViewNodeName = nodeName;
  r2fileCursor = null;
  r2fileTruncated = false;
  r2fileAllObjects = [];

  // Show R2 file view, hide node list and form
  const nodeList = document.getElementById('storageNodeList');
  const nodeForm = document.querySelector('.node-form-grid');
  const r2fileView = document.getElementById('r2fileView');
  const r2fileTitle = document.getElementById('r2fileTitle');

  if (nodeList) nodeList.style.display = 'none';
  if (nodeForm) nodeForm.style.display = 'none';
  if (r2fileView) r2fileView.classList.add('open');
  if (r2fileTitle) r2fileTitle.textContent = 'R2 文件 — ' + escapeHtml(nodeName);

  document.getElementById('r2fileList').innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center">加载中...</div>';
  document.getElementById('r2fileStats').textContent = '';
  document.getElementById('r2fileLoadMore').style.display = 'none';

  loadNodeR2Files();
}

function backToNodeList() {
  const nodeList = document.getElementById('storageNodeList');
  const nodeForm = document.querySelector('.node-form-grid');
  const r2fileView = document.getElementById('r2fileView');

  if (nodeList) nodeList.style.display = '';
  if (nodeForm) nodeForm.style.display = '';
  if (r2fileView) r2fileView.classList.remove('open');

  r2fileViewNodeId = '';
  r2fileViewNodeName = '';
  r2fileCursor = null;
  r2fileAllObjects = [];
}

async function loadNodeR2Files() {
  const list = document.getElementById('r2fileList');
  const stats = document.getElementById('r2fileStats');
  const loadMore = document.getElementById('r2fileLoadMore');
  const loadBtn = document.getElementById('r2fileLoadBtn');
  if (!list) return;

  if (!r2fileCursor) {
    list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center"><span class="material-icons-round" style="animation:spin 1s linear infinite;display:block;margin:0 auto 8px">sync</span>正在获取文件列表...</div>';
  } else {
    if (loadBtn) { loadBtn.disabled = true; loadBtn.textContent = '加载中...'; }
  }

  try {
    const params = new URLSearchParams();
    params.set('id', r2fileViewNodeId);
    params.set('limit', '100');
    if (r2fileCursor) params.set('cursor', r2fileCursor);
    const res = await fetch('/api/storage-nodes/r2-files?' + params.toString());
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);

    const objects = Array.isArray(data.objects) ? data.objects : [];
    r2fileTruncated = !!data.truncated;
    r2fileCursor = data.cursor || null;

    if (!r2fileAllObjects.length) {
      r2fileAllObjects = objects;
    } else {
      r2fileAllObjects = r2fileAllObjects.concat(objects);
    }

    const totalSize = r2fileAllObjects.reduce((sum, o) => sum + (o.size || 0), 0);
    if (stats) {
      stats.textContent = '共 ' + r2fileAllObjects.length + ' 个对象，总大小 ' + formatSize(totalSize) +
        (r2fileTruncated ? '（还有更多...）' : '');
    }

    renderNodeR2Files(r2fileAllObjects);

    if (loadMore) {
      loadMore.style.display = r2fileTruncated ? '' : 'none';
    }
  } catch (err) {
    if (list) list.innerHTML = '<div style="padding:16px;color:var(--error);text-align:center">加载失败：' + escapeHtml(err.message || '未知错误') + '</div>';
  } finally {
    if (loadBtn) { loadBtn.disabled = false; loadBtn.textContent = '加载更多...'; }
  }
}

function renderNodeR2Files(objects) {
  const list = document.getElementById('r2fileList');
  if (!list) return;

  if (!objects.length) {
    list.innerHTML = '<div style="padding:24px;color:var(--on-surface-variant);text-align:center">此节点暂无 R2 对象</div>';
    return;
  }

  list.innerHTML = objects.map(function(o) {
    return '<div class="r2file-row">' +
      '<span class="r2file-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
      '<span class="r2file-size">' + formatSize(o.size) + '</span>' +
      '</div>';
  }).join('');
}

function createFolder() {
  const name = document.getElementById('folderNameInput')?.value?.trim();
  if (!name) return;
  const path = currentPath ? currentPath + '/' + name : name;
  fetch('/api/mkdir', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({path}) })
    .then(r => r.ok ? (showSnackbar('文件夹已创建'), navigateToPath(currentPath, false)) : showSnackbar('创建失败'));
}

// ── Sort ──
function sortTable(by) {
  if (sortBy === by) sortDir *= -1; else { sortBy = by; sortDir = 1; }
  const tbody = document.querySelector('.file-list tbody');
  if (!tbody) return;
  const rows = [...tbody.querySelectorAll('tr')];
  rows.sort((a, b) => {
    const aVal = a.dataset[by] || ''; const bVal = b.dataset[by] || '';
    if (by === 'size') return (parseInt(aVal) - parseInt(bVal)) * sortDir;
    return aVal.localeCompare(bVal, 'zh-CN') * sortDir;
  });
  rows.forEach(r => tbody.append(r));
}

// ── UI Settings / Custom Background ──
function applyUiTheme(theme) {
  const value = normalizeMonoTheme(theme);
  applyMonoTheme(value, true);
}
function clampInt(val, min, max, fallback) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
function applyUiAppearance(cardOpacity, bgVeil, persist = true) {
  const co = clampInt(cardOpacity, 20, 100, 92);
  const bv = clampInt(bgVeil, 0, 85, 0);
  const h = document.documentElement;
  h.style.setProperty('--ui-card-alpha', (co / 100).toFixed(2));
  h.style.setProperty('--ui-card-blur', co < 96 ? '12px' : '0px');
  h.style.setProperty('--bg-veil-alpha', (bv / 100).toFixed(2));
  if (co < 80) h.setAttribute('data-translucent', '1');
  else h.removeAttribute('data-translucent');
  if (persist) {
    try {
      localStorage.setItem('uiCardOpacity', String(co));
      localStorage.setItem('uiBgVeil', String(bv));
    } catch (_) {}
  }
  const coSlider = document.getElementById('cardOpacitySlider');
  const coVal = document.getElementById('cardOpacityValue');
  if (coSlider) coSlider.value = String(co);
  if (coVal) coVal.textContent = co + '%';
  const bvSlider = document.getElementById('bgVeilSlider');
  const bvVal = document.getElementById('bgVeilValue');
  if (bvSlider) bvSlider.value = String(bv);
  if (bvVal) bvVal.textContent = bv === 0 ? '0%（原图）' : bv + '%';
}
function getUiAppearanceState() {
  return {
    cardOpacity: clampInt(document.getElementById('cardOpacitySlider')?.value ?? localStorage.getItem('uiCardOpacity'), 20, 100, 92),
    bgVeil: clampInt(document.getElementById('bgVeilSlider')?.value ?? localStorage.getItem('uiBgVeil'), 0, 85, 0)
  };
}
function handleAppearanceInput() {
  const { cardOpacity, bgVeil } = getUiAppearanceState();
  applyUiAppearance(cardOpacity, bgVeil, true);
}
async function saveUiAppearance() {
  const { cardOpacity, bgVeil } = getUiAppearanceState();
  applyUiAppearance(cardOpacity, bgVeil, true);
  try {
    await fetch('/api/ui-settings', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({ theme: getCurrentMonoTheme(), cardOpacity, bgVeil })
    });
    showSnackbar('透明度设置已保存');
  } catch (_) { showSnackbar('透明度已本地生效，服务器保存失败'); }
}
async function resetUiAppearance() {
  applyUiAppearance(92, 0, true);
  await saveUiAppearance();
}
function openSettings() {
  document.getElementById('settingsModal')?.classList.add('open');
  const select = document.getElementById('uiThemeSelect');
  if (select) select.value = getCurrentMonoTheme();
  applyUiAppearance(localStorage.getItem('uiCardOpacity'), localStorage.getItem('uiBgVeil'), false);
  refreshBgPreview();
}
function closeSettings() { document.getElementById('settingsModal')?.classList.remove('open'); }
async function saveUiTheme(theme) {
  const mode = normalizeMonoTheme(theme);
  const { cardOpacity, bgVeil } = getUiAppearanceState();
  animateThemeRipple(null, mode, () => applyMonoTheme(mode, true));
  try {
    await fetch('/api/ui-settings', { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify({ theme: mode, cardOpacity, bgVeil }) });
    showSnackbar('已切换至 ' + MONO_THEME_META[mode].label);
  } catch (_) { showSnackbar('主题已本地切换，服务器保存失败'); }
}
function applyDriveBackgroundUrl(url) {
  if (window.__driveBgObjectUrl && window.__driveBgObjectUrl !== url) { URL.revokeObjectURL(window.__driveBgObjectUrl); window.__driveBgObjectUrl = ''; }
  if (!url) {
    document.body.classList.remove('has-custom-bg');
    document.documentElement.style.removeProperty('--drive-bg-image');
    return;
  }
  document.documentElement.style.setProperty('--drive-bg-image', 'url(' + JSON.stringify(url).slice(1, -1) + ')');
  document.body.classList.add('has-custom-bg');
}
async function clearCachedDriveBackground() {
  localStorage.removeItem('driveBgCacheUrl');
  if ('caches' in window) await caches.delete('r2drive-ui-bg').catch(() => {});
}
async function applyCachedDriveBackground(url) {
  if (!url) { await clearCachedDriveBackground(); applyDriveBackgroundUrl(''); return; }
  const cacheName = 'r2drive-ui-bg';
  const cachedUrl = localStorage.getItem('driveBgCacheUrl');
  try {
    if ('caches' in window) {
      const cache = await caches.open(cacheName);
      let res = cachedUrl === url ? await cache.match(url) : null;
      if (!res) {
        await cache.delete(cachedUrl || url).catch(() => {});
        res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error('background fetch failed');
        await cache.put(url, res.clone());
        localStorage.setItem('driveBgCacheUrl', url);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      applyDriveBackgroundUrl(objectUrl);
      window.__driveBgObjectUrl = objectUrl;
      return;
    }
  } catch (_) {}
  localStorage.setItem('driveBgCacheUrl', url);
  applyDriveBackgroundUrl(url);
}
function refreshBgPreview() {
  const preview = document.getElementById('bgPreview');
  if (!preview) return;
  let src = getComputedStyle(document.documentElement).getPropertyValue('--drive-bg-image').trim();
  if (src.toLowerCase().startsWith('url(') && src.endsWith(')')) src = src.slice(4, -1).trim().replace(/^['"]|['"]$/g, '');
  else src = '';
  if (src && document.body.classList.contains('has-custom-bg')) {
    preview.classList.remove('empty'); preview.style.backgroundImage = 'url(' + JSON.stringify(src).slice(1, -1) + ')'; preview.textContent = '';
  } else {
    preview.classList.add('empty'); preview.style.backgroundImage = ''; preview.textContent = '尚未设置自定义壁纸';
  }
}
async function loadUiSettings() {
  try {
    const res = await fetch('/api/ui-settings');
    if (!res.ok) return;
    const data = await res.json();
    if (data.theme && ['mist', 'twilight', 'midnight'].includes(data.theme) && !localStorage.getItem('monoTheme')) {
      applyMonoTheme(data.theme, false);
    }
    if (typeof data.cardOpacity === 'number' || typeof data.bgVeil === 'number') {
      const localCo = localStorage.getItem('uiCardOpacity');
      const localBv = localStorage.getItem('uiBgVeil');
      applyUiAppearance(
        localCo !== null ? localCo : data.cardOpacity,
        localBv !== null ? localBv : data.bgVeil,
        false
      );
    }
    if (data.driveBackgroundUrl) await applyCachedDriveBackground(data.driveBackgroundUrl + (data.driveBackgroundUrl.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(data.updatedAt || '1'));
    else await applyCachedDriveBackground('');
  } catch (_) {}
}
async function handleBgFileInput(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (!String(file.type || '').startsWith('image/')) { showSnackbar('请选择图片文件'); return; }
  if (file.size > 8 * 1024 * 1024) { showSnackbar('图片不能超过 8MB'); return; }
  showSnackbar('正在上传壁纸...');
  try {
    const res = await fetch('/api/ui-background', { method: 'PUT', headers: Object.assign({ 'Content-Type': file.type || 'image/jpeg' }, CSRF_HEADER), body: file });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, '上传失败'));
    const data = await res.json().catch(() => ({}));
    await clearCachedDriveBackground();
    const url = data.url || '/api/ui-background';
    await applyCachedDriveBackground(url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(data.updatedAt || Date.now()));
    refreshBgPreview();
    showSnackbar('壁纸已更新');
  } catch (err) { showSnackbar('设置壁纸失败：' + (err.message || '未知错误')); }
}
async function clearDriveBackground() {
  if (!await monoConfirm('清除壁纸', '确定清除自定义壁纸并恢复默认单色氛围天空？', { okText: '清除' })) return;
  try {
    const res = await fetch('/api/ui-background', { method: 'DELETE', headers: CSRF_HEADER });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, '清除失败'));
    await clearCachedDriveBackground(); applyDriveBackgroundUrl(''); refreshBgPreview(); showSnackbar('已恢复默认壁纸');
  } catch (err) { showSnackbar('清除壁纸失败：' + (err.message || '未知错误')); }
}

// ── Logout ──
function logout() { fetch('/api/logout', { method: 'POST', headers: CSRF_HEADER }).then(() => location.href = '/login'); }

// ── Version Check ──
const CURRENT_VERSION = '1.4.0';
const CURRENT_VERSION_CODE = 140;
const VERSION_CHECK_URL = 'https://raw.githubusercontent.com/jolin1314joker/R2-Cloud-Drive-Mono/refs/heads/main/version.json';
const VERSION_CHECK_INTERVAL = 30 * 60 * 1000; // 30 minutes between auto checks

async function checkVersionUpdate(force = false) {
  const badge = document.getElementById('versionBadge');
  const tooltipBody = document.getElementById('versionTooltipBody');
  if (!badge || !tooltipBody) return;

  // Skip check if we already checked recently (unless forced)
  const lastCheck = sessionStorage.getItem('r2versionLastCheck');
  if (!force && lastCheck && Date.now() - parseInt(lastCheck) < VERSION_CHECK_INTERVAL) {
    const cached = sessionStorage.getItem('r2versionCached');
    if (cached) {
      try { applyVersionResult(JSON.parse(cached), parseInt(lastCheck)); } catch {/* ignore */}
      return;
    }
  }

  if (tooltipBody) tooltipBody.textContent = '正在检查更新...';

  try {
    const res = await fetch(VERSION_CHECK_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const now = Date.now();
    sessionStorage.setItem('r2versionLastCheck', String(now));
    sessionStorage.setItem('r2versionCached', JSON.stringify(data));
    applyVersionResult(data, now);
  } catch (err) {
    console.warn('[versionCheck] fetch failed:', err.message || err);
    if (tooltipBody) tooltipBody.textContent = '无法获取最新版本信息，请检查网络连接。点击此处重试。';
  }
}

function applyVersionResult(data, checkedAt) {
  const badge = document.getElementById('versionBadge');
  const tooltipBody = document.getElementById('versionTooltipBody');
  const tooltipLink = document.getElementById('versionTooltipLink');

  const latestVersion = data.version || '?';
  const latestCode = Number(data.versionCode || 0);
  const releaseDate = data.releaseDate || '';
  const releaseNotes = data.releaseNotes || '暂无更新说明';
  const downloadUrl = data.downloadUrl || 'https://github.com/jolin1314joker/R2-Cloud-Drive-Mono';

  const agoMin = checkedAt ? Math.max(0, Math.floor((Date.now() - checkedAt) / 60000)) : 0;
  const agoStr = agoMin < 1 ? '刚刚' : (agoMin + ' 分钟前');

  if (latestCode > CURRENT_VERSION_CODE) {
    if (badge) badge.classList.add('show');
    if (tooltipBody) {
      tooltipBody.innerHTML =
        '<span style="color:var(--error);font-weight:600">发现新版本 v' + escapeHtml(latestVersion) + '</span><br>' +
        '当前版本：v' + escapeHtml(CURRENT_VERSION) + '<br>' +
        '发布日期：' + escapeHtml(releaseDate || '未知') + '<br>' +
        '<span style="display:block;margin-top:6px;padding-top:6px;border-top:1px solid var(--outline)">' + escapeHtml(releaseNotes) + '</span>' +
        '<span style="display:block;margin-top:8px;font-size:11px;color:var(--on-surface-variant)">上次检查：' + agoStr + ' · 点击版本号重新检查</span>';
    }
    if (tooltipLink) {
      tooltipLink.href = downloadUrl;
      tooltipLink.textContent = '前往下载最新版本 →';
    }
  } else {
    if (badge) badge.classList.remove('show');
    if (tooltipBody) {
      tooltipBody.innerHTML =
        '<span style="color:var(--success);font-weight:600">已是最新版本</span><br>' +
        '当前版本：v' + escapeHtml(CURRENT_VERSION) + '<br>' +
        '远程版本：v' + escapeHtml(latestVersion) +
        '<span style="display:block;margin-top:6px;font-size:11px;color:var(--on-surface-variant)">上次检查：' + agoStr + ' · 点击版本号重新检查</span>';
    }
    if (tooltipLink) {
      tooltipLink.textContent = '前往 GitHub 查看 →';
    }
  }
}

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  setView(viewMode);
  currentPath = decodeURIComponent(new URLSearchParams(location.search).get('path') || '');
  initDarkMode();
  checkClipboardFromStore();
  updateStorageInfo();
  updateActionBar();
  loadUiSettings();
  checkVersionUpdate();
  // Click version info to force re-check
  document.getElementById('versionInfo')?.addEventListener('click', (e) => {
    e.stopPropagation();
    checkVersionUpdate(true);
  });
  hydrateClientIcons(document.body);
  startIconObserver();
  initGlobalDragDrop();
  initSpaPopstate();
  initVideoThumbnails(document);
});

// ══════════════════════════════════════════════════════════════
// v1.4.0 Enhancements: Inline SVG Hydrator, Custom Dialogs,
// Search/Filter, Unified Sort, Preview Nav, Media Resume,
// Client-side ZIP Packager, Markdown/Local QR, SPA Navigation
// ══════════════════════════════════════════════════════════════

const CLIENT_SVG_PATHS = ${JSON.stringify(SVG_ICON_PATHS)};

function renderClientSvg(name) {
  const p = CLIENT_SVG_PATHS[name] || CLIENT_SVG_PATHS.insert_drive_file;
  return '<svg class="mono-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
}

function hydrateClientIcons(root) {
  if (!root) return;
  const nodes = root.matches && root.matches('.material-icons-round') ? [root] : [...(root.querySelectorAll ? root.querySelectorAll('.material-icons-round') : [])];
  for (const el of nodes) {
    if (el.querySelector('svg')) continue;
    const raw = (el.textContent || el.dataset.icon || '').trim();
    if (!raw || !/^[a-z0-9_]+$/.test(raw)) continue;
    el.dataset.icon = raw;
    el.innerHTML = renderClientSvg(raw);
  }
}

function startIconObserver() {
  if (typeof MutationObserver === 'undefined' || window.__iconObserverStarted) return;
  window.__iconObserverStarted = true;
  const obs = new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === 'characterData' && m.target.parentElement?.classList?.contains('material-icons-round')) {
        hydrateClientIcons(m.target.parentElement);
      } else if (m.type === 'childList') {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1) hydrateClientIcons(n);
          else if (n.nodeType === 3 && m.target?.classList?.contains('material-icons-round')) hydrateClientIcons(m.target);
        }
      }
    }
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
}

// ── Custom Monochrome Confirm / Prompt Dialog ──
let __monoDialogResolve = null;
let __monoDialogMode = 'confirm';

function monoConfirm(title, message, opts = {}) {
  return new Promise(resolve => {
    __monoDialogResolve = resolve;
    __monoDialogMode = 'confirm';
    const modal = document.getElementById('monoDialogModal');
    const titleEl = document.getElementById('monoDialogTitle');
    const msgEl = document.getElementById('monoDialogMsg');
    const inputEl = document.getElementById('monoDialogInput');
    const okBtn = document.getElementById('monoDialogOkBtn');
    const iconEl = document.getElementById('monoDialogIcon');
    if (!modal) { resolve(window.confirm(message)); return; }
    if (titleEl) titleEl.textContent = title || '确认';
    if (msgEl) msgEl.textContent = message || '';
    if (inputEl) inputEl.style.display = 'none';
    if (okBtn) {
      okBtn.textContent = opts.okText || '确定';
      okBtn.classList.toggle('is-danger', Boolean(opts.danger));
    }
    if (iconEl) {
      iconEl.dataset.icon = opts.danger ? 'delete_outline' : 'check_circle';
      iconEl.innerHTML = renderClientSvg(iconEl.dataset.icon);
    }
    modal.classList.add('open');
  });
}

function monoPrompt(title, message, defaultValue = '') {
  return new Promise(resolve => {
    __monoDialogResolve = resolve;
    __monoDialogMode = 'prompt';
    const modal = document.getElementById('monoDialogModal');
    const titleEl = document.getElementById('monoDialogTitle');
    const msgEl = document.getElementById('monoDialogMsg');
    const inputEl = document.getElementById('monoDialogInput');
    const okBtn = document.getElementById('monoDialogOkBtn');
    const iconEl = document.getElementById('monoDialogIcon');
    if (!modal) { resolve(window.prompt(message, defaultValue)); return; }
    if (titleEl) titleEl.textContent = title || '输入';
    if (msgEl) msgEl.textContent = message || '';
    if (inputEl) {
      inputEl.style.display = 'block';
      inputEl.value = defaultValue || '';
      setTimeout(() => { inputEl.focus(); inputEl.select(); }, 60);
    }
    if (okBtn) {
      okBtn.textContent = '确定';
      okBtn.classList.remove('is-danger');
    }
    if (iconEl) {
      iconEl.dataset.icon = 'drive_file_rename_outline';
      iconEl.innerHTML = renderClientSvg('drive_file_rename_outline');
    }
    modal.classList.add('open');
  });
}

function confirmMonoDialog() {
  if (__monoDialogMode === 'prompt') {
    const val = document.getElementById('monoDialogInput')?.value ?? '';
    resolveMonoDialog(val);
  } else {
    resolveMonoDialog(true);
  }
}

function resolveMonoDialog(value) {
  document.getElementById('monoDialogModal')?.classList.remove('open');
  const fn = __monoDialogResolve;
  __monoDialogResolve = null;
  if (fn) fn(__monoDialogMode === 'confirm' ? Boolean(value) : value);
}

// ── Unified Sort (Grid + List) ──
function applySort(by, dir) {
  sortBy = by || 'name';
  sortDir = dir || 1;
  const sel = document.getElementById('sortSelect');
  if (sel) sel.value = sortBy;

  const cmp = (a, b) => {
    const aFolder = a.dataset.folder === '1' ? 0 : 1;
    const bFolder = b.dataset.folder === '1' ? 0 : 1;
    if (aFolder !== bFolder) return aFolder - bFolder;
    if (sortBy === 'size') {
      return ((parseInt(a.dataset.size || '0', 10) || 0) - (parseInt(b.dataset.size || '0', 10) || 0)) * sortDir;
    }
    if (sortBy === 'date') {
      return String(a.dataset.date || '').localeCompare(String(b.dataset.date || '')) * sortDir;
    }
    return String(a.dataset.name || '').localeCompare(String(b.dataset.name || ''), 'zh-CN') * sortDir;
  };

  const grid = document.getElementById('fileGrid');
  if (grid) {
    [...grid.children].sort(cmp).forEach(el => grid.appendChild(el));
  }
  const tbody = document.querySelector('#fileList tbody');
  if (tbody) {
    [...tbody.querySelectorAll('tr')].sort(cmp).forEach(r => tbody.appendChild(r));
  }
}

function toggleSortDir() {
  sortDir = sortDir * -1;
  applySort(sortBy, sortDir);
  showSnackbar(sortDir > 0 ? '已切换为升序' : '已切换为降序');
}

// ── Search & Type Filter (Feature #1) ──
let activeTypeFilter = 'all';
let isGlobalSearchMode = false;

const TYPE_EXT_MAP = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'],
  video: ['mp4', 'webm', 'ogg', 'avi', 'mov', 'mkv'],
  audio: ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus'],
  doc: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'md', 'log', 'js', 'ts', 'py', 'json', 'html', 'css'],
  archive: ['zip', 'tar', 'gz', 'rar', '7z']
};

function matchesTypeFilter(name, isFolder) {
  if (activeTypeFilter === 'all') return true;
  if (isFolder) return false;
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  return (TYPE_EXT_MAP[activeTypeFilter] || []).includes(ext);
}

function setTypeFilter(type) {
  activeTypeFilter = type || 'all';
  document.querySelectorAll('#typeFilterPills .filter-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === activeTypeFilter);
  });
  applyClientFilter();
}

function applyClientFilter() {
  const input = document.getElementById('driveSearchInput');
  const q = (input?.value || '').trim().toLowerCase();
  const clearBtn = document.getElementById('searchClearBtn');
  if (clearBtn) clearBtn.classList.toggle('show', Boolean(q || isGlobalSearchMode));

  const filterEl = (el) => {
    const name = (el.dataset.name || '').toLowerCase();
    const isFolder = el.dataset.folder === '1';
    const okQ = !q || name.includes(q);
    const okT = matchesTypeFilter(el.dataset.name || '', isFolder);
    el.style.display = (okQ && okT) ? '' : 'none';
  };

  document.querySelectorAll('#fileGrid .file-card').forEach(filterEl);
  document.querySelectorAll('#fileList tbody tr').forEach(filterEl);
}

async function runGlobalSearch() {
  const input = document.getElementById('driveSearchInput');
  const q = (input?.value || '').trim();
  if (!q) { clearDriveSearch(); return; }
  showSnackbar('正在全盘搜索 "' + q + '"...');
  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(q));
    if (!res.ok) throw new Error('搜索失败');
    const data = await res.json();
    isGlobalSearchMode = true;
    document.getElementById('searchClearBtn')?.classList.add('show');
    renderDirectoryView([], (data.files || []).map(f => ({
      name: f.path,
      displayName: f.name,
      size: f.size,
      uploaded: f.uploaded,
      isSearchResult: true
    })), currentPath, true);
    showSnackbar('找到 ' + (data.files || []).length + ' 个匹配文件');
  } catch (err) {
    showSnackbar('全盘搜索失败：' + (err.message || '未知错误'));
  }
}

function clearDriveSearch() {
  const input = document.getElementById('driveSearchInput');
  if (input) input.value = '';
  document.getElementById('searchClearBtn')?.classList.remove('show');
  if (isGlobalSearchMode) {
    isGlobalSearchMode = false;
    navigateToPath(currentPath, false);
  } else {
    applyClientFilter();
  }
}

// ── Preview Prev/Next Switching (Feature #2) ──
let previewableFiles = [];
let previewCurrentIdx = -1;

function collectPreviewableFiles() {
  const cards = [...document.querySelectorAll('#fileGrid .file-card')].filter(c => c.dataset.folder !== '1' && c.style.display !== 'none');
  return cards.map(c => {
    const name = c.dataset.name || '';
    const path = c.dataset.fullpath || (currentPath ? currentPath + '/' + name : name);
    return { path, name };
  }).filter(item => getPreviewType(item.name) !== 'other');
}

function updatePreviewNavButtons(path, name) {
  previewableFiles = collectPreviewableFiles();
  previewCurrentIdx = previewableFiles.findIndex(item => item.path === path || item.name === name);
  const prevBtn = document.getElementById('previewPrevBtn');
  const nextBtn = document.getElementById('previewNextBtn');
  const show = previewableFiles.length > 1 && previewCurrentIdx !== -1;
  if (prevBtn) prevBtn.classList.toggle('show', show);
  if (nextBtn) nextBtn.classList.toggle('show', show);
}

function stepPreview(delta) {
  if (!previewableFiles.length || previewCurrentIdx === -1) return;
  previewCurrentIdx = (previewCurrentIdx + delta + previewableFiles.length) % previewableFiles.length;
  const item = previewableFiles[previewCurrentIdx];
  if (item) openPreview(item.path, item.name);
}

// ── Video / Audio Resume Playback (Feature #6) ──
function formatMediaTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function attachMediaResume(el, path) {
  const key = 'mediaPos:' + path;
  let lastSaved = 0;
  el.addEventListener('loadedmetadata', () => {
    try {
      const saved = parseFloat(localStorage.getItem(key) || '0');
      if (saved > 5 && Number.isFinite(el.duration) && saved < el.duration - 5) {
        el.currentTime = saved;
        showSnackbar('已从 ' + formatMediaTime(saved) + ' 继续播放');
      }
    } catch (_) {}
  });
  el.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (now - lastSaved < 2500) return;
    lastSaved = now;
    try {
      if (el.currentTime > 3) localStorage.setItem(key, String(Math.floor(el.currentTime)));
    } catch (_) {}
  });
  el.addEventListener('ended', () => {
    try { localStorage.removeItem(key); } catch (_) {}
  });
}

// ── Global Drag & Drop + Folder Upload ──
function handleFolderInput(e) {
  if (e.target.files && e.target.files.length) {
    uploadFiles(e.target.files);
    e.target.value = '';
  }
}

function initGlobalDragDrop() {
  if (location.pathname !== '/' && location.pathname !== '') return;
  const overlay = document.getElementById('globalDropOverlay');
  if (!overlay) return;
  let depth = 0;
  window.addEventListener('dragenter', e => {
    if (!e.dataTransfer || !e.dataTransfer.types || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    depth++;
    overlay.classList.add('open');
  });
  window.addEventListener('dragover', e => {
    if (!e.dataTransfer || !e.dataTransfer.types || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) overlay.classList.remove('open');
  });
  window.addEventListener('drop', e => {
    depth = 0;
    overlay.classList.remove('open');
    if (e.target && e.target.closest && e.target.closest('.upload-zone')) return;
    const files = e.dataTransfer?.files;
    if (files && files.length) {
      e.preventDefault();
      openUpload();
      uploadFiles(files);
    }
  });
}

// ── Client-Side Pure-JS Multi-File Batch ZIP Packager (Feature #5) ──
const __crcTable = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32Bytes(u8) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = __crcTable[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipBlob(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const data = entry.data;
    const crc = crc32Bytes(data);
    const size = data.length;

    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true);      // STORE (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(lh, 30).set(nameBytes);
    localParts.push(new Uint8Array(lh), data);

    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(ch, 46).set(nameBytes);
    centralParts.push(new Uint8Array(ch));

    offset += 30 + nameBytes.length + size;
  }

  let centralSize = 0;
  for (const p of centralParts) centralSize += p.length;

  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
}

async function downloadSelectedAsZip() {
  if (!selectedFiles.size) { showSnackbar('请先选择要打包下载的文件'); return; }
  const names = [...selectedFiles].filter(name => {
    const el = document.querySelector('#fileGrid .file-card[data-name="' + CSS.escape(name) + '"]');
    return !el || el.dataset.folder !== '1';
  });
  if (!names.length) { showSnackbar('请至少选择一个文件（暂不支持直接打包文件夹）'); return; }
  if (names.length === 1) {
    const p = currentPath ? currentPath + '/' + names[0] : names[0];
    startDownload(p, getFileSizeByName(names[0]));
    return;
  }

  const totalSize = names.reduce((sum, n) => sum + (getFileSizeByName(n) || 0), 0);
  const zipName = 'R2Drive-' + new Date().toISOString().slice(0, 10) + '.zip';
  showDownloadProgress('正在打包 ' + names.length + ' 个文件...', totalSize);

  try {
    const entries = [];
    let loaded = 0;
    const speedTracker = trackTransferSpeed();
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const path = currentPath ? currentPath + '/' + name : name;
      const res = await fetch(downloadUrl(path));
      if (!res.ok) throw new Error('下载失败: ' + name);
      const buf = new Uint8Array(await res.arrayBuffer());
      entries.push({ name, data: buf });
      loaded += buf.length;
      updateDownloadProgress('打包中 (' + (i + 1) + '/' + names.length + ') ' + name, loaded, Math.max(totalSize, loaded), speedTracker(loaded));
    }
    const blob = buildZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = zipName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    finishDownloadProgress(zipName, blob.size, true);
    showSnackbar('已打包下载 ' + names.length + ' 个文件');
  } catch (err) {
    finishDownloadProgress(zipName, totalSize, false);
    showSnackbar('打包失败：' + (err.message || '未知错误'));
  }
}

// ── Markdown Link Copy & Pure-JS Local QR Code (Feature #6) ──
function formatMarkdownLink(name, url) {
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  const isImg = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(ext);
  return (isImg ? '![' : '[') + (name || 'file') + '](' + url + ')';
}

async function copyCreatedShareMarkdown() {
  const url = document.getElementById('shareLinkInput')?.value || '';
  if (!url) return;
  const target = document.getElementById('shareTargetPath')?.textContent || 'file';
  const name = target.split('/').pop() || target;
  await copyDownloadLink(formatMarkdownLink(name, url));
}

async function copyShareRecordMarkdown(id) {
  const share = (shareRecordsCache || []).find(s => s.id === id);
  if (!share) return;
  const name = (share.path || '').split('/').pop() || share.id;
  await copyDownloadLink(formatMarkdownLink(name, shareAbsoluteUrl(share)));
}

function openShareRecordQr(id) {
  const share = (shareRecordsCache || []).find(s => s.id === id);
  if (!share) return;
  const name = (share.path || '').split('/').pop() || share.id;
  openQrModal(shareAbsoluteUrl(share), '分享二维码 · ' + name);
}

// Minimal self-contained QR Code SVG renderer (Version 1-10, Byte mode, ECC L)
const MiniQR = (() => {
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;
  function rsGen(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) { next[j] ^= p[j]; next[j + 1] ^= mul(p[j], EXP[i]); }
      p = next;
    }
    return p;
  }
  function rsRem(data, deg) {
    const g = rsGen(deg), r = new Uint8Array(deg);
    for (const b of data) {
      const f = b ^ r[0];
      r.copyWithin(0, 1); r[deg - 1] = 0;
      if (f) for (let j = 0; j < deg; j++) r[j] ^= mul(g[j + 1], f);
    }
    return r;
  }
  // [version, dataCodewords, ecPerBlock, blocks, alignPositions]
  const SPECS = [
    [1, 19, 7, 1, []], [2, 34, 10, 1, [6, 18]], [3, 55, 15, 1, [6, 22]],
    [4, 80, 20, 1, [6, 26]], [5, 108, 26, 1, [6, 30]], [6, 136, 18, 2, [6, 34]],
    [7, 156, 20, 2, [6, 22, 38]], [8, 194, 24, 2, [6, 24, 42]],
    [9, 232, 30, 2, [6, 26, 46]], [10, 274, 18, 4, [6, 28, 50]]
  ];
  function encode(text) {
    const bytes = new TextEncoder().encode(text);
    let spec = SPECS.find(s => bytes.length + 3 <= s[1]);
    if (!spec) spec = SPECS[SPECS.length - 1];
    const [ver, totalData, ecPer, blocks, aligns] = spec;
    const size = ver * 4 + 17;
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(bytes.length, ver >= 10 ? 16 : 8);
    for (const b of bytes) pushBits(b, 8);
    const capBits = totalData * 8;
    pushBits(0, Math.min(4, Math.max(0, capBits - bits.length)));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pads = [0xEC, 0x11]; let pi = 0;
    while (data.length < totalData) data.push(pads[pi++ & 1]);

    const baseLen = Math.floor(totalData / blocks), extra = totalData % blocks;
    const dBlocks = [], eBlocks = [];
    let pos = 0;
    for (let b = 0; b < blocks; b++) {
      const len = baseLen + (b >= blocks - extra ? 1 : 0);
      const blk = data.slice(pos, pos + len); pos += len;
      dBlocks.push(blk); eBlocks.push(rsRem(blk, ecPer));
    }
    const codewords = [];
    for (let i = 0; i < baseLen + 1; i++) for (const blk of dBlocks) if (i < blk.length) codewords.push(blk[i]);
    for (let i = 0; i < ecPer; i++) for (const blk of eBlocks) codewords.push(blk[i]);

    const m = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
    const set = (r, c, v, fn = 1) => { if (r >= 0 && c >= 0 && r < size && c < size) { m[r][c] = v ? 1 : 0; if (fn) isFunc[r][c] = 1; } };
    const finder = (r, c) => {
      for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(r + dr, c + dc, dark, 1);
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0, 1); set(i, 6, i % 2 === 0, 1); }
    for (const r of aligns) for (const c of aligns) {
      if (isFunc[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, 1);
      }
    }
    set(size - 8, 8, 1, 1);
    for (let i = 0; i < 9; i++) { isFunc[8][i] = 1; isFunc[i][8] = 1; }
    for (let i = 0; i < 8; i++) { isFunc[8][size - 1 - i] = 1; isFunc[size - 1 - i][8] = 1; }
    if (ver >= 7) {
      let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const vb = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = (vb >>> i) & 1;
        set(Math.floor(i / 3), size - 11 + (i % 3), bit, 1);
        set(size - 11 + (i % 3), Math.floor(i / 3), bit, 1);
      }
    }

    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      const up = ((size - 1 - col) >> 1) % 2 === 0;
      for (let step = 0; step < size; step++) {
        const row = up ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (isFunc[row][c]) continue;
          const bit = bitIdx < totalBits ? ((codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1) : 0;
          bitIdx++;
          m[row][c] = bit ^ (((row + c) % 2 === 0) ? 1 : 0); // Mask 0
        }
      }
    }
    // Format bits for ECC L (01) + Mask 0 (000) -> 01000 -> 0x77C4
    const fmt = 0x77C4;
    for (let i = 0; i <= 5; i++) set(8, i, (fmt >>> (14 - i)) & 1, 1);
    set(8, 7, (fmt >>> 8) & 1, 1); set(8, 8, (fmt >>> 7) & 1, 1); set(7, 8, (fmt >>> 6) & 1, 1);
    for (let i = 9; i < 15; i++) set(14 - i, 8, (fmt >>> (14 - i)) & 1, 1);
    for (let i = 0; i < 8; i++) set(8, size - 1 - i, (fmt >>> i) & 1, 1);
    for (let i = 0; i < 7; i++) set(size - 1 - i, 8, (fmt >>> (14 - i)) & 1, 1);
    return m;
  }
  function toSvg(text, px = 216) {
    const m = encode(text);
    const n = m.length, q = 2, total = n + q * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c] === 1) d += 'M' + (c + q) + ',' + (r + q) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + total + ' ' + total + '"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#0B0D12"/></svg>';
  }
  return { toSvg };
})();

let __currentQrUrl = '';
function openQrModal(url, title) {
  if (!url) return;
  __currentQrUrl = url;
  const wrap = document.getElementById('qrCanvasWrap');
  const txt = document.getElementById('qrUrlText');
  const ttl = document.getElementById('qrModalTitle');
  if (ttl) ttl.textContent = title || '分享二维码';
  if (txt) txt.textContent = url;
  if (wrap) wrap.innerHTML = MiniQR.toSvg(url, 216);
  document.getElementById('qrModal')?.classList.add('open');
}
function closeQrModal() { document.getElementById('qrModal')?.classList.remove('open'); }
function copyQrUrl() { if (__currentQrUrl) copyDownloadLink(__currentQrUrl); }

// ── SPA-Style Folder Navigation (No Full Page Reload) ──
function handleSpaLink(event, targetPath) {
  if (event && (event.ctrlKey || event.metaKey || event.shiftKey)) return true;
  if (location.pathname !== '/' && location.pathname !== '') return true;
  if (event) event.preventDefault();
  navigateToPath(targetPath || '', true);
  return false;
}

function initSpaPopstate() {
  if (location.pathname !== '/' && location.pathname !== '') return;
  window.addEventListener('popstate', () => {
    const p = decodeURIComponent(new URLSearchParams(location.search).get('path') || '');
    navigateToPath(p, false);
  });
}

function clientFileIcon(filename) {
  const ext = (String(filename || '').split('.').pop() || '').toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg','bmp','ico','avif'].includes(ext)) return { icon: 'image', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)', isImg: true };
  if (['mp4','webm','ogg','avi','mov','mkv','m4v'].includes(ext)) return { icon: 'movie', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)', isVideo: true };
  if (['mp3','wav','flac','aac','m4a','opus'].includes(ext)) return { icon: 'audio_file', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (['pdf','doc','docx'].includes(ext)) return { icon: 'description', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (['xls','xlsx','csv'].includes(ext)) return { icon: 'table_chart', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (['ppt','pptx'].includes(ext)) return { icon: 'slideshow', color: 'var(--text-primary)', bg: 'var(--surface-subtle)' };
  if (['js','ts','py','java','c','cpp','go','rs','rb','php','html','css','json','xml','yaml','yml'].includes(ext)) return { icon: 'code', color: 'var(--accent-mono)', bg: 'var(--accent-mono-soft)' };
  if (['zip','tar','gz','rar','7z'].includes(ext)) return { icon: 'folder_zip', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
  if (['txt','md','log'].includes(ext)) return { icon: 'article', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
  return { icon: 'insert_drive_file', color: 'var(--text-secondary)', bg: 'var(--surface-subtle)' };
}

function renderBreadcrumbDom(path) {
  const nav = document.querySelector('.breadcrumb');
  if (!nav) return;
  const parts = path ? path.split('/').filter(Boolean) : [];
  let html = '<div class="breadcrumb-item"><a class="breadcrumb-link" href="/" onclick="return handleSpaLink(event, \\'\\')"><span class="material-icons-round" style="font-size:18px;vertical-align:middle">cloud</span> 我的云盘</a></div>';
  parts.forEach((part, i) => {
    const sub = parts.slice(0, i + 1).join('/');
    const isLast = i === parts.length - 1;
    html += '<div class="breadcrumb-item"><span class="material-icons-round breadcrumb-sep">chevron_right</span>' +
      (isLast
        ? '<span class="breadcrumb-current">' + escapeHtml(part) + '</span>'
        : '<a class="breadcrumb-link" href="/?path=' + encodeURIComponent(sub) + '" onclick="return handleSpaLink(event,' + escapeAttr(JSON.stringify(sub)) + ')">' + escapeHtml(part) + '</a>') +
      '</div>';
  });
  nav.innerHTML = html;
  hydrateClientIcons(nav);
}

function renderMediaThumbHtml(fullPath, disp, info, isRow) {
  const url = '/api/download?path=' + encodeURIComponent(fullPath);
  const cls = isRow ? 'file-row-thumb' : 'file-card-thumb';
  if (info.isImg) {
    return '<div class="' + cls + '"><span class="thumb-fallback material-icons-round">image</span>' +
      '<img loading="lazy" decoding="async" src="' + escapeAttr(url) + '" alt="' + escapeAttr(disp) + '" onload="this.classList.add(\\'is-ready\\');this.parentElement.classList.add(\\'thumb-loaded\\')" onerror="this.remove()"></div>';
  }
  if (info.isVideo) {
    const w = isRow ? 80 : 320;
    const h = isRow ? 80 : 180;
    const badgeCls = isRow ? 'video-play-badge is-mini' : 'video-play-badge';
    return '<div class="' + cls + ' is-video" data-video-thumb="' + escapeAttr(url) + '">' +
      '<span class="thumb-fallback material-icons-round">movie</span>' +
      '<video class="video-thumb" muted playsinline preload="none" width="' + w + '" height="' + h + '"></video>' +
      '<span class="' + badgeCls + '"><span class="material-icons-round">play_arrow</span></span></div>';
  }
  return isRow
    ? '<span class="material-icons-round" style="color:' + info.color + ';font-size:22px">' + info.icon + '</span>'
    : '<div class="file-card-icon" style="background:' + info.bg + ';color:' + info.color + '"><span class="material-icons-round" style="font-size:28px">' + info.icon + '</span></div>';
}

function initVideoThumbnails(root) {
  const scope = root || document;
  const targets = scope.querySelectorAll('[data-video-thumb]');
  if (!targets.length) return;
  window.__videoThumbCache = window.__videoThumbCache || new Map();
  const cache = window.__videoThumbCache;

  const toThumbUrl = (url) => {
    const idx = String(url || '').indexOf('/api/download?');
    return idx === -1 ? '' : url.slice(0, idx) + '/api/thumb?' + url.slice(idx + '/api/download?'.length);
  };

  const applyCached = (box, srcUrl) => {
    const oldVid = box.querySelector('video');
    if (oldVid) { oldVid.removeAttribute('src'); oldVid.remove(); }
    box.querySelectorAll('img').forEach(el => el.remove());
    const img = document.createElement('img');
    img.className = 'is-ready';
    img.alt = '';
    img.decoding = 'async';
    img.src = srcUrl;
    box.appendChild(img);
    box.classList.add('thumb-loaded');
  };

  if (!window.__videoThumbQueue) {
    window.__videoThumbQueue = { active: 0, max: 2, list: [] };
  } else {
    window.__videoThumbQueue.max = 2;
  }
  const q = window.__videoThumbQueue;
  const pump = () => {
    while (q.active < q.max && q.list.length > 0) {
      const task = q.list.shift();
      if (!task.box.isConnected) continue;
      q.active++;
      task.run(() => { q.active--; pump(); });
    }
  };

  const extractFrame = (box, url, thumbUrl, done, retried) => {
    const domVid = box.querySelector('video');
    if (domVid) { try { domVid.removeAttribute('src'); domVid.remove(); } catch (_) {} }
    if (!box.isConnected) { done(); return; }
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.setAttribute('playsinline', '');
    let finished = false;
    const finish = (ok) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      vid.onloadeddata = null;
      vid.onseeked = null;
      vid.onerror = null;
      try { vid.removeAttribute('src'); vid.load(); } catch (_) {}
      if (!ok && box.isConnected && !retried) {
        q.list.push({ box, run: (d) => extractFrame(box, url, thumbUrl, d, true) });
      }
      done();
    };
    const timer = setTimeout(() => finish(false), 25000);
    const capture = () => {
      if (!box.isConnected) { finish(false); return; }
      try {
        const vw = vid.videoWidth || 320;
        const vh = vid.videoHeight || 180;
        const tw = Math.min(320, vw);
        const th = Math.max(1, Math.round(tw * vh / vw));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(vid, 0, 0, tw, th);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl && dataUrl.length > 64) {
          cache.set(url, dataUrl);
          applyCached(box, dataUrl);
          if (thumbUrl && canvas.toBlob) {
            try {
              canvas.toBlob((blob) => {
                if (blob && blob.size > 64) {
                  fetch(thumbUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'image/jpeg' },
                    body: blob
                  }).catch(() => {});
                }
              }, 'image/jpeg', 0.72);
            } catch (_) {}
          }
          try { vid.removeAttribute('src'); vid.load(); vid.remove(); } catch (_) {}
          finish(true);
          return;
        }
      } catch (_) {}
      vid.classList.add('is-ready');
      box.classList.add('thumb-loaded');
      finish(true);
    };
    vid.onloadeddata = capture;
    vid.onerror = () => finish(false);
    vid.preload = 'metadata';
    vid.src = url + '#t=0.1';
  };

  const loadWithThumbFirst = (box, url) => {
    const thumbUrl = toThumbUrl(url);
    if (!thumbUrl) {
      q.list.push({ box, run: (done) => extractFrame(box, url, '', done, false) });
      pump();
      return;
    }
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => {
      if (!box.isConnected) return;
      cache.set(url, thumbUrl);
      img.classList.add('is-ready');
      const oldVid = box.querySelector('video');
      if (oldVid) { oldVid.removeAttribute('src'); oldVid.remove(); }
      box.classList.add('thumb-loaded');
    };
    img.onerror = () => {
      img.remove();
      if (!box.isConnected) return;
      q.list.push({ box, run: (done) => extractFrame(box, url, thumbUrl, done, false) });
      pump();
    };
    box.appendChild(img);
    img.src = thumbUrl;
  };

  const io = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const box = entry.target;
      observer.unobserve(box);
      const url = box.getAttribute('data-video-thumb');
      if (!url) continue;
      if (cache.has(url)) {
        applyCached(box, cache.get(url));
        continue;
      }
      loadWithThumbFirst(box, url);
    }
  }, { rootMargin: '200px 0px' });

  for (const el of targets) {
    if (el.dataset.vtObserved) continue;
    el.dataset.vtObserved = '1';
    const url = el.getAttribute('data-video-thumb');
    if (url && cache.has(url)) {
      applyCached(el, cache.get(url));
    } else {
      io.observe(el);
    }
  }
}

function renderDirectoryView(folders, files, targetPath, isSearch) {
  const main = document.querySelector('main.main');
  if (!main) return;
  const isEmpty = folders.length === 0 && files.length === 0;
  let emptyEl = main.querySelector('.empty-state');
  let gridEl = document.getElementById('fileGrid');
  let listWrap = document.getElementById('fileList');

  if (isEmpty) {
    if (gridEl) gridEl.remove();
    if (listWrap) listWrap.remove();
    if (!emptyEl) {
      emptyEl = document.createElement('div');
      emptyEl.className = 'empty-state';
      main.appendChild(emptyEl);
    }
    emptyEl.innerHTML = '<span class="material-icons-round">' + (isSearch ? 'search' : 'cloud_upload') + '</span>' +
      '<h3>' + (isSearch ? '未找到匹配文件' : '此文件夹为空') + '</h3>' +
      '<p>' + (isSearch ? '请尝试其他关键词或清除筛选条件' : '点击"上传"按钮开始上传文件，或直接将文件拖放到此处') + '</p>' +
      (isSearch ? '<button class="btn-outlined" onclick="clearDriveSearch()">返回当前目录</button>' : '<button class="fab" onclick="openUpload()" style="margin-top:8px"><span class="material-icons-round">upload</span> 立即上传</button>');
    hydrateClientIcons(emptyEl);
    return;
  }

  if (emptyEl) emptyEl.remove();
  if (!gridEl) {
    gridEl = document.createElement('div');
    gridEl.id = 'fileGrid';
    gridEl.className = 'file-grid';
    main.appendChild(gridEl);
  }
  if (!listWrap) {
    listWrap = document.createElement('div');
    listWrap.id = 'fileList';
    listWrap.innerHTML = '<table class="file-list"><thead><tr>' +
      '<th class="file-row-checkcell"><button class="row-check all" type="button" title="全选" onclick="event.stopPropagation();toggleSelectAll()"><span class="material-icons-round">check</span></button></th>' +
      '<th onclick="sortTable(\\'name\\')"><div class="th-inner">名称 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>' +
      '<th onclick="sortTable(\\'size\\')"><div class="th-inner">大小 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>' +
      '<th onclick="sortTable(\\'date\\')"><div class="th-inner">修改时间 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>' +
      '<th style="width:80px"></th></tr></thead><tbody></tbody></table>';
    main.appendChild(listWrap);
  }

  const fmtDate = d => d ? new Date(d).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';

  gridEl.innerHTML =
    folders.map(name => {
      const next = targetPath ? targetPath + '/' + name : name;
      return '<div class="file-card" data-folder="1" data-name="' + escapeAttr(name) + '" data-size="0" data-date="" onclick="handleFolderClick(event,' + escapeAttr(JSON.stringify(name)) + ',' + escapeAttr(JSON.stringify('/?path=' + encodeURIComponent(next))) + ')" oncontextmenu="showCtxMenu(event,' + escapeAttr(JSON.stringify(name)) + ')">' +
        '<div class="file-card-top"><button class="row-check" type="button" title="选择" onclick="event.stopPropagation();toggleSelect(' + escapeAttr(JSON.stringify(name)) + ')"><span class="material-icons-round">check</span></button></div>' +
        '<div class="file-card-icon is-folder"><span class="material-icons-round" style="font-size:28px">folder</span></div>' +
        '<div class="file-card-name">' + escapeHtml(name) + '</div>' +
        '<div class="file-card-meta"><span>文件夹</span></div>' +
        '<div class="file-card-actions"><button class="icon-btn" title="更多" onclick="event.stopPropagation();showCtxMenu(event,' + escapeAttr(JSON.stringify(name)) + ')"><span class="material-icons-round">more_vert</span></button></div>' +
      '</div>';
    }).join('') +
    files.map(f => {
      const disp = f.displayName || f.name;
      const fullPath = f.isSearchResult ? f.name : (targetPath ? targetPath + '/' + f.name : f.name);
      const sz = Number(f.size) || 0;
      const info = clientFileIcon(disp);
      const clickHandler = f.isSearchResult
        ? 'openPreview(' + escapeAttr(JSON.stringify(fullPath)) + ',' + escapeAttr(JSON.stringify(disp)) + ')'
        : 'handleFileClick(event,' + escapeAttr(JSON.stringify(f.name)) + ')';
      return '<div class="file-card" data-name="' + escapeAttr(f.name) + '" data-fullpath="' + escapeAttr(fullPath) + '" data-size="' + sz + '" data-date="' + escapeAttr(f.uploaded || '') + '" onclick="' + clickHandler + '" oncontextmenu="showCtxMenu(event,' + escapeAttr(JSON.stringify(f.name)) + ')">' +
        '<div class="file-card-top"><button class="row-check" type="button" title="选择" onclick="event.stopPropagation();toggleSelect(' + escapeAttr(JSON.stringify(f.name)) + ')"><span class="material-icons-round">check</span></button></div>' +
        renderMediaThumbHtml(fullPath, disp, info, false) +
        '<div class="file-card-name" title="' + escapeAttr(fullPath) + '">' + escapeHtml(disp) + '</div>' +
        '<div class="file-card-meta"><span>' + formatSize(sz) + (f.isSearchResult ? ' · ' + escapeHtml(fullPath) : '') + '</span><span>' + fmtDate(f.uploaded) + '</span></div>' +
        '<div class="file-card-actions">' +
          '<button class="icon-btn" title="下载" onclick="event.stopPropagation();startDownload(' + escapeAttr(JSON.stringify(fullPath)) + ',' + sz + ')"><span class="material-icons-round">download</span></button>' +
          '<button class="icon-btn" title="更多" onclick="event.stopPropagation();showCtxMenu(event,' + escapeAttr(JSON.stringify(f.name)) + ')"><span class="material-icons-round">more_vert</span></button>' +
        '</div></div>';
    }).join('');

  const tbody = listWrap.querySelector('tbody');
  if (tbody) {
    tbody.innerHTML =
      folders.map(name => {
        const next = targetPath ? targetPath + '/' + name : name;
        return '<tr data-folder="1" data-name="' + escapeAttr(name) + '" data-size="0" data-date="" onclick="handleFolderClick(event,' + escapeAttr(JSON.stringify(name)) + ',' + escapeAttr(JSON.stringify('/?path=' + encodeURIComponent(next))) + ')">' +
          '<td class="file-row-checkcell"><button class="row-check" type="button" title="选择" onclick="event.stopPropagation();toggleSelect(' + escapeAttr(JSON.stringify(name)) + ')"><span class="material-icons-round">check</span></button></td>' +
          '<td><div class="file-row-icon"><span class="material-icons-round folder-icon">folder</span><span class="file-row-name">' + escapeHtml(name) + '</span></div></td>' +
          '<td class="file-row-meta">—</td><td class="file-row-meta">—</td>' +
          '<td><div class="file-row-actions"><button class="icon-btn" title="更多" onclick="event.stopPropagation();showCtxMenu(event,' + escapeAttr(JSON.stringify(name)) + ')"><span class="material-icons-round">more_vert</span></button></div></td></tr>';
      }).join('') +
      files.map(f => {
        const disp = f.displayName || f.name;
        const fullPath = f.isSearchResult ? f.name : (targetPath ? targetPath + '/' + f.name : f.name);
        const sz = Number(f.size) || 0;
        const info = clientFileIcon(disp);
        const clickHandler = f.isSearchResult
          ? 'openPreview(' + escapeAttr(JSON.stringify(fullPath)) + ',' + escapeAttr(JSON.stringify(disp)) + ')'
          : 'handleFileClick(event,' + escapeAttr(JSON.stringify(f.name)) + ')';
        return '<tr data-name="' + escapeAttr(f.name) + '" data-fullpath="' + escapeAttr(fullPath) + '" data-size="' + sz + '" data-date="' + escapeAttr(f.uploaded || '') + '" onclick="' + clickHandler + '">' +
          '<td class="file-row-checkcell"><button class="row-check" type="button" title="选择" onclick="event.stopPropagation();toggleSelect(' + escapeAttr(JSON.stringify(f.name)) + ')"><span class="material-icons-round">check</span></button></td>' +
          '<td><div class="file-row-icon">' + renderMediaThumbHtml(fullPath, disp, info, true) + '<span class="file-row-name">' + escapeHtml(f.isSearchResult ? fullPath : disp) + '</span></div></td>' +
          '<td class="file-row-meta">' + formatSize(sz) + '</td><td class="file-row-meta">' + fmtDate(f.uploaded) + '</td>' +
          '<td><div class="file-row-actions"><button class="icon-btn" title="下载" onclick="event.stopPropagation();startDownload(' + escapeAttr(JSON.stringify(fullPath)) + ',' + sz + ')"><span class="material-icons-round">download</span></button>' +
          '<button class="icon-btn" title="更多" onclick="event.stopPropagation();showCtxMenu(event,' + escapeAttr(JSON.stringify(f.name)) + ')"><span class="material-icons-round">more_vert</span></button></div></td></tr>';
      }).join('');
  }

  setView(viewMode);
  applySort(sortBy, sortDir);
  applyClientFilter();
  hydrateClientIcons(main);
  initVideoThumbnails(main);
}

async function navigateToPath(targetPath, pushState = true) {
  const nextPath = targetPath || '';
  const nextUrl = nextPath ? '/?path=' + encodeURIComponent(nextPath) : '/';
  try {
    const res = await fetch('/api/list?path=' + encodeURIComponent(nextPath), { cache: 'no-store' });
    if (!res.ok) { location.href = nextUrl; return; }
    const data = await res.json();
    currentPath = nextPath;
    isGlobalSearchMode = false;
    if (pushState) {
      history.pushState({ path: nextPath }, '', nextUrl);
    }
    const applyUpdate = () => {
      try {
        clearSelection();
        renderBreadcrumbDom(nextPath);
        renderDirectoryView(data.folders || [], data.files || [], nextPath, false);
      } catch (_) {
        location.href = nextUrl;
      }
    };
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduceMotion) {
      document.startViewTransition(applyUpdate);
    } else {
      applyUpdate();
    }
    if (typeof updateStorageInfo === 'function') updateStorageInfo();
  } catch (_) {
    location.href = nextUrl;
  }
}
`;

function renderHTML(content, title = 'R2 云盘') {
  return hydrateMaterialIcons(`<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<script>
(function(){
  try {
    var m = document.querySelector('meta[name="color-scheme"]');
    var h = document.documentElement;
    h.setAttribute('data-theme', 'dark');
    h.removeAttribute('data-sky');
    if (m) m.content = 'dark';
    var co = parseInt(localStorage.getItem('uiCardOpacity'), 10);
    if (!isNaN(co) && co >= 20 && co <= 100) {
      h.style.setProperty('--ui-card-alpha', (co / 100).toFixed(2));
      h.style.setProperty('--ui-card-blur', co < 96 ? '12px' : '0px');
      if (co < 80) h.setAttribute('data-translucent', '1');
      else h.removeAttribute('data-translucent');
    }
    var bv = parseInt(localStorage.getItem('uiBgVeil'), 10);
    if (!isNaN(bv) && bv >= 0 && bv <= 85) {
      h.style.setProperty('--bg-veil-alpha', (bv / 100).toFixed(2));
    }
  } catch (e) {}
})();
</script>
<title>${title}</title>
<link rel="stylesheet" href="/assets/app.css?v=1.4.6">
</head>
<body>
${content}

<div class="snackbar" id="snackbar">
  <span id="snackbar-msg"></span>
  <button class="snackbar-action" onclick="hideSnackbar()" style="display:none" id="snackbar-action-btn"></button>
</div>

<div class="preview-overlay" id="previewOverlay" onclick="if(event.target===this)closePreview()">
  <div class="preview-modal">
    <div class="preview-header">
      <span class="material-icons-round" style="color:var(--primary)">visibility</span>
      <span class="preview-title" id="previewTitle">预览</span>
      <div class="preview-header-actions">
        <button class="icon-btn" id="previewDlBtn" title="下载" onclick="doPreviewDownload()">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" onclick="closePreview()" title="关闭">
          <span class="material-icons-round">close</span>
        </button>
      </div>
    </div>
    <button class="preview-nav-btn prev" id="previewPrevBtn" title="上一个" onclick="event.stopPropagation();stepPreview(-1)"><span class="material-icons-round">chevron_left</span></button>
    <button class="preview-nav-btn next" id="previewNextBtn" title="下一个" onclick="event.stopPropagation();stepPreview(1)"><span class="material-icons-round">chevron_right</span></button>
    <div class="preview-body" id="previewBody">
      <div class="preview-loading">
        <span class="material-icons-round" style="font-size:48px;opacity:.4">hourglass_empty</span>
        <p>加载中...</p>
      </div>
    </div>
  </div>
</div>

<div class="context-menu" id="contextMenu">
  <div class="context-menu-item" onclick="ctxCopy()">
    <span class="material-icons-round">content_copy</span><span>复制</span>
  </div>
  <div class="context-menu-item" onclick="ctxCut()">
    <span class="material-icons-round">content_cut</span><span>剪切</span>
  </div>
  <div class="context-menu-item" onclick="ctxPaste()">
    <span class="material-icons-round">content_paste</span><span>粘贴</span>
  </div>
  <div class="context-menu-item" onclick="ctxShare()">
    <span class="material-icons-round">ios_share</span><span>分享设置</span>
  </div>
  <div class="context-menu-divider"></div>
  <div class="context-menu-item" onclick="ctxPreview()">
    <span class="material-icons-round">visibility</span><span>预览</span>
  </div>
  <div class="context-menu-item" onclick="ctxDownload()">
    <span class="material-icons-round">download</span><span>下载</span>
  </div>
  <div class="context-menu-item" onclick="ctxRename()">
    <span class="material-icons-round">drive_file_rename_outline</span><span>重命名</span>
  </div>
  <div class="context-menu-item" onclick="ctxCopyLink()">
    <span class="material-icons-round">link</span><span>复制链接</span>
  </div>
  <div class="context-menu-divider"></div>
  <div class="context-menu-item danger" onclick="ctxDelete()">
    <span class="material-icons-round">delete_outline</span><span>删除</span>
  </div>
</div>


<!-- Custom Monochrome Confirm / Prompt Modal -->
<div class="modal-overlay" id="monoDialogModal" onclick="if(event.target===this)resolveMonoDialog(null)">
  <div class="modal" style="max-width:420px">
    <div class="modal-header">
      <span class="material-icons-round" id="monoDialogIcon">visibility</span>
      <span class="modal-title" id="monoDialogTitle">确认</span>
    </div>
    <div class="modal-body">
      <p id="monoDialogMsg" style="font-size:14px;color:var(--text-secondary);line-height:1.6;margin-bottom:12px"></p>
      <input class="text-field" id="monoDialogInput" type="text" style="display:none" onkeydown="if(event.key==='Enter')confirmMonoDialog()">
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" id="monoDialogCancelBtn" onclick="resolveMonoDialog(null)">取消</button>
      <button class="fab" id="monoDialogOkBtn" onclick="confirmMonoDialog()">确定</button>
    </div>
  </div>
</div>

<!-- QR Code Modal -->
<div class="modal-overlay" id="qrModal" onclick="if(event.target===this)closeQrModal()">
  <div class="modal" style="max-width:360px">
    <div class="modal-header">
      <span class="material-icons-round">qr_code</span>
      <span class="modal-title" id="qrModalTitle">分享二维码</span>
    </div>
    <div class="modal-body">
      <div class="qr-box">
        <div class="qr-canvas-wrap" id="qrCanvasWrap"></div>
        <div class="qr-url-text" id="qrUrlText"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="copyQrUrl()"><span class="material-icons-round">content_copy</span> 复制链接</button>
      <button class="fab" onclick="closeQrModal()">关闭</button>
    </div>
  </div>
</div>

<!-- Global Drag & Drop Overlay -->
<div class="global-drop-overlay" id="globalDropOverlay">
  <span class="material-icons-round">cloud_upload</span>
  <h3 style="font-size:20px;font-weight:600;letter-spacing:-0.02em">松开鼠标即可上传到当前目录</h3>
  <p style="font-size:14px;color:var(--text-secondary)">支持多文件同时拖放上传</p>
</div>
<script src="/assets/app.js?v=1.4.7"></script>
</body>
</html>`);
}

function renderLoginPage(error = '', siteTitle = 'R2 云盘', cloudIconUrl = '', loginBackgroundUrl = '') {
  const bgUrl = String(loginBackgroundUrl || '').trim();
  const loginBg = bgUrl
    ? `<img class="login-bg-image" src="${escapeAttr(bgUrl)}" alt="" aria-hidden="true">`
    : '';
  return renderHTML(`
<div class="login-wrap">
  ${loginBg}
  <div class="login-card">
    <div class="login-logo">
      ${renderLogoIcon(cloudIconUrl)}
      <h1 class="login-title">${siteTitle}</h1>
      <p class="login-sub">安全访问您的云端文件</p>
    </div>
    <label class="field-label" for="pwd">访问密码</label>
    <input class="text-field" id="pwd" type="password" placeholder="请输入密码" autofocus
      onkeydown="if(event.key==='Enter')login()">
        <p class="login-error" id="loginError">${error}</p>
    <button class="login-btn" onclick="login()">登录</button>
    <div style="margin-top:24px;font-size:13px;color:var(--on-surface-variant)">
      <a href="/shared" style="color:var(--primary);text-decoration:none;display:flex;align-items:center;justify-content:center;gap:4px">
        <span class="material-icons-round" style="font-size:16px">folder_shared</span> 访问共享文件夹
      </a>
    </div>
  </div>
</div>
<script>
function login() {
  const pwd = document.getElementById('pwd').value;
  fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({password: pwd}) })
    .then(r => r.json()).then(d => {
      if (d.ok) location.href = '/'; else document.getElementById('loginError').textContent = '密码错误，请重试';
    });
}
</script>
`, siteTitle + ' - 登录');
}

function renderServerMediaThumb(fileName, thumbUrl, isRow, iconInfo) {
  const ext = (String(fileName || '').split('.').pop() || '').toLowerCase();
  const isImg = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif'].includes(ext);
  const isVideo = ['mp4', 'webm', 'ogg', 'avi', 'mov', 'mkv', 'm4v'].includes(ext);
  const cls = isRow ? 'file-row-thumb' : 'file-card-thumb';
  if (isImg) {
    return `<div class="${cls}"><span class="thumb-fallback material-icons-round">image</span><img loading="lazy" decoding="async" src="${escapeAttr(thumbUrl)}" alt="${escapeAttr(fileName)}" onload="this.classList.add('is-ready');this.parentElement.classList.add('thumb-loaded')" onerror="this.remove()"></div>`;
  }
  if (isVideo) {
    const w = isRow ? 80 : 320;
    const h = isRow ? 80 : 180;
    const badgeCls = isRow ? 'video-play-badge is-mini' : 'video-play-badge';
    return `<div class="${cls} is-video" data-video-thumb="${escapeAttr(thumbUrl)}"><span class="thumb-fallback material-icons-round">movie</span><video class="video-thumb" muted playsinline preload="none" width="${w}" height="${h}"></video><span class="${badgeCls}"><span class="material-icons-round">play_arrow</span></span></div>`;
  }
  if (isRow) {
    return `<span class="material-icons-round" style="color:${iconInfo.color};font-size:22px">${iconInfo.icon}</span>`;
  }
  return `<div class="file-card-icon" style="background:${iconInfo.bg};color:${iconInfo.color}"><span class="material-icons-round" style="font-size:28px">${iconInfo.icon}</span></div>`;
}

// ── Shared Folder Page (public, download only) ──
function renderSharedPage(folders, files, currentPath, siteTitle, cloudIconUrl = '') {
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const sharedBase = '/shared';
  const sharedPrefix = SHARED_PREFIX;

  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="${sharedBase}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">folder_shared</span> 共享文件夹
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const href = sharedBase + '/?path=' + encodeURIComponent(pathParts.slice(0, i + 1).join('/'));
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;

  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<header class="app-bar">
  <a class="app-bar-logo" href="${sharedBase}">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${siteTitle} - 共享</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    <button class="icon-btn" title="登录管理" onclick="location.href='/'">
      <span class="material-icons-round">login</span>
    </button>
  </div>
</header>

<div class="layout">
  <nav class="sidebar">
    <div class="sidebar-section">
      <a class="sidebar-item active" href="${sharedBase}">
        <span class="material-icons-round">folder_shared</span> 共享文件夹
      </a>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">提示</div>
      <div class="sidebar-item" style="cursor:default;color:var(--on-surface-variant);font-weight:400;font-size:13px;line-height:1.5;padding:8px 16px;height:auto;border-radius:8px;">
        此文件夹内容公开共享，仅支持下载查看。如需管理文件，请登录账号。
      </div>
    </div>
  </nav>

  <main class="main">
    ${breadcrumb}

        <div class="toolbar">
      <div class="toolbar-right">
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="网格视图">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="列表视图">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
    </div>

    <div class="action-bar download-only" id="actionBar">
      <div class="download-progress" id="downloadProgress" aria-live="polite">
        <span class="material-icons-round">downloading</span>
        <div class="download-progress-main">
          <div class="download-progress-top">
            <span class="download-progress-name" id="downloadProgressName"></span>
            <span class="download-progress-stats" id="downloadProgressStats"></span>
          </div>
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="downloadProgressFill"></div>
          </div>
        </div>
      </div>
    </div>

    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">folder_shared</span>
      <h3>共享文件夹为空</h3>
      <p>管理员尚未分享任何文件到共享文件夹</p>
    </div>
    ` : `
    <!-- Grid View -->
    <div id="fileGrid" class="file-grid">
      ${folders.map(name => {
        const href = sharedBase + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
        return `<div class="file-card" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
          <div class="file-card-icon is-folder">
            <span class="material-icons-round" style="font-size:28px">folder</span>
          </div>
          <div class="file-card-name">${escapeHtml(name)}</div>
          <div class="file-card-meta"><span>文件夹</span></div>
        </div>`;
      }).join('')}
            ${files.map(file => {
        const iconInfo = getFileIcon(file.name);
        const dlPath = sharedPrefix + '/' + (currentPath ? currentPath + '/' + file.name : file.name);
        const size = Number(file.size) || 0;
        const thumbUrl = '/api/download?path=' + encodeURIComponent(dlPath);
        return `<div class="file-card" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">
          ${renderServerMediaThumb(file.name, thumbUrl, false, iconInfo)}
          <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
          <div class="file-card-meta">
            <span>${formatSize(size)}</span>
            <span>${formatDate(file.uploaded)}</span>
          </div>
        </div>`;
      }).join('')}
    </div>

    <!-- List View -->
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th><div class="th-inner">名称</div></th>
            <th><div class="th-inner">大小</div></th>
            <th><div class="th-inner">修改时间</div></th>
            <th style="width:80px"></th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(name => {
            const href = sharedBase + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
            return `<tr>
              <td><div class="file-row-icon">
                <span class="material-icons-round folder-icon">folder</span>
                <span class="file-row-name" onclick="${jsAttr(`location.href=${jsString(href)}`)}">${escapeHtml(name)}</span>
              </div></td>
              <td class="file-row-meta">—</td>
              <td class="file-row-meta">—</td>
              <td></td>
            </tr>`;
          }).join('')}
          ${files.map(file => {
            const iconInfo = getFileIcon(file.name);
            const dlPath = sharedPrefix + '/' + (currentPath ? currentPath + '/' + file.name : file.name);
            const size = Number(file.size) || 0;
            const thumbUrl = '/api/download?path=' + encodeURIComponent(dlPath);
            return `<tr>
              <td><div class="file-row-icon">
                ${renderServerMediaThumb(file.name, thumbUrl, true, iconInfo)}
                <span class="file-row-name" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">${escapeHtml(file.name)}</span>
              </div></td>
              <td class="file-row-meta">${formatSize(size)}</td>
              <td class="file-row-meta">${formatDate(file.uploaded)}</td>
              <td>
                <button class="icon-btn" title="下载" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">
                  <span class="material-icons-round">download</span>
                </button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    `}
  </main>
</div>

`, siteTitle + ' - 共享');
}

function renderShareMessagePage(title, message, siteTitle, cloudIconUrl = '') {
  return renderHTML(`
<header class="app-bar">
  <a class="app-bar-logo" href="/shared">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${escapeHtml(siteTitle)} - 分享</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
  </div>
</header>
<main class="main" style="max-width:720px;margin:0 auto;padding-top:48px">
  <div class="empty-state">
    <span class="material-icons-round">link_off</span>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(message)}</p>
  </div>
</main>
`, siteTitle + ' - 分享');
}

function renderSharePasswordPage(share, siteTitle, cloudIconUrl = '', error = '') {
  return renderHTML(`
<div class="login-wrap">
  <div class="login-card">
    <div class="login-logo">
      ${renderLogoIcon(cloudIconUrl, 'lock')}
      <h1 class="login-title">受保护的分享</h1>
      <p class="login-sub">${escapeHtml(virtualPathName(share.path) || share.path)}</p>
    </div>
    <label class="field-label" for="sharePwd">分享密码</label>
    <input class="text-field" id="sharePwd" type="password" placeholder="请输入分享密码" autofocus
      onkeydown="if(event.key==='Enter')unlockShare()">
    <p class="login-error" id="shareError">${escapeHtml(error)}</p>
    <button class="login-btn" onclick="unlockShare()">访问分享</button>
  </div>
</div>
<script>
function unlockShare() {
  const password = document.getElementById('sharePwd').value;
  fetch('/api/share-access', {
    method: 'POST',
    headers: {'Content-Type':'application/json','X-R2Drive-CSRF':'same-origin'},
    body: JSON.stringify({id:${jsString(share.id)}, password})
  }).then(r => r.json().then(d => ({ok:r.ok, data:d}))).then(({ok, data}) => {
    if (ok && data.ok) location.reload();
    else document.getElementById('shareError').textContent = data.error || '密码错误或分享不可用';
  }).catch(() => {
    document.getElementById('shareError').textContent = '访问失败，请稍后重试';
  });
}
</script>
`, siteTitle + ' - 分享访问');
}

function shareDownloadHref(share, relativePath = '') {
  const params = new URLSearchParams();
  params.set('id', share.id);
  if (relativePath) params.set('path', relativePath);
  return '/api/share-download?' + params.toString();
}

function renderConditionalSharePage(share, options = {}, siteTitle, cloudIconUrl = '') {
  const currentPath = options.currentPath || '';
  const displayName = virtualPathName(share.path) || share.path;
  const expiresText = share.expiresAt ? '有效期至 ' + formatDate(share.expiresAt) : '长期有效';
  const limitText = share.maxAccesses ? ('已访问 ' + share.accessCount + ' / ' + share.maxAccesses + ' 次') : ('已访问 ' + share.accessCount + ' 次');

  if (share.targetType === 'file') {
    const file = options.file;
    const size = Number(file?.size || 0);
    const iconInfo = getFileIcon(file?.name || displayName);
    const href = shareDownloadHref(share);
    return renderHTML(`
<script>window.__shareId=${jsString(share.id)};window.__shareTargetType=${jsString(share.targetType)};</script>
<header class="app-bar">
  <a class="app-bar-logo" href="/s/${escapeAttr(share.id)}">
    ${renderLogoIcon(cloudIconUrl, 'ios_share')}
    <span class="app-bar-title">${escapeHtml(siteTitle)} - 分享</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
  </div>
</header>
<main class="main" style="max-width:760px;margin:0 auto;padding-top:40px">
  <nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="/s/${escapeAttr(share.id)}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">ios_share</span> 分享文件
      </a>
    </div>
  </nav>
  <div class="file-card" data-name="${escapeAttr(file?.name || displayName)}" data-size="${size}" style="max-width:420px;cursor:pointer" onclick="${jsAttr(`openPreview(${jsString(file?.name || displayName)}, ${jsString(file?.name || displayName)})`)}">
    ${renderServerMediaThumb(file?.name || displayName, href, false, iconInfo)}
    <div class="file-card-name" title="${escapeAttr(file?.name || displayName)}">${escapeHtml(file?.name || displayName)}</div>
    <div class="file-card-meta">
      <span>${formatSize(size)}</span>
      <span>${formatDate(file?.uploaded)}</span>
    </div>
    <div class="file-card-actions">
      <button class="icon-btn" title="下载" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(file?.name || displayName)}, ${size})`)}">
        <span class="material-icons-round">download</span>
      </button>
    </div>
  </div>
  <p style="margin-top:16px;color:var(--on-surface-variant);font-size:13px">${escapeHtml(expiresText)} · ${escapeHtml(limitText)}</p>
  ${!shareNeedsPassword(share) ? `<button class="btn-outlined" onclick="${jsAttr(`copyDownloadLink(${jsString(href)})`)}"><span class="material-icons-round">content_copy</span> 复制下载直链</button>
  <p class="share-hint">直链无需登录或密码，分享过期、访问次数用完或取消分享后失效。</p>` : ''}
</main>
`, siteTitle + ' - 分享文件');
  }

  const folders = options.folders || [];
  const files = options.files || [];
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const base = '/s/' + share.id;
  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="${escapeAttr(base)}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">ios_share</span> ${escapeHtml(displayName)}
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const href = base + '/?path=' + encodeURIComponent(pathParts.slice(0, i + 1).join('/'));
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;
  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<script>window.__shareId=${jsString(share.id)};window.__shareTargetType=${jsString(share.targetType)};</script>
<header class="app-bar">
  <a class="app-bar-logo" href="${escapeAttr(base)}">
    ${renderLogoIcon(cloudIconUrl, 'ios_share')}
    <span class="app-bar-title">${escapeHtml(siteTitle)} - 分享</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
  </div>
</header>
<div class="layout">
  <nav class="sidebar">
    <div class="sidebar-section">
      <a class="sidebar-item active" href="${escapeAttr(base)}">
        <span class="material-icons-round">ios_share</span> 分享目录
      </a>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">分享规则</div>
      <div class="sidebar-item" style="cursor:default;color:var(--on-surface-variant);font-weight:400;font-size:13px;line-height:1.5;padding:8px 16px;height:auto;border-radius:8px;">
        ${escapeHtml(expiresText)}<br>${escapeHtml(limitText)}
      </div>
    </div>
  </nav>
  <main class="main">
    ${breadcrumb}
    <div class="toolbar">
      <div class="toolbar-right">
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="网格视图">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="列表视图">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
    </div>
    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">folder_open</span>
      <h3>目录为空</h3>
      <p>这个分享目录下暂无可访问文件</p>
    </div>
    ` : `
    <div id="fileGrid" class="file-grid">
      ${folders.map(name => {
        const href = base + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
          return `<div class="file-card" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
          <div class="file-card-icon is-folder">
            <span class="material-icons-round" style="font-size:28px">folder</span>
          </div>
          <div class="file-card-name">${escapeHtml(name)}</div>
          <div class="file-card-meta"><span>文件夹</span></div>
        </div>`;
      }).join('')}
      ${files.map(file => {
        const iconInfo = getFileIcon(file.name);
        const relative = currentPath ? currentPath + '/' + file.name : file.name;
        const href = shareDownloadHref(share, relative);
        const size = Number(file.size) || 0;
        return `<div class="file-card" data-name="${escapeAttr(file.name)}" data-size="${size}" onclick="${jsAttr(`openPreview(${jsString(relative)}, ${jsString(file.name)})`)}">
          ${renderServerMediaThumb(file.name, href, false, iconInfo)}
          <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
          <div class="file-card-meta">
            <span>${formatSize(size)}</span>
            <span>${formatDate(file.uploaded)}</span>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th><div class="th-inner">名称</div></th>
            <th><div class="th-inner">大小</div></th>
            <th><div class="th-inner">修改时间</div></th>
            <th style="width:80px">操作</th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(name => {
            const href = base + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
            return `<tr onclick="${jsAttr(`location.href=${jsString(href)}`)}">
              <td><div class="file-row-icon">
                <span class="material-icons-round folder-icon">folder</span>
                <span class="file-row-name">${escapeHtml(name)}</span>
              </div></td>
              <td class="file-row-meta">-</td>
              <td class="file-row-meta">-</td>
              <td></td>
            </tr>`;
          }).join('')}
          ${files.map(file => {
            const iconInfo = getFileIcon(file.name);
            const relative = currentPath ? currentPath + '/' + file.name : file.name;
            const href = shareDownloadHref(share, relative);
            const size = Number(file.size) || 0;
            return `<tr data-name="${escapeAttr(file.name)}" data-size="${size}" onclick="${jsAttr(`openPreview(${jsString(relative)}, ${jsString(file.name)})`)}">
              <td><div class="file-row-icon">
                ${renderServerMediaThumb(file.name, href, true, iconInfo)}
                <span class="file-row-name">${escapeHtml(file.name)}</span>
              </div></td>
              <td class="file-row-meta">${formatSize(size)}</td>
              <td class="file-row-meta">${formatDate(file.uploaded)}</td>
              <td>
                <button class="icon-btn" title="下载" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(relative)}, ${size})`)}">
                  <span class="material-icons-round">download</span>
                </button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    `}
  </main>
</div>
`, siteTitle + ' - 分享目录');
}

function renderDrivePage(folders, files, currentPath, siteTitle, cloudIconUrl = '') {
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];

  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="/" onclick="return handleSpaLink(event, '')">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">cloud</span> 我的云盘
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const subPath = pathParts.slice(0, i + 1).join('/');
      const href = '/?path=' + encodeURIComponent(subPath);
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}" onclick="${jsAttr(`return handleSpaLink(event, ${jsString(subPath)})`)}">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;

    const renderFolderCard = (name) => {
    const href = '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
    return `<div class="file-card" data-folder="1" data-name="${escapeAttr(name)}" data-size="0" data-date="" onclick="${jsAttr(`handleFolderClick(event, ${jsString(name)}, ${jsString(href)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(name)})`)}">
      <div class="file-card-top">
        <button class="row-check" type="button" title="选择" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(name)})`)}"><span class="material-icons-round">check</span></button>
      </div>
      <div class="file-card-icon is-folder">
        <span class="material-icons-round" style="font-size:28px">folder</span>
      </div>
      <div class="file-card-name">${escapeHtml(name)}</div>
      <div class="file-card-meta"><span>文件夹</span></div>
      <div class="file-card-actions">
        <button class="icon-btn" title="更多" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div>
    </div>`;
  };

    const renderFileCard = (file) => {
    const { icon, color, bg } = getFileIcon(file.name);
    const path = currentPath ? currentPath + '/' + file.name : file.name;
    const size = Number(file.size) || 0;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isImg = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif'].includes(ext);
    const isVideo = ['mp4', 'webm', 'ogg', 'avi', 'mov', 'mkv', 'm4v'].includes(ext);
    const thumbUrl = '/api/download?path=' + encodeURIComponent(path);
    return `<div class="file-card" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}" data-ext="${escapeAttr(ext)}" onclick="${jsAttr(`handleFileClick(event, ${jsString(file.name)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(file.name)})`)}">
      <div class="file-card-top">
        <button class="row-check" type="button" title="选择" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(file.name)})`)}"><span class="material-icons-round">check</span></button>
      </div>
      ${isImg ? `<div class="file-card-thumb"><span class="thumb-fallback material-icons-round">image</span><img loading="lazy" decoding="async" src="${escapeAttr(thumbUrl)}" alt="${escapeAttr(file.name)}" onload="this.classList.add('is-ready');this.parentElement.classList.add('thumb-loaded')" onerror="this.remove()"></div>`
        : isVideo ? `<div class="file-card-thumb is-video" data-video-thumb="${escapeAttr(thumbUrl)}"><span class="thumb-fallback material-icons-round">movie</span><video class="video-thumb" muted playsinline preload="none" width="320" height="180"></video><span class="video-play-badge"><span class="material-icons-round">play_arrow</span></span></div>`
        : `<div class="file-card-icon" style="background:${bg};color:${color}">
        <span class="material-icons-round" style="font-size:28px">${icon}</span>
      </div>`}
      <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
      <div class="file-card-meta">
        <span>${formatSize(size)}</span>
        <span>${formatDate(file.uploaded)}</span>
      </div>
      <div class="file-card-actions">
        <button class="icon-btn" title="下载" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(path)}, ${size})`)}">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" title="更多" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(file.name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div>
    </div>`;
  };

    const renderFolderRow = (name) => {
    const href = '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
    return `<tr data-folder="1" data-name="${escapeAttr(name)}" data-size="0" data-date="" onclick="${jsAttr(`handleFolderClick(event, ${jsString(name)}, ${jsString(href)})`)}">
      <td class="file-row-checkcell"><button class="row-check" type="button" title="选择" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(name)})`)}"><span class="material-icons-round">check</span></button></td>
      <td><div class="file-row-icon">
        <span class="material-icons-round folder-icon">folder</span>
        <span class="file-row-name">${escapeHtml(name)}</span>
      </div></td>
      <td class="file-row-meta">—</td>
      <td class="file-row-meta">—</td>
      <td><div class="file-row-actions">
        <button class="icon-btn" title="更多" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div></td>
    </tr>`;
  };

    const renderFileRow = (file) => {
    const { icon, color } = getFileIcon(file.name);
    const path = currentPath ? currentPath + '/' + file.name : file.name;
    const size = Number(file.size) || 0;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isImg = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'ico', 'svg', 'avif'].includes(ext);
    const isVideo = ['mp4', 'webm', 'ogg', 'avi', 'mov', 'mkv', 'm4v'].includes(ext);
    const thumbUrl = '/api/download?path=' + encodeURIComponent(path);
    return `<tr data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}" onclick="${jsAttr(`handleFileClick(event, ${jsString(file.name)})`)}">
      <td class="file-row-checkcell"><button class="row-check" type="button" title="选择" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(file.name)})`)}"><span class="material-icons-round">check</span></button></td>
      <td><div class="file-row-icon">
        ${isImg ? `<div class="file-row-thumb"><span class="thumb-fallback material-icons-round">image</span><img loading="lazy" decoding="async" src="${escapeAttr(thumbUrl)}" alt="${escapeAttr(file.name)}" onload="this.classList.add('is-ready');this.parentElement.classList.add('thumb-loaded')" onerror="this.remove()"></div>`
          : isVideo ? `<div class="file-row-thumb is-video" data-video-thumb="${escapeAttr(thumbUrl)}"><span class="thumb-fallback material-icons-round">movie</span><video class="video-thumb" muted playsinline preload="none" width="80" height="80"></video><span class="video-play-badge is-mini"><span class="material-icons-round">play_arrow</span></span></div>`
          : `<span class="material-icons-round" style="color:${color};font-size:22px">${icon}</span>`}
        <span class="file-row-name">${escapeHtml(file.name)}</span>
      </div></td>
      <td class="file-row-meta">${formatSize(size)}</td>
      <td class="file-row-meta">${formatDate(file.uploaded)}</td>
      <td><div class="file-row-actions">
        <button class="icon-btn" title="下载" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(path)}, ${size})`)}">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" title="更多" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(file.name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div></td>
    </tr>`;
  };

  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<header class="app-bar">
  <a class="app-bar-logo" href="/" onclick="return handleSpaLink(event, '')">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${siteTitle}</span>
  </a>
  <div class="app-bar-spacer"></div>
    <div class="app-bar-actions">
    <button class="icon-btn" title="存储节点" onclick="openStorageNodes()">
      <span class="material-icons-round">hub</span>
    </button>
    <button class="icon-btn" title="分享管理" onclick="openShareManager()">
      <span class="material-icons-round">ios_share</span>
    </button>
    <button class="icon-btn" title="界面设置" onclick="openSettings()">
      <span class="material-icons-round">palette</span>
    </button>
    <button class="icon-btn" title="刷新" onclick="navigateToPath(currentPath, false)">
      <span class="material-icons-round">refresh</span>
    </button>
    <button class="icon-btn" title="退出登录" onclick="logout()">
      <span class="material-icons-round">logout</span>
    </button>
  </div>
</header>

<div class="layout">
  <nav class="sidebar">
        <div class="sidebar-section">
      <a class="sidebar-item active" href="/" onclick="return handleSpaLink(event, '')">
        <span class="material-icons-round">cloud</span> 我的云盘
      </a>
      <button class="sidebar-item" onclick="openUpload()">
        <span class="material-icons-round">cloud_upload</span> 上传文件
      </button>
      <button class="sidebar-item" onclick="openStorageNodes()">
        <span class="material-icons-round">hub</span> 存储节点
      </button>
      <button class="sidebar-item" onclick="openShareManager()">
        <span class="material-icons-round">ios_share</span> 分享管理
      </button>
      <button class="sidebar-item" onclick="openSettings()">
        <span class="material-icons-round">palette</span> 界面设置
      </button>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">快速访问</div>
      <a class="sidebar-item" href="/?path=" onclick="return handleSpaLink(event, '')">
        <span class="material-icons-round">home</span> 根目录
      </a>
      <a class="sidebar-item" href="/?path=shared" onclick="return handleSpaLink(event, 'shared')">
        <span class="material-icons-round">folder_shared</span> 共享文件夹
      </a>
      <button class="sidebar-item" onclick="openOrphanCleanup()">
        <span class="material-icons-round">cleaning_services</span> 清理空间
      </button>
    </div>
    <button class="storage-info" id="storageInfo" onclick="toggleStorageDetails()" title="查看容量明细">
      <div class="storage-text">
        <span>${files.length} 个文件，${folders.length} 个文件夹</span>
      </div>
      <div class="storage-bar">
        <div class="storage-fill" id="storageFill" style="width:0%"></div>
      </div>
      <div class="storage-text" id="storageText">计算中...</div>
      <div class="storage-details" id="storageDetails"></div>
    </button>
  </nav>

  <main class="main">
    ${breadcrumb}

    <div class="toolbar">
      <button class="fab" onclick="openUpload()">
        <span class="material-icons-round">upload</span> 上传
      </button>
      <button class="btn-outlined" onclick="openNewFolder()">
        <span class="material-icons-round">create_new_folder</span> 新建文件夹
      </button>
      <div class="toolbar-right">
        <div class="sort-control" title="排序方式">
          <select class="sort-select" id="sortSelect" onchange="applySort(this.value, sortDir)">
            <option value="name">按名称</option>
            <option value="size">按大小</option>
            <option value="date">按时间</option>
          </select>
          <button class="icon-btn sort-dir-btn" id="sortDirBtn" title="切换升序/降序" onclick="toggleSortDir()">
            <span class="material-icons-round">unfold_more</span>
          </button>
        </div>
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="网格视图">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="列表视图">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
        </div>

    <!-- ── Search & Type Filter Bar ── -->
    <div class="search-filter-bar" id="searchFilterBar">
      <div class="search-input-wrap">
        <span class="material-icons-round search-icon">search</span>
        <input class="text-field" id="driveSearchInput" type="search" placeholder="筛选当前目录，按 Enter 全盘搜索..."
          oninput="applyClientFilter()" onkeydown="if(event.key==='Enter'){event.preventDefault();runGlobalSearch();}">
        <button class="icon-btn search-clear-btn" id="searchClearBtn" title="清除搜索" onclick="clearDriveSearch()">
          <span class="material-icons-round">close</span>
        </button>
      </div>
      <div class="filter-pills" id="typeFilterPills">
        <button class="filter-pill active" data-type="all" onclick="setTypeFilter('all')">全部</button>
        <button class="filter-pill" data-type="image" onclick="setTypeFilter('image')">图片</button>
        <button class="filter-pill" data-type="video" onclick="setTypeFilter('video')">视频</button>
        <button class="filter-pill" data-type="audio" onclick="setTypeFilter('audio')">音频</button>
        <button class="filter-pill" data-type="doc" onclick="setTypeFilter('doc')">文档</button>
        <button class="filter-pill" data-type="archive" onclick="setTypeFilter('archive')">压缩包</button>
      </div>
    </div>

    <!-- ── Horizontal Action Bar ── -->
    <div class="action-bar" id="actionBar">
      <button class="action-btn" onclick="toggleSelectAll()" title="全选 / 取消全选">
        <span class="material-icons-round">select_all</span><span>全选</span>
      </button>
      <div class="action-bar-divider"></div>
      <span class="action-bar-count" id="actionBarCount">未选中</span>
      <div class="action-bar-divider"></div>
      <button class="action-btn" onclick="copySelected()" title="复制">
        <span class="material-icons-round">content_copy</span><span>复制</span>
      </button>
      <button class="action-btn" onclick="cutSelected()" title="剪切">
        <span class="material-icons-round">content_cut</span><span>剪切</span>
      </button>
      <button class="action-btn" onclick="pasteFiles()" title="粘贴" id="pasteBtn" disabled>
        <span class="material-icons-round">content_paste</span><span>粘贴</span>
      </button>
      <div class="action-bar-divider"></div>
      <button class="action-btn" onclick="previewSelected()" title="预览">
        <span class="material-icons-round">visibility</span><span>预览</span>
      </button>
      <button class="action-btn" onclick="renameSelected()" title="重命名">
        <span class="material-icons-round">drive_file_rename_outline</span><span>重命名</span>
      </button>
      <button class="action-btn" onclick="downloadSelected()" title="下载">
        <span class="material-icons-round">download</span><span>下载</span>
      </button>
      <button class="action-btn" onclick="downloadSelectedAsZip()" title="多选打包下载 (ZIP)">
        <span class="material-icons-round">folder_zip</span><span>打包ZIP</span>
      </button>
      <button class="action-btn danger" onclick="deleteSelected()" title="删除">
        <span class="material-icons-round">delete_outline</span><span>删除</span>
      </button>
      <div class="download-progress" id="downloadProgress" aria-live="polite">
        <span class="material-icons-round">downloading</span>
        <div class="download-progress-main">
          <div class="download-progress-top">
            <span class="download-progress-name" id="downloadProgressName"></span>
            <span class="download-progress-stats" id="downloadProgressStats"></span>
          </div>
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="downloadProgressFill"></div>
          </div>
        </div>
      </div>
    </div>

    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">cloud_upload</span>
      <h3>此文件夹为空</h3>
      <p>点击"上传"按钮开始上传文件，或创建新文件夹</p>
      <button class="fab" onclick="openUpload()" style="margin-top:8px">
        <span class="material-icons-round">upload</span> 立即上传
      </button>
    </div>
    ` : `
    <!-- Grid View -->
    <div id="fileGrid" class="file-grid">
      ${folders.map(renderFolderCard).join('')}
      ${files.map(renderFileCard).join('')}
    </div>

    <!-- List View -->
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th class="file-row-checkcell"><button class="row-check all" type="button" title="全选" onclick="event.stopPropagation();toggleSelectAll()"><span class="material-icons-round">check</span></button></th>
            <th onclick="sortTable('name')"><div class="th-inner">名称 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>
            <th onclick="sortTable('size')"><div class="th-inner">大小 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>
            <th onclick="sortTable('date')"><div class="th-inner">修改时间 <span class="material-icons-round" style="font-size:14px">unfold_more</span></div></th>
            <th style="width:80px"></th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(renderFolderRow).join('')}
          ${files.map(renderFileRow).join('')}
        </tbody>
      </table>
    </div>
    `}
  </main>
</div>

<!-- Selection Bar -->
<div class="selection-bar" id="selectionBar">
  <button class="icon-btn" onclick="clearSelection()" title="取消选择">
    <span class="material-icons-round">close</span>
  </button>
  <button class="icon-btn" onclick="toggleSelectAll()" title="全选 / 取消全选">
    <span class="material-icons-round">select_all</span>
  </button>
  <span class="selection-bar-count" id="selectionCount">0 个已选中</span>
  <button class="icon-btn" onclick="copySelected()" title="复制">
    <span class="material-icons-round">content_copy</span>
  </button>
  <button class="icon-btn" onclick="cutSelected()" title="剪切">
    <span class="material-icons-round">content_cut</span>
  </button>
  <button class="icon-btn" onclick="pasteFiles()" title="粘贴" id="pasteBtnIsland" disabled>
    <span class="material-icons-round">content_paste</span>
  </button>
  <button class="icon-btn" onclick="downloadSelected()" title="下载">
    <span class="material-icons-round">download</span>
  </button>
  <button class="icon-btn" onclick="downloadSelectedAsZip()" title="多选打包下载 (ZIP)">
    <span class="material-icons-round">folder_zip</span>
  </button>
  <button class="icon-btn" onclick="deleteSelected()" title="删除">
    <span class="material-icons-round">delete_outline</span>
  </button>
</div>

<!-- Mobile Bottom Pill Dock -->
<nav class="mobile-dock" aria-label="快捷导航">
  <a class="mobile-dock-btn" href="/?path=" onclick="return handleSpaLink(event, '')">
    <span class="material-icons-round">home</span><span>首页</span>
  </a>
  <a class="mobile-dock-btn" href="/?path=shared" onclick="return handleSpaLink(event, 'shared')">
    <span class="material-icons-round">folder_shared</span><span>共享</span>
  </a>
  <button class="mobile-dock-btn active" onclick="openUpload()">
    <span class="material-icons-round">upload</span><span>上传</span>
  </button>
  <button class="mobile-dock-btn" onclick="openOrphanCleanup()">
    <span class="material-icons-round">cleaning_services</span><span>清理</span>
  </button>
  <button class="mobile-dock-btn" onclick="openStorageNodes()">
    <span class="material-icons-round">storage</span><span>容量</span>
  </button>
</nav>

<!-- Upload Modal -->
<div class="modal-overlay" id="uploadModal" onclick="if(event.target===this)closeUpload()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">cloud_upload</span>
      <span class="modal-title">上传文件</span>
    </div>
    <div class="modal-body">
      <div class="upload-zone" onclick="document.getElementById('fileInput').click()"
        ondrop="handleDrop(event)" ondragover="handleDragOver(event)" ondragleave="handleDragLeave()">
        <span class="material-icons-round">upload_file</span>
        <h4>拖放文件到此处</h4>
        <p>或点击选择文件，支持多文件同时上传</p>
      </div>
      <input type="file" id="fileInput" multiple style="display:none" onchange="handleFileInput(event)">
      <input type="file" id="folderInput" webkitdirectory directory multiple style="display:none" onchange="handleFolderInput(event)">
      <div class="progress-list" id="progressList"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeUpload()">关闭</button>
      <button class="btn-outlined" onclick="document.getElementById('folderInput').click()">
        <span class="material-icons-round">create_new_folder</span> 上传文件夹
      </button>
      <button class="fab" style="box-shadow:none" onclick="document.getElementById('fileInput').click()">
        <span class="material-icons-round">folder_open</span> 选择文件
      </button>
    </div>
  </div>
</div>

<!-- New Folder Modal -->
<div class="modal-overlay" id="newFolderModal" onclick="if(event.target===this)closeNewFolder()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round">create_new_folder</span>
      <span class="modal-title">新建文件夹</span>
    </div>
    <div class="modal-body">
      <label class="field-label" for="folderNameInput">文件夹名称</label>
      <input class="text-field" id="folderNameInput" type="text" placeholder="请输入文件夹名称"
        onkeydown="if(event.key==='Enter')createFolder()">
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeNewFolder()">取消</button>
      <button class="fab" style="box-shadow:none" onclick="createFolder()">
        <span class="material-icons-round">check</span> 创建
      </button>
    </div>
  </div>
</div>

<!-- Share Modal -->
<div class="modal-overlay" id="shareModal" onclick="if(event.target===this)closeShareModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">ios_share</span>
      <span class="modal-title" id="shareModalTitle">分享设置</span>
    </div>
    <div class="modal-body">
      <div class="share-summary">
        <span class="material-icons-round">insert_drive_file</span>
        <div class="share-summary-main">
          <div class="share-summary-label">分享对象</div>
          <div class="share-summary-path" id="shareTargetPath"></div>
        </div>
      </div>
      <input class="text-field" id="shareSearchInput" type="search" placeholder="搜索分享路径或后缀" aria-label="搜索分享" style="display:none;margin-bottom:14px" oninput="renderShareRecords(shareRecordsCache)">
      <div class="share-form-grid" id="shareFormGrid">
        <div class="full">
          <label class="field-label" for="shareSuffixInput">分享链接后缀 /s/</label>
          <input class="text-field" id="shareSuffixInput" type="text" maxlength="64" placeholder="例如 my-file，留空自动生成" autocomplete="off" spellcheck="false">
          <div class="share-hint">1–64 位字母、数字、下划线或短横线，以字母或数字开头，统一转为小写。修改后旧分享链接和直链失效；刷新链接会生成随机后缀。</div>
        </div>
        <div class="full">
          <label class="field-label" for="sharePasswordInput">访问密码</label>
          <input class="text-field" id="sharePasswordInput" type="password" placeholder="留空表示无需密码">
          <div class="share-hint" id="sharePasswordHint">创建新分享时留空表示无需密码</div>
          <label class="share-hint" id="shareClearPasswordLabel" style="display:none;align-items:center;gap:6px">
            <input type="checkbox" id="shareClearPasswordInput"> 移除当前密码
          </label>
        </div>
        <div>
          <label class="field-label" for="shareDaysInput">有效天数</label>
          <input class="text-field" id="shareDaysInput" type="number" min="0" step="1" placeholder="0">
          <div class="share-hint">0 或留空表示长期有效</div>
        </div>
        <div>
          <label class="field-label" for="shareMaxAccessInput">访问次数</label>
          <input class="text-field" id="shareMaxAccessInput" type="number" min="0" step="1" placeholder="0">
          <div class="share-hint">0 或留空表示不限次数</div>
        </div>
      </div>
      <div class="share-result" id="shareResult">
        <div class="share-hint">分享链接已创建</div>
        <div class="share-link-row">
          <input class="text-field" id="shareLinkInput" type="text" readonly>
          <button class="btn-outlined" onclick="copyCreatedShareLink()">
            <span class="material-icons-round">content_copy</span> 复制
          </button>
          <button class="btn-outlined" onclick="copyCreatedShareMarkdown()">
            <span class="material-icons-round">code</span> Markdown
          </button>
          <button class="btn-outlined" onclick="openQrModal(document.getElementById('shareLinkInput').value, '分享二维码')">
            <span class="material-icons-round">qr_code</span> 二维码
          </button>
        </div>
      </div>
      <div class="share-records" id="shareRecords">
        <div class="share-record-empty">正在加载分享记录...</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" id="shareNewBtn" onclick="resetShareForm()" style="display:none">新建分享</button>
      <button class="btn-outlined" onclick="closeShareModal()">关闭</button>
      <button class="fab" style="box-shadow:none" id="shareCreateBtn" onclick="submitShareForm()">
        <span class="material-icons-round">ios_share</span> 创建分享
      </button>
    </div>
  </div>
</div>

<!-- Storage Nodes Modal -->
<div class="modal-overlay" id="storageNodesModal" onclick="if(event.target===this)closeStorageNodes()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">hub</span>
      <span class="modal-title">存储节点</span>
    </div>
    <div class="modal-body">
      <div class="node-list" id="storageNodeList"></div>
      <!-- R2 File Viewer (hidden by default) -->
      <div class="r2file-view" id="r2fileView">
        <div class="r2file-toolbar">
          <button class="icon-btn" title="返回节点列表" onclick="backToNodeList()">
            <span class="material-icons-round">arrow_back</span>
          </button>
          <span class="node-row-title" id="r2fileTitle">R2 文件</span>
        </div>
        <div class="r2file-stats" id="r2fileStats"></div>
        <div class="r2file-list" id="r2fileList"></div>
        <div class="r2file-load-more" id="r2fileLoadMore" style="display:none">
          <button id="r2fileLoadBtn" onclick="loadNodeR2Files()">加载更多...</button>
        </div>
      </div>
      <!-- End R2 File Viewer -->
      <div class="node-form-grid">
        <div>
          <label class="field-label" for="nodeNameInput">节点名称</label>
          <input class="text-field" id="nodeNameInput" type="text" placeholder="账号 A">
        </div>
        <div class="full">
          <label class="field-label" for="nodeUrlInput">节点 Worker 地址</label>
          <input class="text-field" id="nodeUrlInput" type="url" placeholder="https://node.example.workers.dev">
        </div>
        <div class="full">
          <label class="field-label" for="nodeTokenInput">节点密钥</label>
          <input class="text-field" id="nodeTokenInput" type="password" placeholder="STORAGE_NODE_TOKEN">
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeStorageNodes()">关闭</button>
      <button class="fab" style="box-shadow:none" onclick="saveStorageNode()">
        <span class="material-icons-round">add</span> 添加节点
      </button>
    </div>
  </div>
</div>

<!-- UI Settings Modal -->
<div class="modal-overlay" id="settingsModal" onclick="if(event.target===this)closeSettings()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">palette</span>
      <span class="modal-title">界面设置</span>
    </div>
    <div class="modal-body">
      <label class="field-label">自定义壁纸</label>
      <div class="bg-preview empty" id="bgPreview">尚未设置自定义壁纸</div>
      <input type="file" id="bgFileInput" accept="image/*" style="display:none" onchange="handleBgFileInput(event)">
      <div class="settings-actions">
        <button class="btn-outlined" onclick="document.getElementById('bgFileInput').click()"><span class="material-icons-round">image</span> 选择图片</button>
        <button class="btn-outlined" onclick="clearDriveBackground()"><span class="material-icons-round">hide_image</span> 清除壁纸</button>
      </div>
      <div class="share-hint">图片会保存到当前 R2 桶，最大 8MB。建议使用 16:9 横图。</div>
      <div class="settings-sliders">
        <div class="slider-row">
          <div class="slider-row-head">
            <label class="field-label" for="cardOpacitySlider">组件不透明度</label>
            <span class="slider-val" id="cardOpacityValue">92%</span>
          </div>
          <input class="mono-range" id="cardOpacitySlider" type="range" min="20" max="100" step="1" value="92"
            oninput="handleAppearanceInput()" onchange="saveUiAppearance()">
          <div class="share-hint" style="margin-top:0">调低可让侧边栏与文件卡片呈现轻亚克力通透效果，清晰透出自定义壁纸。</div>
        </div>
        <div class="slider-row">
          <div class="slider-row-head">
            <label class="field-label" for="bgVeilSlider">壁纸遮罩浓度</label>
            <span class="slider-val" id="bgVeilValue">0%（原图）</span>
          </div>
          <input class="mono-range" id="bgVeilSlider" type="range" min="0" max="85" step="1" value="0"
            oninput="handleAppearanceInput()" onchange="saveUiAppearance()">
          <div class="share-hint" style="margin-top:0">0% 为 100% 原始壁纸色彩；调高可柔化背景以增强前景文字对比度。</div>
        </div>
        <div class="settings-actions">
          <button class="btn-outlined" onclick="resetUiAppearance()"><span class="material-icons-round">restart_alt</span> 恢复默认透明度</button>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeSettings()">关闭</button>
    </div>
  </div>
</div>

<!-- Orphan File Cleanup Modal -->
<div class="modal-overlay" id="orphanModal" onclick="if(event.target===this)closeOrphanCleanup()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round">cleaning_services</span>
      <span class="modal-title">清扫孤儿文件</span>
    </div>
    <div class="modal-body">
      <p style="font-size:13px;color:var(--on-surface-variant);margin-bottom:12px">
        扫描 R2 存储桶中未被任何文件映射引用的"孤儿"对象。这些对象通常由删除操作异常中断产生，占用存储空间但不可访问。
      </p>
      <div class="orphan-stats" id="orphanStats"></div>
      <label class="orphan-select-all" id="orphanSelectAllLabel" style="display:none">
        <input type="checkbox" id="orphanCheckAll" onchange="toggleOrphanSelectAll()">
        <span>全选 / 取消全选</span>
      </label>
      <div class="orphan-list" id="orphanList">
        <div style="padding:16px;color:var(--on-surface-variant);text-align:center">点击"扫描"按钮查找未被引用的 R2 对象</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeOrphanCleanup()">关闭</button>
      <button class="btn-outlined" id="orphanScanBtn" onclick="scanOrphans()">
        <span class="material-icons-round">search</span> 开始扫描
      </button>
      <button class="fab is-danger" id="orphanDeleteBtn" onclick="deleteSelectedOrphans()" disabled>
        <span class="material-icons-round">delete_forever</span> 删除选中
      </button>
    </div>
  </div>
</div>`, siteTitle);
}

// ── Session (Cookie-based) ──
// ── Shared Folder Config ──
const SHARED_PREFIX = 'shared'; // Shared folder name - accessible without login
const STORAGE_TOTAL_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB per account/node

const SESSION_COOKIE = 'r2drive_session';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;
const STORAGE_NODES_KV_KEY = 'storage_nodes';
const MULTIPART_SESSION_PREFIX = 'multipart_session_';
const R2_MULTIPART_SESSION_PREFIX = 'r2multipart_session_';
const D1_KV_TABLE = 'r2drive_kv';
const MAIN_STORAGE_NODE_ID = 'main';
const FS_FILE_PREFIX = 'r2drive:fs:file:';
const FS_FOLDER_PREFIX = 'r2drive:fs:folder:';
const FS_DIR_PREFIX = 'r2drive:fs:dir:';
const NODE_PART_PREFIX = 'r2drive_node_part_';
const STORAGE_NODE_USAGE_PREFIX = 'storage_node_usage:';
const SHARE_LINK_PREFIX = 'share_link:';
const SHARE_AUTH_COOKIE_PREFIX = 'r2drive_share_';
const UI_SETTINGS_KV_KEY = 'ui_settings';
const UI_DRIVE_BG_R2_KEY = 'r2drive_ui_background.jpg';
const MANIFEST_CONTENT_TYPE = 'application/vnd.r2drive.manifest+json';
const MANIFEST_VERSION = 1;
const DOWNLOAD_RANGE_SIZE_BYTES = 32 * 1024 * 1024;
const DOWNLOAD_OUTPUT_CHUNK_BYTES = 256 * 1024;
const DOWNLOAD_NODE_FETCH_RETRIES = 3;
const DISTRIBUTED_UPLOAD_THRESHOLD_BYTES = 512 * 1024; // 512 KB - 超过此大小的文件使用分布式存储
const BACKUP_DIRS_PREFIX = 'backup_dirs:'; // 备份目录同步 - 跨设备保留同步目录

const SESSION_FUTURE_SKEW_MS = 5 * 60 * 1000;

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a = '', b = '') {
  const left = String(a || '');
  const right = String(b || '');
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

async function hmacHex(secret, data) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret || '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', keyMaterial, encoder.encode(String(data || '')));
  return bytesToHex(sig);
}

async function sha256Hex(data) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(data || '')));
  return bytesToHex(digest);
}

async function generateToken(password, secret) {
  const t = Date.now();
  const n = crypto.randomUUID().replace(/-/g, '');
  const s = await hmacHex(secret, `session:v2:${t}:${n}`);
  return btoa(JSON.stringify({ v: 2, t, n, s }));
}

async function verifyToken(token, secret) {
  try {
    if (!token || !secret) return false;
    const { v, t, n, s } = JSON.parse(atob(token));
    const issuedAt = Number(t);
    const now = Date.now();
    if (v !== 2) return false;
    if (!Number.isFinite(issuedAt)) return false;
    if (issuedAt > now + SESSION_FUTURE_SKEW_MS) return false;
    if (now - issuedAt > SESSION_DURATION) return false;
    if (!/^[a-f0-9]{64}$/i.test(String(s || ''))) return false;
    if (!/^[a-f0-9]{32,64}$/i.test(String(n || ''))) return false;
    const expected = await hmacHex(secret, `session:v2:${issuedAt}:${n}`);
    return constantTimeEqual(String(s).toLowerCase(), expected);
  } catch { return false; }
}

function getCookie(request, name) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function isUnsafeMethod(method = '') {
  return !['GET', 'HEAD', 'OPTIONS'].includes(String(method || '').toUpperCase());
}

function isSameOriginRequest(request) {
  const explicit = request.headers.get('X-R2Drive-CSRF') || '';
  if (explicit === 'same-origin') return true;

  const url = new URL(request.url);
  const origin = request.headers.get('Origin') || '';
  if (origin) {
    try {
      return new URL(origin).origin === url.origin;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('Referer') || '';
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch {
      return false;
    }
  }

  return false;
}

function csrfErrorResponse() {
  return jsonResponse({ ok: false, error: 'CSRF check failed' }, 403);
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
      'Cache-Control': 'no-store'
    }
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function mapWithConcurrency(items, limit, mapper) {
  const list = Array.from(items || []);
  const concurrency = Math.max(1, Math.min(Number(limit) || 1, list.length || 1));
  let next = 0;
  const results = new Array(list.length);
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < list.length) {
      const index = next++;
      results[index] = await mapper(list[index], index);
    }
  }));
  return results;
}

function getDownloadRangeSize(env) {
  const configuredMb = Number(env.DOWNLOAD_RANGE_SIZE_MB || 0);
  const configured = configuredMb > 0 ? configuredMb * 1024 * 1024 : DOWNLOAD_RANGE_SIZE_BYTES;
  return Math.min(32 * 1024 * 1024, Math.max(1024 * 1024, Math.floor(configured)));
}

function normalizeNodeUrl(url = '') {
  return String(url || '').trim().replace(/\/+$/, '');
}

function sanitizeNode(node = {}) {
  return {
    id: String(node.id || '').trim(),
    name: String(node.name || '').trim(),
    url: normalizeNodeUrl(node.url),
    token: String(node.token || '').trim(),
    enabled: node.enabled !== false,
    weight: Math.max(1, parseInt(node.weight || '1', 10) || 1),
    createdAt: String(node.createdAt || '').trim()
  };
}

function publicNode(node) {
  return {
    id: node.id,
    name: node.name,
    url: node.url,
    enabled: node.enabled !== false,
    weight: node.weight || 1,
    createdAt: node.createdAt || ''
  };
}

function mainStorageNode() {
  return {
    id: MAIN_STORAGE_NODE_ID,
    name: '主控账号',
    url: '',
    token: '',
    enabled: true,
    createdAt: '1970-01-01T00:00:00.000Z',
    storageType: 'r2'
  };
}

async function getStorageNodes(env, includeDisabled = false) {
  if (!hasMetadataStore(env)) return [];
  const raw = await requireFsKv(env).get(STORAGE_NODES_KV_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const nodes = parsed.map(sanitizeNode).filter(node => node.id && node.url && node.token);
    return includeDisabled ? nodes : nodes.filter(node => node.enabled !== false);
  } catch {
    return [];
  }
}

async function saveStorageNodes(env, nodes) {
  await requireFsKv(env).put(STORAGE_NODES_KV_KEY, JSON.stringify(nodes.map(sanitizeNode)));
}

async function calculateR2Usage(R2) {
  let totalUsed = 0;
  let cursor;
  let safety = 0;
  do {
    const listed = await R2.list({ cursor, limit: 1000, include: ['customMetadata'] });
    for (const obj of listed.objects) {
      totalUsed += obj.size;
    }
    cursor = listed.cursor;
    safety++;
    if (safety > 100) break;
  } while (cursor);
  return totalUsed;
}

function publicFileEntry(entry) {
  return {
    name: entry.name || virtualPathName(entry.path),
    size: Number(entry.size || 0),
    uploaded: entry.uploaded || entry.updatedAt || '',
    etag: entry.etag || ''
  };
}

const d1SchemaReady = new WeakMap();

function hasMetadataStore(env) {
  return !!(env.DB || env.CLIPBOARD_KV);
}

async function ensureD1KvSchema(DB) {
  if (d1SchemaReady.get(DB)) return;
  await DB.prepare(`
    CREATE TABLE IF NOT EXISTS ${D1_KV_TABLE} (
      "key" TEXT PRIMARY KEY,
      "value" TEXT NOT NULL,
      expires_at INTEGER
    )
  `).run();
  await DB.prepare(`
    CREATE INDEX IF NOT EXISTS idx_${D1_KV_TABLE}_expires_at
      ON ${D1_KV_TABLE} (expires_at)
  `).run();
  d1SchemaReady.set(DB, true);
}

function prefixUpperBound(prefix) {
  return prefix ? prefix + '\uffff' : '\uffff';
}

function d1KvStore(DB) {
  return {
    async get(key) {
      await ensureD1KvSchema(DB);
      const row = await DB.prepare(`SELECT "value", expires_at FROM ${D1_KV_TABLE} WHERE "key" = ?`)
        .bind(key)
        .first();
      if (!row) return null;
      const expiresAt = Number(row.expires_at || 0);
      if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000)) {
        await this.delete(key);
        return null;
      }
      return row.value;
    },
    async put(key, value, options = {}) {
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const expiresAt = options.expiration
        ? Number(options.expiration)
        : (options.expirationTtl ? now + Number(options.expirationTtl) : null);
      await DB.prepare(`
        INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at)
        VALUES (?, ?, ?)
        ON CONFLICT("key") DO UPDATE SET "value" = excluded."value", expires_at = excluded.expires_at
      `).bind(key, String(value), Number.isFinite(expiresAt) ? expiresAt : null).run();
    },
    async delete(key) {
      await ensureD1KvSchema(DB);
      await DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(key).run();
    },
    async batchDelete(keys) {
      const unique = [...new Set(keys.filter(Boolean))];
      if (!unique.length) return;
      await ensureD1KvSchema(DB);
      const BATCH_SIZE = 100;
      for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const chunk = unique.slice(i, i + BATCH_SIZE);
        const stmts = chunk.map(k =>
          DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(k)
        );
        await DB.batch(stmts);
      }
    },
    async batchGetJson(keys) {
      const unique = [...new Set(keys.filter(Boolean))];
      if (!unique.length) return new Map();
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const BATCH_SIZE = 100;
      const result = new Map();
      for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const chunk = unique.slice(i, i + BATCH_SIZE);
        const stmts = chunk.map(k =>
          DB.prepare(`SELECT "value", expires_at FROM ${D1_KV_TABLE} WHERE "key" = ? AND (expires_at IS NULL OR expires_at > ?)`).bind(k, now)
        );
        const results = await DB.batch(stmts);
        results.forEach((res, idx) => {
          if (res.results && res.results.length > 0) {
            try { result.set(chunk[idx], JSON.parse(res.results[0].value)); } catch {}
          }
        });
      }
      return result;
    },
    async list({ prefix = '', cursor = '', limit = 1000 } = {}) {
      await ensureD1KvSchema(DB);
      const pageSize = Math.max(1, Math.min(1000, Number(limit || 1000)));
      const offset = Math.max(0, parseInt(cursor || '0', 10) || 0);
      const now = Math.floor(Date.now() / 1000);
      const result = await DB.prepare(`
        SELECT "key" AS name
        FROM ${D1_KV_TABLE}
        WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)
        ORDER BY "key"
        LIMIT ? OFFSET ?
      `).bind(prefix, prefixUpperBound(prefix), now, pageSize + 1, offset).all();
      const rows = result.results || [];
      return {
        keys: rows.slice(0, pageSize).map(row => ({ name: row.name })),
        cursor: rows.length > pageSize ? String(offset + pageSize) : undefined
      };
    }
  };
}

function requireFsKv(env) {
  if (env.DB) return d1KvStore(env.DB);
  if (!env.CLIPBOARD_KV) throw new Error('DB binding is required for file path mapping');
  return env.CLIPBOARD_KV;
}

// ── Backup Directory Sync ──
// 备份目录同步：用户独立客户端的备份目录保存，用于跨设备保留同步目录

/**
 * 获取指定客户端的备份目录列表
 * @param {object} env - Worker 环境变量
 * @param {string} clientId - 客户端唯一标识
 * @returns {Promise<string[]>} 备份目录路径数组
 */
async function getBackupDirs(env, clientId) {
  if (!clientId || !hasMetadataStore(env)) return [];
  const raw = await requireFsKv(env).get(BACKUP_DIRS_PREFIX + clientId);
  if (!raw) return [];
  try {
    const dirs = JSON.parse(raw);
    return Array.isArray(dirs) ? dirs.filter(d => typeof d === 'string' && d.trim()) : [];
  } catch {
    return [];
  }
}

/**
 * 保存客户端备份目录列表（全量替换）
 * @param {object} env - Worker 环境变量
 * @param {string} clientId - 客户端唯一标识
 * @param {string[]} dirs - 备份目录路径数组
 */
async function saveBackupDirs(env, clientId, dirs) {
  if (!clientId || !hasMetadataStore(env)) return;
  const cleanDirs = Array.isArray(dirs)
    ? [...new Set(dirs.map(d => String(d || '').trim()).filter(Boolean))]
    : [];
  await requireFsKv(env).put(BACKUP_DIRS_PREFIX + clientId, JSON.stringify(cleanDirs));
}

/**
 * 添加单个备份目录到客户端列表
 * @param {object} env
 * @param {string} clientId
 * @param {string} dirPath
 * @returns {Promise<string[]>} 更新后的目录列表
 */
async function addBackupDir(env, clientId, dirPath) {
  const cleanPath = String(dirPath || '').trim();
  if (!cleanPath) throw new Error('invalid path');
  const dirs = await getBackupDirs(env, clientId);
  if (!dirs.includes(cleanPath)) {
    dirs.push(cleanPath);
    await saveBackupDirs(env, clientId, dirs);
  }
  return dirs;
}

/**
 * 移除客户端备份目录中的一个路径
 * @param {object} env
 * @param {string} clientId
 * @param {string} dirPath
 * @returns {Promise<string[]>} 更新后的目录列表
 */
async function removeBackupDir(env, clientId, dirPath) {
  const cleanPath = String(dirPath || '').trim();
  const dirs = await getBackupDirs(env, clientId);
  const newDirs = dirs.filter(d => d !== cleanPath);
  if (newDirs.length !== dirs.length) {
    await saveBackupDirs(env, clientId, newDirs);
  }
  return newDirs;
}

/**
 * 清空客户端所有备份目录
 * @param {object} env
 * @param {string} clientId
 */
async function clearBackupDirs(env, clientId) {
  if (!clientId || !hasMetadataStore(env)) return;
  await requireFsKv(env).delete(BACKUP_DIRS_PREFIX + clientId);
}

function normalizeVirtualPath(path = '') {
  return String(path || '')
    .replace(/\\/g, '/')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .split('/')
    .filter(Boolean)
    .join('/');
}

function assertVirtualPath(path = '', options = {}) {
  const clean = normalizeVirtualPath(path);
  if (!clean && !options.allowRoot) throw new Error('invalid path');
  if (/[\u0000-\u001F]/.test(clean)) throw new Error('invalid path');
  const parts = clean.split('/').filter(Boolean);
  if (parts.some(part => part === '.' || part === '..')) throw new Error('invalid path');
  return clean;
}

function virtualPathName(path = '') {
  return normalizeVirtualPath(path).split('/').filter(Boolean).pop() || '';
}

function virtualParentPath(path = '') {
  const parts = normalizeVirtualPath(path).split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}

function joinVirtualPath(base, name) {
  const cleanBase = normalizeVirtualPath(base);
  const cleanName = normalizeVirtualPath(name);
  if (!cleanBase) return cleanName;
  if (!cleanName) return cleanBase;
  return cleanBase + '/' + cleanName;
}

function isVirtualChildPath(path, parent) {
  const cleanPath = normalizeVirtualPath(path);
  const cleanParent = normalizeVirtualPath(parent);
  return !!cleanParent && cleanPath.startsWith(cleanParent + '/');
}

function fileEntryKey(path = '') {
  return FS_FILE_PREFIX + normalizeVirtualPath(path);
}

function folderEntryKey(path = '') {
  return FS_FOLDER_PREFIX + normalizeVirtualPath(path);
}

function directoryIndexKey(path = '') {
  return FS_DIR_PREFIX + normalizeVirtualPath(path);
}

async function kvGetJson(env, key) {
  const raw = await requireFsKv(env).get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function kvPutJson(env, key, data, options) {
  await requireFsKv(env).put(key, JSON.stringify(data), options);
}

async function kvGetRaw(env, key) {
  return requireFsKv(env).get(key);
}

async function kvPutRaw(env, key, value, options) {
  await requireFsKv(env).put(key, value, options);
}

async function kvDelete(env, key) {
  await requireFsKv(env).delete(key);
}

async function kvListKeys(env, prefix) {
  const keys = [];
  let cursor;
  let safety = 0;
  do {
    const listed = await requireFsKv(env).list({ prefix, cursor, limit: 1000 });
    keys.push(...(listed.keys || []).map(item => item.name));
    cursor = listed.cursor;
    safety++;
    if (safety > 1000) throw new Error('too many metadata list pages');
  } while (cursor);
  return keys;
}

function shareEntryKey(id = '') {
  return SHARE_LINK_PREFIX + String(id || '').trim();
}

function normalizeShareId(id = '') {
  const clean = String(id || '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(clean) ? clean : '';
}

function requestedShareId(value) {
  if (!String(value || '').trim()) return crypto.randomUUID().replace(/-/g, '');
  const id = normalizeShareId(value);
  if (!id) throw new Error('分享后缀须为 1–64 位英文字母、数字、下划线或短横线，且以字母或数字开头');
  return id;
}

// D1's primary key makes suffix reservation atomic, including concurrent creates.
async function insertShare(env, share, previousId = '') {
  const normalized = normalizeShareRecord({ ...share, updatedAt: new Date().toISOString() });
  if (!normalized) throw new Error('invalid share');
  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const insert = env.DB.prepare(`INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at) VALUES (?, ?, NULL)`)
      .bind(shareEntryKey(normalized.id), JSON.stringify(normalized));
    try {
      if (previousId) {
        await env.DB.batch([insert, env.DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(shareEntryKey(previousId))]);
      } else {
        await insert.run();
      }
    } catch (err) {
      if (await getShare(env, normalized.id)) throw new Error('分享后缀已被使用，请更换');
      throw err;
    }
  } else {
    if (await getShare(env, normalized.id)) throw new Error('分享后缀已被使用，请更换');
    await saveShare(env, normalized);
    if (previousId) await deleteShare(env, previousId);
  }
}

function shareAuthCookieName(id = '') {
  return SHARE_AUTH_COOKIE_PREFIX + normalizeShareId(id);
}

function shareNeedsPassword(share) {
  return !!share?.passwordHash;
}

function parseShareExpiresAt(value, ttlSeconds) {
  if (value) {
    const ts = Date.parse(value);
    if (!Number.isFinite(ts)) throw new Error('invalid expiresAt');
    return new Date(ts).toISOString();
  }
  const ttl = Number(ttlSeconds || 0);
  if (ttl > 0) return new Date(Date.now() + ttl * 1000).toISOString();
  return '';
}

function parseShareMaxAccesses(value) {
  const max = Number(value || 0);
  if (!max) return 0;
  if (!Number.isInteger(max) || max < 1) throw new Error('invalid maxAccesses');
  return max;
}

function normalizeShareRecord(data) {
  if (!data || data.type !== 'share') return null;
  const id = normalizeShareId(data.id);
  const path = normalizeVirtualPath(data.path || '');
  const targetType = data.targetType === 'folder' ? 'folder' : 'file';
  if (!id || !path) return null;
  return {
    type: 'share',
    id,
    path,
    targetType,
    passwordHash: String(data.passwordHash || ''),
    expiresAt: String(data.expiresAt || ''),
    maxAccesses: Math.max(0, Number(data.maxAccesses || 0) || 0),
    accessCount: Math.max(0, Number(data.accessCount || 0) || 0),
    passwordSalt: String(data.passwordSalt || id),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || '')
  };
}

function publicShare(share) {
  const normalized = normalizeShareRecord(share);
  if (!normalized) return null;
  return {
    id: normalized.id,
    path: normalized.path,
    targetType: normalized.targetType,
    hasPassword: shareNeedsPassword(normalized),
    expiresAt: normalized.expiresAt,
    maxAccesses: normalized.maxAccesses,
    accessCount: normalized.accessCount,
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
    url: '/s/' + normalized.id,
    downloadUrl: normalized.targetType === 'file' && !shareNeedsPassword(normalized) ? shareDownloadHref(normalized) : '',
    inactiveReason: shareInactiveReason(normalized)
  };
}

async function getShare(env, id) {
  const cleanId = normalizeShareId(id);
  if (!cleanId) return null;
  return normalizeShareRecord(await kvGetJson(env, shareEntryKey(cleanId)));
}

async function saveShare(env, share) {
  const normalized = normalizeShareRecord(share);
  if (!normalized) throw new Error('invalid share');
  await kvPutJson(env, shareEntryKey(normalized.id), {
    ...normalized,
    updatedAt: new Date().toISOString()
  });
}

async function deleteShare(env, id) {
  const cleanId = normalizeShareId(id);
  if (!cleanId) return false;
  await kvDelete(env, shareEntryKey(cleanId));
  return true;
}

async function listShares(env, filterPath = '') {
  const keys = await kvListKeys(env, SHARE_LINK_PREFIX);
  const shares = (await Promise.all(keys.map(key => kvGetJson(env, key))))
    .map(normalizeShareRecord)
    .filter(Boolean);
  const cleanFilter = normalizeVirtualPath(filterPath || '');
  return shares
    .filter(share => !cleanFilter || share.path === cleanFilter)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

async function getShareTargetType(env, path) {
  const clean = assertVirtualPath(path);
  if (await getFileEntry(env, clean)) return 'file';
  if (await getFolderEntry(env, clean)) return 'folder';
  throw new Error('not found');
}

async function hashSharePassword(password, id, env) {
  const secret = env.ACCESS_PASSWORD || env.STORAGE_NODE_TOKEN || '';
  const payload = `share-password:v1:${id}:${String(password || '')}`;
  return secret ? hmacHex(secret, payload) : sha256Hex(payload);
}

async function verifySharePassword(share, password, env) {
  if (!shareNeedsPassword(share)) return true;
  const expected = await hashSharePassword(password, share.passwordSalt || share.id, env);
  return constantTimeEqual(expected, share.passwordHash);
}

async function createShare(env, body = {}) {
  const cleanPath = assertVirtualPath(body.path || '');
  const targetType = await getShareTargetType(env, cleanPath);
  const id = requestedShareId(body.suffix);
  const now = new Date().toISOString();
  const password = String(body.password || '');
  const expiresAt = parseShareExpiresAt(body.expiresAt, body.ttlSeconds);
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new Error('expiresAt must be in the future');
  const share = {
    type: 'share',
    id,
    path: cleanPath,
    targetType,
    passwordHash: password ? await hashSharePassword(password, id, env) : '',
    passwordSalt: id,
    expiresAt,
    maxAccesses: parseShareMaxAccesses(body.maxAccesses),
    accessCount: 0,
    createdAt: now,
    updatedAt: now
  };
  await insertShare(env, share);
  return normalizeShareRecord(share);
}

async function updateShare(env, id, body = {}) {
  const share = await getShare(env, id);
  if (!share) throw new Error('not found');
  const updated = { ...share };
  if (Object.prototype.hasOwnProperty.call(body, 'suffix')) {
    updated.id = requestedShareId(body.suffix);
  }

  if (Object.prototype.hasOwnProperty.call(body, 'expiresAt') || Object.prototype.hasOwnProperty.call(body, 'ttlSeconds')) {
    const expiresAt = parseShareExpiresAt(body.expiresAt, body.ttlSeconds);
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new Error('expiresAt must be in the future');
    updated.expiresAt = expiresAt;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'maxAccesses')) {
    updated.maxAccesses = parseShareMaxAccesses(body.maxAccesses);
  }

  if (body.passwordMode === 'clear') {
    updated.passwordHash = '';
  } else if (body.passwordMode === 'set' || String(body.password || '')) {
    const password = String(body.password || '');
    if (!password) throw new Error('missing password');
    updated.passwordSalt = updated.passwordSalt || updated.id;
    updated.passwordHash = await hashSharePassword(password, updated.passwordSalt, env);
  }

  if (body.resetAccessCount === true) updated.accessCount = 0;
  if (updated.id !== share.id) await insertShare(env, updated, share.id);
  else await saveShare(env, updated);
  return getShare(env, updated.id);
}

async function refreshShareLink(env, id) {
  const share = await getShare(env, id);
  if (!share) throw new Error('not found');
  const now = new Date().toISOString();
  const refreshed = {
    ...share,
    id: crypto.randomUUID().replace(/-/g, ''),
    passwordSalt: share.passwordSalt || share.id,
    accessCount: 0,
    createdAt: now,
    updatedAt: now
  };
  await insertShare(env, refreshed, share.id);
  return getShare(env, refreshed.id);
}

function shareInactiveReason(share) {
  if (!share) return 'not_found';
  if (share.expiresAt) {
    const expiresAt = Date.parse(share.expiresAt);
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) return 'expired';
  }
  if (share.maxAccesses && share.accessCount >= share.maxAccesses) return 'access_limit';
  return '';
}

async function consumeShareAccess(env, share) {
  const reason = shareInactiveReason(share);
  if (reason) throw new Error(reason);
  const updated = {
    ...share,
    accessCount: Math.max(0, Number(share.accessCount || 0)) + 1,
    updatedAt: new Date().toISOString()
  };
  await saveShare(env, updated);
  return normalizeShareRecord(updated);
}

function shareTokenSecret(env, share) {
  return env.ACCESS_PASSWORD || env.STORAGE_NODE_TOKEN || share.passwordHash || share.id;
}

async function generateShareAccessToken(share, env) {
  const t = Date.now();
  const n = crypto.randomUUID().replace(/-/g, '');
  const version = share.updatedAt || share.createdAt || '';
  const payload = `share-auth:v1:${share.id}:${version}:${t}:${n}`;
  const s = await hmacHex(shareTokenSecret(env, share), payload);
  return btoa(JSON.stringify({ v: 1, id: share.id, t, n, s }));
}

async function verifyShareAccessToken(token, share, env) {
  try {
    if (!token || !shareNeedsPassword(share)) return false;
    const { v, id, t, n, s } = JSON.parse(atob(token));
    const issuedAt = Number(t);
    const now = Date.now();
    if (v !== 1 || id !== share.id) return false;
    if (!Number.isFinite(issuedAt) || issuedAt > now + SESSION_FUTURE_SKEW_MS) return false;
    if (now - issuedAt > SESSION_DURATION) return false;
    if (!/^[a-f0-9]{64}$/i.test(String(s || ''))) return false;
    if (!/^[a-f0-9]{32,64}$/i.test(String(n || ''))) return false;
    const version = share.updatedAt || share.createdAt || '';
    const payload = `share-auth:v1:${share.id}:${version}:${issuedAt}:${n}`;
    const expected = await hmacHex(shareTokenSecret(env, share), payload);
    return constantTimeEqual(String(s).toLowerCase(), expected);
  } catch {
    return false;
  }
}

async function hasShareAccess(request, env, share) {
  if (!shareNeedsPassword(share)) return true;
  return verifyShareAccessToken(getCookie(request, shareAuthCookieName(share.id)), share, env);
}

function shareCookieMaxAge(share) {
  let seconds = Math.floor(SESSION_DURATION / 1000);
  if (share?.expiresAt) {
    const expiresAt = Date.parse(share.expiresAt);
    if (Number.isFinite(expiresAt)) seconds = Math.min(seconds, Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
  }
  return Math.max(0, seconds);
}

function shareTargetPath(share, subPath = '') {
  const relative = assertVirtualPath(subPath || '', { allowRoot: true });
  if (share.targetType === 'file') {
    if (relative) throw new Error('invalid share path');
    return share.path;
  }
  return joinVirtualPath(share.path, relative);
}

function normalizeDirectoryIndex(index, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const folderNames = new Set(Array.isArray(index?.folders) ? index.folders.map(normalizeVirtualPath).filter(name => name && !name.includes('/')) : []);
  const fileMap = new Map();
  if (Array.isArray(index?.files)) {
    for (const file of index.files) {
      const name = normalizeVirtualPath(file?.name || '');
      if (!name || name.includes('/')) continue;
      fileMap.set(name, {
        name,
        size: Number(file.size || 0),
        uploaded: file.uploaded || '',
        etag: file.etag || ''
      });
    }
  }
  return {
    version: 1,
    path: clean,
    folders: [...folderNames].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    files: [...fileMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
    updatedAt: index?.updatedAt || new Date().toISOString()
  };
}

async function putDirectoryIndex(env, path, index) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  await kvPutJson(env, directoryIndexKey(clean), normalizeDirectoryIndex({
    ...index,
    updatedAt: new Date().toISOString()
  }, clean));
}

async function rebuildDirectoryIndexFromKv(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const folderPrefix = FS_FOLDER_PREFIX + (clean ? clean + '/' : '');
  const filePrefix = FS_FILE_PREFIX + (clean ? clean + '/' : '');

  const folderNames = new Set();
  for (const key of await kvListKeys(env, folderPrefix)) {
    const relative = key.slice(folderPrefix.length);
    if (relative && !relative.includes('/')) folderNames.add(relative);
  }

  const fileKeys = [];
  for (const key of await kvListKeys(env, filePrefix)) {
    const relative = key.slice(filePrefix.length);
    if (relative && !relative.includes('/')) fileKeys.push(key);
  }

  const files = (await Promise.all(fileKeys.map(key => kvGetJson(env, key))))
    .filter(entry => entry?.type === 'file')
    .map(publicFileEntry);

  const index = normalizeDirectoryIndex({ folders: [...folderNames], files }, clean);
  await putDirectoryIndex(env, clean, index);
  return index;
}

async function getDirectoryIndex(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const index = await kvGetJson(env, directoryIndexKey(clean));
  if (index?.version === 1) return normalizeDirectoryIndex(index, clean);
  return rebuildDirectoryIndexFromKv(env, clean);
}

async function mutateDirectoryIndex(env, path, mutator) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  mutator(index);
  await putDirectoryIndex(env, clean, index);
}

async function addFolderToDirectoryIndex(env, folderPath) {
  const clean = assertVirtualPath(folderPath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    if (!index.folders.includes(name)) index.folders.push(name);
  });
  if (!await kvGetJson(env, directoryIndexKey(clean))) {
    await putDirectoryIndex(env, clean, { folders: [], files: [] });
  }
}

async function removeFolderFromDirectoryIndex(env, folderPath) {
  const clean = assertVirtualPath(folderPath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    index.folders = index.folders.filter(item => item !== name);
  });
}

async function addFileToDirectoryIndex(env, entry) {
  const clean = assertVirtualPath(entry.path);
  const parent = virtualParentPath(clean);
  const file = publicFileEntry({ ...entry, path: clean });
  await mutateDirectoryIndex(env, parent, index => {
    index.files = index.files.filter(item => item.name !== file.name);
    index.files.push(file);
  });
}

async function removeFileFromDirectoryIndex(env, filePath) {
  const clean = assertVirtualPath(filePath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    index.files = index.files.filter(item => item.name !== name);
  });
}

async function deleteDirectoryIndex(env, path) {
  const clean = assertVirtualPath(path);
  await requireFsKv(env).delete(directoryIndexKey(clean));
}

async function removeDeletedItemsFromParentIndexes(env, filePaths = [], folderPaths = []) {
  const updates = new Map();
  const getUpdate = path => {
    const clean = assertVirtualPath(path, { allowRoot: true });
    if (!updates.has(clean)) updates.set(clean, { files: new Set(), folders: new Set() });
    return updates.get(clean);
  };

  for (const filePath of filePaths) {
    const clean = assertVirtualPath(filePath);
    getUpdate(virtualParentPath(clean)).files.add(virtualPathName(clean));
  }

  const folderSet = new Set(folderPaths.map(path => assertVirtualPath(path)));
  for (const folderPath of folderSet) {
    const parent = virtualParentPath(folderPath);
    if (folderSet.has(parent)) continue;
    getUpdate(parent).folders.add(virtualPathName(folderPath));
  }

  await mapWithConcurrency([...updates.entries()], 8, async ([parent, change]) => {
    await mutateDirectoryIndex(env, parent, index => {
      if (change.files.size) index.files = index.files.filter(item => !change.files.has(item.name));
      if (change.folders.size) index.folders = index.folders.filter(item => !change.folders.has(item));
    });
  });
}

async function getFileEntry(env, path) {
  const clean = assertVirtualPath(path);
  const entry = await kvGetJson(env, fileEntryKey(clean));
  return entry?.type === 'file' && entry.storageKey ? { ...entry, path: clean, name: entry.name || virtualPathName(clean) } : null;
}

async function getFolderEntry(env, path) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  if (!clean) return { type: 'folder', path: '', name: '', createdAt: '' };
  const entry = await kvGetJson(env, folderEntryKey(clean));
  return entry?.type === 'folder' ? { ...entry, path: clean, name: entry.name || virtualPathName(clean) } : null;
}

async function ensureFolderHierarchy(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  if (!clean) return;
  const parts = clean.split('/').filter(Boolean);
  let current = '';
  for (const part of parts) {
    current = current ? current + '/' + part : part;
    if (await getFileEntry(env, current)) throw new Error('parent path is a file');
    const existing = await getFolderEntry(env, current);
    if (!existing) {
      const now = new Date().toISOString();
      await kvPutJson(env, folderEntryKey(current), {
        type: 'folder',
        path: current,
        name: virtualPathName(current),
        createdAt: now,
        updatedAt: now
      });
      await addFolderToDirectoryIndex(env, current);
    }
  }
}

async function putFolderEntry(env, path) {
  const clean = assertVirtualPath(path);
  if (await getFileEntry(env, clean)) throw new Error('path exists as file');
  await ensureFolderHierarchy(env, virtualParentPath(clean));
  const now = new Date().toISOString();
  const existing = await getFolderEntry(env, clean);
  await kvPutJson(env, folderEntryKey(clean), {
    type: 'folder',
    path: clean,
    name: virtualPathName(clean),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  });
  await addFolderToDirectoryIndex(env, clean);
}

function manifestSizeFromMetadata(meta) {
  const manifestSize = meta?.customMetadata?.r2driveSize ? parseInt(meta.customMetadata.r2driveSize, 10) : null;
  return Number.isFinite(manifestSize) ? manifestSize : null;
}

function fileEntryFromR2Meta(path, storageKey, meta, overrides = {}) {
  const clean = assertVirtualPath(path);
  const size = Number.isFinite(Number(overrides.size))
    ? Number(overrides.size)
    : (manifestSizeFromMetadata(meta) ?? Number(meta?.size || 0));
  const uploaded = overrides.uploaded || (meta?.uploaded ? new Date(meta.uploaded).toISOString() : new Date().toISOString());
  return {
    type: 'file',
    path: clean,
    name: virtualPathName(clean),
    storageKey,
    size,
    uploaded,
    contentType: overrides.contentType || meta?.httpMetadata?.contentType || getMimeType(clean),
    etag: overrides.etag || meta?.etag || '',
    storageType: overrides.storageType || (hasManifestMetadata(meta) ? 'distributed' : 'r2'),
    createdAt: overrides.createdAt || uploaded,
    updatedAt: new Date().toISOString()
  };
}

async function putFileEntry(env, entry) {
  const clean = assertVirtualPath(entry.path);
  if (await getFolderEntry(env, clean)) throw new Error('path exists as folder');
  await ensureFolderHierarchy(env, virtualParentPath(clean));
  const stored = {
    ...entry,
    type: 'file',
    path: clean,
    name: virtualPathName(clean),
    updatedAt: new Date().toISOString()
  };
  await kvPutJson(env, fileEntryKey(clean), stored);
  await addFileToDirectoryIndex(env, stored);
}

function safeStorageName(name = 'file') {
  const clean = String(name || 'file')
    .replace(/[\/\\\u0000-\u001F]/g, '_')
    .replace(/^\.{1,2}$/, '_')
    .trim();
  return (clean || 'file').slice(0, 160);
}

async function hasStorageReference(env, storageKey, excludingPaths = new Set()) {
  if (!storageKey) return false;
  const DB = env.DB;
  if (DB) {
    await ensureD1KvSchema(DB);
    const now = Math.floor(Date.now() / 1000);
    const bound = prefixUpperBound(FS_FILE_PREFIX);
    if (excludingPaths.size === 0) {
      const row = await DB.prepare(
        `SELECT 1 FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND json_extract("value", '$.storageKey') = ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`
      ).bind(FS_FILE_PREFIX, bound, storageKey, now).first();
      return !!row;
    }
    const result = await DB.prepare(
      `SELECT "key" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND json_extract("value", '$.storageKey') = ? AND (expires_at IS NULL OR expires_at > ?)`
    ).bind(FS_FILE_PREFIX, bound, storageKey, now).all();
    for (const row of (result.results || [])) {
      const path = row.key.startsWith(FS_FILE_PREFIX) ? row.key.slice(FS_FILE_PREFIX.length) : '';
      if (path && !excludingPaths.has(normalizeVirtualPath(path))) return true;
    }
    return false;
  }
  const entries = await listAllFileEntries(env, '');
  for (const entry of entries) {
    if (entry?.storageKey === storageKey && !excludingPaths.has(normalizeVirtualPath(entry.path))) {
      return true;
    }
  }
  return false;
}

async function findReferencedStorageKeysD1(env, storageKeys) {
  if (!storageKeys.length) return new Set();
  const DB = env.DB;
  if (!DB) {
    const allEntries = await listAllFileEntries(env, '');
    const referenced = new Set();
    const keySet = new Set(storageKeys);
    for (const entry of allEntries) {
      if (entry?.storageKey && keySet.has(entry.storageKey)) referenced.add(entry.storageKey);
    }
    return referenced;
  }
  await ensureD1KvSchema(DB);
  const now = Math.floor(Date.now() / 1000);
  const bound = prefixUpperBound(FS_FILE_PREFIX);
  const referenced = new Set();
  const BATCH_SIZE = 50;
  for (let i = 0; i < storageKeys.length; i += BATCH_SIZE) {
    const chunk = storageKeys.slice(i, i + BATCH_SIZE);
    const statements = chunk.map(sk =>
      DB.prepare(
        `SELECT 1 FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND json_extract("value", '$.storageKey') = ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`
      ).bind(FS_FILE_PREFIX, bound, sk, now)
    );
    const results = await DB.batch(statements);
    results.forEach((result, idx) => {
      if (result.results && result.results.length > 0) referenced.add(chunk[idx]);
    });
  }
  return referenced;
}

async function createStorageKeyForPath(env, R2, logicalPath, prefix = 'file') {
  const baseName = safeStorageName(virtualPathName(logicalPath) || prefix);
  if (!await R2.head(baseName) && !await hasStorageReference(env, baseName)) return baseName;

  for (let i = 0; i < 10; i++) {
    const id = crypto.randomUUID().replace(/-/g, '');
    const key = safeStorageName(prefix + '_' + id + '_' + baseName);
    if (!await R2.head(key) && !await hasStorageReference(env, key)) return key;
  }
  return safeStorageName(prefix + '_' + Date.now() + '_' + baseName);
}

async function cleanupUnreferencedStorage(env, R2, entry) {
  if (!entry?.storageKey) return;
  if (await hasStorageReference(env, entry.storageKey)) return;
  await cleanupStorageEntry(env, R2, entry);
}

async function cleanupStorageEntry(env, R2, entry) {
  if (!entry?.storageKey) return;
  const obj = await R2.get(entry.storageKey);
  const manifest = await readManifestObject(obj);
  if (isManifestFile(manifest)) await deleteManifestParts(manifest, env);
  await R2.delete(entry.storageKey);
}

async function replaceFileEntry(env, R2, entry) {
  const clean = assertVirtualPath(entry.path);
  const existing = await getFileEntry(env, clean);
  await putFileEntry(env, entry);
  if (existing && existing.storageKey !== entry.storageKey) {
    await cleanupUnreferencedStorage(env, R2, existing);
  }
}

async function listDirectory(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  return {
    folders: index.folders,
    files: index.files
  };
}

async function listAllFileEntries(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  const directFiles = await Promise.all(index.files.map(file => getFileEntry(env, joinVirtualPath(clean, file.name))));
  const nestedGroups = await mapWithConcurrency(index.folders, 8, folder => listAllFileEntries(env, joinVirtualPath(clean, folder)));
  const nestedFiles = nestedGroups.flat();
  return [
    ...directFiles.filter(Boolean),
    ...nestedFiles
  ].map(entry => ({ ...entry, path: normalizeVirtualPath(entry.path), name: entry.name || virtualPathName(entry.path) }));
}

async function listFolderPaths(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  const folderGroups = await mapWithConcurrency(index.folders, 8, async folder => {
    const childPath = joinVirtualPath(clean, folder);
    return [childPath, ...await listFolderPaths(env, childPath)];
  });
  return folderGroups.flat();
}

async function getVirtualPathSource(env, path, allowMissing = false) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  if (!clean) {
    if (allowMissing) return { type: 'missing', path: '', files: [], folders: [] };
    throw new Error('invalid path');
  }

  const file = await getFileEntry(env, clean);
  if (file) return { type: 'file', path: clean, file, files: [file], folders: [] };

  const folder = await getFolderEntry(env, clean);
  const files = await listAllFileEntries(env, clean);
  const childFolders = await listFolderPaths(env, clean);
  if (folder || files.length || childFolders.length) {
    return { type: 'folder', path: clean, folders: [clean, ...childFolders], files };
  }

  if (allowMissing) return { type: 'missing', path: clean, files: [], folders: [] };
  throw new Error('not found');
}

function assertVirtualOperationAllowed(source, to) {
  const cleanTo = assertVirtualPath(to);
  if (cleanTo === source.path) throw new Error('source and destination are the same');
  if (source.type === 'folder' && isVirtualChildPath(cleanTo, source.path)) {
    throw new Error('cannot copy or move a folder into itself');
  }
  return cleanTo;
}

function rebaseVirtualPath(path, fromRoot, toRoot) {
  const cleanPath = normalizeVirtualPath(path);
  const cleanFrom = normalizeVirtualPath(fromRoot);
  const cleanTo = normalizeVirtualPath(toRoot);
  const relative = cleanPath === cleanFrom ? '' : cleanPath.slice(cleanFrom.length + 1);
  return joinVirtualPath(cleanTo, relative);
}

async function copyVirtualPath(env, R2, from, to) {
  const source = await getVirtualPathSource(env, from);
  const target = assertVirtualOperationAllowed(source, to);

  if (source.type === 'file') {
    if (await getFolderEntry(env, target)) throw new Error('destination is a folder');
    await replaceFileEntry(env, R2, {
      ...source.file,
      path: target,
      name: virtualPathName(target),
      copiedAt: new Date().toISOString()
    });
    return { type: 'file', copied: 1 };
  }

  if (await getFileEntry(env, target)) throw new Error('destination is a file');
  await putFolderEntry(env, target);

  const folders = source.folders
    .map(folder => rebaseVirtualPath(folder, source.path, target))
    .filter(folder => folder !== target)
    .sort((a, b) => a.length - b.length);
  for (const folder of folders) await putFolderEntry(env, folder);

  for (const file of source.files) {
    const targetPath = rebaseVirtualPath(file.path, source.path, target);
    if (await getFolderEntry(env, targetPath)) throw new Error('destination is a folder');
    await replaceFileEntry(env, R2, {
      ...file,
      path: targetPath,
      name: virtualPathName(targetPath),
      copiedAt: new Date().toISOString()
    });
  }

  return { type: 'folder', copied: source.files.length };
}

async function moveVirtualPath(env, R2, from, to) {
  const source = await getVirtualPathSource(env, from);
  const target = assertVirtualOperationAllowed(source, to);

  if (source.type === 'file') {
    if (await getFolderEntry(env, target)) throw new Error('destination is a folder');
    const overwritten = await getFileEntry(env, target);
    await putFileEntry(env, {
      ...source.file,
      path: target,
      name: virtualPathName(target),
      movedAt: new Date().toISOString()
    });
    await requireFsKv(env).delete(fileEntryKey(source.path));
    await removeFileFromDirectoryIndex(env, source.path);
    if (overwritten && overwritten.storageKey !== source.file.storageKey) {
      await cleanupUnreferencedStorage(env, R2, overwritten);
    }
    return { type: 'file', moved: 1 };
  }

  if (await getFileEntry(env, target)) throw new Error('destination is a file');

  const overwritten = [];
  await putFolderEntry(env, target);
  const folders = source.folders
    .map(folder => rebaseVirtualPath(folder, source.path, target))
    .filter(folder => folder !== target)
    .sort((a, b) => a.length - b.length);
  for (const folder of folders) await putFolderEntry(env, folder);

  for (const file of source.files) {
    const targetPath = rebaseVirtualPath(file.path, source.path, target);
    if (await getFolderEntry(env, targetPath)) throw new Error('destination is a folder');
    const existing = await getFileEntry(env, targetPath);
    if (existing) overwritten.push(existing);
    await putFileEntry(env, {
      ...file,
      path: targetPath,
      name: virtualPathName(targetPath),
      movedAt: new Date().toISOString()
    });
  }

  for (const file of source.files) {
    await requireFsKv(env).delete(fileEntryKey(file.path));
    await removeFileFromDirectoryIndex(env, file.path);
  }
  for (const folder of source.folders.sort((a, b) => b.length - a.length)) {
    await requireFsKv(env).delete(folderEntryKey(folder));
    await removeFolderFromDirectoryIndex(env, folder);
    await deleteDirectoryIndex(env, folder);
  }
  for (const entry of overwritten) await cleanupUnreferencedStorage(env, R2, entry);

  return { type: 'folder', moved: source.files.length };
}

/**
 * Lightweight path collection: traverses directory indexes without reading
 * individual file entries from KV. Much faster than getVirtualPathSource for
 * large folders when only paths (not storage keys) are needed.
 */
async function collectVirtualPathPaths(env, folderPath) {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);

  const filePaths = [];
  const folderPaths = [clean];

  // Collect files from this directory
  for (const file of index.files) {
    filePaths.push(joinVirtualPath(clean, file.name));
  }

  // Recurse into subdirectories
  const subGroups = await mapWithConcurrency(index.folders, 8, async folder => {
    const child = joinVirtualPath(clean, folder);
    const result = await collectVirtualPathPaths(env, child);
    return result;
  });

  for (const sub of subGroups) {
    filePaths.push(...sub.filePaths);
    folderPaths.push(...sub.folderPaths);
  }

  return { filePaths, folderPaths };
}

// Deferred storage cleanup: uses ctx.waitUntil() to keep the worker alive
// until all R2 object deletions complete. Falls back to fire-and-forget
// if ctx is not available (but cleanup may be unreliable in that case).
function scheduleStorageCleanup(env, R2, entries, ctx) {
  if (!entries || !entries.length) return;
  // Clone the data we need so the caller can move on
  const tasks = entries.filter(e => e?.storageKey).map(e => ({ storageKey: e.storageKey, path: e.path }));
  if (!tasks.length) return;
  if (!ctx) {
    console.warn('[scheduleStorageCleanup] called without ctx — cleanup may be killed before completion');
  }
  const cleanupPromise = (async () => {
    try {
      const storageKeys = [...new Set(tasks.map(t => t.storageKey))];
      const referenced = await findReferencedStorageKeysD1(env, storageKeys);
      const toClean = tasks.filter(t => !referenced.has(t.storageKey));
      for (const entry of toClean) {
        try {
          await cleanupStorageEntry(env, R2, entry);
        } catch (e) {
          console.error('[scheduleStorageCleanup] cleanupStorageEntry failed for', entry?.storageKey, ':', e?.message || e);
        }
      }
    } catch (e) {
      console.error('[scheduleStorageCleanup] batch cleanup failed:', e?.message || e);
    }
  })();
  if (ctx) {
    ctx.waitUntil(cleanupPromise);
  }
}

async function batchDeleteKvKeys(env, keys) {
  const kv = requireFsKv(env);
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return;
  if (typeof kv.batchDelete === 'function') {
    await kv.batchDelete(unique);
  } else {
    // Fallback for plain KV namespace
    await mapWithConcurrency(unique, 16, key => kv.delete(key));
  }
}

async function batchGetKvJson(env, keys) {
  const kv = requireFsKv(env);
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return new Map();
  if (typeof kv.batchGetJson === 'function') {
    return kv.batchGetJson(unique);
  }
  // Fallback for plain KV namespace: read individually
  const result = new Map();
  await mapWithConcurrency(unique, 16, async key => {
    const val = await kvGetJson(env, key);
    if (val !== null) result.set(key, val);
  });
  return result;
}

async function deleteVirtualPath(env, R2, path, ctx) {
  const clean = assertVirtualPath(path);
  if (!clean) return { deleted: 0 };

  // Fast path: check if it's a single file
  const fileEntry = await getFileEntry(env, clean);
  if (fileEntry) {
    await requireFsKv(env).delete(fileEntryKey(clean));
    await removeFileFromDirectoryIndex(env, clean);
    scheduleStorageCleanup(env, R2, [fileEntry], ctx);
    return { deleted: 1 };
  }

  // Check if it's a folder
  const folderEntry = await getFolderEntry(env, clean);
  if (!folderEntry && clean) {
    // Doesn't exist
    return { deleted: 0 };
  }

  // Folder: use lightweight path collection to avoid N+1 KV reads
  const { filePaths, folderPaths } = await collectVirtualPathPaths(env, clean);

  if (!filePaths.length && folderPaths.length <= 1) {
    // Empty folder: just delete the folder entry and directory index
    await batchDeleteKvKeys(env, [folderEntryKey(clean), directoryIndexKey(clean)]);
    await removeFolderFromDirectoryIndex(env, clean);
    return { deleted: 1 };
  }

  // 1. Batch-read all file entries to collect storage keys (before deletion)
  const fileEntryKeys = filePaths.map(p => fileEntryKey(p));
  const fileEntryMap = await batchGetKvJson(env, fileEntryKeys);

  const storageEntries = [];
  for (const [key, entry] of fileEntryMap) {
    if (entry?.storageKey) {
      const filePath = key.startsWith(FS_FILE_PREFIX) ? key.slice(FS_FILE_PREFIX.length) : '';
      storageEntries.push({ storageKey: entry.storageKey, path: filePath, ...entry });
    }
  }

  // 2. Update parent directory indexes
  const sortedFolders = folderPaths.sort((a, b) => b.length - a.length);
  await removeDeletedItemsFromParentIndexes(env, filePaths, sortedFolders);

  // 3. Batch-delete all metadata (file entries + folder entries + directory indexes)
  const allKeys = [
    ...fileEntryKeys,
    ...sortedFolders.flatMap(f => [folderEntryKey(f), directoryIndexKey(f)])
  ];
  await batchDeleteKvKeys(env, allKeys);

  // 4. Storage cleanup: deferred via ctx.waitUntil()
  scheduleStorageCleanup(env, R2, storageEntries, ctx);

  return { deleted: filePaths.length + sortedFolders.length };
}

async function deleteMultipleVirtualPaths(env, R2, paths, ctx) {
  const cleanPaths = [...new Set(paths.map(p => normalizeVirtualPath(p)).filter(Boolean))];
  if (!cleanPaths.length) return { deleted: 0, cleanupFailed: 0 };

  // Separate files and folders, collecting paths using lightweight index traversal
  const allFilePaths = [];
  const allFolderPaths = [];
  const allStorageEntries = [];

  for (const p of cleanPaths) {
    // Fast check: is it a file?
    const fileEntry = await getFileEntry(env, p);
    if (fileEntry) {
      allFilePaths.push(p);
      if (fileEntry.storageKey) allStorageEntries.push({ storageKey: fileEntry.storageKey, path: p, ...fileEntry });
      continue;
    }

    // Is it a folder?
    const folderEntry = await getFolderEntry(env, p);
    if (!folderEntry) continue; // Doesn't exist, skip

    // Collect paths from folder (lightweight, index-only)
    const { filePaths, folderPaths } = await collectVirtualPathPaths(env, p);
    allFilePaths.push(...filePaths);
    allFolderPaths.push(...folderPaths);
  }

  if (!allFilePaths.length && !allFolderPaths.length) return { deleted: 0, cleanupFailed: 0 };

  const uniqueFiles = [...new Set(allFilePaths)];
  const uniqueFolders = [...new Set(allFolderPaths)].sort((a, b) => b.length - a.length);

  // 1. Batch-read all file entries to collect storage keys (before deletion)
  if (uniqueFiles.length) {
    const fileEntryKeys = uniqueFiles.map(p => fileEntryKey(p));
    const fileEntryMap = await batchGetKvJson(env, fileEntryKeys);
    for (const [key, entry] of fileEntryMap) {
      if (entry?.storageKey) {
        const filePath = key.startsWith(FS_FILE_PREFIX) ? key.slice(FS_FILE_PREFIX.length) : '';
        // Avoid duplicates
        if (!allStorageEntries.some(e => e.storageKey === entry.storageKey)) {
          allStorageEntries.push({ storageKey: entry.storageKey, path: filePath, ...entry });
        }
      }
    }
  }

  // 2. Update parent directory indexes
  if (uniqueFiles.length || uniqueFolders.length) {
    await removeDeletedItemsFromParentIndexes(env, uniqueFiles, uniqueFolders);
  }

  // 3. Batch-delete all metadata
  const allKeys = [
    ...uniqueFiles.map(p => fileEntryKey(p)),
    ...uniqueFolders.flatMap(f => [folderEntryKey(f), directoryIndexKey(f)])
  ];
  await batchDeleteKvKeys(env, allKeys);

  // 4. Storage cleanup: deferred via ctx.waitUntil()
  scheduleStorageCleanup(env, R2, allStorageEntries, ctx);

  return {
    deleted: uniqueFiles.length + uniqueFolders.length,
    cleanupFailed: 0
  };
}

// ── Orphan File Cleanup ──
// Scans R2 for objects that have no corresponding D1 file entry or manifest part reference.

async function findAllReferencedStorageKeys(env) {
  const DB = env.DB;
  const referenced = new Set();

  if (DB) {
    // D1 path: query all file entries efficiently
    await ensureD1KvSchema(DB);
    const now = Math.floor(Date.now() / 1000);
    const prefix = FS_FILE_PREFIX;
    const bound = prefixUpperBound(prefix);

    let offset = 0;
    const PAGE = 200;
    let safety = 0;
    while (safety < 500) {
      const result = await DB.prepare(
        `SELECT "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ? OFFSET ?`
      ).bind(prefix, bound, now, PAGE, offset).all();
      const rows = result.results || [];
      if (!rows.length) break;

      for (const row of rows) {
        try {
          const entry = JSON.parse(row.value);
          if (entry?.storageKey) {
            referenced.add(entry.storageKey);
            // For distributed files, also collect manifest part keys
            if (entry.storageType === 'distributed') {
              // We'll collect part keys in a separate pass via R2
            }
          }
        } catch { /* skip malformed JSON */ }
      }

      if (rows.length < PAGE) break;
      offset += PAGE;
      safety++;
    }
  } else {
    // Fallback: use listAllFileEntries
    const allEntries = await listAllFileEntries(env, '');
    for (const entry of allEntries) {
      if (entry?.storageKey) referenced.add(entry.storageKey);
    }
  }

  return referenced;
}

async function collectManifestPartKeys(env, R2, storageKeys, ctx) {
  const partKeys = new Set();
  if (!storageKeys.size) return partKeys;

  // For each storageKey, try to read it as a manifest
  // Only process keys that might be manifests — we check R2 metadata
  const keys = [...storageKeys];
  const BATCH = 10;

  for (let i = 0; i < keys.length; i += BATCH) {
    const chunk = keys.slice(i, i + BATCH);
    const results = await Promise.all(chunk.map(async (key) => {
      try {
        const meta = await R2.head(key);
        if (!meta || !hasManifestMetadata(meta)) return [];
        const obj = await R2.get(key);
        const manifest = await readManifestObject(obj);
        if (!isManifestFile(manifest)) return [];
        return (manifest.parts || []).map(p => p.key).filter(Boolean);
      } catch {
        return [];
      }
    }));
    for (const keys of results) {
      for (const k of keys) partKeys.add(k);
    }
  }

  return partKeys;
}

async function findOrphanStorageKeys(env, R2, ctx) {
  // 1. Collect all R2 object keys with sizes
  const r2Objects = [];
  let cursor;
  let safety = 0;
  do {
    const listed = await R2.list({ cursor, limit: 500, include: ['customMetadata'] });
    for (const obj of listed.objects) {
      r2Objects.push({ key: obj.key, size: obj.size });
    }
    cursor = listed.cursor;
    safety++;
    if (safety > 200) break; // safety limit: max ~100k objects
  } while (cursor);

  if (!r2Objects.length) return { orphans: [], totalSize: 0, totalObjects: 0 };

  // 2. Collect all referenced storage keys from D1 file entries
  const referenced = await findAllReferencedStorageKeys(env);

  // 3. Collect manifest part keys (keys referenced inside distributed file manifests)
  const partKeys = await collectManifestPartKeys(env, R2, referenced, ctx);
  for (const key of partKeys) referenced.add(key);
  referenced.add(UI_DRIVE_BG_R2_KEY);

  // 4. Also reference multipart/r2multipart session keys?
  // Skip temporary session data for now; session keys have TTL and auto-expire

  // 5. Find orphans: R2 objects not in the referenced set
  const orphans = r2Objects.filter(obj => !referenced.has(obj.key));
  const totalSize = orphans.reduce((sum, o) => sum + o.size, 0);

  return {
    orphans: orphans.map(o => ({ key: o.key, size: o.size })),
    totalSize,
    totalObjects: r2Objects.length
  };
}

async function deleteOrphanStorageKeys(env, R2, keys, ctx) {
  if (!keys || !keys.length) return { deleted: 0, failed: 0, freedBytes: 0 };

  const keysToDelete = [...new Set(keys.filter(Boolean))];
  let deleted = 0;
  let failed = 0;
  let freedBytes = 0;

  // Get sizes before deletion (for reporting)
  const sizes = new Map();
  const BATCH_SIZE = 5;
  for (let i = 0; i < keysToDelete.length; i += BATCH_SIZE) {
    const chunk = keysToDelete.slice(i, i + BATCH_SIZE);
    const metas = await Promise.all(chunk.map(k => R2.head(k).catch(() => null)));
    metas.forEach((meta, idx) => {
      if (meta) sizes.set(chunk[idx], meta.size || 0);
    });
  }

  // Delete in manageable batches — always await for accurate API response
  const DELETE_BATCH = 10;
  for (let i = 0; i < keysToDelete.length; i += DELETE_BATCH) {
    const chunk = keysToDelete.slice(i, i + DELETE_BATCH);
    const results = await Promise.allSettled(chunk.map(k => R2.delete(k)));
    results.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        deleted++;
        freedBytes += sizes.get(chunk[idx]) || 0;
      } else {
        failed++;
        console.error('[deleteOrphanStorageKeys] failed to delete', chunk[idx], ':', result.reason?.message || result.reason);
      }
    });
  }

  return { deleted, failed, freedBytes };
}

function storageNodeUsageKey(nodeId) {
  return STORAGE_NODE_USAGE_PREFIX + String(nodeId || '').trim();
}

async function getStoredNodeUsage(env, nodeId) {
  const data = await kvGetJson(env, storageNodeUsageKey(nodeId));
  const used = Number(data?.used || 0);
  return Number.isFinite(used) && used > 0 ? used : 0;
}

async function adjustStoredNodeUsages(env, deltas) {
  await Promise.all([...deltas.entries()].map(async ([nodeId, delta]) => {
    if (!nodeId || !Number.isFinite(delta) || delta === 0) return;
    const current = await getStoredNodeUsage(env, nodeId);
    await kvPutJson(env, storageNodeUsageKey(nodeId), {
      used: Math.max(0, current + delta),
      updatedAt: new Date().toISOString()
    });
  }));
}

function manifestNodeUsageDeltas(parts, sign = 1, preservedPartIds = new Set()) {
  const deltas = new Map();
  for (const part of parts || []) {
    if (preservedPartIds.has(manifestPartId(part))) continue;
    const nodeId = part.nodeId || '';
    const size = Math.max(0, Number(part.size || 0));
    if (!nodeId || !size) continue;
    deltas.set(nodeId, (deltas.get(nodeId) || 0) + sign * size);
  }
  return deltas;
}

async function getStorageNodeUsages(env, nodes) {
  const usages = await Promise.all(nodes.map(async (node, index) => {
    try {
      if (node.id === MAIN_STORAGE_NODE_ID || node.storageType === 'r2') {
        // 主节点始终可达
        const estimatedUsed = await getStoredNodeUsage(env, MAIN_STORAGE_NODE_ID).catch(() => 0);
        let r2Used = 0;
        try {
          r2Used = await calculateR2Usage(env.R2_BUCKET);
        } catch {
          // R2 遍历失败时使用估算值
        }
        const used = Math.max(r2Used, estimatedUsed);
        return {
          node: { ...node, id: MAIN_STORAGE_NODE_ID, name: node.name || '主控账号', storageType: 'r2' },
          index,
          used,
          total: STORAGE_TOTAL_BYTES,
          assigned: 0,
          reachable: true
        };
      }

      let nodeUsed = 0;
      let nodeTotal = STORAGE_TOTAL_BYTES;
      let reachable = false;
      try {
        // 先 ping 测试连通性和认证
        const pingRes = await fetch(node.url + '/api/node/ping?key=ping', {
          headers: getNodeAuthHeaders(node)
        });
        if (pingRes.ok) {
          // ping 通过后再获取存储用量
          try {
            const storageRes = await fetch(node.url + '/api/node/storage?key=storage', {
              headers: getNodeAuthHeaders(node)
            });
            if (storageRes.ok) {
              const data = await storageRes.json();
              nodeUsed = Math.max(0, Number(data.used || 0));
              nodeTotal = Math.max(1, Number(data.total || STORAGE_TOTAL_BYTES));
            }
          } catch {
            // storage 接口失败但 ping 通过了，节点仍标记为可达
          }
          reachable = true;
        }
      } catch {
        // 节点完全不可达
      }

      // 用 KV 中记录的估算用量与实时查询取最大值
      const estimatedUsed = await getStoredNodeUsage(env, node.id).catch(() => 0);
      const used = reachable ? Math.max(nodeUsed, estimatedUsed) : estimatedUsed;
      return {
        node,
        index,
        used,
        total: nodeTotal,
        assigned: 0,
        reachable
      };
    } catch {
      const estimatedUsed = await getStoredNodeUsage(env, node.id).catch(() => 0);
      return {
        node,
        index,
        used: estimatedUsed,
        total: STORAGE_TOTAL_BYTES,
        assigned: 0,
        reachable: false
      };
    }
  }));
  return usages;
}

function nearlyEqualNumber(a, b) {
  return Math.abs(a - b) < 0.000001;
}

function chooseBalancedNode(usages) {
  return [...usages].sort((a, b) => {
    const aRatio = (a.used + a.assigned) / a.total;
    const bRatio = (b.used + b.assigned) / b.total;
    if (!nearlyEqualNumber(aRatio, bRatio)) return aRatio - bRatio;
    const aBytes = a.used + a.assigned;
    const bBytes = b.used + b.assigned;
    if (aBytes !== bBytes) return aBytes - bBytes;
    const aCreated = Date.parse(a.node.createdAt || '') || 0;
    const bCreated = Date.parse(b.node.createdAt || '') || 0;
    if (aCreated !== bCreated) return bCreated - aCreated;
    return a.index - b.index;
  })[0];
}

async function allocateDistributedParts(env, nodes, partSizes) {
  const usages = await getStorageNodeUsages(env, nodes);
  if (!usages.length) throw new Error('no available storage nodes');

  // 过滤：只使用可达的节点（主节点始终可达，外部节点需通过 ping 验证）
  const reachable = usages.filter(u => u.reachable !== false);
  // 如果所有外部节点都不可达，至少保留主节点
  const candidates = reachable.length > 0 ? reachable : usages.filter(u => u.node.id === MAIN_STORAGE_NODE_ID || u.node.storageType === 'r2');
  if (!candidates.length) throw new Error('no available storage nodes');

  // 按使用率从低到高排序
  const sorted = [...candidates].sort((a, b) => {
    const aRatio = (a.used + a.assigned) / a.total;
    const bRatio = (b.used + b.assigned) / b.total;
    if (!nearlyEqualNumber(aRatio, bRatio)) return aRatio - bRatio;
    const aBytes = a.used + a.assigned;
    const bBytes = b.used + b.assigned;
    if (aBytes !== bBytes) return aBytes - bBytes;
    return a.index - b.index;
  });

  // 计算每个节点的剩余容量，用于加权轮询分配
  // 使用平方加权：剩余容量的平方作为权重，使空余容量大的节点（如新增节点）获得指数级优先分配
  const capacities = sorted.map(u => Math.max(1, u.total - u.used - u.assigned));
  const totalCapacity = capacities.reduce((s, c) => s + c, 0);

  const result = [];
  for (let i = 0; i < partSizes.length; i++) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let j = 0; j < sorted.length; j++) {
      const remaining = Math.max(1, sorted[j].total - sorted[j].used - sorted[j].assigned);
      const assignedCount = result.filter(r => r === sorted[j].node).length;
      // 平方加权：remaining² / totalCapacity，使剩余空间2倍的节点获得4倍权重
      const score = (remaining * remaining / totalCapacity) / (assignedCount + 1);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }
    sorted[bestIdx].assigned += partSizes[i];
    result.push(sorted[bestIdx].node);
  }

  return result;
}

function getNodeAuthHeaders(node, extra = {}) {
  return {
    ...extra,
    'Authorization': 'Bearer ' + node.token
  };
}

function isNodeRequestAuthorized(request, env) {
  const expected = env.STORAGE_NODE_TOKEN || env.ACCESS_PASSWORD;
  if (!expected) return false;
  const header = request.headers.get('Authorization') || '';
  return header === 'Bearer ' + expected;
}

function nodeCorsHeaders(extra = {}) {
  return {
    ...extra,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
    'Access-Control-Max-Age': '86400'
  };
}

function hasManifestMetadata(obj) {
  if (!obj) return false;
  const contentType = obj.httpMetadata?.contentType || '';
  return contentType === MANIFEST_CONTENT_TYPE || obj.customMetadata?.r2driveManifest === '1';
}

async function readManifestObject(obj) {
  if (!obj) return null;
  if (!hasManifestMetadata(obj) || !obj.body) return null;
  try {
    return await new Response(obj.body).json();
  } catch {
    return null;
  }
}

function isManifestFile(manifest) {
  return manifest && manifest.type === 'distributed-file' && Array.isArray(manifest.parts);
}

function manifestPartsSize(manifest) {
  return (manifest?.parts || []).reduce((sum, part) => sum + Math.max(0, Number(part.size) || 0), 0);
}

function manifestSize(manifest) {
  if (Array.isArray(manifest?.parts)) return manifestPartsSize(manifest);
  const size = Number(manifest?.size);
  if (Number.isFinite(size) && size >= 0) return size;
  return 0;
}

function manifestPartId(part) {
  return [part?.storageType || '', part?.nodeId || '', part?.nodeUrl || '', part?.key || ''].join('\x1f');
}

function manifestPartIds(manifest) {
  if (!isManifestFile(manifest)) return [];
  return manifest.parts.map(manifestPartId).filter(Boolean);
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null;
  const match = String(rangeHeader).trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || match[1] === '' && match[2] === '') return { invalid: true };

  let start;
  let end;
  if (match[1] === '') {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size <= 0) return { invalid: true };
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Number(match[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
      return { invalid: true };
    }
    end = Math.min(end, size - 1);
  }

  return { start, end, length: end - start + 1 };
}

function rangeNotSatisfiableResponse(size, baseHeaders = {}) {
  const headers = new Headers(baseHeaders);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes */${size}`);
  headers.set('Content-Type', 'text/plain;charset=UTF-8');
  headers.set('Content-Length', '21');
  return new Response('Range Not Satisfiable', { status: 416, headers });
}

function fileResponseHeaders({ baseHeaders = {}, contentType, filename, size, etag, range }) {
  const headers = new Headers(baseHeaders);
  headers.set('Content-Type', contentType || 'application/octet-stream');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Length', String(range ? range.length : size));
  headers.set('Cache-Control', 'no-transform');
  headers.set('Content-Encoding', 'identity');
  if (range) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  if (filename) headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  if (etag) headers.set('ETag', etag);
  return headers;
}

function r2RangeOptions(range) {
  return range ? { range: { offset: range.start, length: range.length } } : undefined;
}

async function r2ObjectResponse(request, R2, key, meta, options = {}) {
  const size = Math.max(0, Number(meta?.size) || 0);
  const range = parseByteRange(request.headers.get('Range'), size);
  if (range?.invalid) return rangeNotSatisfiableResponse(size, options.baseHeaders);
  const obj = request.method === 'HEAD' ? null : await R2.get(key, r2RangeOptions(range));
  if (request.method !== 'HEAD' && !obj) return new Response('File not found', { status: 404 });
  const headers = fileResponseHeaders({
    baseHeaders: options.baseHeaders,
    contentType: options.contentType || meta?.httpMetadata?.contentType || getMimeType(key),
    filename: options.filename,
    size,
    etag: meta?.etag,
    range
  });
  return new Response(request.method === 'HEAD' ? null : obj.body, {
    status: range ? 206 : 200,
    headers
  });
}

async function manifestResponse(request, manifest, env, options = {}) {
  const size = manifestSize(manifest);
  const declaredSize = Number(manifest?.size);
  if (Number.isFinite(declaredSize) && declaredSize >= 0 && declaredSize !== size) {
    const headers = new Headers(options.baseHeaders);
    headers.set('Content-Type', 'text/plain;charset=UTF-8');
    headers.set('Content-Length', '22');
    return new Response('Manifest size mismatch', { status: 500, headers });
  }
  const range = parseByteRange(request.headers.get('Range'), size);
  if (range?.invalid) return rangeNotSatisfiableResponse(size, options.baseHeaders);
  const headers = fileResponseHeaders({
    baseHeaders: options.baseHeaders,
    contentType: manifest.contentType || options.contentType,
    filename: options.filename,
    size,
    range
  });
  const body = request.method === 'HEAD' ? null : await streamManifestFile(manifest, env, options.R2, range);
  return new Response(body, {
    status: range ? 206 : 200,
    headers
  });
}

async function storedFileResponse(request, R2, key, env, options = {}) {
  const meta = await R2.head(key);
  if (!meta) return new Response(options.notFoundText || 'File not found', { status: 404 });

  if (hasManifestMetadata(meta)) {
    const obj = await R2.get(key);
    const manifest = await readManifestObject(obj);
    if (isManifestFile(manifest)) {
      return manifestResponse(request, manifest, env, {
        ...options,
        R2,
        contentType: manifest.contentType || options.contentType || getMimeType(key)
      });
    }
  }

  return r2ObjectResponse(request, R2, key, meta, {
    ...options,
    contentType: options.contentType || getMimeType(key)
  });
}

async function storedVirtualFileResponse(request, R2, path, env, options = {}) {
  const clean = assertVirtualPath(path);
  const entry = await getFileEntry(env, clean);
  if (!entry) return new Response(options.notFoundText || 'File not found', { status: 404 });
  return storedFileResponse(request, R2, entry.storageKey, env, {
    ...options,
    filename: options.filename || entry.name || virtualPathName(clean),
    contentType: options.contentType || entry.contentType || getMimeType(clean)
  });
}

function isEditableTextFile(path = '') {
  const name = virtualPathName(path).toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() : name;
  return ['txt','md','markdown','log','csv','json','jsonl','xml','html','css','js','ts','jsx','tsx','mjs','cjs','py','java','c','cpp','h','hpp','go','rs','rb','php','sh','bash','zsh','ps1','sql','yaml','yml','toml','ini','cfg','conf','env','gitignore','dockerfile','makefile'].includes(ext);
}

async function textFileResponse(request, env, R2, path) {
  const clean = assertVirtualPath(path);
  if (!isEditableTextFile(clean)) return jsonResponse({ ok: false, error: 'not an editable text file' }, 400);
  const entry = await getFileEntry(env, clean);
  if (!entry) return jsonResponse({ ok: false, error: 'file not found' }, 404);
  const meta = await R2.head(entry.storageKey);
  if (!meta) return jsonResponse({ ok: false, error: 'storage object not found' }, 404);
  if (request.method === 'GET') {
    const obj = await R2.get(entry.storageKey);
    if (!obj) return jsonResponse({ ok: false, error: 'storage object not found' }, 404);
    return new Response(obj.body, {
      headers: {
        'Content-Type': (entry.contentType && entry.contentType.startsWith('text/')) ? entry.contentType : 'text/plain;charset=UTF-8',
        'Cache-Control': 'no-store',
        'ETag': meta.etag || ''
      }
    });
  }
  const expected = request.headers.get('If-Match') || '';
  if (expected && meta.etag && expected !== meta.etag) {
    return jsonResponse({ ok: false, error: '文件已被其他操作修改，请刷新后再保存' }, 409);
  }
  const text = await request.text();
  const bytes = new TextEncoder().encode(text);
  if (bytes.byteLength > 2 * 1024 * 1024) return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
  const mime = getMimeType(clean);
  const contentType = mime === 'application/octet-stream' ? 'text/plain;charset=UTF-8' : mime;
  const object = await R2.put(entry.storageKey, bytes, { httpMetadata: { contentType } });
  await putFileEntry(env, {
    ...entry,
    size: bytes.byteLength,
    contentType,
    etag: object?.etag || '',
    storageType: 'r2',
    uploaded: new Date().toISOString()
  });
  return jsonResponse({ ok: true, size: bytes.byteLength, etag: object?.etag || '' });
}

async function resolveManifestParts(manifest, env) {
  const nodes = await getStorageNodes(env, true);
  const nodeMap = new Map(nodes.map(node => [node.id, node]));
  return [...manifest.parts].sort((a, b) => a.partNumber - b.partNumber).map(part => {
    if (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) {
      return {
        ...part,
        storageType: 'r2',
        nodeId: MAIN_STORAGE_NODE_ID,
        nodeName: part.nodeName || '主控账号'
      };
    }
    const node = nodeMap.get(part.nodeId);
    return {
      ...part,
      storageType: 'node',
      nodeUrl: part.nodeUrl || node?.url,
      token: part.token || node?.token
    };
  });
}

async function fetchR2PartBytes(R2, part, range) {
  if (!R2) throw new Error('missing R2 binding');
  const obj = await R2.get(part.key, r2RangeOptions(range));
  if (!obj) throw new Error('main part not found');
  const bytes = new Uint8Array(await obj.arrayBuffer());
  if (bytes.byteLength !== range.length) {
    throw new Error(`main part range ended at ${bytes.byteLength}/${range.length} bytes`);
  }
  return bytes;
}

async function fetchNodePartBytes(part, range) {
  if (!part.nodeUrl || !part.token) throw new Error('missing node credentials');
  let lastError;
  for (let attempt = 0; attempt < DOWNLOAD_NODE_FETCH_RETRIES; attempt++) {
    try {
      const res = await fetch(part.nodeUrl.replace(/\/+$/, '') + '/api/node/part?key=' + encodeURIComponent(part.key), {
        headers: {
          'Authorization': 'Bearer ' + part.token,
          'Range': `bytes=${range.start}-${range.end}`
        }
      });
      if (!res.ok || !res.body) throw new Error(`failed to fetch node part: ${res.status}`);
      if (res.status !== 206) throw new Error('storage node does not support ranged downloads');

      const declaredLength = Number(res.headers.get('Content-Length') || 0);
      if (declaredLength > 0 && declaredLength !== range.length) {
        throw new Error(`node part range length mismatch: ${declaredLength}/${range.length}`);
      }

      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength !== range.length) {
        throw new Error(`node part range ended at ${bytes.byteLength}/${range.length} bytes`);
      }
      return bytes;
    } catch (err) {
      lastError = err;
      if (attempt < DOWNLOAD_NODE_FETCH_RETRIES - 1) await delay(250 * (attempt + 1));
    }
  }
  throw lastError;
}

function buildManifestSegments(parts, byteRange, segmentSize) {
  const segments = [];
  let offset = 0;
  for (const part of parts) {
    const partSize = Math.max(0, Number(part.size) || 0);
    const partStart = offset;
    const partEnd = partStart + partSize - 1;
    offset += partSize;
    if (partSize <= 0) continue;

    const targetStart = byteRange ? byteRange.start : partStart;
    const targetEnd = byteRange ? byteRange.end : partEnd;
    if (partEnd < targetStart || partStart > targetEnd) continue;

    let relativeStart = Math.max(0, targetStart - partStart);
    const relativeEnd = Math.min(partSize - 1, targetEnd - partStart);
    while (relativeStart <= relativeEnd) {
      const end = Math.min(relativeEnd, relativeStart + segmentSize - 1);
      segments.push({
        part,
        range: {
          start: relativeStart,
          end,
          length: end - relativeStart + 1
        }
      });
      relativeStart = end + 1;
    }
  }
  return segments;
}

async function fetchManifestSegmentBytes(R2, part, range) {
  if (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) {
    return fetchR2PartBytes(R2, part, range);
  }
  return fetchNodePartBytes(part, range);
}

function concatManifestPartStreams(parts, R2, byteRange = null, segmentSize = DOWNLOAD_RANGE_SIZE_BYTES) {
  const segments = buildManifestSegments(parts, byteRange, segmentSize);
  let cancelled = false;
  let index = 0;
  let buffer = null;
  let bufferOffset = 0;

  return new ReadableStream({
    async pull(controller) {
      try {
        while (!cancelled) {
          if (buffer && bufferOffset < buffer.byteLength) {
            const end = Math.min(buffer.byteLength, bufferOffset + DOWNLOAD_OUTPUT_CHUNK_BYTES);
            controller.enqueue(buffer.subarray(bufferOffset, end));
            bufferOffset = end;
            if (bufferOffset >= buffer.byteLength) {
              buffer = null;
              bufferOffset = 0;
            }
            return;
          }

          if (index >= segments.length) {
            controller.close();
            return;
          }

          const segment = segments[index++];
          buffer = await fetchManifestSegmentBytes(R2, segment.part, segment.range);
          bufferOffset = 0;
        }
      } catch (err) {
        controller.error(err);
      }
    },
    cancel() {
      cancelled = true;
      buffer = null;
    }
  });
}

async function streamManifestFile(manifest, env, R2, byteRange = null) {
  const parts = await resolveManifestParts(manifest, env);
  return concatManifestPartStreams(parts, R2, byteRange, getDownloadRangeSize(env));
}

async function deleteManifestParts(manifest, env, preservedPartIds = new Set(), options = {}) {
  if (!isManifestFile(manifest)) return;
  const parts = await resolveManifestParts(manifest, env);
  await mapWithConcurrency(parts.filter(part => (
    (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) && !preservedPartIds.has(manifestPartId(part))
  )), 16, part => env.R2_BUCKET.delete(part.key).catch(err => {
    console.error('delete R2 manifest part failed:', part.key, err?.message || err);
  }));
  await mapWithConcurrency(parts.filter(part => (
    part.storageType !== 'r2' && part.nodeId !== MAIN_STORAGE_NODE_ID && part.nodeUrl && part.token && !preservedPartIds.has(manifestPartId(part))
  )), 8, async part => {
    const res = await fetch(
      part.nodeUrl.replace(/\/+$/, '') + '/api/node/part?key=' + encodeURIComponent(part.key),
      { method: 'DELETE', headers: { 'Authorization': 'Bearer ' + part.token } }
    ).catch(err => ({ ok: false, status: 502, text: async () => err?.message || 'node delete failed' }));
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('delete node manifest part failed:', part.nodeId, part.key, res.status, detail.slice(0, 120));
    }
  });
  if (options.adjustUsage !== false) {
    await adjustStoredNodeUsages(env, manifestNodeUsageDeltas(parts, -1, preservedPartIds));
  }
}

async function handleStorageNodeApi(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: nodeCorsHeaders({ 'Content-Length': '0' }) });
  }
  if (!isNodeRequestAuthorized(request, env)) {
    return new Response('Unauthorized', { status: 401, headers: nodeCorsHeaders() });
  }
  const R2 = env.R2_BUCKET;
  const url = new URL(request.url);

  if (url.pathname === '/api/node/ping') {
    return new Response(JSON.stringify({ ok: true, name: env.SITE_TITLE || 'R2 Storage Node' }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/storage') {
    const used = await calculateR2Usage(R2);
    return new Response(JSON.stringify({ ok: true, used, total: STORAGE_TOTAL_BYTES }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/r2-list' && request.method === 'GET') {
    const cursor = url.searchParams.get('cursor') || undefined;
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '100', 10) || 100));
    const listed = await R2.list({ cursor, limit, include: ['customMetadata'] });
    const objects = (listed.objects || []).map(obj => ({
      key: obj.key,
      size: obj.size || 0,
      uploaded: obj.uploaded ? new Date(obj.uploaded).toISOString() : ''
    }));
    return new Response(JSON.stringify({
      objects,
      cursor: listed.cursor || null,
      truncated: listed.truncated || false
    }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  const key = url.searchParams.get('key');
  if (!key || key.includes('..')) return new Response('Missing key', { status: 400, headers: nodeCorsHeaders() });

  if (url.pathname === '/api/node/part' && request.method === 'PUT') {
    const expectedSize = Number(url.searchParams.get('size') || 0);
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
      return new Response(JSON.stringify({ ok: false, error: 'part size mismatch' }), {
        status: 400,
        headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
      });
    }
    await R2.put(key, request.body, { httpMetadata: { contentType: 'application/octet-stream' } });
    if (expectedSize > 0) {
      const meta = await R2.head(key);
      if (!meta || meta.size !== expectedSize) {
        await R2.delete(key);
        return new Response(JSON.stringify({ ok: false, error: 'stored part size mismatch' }), {
          status: 500,
          headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
        });
      }
    }
    return new Response(JSON.stringify({ ok: true, key }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/part' && (request.method === 'GET' || request.method === 'HEAD')) {
    const meta = await R2.head(key);
    if (!meta) return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
    const range = parseByteRange(request.headers.get('Range'), meta.size || 0);
    if (range?.invalid) return rangeNotSatisfiableResponse(meta.size || 0, nodeCorsHeaders());
    const obj = request.method === 'HEAD' ? null : await R2.get(key, r2RangeOptions(range));
    if (request.method !== 'HEAD' && !obj) return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
    return new Response(request.method === 'HEAD' ? null : obj.body, {
      status: range ? 206 : 200,
      headers: fileResponseHeaders({
        baseHeaders: nodeCorsHeaders(),
        contentType: 'application/octet-stream',
        size: meta.size || 0,
        range
      })
    });
  }

  if (url.pathname === '/api/node/part' && request.method === 'DELETE') {
    await R2.delete(key);
    return new Response(JSON.stringify({ ok: true }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
}

async function isAuthenticated(request, env) {
  if (!env.ACCESS_PASSWORD) return true; // no password set = public
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return false;
  return verifyToken(token, env.ACCESS_PASSWORD);
}

function workerErrorResponse(request, err) {
  const url = new URL(request.url);
  const message = err?.message || 'Internal Server Error';
  const status = message === 'invalid path' || message.includes('mismatch') || message.includes('Missing') ? 400 : 500;
  console.error('Worker request failed', {
    method: request.method,
    path: url.pathname,
    error: message,
    stack: err?.stack || ''
  });
  if (url.pathname.startsWith('/api/')) {
    return jsonResponse({ ok: false, error: message }, status);
  }
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
  });
}

// ── Main Handler ──
function withSecurityHeaders(response) {
  if (!response) return response;
  const headers = new Headers(response.headers);
  if (!headers.has('X-Content-Type-Options')) headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('X-Frame-Options')) headers.set('X-Frame-Options', 'SAMEORIGIN');
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'no-referrer');
  if (!headers.has('Permissions-Policy')) headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function constantTimePasswordEqual(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string') return false;
  const [a, b] = await Promise.all([sha256Hex('pwd:' + input), sha256Hex('pwd:' + expected)]);
  return constantTimeEqual(a, b);
}

function getClientIp(request) {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp) return cfIp.trim();
  const xff = request.headers.get('X-Forwarded-For') || '';
  return xff.split(',')[0].trim() || 'unknown';
}

async function checkAuthRateLimit(env, scope, ip, maxAttempts = 10, windowSec = 900) {
  try {
    const key = 'r2drive:ratelimit:' + scope + ':' + await sha256Hex(ip);
    const data = await kvGetJson(env, key);
    if (!data || !data.count) return { limited: false, key, count: 0, retryAfter: 0 };
    const now = Date.now();
    if (data.resetAt && now >= data.resetAt) return { limited: false, key, count: 0, retryAfter: 0 };
    if (data.count >= maxAttempts) {
      const retryAfter = Math.max(1, Math.ceil(((data.resetAt || (now + windowSec * 1000)) - now) / 1000));
      return { limited: true, key, count: data.count, retryAfter };
    }
    return { limited: false, key, count: data.count, resetAt: data.resetAt || (now + windowSec * 1000) };
  } catch (_) {
    return { limited: false, key: '', count: 0, retryAfter: 0 };
  }
}

async function recordAuthFailure(env, rl, windowSec = 900) {
  if (!rl || !rl.key) return;
  try {
    const resetAt = rl.resetAt || (Date.now() + windowSec * 1000);
    await kvPutJson(env, rl.key, { count: (rl.count || 0) + 1, resetAt }, { expirationTtl: windowSec });
  } catch (_) {}
}

async function clearAuthRateLimit(env, rl) {
  if (!rl || !rl.key) return;
  try { await kvDelete(env, rl.key); } catch (_) {}
}

export default {
  async fetch(request, env, ctx) {
    try {
      const response = await handleWorkerFetch(request, env, ctx);
      return withSecurityHeaders(response);
    } catch (err) {
      return withSecurityHeaders(workerErrorResponse(request, err));
    }
  }
};

async function handleWorkerFetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === '/assets/app.css' && request.method === 'GET') {
      return new Response(APP_CSS, {
        headers: {
          'Content-Type': 'text/css;charset=UTF-8',
          'Cache-Control': 'public, max-age=31536000, immutable'
        }
      });
    }
    if (path === '/assets/app.js' && request.method === 'GET') {
      return new Response(APP_JS, {
        headers: {
          'Content-Type': 'application/javascript;charset=UTF-8',
          'Cache-Control': 'public, max-age=31536000, immutable'
        }
      });
    }

    const R2 = env.R2_BUCKET;
    const siteTitle = env.SITE_TITLE || 'R2 云盘';
    const cloudIconUrl = env.CLOUD_ICON_URL || '';
    const loginBackgroundUrl = env.LOGIN_BACKGROUND_URL || '';

    if (!R2) {
      return new Response('未配置 R2 存储桶。请在 wrangler.toml 中绑定 R2_BUCKET。', { status: 500 });
    }

    if (path.startsWith('/api/node/')) {
      return handleStorageNodeApi(request, env);
    }

    if (!hasMetadataStore(env)) {
      return new Response('未配置 D1 数据库。文件路径映射需要绑定 DB。', { status: 500 });
    }

        // ── Auth endpoints ──
    if (path === '/login') {
      if (request.method === 'GET') return new Response(renderLoginPage('', siteTitle, cloudIconUrl, loginBackgroundUrl), { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    if (path === '/api/login' && request.method === 'POST') {
      if (!env.ACCESS_PASSWORD) return Response.json({ ok: true });
      const rl = await checkAuthRateLimit(env, 'login', getClientIp(request), 10, 900);
      if (rl.limited) {
        return new Response(JSON.stringify({ ok: false, error: '尝试次数过多，请 ' + Math.ceil(rl.retryAfter / 60) + ' 分钟后再试' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Retry-After': String(rl.retryAfter) }
        });
      }
      const { password } = await request.json().catch(() => ({}));
      if (!await constantTimePasswordEqual(String(password ?? ''), env.ACCESS_PASSWORD)) {
        await recordAuthFailure(env, rl, 900);
        return Response.json({ ok: false }, { status: 401 });
      }
      await clearAuthRateLimit(env, rl);
      const token = await generateToken(password, env.ACCESS_PASSWORD);
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DURATION / 1000}`
        }
      });
    }

    if (path === '/api/logout' && request.method === 'POST') {
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      return new Response('{}', {
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`
        }
      });
    }

    // ── Shared Folder Route (public, no auth required) ──
    if (path === '/shared' || path === '/shared/') {
      const subPath = url.searchParams.get('path') || '';
      const sharedPath = joinVirtualPath(SHARED_PREFIX, subPath);
      const { folders, files } = await listDirectory(env, sharedPath);
      const html = renderSharedPage(folders, files, subPath, siteTitle, cloudIconUrl);
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    // ── Shared API: List (public) ──
    if (path === '/api/shared-list') {
      const subPath = url.searchParams.get('path') || '';
      const sharedPath = joinVirtualPath(SHARED_PREFIX, subPath);
      const { folders, files } = await listDirectory(env, sharedPath);
      return Response.json({ folders, files });
    }

        // ── Clipboard API (metadata-backed, no auth required for clipboard operations) ──
    if (path.startsWith('/s/') && request.method === 'GET') {
      const shareId = normalizeShareId(path.slice(3).split('/')[0] || '');
      const share = await getShare(env, shareId);
      if (!share) {
        return new Response(renderShareMessagePage('分享不存在', '这个分享链接不存在或已被删除。', siteTitle, cloudIconUrl), {
          status: 404,
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      const hasAccess = await hasShareAccess(request, env, share);
      const reason = shareInactiveReason(share);
      if (reason === 'expired' || (reason && !(shareNeedsPassword(share) && hasAccess))) {
        const message = reason === 'access_limit' ? '这个分享链接的访问次数已用完。' : '这个分享链接已过期。';
        return new Response(renderShareMessagePage('分享不可用', message, siteTitle, cloudIconUrl), {
          status: 410,
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      if (shareNeedsPassword(share) && !hasAccess) {
        return new Response(renderSharePasswordPage(share, siteTitle, cloudIconUrl), {
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      const activeShare = shareNeedsPassword(share) ? share : await consumeShareAccess(env, share);
      if (activeShare.targetType === 'file') {
        const file = await getFileEntry(env, activeShare.path);
        if (!file) {
          return new Response(renderShareMessagePage('文件不存在', '分享的文件已被移动或删除。', siteTitle, cloudIconUrl), {
            status: 404,
            headers: { 'Content-Type': 'text/html;charset=UTF-8' }
          });
        }
        const html = renderConditionalSharePage(activeShare, { file }, siteTitle, cloudIconUrl);
        return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
      }

      const subPath = assertVirtualPath(url.searchParams.get('path') || '', { allowRoot: true });
      const folderPath = shareTargetPath(activeShare, subPath);
      const { folders, files } = await listDirectory(env, folderPath);
      const html = renderConditionalSharePage(activeShare, { folders, files, currentPath: subPath }, siteTitle, cloudIconUrl);
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    if (path === '/api/share-access' && request.method === 'POST') {
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      const body = await request.json().catch(() => ({}));
      const rl = await checkAuthRateLimit(env, 'share:' + normalizeShareId(body.id || ''), getClientIp(request), 15, 900);
      if (rl.limited) {
        return new Response(JSON.stringify({ ok: false, error: '密码尝试次数过多，请稍后再试' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Retry-After': String(rl.retryAfter) }
        });
      }
      const share = await getShare(env, body.id);
      if (!share) return jsonResponse({ ok: false, error: 'share not found' }, 404);
      const reason = shareInactiveReason(share);
      if (reason) return jsonResponse({ ok: false, error: reason === 'access_limit' ? 'access limit reached' : 'share expired' }, 410);
      if (!shareNeedsPassword(share)) return jsonResponse({ ok: true, url: '/s/' + share.id });
      if (!await verifySharePassword(share, body.password || '', env)) {
        await recordAuthFailure(env, rl, 900);
        return jsonResponse({ ok: false, error: 'password incorrect' }, 403);
      }
      await clearAuthRateLimit(env, rl);
      const updatedShare = await consumeShareAccess(env, share);
      const token = await generateShareAccessToken(updatedShare, env);
      return new Response(JSON.stringify({ ok: true, url: '/s/' + updatedShare.id }), {
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          'Cache-Control': 'no-store',
          'Set-Cookie': `${shareAuthCookieName(updatedShare.id)}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${shareCookieMaxAge(updatedShare)}`
        }
      });
    }

    if (path === '/api/share-download' && (request.method === 'GET' || request.method === 'HEAD')) {
      const share = await getShare(env, url.searchParams.get('id') || '');
      if (!share) return new Response('Share not found', { status: 404 });
      const hasAccess = await hasShareAccess(request, env, share);
      const reason = shareInactiveReason(share);
      if (reason === 'expired' || (reason && !(shareNeedsPassword(share) && hasAccess))) {
        return new Response(reason === 'access_limit' ? 'Share access limit reached' : 'Share expired', { status: 410 });
      }
      if (shareNeedsPassword(share) && !hasAccess) return new Response('Share password required', { status: 403 });
      const filePath = shareTargetPath(share, url.searchParams.get('path') || '');
      return storedVirtualFileResponse(request, R2, filePath, env, {
        filename: virtualPathName(filePath),
        contentType: getMimeType(filePath)
      });
    }

    if (path === '/api/clipboard' && request.method === 'POST') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      // Save clipboard to metadata store
      const clipboardId = url.searchParams.get('id') || 'default';
      const body = await request.json().catch(() => ({}));
      if (body.items && Array.isArray(body.items)) {
        await kvPutRaw(env, 'clipboard_' + clipboardId, JSON.stringify({
          items: body.items,
          action: body.action || 'copy',
          sourcePath: body.sourcePath || ''
        }), { expirationTtl: 86400 }); // 24 hours expiry
        return Response.json({ ok: true });
      }
      return Response.json({ ok: false, error: 'invalid data' }, { status: 400 });
    }
    if (path === '/api/clipboard' && request.method === 'GET') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      // Get clipboard from metadata store
      const clipboardId = url.searchParams.get('id') || 'default';
      const data = await kvGetRaw(env, 'clipboard_' + clipboardId);
      if (data) {
        return new Response(data, { headers: { 'Content-Type': 'application/json' } });
      }
      return Response.json({ items: [], action: null, sourcePath: '' });
    }
    if (path === '/api/clipboard' && request.method === 'DELETE') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      // Clear clipboard from metadata store
      const clipboardId = url.searchParams.get('id') || 'default';
      await kvDelete(env, 'clipboard_' + clipboardId);
      return Response.json({ ok: true });
    }

    if (path === '/api/ui-settings' && request.method === 'GET') {
      const settings = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      const validThemes = ['mist', 'twilight', 'midnight'];
      const cardOpacity = Number.isFinite(Number(settings.cardOpacity)) ? Math.min(100, Math.max(20, Math.round(Number(settings.cardOpacity)))) : 92;
      const bgVeil = Number.isFinite(Number(settings.bgVeil)) ? Math.min(85, Math.max(0, Math.round(Number(settings.bgVeil)))) : 0;
      return jsonResponse({
        theme: validThemes.includes(settings.theme) ? settings.theme : 'mist',
        cardOpacity,
        bgVeil,
        driveBackgroundUrl: settings.driveBackground ? '/api/ui-background' : '',
        updatedAt: settings.updatedAt || ''
      });
    }

    if (path === '/api/ui-background' && request.method === 'GET') {
      const settings = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      if (!settings.driveBackground) return new Response('Not found', { status: 404 });
      const obj = await R2.get(UI_DRIVE_BG_R2_KEY);
      if (!obj) return new Response('Not found', { status: 404 });
      return new Response(obj.body, {
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
          'Cache-Control': 'private, max-age=31536000, immutable'
        }
      });
    }

    // ── Auth check ──
    const authed = await isAuthenticated(request, env);
    if (!authed) {
      if (path.startsWith('/api/')) {
        // Allow public download from shared folder (strictly normalized path)
        if (path === '/api/download') {
          let filePath = '';
          try { filePath = assertVirtualPath(url.searchParams.get('path') || ''); } catch (_) { filePath = ''; }
          if (filePath.startsWith(SHARED_PREFIX + '/')) {
            return storedVirtualFileResponse(request, R2, filePath, env, {
              filename: virtualPathName(filePath),
              contentType: getMimeType(filePath)
            });
          }
        }
        if (path === '/api/thumb' && (request.method === 'GET' || request.method === 'HEAD')) {
          let filePath = '';
          try { filePath = assertVirtualPath(url.searchParams.get('path') || ''); } catch (_) { filePath = ''; }
          if (filePath.startsWith(SHARED_PREFIX + '/')) {
            const thumbKey = '__thumbs__/' + await sha256Hex(filePath) + '.jpg';
            const obj = await R2.get(thumbKey);
            if (!obj) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
            return new Response(request.method === 'HEAD' ? null : obj.body, {
              status: 200,
              headers: {
                'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
                'Cache-Control': 'public, max-age=31536000, immutable',
                ...(obj.httpEtag ? { 'ETag': obj.httpEtag } : {})
              }
            });
          }
        }
        return new Response('Unauthorized', { status: 401 });
      }
      return Response.redirect(new URL('/login', request.url), 302);
    }

    // ── API Routes ──

    if (path.startsWith('/api/') && isUnsafeMethod(request.method) && !isSameOriginRequest(request)) {
      return csrfErrorResponse();
    }

    if (path === '/api/ui-settings' && request.method === 'PUT') {
      const body = await request.json().catch(() => ({}));
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      const validThemes = ['mist', 'twilight', 'midnight'];
      const theme = validThemes.includes(body.theme) ? body.theme : (validThemes.includes(current.theme) ? current.theme : 'mist');
      const cardOpacity = body.cardOpacity !== undefined && Number.isFinite(Number(body.cardOpacity))
        ? Math.min(100, Math.max(20, Math.round(Number(body.cardOpacity))))
        : (Number.isFinite(Number(current.cardOpacity)) ? current.cardOpacity : 92);
      const bgVeil = body.bgVeil !== undefined && Number.isFinite(Number(body.bgVeil))
        ? Math.min(85, Math.max(0, Math.round(Number(body.bgVeil))))
        : (Number.isFinite(Number(current.bgVeil)) ? current.bgVeil : 0);
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, theme, cardOpacity, bgVeil, updatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true, theme, cardOpacity, bgVeil });
    }

    if (path === '/api/ui-background' && request.method === 'PUT') {
      const contentType = request.headers.get('Content-Type') || 'image/jpeg';
      if (!String(contentType).startsWith('image/')) return jsonResponse({ ok: false, error: 'only image uploads allowed' }, 400);
      const buf = await request.arrayBuffer();
      if (!buf.byteLength) return jsonResponse({ ok: false, error: 'empty body' }, 400);
      if (buf.byteLength > 8 * 1024 * 1024) return jsonResponse({ ok: false, error: 'image too large (max 8MB)' }, 413);
      await R2.put(UI_DRIVE_BG_R2_KEY, buf, { httpMetadata: { contentType: contentType.split(';')[0].trim() || 'image/jpeg' } });
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      const updatedAt = new Date().toISOString();
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, driveBackground: true, updatedAt });
      return jsonResponse({ ok: true, url: '/api/ui-background', updatedAt });
    }

    if (path === '/api/ui-background' && request.method === 'DELETE') {
      await R2.delete(UI_DRIVE_BG_R2_KEY).catch(() => {});
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, driveBackground: false, updatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (path === '/api/text-file' && (request.method === 'GET' || request.method === 'PUT')) {
      return textFileResponse(request, env, R2, url.searchParams.get('path') || '');
    }

    if (path === '/api/shares' && request.method === 'GET') {
      const shares = await listShares(env, url.searchParams.get('path') || '');
      return jsonResponse({ shares: shares.map(publicShare).filter(Boolean) });
    }

    if (path === '/api/shares/refresh' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const id = body.id || url.searchParams.get('id') || '';
        const share = await refreshShareLink(env, id);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'refresh failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const share = await createShare(env, body);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'share create failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'PUT') {
      try {
        const body = await request.json().catch(() => ({}));
        const id = body.id || url.searchParams.get('id') || '';
        const share = await updateShare(env, id, body);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'share update failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      if (!normalizeShareId(id)) return jsonResponse({ ok: false, error: 'missing id' }, 400);
      await deleteShare(env, id);
      return jsonResponse({ ok: true });
    }

    if (path === '/api/storage-nodes' && request.method === 'GET') {
      try {
        const nodes = await getStorageNodes(env, true);
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        return jsonResponse({ nodes: safeNodes.map(n => publicNode(n || {})) });
      } catch (err) {
        console.error('getStorageNodes failed:', err?.message || err);
        return jsonResponse({ nodes: [], error: 'storage nodes unavailable' });
      }
    }

    if (path === '/api/storage-nodes' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const nodes = await getStorageNodes(env, true);
        const existing = body.id ? nodes.find(item => item.id === body.id) : null;
        const node = sanitizeNode({
          id: body.id || crypto.randomUUID(),
          name: body.name,
          url: body.url,
          token: body.token,
          enabled: body.enabled !== false,
          weight: body.weight,
          createdAt: existing?.createdAt || new Date().toISOString()
        });
        if (!node.name || !node.url || !node.token) return jsonResponse({ ok: false, error: 'missing fields' }, 400);
        const index = nodes.findIndex(item => item.id === node.id);
        if (index >= 0) nodes[index] = node;
        else nodes.push(node);
        await saveStorageNodes(env, nodes);
        return jsonResponse({ ok: true, node: publicNode(node) });
      } catch (err) {
        console.error('saveStorageNode failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'save failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    if (path === '/api/storage-nodes' && request.method === 'DELETE') {
      try {
        const id = url.searchParams.get('id');
        if (!id) return jsonResponse({ ok: false, error: 'missing id' }, 400);
        const nodes = await getStorageNodes(env, true);
        await saveStorageNodes(env, nodes.filter(node => node.id !== id));
        return jsonResponse({ ok: true });
      } catch (err) {
        console.error('deleteStorageNode failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'delete failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    if (path === '/api/storage-nodes/test' && request.method === 'POST') {
      const id = url.searchParams.get('id');
      const nodes = await getStorageNodes(env, true);
      const node = nodes.find(item => item.id === id);
      if (!node) return jsonResponse({ ok: false, error: 'not found' }, 404);
      const ping = await fetch(node.url + '/api/node/ping?key=ping', {
        headers: getNodeAuthHeaders(node)
      }).catch(() => null);
      if (!ping?.ok) return jsonResponse({ ok: false, error: 'ping failed' }, 502);
      const storage = await fetch(node.url + '/api/node/storage?key=storage', {
        headers: getNodeAuthHeaders(node)
      }).catch(() => null);
      if (!storage?.ok) {
        return jsonResponse({ ok: false, ping: true, storage: false, error: 'storage unavailable' }, 502);
      }
      const storageData = await storage.json().catch(() => ({}));
      return jsonResponse({
        ok: true,
        ping: true,
        storage: true,
        used: storageData.used || 0,
        total: storageData.total || STORAGE_TOTAL_BYTES
      });
    }

    // R2 file viewer — list objects for main or external storage node
    if (path === '/api/storage-nodes/r2-files' && request.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || 'main';
        const cursor = url.searchParams.get('cursor') || undefined;
        const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '100', 10) || 100));

        if (id === 'main') {
          // List R2 objects directly for the main account
          const listed = await R2.list({ cursor, limit, include: ['customMetadata'] });
          const objects = (listed.objects || []).map(obj => ({
            key: obj.key,
            size: obj.size || 0,
            uploaded: obj.uploaded ? new Date(obj.uploaded).toISOString() : ''
          }));
          return jsonResponse({
            objects,
            cursor: listed.cursor || null,
            truncated: listed.truncated || false
          });
        }

        // Proxy to external node
        const nodes = await getStorageNodes(env, true);
        const node = nodes.find(item => item.id === id);
        if (!node) return jsonResponse({ ok: false, error: 'node not found' }, 404);

        const params = new URLSearchParams();
        params.set('limit', String(limit));
        if (cursor) params.set('cursor', cursor);
        const nodeRes = await fetch(node.url + '/api/node/r2-list?' + params.toString(), {
          headers: getNodeAuthHeaders(node)
        });
        if (!nodeRes.ok) {
          return jsonResponse({ ok: false, error: 'node r2-list failed: ' + nodeRes.status }, 502);
        }
        const data = await nodeRes.json();
        return jsonResponse(data);
      } catch (err) {
        console.error('r2-files failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'r2-files failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    // List files
    if (path === '/api/list') {
      const prefix = url.searchParams.get('path') || '';
      const { folders, files } = await listDirectory(env, prefix);
      return Response.json({ folders, files });
    }

    if (path === '/api/search' && request.method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      if (!q) return Response.json({ files: [] });
      const all = await listAllFileEntries(env, '');
      const matched = [];
      for (const entry of all) {
        const name = virtualPathName(entry.path || '');
        if ((entry.path || '').toLowerCase().includes(q) || name.toLowerCase().includes(q)) {
          matched.push({
            path: entry.path,
            name,
            size: Number(entry.size) || 0,
            uploaded: entry.uploaded || ''
          });
          if (matched.length >= 100) break;
        }
      }
      return Response.json({ files: matched, query: q });
    }

        // Storage usage (for capacity display)
        if (path === '/api/storage') {
          const nodes = await getStorageNodes(env);
          const mainUsed = await calculateR2Usage(R2);
          const usageNodes = [{
            id: 'main',
            name: '主控账号',
            used: mainUsed,
            total: STORAGE_TOTAL_BYTES,
            online: true
          }];

          const nodeUsages = await Promise.all(nodes.map(async node => {
            try {
              const res = await fetch(node.url + '/api/node/storage?key=storage', {
                headers: getNodeAuthHeaders(node)
              });
              if (!res.ok) throw new Error('storage unavailable');
              const data = await res.json();
              return {
                id: node.id,
                name: node.name,
                used: data.used || 0,
                total: data.total || STORAGE_TOTAL_BYTES,
                online: true,
                storageAvailable: true
              };
            } catch {
              const ping = await fetch(node.url + '/api/node/ping?key=ping', {
                headers: getNodeAuthHeaders(node)
              }).catch(() => null);
              return {
                id: node.id,
                name: node.name,
                used: 0,
                total: STORAGE_TOTAL_BYTES,
                online: !!ping?.ok,
                storageAvailable: false
              };
            }
          }));

          usageNodes.push(...nodeUsages);
          const used = usageNodes.reduce((sum, node) => sum + (node.used || 0), 0);
          const total = usageNodes.reduce((sum, node) => sum + (node.total || STORAGE_TOTAL_BYTES), 0);
          return Response.json({ used, total, nodes: usageNodes });
        }

    // Video thumbnail cache (R2 __thumbs__/ prefix)
    if (path === '/api/thumb') {
      const rawPath = url.searchParams.get('path') || '';
      if (!rawPath) return new Response('Missing path', { status: 400 });
      let cleanPath = '';
      try { cleanPath = assertVirtualPath(rawPath); } catch (_) { return new Response('Invalid path', { status: 400 }); }
      const thumbKey = '__thumbs__/' + await sha256Hex(cleanPath) + '.jpg';
      if (request.method === 'GET' || request.method === 'HEAD') {
        const obj = await R2.get(thumbKey);
        if (!obj) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
        return new Response(request.method === 'HEAD' ? null : obj.body, {
          status: 200,
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || 'image/jpeg',
            'Cache-Control': 'public, max-age=31536000, immutable',
            ...(obj.httpEtag ? { 'ETag': obj.httpEtag } : {})
          }
        });
      }
      if (request.method === 'POST') {
        const ct = String(request.headers.get('Content-Type') || 'image/jpeg').split(';')[0].trim();
        if (!ct.startsWith('image/')) return jsonResponse({ ok: false, error: 'only image allowed' }, 400);
        const buf = await request.arrayBuffer();
        if (buf.byteLength < 64 || buf.byteLength > 262144) {
          return jsonResponse({ ok: false, error: 'invalid thumbnail size' }, 400);
        }
        await R2.put(thumbKey, buf, { httpMetadata: { contentType: ct } });
        return jsonResponse({ ok: true });
      }
      return new Response('Method Not Allowed', { status: 405 });
    }

    // Download / serve file
    if (path === '/api/download') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      return storedVirtualFileResponse(request, R2, filePath, env);
    }

    // Upload file
    if (path === '/api/upload' && request.method === 'POST') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      const cleanPath = assertVirtualPath(filePath);
      const mime = getMimeType(filePath);
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'file');
      const object = await R2.put(storageKey, request.body, { httpMetadata: { contentType: mime } });
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(cleanPath, storageKey, object, {
        contentType: mime,
        storageType: 'r2'
      }));
      return Response.json({ ok: true });
    }

    // Multipart upload for files larger than the Worker request body limit.
    if (path === '/api/multipart/init' && request.method === 'POST') {
      const { path: filePath, contentType } = await request.json().catch(() => ({}));
      if (!filePath) return new Response('Missing path', { status: 400 });
      const cleanPath = assertVirtualPath(filePath);
      const mime = contentType || getMimeType(filePath);
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'multipart');
      const upload = await R2.createMultipartUpload(storageKey, { httpMetadata: { contentType: mime } });
      await kvPutRaw(env, R2_MULTIPART_SESSION_PREFIX + upload.uploadId, JSON.stringify({
        path: cleanPath,
        storageKey,
        contentType: mime,
        createdAt: new Date().toISOString()
      }), { expirationTtl: 86400 });
      return Response.json({ key: upload.key, uploadId: upload.uploadId });
    }

    if (path === '/api/multipart/part' && request.method === 'POST') {
      const filePath = url.searchParams.get('path');
      const uploadId = url.searchParams.get('uploadId');
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!filePath || !uploadId || !Number.isInteger(partNumber) || partNumber < 1) {
        return new Response('Missing multipart fields', { status: 400 });
      }
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (!raw) return new Response('Multipart session expired', { status: 404 });
      const session = JSON.parse(raw);
      if (assertVirtualPath(filePath) !== session.path) return new Response('Multipart path mismatch', { status: 400 });
      const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
      const part = await upload.uploadPart(partNumber, request.body);
      return Response.json(part);
    }

    if (path === '/api/multipart/complete' && request.method === 'POST') {
      const { path: filePath, uploadId, parts } = await request.json().catch(() => ({}));
      if (!filePath || !uploadId || !Array.isArray(parts) || parts.length === 0) {
        return new Response('Missing multipart fields', { status: 400 });
      }
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (!raw) return new Response('Multipart session expired', { status: 404 });
      const session = JSON.parse(raw);
      if (assertVirtualPath(filePath) !== session.path) return new Response('Multipart path mismatch', { status: 400 });
      const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
      const object = await upload.complete(parts);
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(session.path, session.storageKey, object, {
        contentType: session.contentType,
        storageType: 'r2',
        createdAt: session.createdAt
      }));
      await kvDelete(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      return Response.json({ ok: true, key: object.key, etag: object.etag });
    }

    if (path === '/api/multipart/abort' && request.method === 'POST') {
      const { path: filePath, uploadId } = await request.json().catch(() => ({}));
      if (!filePath || !uploadId) return new Response('Missing multipart fields', { status: 400 });
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (raw) {
        const session = JSON.parse(raw);
        const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
        await upload.abort();
        await kvDelete(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      }
      return Response.json({ ok: true });
    }

    if (path === '/api/distributed/main-part' && request.method === 'PUT') {
      const sessionId = url.searchParams.get('sessionId') || '';
      const token = url.searchParams.get('token') || '';
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!sessionId || !token || !Number.isInteger(partNumber) || partNumber < 1) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      const part = (session.parts || []).find(item => item.partNumber === partNumber);
      if (!part || part.storageType !== 'r2' || part.uploadToken !== token) {
        return jsonResponse({ ok: false, error: 'invalid part token' }, 401);
      }
      const expectedSize = Math.max(0, Number(part.size || 0));
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
        return jsonResponse({ ok: false, error: 'part size mismatch' }, 400);
      }
      await R2.put(part.key, request.body, { httpMetadata: { contentType: 'application/octet-stream' } });
      if (expectedSize > 0) {
        const meta = await R2.head(part.key);
        if (!meta || meta.size !== expectedSize) {
          await R2.delete(part.key);
          return jsonResponse({ ok: false, error: 'stored part size mismatch' }, 500);
        }
      }
      return jsonResponse({ ok: true, key: part.key });
    }

    if (path === '/api/distributed/node-part' && request.method === 'PUT') {
      const sessionId = url.searchParams.get('sessionId') || '';
      const token = url.searchParams.get('token') || '';
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!sessionId || !token || !Number.isInteger(partNumber) || partNumber < 1) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      const part = (session.parts || []).find(item => item.partNumber === partNumber);
      if (!part || part.storageType !== 'node' || part.uploadToken !== token) {
        return jsonResponse({ ok: false, error: 'invalid part token' }, 401);
      }
      if (!part.nodeUrl || !part.token || !part.key) {
        return jsonResponse({ ok: false, error: 'invalid node part config' }, 500);
      }

      const expectedSize = Math.max(0, Number(part.size || 0));
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
        return jsonResponse({ ok: false, error: 'part size mismatch' }, 400);
      }

      const nodeUrl = part.nodeUrl.replace(/\/+$/, '') + '/api/node/part?key='
        + encodeURIComponent(part.key) + '&size=' + expectedSize;
      const nodeRes = await fetch(nodeUrl, {
        method: 'PUT',
        headers: getNodeAuthHeaders({ token: part.token }),
        body: request.body
      }).catch(err => ({ ok: false, status: 502, text: async () => err?.message || 'node fetch failed' }));

      if (!nodeRes.ok) {
        const text = await nodeRes.text().catch(() => '');
        return jsonResponse({
          ok: false,
          error: 'node upload failed',
          nodeId: part.nodeId,
          status: nodeRes.status || 502,
          detail: text.slice(0, 200)
        }, 502);
      }
      return jsonResponse({ ok: true, key: part.key, nodeId: part.nodeId });
    }

    if (path === '/api/distributed/init' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const filePath = String(body.path || '').trim();
      const fileSize = Number(body.size || 0);
      const chunkSize = Number(body.chunkSize || 0);
      const totalParts = Number(body.parts || 0);
      if (!filePath || fileSize <= 0 || chunkSize <= 0 || totalParts <= 0) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      if (fileSize <= DISTRIBUTED_UPLOAD_THRESHOLD_BYTES) {
        return jsonResponse({ ok: false, error: 'file below distributed threshold' }, 409);
      }
      const cleanPath = assertVirtualPath(filePath);
      const nodes = [mainStorageNode(), ...await getStorageNodes(env)];

      const sessionId = crypto.randomUUID();
      const now = new Date().toISOString();
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'manifest');
      const partSizes = [];
      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        partSizes.push(Math.min(chunkSize, fileSize - (partNumber - 1) * chunkSize));
      }
      const allocatedNodes = await allocateDistributedParts(env, nodes, partSizes);
      const parts = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const node = allocatedNodes[partNumber - 1];
        const partKey = NODE_PART_PREFIX + sessionId + '_' + String(partNumber).padStart(6, '0');
        const partSize = partSizes[partNumber - 1];
        const isMain = node.id === MAIN_STORAGE_NODE_ID || node.storageType === 'r2';
        const uploadToken = crypto.randomUUID().replace(/-/g, '');
        parts.push({
          partNumber,
          size: partSize,
          key: partKey,
          storageType: isMain ? 'r2' : 'node',
          nodeId: isMain ? MAIN_STORAGE_NODE_ID : node.id,
          nodeName: isMain ? '主控账号' : node.name,
          nodeUrl: isMain ? '' : node.url,
          token: isMain ? '' : node.token,
          uploadToken,
          uploadUrl: isMain
            ? '/api/distributed/main-part?sessionId=' + encodeURIComponent(sessionId) + '&partNumber=' + partNumber + '&token=' + encodeURIComponent(uploadToken)
            : '/api/distributed/node-part?sessionId=' + encodeURIComponent(sessionId) + '&partNumber=' + partNumber + '&token=' + encodeURIComponent(uploadToken),
          directUploadUrl: isMain
            ? ''
            : node.url + '/api/node/part?key=' + encodeURIComponent(partKey) + '&size=' + partSize
        });
      }

      const session = {
        version: MANIFEST_VERSION,
        sessionId,
        path: cleanPath,
        storageKey,
        size: fileSize,
        contentType: body.contentType || getMimeType(cleanPath),
        chunkSize,
        createdAt: now,
        parts
      };
      await kvPutRaw(env, MULTIPART_SESSION_PREFIX + sessionId, JSON.stringify(session), { expirationTtl: 86400 });

      // 统计分片分布情况
      const nodeSummary = new Map();
      for (const part of parts) {
        const label = part.nodeName || part.nodeId;
        const entry = nodeSummary.get(label) || { nodeName: label, nodeId: part.nodeId, parts: 0, bytes: 0 };
        entry.parts++;
        entry.bytes += part.size;
        nodeSummary.set(label, entry);
      }

      return jsonResponse({
        ok: true,
        sessionId,
        distribution: [...nodeSummary.values()],
        parts: parts.map(part => ({
          partNumber: part.partNumber,
          size: part.size,
          uploadUrl: part.uploadUrl,
          directUploadUrl: part.directUploadUrl || '',
          token: ''
        }))
      });
    }

    if (path === '/api/distributed/complete' && request.method === 'POST') {
      const { sessionId } = await request.json().catch(() => ({}));
      if (!sessionId) return jsonResponse({ ok: false, error: 'missing sessionId' }, 400);
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      const manifest = {
        type: 'distributed-file',
        version: MANIFEST_VERSION,
        path: session.path,
        size: session.size,
        contentType: session.contentType,
        createdAt: session.createdAt,
        completedAt: new Date().toISOString(),
        parts: session.parts.map(part => ({
          partNumber: part.partNumber,
          size: part.size,
          key: part.key,
          storageType: part.storageType || 'node',
          nodeId: part.nodeId,
          nodeName: part.nodeName,
          nodeUrl: part.nodeUrl
        }))
      };
      const object = await R2.put(session.storageKey, JSON.stringify(manifest), {
        httpMetadata: { contentType: MANIFEST_CONTENT_TYPE },
        customMetadata: {
          r2driveManifest: '1',
          r2driveSize: String(session.size)
        }
      });
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(session.path, session.storageKey, object, {
        size: session.size,
        contentType: session.contentType,
        storageType: 'distributed',
        uploaded: manifest.completedAt,
        createdAt: session.createdAt
      }));
      await adjustStoredNodeUsages(env, manifestNodeUsageDeltas(session.parts, 1));
      await kvDelete(env, MULTIPART_SESSION_PREFIX + sessionId);
      return jsonResponse({ ok: true });
    }

    if (path === '/api/distributed/abort' && request.method === 'POST') {
      const { sessionId } = await request.json().catch(() => ({}));
      if (!sessionId) return jsonResponse({ ok: false, error: 'missing sessionId' }, 400);
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (raw) {
        const session = JSON.parse(raw);
        await deleteManifestParts({ type: 'distributed-file', parts: session.parts }, env, new Set(), { adjustUsage: false });
        await kvDelete(env, MULTIPART_SESSION_PREFIX + sessionId);
      }
      return jsonResponse({ ok: true });
    }

    // Server-side paste for clipboard copy/cut. Data stays inside R2/Workers.
    if (path === '/api/clipboard/paste' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const action = body.action;
      if (action !== 'copy' && action !== 'cut') {
        return jsonResponse({ ok: false, error: 'invalid action' }, 400);
      }

      const items = Array.isArray(body.items) ? body.items.map(item => String(item ?? '')) : [];
      if (!items.length) return jsonResponse({ ok: false, error: 'missing items' }, 400);

      const sourcePath = assertVirtualPath(body.sourcePath || '', { allowRoot: true });
      const targetPath = assertVirtualPath(body.targetPath || '', { allowRoot: true });
      const results = [];

      for (const rawName of items) {
        const name = normalizeVirtualPath(rawName);
        if (!name || name.includes('/')) {
          results.push({ name: rawName, ok: false, error: 'invalid item' });
          continue;
        }

        const from = joinVirtualPath(sourcePath, name);
        const to = joinVirtualPath(targetPath, name);
        if (from === to) {
          results.push({ name, from, to, ok: true, skipped: true, reason: 'same path' });
          continue;
        }

        try {
          const result = action === 'cut'
            ? await moveVirtualPath(env, R2, from, to)
            : await copyVirtualPath(env, R2, from, to);
          results.push({ name, from, to, ok: true, ...result });
        } catch (err) {
          results.push({ name, from, to, ok: false, error: err?.message || 'operation failed' });
        }
      }

      const failed = results.filter(item => !item.ok);
      return jsonResponse({
        ok: failed.length === 0,
        action,
        sourcePath,
        targetPath,
        results
      }, failed.length ? 207 : 200);
    }

    // Delete file/folder
    if (path === '/api/delete' && request.method === 'DELETE') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      await deleteVirtualPath(env, R2, filePath, ctx);
      return Response.json({ ok: true });
    }

    // Batch delete
    if (path === '/api/delete-batch' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const paths = Array.isArray(body.paths) ? body.paths.filter(Boolean) : [];
      if (!paths.length) return new Response('Missing paths', { status: 400 });
      const result = await deleteMultipleVirtualPaths(env, R2, paths, ctx);
      return Response.json({ ok: true, ...result });
    }

    // Orphan file cleanup — scan & clean R2 objects not referenced by D1
    if (path === '/api/orphan-cleanup' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const action = body.action;

      if (action === 'scan') {
        const result = await findOrphanStorageKeys(env, R2, ctx);
        return jsonResponse({
          ok: true,
          action: 'scan',
          orphans: result.orphans,
          totalSize: result.totalSize,
          totalObjects: result.totalObjects
        });
      }

      if (action === 'clean') {
        const keys = Array.isArray(body.keys) ? body.keys.filter(Boolean) : [];
        if (!keys.length) return jsonResponse({ ok: false, error: 'no keys provided' }, 400);
        const result = await deleteOrphanStorageKeys(env, R2, keys, ctx);
        return jsonResponse({
          ok: true,
          action: 'clean',
          deleted: result.deleted,
          failed: result.failed,
          freedBytes: result.freedBytes
        });
      }

      return jsonResponse({ ok: false, error: 'unknown action: ' + (action || 'none') }, 400);
    }

    // Rename (copy + delete)
    if (path === '/api/rename' && request.method === 'POST') {
      const { from, to } = await request.json().catch(() => ({}));
      if (!from || !to) return new Response('Missing fields', { status: 400 });
      try {
        await moveVirtualPath(env, R2, from, to);
        return Response.json({ ok: true });
      } catch (err) {
        const message = err?.message || 'rename failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    // Create folder in the metadata-backed virtual path table.
    if (path === '/api/mkdir' && request.method === 'POST') {
      const { path: folderPath } = await request.json().catch(() => ({}));
      if (!folderPath) return new Response('Missing path', { status: 400 });
      await putFolderEntry(env, folderPath);
      return Response.json({ ok: true });
    }

    // ── Backup Directory Sync API ──
    // 备份目录同步：用户独立客户端的备份目录保存，用于跨设备保留同步目录

    // 获取客户端备份目录列表
    if (path === '/api/backup-dirs' && request.method === 'GET') {
      const clientId = (url.searchParams.get('clientId') || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'missing clientId' }, 400);
      const dirs = await getBackupDirs(env, clientId);
      return jsonResponse({ ok: true, clientId, dirs, count: dirs.length });
    }

    // 批量替换客户端备份目录（用于全量同步）
    if (path === '/api/backup-dirs' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const clientId = String(body.clientId || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'missing clientId' }, 400);
      const dirs = Array.isArray(body.dirs) ? body.dirs : [];
      await saveBackupDirs(env, clientId, dirs);
      const saved = await getBackupDirs(env, clientId);
      return jsonResponse({ ok: true, clientId, dirs: saved, count: saved.length });
    }

    // 添加单个备份目录
    if (path === '/api/backup-dirs/add' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const clientId = String(body.clientId || '').trim();
      const dirPath = String(body.path || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'missing clientId' }, 400);
      if (!dirPath) return jsonResponse({ ok: false, error: 'missing path' }, 400);
      try {
        const dirs = await addBackupDir(env, clientId, dirPath);
        return jsonResponse({ ok: true, clientId, dirs, count: dirs.length });
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.message || 'add failed' }, 400);
      }
    }

    // 删除备份目录（可指定 path 删除单个，不指定则清空全部）
    if (path === '/api/backup-dirs' && request.method === 'DELETE') {
      const clientId = (url.searchParams.get('clientId') || '').trim();
      const dirPath = (url.searchParams.get('path') || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'missing clientId' }, 400);
      if (dirPath) {
        const dirs = await removeBackupDir(env, clientId, dirPath);
        return jsonResponse({ ok: true, clientId, dirs, count: dirs.length, removed: dirPath });
      } else {
        await clearBackupDirs(env, clientId);
        return jsonResponse({ ok: true, clientId, dirs: [], count: 0, cleared: true });
      }
    }

    // ── UI Route ──
    if (path === '/' || path === '') {
      const prefix = url.searchParams.get('path') || '';
      const cleanPrefix = assertVirtualPath(prefix, { allowRoot: true });
      const { folders, files } = await listDirectory(env, cleanPrefix);
      const html = renderDrivePage(folders, files, cleanPrefix, siteTitle, cloudIconUrl);
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    return new Response('Not Found', { status: 404 });
}
