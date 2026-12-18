// Vercel Serverless Function: Resolve YouTube Channel or Playlist by URL, @handle or ID
const { XMLParser } = require('fast-xml-parser');

const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function resolveYouTubeItem(input) {
  const trimmed = String(input || '').trim();

  // 1. Playlist check
  const playlistMatch =
    trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/) || trimmed.match(/^(PL[a-zA-Z0-9_-]+)$/);
  if (playlistMatch) {
    const playlistId = playlistMatch[1];
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
    const rssRes = await fetch(rssUrl, { headers: { 'User-Agent': UA } });
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const parsed = xmlParser.parse(xml);
      const title = parsed?.feed?.title || `Playlist (${playlistId.slice(0, 8)})`;
      let avatarUrl;
      const firstEntry = Array.isArray(parsed?.feed?.entry)
        ? parsed.feed.entry[0]
        : parsed?.feed?.entry;
      if (firstEntry && firstEntry['media:group']?.['media:thumbnail']?.['@_url']) {
        avatarUrl = firstEntry['media:group']['media:thumbnail']['@_url'];
      }
      return {
        id: playlistId,
        type: 'PLAYLIST',
        title: String(title).replace(/ - YouTube$/, ''),
        handle: 'Playlist',
        avatarUrl,
        addedAt: Date.now(),
        enabled: true,
      };
    }
    throw new Error('Playlist não encontrada ou privada no YouTube.');
  }

  // 2. Direct Channel ID check (UC...)
  const channelIdMatch = trimmed.match(/UC[a-zA-Z0-9_-]{22}/);
  if (channelIdMatch) {
    const channelId = channelIdMatch[0];
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const rssRes = await fetch(rssUrl, { headers: { 'User-Agent': UA } });
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const parsed = xmlParser.parse(xml);
      const title = parsed?.feed?.title || `Canal (${channelId.slice(0, 8)})`;
      return {
        id: channelId,
        type: 'CHANNEL',
        title: String(title).replace(/ - YouTube$/, ''),
        handle: `@${channelId.slice(0, 10)}`,
        addedAt: Date.now(),
        enabled: true,
      };
    }
  }

  // 3. Handle check (@handle or URL)
  const handleMatch = trimmed.match(/@([a-zA-Z0-9_.-]+)/);
  const handle = handleMatch
    ? `@${handleMatch[1]}`
    : trimmed.startsWith('@')
    ? trimmed
    : `@${trimmed.replace(/.*youtube\.com\//, '').replace(/^@/, '')}`;

  const pageUrl = `https://www.youtube.com/${encodeURIComponent(handle)}`;
  const pageRes = await fetch(pageUrl, {
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
    },
  });

  if (pageRes.ok) {
    const html = await pageRes.text();
    const idMatch =
      html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/) ||
      html.match(/<meta itemprop="channelId" content="(UC[a-zA-Z0-9_-]{22})">/) ||
      html.match(/"browseId":"(UC[a-zA-Z0-9_-]{22})"/) ||
      html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
      html.match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/);

    const channelId = idMatch?.[1];
    const titleMatch = html.match(/<meta property="og:title" content="([^"]+)">/);
    const title = titleMatch ? titleMatch[1].replace(/ - YouTube$/, '') : handle;
    const avatarMatch = html.match(/<meta property="og:image" content="([^"]+)">/);
    const avatarUrl = avatarMatch?.[1] || undefined;

    if (channelId) {
      return {
        id: channelId,
        type: 'CHANNEL',
        title,
        handle,
        avatarUrl,
        addedAt: Date.now(),
        enabled: true,
      };
    }
  }

  throw new Error(
    `Não foi possível localizar o canal ou playlist para "${trimmed}". Verifique se o link está correto.`
  );
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const input = req.query?.input;
  if (!input) {
    return res.status(400).json({ success: false, error: 'Parâmetro input ausente' });
  }

  try {
    const item = await resolveYouTubeItem(input);
    return res.status(200).json({ success: true, item });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
};
