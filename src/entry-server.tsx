import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { createPath, Router, type To } from 'react-router-dom';
import App, { preloadRoute } from './App';

// Enlaces iguales a los de HashRouter, para que la hidratación coincida.
const navigator = {
  createHref: (to: To) => '#' + (typeof to === 'string' ? to : createPath(to)),
  push() {},
  replace() {},
  go() {},
};

export async function render() {
  await preloadRoute('/');
  return renderToString(
    <StrictMode>
      <Router location="/" navigator={navigator}>
        <App />
      </Router>
    </StrictMode>,
  );
}
