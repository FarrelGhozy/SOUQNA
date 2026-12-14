import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary.js';
import { ToastViewport } from './components/ui/ToastViewport.js';
import { router } from './routes/router.js';

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
      <ToastViewport />
    </ErrorBoundary>
  );
}
