import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
  Text,
  TouchableOpacity,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { THEME } from '../constants/theme';
import { ShieldCheck, Maximize2, RefreshCw } from 'lucide-react-native';

interface SafePlayerProps {
  videoId: string;
  onReady?: () => void;
  onChangeState?: (state: string) => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  customWidth?: number;
}

// Android package and iOS bundle identifier.
// YouTube's embedded-player specification requires a canonical HTTPS origin
// with trailing slash in loadDataWithBaseURL plus strict-origin-when-cross-origin.
const APP_ORIGIN = 'https://com.puerflix.app';
const APP_BASE_URL = 'https://com.puerflix.app/';

const YT_STATE_MAP: Record<number, string> = {
  [-1]: 'unstarted',
  0: 'ended',
  1: 'playing',
  2: 'paused',
  3: 'buffering',
  5: 'video cued',
};

const isAllowedPlayerNavigation = (rawUrl?: string): boolean => {
  const url = (rawUrl || '').trim();
  if (!url || url === 'about:blank') {
    return true;
  }

  // Strictly block any external app intent or non-HTTPS scheme
  if (
    url.startsWith('intent://') ||
    url.startsWith('vnd.youtube') ||
    url.startsWith('market://') ||
    url.startsWith('mailto:') ||
    url.startsWith('tel:')
  ) {
    return false;
  }

  // Only allow our local base origin and official YouTube embed player frames
  if (
    url === APP_ORIGIN ||
    url.startsWith(APP_BASE_URL) ||
    url.startsWith('https://www.youtube.com/embed/') ||
    url.startsWith('https://www.youtube-nocookie.com/embed/')
  ) {
    return true;
  }

  // Fail-closed: block watch pages, channels, search, feeds, youtu.be and external sites
  return false;
};

const buildPlayerHtml = (videoId: string) => {
  const safeVideoId = encodeURIComponent(videoId);
  const safeOrigin = encodeURIComponent(APP_ORIGIN);
  const iframeSrc =
    `https://www.youtube.com/embed/${safeVideoId}` +
    `?autoplay=1&controls=1&playsinline=1&fs=1&rel=0&enablejsapi=1` +
    `&origin=${safeOrigin}&widget_referrer=${safeOrigin}`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #000000; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: none; display: block; }
  </style>
</head>
<body>
  <iframe
    id="yt-player"
    src="${iframeSrc}"
    referrerpolicy="strict-origin-when-cross-origin"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
    allowfullscreen
  ></iframe>
  <script>
    function postToApp(payload) {
      try {
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      } catch (e) {}
    }
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    var firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

    function onYouTubeIframeAPIReady() {
      try {
        new YT.Player('yt-player', {
          events: {
            onReady: function() {
              postToApp({ type: 'ready' });
            },
            onStateChange: function(event) {
              postToApp({ type: 'stateChange', data: event.data });
            },
            onError: function(event) {
              postToApp({ type: 'error', code: event.data });
            }
          }
        });
      } catch (e) {
        postToApp({ type: 'apiError', message: String(e) });
      }
    }
  </script>
</body>
</html>`;
};

const getErrorMessage = (code: number | null): string => {
  if (code === 101 || code === 150) {
    return 'O criador bloqueou a reprodução incorporada deste vídeo (código ' + code + ').';
  }
  if (code === 152 || code === 153) {
    return 'YouTube restringiu o player incorporado nesta rede (código ' + code + '). Toque para tentar novamente.';
  }
  if (code !== null) {
    return 'Falha na reprodução (código ' + code + '). Toque para tentar novamente.';
  }
  return 'Falha na reprodução. Toque para tentar novamente.';
};

export const SafePlayer: React.FC<SafePlayerProps> = ({
  videoId,
  onReady,
  onChangeState,
  isFullScreen = false,
  onToggleFullScreen,
  customWidth,
}) => {
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [playerErrorCode, setPlayerErrorCode] = useState<number | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [measuredWidth, setMeasuredWidth] = useState<number>(0);

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isTablet = windowWidth >= 768;

  useEffect(() => {
    setLoading(true);
    setHasError(false);
    setPlayerErrorCode(null);
  }, [videoId]);

  const playerWidth = isFullScreen
    ? windowWidth
    : measuredWidth > 0
    ? measuredWidth
    : customWidth && customWidth > 0
    ? customWidth
    : isTablet
    ? Math.min(Math.floor(windowWidth * 0.55), 720)
    : windowWidth;

  const playerHeight = isFullScreen
    ? windowHeight
    : Math.floor((playerWidth * 9) / 16);

  const playerHtml = useMemo(() => buildPlayerHtml(videoId), [videoId]);

  const reloadPlayer = () => {
    setLoading(true);
    setHasError(false);
    setPlayerErrorCode(null);
    setRetryKey((current) => current + 1);
  };

  return (
    <View
      style={[
        styles.container,
        isFullScreen ? styles.containerFullScreen : styles.containerNormal,
      ]}
      onLayout={(e) => {
        if (!isFullScreen) {
          const w = Math.floor(e.nativeEvent.layout.width);
          if (w > 0 && Math.abs(w - measuredWidth) > 2) {
            setMeasuredWidth(w);
          }
        }
      }}
    >
      <View
        style={{
          width: playerWidth,
          height: playerHeight,
          position: 'relative',
          backgroundColor: '#000000',
          overflow: 'hidden',
        }}
      >
        {loading && (
          <View style={styles.loadingOverlay} pointerEvents="none">
            <ActivityIndicator size="large" color={THEME.colors.primary} />
          </View>
        )}

        <WebView
          key={`youtube-${videoId}-${retryKey}`}
          source={{
            html: playerHtml,
            baseUrl: APP_BASE_URL,
          }}
          originWhitelist={['https://*', 'about:blank']}
          style={{
            width: playerWidth,
            height: playerHeight,
            backgroundColor: '#000000',
          }}
          allowsFullscreenVideo={true}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          cacheEnabled={true}
          androidHardwareAccelerationDisabled={false}
          androidLayerType="hardware"
          setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically={false}
          mixedContentMode="never"
          onMessage={(event) => {
            try {
              const msg = JSON.parse(event.nativeEvent.data);
              if (msg.type === 'ready') {
                setLoading(false);
                if (onReady) onReady();
              } else if (msg.type === 'stateChange') {
                const stateName = YT_STATE_MAP[msg.data];
                if (stateName && onChangeState) {
                  onChangeState(stateName);
                }
              } else if (msg.type === 'error') {
                console.warn('PuerFlix YouTube IFrame API error code:', msg.code);
                setLoading(false);
                setPlayerErrorCode(typeof msg.code === 'number' ? msg.code : null);
                setHasError(true);
              }
            } catch {
              // Ignore non-JSON messages
            }
          }}
          onShouldStartLoadWithRequest={(request) =>
            isAllowedPlayerNavigation(request.url)
          }
          onLoadStart={() => {
            setLoading(true);
            setHasError(false);
          }}
          onLoadEnd={() => {
            setLoading(false);
            if (onReady) onReady();
          }}
          onError={(event) => {
            console.warn('PuerFlix YouTube WebView error:', event.nativeEvent);
            setLoading(false);
            setHasError(true);
          }}
          onHttpError={(event) => {
            console.warn(
              'PuerFlix YouTube HTTP error:',
              event.nativeEvent.statusCode,
              event.nativeEvent.description
            );
            setLoading(false);
            setHasError(true);
          }}
        />
      </View>

      {hasError && !isFullScreen && (
        <View style={styles.errorContainer}>
          <TouchableOpacity
            style={styles.errorBanner}
            onPress={reloadPlayer}
            activeOpacity={0.85}
          >
            <RefreshCw size={13} color="#FEE2E2" />
            <Text style={styles.errorBannerText}>
              {getErrorMessage(playerErrorCode)}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!isFullScreen && (
        <View style={styles.assistantBar}>
          <View style={styles.assistantHeader}>
            <View style={styles.safeTag}>
              <ShieldCheck size={14} color="#10B981" />
              <Text style={styles.safeTagText}>Reprodução 100% Interna Protegida</Text>
            </View>
          </View>

          <View style={styles.actionsRow}>
            {onToggleFullScreen && (
              <TouchableOpacity
                style={[styles.actionButton, styles.fullscreenBtn]}
                onPress={onToggleFullScreen}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Tela cheia"
              >
                <Maximize2 size={13} color="#FFFFFF" />
                <Text style={styles.fullscreenBtnText} numberOfLines={1}>
                  Tela cheia
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.actionButton, styles.reloadBtn]}
              onPress={reloadPlayer}
              activeOpacity={0.8}
              accessibilityLabel="Recarregar vídeo"
            >
              <RefreshCw size={12} color="#D4D4D4" />
              <Text style={styles.reloadBtnText} numberOfLines={1}>
                Recarregar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
    position: 'relative',
    overflow: 'hidden',
  },
  containerNormal: {
    width: '100%',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000000',
    marginBottom: 12,
  },
  containerFullScreen: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  assistantBar: {
    width: '100%',
    backgroundColor: '#1C1C1E',
    borderTopWidth: 1,
    borderTopColor: '#2C2C2E',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  assistantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  safeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  safeTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10B981',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 7,
    borderWidth: 1,
  },
  reloadBtn: {
    backgroundColor: '#2C2C2E',
    borderColor: '#3F3F46',
  },
  reloadBtnText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#D4D4D4',
  },
  fullscreenBtn: {
    backgroundColor: '#2C2C2E',
    borderColor: '#48484A',
  },
  fullscreenBtnText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  errorContainer: {
    width: '100%',
  },
  errorBanner: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#7F1D1D',
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBannerText: {
    color: '#FEE2E2',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
});
