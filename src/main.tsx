import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './router';
import './styles/main.css';
import './styles/inner.css';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <RouterProvider router={createBrowserRouter(routes)} />
  </StrictMode>
);

// The build writes each page's HTML into #root (scripts/prerender.mjs) with its address in data-page.
// Take that HTML over when it is this page's; otherwise (dev server, /track/<no>, 404) render from scratch.
if (root.dataset.page === (window.location.pathname.replace(/\/+$/, '') || '/')) hydrateRoot(root, app);
else createRoot(root).render(app);
