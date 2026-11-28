/* eslint-disable react-refresh/only-export-components -- route helper, not a fast-refresh boundary */
import { lazy, Suspense } from "react";

function RouteFallback() {
  return (
    <div className="flex items-center justify-center py-24" role="status" aria-label="Loading page">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
    </div>
  );
}

/**
 * Code-splits a page component and renders it under a local Suspense boundary.
 * Call at module scope: `const Page = lazyPage(() => import("..."))` then
 * `element={Page}` in a route.
 */
export function lazyPage(importer) {
  const Component = lazy(importer);
  return (
    <Suspense fallback={<RouteFallback />}>
      <Component />
    </Suspense>
  );
}