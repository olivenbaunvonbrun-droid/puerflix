import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, useWindowDimensions } from 'react-native';
import { ShieldCheck, Maximize2, RefreshCw } from 'lucide-react-native';

interface SafePlayerProps {
  videoId: string;
  onReady?: () => void;
  onChangeState?: (state: string) => void;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  customWidth?: number;
}

export const SafePlayer: React.FC<SafePlayerProps> = ({
  videoId,
  isFullScreen = false,
  onToggleFullScreen,
  customWidth,
}) => {
  const [useFallback, setUseFallback] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;

  const playerWidth = isFullScreen
    ? width
    : customWidth && customWidth > 0
    ? customWidth
    : isTablet
    ? Math.min(width * 0.58, 800)
    : width;

  const playerHeight = isFullScreen
    ? height
    : Math.floor((playerWidth * 9) / 16);

  const webOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://puerflix.vercel.app';

  const safeVideoId = encodeURIComponent(videoId);
  const safeOrigin = encodeURIComponent(webOrigin);
  const queryParams = `autoplay=1&controls=1&playsinline=1&rel=0&fs=1&enablejsapi=1&origin=${safeOrigin}&widget_referrer=${safeOrigin}`;

  const standardEmbedUrl = `https://www.youtube.com/embed/${safeVideoId}?${queryParams}`;
  const fallbackEmbedUrl = `https://www.youtube-nocookie.com/embed/${safeVideoId}?${queryParams}`;
  const activeUrl = useFallback ? fallbackEmbedUrl : standardEmbedUrl;

  return (
    <View style={[styles.wrapper, isFullScreen && styles.wrapperFullScreen]}>
      <View
        style={[
          styles.container,
          isFullScreen ? styles.containerFullScreen : { width: playerWidth, height: playerHeight },
        ]}
      >
        {/* @ts-ignore */}
        <iframe
          key={`${videoId}-${useFallback ? 'nc' : 'std'}-${reloadNonce}`}
          src={activeUrl}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
          allowFullScreen
          title="Safe YouTube Player"
        />
      </View>

      {!isFullScreen && (
        <View style={[styles.assistantBar, { width: playerWidth }]}>
          <View style={styles.safeTag}>
            <ShieldCheck size={13} color="#10B981" />
            <Text style={styles.safeTagText}>Reprodução Protegida</Text>
          </View>

          <View style={styles.actionsRow}>
            {onToggleFullScreen && (
              <TouchableOpacity
                style={styles.fullscreenBtn}
                onPress={onToggleFullScreen}
                activeOpacity={0.8}
              >
                <Maximize2 size={12} color="#FFFFFF" />
                <Text style={styles.fullscreenBtnText}>Tela Cheia</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => setReloadNonce((n) => n + 1)}
              activeOpacity={0.8}
            >
              <RefreshCw size={11} color="#D4D4D4" />
              <Text style={styles.toggleBtnText}>Recarregar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => setUseFallback(!useFallback)}
              activeOpacity={0.8}
            >
              <Text style={styles.toggleBtnText}>
                {useFallback ? 'Modo Padrão' : 'Alternativo'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    backgroundColor: '#000000',
    alignItems: 'center',
  },
  wrapperFullScreen: {
    width: '100%',
    height: '100%',
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
  },
  container: {
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  containerFullScreen: {
    width: '100%',
    height: '100%',
  },
  assistantBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#181818',
    borderBottomWidth: 1,
    borderBottomColor: '#262626',
  },
  safeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  safeTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10B981',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullscreenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#262626',
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  fullscreenBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#262626',
  },
  toggleBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D4D4D4',
  },
});
