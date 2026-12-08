const React = require('react');
const { View } = require('react-native');

const mockIconCache = new Map();

const handler = {
  get(_target, prop) {
    if (prop === '__esModule') {
      return true;
    }
    if (!mockIconCache.has(prop)) {
      const IconMock = (props) =>
        React.createElement(View, { testID: `icon-${String(prop)}`, ...props });
      IconMock.displayName = `LucideMock(${String(prop)})`;
      mockIconCache.set(prop, IconMock);
    }
    return mockIconCache.get(prop);
  },
};

module.exports = new Proxy({}, handler);
