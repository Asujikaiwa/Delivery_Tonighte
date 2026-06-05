const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// ระบุ Path ของไฟล์ global.css ของคุณ
module.exports = withNativeWind(config, { input: "./global.css" });