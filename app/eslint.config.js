const reactNative = require('@react-native/eslint-config/flat');

module.exports = [
  {
    ignores: ['android/**/build/', 'ios/build/', 'coverage/'],
  },
  ...reactNative,
  {
    files: ['**/*.js'],
    rules: {
      'ft-flow/define-flow-type': 'off',
      'ft-flow/use-flow-type': 'off',
    },
  },
];
