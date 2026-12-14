import React from 'react';
import { Button } from '../ui/Button.js';
import { Card, CardBody } from '../ui/Card.js';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan pada tampilan aplikasi.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-fallback">
          <Card style={{ maxWidth: 460, width: '100%' }}>
            <CardBody style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 style={{ color: 'var(--unida-navy)' }}>Terjadi Gangguan Tampilan</h2>
              <p className="text-muted text-sm">{this.state.errorMessage}</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                <Button variant="primary" onClick={() => window.location.reload()}>
                  Muat Ulang Halaman
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: '' });
                    window.location.href = '/';
                  }}
                >
                  Ke Beranda
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
