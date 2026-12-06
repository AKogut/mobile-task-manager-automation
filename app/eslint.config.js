const reactNative = require('@react-native/eslint-config/flat');

module.exports = [
  {
    ignores: ['android/**/build/', 'ios/build/', 'coverage/'],
  },
  ...reactNative,
];
