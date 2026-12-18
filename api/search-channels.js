// Vercel Serverless Function: Search YouTube Channels for Parental Curation
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const COUNTRY_LOCALES = {
  BR: { gl: 'BR', hl: 'pt-BR', acceptLanguage: 'pt-BR,pt;q=0.9,en;q=0.8' },
  PT: { gl: 'PT', hl: 'pt-PT', acceptLanguage: 'pt-PT,pt;q=0.9,en;q=0.8' },
  US: { gl: 'US', hl: 'en-US', acceptLanguage: 'en-US,en;q=0.9' },
  GB: { gl: 'GB', hl: 'en-GB', acceptLanguage: 'en-GB,en;q=0.9' },
  ES: { gl: 'ES', hl: 'es-ES', acceptLanguage: 'es-ES,es;q=0.9,en;q=0.8' },
  FR: { gl: 'FR', hl: 'fr-FR', acceptLanguage: 'fr-FR,fr;q=0.9,en;q=0.8' },
  IT: { gl: 'IT', hl: 'it-IT', acceptLanguage: 'it-IT,it;q=0.9,en;q=0.8' },
  DE: { gl: 'DE', hl: 'de-DE', acceptLanguage: 'de-DE,de;q=0.9,en;q=0.8' },
  JP: { gl: 'JP', hl: 'ja-JP', acceptLanguage: 'ja-JP,ja;q=0.9,en;q=0.8' },
  ALL: { gl: '', hl: 'pt-BR', acceptLanguage: 'pt-BR,pt;q=0.9,en;q=0.8' },
};

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const query = String(req.query?.query || '').trim();
  const country = String(req.query?.country || 'BR').toUpperCase();

  if (!query) {
    return res.status(200).json({ success: true, channels: [] });
  }

  try {
    const locale = COUNTRY_LOCALES[country] || COUNTRY_LOCALES.BR;
    let url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAg%253D%253D`;
    if (locale.gl) url += `&gl=${locale.gl}`;
    if (locale.hl) url += `&hl=${locale.hl}`;

    const ytRes = await fetch(url, {
      headers: {
        'User-Agent': UA,
        'Accept-Language': locale.acceptLanguage,
      },
    });
    const html = await ytRes.text();
    const initialDataMatch = html.match(/var ytInitialData = ({.*?});<\/script>/s);
    if (!initialDataMatch) {
      return res.status(200).json({ success: true, channels: [] });
    }

    const data = JSON.parse(initialDataMatch[1]);
    const channels = [];

    function extractChannelRenderers(obj) {
      if (!obj || typeof obj !== 'object') return;
      if (obj.channelRenderer) {
        const c = obj.channelRenderer;
        let avatar = c.thumbnail?.thumbnails?.slice(-1)[0]?.url || '';
        if (avatar.startsWith('//')) avatar = `https:${avatar}`;

        channels.push({
          id: c.channelId,
          type: 'CHANNEL',
          title: c.title?.simpleText || 'Canal',
          handle: c.subscriberCountText?.simpleText || `@${c.channelId.slice(0, 10)}`,
          avatarUrl: avatar,
          description: c.descriptionSnippet?.runs?.map((r) => r.text).join('') || '',
          addedAt: Date.now(),
          enabled: true,
        });
        return;
      }
      for (const key of Object.keys(obj)) {
        extractChannelRenderers(obj[key]);
      }
    }

    extractChannelRenderers(data);
    return res.status(200).json({ success: true, channels: channels.slice(0, 15) });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
