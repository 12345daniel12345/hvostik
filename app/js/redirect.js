'use strict';

if (location.hostname === '12345daniel12345.github.io') {
  const prefix = '/hvostik';
  const pathname = location.pathname.startsWith(prefix + '/')
    ? location.pathname.slice(prefix.length)
    : location.pathname;
  location.replace('https://hvostikplay.ru' + pathname + location.search + location.hash);
}
