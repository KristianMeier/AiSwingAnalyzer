// The app measures swings with the same code as the website: packages/swing-core, imported as
// "@ai-swing/swing-core" (see tsconfig.json). Metro (the bundler) is told to watch that folder too.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const sharedCode = path.resolve(projectRoot, "..", "packages", "swing-core");

const config = getDefaultConfig(projectRoot);
config.watchFolders = [sharedCode];
// The shared code imports no packages; everything else resolves from the app's own node_modules.
config.resolver.nodeModulesPaths = [path.join(projectRoot, "node_modules")];

module.exports = config;
