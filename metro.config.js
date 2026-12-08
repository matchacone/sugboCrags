const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Never bundle the 27.8 MB reference guidebook PDF into Metro / APK / AAB assets
const existingBlockList = config.resolver.blockList;
const pdfPattern = /CRCC_Cebu_Miniguidebook_2026\.pdf$/;

if (Array.isArray(existingBlockList)) {
  config.resolver.blockList = [...existingBlockList, pdfPattern];
} else if (existingBlockList) {
  config.resolver.blockList = [existingBlockList, pdfPattern];
} else {
  config.resolver.blockList = [pdfPattern];
}

module.exports = config;
