module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      // NativeWind 4 hooks in via the jsxImportSource option here —
      // the standalone 'nativewind/babel' preset is a v2 leftover and
      // pulls in conflicting worklets plugins, so we drop it.
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    plugins: [
      'react-native-reanimated/plugin', // MUST be last (Reanimated 3.x)
    ],
  };
};