// Vercel Serverless Function: Proxy YouTube RSS feed (with channel/playlist page fallback)
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchVideosFromPage(channelId, handle, playlistId) {
  let targetUrl = '';
  if (playlistId) {
    targetUrl = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
  } else if (handle) {
    const cleanHandle = handle.startsWith('@') ? handle : `@${handle}`;
    targetUrl = `https://www.youtube.com/${encodeURIComponent(cleanHandle)}/videos`;
  } else if (channelId) {
    targetUrl = `https://www.youtube.com/channel/${encodeURIComponent(channelId)}/videos`;
  }

  if (!targetUrl) return [];

  const res = await fetch(targetUrl, {
    headers: {
      'User-Agent': UA,
      'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
    },
  });
  if (!res.ok) return [];

  const html = await res.text();
  const match = html.match(/var ytInitialData = ({.*?});<\/script>/s);
  if (!match) return [];

  try {
    const data = JSON.parse(match[1]);
    const list = [];
    const seen = new Set();

    function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (o.lockupViewModel) {
        const vm = o.lockupViewModel;
        const id = vm.contentId;
        const title = vm.metadata?.lockupMetadataViewModel?.title?.content;
        const thumb = vm.contentImage?.thumbnailViewModel?.image?.sources?.slice(-1)[0]?.url;
        if (id && title && !seen.has(id)) {
          seen.add(id);
          list.push({ id, title, thumb });
        }
        return;
      }
      if (o.videoRenderer) {
        const vr = o.videoRenderer;
        const id = vr.videoId;
        const title = vr.title?.runs?.[0]?.text || vr.title?.simpleText;
        const thumb = vr.thumbnail?.thumbnails?.slice(-1)[0]?.url;
        if (id && title && !seen.has(id)) {
          seen.add(id);
          list.push({ id, title, thumb });
        }
        return;
      }
      for (const k of Object.keys(o)) walk(o[k]);
    }

    walk(data);
    return list.slice(0, 20);
  } catch {
    return [];
  }
}

function escapeCdata(str) {
  return String(str || '').replace(/]]>/g, ']]]]><![CDATA[>');
}

function generateRssXml(videos, title = 'Channel Videos') {
  const entries = videos
    .map(
      (v) => `
  <entry>
    <yt:videoId>${v.id}</yt:videoId>
    <title><![CDATA[${escapeCdata(v.title)}]]></title>
    <published>${new Date().toISOString()}</published>
    <media:group>
      <media:title><![CDATA[${escapeCdata(v.title)}]]></media:title>
      <media:thumbnail url="${v.thumb || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`}"/>
      <media:description><![CDATA[]]></media:description>
    </media:group>
  </entry>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeCdata(title)}</title>
  ${entries}
</feed>`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { channel_id: channelId, playlist_id: playlistId, handle } = req.query || {};

  let targetUrl = '';
  if (playlistId) {
    targetUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  } else if (channelId) {
    targetUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  }

  if (targetUrl) {
    try {
      const rssRes = await fetch(targetUrl, { headers: { 'User-Agent': UA } });
      if (rssRes.ok) {
        const text = await rssRes.text();
        if (text.includes('<entry>')) {
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          return res.status(200).send(text);
        }
      }
    } catch {
      // Fallback to page extraction below
    }
  }

  try {
    const videos = await fetchVideosFromPage(channelId, handle, playlistId);
    if (videos.length > 0) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      return res.status(200).send(generateRssXml(videos));
    }
  } catch {
    // Return 404 below
  }

  return res.status(404).send('Could not load videos for this channel');
};
