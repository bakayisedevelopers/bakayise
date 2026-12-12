import React from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { getPageMetadata } from './data/seo';

export const renderPage = (path: string) => ({
  metadata: getPageMetadata(path),
  markup: renderToString(<App routePath={path} />),
});
