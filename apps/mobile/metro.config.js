// Monorepo : les paquets @irtiqa/* exposent leurs sources TS via le champ « react-native ».
// Sur le web, Metro lit par défaut « browser / module / main » (dist compilé, potentiellement périmé) :
// on force « react-native » en premier sur toutes les plateformes pour une seule source de vérité.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolve ?? context.resolveRequest;
  if (moduleName.startsWith('@irtiqa/') && !moduleName.includes('/data/')) {
    return resolve({ ...context, mainFields: ['react-native', ...context.mainFields.filter((f) => f !== 'react-native')] }, moduleName, platform);
  }
  return resolve(context, moduleName, platform);
};
module.exports = config;
